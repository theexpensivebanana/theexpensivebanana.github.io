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
  var divRoundHalfUp = (num, den) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den)));
  var formatMoney = (cents) => {
    let a = Math.abs(cents);
    return `${cents < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
  };
  var cleanText = (s, max, fallback) => {
    let t = s.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, max).join("").trim() || fallback;
  };

  // src/finance/debtPayoff.ts
  var LIMITS2 = { maxBalance: 2e8, maxRate: 99999, maxDebts: 15, maxMonths: 600, maxExtra: 1e7 }, monthInterest = (balance, rate) => divRoundHalfUp(balance * rate, 12e4), checked = (debts, extra2) => {
    let int = (x, max, what) => {
      if (!Number.isSafeInteger(x) || x < 0 || x > max) throw new Error(`debtPayoff: ${what}`);
    };
    if (!debts.length || debts.length > LIMITS2.maxDebts) throw new Error("debtPayoff: debts");
    int(extra2, LIMITS2.maxExtra, "extra"), debts.forEach((d) => {
      if (int(d.balance, LIMITS2.maxBalance, "balance"), int(d.rate, LIMITS2.maxRate, "rate"), int(d.min, LIMITS2.maxBalance, "minimum"), !d.balance) throw new Error("debtPayoff: nothing owed");
    });
  }, ranked = (debts, method) => debts.map((_, i) => i).sort((a, b) => (method === "rate" ? debts[b].rate - debts[a].rate || debts[a].balance - debts[b].balance : debts[a].balance - debts[b].balance || debts[b].rate - debts[a].rate) || a - b);
  function payoff(debts, extra2, method) {
    checked(debts, extra2);
    let left = debts.map((d) => BigInt(d.balance)), cost = debts.map(() => 0n), rate = debts.map((d) => BigInt(d.rate)), min = debts.map((d) => BigInt(d.min)), line = ranked(debts, method), order = [], budget = min.reduce((s, x) => s + x, BigInt(extra2)), sum = (a) => a.reduce((s, x) => s + x, 0n), paid = 0n, m = 0, before = sum(left);
    for (; left.some((x) => x > 0n) && m < LIMITS2.maxMonths; ) {
      m++;
      let pot = budget;
      before = sum(left), left.forEach((x, i) => {
        if (x > 0n) {
          let c = (x * rate[i] * 2n + 120000n) / 240000n;
          left[i] += c, cost[i] += c;
        }
      });
      let pay = (i, most) => {
        let p = [most, left[i], pot].reduce((a, b) => b < a ? b : a);
        left[i] -= p, pot -= p, paid += p;
      };
      debts.forEach((_, i) => pay(i, min[i])), line.forEach((i) => pay(i, pot)), line.forEach((i) => {
        left[i] === 0n && !order.some((o) => o.debt === i) && order.push({ debt: i, month: m, interest: Number(cost[i]) });
      });
    }
    let end = sum(left), done = end === 0n;
    return { done, months: m, interest: done ? Number(sum(cost)) : null, paid: done ? Number(paid) : null, order, trend: done ? null : end > before ? "growing" : end === before ? "flat" : "slow" };
  }
  function minimumsOnly(debts) {
    checked(debts, 0);
    let each = debts.map((d) => payoff([d], 0, "rate")), done = each.every((x) => x.done);
    return { done, trend: done ? null : ["growing", "flat", "slow"].find((t) => each.some((x) => x.trend === t)), months: Math.max(...each.map((x) => x.months)), interest: done ? each.reduce((s, x) => s + x.interest, 0) : null, paid: done ? each.reduce((s, x) => s + x.paid, 0) : null, order: each.map((x, debt) => ({ debt, month: x.months, interest: x.interest ?? 0 })).filter((o) => each[o.debt].done).sort((a, b) => a.month - b.month || a.debt - b.debt) };
  }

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

  // src/debtpayoff/model.ts
  var EMPTY = { name: "", balance: "", rate: "", min: "" }, BLANK2 = { debts: [EMPTY], extra: "" }, EXAMPLE = { debts: [{ name: "Store card", balance: "900", rate: "18", min: "35" }, { name: "Credit card", balance: "3,000", rate: "24", min: "90" }, { name: "Car loan", balance: "5,000", rate: "7", min: "150" }], extra: "150" }, isBlank = (d) => !(d.name + d.balance + d.rate + d.min).trim(), sameForm = (a, b) => JSON.stringify(a) === JSON.stringify(b), parseRate = (raw) => {
    let s = raw.trim().replace(/\s*%$/, "");
    if (!raw.trim()) return { state: "empty" };
    if (!/^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return { state: "bad", error: "Type a yearly rate like 22.5, from 0 to 999.99." };
    let [i, f = ""] = s.split(".");
    return { state: "ok", value: Number(i || "0") * 100 + Number((f + "00").slice(0, 2)) };
  }, span = (m) => {
    let y = Math.floor(m / 12), r = m % 12, p = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    return [y ? p(y, "year") : "", r ? p(r, "month") : ""].filter(Boolean).join(" ");
  }, YEARS = LIMITS2.maxMonths / 12, NEVER = `Not paid off within ${YEARS} years`, TITLES = { rate: ["Highest rate first", "Also called the debt avalanche.", "Extra money goes to the debt with the highest interest rate."], small: ["Smallest balance first", "Also called the debt snowball.", "Extra money goes to the debt you owe least on."] }, WHY = { growing: "With these payments, the total you owe would keep going up, because the interest added each month is more than what\u2019s paid.", flat: "With these payments, the total you owe would stay the same.", slow: `With these payments, the total goes down, but too slowly to finish in ${YEARS} years.` }, minimumNote = (d) => {
    let c = monthInterest(d.balance, d.rate);
    return d.min > c ? null : d.min < c ? `${d.name}: the minimum is less than the monthly interest, so on the minimum alone this balance would grow.` : c === 0 ? `${d.name}: with a $0 minimum and no interest to add, this balance only goes down when extra money reaches it.` : `${d.name}: the minimum only covers the monthly interest, so on the minimum alone this balance would stay the same.`;
  };
  function evaluate(raw) {
    let errors = {}, bad = [], missing = [], debts = [], read2 = (field, what, f, need) => (f.state === "bad" && (errors[field] = f.error, bad.push({ field, text: `${what} can\u2019t be read. ${f.error}` })), f.state === "empty" && need && missing.push({ field, text: need }), f.state === "ok" ? f.value : null);
    raw.debts.forEach((d, i) => {
      if (isBlank(d)) return;
      let name = cleanText(d.name, 40, `Debt ${i + 1}`), balance = read2(`balance-${i}`, `The balance on ${name}`, parseMoney(d.balance, LIMITS2.maxBalance), `Add what you owe on ${name}.`), rate = read2(`rate-${i}`, `The rate on ${name}`, parseRate(d.rate), `Add the interest rate on ${name}. If it has none, type 0.`), min = read2(`min-${i}`, `The minimum on ${name}`, parseMoney(d.min, LIMITS2.maxBalance), `Add the smallest payment ${name} asks for each month.`);
      balance !== null && rate !== null && min !== null && balance > 0 && debts.push({ name, balance, rate, min });
    });
    let extra2 = read2("extra", "The extra amount", parseMoney(raw.extra, LIMITS2.maxExtra), null) ?? 0, typed = raw.debts.some((d) => !isBlank(d)) || raw.extra.trim() !== "";
    typed && !bad.length && !missing.length && !debts.length && missing.push({ field: "balance-0", text: raw.debts.some((d) => !isBlank(d)) ? "Every balance here is $0, so there\u2019s nothing left to pay off." : "Add at least one debt." });
    let state = typed ? bad.length ? "invalid" : missing.length ? "missing" : "ready" : "blank", out = { state, errors, hidden: state === "invalid" ? bad : state === "missing" ? missing : [], owed: "", monthly: "", methods: [], compare: "", minimums: "", grows: [] };
    if (state !== "ready") return out;
    let total = debts.reduce((s, d) => s + d.min, 0) + extra2, R = { rate: payoff(debts, extra2, "rate"), small: payoff(debts, extra2, "small") }, M = minimumsOnly(debts);
    out.owed = formatMoney(debts.reduce((s, d) => s + d.balance, 0)), out.monthly = formatMoney(total), out.grows = debts.map(minimumNote).filter((x) => x !== null);
    let view = (id, r) => ({
      id,
      title: TITLES[id][0],
      also: TITLES[id][1],
      how: TITLES[id][2],
      done: r.done,
      time: r.done ? `About ${span(r.months)}` : NEVER,
      interest: r.interest === null ? "" : formatMoney(r.interest),
      total: r.paid === null ? "" : formatMoney(r.paid),
      first: r.order.length ? `First debt gone: ${debts[r.order[0].debt].name}, in about ${span(r.order[0].month)}` : "",
      why: r.trend ? WHY[r.trend] : "",
      aim: ranked(debts, id).map((i) => debts[i].name),
      steps: [...r.order.map((o) => ({ name: debts[o.debt].name, when: span(o.month), interest: formatMoney(o.interest) })), ...ranked(debts, id).filter((i) => !r.order.some((o) => o.debt === i)).map((i) => ({ name: debts[i].name, when: NEVER, interest: "\u2014" }))]
    });
    return out.methods = [view("rate", R.rate), view("small", R.small)], out.compare = comparison(debts, R), out.minimums = M.done ? `For comparison, paying only these minimums, without moving them on as each debt ends: about ${span(M.months)} and ${formatMoney(M.interest)} in interest.` : `For comparison, paying only these minimums, without moving them on as each debt ends: at least one debt wouldn\u2019t be paid off within ${YEARS} years.`, out;
  }
  function comparison(debts, R) {
    if (debts.length === 1) return "With one debt, both ways are the same.";
    let months = (n) => `${n} ${n === 1 ? "month" : "months"}`, { rate, small } = R, HI = TITLES.rate[0], LO = TITLES.small[0];
    if (!rate.done && !small.done) return `With these numbers, neither way finishes within ${YEARS} years. A higher payment or a lower rate would change that.`;
    if (rate.done !== small.done) return `With these numbers, only ${(rate.done ? HI : LO).toLowerCase()} finishes within ${YEARS} years. Different numbers can come out differently.`;
    if (JSON.stringify(rate.order) === JSON.stringify(small.order)) return "With these numbers, both ways come out the same.";
    let di = small.interest - rate.interest, dm = small.months - rate.months, df = small.order[0].month - rate.order[0].month;
    return [
      di === 0 ? "Both cost the same interest." : `${di > 0 ? HI : LO} costs about ${formatMoney(Math.abs(di))} less in interest.`,
      dm === 0 ? "Both finish in the same month." : `${dm > 0 ? HI : LO} finishes ${months(Math.abs(dm))} sooner.`,
      df === 0 ? "Both clear a first debt in the same month." : `${df > 0 ? HI : LO} clears a first debt ${months(Math.abs(df))} sooner.`,
      "Both work. Pick the one you\u2019ll keep up."
    ].join(" ");
  }

  // src/debtpayoff/app.ts
  var $ = (id) => {
    let e = document.getElementById(id);
    if (!e) throw new Error(`missing #${id}`);
    return e;
  }, setText = (n, t) => {
    n.textContent !== t && (n.textContent = t);
  };
  function el(tag, attrs = {}, ...kids) {
    let n = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n.append(...kids), n;
  }
  var list = $("rows"), boxes = [], extra = $("extra"), next = 0;
  function addRow(d) {
    let k = next++, name = el("input", { class: "text", id: `n-${k}`, maxlength: "40", autocomplete: "off", placeholder: "Like \u201CCredit card\u201D" }), make = (key, label, sign) => {
      let f = el("input", { id: `${key}-${k}`, inputmode: "decimal", autocomplete: "off", "aria-describedby": `${key}-${k}-err` }), err = el("p", { class: "err", id: `${key}-${k}-err`, hidden: "" }), mark = el("span", { "aria-hidden": "true" }, sign);
      return f.dataset.k = key, { f, err, node: el("div", {}, el("label", { for: f.id }, label), el("div", { class: "money" }, ...sign === "$" ? [mark, f] : [f, mark]), err) };
    }, balance = make("balance", "You owe", "$"), rate = make("rate", "Yearly interest rate", "%"), min = make("min", "Minimum a month", "$"), remove = el("button", { type: "button", class: "link" }, "Remove"), node = el("li", { class: "sub" }, el("div", { class: "f" }, el("label", { for: `n-${k}` }, "Name ", el("small", {}, "optional")), name), balance.node, el("div", { class: "pair" }, rate.node, min.node), el("div", { class: "rowfoot" }, el("span", {}), remove));
    name.value = d.name, balance.f.value = d.balance, rate.f.value = d.rate, min.f.value = d.min;
    let box = { node, name, f: { balance: balance.f, rate: rate.f, min: min.f }, err: { balance: balance.err, rate: rate.err, min: min.err }, remove };
    return remove.addEventListener("click", () => {
      let i = boxes.indexOf(box);
      boxes.splice(i, 1), node.remove(), boxes.length || addRow(EMPTY), render(), boxes[Math.min(i, boxes.length - 1)].name.focus();
    }), boxes.push(box), list.append(node), box;
  }
  var read = () => ({ debts: boxes.map((b) => ({ name: b.name.value, balance: b.f.balance.value, rate: b.f.rate.value, min: b.f.min.value })), extra: extra.value }), fieldOf = (id) => {
    if (id === "extra") return extra;
    let [k, i] = id.split("-");
    return (boxes[Number(i)] ?? boxes[0]).f[k];
  }, swap = (holder, sig, make) => {
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...make()));
  }, said = "", timer = 0;
  function announce(e) {
    let m = e.state === "blank" ? "" : e.state !== "ready" ? `Results hidden. ${e.hidden[0]?.text ?? ""}` : `Estimates. ${e.methods.map((x) => x.done ? `${x.title}: ${x.time.toLowerCase()}, about ${x.interest} interest.` : `${x.title}: ${x.time.toLowerCase()}.`).join(" ")}`;
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      m !== said && (said = m, $("status").textContent = m);
    }, 900);
  }
  var picked = () => $("order-small").checked ? "small" : "rate";
  function showError(f, err, msg) {
    let show = !!msg && (document.activeElement !== f || f.dataset.shown === "1");
    show ? f.dataset.shown = "1" : msg || delete f.dataset.shown, f.closest(".money").classList.toggle("bad", show), show ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid"), err.hidden = !show, setText(err, show ? msg : "");
  }
  function render() {
    let raw = read(), e = evaluate(raw), ready = e.state === "ready";
    boxes.forEach((b, i) => {
      ["balance", "rate", "min"].forEach((k) => showError(b.f[k], b.err[k], e.errors[`${k}-${i}`])), b.remove.setAttribute("aria-label", `Remove ${raw.debts[i].name.trim() || `debt ${i + 1}`}`);
    }), showError(extra, $("extra-err"), e.errors.extra), $("add").disabled = boxes.length >= LIMITS2.maxDebts;
    let untouched = sameForm(raw, EXAMPLE);
    setText($("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($("example-clear"), untouched ? "Clear them" : "Clear everything"), showExampleTag(!$("example-note").hidden, untouched), $("empty").hidden = e.state !== "blank", $("shown").hidden = !ready, $("go").hidden = !ready;
    let notes = e.hidden.length > 0 && !!document.activeElement?.closest(".sub, #extra-box") && document.activeElement.matches("input") && e.state === "missing" ? [["Your results appear when each debt has what you owe, its interest rate and its minimum.", !1]] : e.hidden.map((h) => [h.text, e.state === "invalid", h.field]);
    if (ready && notes.push(...e.grows.map((g) => [g, !1])), swap($("notices"), JSON.stringify(notes), () => notes.map(([t, alert, field]) => {
      let inner = el("div", {}, el("p", {}, t));
      if (field) {
        let go = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${t}` }, "Go to it");
        go.addEventListener("click", () => {
          let f = fieldOf(field);
          f.focus(), f.scrollIntoView({ block: "center" });
        }), inner.append(go);
      }
      return el("div", { class: `notice${alert ? " alert" : ""}` }, inner);
    })), ready) {
      setText($("sum"), `You owe ${e.owed}. This assumes you pay ${e.monthly} in total each month until it\u2019s gone.`);
      let line = (a, b) => el("div", {}, el("dt", {}, a), el("dd", {}, b));
      swap($("ways"), JSON.stringify(e.methods), () => e.methods.map((m) => el(
        "section",
        { class: `way2${m.done ? "" : " undone"}` },
        el("h3", {}, m.title),
        el("p", { class: "note" }, `${m.also} ${m.how}`),
        el("p", { class: "big" }, m.time),
        ...m.done ? [el("dl", {}, line("Estimated interest", m.interest), line("Estimated total repaid", m.total))] : [el("p", {}, m.why)],
        ...m.first ? [el("p", { class: "note" }, `${m.first}.`)] : []
      ))), setText($("compare"), e.compare), setText($("minimums"), e.minimums), swap($("plans"), JSON.stringify(e.methods.map((m) => [m.aim, m.steps])), () => e.methods.map((m) => el(
        "div",
        { class: "plan", "data-m": m.id },
        el("h3", {}, m.title),
        ...m.aim.length > 1 ? [el("p", {}, el("b", {}, "Extra money goes to: "), m.aim.join(", then "), ".")] : [],
        el("table", { class: "ranked" }, el("caption", {}, "When each debt would be gone, soonest first"), el("thead", {}, el("tr", {}, ...["Debt", "Gone in about", "Est. interest"].map((h) => el("th", { scope: "col" }, h)))), el("tbody", {}, ...m.steps.map((x) => el("tr", {}, el("th", { scope: "row" }, x.name), el("td", {}, x.when), el("td", {}, x.interest)))))
      ))), $("plans").dataset.show = picked();
    }
    announce(e);
  }
  function fill(f) {
    boxes.splice(0).forEach((b) => b.node.remove()), f.debts.forEach(addRow), extra.value = f.extra, $("order-rate").checked = !0, setText($("said-clear"), ""), render();
  }
  var example = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, render();
  }, useExample = () => {
    fill(EXAMPLE), example(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    let r = read();
    r.debts.every(isBlank) && !r.extra.trim() ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    example(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), boxes[0].name.focus();
  });
  $("clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), setText($("said-clear"), "Cleared.");
  });
  $("add").addEventListener("click", () => {
    let b = addRow(EMPTY);
    render(), b.name.focus();
  });
  $("go").addEventListener("click", () => {
    $("results").scrollIntoView({ block: "start" }), $("h-res").focus({ preventScroll: !0 });
  });
  $("print").addEventListener("click", () => window.print());
  var main = $("debts");
  $("form").addEventListener("submit", (ev) => ev.preventDefault());
  var changed = () => {
    setText($("said-clear"), ""), render();
  };
  main.addEventListener("input", changed);
  main.addEventListener("change", changed);
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  addRow(EMPTY);
  render();
  window.addEventListener("load", render);
  window.addEventListener("pageshow", () => {
    window.setTimeout(render, 0), $("example-note").hidden && sameForm(read(), EXAMPLE) && example(!0);
  });
})();
