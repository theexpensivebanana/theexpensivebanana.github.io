"use strict";
(() => {
  // src/site/exampleTag.ts
  var exampleTag = (shown, untouched) => shown ? untouched ? "Example numbers" : "Example numbers, with your changes" : "";
  function showExampleTag(shown, untouched) {
    let n = document.getElementById("ex-tag"), t = exampleTag(shown, untouched);
    n && (n.hidden = !t, n.textContent !== t && (n.textContent = t));
  }

  // src/finance/split.ts
  var LIMITS = { maxMoney: 1e8, maxTarget: 1e9, minMonths: 1, maxMonths: 120, maxBills: 20, maxOwn: 10, maxGoals: 5, maxName: 20, maxLabel: 40 };
  var DEFAULT_NAMES = ["Partner A", "Partner B"];
  var divRoundHalfUp = (num, den) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den))), splitByWeights = (total, [wa, wb]) => {
    if (wa + wb <= 0) throw new Error("splitByWeights: weights must not both be zero");
    let T = BigInt(total), A = BigInt(wa), W = A + BigInt(wb), floorA = T * A / W, remA = T * A - floorA * W, a = Number(floorA) + (2n * remA >= W ? 1 : 0);
    return [a, total - a];
  };
  var formatMoney = (cents) => {
    let a = Math.abs(cents);
    return `${cents < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
  };
  var cleanText = (s, max, fallback) => {
    let t = s.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, max).join("").trim() || fallback;
  };
  var namesOf = (raw, fallback = DEFAULT_NAMES) => {
    let n = raw.map((x, i) => cleanText(x, LIMITS.maxName, fallback[i]));
    return n[0].toLowerCase() === n[1].toLowerCase() ? [`${n[0]} (A)`, `${n[1]} (B)`] : n;
  };

  // src/finance/homeTogether.ts
  var LIMITS2 = { maxPrice: 1e10, maxRate: 3e4, maxYears: 50, maxClosing: 2e3, maxMonthly: 1e7, maxYearly: 1e8 };
  function loanPayment(loan, rate, years) {
    let n = years * 12;
    if (!loan) return 0;
    if (!rate) return Math.ceil(loan / n);
    let r = rate / 12e5;
    return Math.round(loan * r / -Math.expm1(-n * Math.log1p(r)));
  }
  var perMonth = (yearly) => divRoundHalfUp(yearly, 12);
  function home(i) {
    let whole = (x, what) => {
      if (!Number.isSafeInteger(x) || x < 0) throw new Error(`homeTogether: ${what}`);
    };
    for (let k of ["price", "down", "moving", "keep", "savings", "tax", "insurance", "mortgageInsurance", "hoa", "upkeep", "utilities", "other"]) whole(i[k], k);
    if (!i.price || i.down > i.price || i.closing[0] > i.closing[1]) throw new Error("homeTogether: price, down payment or closing range");
    let paid = i.loan ? i.down : i.price, loan = i.price - paid, payment = i.loan ? loanPayment(loan, i.loan.rate, i.loan.years) : 0, lender = payment + (loan ? i.mortgageInsurance : 0), monthly = lender + i.tax + i.insurance + i.hoa + i.upkeep + i.utilities, necessary = i.needs === null ? null : monthly + i.needs, side = (pct2) => {
      let closing = divRoundHalfUp(i.price * pct2, 1e4), spend = paid + closing + i.moving, need = spend + i.keep, left = i.savings - spend;
      return { closing, spend, need, stillToSave: Math.max(0, need - i.savings), left, months: necessary ? Math.floor(Math.max(0, left) / necessary) : null };
    };
    return { loan, payment, lender, monthly, versusNow: i.now === null ? null : monthly - i.now, necessary, leftEachMonth: i.income === null || i.needs === null ? null : i.income - i.needs - i.other - monthly, low: side(i.closing[0]), high: side(i.closing[1]) };
  }
  var share = (cost, weights) => splitByWeights(cost, weights);

  // src/split/model.ts
  var parseMoney = (raw, max = LIMITS.maxMoney) => {
    let t = raw.trim();
    if (t === "") return { state: "empty" };
    let s = t.replace(/^\$\s*/, "");
    if (/^[-−–]/.test(t) || /^[-−–]/.test(s)) return { state: "bad", error: "Use $0 or more." };
    if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d*)?$/.test(s) && !/^\.\d+$/.test(s)) return { state: "bad", error: "Type an amount like 1,500 or 1500.50." };
    let [int, frac = ""] = s.replace(/,/g, "").split(".");
    if (/[1-9]/.test(frac.slice(2))) return { state: "bad", error: "Use at most two decimal places, like 1500.50." };
    let cents = Number(int || "0") * 100 + Number((frac + "00").slice(0, 2));
    return Number.isSafeInteger(cents) && cents <= max ? { state: "ok", value: cents } : { state: "bad", error: `Use an amount up to ${formatMoney(max)}.` };
  };
  var SUGGESTED = ["Rent or mortgage", "Utilities", "Groceries"];
  var BLANK = {
    partners: [{ name: "", take: "", freq: "monthly", gross: "", own: [{ label: "", amount: "" }] }, { name: "", take: "", freq: "monthly", gross: "", own: [{ label: "", amount: "" }] }],
    bills: SUGGESTED.map((s) => ({ label: s, suggested: s, amount: "" })),
    goals: [],
    basis: "takeHome",
    equalIncludesOwn: !1,
    custom: ["50", "50"]
  };

  // src/hometogether/model.ts
  var MONEY = ["price", "down", "moving", "keep", "savings", "tax", "insurance", "mi", "hoa", "upkeep", "utilities", "now", "needs", "other", "income-0", "income-1"], pct = (raw, places, max, eg) => {
    let s = raw.trim().replace(/\s*%$/, "");
    if (!raw.trim()) return { state: "empty" };
    let bad = { state: "bad", error: `Type a percentage like ${eg}, from 0 to ${max}.` };
    if (!/^(\d{1,3}(\.\d*)?|\.\d+)$/.test(s) || (s.split(".")[1] ?? "").length > places) return bad;
    let [i, f = ""] = s.split("."), v = Number(i || "0") * 10 ** places + Number(f.padEnd(places, "0"));
    return v <= max * 10 ** places ? { state: "ok", value: v } : bad;
  }, parseLoanRate = (raw) => pct(raw, 3, LIMITS2.maxRate / 1e3, "6.5"), parseClosing = (raw) => pct(raw, 2, LIMITS2.maxClosing / 100, "3"), parseYears = (raw) => {
    let s = raw.trim();
    if (!s) return { state: "empty" };
    let n = /^\d{1,2}$/.test(s) ? Number(s) : 0;
    return n >= 1 && n <= LIMITS2.maxYears ? { state: "ok", value: n } : { state: "bad", error: `Use a whole number of years, from 1 to ${LIMITS2.maxYears}.` };
  }, LABEL = { price: "The price", down: "The down payment", moving: "Moving and first repairs", keep: "Savings to keep", savings: "Your savings", tax: "Property tax", insurance: "Home insurance", mi: "Mortgage insurance", hoa: "HOA or condo fees", upkeep: "Upkeep and repairs", utilities: "Utilities", now: "What you pay for housing now", needs: "Your other basics", other: "Everything else you spend", "income-0": "Take-home pay", "income-1": "Take-home pay" }, MAX = { price: LIMITS2.maxPrice, down: LIMITS2.maxPrice, savings: LIMITS2.maxPrice, keep: LIMITS2.maxPrice, moving: LIMITS2.maxYearly, tax: LIMITS2.maxYearly, insurance: LIMITS2.maxYearly }, plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, usd = formatMoney, NOT_COUNTED = "Not counted yet: everything else you spend or save a month, because that box is blank.";
  function evaluate(raw) {
    let two = raw.people === 2, cash = raw.pay === "cash", errors = {}, bad = [], missing = [], names = two ? [...namesOf(raw.names, ["Person A", "Person B"])] : [cleanText(raw.names[0], 20, "You"), ""], unused = /* @__PURE__ */ new Set([...cash ? ["down", "mi", "rate", "years"] : [], ...two ? [] : ["income-1", "own"], ...raw.way === "own" ? [] : ["own"]]), read2 = (key, what, f, need = null) => unused.has(key) ? null : (f.state === "bad" && (errors[key] = f.error, bad.push({ field: key, text: `${what} can\u2019t be read. ${f.error}` })), f.state === "empty" && need && missing.push({ field: key, text: need }), f.state === "ok" ? f.value : null), m = {}, NEED = { price: "Add the price of the home.", down: "Add a down payment. If there\u2019s none, type 0.", savings: "Add the savings you could use. If there\u2019s none yet, type 0." };
    for (let k of MONEY) m[k] = read2(k, LABEL[k], parseMoney(raw.money[k], MAX[k] ?? LIMITS2.maxMonthly), NEED[k] ?? null);
    let rate = read2("rate", "The interest rate", parseLoanRate(raw.rate), "Add the loan\u2019s interest rate. If it has none, type 0."), years = read2("years", "The number of years", parseYears(raw.years), "Add how many years the loan lasts."), low = read2("low", "The low closing cost", parseClosing(raw.low), "Add a low estimate for closing costs."), high = read2("high", "The high closing cost", parseClosing(raw.high), "Add a high estimate for closing costs. If you have an exact figure, use it for both."), own = read2("own", "The first share", pct(raw.own, 0, 100, "60"), two && raw.way === "own" ? `Add the share ${names[0]} would pay.` : null), flag = (field, text) => {
      errors[field] = text, bad.push({ field, text });
    };
    m.price === 0 && flag("price", "Type a price above $0."), m.price && m.down !== null && m.down > m.price && flag("down", "The down payment is more than the price."), low !== null && high !== null && low > high && flag("high", "The high estimate should be at least the low one.");
    let state = Object.values(raw.money).some((x) => x.trim()) || [raw.rate, raw.years, raw.low, raw.high, raw.own, ...raw.names].some((x) => x.trim()) ? bad.length ? "invalid" : missing.length ? "missing" : "ready" : "blank", out = { state, errors, hidden: state === "invalid" ? bad : state === "missing" ? missing : [], names, result: null, sides: [], monthly: [], total: "", versus: "", after: null, skipped: [], shares: null };
    if (state !== "ready") return out;
    let incomes = two ? [m["income-0"], m["income-1"]] : [m["income-0"]], income = incomes.some((x) => x === null) ? null : incomes.reduce((a, x) => a + x, 0), i = { price: m.price, down: cash ? m.price : m.down, loan: cash ? null : { rate, years }, closing: [low, high], moving: m.moving ?? 0, keep: m.keep ?? 0, savings: m.savings, tax: perMonth(m.tax ?? 0), insurance: perMonth(m.insurance ?? 0), mortgageInsurance: m.mi ?? 0, hoa: m.hoa ?? 0, upkeep: m.upkeep ?? 0, utilities: m.utilities ?? 0, now: m.now, income, needs: m.needs, other: m.other ?? 0 }, r = home(i);
    out.result = r, out.skipped = ["moving", "keep", "tax", "insurance", ...r.loan ? ["mi"] : [], "hoa", "upkeep", "utilities"].filter((k) => m[k] === null).map((k) => k === "hoa" ? LABEL.hoa : LABEL[k].charAt(0).toLowerCase() + LABEL[k].slice(1));
    let same = low === high, side = (title, s) => ({
      title,
      lines: [[cash ? "Price, paid in full" : "Down payment", usd(cash ? i.price : i.down)], ["Closing costs", usd(s.closing)], ...m.moving === null ? [] : [["Moving and first repairs", usd(i.moving)]]],
      total: usd(s.spend),
      still: s.left < 0 ? `Your savings are ${usd(-s.left)} short of the cost to buy.` : "Your savings cover the cost to buy.",
      left: s.left < 0 ? "" : `Savings left after buying: ${usd(s.left)}.`,
      reserve: m.keep === null || !i.keep ? "" : `To buy and still keep your ${usd(i.keep)} reserve, you\u2019d need ${usd(s.need)} in all. ${s.stillToSave ? `That\u2019s ${usd(s.stillToSave)} more than you have now${s.left >= 0 ? ", to refill the reserve, not to buy the home" : ""}.` : "You have that now."}`,
      months: s.left < 0 || s.months === null ? "" : s.months === 0 ? "That\u2019s less than one full month of all your basics, including the home." : `That would cover ${plural(s.months, "full month")} of all your basics, including the home.`
    });
    out.sides = same ? [side("Up front", r.low)] : [side("If closing costs are low", r.low), side("If closing costs are high", r.high)];
    let rows = [["Loan payment (principal and interest)", r.payment, !cash && r.loan > 0], ["Mortgage insurance", r.loan ? i.mortgageInsurance : 0, r.loan > 0 && m.mi !== null], ["Property tax", i.tax, m.tax !== null], ["Home insurance", i.insurance, m.insurance !== null], ["HOA or condo fees", i.hoa, m.hoa !== null], ["Upkeep and repairs", i.upkeep, m.upkeep !== null], ["Utilities", i.utilities, m.utilities !== null]];
    out.monthly = rows.filter((x) => x[2]).map(([a, b]) => [a, usd(b)]), out.total = usd(r.monthly), out.versus = r.versusNow === null ? "" : r.versusNow === 0 ? "The same as you pay for housing now." : `${usd(Math.abs(r.versusNow))} a month ${r.versusNow > 0 ? "more" : "less"} than you pay for housing now.`;
    let unsaid = m.other === null;
    if (out.after = r.leftEachMonth === null ? null : r.leftEachMonth < 0 ? { big: `${usd(-r.leftEachMonth)} short`, text: `Each month, what you typed adds up to more than your take-home pay.${unsaid ? ` ${NOT_COUNTED} The real gap may be bigger.` : ""}` } : { big: usd(r.leftEachMonth), text: unsaid ? `Left each month, before everything else you spend or save. ${NOT_COUNTED} What\u2019s really left may be lower. Nothing else? Type 0.` : "Left each month, after everything you typed." }, two) {
      let w = raw.way === "half" ? [1, 1] : raw.way === "own" ? [own, 100 - own] : income ? [incomes[0], incomes[1]] : null, row = (label, c) => {
        let [a, b] = share(c, w);
        return [label, usd(a), usd(b)];
      };
      out.shares = w ? { title: raw.way === "half" ? "50/50" : raw.way === "income" ? "By income" : `${own}% and ${100 - own}%`, rows: [row(same ? "To buy" : "To buy, low estimate", r.low.spend), ...same ? [] : [row("To buy, high estimate", r.high.spend)], row("Every month", r.monthly)], note: "" } : { title: "By income", rows: [], note: "Add both take-home pays to split by income." };
    }
    return out;
  }
  var money = (x = {}) => Object.fromEntries(MONEY.map((k) => [k, x[k] ?? ""])), BLANK2 = { people: 2, pay: "loan", way: "half", names: ["", ""], money: money(), rate: "", years: "", low: "", high: "", own: "" }, EXAMPLE = { people: 2, pay: "loan", way: "half", names: ["Alex", "Sam"], money: money({ price: "300,000", down: "30,000", moving: "5,000", keep: "15,000", savings: "60,000", tax: "3,600", insurance: "1,800", mi: "120", hoa: "0", upkeep: "250", utilities: "300", now: "1,900", needs: "2,000", other: "600", "income-0": "4,000", "income-1": "3,000" }), rate: "6", years: "30", low: "2", high: "5", own: "" }, sameForm = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // src/hometogether/app.ts
  var $ = (id) => {
    let e = document.getElementById(id);
    if (!e) throw new Error(`missing #${id}`);
    return e;
  }, input = (id) => $(id), setText = (n, t) => {
    n.textContent !== t && (n.textContent = t);
  };
  function el(tag, attrs = {}, ...kids) {
    let n = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n.append(...kids), n;
  }
  var NUM = [...MONEY, "rate", "years", "low", "high", "own"];
  document.querySelectorAll("[data-f]").forEach((d) => {
    let { f: id, l, o, h, s = "$" } = d.dataset, box = el("input", { id, inputmode: "decimal", autocomplete: "off", "aria-describedby": `${id}-err${h ? ` ${id}-hint` : ""}` }), mark = el("span", { "aria-hidden": "true" }, s);
    d.append(el("label", { for: id }, l, ...o ? [" ", el("small", {}, o)] : []), el("div", { class: `money${s === "$" ? "" : " after"}` }, ...s === "$" ? [mark, box] : [box, mark]), el("p", { class: "err", id: `${id}-err`, hidden: "" }), ...h ? [el("p", { class: "note", id: `${id}-hint` }, h)] : []);
  });
  var radio = (name) => document.querySelector(`input[name=${name}]:checked`).value, read = () => ({ people: radio("people") === "1" ? 1 : 2, pay: radio("pay"), way: radio("way"), names: [input("name-0").value, input("name-1").value], money: Object.fromEntries(MONEY.map((k) => [k, input(k).value])), rate: input("rate").value, years: input("years").value, low: input("low").value, high: input("high").value, own: input("own").value }), swap = (holder, sig, make) => {
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...make()));
  }, dl = (rows) => el("dl", {}, ...rows.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))), said = "", timer = 0;
  function announce(e) {
    let m = e.state === "blank" ? "" : e.state !== "ready" ? `Results hidden. ${e.hidden[0]?.text ?? ""}` : `${e.sides.map((s) => `${s.title}: ${s.total} to buy. ${s.still}`).join(" ")} Every month: ${e.total}.`;
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      m !== said && (said = m, $("status").textContent = m);
    }, 900);
  }
  function render() {
    let raw = read(), e = evaluate(raw), ready = e.state === "ready", two = raw.people === 2, active = document.activeElement;
    document.querySelectorAll("[data-only]").forEach((n) => {
      let w = n.dataset.only;
      n.hidden = w === "two" && !two || w === "loan" && raw.pay === "cash" || w === "own" && (!two || raw.way !== "own");
    }), input("name-0").placeholder = two ? "Person A" : "You", setText(document.querySelector('label[for="income-0"]'), two ? `${e.names[0]}: take-home pay a month` : "Your take-home pay a month"), setText(document.querySelector('label[for="income-1"]'), `${e.names[1]}: take-home pay a month`), setText(document.querySelector("label[for=own]"), `${e.names[0]} pays`);
    for (let id of NUM) {
      let f = input(id), msg = e.errors[id], show = !!msg && (active !== f || f.dataset.shown === "1");
      show ? f.dataset.shown = "1" : msg || delete f.dataset.shown, f.closest(".money").classList.toggle("bad", show), show ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid");
      let err = $(`${id}-err`);
      err.hidden = !show, setText(err, show ? msg : "");
    }
    let untouched = sameForm(raw, EXAMPLE);
    setText($("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($("example-clear"), untouched ? "Clear them" : "Clear everything"), showExampleTag(!$("example-note").hidden, untouched), $("empty").hidden = e.state !== "blank", $("shown").hidden = !ready, $("go").hidden = !ready;
    let typing = e.state === "missing" && !!active?.closest(".inputs") && active.matches("input[inputmode]"), notes = ready ? [] : typing ? [["Your results appear when the price, down payment, loan, closing costs and savings are filled in.", !1]] : e.hidden.map((h) => [h.text, e.state === "invalid", h.field]);
    if (swap($("notices"), JSON.stringify(notes), () => notes.map(([t, alert, field]) => {
      let inner = el("div", {}, el("p", {}, t));
      if (field) {
        let go = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${t}` }, "Go to it");
        go.addEventListener("click", () => {
          input(field).focus(), input(field).scrollIntoView({ block: "center" });
        }), inner.append(go);
      }
      return el("div", { class: `notice${alert ? " alert" : ""}` }, inner);
    })), ready) {
      let left = e.skipped.length ? `Not counted yet: ${e.skipped.join(", ")}. The real total may be higher.` : "";
      if ($("skipped").hidden = !left, setText($("skipped"), left), swap($("sides"), JSON.stringify(e.sides), () => e.sides.map((s) => el("section", { class: "way2" }, el("h3", {}, s.title), el("p", { class: "big" }, s.total), el("p", {}, "Cash to buy"), dl(s.lines), el("p", {}, el("b", {}, s.still)), ...s.left ? [el("p", { class: "note" }, s.left)] : [], ...s.months ? [el("p", { class: "note" }, s.months)] : [], ...s.reserve ? [el("p", { class: "reserve" }, s.reserve)] : []))), setText($("m-total"), e.total), setText($("m-versus"), e.versus), $("m-versus").hidden = !e.versus, swap($("m-lines"), JSON.stringify(e.monthly), () => [dl(e.monthly)]), $("after").hidden = !e.after, $("after-ask").hidden = !!e.after, e.after && (setText($("a-big"), e.after.big), setText($("a-text"), e.after.text)), $("sharing").hidden = !e.shares, e.shares) {
        let x = e.shares;
        setText($("s-title"), x.title), $("s-note").hidden = !x.note, setText($("s-note"), x.note), swap($("s-table"), JSON.stringify([e.names, x.rows]), () => x.rows.length ? [el("table", { class: "ranked" }, el("thead", {}, el("tr", {}, ...["Cost", ...e.names].map((h) => el("th", { scope: "col" }, h)))), el("tbody", {}, ...x.rows.map(([a, b, c]) => el("tr", {}, el("th", { scope: "row" }, a), el("td", { "data-who": e.names[0] }, b), el("td", { "data-who": e.names[1] }, c)))))] : []);
      }
    }
    announce(e);
  }
  var pick = (name, v) => {
    document.querySelector(`input[name=${name}][value="${v}"]`).checked = !0;
  };
  function fill(f) {
    pick("people", String(f.people)), pick("pay", f.pay), pick("way", f.way), input("name-0").value = f.names[0], input("name-1").value = f.names[1], MONEY.forEach((k) => {
      input(k).value = f.money[k];
    }), ["rate", "years", "low", "high", "own"].forEach((k) => {
      input(k).value = f[k];
    }), setText($("said-clear"), ""), render();
  }
  var example = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, render();
  }, useExample = () => {
    fill(EXAMPLE), example(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    evaluate(read()).state === "blank" ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    example(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), input("price").focus();
  });
  $("clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), setText($("said-clear"), "Cleared.");
  });
  $("go").addEventListener("click", () => {
    $("results").scrollIntoView({ block: "start" }), $("h-res").focus({ preventScroll: !0 });
  });
  $("print").addEventListener("click", () => window.print());
  $("form").addEventListener("submit", (ev) => ev.preventDefault());
  var main = $("home"), changed = () => {
    setText($("said-clear"), ""), render();
  };
  main.addEventListener("input", changed);
  main.addEventListener("change", changed);
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  render();
  window.addEventListener("load", render);
  window.addEventListener("pageshow", () => {
    window.setTimeout(render, 0), $("example-note").hidden && sameForm(read(), EXAMPLE) && example(!0);
  });
})();
