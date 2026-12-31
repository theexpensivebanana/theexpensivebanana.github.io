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
  var divRoundHalfUp = (num, den) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den)));
  var toMonthly = (cents, freq) => {
    switch (freq) {
      case "monthly":
        return cents;
      case "twiceMonthly":
        return cents * 2;
      case "biweekly":
        return divRoundHalfUp(cents * 26, 12);
      case "weekly":
        return divRoundHalfUp(cents * 52, 12);
      case "yearly":
        return divRoundHalfUp(cents, 12);
    }
  };
  var formatMoney = (cents) => {
    let a = Math.abs(cents);
    return `${cents < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
  };
  var cleanText = (s, max, fallback) => {
    let t = s.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, max).join("").trim() || fallback;
  }, possessive = (name) => `${name}'s`, namesOf = (raw, fallback = DEFAULT_NAMES) => {
    let n = raw.map((x, i) => cleanText(x, LIMITS.maxName, fallback[i]));
    return n[0].toLowerCase() === n[1].toLowerCase() ? [`${n[0]} (A)`, `${n[1]} (B)`] : n;
  };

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

  // src/finance/paycheckGap.ts
  var LIMITS2 = { maxMoney: 1e8, maxFund: 1e9, maxMonths: 60 }, money = (what, x) => {
    if (!Number.isSafeInteger(x) || x < 0) throw new Error(`paycheckGap: ${what} must be a whole number of cents, $0 or more`);
  }, gapInMonth = (input2, stops, m) => Math.max(0, input2.basics - cameIn(input2, stops, m)), cameIn = ({ earners }, stops, m) => earners.reduce((s, e, i) => s + (stops.includes(i) ? e.stillIn && m <= e.stillIn.months ? e.stillIn.monthly : 0 : e.takeHome), 0), gapTotal = (input2, stops, months) => {
    let t = 0;
    for (let m = 1; m <= months; m++) t += gapInMonth(input2, stops, m);
    return t;
  }, periodsOf = (input2, stops) => {
    let ends = [...new Set(stops.map((i) => input2.earners[i].stillIn).filter((s) => !!s && s.monthly > 0 && s.months > 0).map((s) => s.months))].sort((a, b) => a - b);
    return [...ends, null].map((to, k) => {
      let from = k ? ends[k - 1] + 1 : 1;
      return { from, to, inEach: cameIn(input2, stops, from), gap: gapInMonth(input2, stops, from) };
    });
  }, oneCase = (input2, stops) => {
    let ends = [...new Set(stops.map((i) => input2.earners[i].stillIn).filter((s) => !!s && s.monthly > 0 && s.months > 0).map((s) => s.months))].sort((a, b) => a - b), last = ends.length ? ends[ends.length - 1] : 0, gapLater = gapInMonth(input2, stops, last + 1), left = input2.fund, n = 0;
    for (; n < last && left >= gapInMonth(input2, stops, n + 1); )
      left -= gapInMonth(input2, stops, n + 1), n++;
    let wholeMonths = n;
    if (n === last)
      if (gapLater === 0) wholeMonths = null;
      else {
        let more = Math.floor(left / gapLater);
        wholeMonths = n + more, left -= more * gapLater;
      }
    return { stops, periods: periodsOf(input2, stops), inFirst: cameIn(input2, stops, 1), gapFirst: gapInMonth(input2, stops, 1), inLater: cameIn(input2, stops, last + 1), gapLater, changesAfter: ends.length ? ends[0] : 0, wholeMonths, leftOver: wholeMonths === null ? input2.fund : left };
  };
  function paycheckGap(input2) {
    if (input2.earners.length < 1 || input2.earners.length > 2) throw new Error("paycheckGap: one or two people");
    if (money("basics", input2.basics), money("fund", input2.fund), input2.earners.forEach((e) => {
      if (money("take-home", e.takeHome), e.stillIn && (money("still in", e.stillIn.monthly), !Number.isInteger(e.stillIn.months) || e.stillIn.months < 0 || e.stillIn.months > LIMITS2.maxMonths))
        throw new Error("paycheckGap: months");
    }), input2.basics === 0) throw new Error("paycheckGap: no basics");
    let paid = input2.earners.map((e, i) => e.takeHome > 0 ? i : -1).filter((i) => i >= 0);
    if (!paid.length) throw new Error("paycheckGap: no paycheck");
    let pay = input2.earners.reduce((s, e) => s + e.takeHome, 0), cases = paid.map((i) => oneCase(input2, [i]));
    return paid.length === 2 && cases.push(oneCase(input2, paid)), { pay, basics: input2.basics, fund: input2.fund, shortNow: Math.max(0, input2.basics - pay), cases };
  }
  var goals = (input2, months) => {
    let of = (total) => ({ total, still: Math.max(0, total - input2.fund) });
    return { all: of(input2.basics * months), gap: (stops) => of(gapTotal(input2, stops, months)) };
  };

  // src/paycheck/model.ts
  var parseMonths = (raw) => {
    let s = raw.trim();
    if (s === "") return { state: "empty" };
    let m = /^\d{1,3}$/.test(s) ? Number(s) : NaN;
    return m >= 1 && m <= LIMITS2.maxMonths ? { state: "ok", value: m } : { state: "bad", error: `Use a whole number from 1 to ${LIMITS2.maxMonths}.` };
  }, plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  function evaluate(raw) {
    let two = raw.people === 2, rows = two ? raw.earners : [raw.earners[0]], both = namesOf([raw.earners[0].name, raw.earners[1].name], ["Person A", "Person B"]), names = two ? [...both] : [cleanText(raw.earners[0].name, 20, "You")], mine = (i) => two || raw.earners[0].name.trim() ? possessive(names[i]) : "Your", errors = {}, bad = [], missing = [], read = (key, what, f) => (f.state === "bad" && (errors[key] = f.error, bad.push({ field: key, text: `${what} can't be read.` })), f.state === "ok" ? f.value : null), monthly = rows.map((e, i) => {
      let f = parseMoney(e.take), v = read(`take-${i}`, `${mine(i)} income`, f);
      return f.state === "empty" && missing.push({ field: `take-${i}`, text: `Add ${mine(i) === "Your" ? "your" : mine(i)} income.${two ? " If there\u2019s none right now, type 0." : ""}` }), v === null ? null : toMonthly(v, e.freq);
    }), still = rows.map((e, i) => {
      let fm = parseMoney(e.still), fn = parseMonths(e.months), m = read(`still-${i}`, `${mine(i)} money that would still come in`, fm), n = read(`months-${i}`, `${mine(i)} number of months`, fn);
      return m !== null && m > 0 && fn.state === "empty" && missing.push({ field: `months-${i}`, text: "Add how many months that money would keep coming in." }), n !== null && fm.state === "empty" && missing.push({ field: `still-${i}`, text: "Add the monthly amount that would still come in, or clear its number of months." }), m !== null && m > 0 && n !== null ? { monthly: m, months: n } : null;
    }), fb = parseMoney(raw.basics), ff = parseMoney(raw.fund, LIMITS2.maxFund), basics = read("basics", "Your monthly basics", fb), fund = read("fund", "Your savings amount", ff);
    fb.state === "empty" ? missing.push({ field: "basics", text: "Add your monthly basics." }) : basics === 0 && missing.push({ field: "basics", text: "Add monthly basics above $0." }), ff.state === "empty" && missing.push({ field: "fund", text: "Add what you have set aside. If it\u2019s nothing right now, type 0." }), !missing.length && !bad.length && monthly.every((m) => m === 0) && missing.push({ field: "take-0", text: two ? "You entered $0 income for both of you. Add income for at least one to see what would change." : "Add income above $0 to see what would change." });
    let state = rows.some((e) => e.name.trim() || e.take.trim() || e.still.trim() || e.months.trim()) || raw.basics.trim() !== "" || raw.fund.trim() !== "" ? bad.length ? "invalid" : missing.length ? "missing" : "ready" : "blank", out = { state, names, errors, hidden: state === "invalid" ? bad : state === "missing" ? missing : [], monthly, input: null, result: null, cases: [], now: null };
    if (state !== "ready") return out;
    let input2 = { earners: monthly.map((m, i) => ({ takeHome: m, stillIn: still[i] })), basics, fund }, r = paycheckGap(input2);
    return out.input = input2, out.result = r, out.now = r.shortNow > 0 ? `Before anything changes, your basics are already ${formatMoney(r.shortNow)} a month more than ${two ? "your income together" : "your income"}. The months below include that.` : null, out.cases = r.cases.map((c) => view(c, input2, names, two, mine)), out;
  }
  var caseTitle = (stops, names, two) => two ? stops.length === 2 ? "If both incomes stopped" : `If ${possessive(names[stops[0]])} income stopped` : "If your income stopped";
  function view(c, input2, names, two, mine) {
    let one = c.periods.length === 1, when = (p) => p.to === null ? `from month ${p.from} on` : p.from === p.to ? `month ${p.from}` : `months ${p.from}\u2013${p.to}`, lines = c.periods.flatMap((p) => one ? [["Still coming in each month", formatMoney(p.inEach)], ["Short each month", formatMoney(p.gap)]] : [[`Still coming in, ${when(p)}`, formatMoney(p.inEach)], [`Short each month, ${when(p)}`, formatMoney(p.gap)]]), title = caseTitle(c.stops, names, two);
    if (c.wholeMonths === null) return { title, stops: c.stops, lines, headline: "Your basics would still be covered", detail: c.periods.some((p) => p.gap > 0) ? "Your savings would cover the short months." : "The money still coming in covers them, without using your savings." };
    let headline = c.wholeMonths === 0 ? "Less than 1 full month" : plural(c.wholeMonths, "full month"), detail = input2.fund === 0 ? "Nothing set aside yet. Any amount is a start." : `${formatMoney(input2.fund)} would cover the gap for ${c.wholeMonths === 0 ? "part of a month" : plural(c.wholeMonths, "full month")}${c.wholeMonths > 0 && c.leftOver > 0 ? `, with ${formatMoney(c.leftOver)} left toward the next one` : ""}.`;
    return { title, stops: c.stops, lines, headline, detail };
  }
  var goalView = (e, months, pick) => {
    if (!e.input || !e.result) return null;
    let g = goals(e.input, months), c = e.result.cases[pick] ?? e.result.cases[0], f = (x) => ({ total: formatMoney(x.total), still: formatMoney(x.still), done: x.still === 0 }), gap = g.gap(c.stops), title = e.cases[e.result.cases.indexOf(c)].title.replace(/^If /, "").replace(/ stopped$/, "");
    return { all: f(g.all), gap: gap.total > 0 ? f(gap) : null, words: title };
  };
  var earner = (name = "", take = "", still = "", months = "") => ({ name, take, freq: "monthly", still, months }), EXAMPLE = { people: 2, earners: [earner("Alex", "3,600"), earner("Sam", "2,400")], basics: "4,000", fund: "6,000" }, BLANK2 = { people: 2, earners: [earner(), earner()], basics: "", fund: "" }, sameForm = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // src/paycheck/app.ts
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
  var TWO = [0, 1], FIELDS = ["take-0", "still-0", "months-0", "take-1", "still-1", "months-1", "basics", "fund"], earner2 = (i) => ({ name: input(`name-${i}`).value, take: input(`take-${i}`).value, freq: $(`freq-${i}`).value, still: input(`still-${i}`).value, months: input(`months-${i}`).value }), readForm = () => ({ people: input("people-1").checked ? 1 : 2, earners: [earner2(0), earner2(1)], basics: input("basics").value, fund: input("fund").value });
  function goTo(id) {
    let f = $(id), d = f.closest("details");
    d && (d.open = !0), f.focus(), f.scrollIntoView({ block: "center" });
  }
  var notice = (text, alert, field) => {
    let p = el("div", {}, el("p", {}, text));
    if (field) {
      let b = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${text}` }, "Go to it");
      b.addEventListener("click", () => goTo(field)), p.append(b);
    }
    return el("div", { class: `notice${alert ? " alert" : ""}` }, p);
  }, swap = (holder, sig, make) => {
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...make()));
  };
  function renderErrors(e) {
    for (let id of FIELDS) {
      let f = input(id), msg = e.errors[id], show = !!msg && (document.activeElement !== f || f.dataset.shown === "1");
      show ? f.dataset.shown = "1" : msg || delete f.dataset.shown, (f.closest(".money") ?? f).classList.toggle("bad", show), show ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid");
      let err = $(`${id}-err`);
      err.hidden = !show, setText(err, show ? msg : "");
    }
  }
  var said = "", timer = 0;
  function periods(lines) {
    let groups = /* @__PURE__ */ new Map();
    for (let [label, amount] of lines) {
      let [what, when = ""] = label.split(", ");
      groups.set(when, [...groups.get(when) ?? [], [when ? what : label, amount]]);
    }
    return [...groups].flatMap(([when, rows]) => [...when ? [el("h4", { class: "when" }, when[0].toUpperCase() + when.slice(1))] : [], el("dl", {}, ...rows.map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b))))]);
  }
  function announce(e) {
    let msg = e.state === "blank" ? "" : e.state !== "ready" ? `Results hidden. ${e.hidden[0]?.text ?? ""}` : e.cases.map((c) => `${c.title}: ${c.headline}.`).join(" ");
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      msg !== said && (said = msg, $("status").textContent = msg);
    }, 900);
  }
  function exampleLabel(raw = readForm()) {
    let untouched = sameForm(raw, EXAMPLE) && !helperUsed();
    setText($("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($("example-clear"), untouched ? "Clear them" : "Clear everything"), showExampleTag(!$("example-note").hidden, untouched);
  }
  function render() {
    let raw = readForm(), e = evaluate(raw), solo = raw.people === 1;
    document.querySelector('.partner[data-p="1"]').hidden = solo, input("name-0").placeholder = solo ? "You" : "Person A", TWO.forEach((i) => {
      i < e.names.length && (document.querySelector(`.partner[data-p="${i}"]`).setAttribute("aria-label", e.names[i]), setText(document.querySelector(`label[for=freq-${i}]`), `${e.names[i]}: how often this is paid`));
      let m = e.monthly[i] ?? null;
      setText($(`conv-${i}`), m !== null && raw.earners[i].freq !== "monthly" ? `= ${formatMoney(m)} a month` : "");
    }), renderErrors(e), exampleLabel(raw);
    let ready = e.state === "ready";
    $("empty").hidden = e.state !== "blank", $("shown").hidden = !ready;
    let typing = e.state === "invalid" && e.hidden.length === 1 && document.activeElement?.id === e.hidden[0].field && document.activeElement.dataset.shown !== "1", notes = ready ? e.now ? [[e.now, !1]] : [] : e.state === "blank" ? [] : typing ? [["Results hidden until you finish typing.", !1]] : e.hidden.map((h) => [h.text, e.state === "invalid", h.field]);
    if (swap($("notices"), JSON.stringify(notes), () => notes.map(([t, a, f]) => notice(t, a, f))), ready) {
      swap($("cases"), JSON.stringify(e.cases), () => e.cases.map((c) => el(
        "section",
        { class: "case" },
        el("h3", {}, c.title),
        el("p", { class: "big" }, c.headline),
        el("p", { class: "note" }, c.detail),
        ...periods(c.lines)
      )));
      let which = $("which"), names = JSON.stringify(e.cases.map((c) => c.title)), keep = Number(which.value) || 0;
      which.dataset.sig !== names && (which.dataset.sig = names, which.replaceChildren(...e.cases.map((c, i) => el("option", { value: String(i) }, c.title.replace(/^If (.)(.*) stopped$/, (_, a, b) => a.toUpperCase() + b)))), which.value = String(keep < e.cases.length ? keep : 0)), $("which-box").hidden = e.cases.length < 2;
      let n = Number($("months").value), g = goalView(e, n, Number(which.value) || 0), span = `${n} ${n === 1 ? "month" : "months"}`, card = (h, x) => el("div", {}, el("h4", {}, h), el("p", { class: "big" }, x.total), el("p", { class: "note" }, x.done ? "You already have this much set aside." : `${x.still} still to save`));
      swap($("goals"), JSON.stringify([g, span]), () => [card(`${span} of all your basics`, g.all), ...g.gap ? [card(`${span} of the gap, if ${g.words} stopped`, g.gap)] : [el("div", {}, el("h4", {}, `If ${g.words} stopped`), el("p", {}, "There\u2019d be no gap to cover, with the numbers above."))]]), $("goal-note").hidden = !g.gap || g.gap.total === g.all.total;
    }
    announce(e);
  }
  var ROWS = ["Housing", "Utilities and phone", "Food", "Insurance and health", "Getting around", "Minimum debt payments", "Child or family care", "Anything else"], adderFields = ROWS.map((label, i) => {
    let f = el("input", { id: `add-${i}`, inputmode: "decimal", autocomplete: "off" });
    return $("adder-rows").append(el("li", { class: "addrow" }, el("label", { for: `add-${i}` }, label), el("div", { class: "money" }, el("span", { "aria-hidden": "true" }, "$"), f))), f;
  }), adderSum = () => {
    let t = 0;
    for (let f of adderFields) {
      let p = parseMoney(f.value);
      if (p.state === "bad") return null;
      p.state === "ok" && (t += p.value);
    }
    return t;
  }, renderAdder = () => {
    let t = adderSum();
    setText($("adder-sum"), t === null ? "Check the amounts" : formatMoney(t)), $("adder-use").disabled = !t;
  };
  $("adder-use").addEventListener("click", () => {
    let t = adderSum();
    t && (input("basics").value = formatMoney(t).slice(1), render(), input("basics").focus());
  });
  function fill(f) {
    input(f.people === 1 ? "people-1" : "people-2").checked = !0, TWO.forEach((i) => {
      let e = f.earners[i];
      input(`name-${i}`).value = e.name, input(`take-${i}`).value = e.take, $(`freq-${i}`).value = e.freq, input(`still-${i}`).value = e.still, input(`months-${i}`).value = e.months;
    }), input("basics").value = f.basics, input("fund").value = f.fund, $("months").value = "3", $("which").value = "0", adderFields.forEach((a) => {
      a.value = "";
    }), document.querySelectorAll("#form details").forEach((d) => {
      d.open = !1;
    }), setText($("said-clear"), ""), renderAdder(), render();
  }
  var helperUsed = () => adderFields.some((a) => a.value.trim() !== ""), example = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, exampleLabel();
  }, useExample = () => {
    fill(EXAMPLE), example(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    sameForm(readForm(), BLANK2) && !helperUsed() ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    example(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), input("take-0").focus();
  });
  $("clear").addEventListener("click", () => {
    fill(BLANK2), example(!1), setText($("said-clear"), "Cleared.");
  });
  var main = $("pay");
  $("form").addEventListener("submit", (ev) => ev.preventDefault());
  var changed = (ev) => {
    ev.target.id.startsWith("add-") ? (renderAdder(), exampleLabel()) : (setText($("said-clear"), ""), render());
  };
  main.addEventListener("input", changed);
  main.addEventListener("change", changed);
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  var jump = $("jump"), placeJump = () => {
    let hide = $("results").getBoundingClientRect().top < window.innerHeight * 0.7 || !!document.activeElement?.matches("input:not([type=radio])");
    (hide || !pressing) && (jump.hidden = hide);
  }, pressing = !1, waiting = 0, soon = () => {
    window.clearTimeout(waiting), waiting = window.setTimeout(placeJump, 300);
  }, lift = () => {
    pressing = !1, soon();
  };
  window.addEventListener("pointerdown", () => {
    pressing = !0;
  }, !0);
  window.addEventListener("pointerup", lift, !0);
  window.addEventListener("pointercancel", lift, !0);
  jump.addEventListener("click", () => {
    $("results").scrollIntoView({ block: "start" }), $("h-res").focus({ preventScroll: !0 });
  });
  window.addEventListener("scroll", placeJump, { passive: !0 });
  window.addEventListener("resize", placeJump);
  main.addEventListener("focusin", placeJump);
  main.addEventListener("focusout", soon);
  var again = () => {
    sameForm(readForm(), EXAMPLE) && example(!0), renderAdder(), render(), placeJump();
  };
  again();
  window.addEventListener("load", again);
  window.addEventListener("pageshow", () => {
    again(), window.setTimeout(again, 0);
  });
})();
