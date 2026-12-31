"use strict";
(() => {
  // src/site/exampleTag.ts
  var exampleTag = (shown, untouched) => shown ? untouched ? "Example numbers" : "Example numbers, with your changes" : "", exampleLine = (shown, untouched) => shown ? untouched ? `EXAMPLE NUMBERS (not a real household)

` : `BASED ON EXAMPLE NUMBERS, with changes

` : "";
  function showExampleTag(shown, untouched) {
    let n = document.getElementById("ex-tag"), t = exampleTag(shown, untouched);
    n && (n.hidden = !t, n.textContent !== t && (n.textContent = t));
  }

  // src/finance/split.ts
  var LIMITS = { maxMoney: 1e8, maxTarget: 1e9, minMonths: 1, maxMonths: 120, maxBills: 20, maxOwn: 10, maxGoals: 5, maxName: 20, maxLabel: 40 };
  var divRoundHalfUp = (num, den) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den)));
  var formatMoney = (cents2) => {
    let a = Math.abs(cents2);
    return `${cents2 < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
  };
  var cleanText = (s, max, fallback) => {
    let t = s.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, max).join("").trim() || fallback;
  };

  // src/finance/weddingFuture.ts
  var HORIZON = 600, LIMITS2 = { maxMoney: 1e8, maxAprBps: 9999, maxApyBps: 2e3, maxLoanMonths: 120, maxGoals: 6, maxLabel: 30, yearsAhead: 10 }, CAP = 1e14, BPS_YEAR = 12e4, monthInterest = (balance, aprBps) => divRoundHalfUp(balance * aprBps, BPS_YEAR), monthlyRate = (apyBps) => Math.pow(1 + apyBps / 1e4, 1 / 12) - 1, loanPayment = (principal, aprBps, months) => {
    if (principal <= 0) return 0;
    if (aprBps === 0) return Math.ceil(principal / months);
    let r = aprBps / BPS_YEAR;
    return Math.max(1, Math.round(principal * r / (1 - Math.pow(1 + r, -months))));
  }, shareOf = (price, bps) => Number((BigInt(price) * BigInt(bps) + 9999n) / 10000n), need = (cond, field) => {
    if (!cond) throw new Error(`weddingFuture: invalid ${field}`);
  }, cents = (n, field) => need(Number.isSafeInteger(n) && n >= 0, field), rate = (n, field) => need(Number.isInteger(n) && n >= 0 && n < 1e4, field);
  function validate(p) {
    for (let k of ["saved", "keepAside", "monthly", "budget", "help"]) cents(p[k], k);
    need(p.keepAside <= p.saved, "keepAside"), need(Number.isInteger(p.weddingMonth) && p.weddingMonth >= 0 && p.weddingMonth <= HORIZON, "weddingMonth"), rate(p.savingsApyBps, "savingsApyBps");
    let b = p.borrowing;
    b.kind !== "none" && (b.amount !== "gap" && cents(b.amount, "borrowing.amount"), rate(b.aprBps, "borrowing.aprBps"), b.kind === "card" ? (cents(b.monthlyPayment, "borrowing.monthlyPayment"), need(b.monthlyPayment > 0, "borrowing.monthlyPayment")) : need(Number.isInteger(b.months) && b.months >= 1 && b.months <= LIMITS2.maxLoanMonths, "borrowing.months")), need(new Set(p.goals.map((g) => g.id)).size === p.goals.length, "goal ids");
    for (let g of p.goals)
      g.kind === "savings" ? cents(g.target, `goal ${g.id}`) : (cents(g.balance, `goal ${g.id}`), rate(g.aprBps, `goal ${g.id}`), cents(g.usualPayment, `goal ${g.id}`));
  }
  function runPlan(plan) {
    validate(plan);
    let { monthly: C, weddingMonth: W, borrowing: B, goals } = plan, i = monthlyRate(plan.savingsApyBps), grow = (x) => i === 0 ? x : Math.min(CAP, Math.round(x * (1 + i))), notes = /* @__PURE__ */ new Set();
    plan.help > plan.budget && notes.add("HELP_OVER_BUDGET");
    let toPay = Math.max(0, plan.budget - plan.help), pot = plan.saved - plan.keepAside, owed = 0, wedding = null, debt = { payment: 0, lastDue: null, lastShort: 0, interest: 0, repaid: 0, owed: 0, paidOffMonth: null, payments: 0 }, balance = goals.map((g) => g.kind === "debt" ? g.balance : 0), out = goals.map((g) => ({ id: g.id, label: g.label, month: null, amount: null, byItself: !1 }));
    goals.forEach((g) => {
      g.kind === "debt" && g.balance > 0 && monthInterest(g.balance, g.aprBps) >= g.usualPayment && notes.add("DEBT_GROWS");
    });
    let fillGoals = (m) => {
      for (let k = 0; k < goals.length; k++) {
        if (out[k].month !== null) continue;
        let g = goals[k], amount = g.kind === "savings" ? g.target : balance[k];
        if (pot < amount) return;
        pot -= amount, balance[k] = 0, out[k] = { ...out[k], month: m, amount };
      }
    }, payWedding = (m) => {
      let gap = Math.max(0, toPay - pot), borrowed = B.kind === "none" ? 0 : B.amount === "gap" ? gap : Math.min(B.amount, toPay);
      borrowed > gap && notes.add("BORROWING_MORE_THAN_GAP");
      let fromSavings = toPay - borrowed;
      if (fromSavings > pot) return { status: "short", shortBy: fromSavings - pot, savedByThen: pot, need: toPay, borrowed };
      if (borrowed > 0 && B.kind === "card") {
        let firstInterest = monthInterest(borrowed, B.aprBps);
        if (B.monthlyPayment <= firstInterest) return { status: "cardNeverPaid", payment: B.monthlyPayment, firstInterest, savedByThen: pot, borrowed };
        debt.payment = Math.min(B.monthlyPayment, borrowed + firstInterest);
      }
      return borrowed > 0 && B.kind === "loan" && (debt.payment = loanPayment(borrowed, B.aprBps, B.months)), debt.payment > C ? { status: "paymentTooBig", payment: debt.payment, monthly: C, savedByThen: pot, borrowed } : (wedding = { month: m, need: toPay, savedByThen: pot, fromSavings, borrowed, left: pot - fromSavings }, pot -= fromSavings, owed = borrowed, null);
    };
    for (let m = 0; m <= HORIZON; m++) {
      if (m > 0 && (pot = grow(pot), goals.forEach((g, k) => {
        g.kind !== "debt" || out[k].month !== null || (balance[k] = Math.max(0, Math.min(CAP, balance[k] + monthInterest(balance[k], g.aprBps)) - g.usualPayment), balance[k] === 0 && (out[k] = { ...out[k], month: m, amount: 0, byItself: !0 }));
      }), pot += C, wedding !== null && owed > 0 && B.kind !== "none")) {
        let interest = monthInterest(owed, B.aprBps);
        owed += interest, debt.interest += interest, debt.payments++;
        let due = B.kind === "loan" && debt.payments >= B.months ? owed : Math.min(debt.payment, owed), pay = Math.min(due, pot);
        B.kind === "loan" && debt.lastDue === null && due === owed && (debt.lastDue = due, debt.lastShort = due - pay), owed -= pay, pot -= pay, debt.repaid += pay, owed === 0 && (debt.paidOffMonth = m);
      }
      if (m === W) {
        let stop = payWedding(m);
        if (stop) return stop;
      }
      if (wedding !== null && (fillGoals(m), owed === 0 && out.every((g) => g.month !== null)))
        break;
    }
    return debt.owed = owed, out.some((g) => g.month === null) && notes.add("GOAL_NOT_REACHED"), { status: "ok", wedding, debt, goals: out, notes: [...notes] };
  }
  function earliestCovered(plan) {
    let toPay = Math.max(0, plan.budget - plan.help), i = monthlyRate(plan.savingsApyBps), pot = plan.saved - plan.keepAside;
    for (let m = 0; m <= HORIZON; m++)
      if (m > 0 && (pot = Math.min(CAP, Math.round(pot * (1 + i))) + plan.monthly), pot >= toPay) return m;
    return null;
  }
  function compare(a, b) {
    return a.status !== "ok" || b.status !== "ok" ? null : {
      goals: a.goals.map((g, k) => {
        let x = g.month, y = b.goals[k].month;
        return { id: g.id, label: g.label, months: [x, y], later: x === null || y === null ? null : x - y };
      }),
      interestDifference: a.debt.interest - b.debt.interest
    };
  }
  var monthsUntil = (from, to) => (to.y - from.y) * 12 + (to.m - from.m), addMonths = (from, n) => {
    let k = from.y * 12 + (from.m - 1) + n;
    return { y: Math.floor(k / 12), m: k % 12 + 1 };
  }, MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], monthLabel = (d, short = !1) => `${short ? MONTH_NAMES[d.m - 1].slice(0, 3) : MONTH_NAMES[d.m - 1]} ${d.y}`;

  // src/split/model.ts
  var parseMoney = (raw, max = LIMITS.maxMoney) => {
    let t = raw.trim();
    if (t === "") return { state: "empty" };
    let s = t.replace(/^\$\s*/, "");
    if (/^[-−–]/.test(t) || /^[-−–]/.test(s)) return { state: "bad", error: "Use $0 or more." };
    if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d*)?$/.test(s) && !/^\.\d+$/.test(s)) return { state: "bad", error: "Type an amount like 1,500 or 1500.50." };
    let [int, frac = ""] = s.replace(/,/g, "").split(".");
    if (/[1-9]/.test(frac.slice(2))) return { state: "bad", error: "Use at most two decimal places, like 1500.50." };
    let cents2 = Number(int || "0") * 100 + Number((frac + "00").slice(0, 2));
    return Number.isSafeInteger(cents2) && cents2 <= max ? { state: "ok", value: cents2 } : { state: "bad", error: `Use an amount up to ${formatMoney(max)}.` };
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

  // src/weddingfuture/model.ts
  var GOAL_NAMES = { home: "Down payment on a home", emergency: "Emergency fund", family: "Family plans", trip: "Honeymoon or trip", debt: "Paying off a debt", other: "Something else" }, SHORT_NAMES = { ...GOAL_NAMES, home: "Down payment", debt: "Debt", other: "Your goal" }, parseRate = (raw, max) => {
    let t = raw.trim(), s = t.replace(/\s*%$/, "");
    if (t === "") return { state: "empty" };
    let range = `Type a percentage from 0 to ${max / 100}.`;
    if (!/^\d+(\.\d*)?$/.test(s) && !/^\.\d+$/.test(s)) return { state: "bad", error: range };
    let [i, dec = ""] = s.split("."), f = dec.replace(/0+$/, "");
    if (f.length > 2) return { state: "bad", error: "Use at most two decimal places, like 22.36." };
    let v = Number(i || "0") * 100 + Number((f + "00").slice(0, 2));
    return v <= max ? { state: "ok", value: v } : { state: "bad", error: range };
  }, parseWhole = (raw, min, max) => {
    let s = raw.trim();
    if (s === "") return { state: "empty" };
    let v = /^\d{1,4}$/.test(s) ? Number(s) : NaN;
    return v >= min && v <= max ? { state: "ok", value: v } : { state: "bad", error: `Use a whole number from ${min} to ${max}.` };
  }, money = (c) => formatMoney(c).replace(/\.00$/, ""), duration = (n) => {
    let p = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
    return n < 24 ? p(n, "month") : n % 12 ? `${p(Math.floor(n / 12), "year")}, ${p(n % 12, "month")}` : p(n / 12, "year");
  }, inTime = (n) => n === 0 ? "this month" : `in ${duration(n)}`, blankGoal = (g) => g.type === "" && ![g.name, g.amount, g.price, g.pct, g.essentials, g.count, g.apr, g.pays].some((x) => x.trim());
  function evaluate(raw, today2) {
    let errors = {}, hidden = [], missing = [], unfinished = [], leftOut = {}, read = (field, what, f) => (f.state === "bad" && (errors[field] = f.error, hidden.push({ field, text: `${what} can't be used yet. ${f.error}` })), f.state === "ok" ? f.value : null), must = (field, what, f, ask) => (f.state === "empty" && missing.push({ field, text: ask }), read(field, what, f)), saved = must("saved", "What you've saved", parseMoney(raw.saved), "Add what you've saved so far. If that's nothing yet, type 0."), monthly = must("monthly", "Your monthly saving", parseMoney(raw.monthly), "Add what you can save each month. If that's nothing right now, type 0."), aside = read("aside", "The amount to keep aside", parseMoney(raw.aside)) ?? 0;
    saved !== null && aside > saved && (errors.aside = "That's more than you've saved.", hidden.push({ field: "aside", text: `You can't keep ${money(aside)} aside out of ${money(saved)} saved.` }));
    let apy = read("apy", "The savings rate", parseRate(raw.apy, LIMITS2.maxApyBps)) ?? 0, wedding = null;
    raw.month === "" || raw.year === "" ? missing.push({ field: raw.month === "" ? "month" : "year", text: raw.month === "" && raw.year === "" ? "Choose the month and year of the wedding." : raw.month === "" ? "Choose the month of the wedding." : "Choose the year of the wedding." }) : wedding = { y: Number(raw.year), m: Number(raw.month) };
    let until = wedding ? monthsUntil(today2, wedding) : 0, passed = wedding !== null && until < 0, budget = must("budget", "The wedding budget", parseMoney(raw.budget), "Add a wedding budget. Any amount is fine."), second = read("budget2", "The second budget", parseMoney(raw.budget2)), help = read("help", "The help from others", parseMoney(raw.help)) ?? 0, borrowing = { kind: "none" };
    if (raw.borrow !== "none") {
      let amount = raw.howMuch === "gap" ? "gap" : must("amount", "The amount to borrow", parseMoney(raw.amount), "Add how much you'd borrow, or choose \u201COnly what we're short\u201D."), apr = must("apr", "The interest rate", parseRate(raw.apr, LIMITS2.maxAprBps), raw.borrow === "loan" ? "Add the interest rate on the loan." : "Add the card's interest rate (APR).");
      if (raw.borrow === "card") {
        let f = parseMoney(raw.payment);
        f.state === "ok" && f.value === 0 && (f = { state: "bad", error: "Use an amount above $0." });
        let monthlyPayment = must("payment", "The card payment", f, "Add what you'd pay on the card each month.");
        amount !== null && apr !== null && monthlyPayment !== null && (borrowing = { kind: "card", amount, aprBps: apr, monthlyPayment });
      } else {
        let months = must("months", "The number of months", parseWhole(raw.months, 1, LIMITS2.maxLoanMonths), "Add how many months you'd take to pay the loan back.");
        amount !== null && apr !== null && months !== null && (borrowing = { kind: "loan", amount, aprBps: apr, months });
      }
    }
    let goals = [], used = /* @__PURE__ */ new Map(), goalAmounts = raw.goals.map((g, i) => {
      if (blankGoal(g)) return null;
      let key = (f) => `goal-${i}-${f}`, named = cleanText(g.name, LIMITS2.maxLabel, ""), base = g.type === "" ? `Goal ${i + 1}` : (g.type === "debt" || g.type === "other") && named ? named : SHORT_NAMES[g.type], n = (used.get(base.toLowerCase()) ?? 0) + 1;
      used.set(base.toLowerCase(), n);
      let label = n > 1 ? `${base} (${n})` : base, what = `\u201C${label}\u201D`, leave = (f, need2) => (leftOut[key(f)] = `Not included yet: ${need2}`, unfinished.push({ field: key(f), text: `${what} is not included in these results: ${need2}` }), null), positive = (f) => f.state === "ok" && f.value === 0 ? { state: "bad", error: "Use an amount above $0." } : f;
      if (g.type === "") return leave("type", "choose what it is, or remove it.");
      let all = (fs) => {
        let v = fs.map(([f, w, field]) => read(key(f), `${what} ${w}`, field));
        if (fs.some(([, , field]) => field.state === "bad")) return null;
        let blank = fs.find(([, , field]) => field.state === "empty");
        return blank ? leave(blank[0], blank[3]) : v;
      };
      if (g.type === "debt") {
        let v = all([["amount", "balance", positive(parseMoney(g.amount)), "add what you owe today."], ["apr", "interest rate", parseRate(g.apr, LIMITS2.maxAprBps), "add its interest rate. If it has none, type 0."], ["pays", "usual payment", parseMoney(g.pays), "add what you already pay on it each month. If that's nothing, type 0."]]);
        return v && goals.push({ id: `g${i}`, label, kind: "debt", balance: v[0], aprBps: v[1], usualPayment: v[2] }), null;
      }
      let target, sum = !1;
      if (g.how === "work" && g.type === "home") {
        let v = all([["price", "price", positive(parseMoney(g.price, 1e9)), "add a home price."], ["pct", "percentage", parseRate(g.pct, 1e4), "add the percentage you'd put down."]]);
        if (!v) return null;
        [target, sum] = [shareOf(v[0], v[1]), !0];
      } else if (g.how === "work" && g.type === "emergency") {
        let v = all([["essentials", "monthly essentials", positive(parseMoney(g.essentials)), "add what your essentials cost each month."], ["count", "number of months", parseWhole(g.count, 1, 36), "add how many months you'd like to cover."]]);
        if (!v) return null;
        [target, sum] = [v[0] * v[1], !0];
      } else {
        let v = all([["amount", "amount", positive(parseMoney(g.amount)), "add an amount, or remove it."]]);
        if (!v) return null;
        target = v[0];
      }
      return target === 0 ? leave(g.type === "home" ? "pct" : "amount", "its amount comes to $0.") : (goals.push({ id: `g${i}`, label, kind: "savings", target }), sum ? target : null);
    });
    budget !== null && second !== null && budget === second && unfinished.push({ field: "budget2", text: `Both budgets are ${money(budget)}. Type a different second budget to compare.` });
    let state = [raw.saved, raw.monthly, raw.aside, raw.apy, raw.month, raw.year, raw.budget, raw.budget2, raw.help, raw.amount, raw.apr, raw.payment, raw.months].some((x) => x.trim()) || raw.borrow !== "none" || raw.goals.some((g) => !blankGoal(g)) ? hidden.length ? "invalid" : missing.length ? "missing" : "ready" : "blank", views = [];
    if (state === "ready" && saved !== null && monthly !== null && budget !== null) {
      let base = { saved, keepAside: aside, monthly, weddingMonth: Math.max(0, until), help, savingsApyBps: apy, borrowing, goals }, add = (b, field) => {
        let plan = { ...base, budget: b };
        views.push({ budget: b, field, plan, result: runPlan(plan) });
      };
      add(budget, "budget"), second !== null && second !== budget && add(second, "budget2");
    }
    let why = state === "blank" ? "Fill in your savings and a wedding budget first." : state !== "ready" ? (hidden[0] ?? missing[0]).text : unfinished.length ? unfinished[0].text : null;
    return {
      state,
      errors,
      hidden: state === "invalid" ? hidden : state === "missing" ? missing : [],
      unfinished: state === "ready" ? unfinished : [],
      leftOut,
      goalAmounts,
      today: today2,
      wedding: passed ? today2 : wedding,
      passed,
      views,
      comparison: views.length === 2 ? compare(views[0].result, views[1].result) : null,
      copyBlocked: why
    };
  }
  function messages(e) {
    let out = [];
    if (e.state !== "ready" || !e.wedding) return out;
    let when = monthLabel(e.wedding), grows = /* @__PURE__ */ new Set();
    e.passed && out.push({ text: `That month has passed, so we count the wedding as this month, ${when}.` });
    for (let v of e.views) {
      let r = v.result, lead = `With a ${money(v.budget)} budget`, on = v.plan.borrowing.kind !== "none";
      if (r.status === "short") {
        let first = earliestCovered(v.plan), most = r.savedByThen + v.plan.help + r.borrowed, date = first === null ? null : addMonths(e.today, first), last = { y: e.today.y + LIMITS2.yearsAhead, m: 12 }, pickable = date !== null && monthsUntil(date, last) >= 0, extra = [v.plan.help > 0 ? `${money(v.plan.help)} in help` : "", r.borrowed > 0 ? `${money(r.borrowed)} borrowed` : ""].filter(Boolean).join(" and ");
        out.push({ field: v.field, text: `${lead}, you'd be ${money(r.shortBy)} short in ${when}. You'd have ${money(r.savedByThen)} saved by then${extra ? `, plus ${extra}` : ""}. A few ways to look at it:`, routes: [
          date ? { kind: "date", text: `A later date: savings${v.plan.help > 0 ? " and the help" : ""} cover it from ${monthLabel(date)}.`, ...pickable ? { date, button: `Use ${monthLabel(date)}` } : {} } : { kind: "date", text: "A later date: at this pace, savings don't cover it within 50 years." },
          { kind: "budget", text: `A different budget: ${money(most)} is covered in ${when}.`, ...most > 0 ? { amount: most, button: `Use ${money(most)}` } : {} },
          { kind: "borrow", text: on ? "Borrowing: change how much you'd borrow." : "Borrowing: see what covering the gap would cost.", button: on ? "Change borrowing" : "Look at borrowing" }
        ] });
      }
      if (r.status === "paymentTooBig" && out.push({ field: v.field, text: `${lead}, you'd borrow ${money(r.borrowed)} and pay ${money(r.payment)} a month. That's more than the ${money(r.monthly)} you save each month, so we can't work out the rest. ${v.plan.borrowing.kind === "loan" ? "More months, borrowing less or saving more each month would change that." : "A smaller payment, borrowing less or saving more each month would change that."}` }), r.status === "cardNeverPaid" && out.push({ field: v.field, text: `${lead}, you'd borrow ${money(r.borrowed)}. The first month's interest is ${money(r.firstInterest)}, and a ${money(r.payment)} payment isn't more than that, so the balance would never go down. A payment above ${money(r.firstInterest)} would.` }), r.status === "ok") {
        if (r.notes.includes("HELP_OVER_BUDGET") && out.push({ field: v.field, text: `${lead}, the help covers everything. The extra ${money(v.plan.help - v.budget)} isn't counted toward your goals.` }), r.notes.includes("BORROWING_MORE_THAN_GAP") && out.push({ field: v.field, text: `${lead}, you'd borrow more than you're short. The money you don't use stays in savings, and you pay interest on all of the ${money(r.wedding.borrowed)}.` }), r.debt.lastShort > 0 && r.debt.lastDue !== null && v.plan.borrowing.kind === "loan") {
          let at = monthLabel(addMonths(e.today, r.wedding.month + v.plan.borrowing.months));
          out.push({ field: v.field, text: `${lead}, the last loan payment, in ${at}, is ${money(r.debt.lastDue)}. You'd have ${money(r.debt.lastDue - r.debt.lastShort)} for it, so you'd be ${money(r.debt.lastShort)} short that month. We count that ${money(r.debt.lastShort)} as paid the month after. A lender may expect all of it on time.` });
        }
        r.debt.payments > 0 && r.debt.paidOffMonth === null && out.push({ field: v.field, text: `${lead}, the borrowed money isn't paid off 50 years from today at this payment. You'd still owe ${money(r.debt.owed)}.` }), r.notes.includes("DEBT_GROWS") && v.plan.goals.forEach((g) => {
          g.kind === "debt" && !grows.has(g.id) && runsUp(g) && (grows.add(g.id), out.push({ text: `\u201C${g.label}\u201D: the interest is as much as your usual payment or more, so what you owe doesn't go down while it waits.` }));
        });
      }
    }
    return out;
  }
  var runsUp = (g) => monthInterest(g.balance, g.aprBps) >= g.usualPayment, doneLabel = (g) => g.kind === "debt" ? `${g.label} paid off` : g.label, NOT_REACHED = "Not within 50 years", NOT_WORKED_OUT = "Not worked out";
  function sections(e) {
    if (e.state !== "ready" || !e.wedding || !e.views.length) return [];
    let V = e.views, plan = V[0].plan, when = monthLabel(e.wedding), cell = (main2, quiet = !1) => quiet ? { main: main2, quiet } : { main: main2 }, row = (key, label, f) => ({ key, label, cells: V.map(f) }), ok = (v) => v.result.status === "ok" ? v.result : null, wed = [row("saved", `Saved by ${when}${plan.keepAside > 0 ? `, not counting the ${money(plan.keepAside)} aside` : ""}`, (v) => cell(money(v.result.status === "ok" ? v.result.wedding.savedByThen : v.result.savedByThen)))];
    plan.help > 0 && wed.push(row("help", "Help from others", (v) => cell(money(Math.min(v.plan.help, v.budget))))), V.some((v) => (v.result.status === "ok" ? v.result.wedding.borrowed : v.result.borrowed) > 0) && wed.push(row("borrowed", "Borrowed", (v) => cell(money(v.result.status === "ok" ? v.result.wedding.borrowed : v.result.borrowed)))), wed.push(row("paid", "Paid from savings", (v) => {
      let r = ok(v);
      return r ? cell(money(r.wedding.fromSavings)) : cell(NOT_WORKED_OUT, !0);
    })), wed.push(row("left", "Left for your goals", (v) => {
      let r = v.result;
      return r.status === "ok" ? cell(money(r.wedding.left)) : r.status === "short" ? cell(`${money(r.shortBy)} short`) : cell(NOT_WORKED_OUT, !0);
    })), plan.keepAside > 0 && wed.push(row("aside", "Kept aside, not used", () => cell(money(plan.keepAside))));
    let out = [{ key: "wedding", title: "The wedding", rows: wed }];
    if (plan.goals.length && out.push({ key: "goals", title: "When you'd reach each goal", rows: plan.goals.map((g, k) => row("goal", doneLabel(g), (v, i) => {
      let r = ok(v);
      if (!r) return cell(NOT_WORKED_OUT, !0);
      let m = r.goals[k].month;
      if (m === null) return cell(NOT_REACHED);
      let later = e.comparison?.goals[k].later ?? null, mine = later === null ? null : i === 0 ? later : -later;
      return { main: monthLabel(addMonths(e.today, m), !0), when: inTime(m) + (r.goals[k].byItself ? ", from your usual payments" : ""), ...mine === null ? {} : { diff: mine === 0 ? "same month" : `${duration(Math.abs(mine))} ${mine > 0 ? "later" : "sooner"}` } };
    })) }), V.some((v) => (ok(v)?.wedding.borrowed ?? 0) > 0)) {
      let d = (f, none = "$0") => (v) => {
        let r = ok(v);
        return r ? r.wedding.borrowed === 0 ? cell(none) : cell(f(r)) : cell(NOT_WORKED_OUT, !0);
      }, unpaid = V.some((v) => (ok(v)?.debt.owed ?? 0) > 0), soFar = (r) => unpaid ? r.debt.owed > 0 ? " so far" : " in total" : "";
      out.push({ key: "borrowing", title: "What borrowing costs", rows: [
        row("pay", "Payment a month", d((r) => money(r.debt.payment))),
        ...V.some((v) => (ok(v)?.debt.lastDue ?? null) !== null) ? [row("last", "Last payment due", d((r) => r.debt.lastDue === null ? NOT_REACHED : money(r.debt.lastDue)))] : [],
        row("off", "Paid off", d((r) => r.debt.paidOffMonth === null ? NOT_REACHED : monthLabel(addMonths(e.today, r.debt.paidOffMonth), !0), "Nothing owed")),
        row("interest", unpaid ? "Interest" : "Interest in total", d((r) => money(r.debt.interest) + soFar(r))),
        row("repaid", unpaid ? "Paid back" : "Paid back in total", d((r) => money(r.debt.repaid) + soFar(r))),
        ...unpaid ? [row("owed", "Still owed 50 years from today", d((r) => money(r.debt.owed)))] : []
      ] });
    }
    return out;
  }
  function timelines(e) {
    return e.views.flatMap((v) => {
      let r = v.result;
      if (r.status !== "ok") return [];
      let all = [[r.wedding.month, "Wedding"], ...r.goals.flatMap((g) => g.month === null ? [] : [[g.month, doneLabel(v.plan.goals.find((x) => x.id === g.id))]]), ...r.debt.paidOffMonth !== null && r.wedding.borrowed > 0 ? [[r.debt.paidOffMonth, "Borrowing paid off"]] : []], months = [...new Set(all.map(([m]) => m))].sort((a, b) => a - b);
      return [{ budget: v.budget, notReached: v.plan.goals.filter((_, k) => r.goals[k].month === null).map(doneLabel), events: months.map((month) => ({ month, date: monthLabel(addMonths(e.today, month), !0), labels: all.filter(([m]) => m === month).map(([, l]) => l) })) }];
    });
  }
  var LINK = "theexpensivebanana.com/money-together/wedding/";
  function summary(e) {
    if (e.copyBlocked !== null || !e.views.length || !e.wedding) return "";
    let p = e.views[0].plan, L = ["Our wedding and our other goals", "", `Saved so far: ${money(p.saved)}${p.keepAside > 0 ? ` (${money(p.keepAside)} kept aside, not used)` : ""}`, `Saving each month: ${money(p.monthly)}`];
    p.savingsApyBps > 0 && L.push(`Interest on savings: ${pct(p.savingsApyBps)} a year (it can change)`), L.push(`Wedding: ${monthLabel(e.wedding)}`), p.help > 0 && L.push(`Help from others: ${money(p.help)}`);
    let b = p.borrowing;
    b.kind !== "none" && L.push(`Borrowing: ${b.kind === "card" ? "credit card" : "personal loan"}, ${b.amount === "gap" ? "only what savings don't cover" : `${money(b.amount)} at most`}, ${pct(b.aprBps)} ${b.kind === "card" ? "APR" : "interest rate"}, ${b.kind === "card" ? `${money(b.monthlyPayment)} a month` : duration(b.months)}`), p.goals.length && L.push("Goals, in our order:", ...p.goals.map((g, i) => `  ${i + 1}. ${g.label}: ${g.kind === "savings" ? money(g.target) : `${money(g.balance)} owed at ${pct(g.aprBps)}, ${money(g.usualPayment)} a month already going to it`}`));
    let S = sections(e);
    e.views.forEach((v, i) => {
      let other = e.views.length > 1 ? money(e.views[1 - i].budget) : "", than = (d) => d === "same month" ? `the same month as with the ${other} wedding` : `${d} than with the ${other} wedding`;
      L.push("", `WITH A ${money(v.budget)} WEDDING`), S.forEach((s) => s.rows.forEach((r) => {
        let c = r.cells[i];
        c.quiet || L.push(`  ${r.label}: ${c.main}${c.when ? ` (${c.when}${c.diff ? `; ${than(c.diff)}` : ""})` : ""}`);
      }));
    });
    let notes = messages(e);
    return notes.length && L.push("", ...notes.map((m) => `Note: ${m.text}${m.routes ? ` ${m.routes.map((r) => r.text).join(" ")}` : ""}`)), L.push("", `An estimate in today's dollars. There's no "right" wedding budget. Pick what fits you.`, `Made with ${LINK} (educational, not financial advice)`), L.join(`
`);
  }
  var pct = (bps) => `${(bps / 100).toFixed(2).replace(/\.?0+$/, "")}%`, RATES = { cardBps: 2236, loanBps: 1190, period: "July to September 2026", source: "Federal Reserve, G.19 release of December 7, 2026" }, rateNote = (kind) => kind === "card" ? `Your card's rate is on your statement. We assume it stays the same and nothing new goes on the card. For context, U.S. bank cards that were charged interest averaged ${pct(RATES.cardBps)} in ${RATES.period} (${RATES.source}).` : kind === "loan" ? `Use the interest rate on your loan offer, not the APR if the loan has fees: an APR can include them, and we don't count fees. The lender's own payment figure beats ours. For context, 24-month personal loans at U.S. commercial banks averaged ${pct(RATES.loanBps)} in ${RATES.period} (${RATES.source}). Yours depends on your credit and the lender.` : "", EMPTY_GOAL = { type: "", name: "", how: "know", amount: "", price: "", pct: "", essentials: "", count: "", apr: "", pays: "" }, BLANK2 = { saved: "", monthly: "", aside: "", apy: "", month: "", year: "", budget: "", budget2: "", help: "", borrow: "none", howMuch: "gap", amount: "", apr: "", payment: "", months: "", goals: [EMPTY_GOAL] }, exampleFor = (today2) => {
    let w = addMonths(today2, 12);
    return { ...BLANK2, saved: "20,000", monthly: "1,500", month: String(w.m), year: String(w.y), budget: "35,000", budget2: "15,000", goals: [
      { ...EMPTY_GOAL, type: "trip", amount: "5,000" },
      { ...EMPTY_GOAL, type: "emergency", amount: "12,000" },
      { ...EMPTY_GOAL, type: "home", amount: "40,000" }
    ] };
  }, sameForm = (a, b) => {
    let key = (f) => JSON.stringify([...Object.keys(BLANK2).filter((k) => k !== "goals").map((k) => f[k]), f.goals.map((g) => Object.keys(EMPTY_GOAL).map((k) => g[k]))]);
    return key(a) === key(b);
  };

  // src/weddingfuture/app.ts
  var $ = (id) => {
    let e = document.getElementById(id);
    if (!e) throw new Error(`missing #${id}`);
    return e;
  }, input = (id) => $(id), select = (id) => $(id);
  function el(tag, attrs = {}, ...kids) {
    let n = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n.append(...kids.filter((k) => k !== null && k !== !1)), n;
  }
  var uid = 0, nid = (p) => `${p}${++uid}`, setText = (node, t) => {
    node.textContent !== t && (node.textContent = t);
  }, today = () => {
    let d = /* @__PURE__ */ new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1 };
  }, TEXT = ["saved", "monthly", "aside", "apy", "budget", "budget2", "help", "amount", "apr", "payment", "months"], FOLDS = ["aside-more", "apy-more", "second-more", "help-more", "borrow-more", "see-copy"];
  function addGoal(g) {
    let todo = el("p", { class: "todo", id: nid("todo"), hidden: "" }), field = (r, label, kind, wide = !1) => {
      let id = nid("g"), f = el("input", { id, "data-r": r, autocomplete: "off", ...kind === "text" ? { maxlength: String(LIMITS2.maxLabel) } : { inputmode: kind === "whole" ? "numeric" : "decimal", "aria-describedby": `${id}-err ${todo.id}` } });
      f.value = g[r], (kind === "whole" || kind === "text") && (f.className = "text");
      let box2 = kind === "money" ? el("div", { class: "money" }, el("span", { "aria-hidden": "true" }, "$"), f) : kind === "pct" ? el("div", { class: "money" }, f, el("span", { "aria-hidden": "true" }, "%")) : f;
      return el("div", { "data-f": r, ...wide ? { class: "wide" } : {} }, el("label", { for: id }, label), box2, kind !== "text" && el("p", { class: "err", id: `${id}-err`, hidden: "" }));
    }, typeId = nid("t"), how = nid("how"), type = el("select", { id: typeId, "data-r": "type", autocomplete: "off", "aria-describedby": todo.id }, el("option", { value: "" }, "Choose one"), ...Object.entries(GOAL_NAMES).map(([v, t]) => el("option", { value: v }, t)));
    type.value = g.type;
    let radio = (value, text2) => {
      let r = el("input", { type: "radio", name: how, value, autocomplete: "off" });
      return r.checked = g.how === value, el("label", { class: "pick" }, r, text2);
    }, btn = (cls, text2) => el("button", { type: "button", class: `x ${cls}` }, text2), up = btn("up", "\u2191"), down = btn("down", "\u2193"), x = btn("del", "\xD7"), box = el(
      "div",
      { class: "goal", role: "group" },
      el("div", { class: "goal-top" }, el("p", { class: "goal-n" }), up, down, x),
      el("div", {}, el("label", { for: typeId, class: "type-l" }, "What is it?"), type),
      el("fieldset", { class: "seg how" }, el("legend", { class: "visually-hidden" }, "Do you know the amount?"), radio("know", "I know the amount"), radio("work", "Work it out")),
      el(
        "div",
        { class: "pair" },
        field("name", "Name (optional)", "text", !0),
        field("amount", "Amount", "money", !0),
        field("price", "Home price", "money"),
        field("pct", "You'd put down", "pct"),
        field("essentials", "Essentials each month", "money"),
        field("count", "Months to cover", "whole"),
        field("apr", "Its interest rate", "pct"),
        field("pays", "Monthly payment now", "money")
      ),
      el("p", { class: "conv note" }),
      todo
    ), move = (to) => {
      let s = to === "up" ? box.previousElementSibling : box.nextElementSibling;
      if (!s) return;
      to === "up" ? s.before(box) : s.after(box), render();
      let b = to === "up" ? up : down;
      (b.hidden ? to === "up" ? down : up : b).focus(), $("status").textContent = `${goalTitle(box)} is now number ${rows().indexOf(box) + 1}.`;
    };
    return up.addEventListener("click", () => move("up")), down.addEventListener("click", () => move("down")), x.addEventListener("click", () => {
      let next = (box.nextElementSibling ?? box.previousElementSibling)?.querySelector(".del") ?? $("add-goal");
      box.remove(), render(), next.focus();
    }), $("goals").append(box), type;
  }
  var rows = () => Array.from($("goals").querySelectorAll(".goal")), part = (box, r) => box.querySelector(`input[data-r=${r}]`), readGoal = (box) => {
    let v = (r) => part(box, r).value;
    return {
      type: box.querySelector("select").value,
      how: box.querySelector("input[type=radio]:checked")?.value === "work" ? "work" : "know",
      name: v("name"),
      amount: v("amount"),
      price: v("price"),
      pct: v("pct"),
      essentials: v("essentials"),
      count: v("count"),
      apr: v("apr"),
      pays: v("pays")
    };
  }, goalTitle = (box) => {
    let g = readGoal(box);
    return (g.type === "debt" || g.type === "other") && g.name.trim() || (g.type ? GOAL_NAMES[g.type] : "This goal");
  }, fieldsOf = (g) => g.type === "" ? [] : g.type === "debt" ? ["name", "amount", "apr", "pays"] : g.type === "other" ? ["name", "amount"] : g.how === "work" && g.type === "home" ? ["price", "pct"] : g.how === "work" && g.type === "emergency" ? ["essentials", "count"] : ["amount"];
  function layOutGoals(e, raw) {
    let all = rows();
    all.forEach((box, i) => {
      let g = raw.goals[i], use = fieldsOf(g), title = goalTitle(box);
      box.setAttribute("aria-label", `Goal ${i + 1}`), setText(box.querySelector(".goal-n"), all.length > 1 ? `Goal ${i + 1}` : "Your first goal"), box.querySelector(".how").hidden = g.type !== "home" && g.type !== "emergency", box.querySelector(".pair").hidden = use.length === 0, box.querySelectorAll("[data-f]").forEach((d) => {
        d.hidden = !use.includes(d.dataset.f);
      }), setText(box.querySelector("[data-f=amount] label"), g.type === "debt" ? "What you owe today" : "Amount");
      for (let [cls, hide, label] of [[".up", i === 0, `Move ${title} up`], [".down", i === all.length - 1, `Move ${title} down`], [".del", !1, `Remove ${title}`]]) {
        let b = box.querySelector(cls);
        b.hidden = hide, b.setAttribute("aria-label", label);
      }
      let sum = e.goalAmounts[i];
      setText(box.querySelector(".conv"), sum !== null ? `= ${money(sum)}` : g.type === "debt" ? "That payment is on top of what you save each month in step 1." : "");
      let key = Object.keys(e.leftOut).find((k) => k.startsWith(`goal-${i}-`)), todo = box.querySelector(".todo");
      todo.hidden = !key, setText(todo, key ? e.leftOut[key] : ""), box.classList.toggle("left-out", !!key);
    }), $("add-goal").hidden = all.length >= LIMITS2.maxGoals;
  }
  var checked = (name) => document.querySelector(`input[name=${name}]:checked`)?.value, readForm = () => ({
    ...Object.fromEntries(TEXT.map((k) => [k, input(k).value])),
    month: select("month").value,
    year: select("year").value,
    borrow: checked("borrow") ?? "none",
    howMuch: checked("howmuch") === "set" ? "set" : "gap",
    goals: rows().map(readGoal)
  });
  function fieldFor(key) {
    let g = /^goal-(\d+)-(\w+)$/.exec(key);
    return g ? rows()[Number(g[1])]?.querySelector(`[data-r=${g[2]}]`) ?? null : document.getElementById(key);
  }
  var now, text = "", isOpenField = (f) => document.activeElement === f && f.dataset.shown !== "1";
  function goTo(field) {
    let f = fieldFor(field) ?? $("add-goal");
    for (let d = f.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = !0;
    f.focus(), f.scrollIntoView({ block: "center" });
  }
  function useRoute(r, field) {
    r.kind === "date" && r.date ? (select("month").value = String(r.date.m), select("year").value = String(r.date.y), render(), goTo("month")) : r.kind === "budget" && r.amount !== void 0 ? (input(field).value = money(r.amount).slice(1), render(), goTo(field)) : (render(), goTo(checked("borrow") === "none" ? "borrow-none" : checked("howmuch") === "set" ? "amount" : "much-gap"));
  }
  var notice = (t, alert, field, extra) => {
    let p = el("div", {}, el("p", {}, t));
    if (field) {
      let b = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${t}` }, "Go to it");
      b.addEventListener("click", () => goTo(field)), p.append(b);
    }
    return extra && p.append(extra), el("div", { class: `notice${alert ? " alert" : ""}` }, p);
  }, say = (m) => notice(m.text, !1, void 0, m.routes && el("ul", { class: "routes" }, ...m.routes.map((r) => {
    let li = el("li", {}, el("span", {}, r.text));
    if (r.button) {
      let b = el("button", { type: "button", class: "add" }, r.button);
      b.addEventListener("click", () => useRoute(r, m.field ?? "budget")), li.append(b);
    }
    return li;
  })));
  function renderErrors(e) {
    let wrong = new Map(Object.entries(e.errors).map(([k, msg]) => [fieldFor(k), msg]));
    document.querySelectorAll("#wvf .inputs input:not([type=radio])").forEach((f) => {
      let err = document.getElementById(`${f.id}-err`), msg = wrong.get(f);
      err && mark(f, err, msg && !isOpenField(f) ? msg : "", !!msg);
    });
  }
  function mark(f, err, msg, wrong) {
    msg ? f.dataset.shown = "1" : wrong || delete f.dataset.shown, (f.closest(".money") ?? f).classList.toggle("bad", !!msg), msg ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid"), err.hidden = !msg, setText(err, msg);
  }
  var breakable = (t) => t.split(/(?<=,)/).flatMap((s, i) => i ? [el("wbr"), document.createTextNode(s)] : [document.createTextNode(s)]), names = (e) => e.views.map((v) => money(v.budget));
  function renderTable(e) {
    let table = $("table"), n = e.views.length, td = (c) => el("td", c.quiet ? { class: "quiet" } : {}, el("span", { class: "v" }, ...breakable(c.main)), !!c.when && el("span", { class: "w" }, c.when), !!c.diff && el("span", { class: "d" }, c.diff));
    table.replaceChildren(
      table.caption,
      el("thead", {}, el("tr", {}, el("th", { scope: "col" }, el("span", { class: "visually-hidden" }, "Result")), ...names(e).map((b) => el("th", { scope: "col" }, ...breakable(b), el("small", {}, " wedding"))))),
      ...sections(e).map((s) => el(
        "tbody",
        { "data-s": s.key },
        el("tr", { class: "m" }, el("th", { scope: "rowgroup", colspan: String(n + 1) }, s.title)),
        ...s.rows.map((r) => el("tr", { class: `r-${r.key}` }, el("th", { scope: "row" }, r.label), ...r.cells.map(td)))
      ))
    ), table.classList.toggle("one", n === 1), table.setAttribute("role", "table");
    for (let [q, role] of [["thead,tbody", "rowgroup"], ["tr", "row"], ["td", "cell"], ["th[scope=col]", "columnheader"], ["th[scope=row],th[scope=rowgroup]", "rowheader"]]) table.querySelectorAll(q).forEach((x) => x.setAttribute("role", role));
  }
  function renderTimeline(e) {
    let box = $("timeline"), T = timelines(e), start = monthLabel(e.today, !0);
    box.replaceChildren(), $("line-h").hidden = T.length === 0;
    let not = T.filter((t) => t.notReached.length).map((t) => `${T.length > 1 ? `With ${money(t.budget)}, n` : "N"}ot within 50 years at this pace: ${t.notReached.join(", ")}. More saved each month, or a different order, would change that.`);
    if (setText($("lines-not"), not.join(" ")), !T.length) return;
    let last = Math.max(1, ...T.flatMap((t) => t.events.map((v) => v.month))), fs = parseFloat(getComputedStyle(box).fontSize), width = box.clientWidth;
    if (width >= 34 * fs) {
      box.className = "wide", T.forEach((t) => box.append(wideLine(t, start, last, width, fs)));
      return;
    }
    if (width < 20 * fs) {
      box.className = "stacked", T.forEach((t) => box.append(tallLines([t], start, last, !0)));
      return;
    }
    box.className = "", box.append(tallLines(T, start, last));
  }
  function tallLines(T, start, last, stacked = !1) {
    let box = el("div", { class: `tall${T.length === 1 ? " one" : ""}${stacked ? " stack1" : ""}` }), months = [...new Set(T.flatMap((t) => t.events.map((v) => v.month)))].sort((a, b) => a - b), line = (m, date, cells, gap) => {
      let r = el("div", { class: "when-row" }, el("span", { class: "date" }, date), ...cells.map((c) => el("span", { class: `at${c === "past" ? " past" : c ? " on" : ""}` }, ...(c === null || c === "past" ? [] : c).map((x) => el("span", { class: "ev" }, x)))));
      return r.dataset.month = String(m), r.style.paddingTop = `${gap.toFixed(2)}em`, r;
    };
    return box.append(el("div", { class: "when-row heads" }, el("span", { class: "date" }), ...T.map((t) => el("span", { class: "at" }, `${money(t.budget)} wedding`)))), months[0] !== 0 && box.append(line(0, start, T.map(() => ["Today"]), 0)), months.forEach((m, i) => box.append(line(m, m === 0 ? start : monthLabelAt(T, m), T.map((t) => m > t.events.at(-1).month ? "past" : t.events.find((v) => v.month === m)?.labels ?? null), i === 0 && m === 0 ? 0 : 0.4 + 9 * (m - (i ? months[i - 1] : 0)) / last))), box;
  }
  var monthLabelAt = (T, m) => T.flatMap((t) => t.events).find((v) => v.month === m).date;
  function wideLine(t, start, last, width, fs) {
    let full = 8.2 * fs, room = width - full, rowH = 1.35, events = [...t.events[0]?.month === 0 ? [] : [{ month: 0, date: start, labels: ["Today"] }], ...t.events], track = el("div", { class: "track" }), heights = [], placed = [], bottom = 0, nodes = [...events].reverse().map((v) => {
      let x = room * v.month / last, w = Math.min(full, Math.max(6.8, 1.6 + 0.6 * Math.max(...v.labels.map((l) => l.length))) * fs), lane = 0;
      for (; placed.some((p) => p.lane >= lane && x + w > p.x); ) lane++;
      placed.push({ x, lane }), heights[lane] = Math.max(heights[lane] ?? 0, 1 + v.labels.reduce((s, l) => s + Math.ceil(l.length / 12), 0));
      let n = el("div", { class: "mark" }, el("i"), el("div", { class: "lab" }, el("b", {}, v.date), ...v.labels.map((l) => el("span", {}, l))));
      return n.style.left = `${x}px`, n.style.width = `${w}px`, { n, lane };
    }).reverse(), tops = heights.map((h) => {
      let y = bottom;
      return bottom += h * rowH + 0.5, y;
    });
    nodes.forEach(({ n, lane }) => {
      n.lastChild.style.marginTop = `${(tops[lane] + 0.5).toFixed(2)}em`, n.firstChild.style.height = `${(tops[lane] + 1.2).toFixed(2)}em`, track.append(n);
    });
    let line = el("span", { class: "line" });
    return line.style.width = `${room * events.at(-1).month / last}px`, track.prepend(line), track.style.height = `${(bottom + 1.2).toFixed(2)}em`, el("div", { class: "plan" }, el("p", { class: "plan-n" }, `${money(t.budget)} wedding`), track);
  }
  var leadText = (e) => e.views.length < 2 ? e.views[0]?.plan.goals.length ? "" : "Add a goal in step 3 to see when you'd reach it." : `Same savings${e.views[0].plan.goals.length ? ", same goals" : ""}, two wedding budgets. Neither one is the right answer.${e.views[0].plan.goals.length ? "" : " Add a goal in step 3 to see when you'd reach it."}`, said = "", timer = 0;
  function announce(e) {
    let msg = e.state === "blank" ? "" : e.state !== "ready" ? `Results hidden. ${e.hidden[0]?.text ?? ""}` : ["Results ready.", ...messages(e).map((m) => m.text), ...e.unfinished.map((u) => u.text)].join(" ");
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      msg !== said && (said = msg, $("status").textContent = msg);
    }, 900);
  }
  function fillYears() {
    let s = select("year"), y = today().y, keep = s.value;
    s.options.length > 1 && s.options[1].value === String(y) || (s.replaceChildren(el("option", { value: "" }, "Year"), ...Array.from({ length: LIMITS2.yearsAhead + 1 }, (_, i) => el("option", { value: String(y + i) }, String(y + i)))), s.value = keep, s.selectedIndex < 0 && (s.value = ""));
  }
  var EMPTIED = { aside: "You erased the amount to keep aside, so all your savings count now.", help: "You erased the help from others, so none is counted now.", apy: "You erased the interest rate, so no interest is counted now.", budget2: "You erased the second budget, so only one is shown now." }, emptied = [], held = {}, noteEmptied = (id, was, is) => {
    let k = id;
    if (!(k in EMPTIED)) return;
    let at = emptied.indexOf(k);
    at >= 0 && emptied.splice(at, 1), was.trim() && !is.trim() && emptied.push(k);
  };
  function render() {
    fillYears();
    let raw = readForm(), e = now = evaluate(raw, today());
    $("borrow-fields").hidden = raw.borrow === "none", $("f-amount").hidden = raw.howMuch !== "set", $("f-payment").hidden = raw.borrow !== "card", $("f-months").hidden = raw.borrow !== "loan", setText($("rate-note"), rateNote(raw.borrow)), setText($("apr-l"), raw.borrow === "loan" ? "Interest rate" : "Interest rate (APR)"), layOutGoals(e, raw), renderErrors(e);
    let untouched = sameForm(raw, exampleFor(today()));
    setText($("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($("example-clear"), untouched ? "Clear them" : "Clear everything");
    let ready = e.state === "ready", notices = [];
    if (!ready && e.state !== "blank") {
      let only = e.state === "invalid" && e.hidden.length === 1 ? fieldFor(e.hidden[0].field) : null;
      only && isOpenField(only) ? notices.push(notice("Results hidden until you finish typing.", !1)) : notices.push(...e.hidden.map((h) => notice(h.text, e.state === "invalid", h.field)), el("p", { class: "note" }, "The results are hidden so you never see numbers that don't match what you typed."));
    }
    ready && notices.push(...emptied.filter((k) => !raw[k].trim() && document.activeElement !== input(k)).map((k) => notice(EMPTIED[k], !1, k)), ...messages(e).map(say), ...e.unfinished.map((u) => notice(u.text, !0, u.field)));
    let sig = notices.map((n) => n.className + n.textContent).join("|"), holder = $("notices");
    if (holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...notices)), $("empty").hidden = e.state !== "blank", $("copy").hidden = e.state === "blank", $("shown").hidden = !ready, ready)
      setText($("lead"), leadText(e)), renderTable(e), renderTimeline(e);
    else {
      let t2 = $("table");
      t2.replaceChildren(t2.caption), $("timeline").replaceChildren();
    }
    showExampleTag(!$("example-note").hidden, untouched);
    let said2 = summary(e), next = said2 && exampleLine(!$("example-note").hidden, untouched) + said2, t = $("text-copy");
    next !== text && (text = next, t.value = next, setText($("said-copy"), "")), setText($("copy-why"), e.copyBlocked ? `Can't copy yet. ${e.copyBlocked}` : ""), $("copy-it").setAttribute("aria-disabled", String(e.copyBlocked !== null)), $("see-copy").hidden = e.copyBlocked !== null, announce(e);
  }
  function fill(f) {
    fillYears(), TEXT.forEach((k) => {
      input(k).value = f[k];
    }), select("month").value = f.month, select("year").value = f.year, input(`borrow-${f.borrow}`).checked = !0, input(`much-${f.howMuch}`).checked = !0, $("goals").replaceChildren(), f.goals.forEach(addGoal), $("said-clear").textContent = "", render();
  }
  var exampleShown = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, render();
  }, restored = () => {
    $("example-note").hidden && sameForm(readForm(), exampleFor(today())) && exampleShown(!0);
  }, clearAll = () => {
    emptied.length = 0;
    for (let k of Object.keys(held)) delete held[k];
    fill(BLANK2), exampleShown(!1), FOLDS.forEach((id) => {
      $(id).open = !1;
    });
  }, main = $("wvf");
  main.addEventListener("input", (ev) => {
    let t = ev.target;
    t.id in EMPTIED && (noteEmptied(t.id, held[t.id] ?? "", t.value), t.value.trim() && (held[t.id] = t.value));
  }, !0);
  main.addEventListener("focusin", (ev) => {
    let t = ev.target;
    t.id in EMPTIED && t.value.trim() && (held[t.id] = t.value);
  });
  main.addEventListener("input", (ev) => {
    ev.target.matches("textarea") || ($("said-clear").textContent = "", render());
  });
  main.addEventListener("change", (ev) => {
    ev.target.matches("textarea") || render();
  });
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  $("add-goal").addEventListener("click", () => {
    let f = addGoal(EMPTY_GOAL);
    render(), f.focus();
  });
  var useExample = () => {
    fill(exampleFor(today())), $("second-more").open = !0, exampleShown(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    render(), sameForm(readForm(), BLANK2) ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    exampleShown(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    clearAll(), input("saved").focus();
  });
  $("clear").addEventListener("click", () => {
    clearAll(), $("said-clear").textContent = "Cleared. Anything you copied may still be on your clipboard.";
  });
  $("copy-it").addEventListener("click", () => {
    if (render(), now.copyBlocked !== null) {
      $("copy-why").focus();
      return;
    }
    let says = $("said-copy"), done = () => {
      says.textContent = "Copied. Paste it into a message.";
    }, failed = () => {
      let t = $("text-copy");
      $("see-copy").open = !0, t.focus(), t.select(), says.textContent = "Your browser didn't copy it. The text is selected below: copy it from there.";
    };
    if (!navigator.clipboard?.writeText) {
      failed();
      return;
    }
    let settled = !1, late = window.setTimeout(() => {
      settled || failed();
    }, 1500), settle = (then) => () => {
      settled = !0, window.clearTimeout(late), then();
    };
    navigator.clipboard.writeText(text).then(settle(done), settle(failed));
  });
  var jump = $("jump"), placeJump = () => {
    jump.hidden = now?.state === "blank" || $("results").getBoundingClientRect().top < window.innerHeight * 0.7 || !!document.activeElement?.matches("input:not([type=radio])");
  };
  jump.addEventListener("click", () => {
    $("results").scrollIntoView({ block: "start" }), $("h-res").focus({ preventScroll: !0 });
  });
  window.addEventListener("scroll", placeJump, { passive: !0 });
  var lastWidth = "";
  window.addEventListener("resize", () => {
    placeJump();
    let w = `${$("results").clientWidth} ${getComputedStyle($("timeline")).fontSize}`;
    w !== lastWidth && (lastWidth = w, now.state === "ready" && renderTimeline(now));
  });
  main.addEventListener("focusin", placeJump);
  main.addEventListener("focusout", () => window.setTimeout(placeJump, 0));
  select("month").append(...MONTH_NAMES.map((n, i) => el("option", { value: String(i + 1) }, n)));
  BLANK2.goals.forEach(addGoal);
  render();
  placeJump();
  window.addEventListener("DOMContentLoaded", render);
  window.addEventListener("load", () => {
    render(), placeJump();
  });
  window.addEventListener("pageshow", () => {
    render(), window.setTimeout(render, 0), placeJump();
  });
  window.addEventListener("load", restored);
  window.addEventListener("pageshow", restored);
})();
