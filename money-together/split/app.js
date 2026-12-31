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

  // src/site/blueprintNote.ts
  var RULE = "A plan with ticked deposits is locked. One with nothing ticked yet would be replaced by what you type.", BLUEPRINT_NOTE = `Already have a plan in the Savings Blueprint? It holds one at a time. ${RULE}`, BLUEPRINT_NOTE_HERE = `Already have a plan here? This page holds one at a time. ${RULE}`;

  // src/finance/split.ts
  var LIMITS = { maxMoney: 1e8, maxTarget: 1e9, minMonths: 1, maxMonths: 120, maxBills: 20, maxOwn: 10, maxGoals: 5, maxName: 20, maxLabel: 40 };
  var METHOD_TITLES = { equal: "50/50", proportional: "By income", equalRemaining: "Equal left over", custom: "Custom" }, DEFAULT_NAMES = ["Partner A", "Partner B"], sum = (xs) => xs.reduce((s, x) => s + x, 0), divRoundHalfUp = (num, den) => Number((2n * BigInt(num) + BigInt(den)) / (2n * BigInt(den))), splitByWeights = (total, [wa, wb]) => {
    if (wa + wb <= 0) throw new Error("splitByWeights: weights must not both be zero");
    let T = BigInt(total), A = BigInt(wa), W = A + BigInt(wb), floorA = T * A / W, remA = T * A - floorA * W, a = Number(floorA) + (2n * remA >= W ? 1 : 0);
    return [a, total - a];
  }, billsAndSavings = (pays, bills, savings) => {
    if (bills + savings === 0) return [{ bills: 0, savings: 0 }, { bills: 0, savings: 0 }];
    let [aBills] = splitByWeights(pays[0], [bills, savings]);
    return [{ bills: aBills, savings: pays[0] - aBills }, { bills: bills - aBills, savings: savings - (pays[0] - aBills) }];
  }, toMonthly = (cents, freq) => {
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
  }, goalToGo = (g) => Math.max(0, g.target - (g.saved ?? 0)), goalMonthly = (g) => g.mode === "monthly" ? g.monthly : Math.ceil(goalToGo(g) / g.months), formatMoney = (cents) => {
    let a = Math.abs(cents);
    return `${cents < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
  }, formatPct = (tenths) => `${Math.floor(tenths / 10)}${tenths % 10 ? `.${tenths % 10}` : ""}%`, cleanText = (s, max, fallback) => {
    let t = s.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, max).join("").trim() || fallback;
  }, possessive = (name) => `${name}'s`, namesOf = (raw, fallback = DEFAULT_NAMES) => {
    let n = raw.map((x, i) => cleanText(x, LIMITS.maxName, fallback[i]));
    return n[0].toLowerCase() === n[1].toLowerCase() ? [`${n[0]} (A)`, `${n[1]} (B)`] : n;
  }, assertCents = (label, n) => {
    if (!Number.isSafeInteger(n) || n < 0) throw new Error(`split: ${label} must be a whole number of cents, $0 or more`);
  };
  function split(input2) {
    let P = input2.partners;
    P.forEach((p, i) => {
      assertCents(`take-home ${i}`, p.takeHome), p.gross !== null && assertCents(`gross ${i}`, p.gross), p.own.forEach((l) => assertCents(`own ${i}`, l.amount));
    }), input2.bills.forEach((l) => assertCents("bill", l.amount));
    let goalsM = input2.goals.map(goalMonthly);
    goalsM.forEach((g) => assertCents("goal", g));
    let names = namesOf([P[0].name, P[1].name]), bills = sum(input2.bills.map((l) => l.amount)), savings = sum(goalsM), T = bills + savings, own = [sum(P[0].own.map((l) => l.amount)), sum(P[1].own.map((l) => l.amount))], take = [P[0].takeHome, P[1].takeHome];
    if (T === 0) throw new Error("split: nothing to share");
    if (take[0] + take[1] === 0) throw new Error("split: no take-home pay");
    let basisPay = take;
    if (input2.basis === "gross") {
      let [ga, gb] = [P[0].gross, P[1].gross];
      if (ga === null || gb === null) throw new Error("split: gross basis needs both gross amounts");
      basisPay = [ga, gb];
    }
    let word = input2.basis === "gross" ? "gross" : "take-home", warnings = [], needed = T + own[0] + own[1], have = take[0] + take[1];
    if (needed > have) {
      let parts = own[0] + own[1] > 0 ? `Your shared total (${formatMoney(T)}) plus your own costs (${formatMoney(own[0] + own[1])}) comes to ${formatMoney(needed)} a month.` : `Your shared total is ${formatMoney(T)} a month.`;
      warnings.push({ code: "COUPLE_SHORT", brief: `Together you're ${formatMoney(needed - have)} short each month.`, text: `${parts} Together you take home ${formatMoney(have)}. That leaves a gap of ${formatMoney(needed - have)}, whichever way you split it. Only different totals can close it: lower costs, a smaller or slower savings goal, or more pay.` });
    }
    [0, 1].forEach((i) => {
      let g = P[i].gross;
      g !== null && g < take[i] && warnings.push({ code: "GROSS_BELOW_TAKEHOME", partner: i, brief: `Check ${possessive(names[i])} gross pay.`, text: `${possessive(names[i])} gross pay is lower than their take-home pay. Gross pay is before tax, so it's usually the bigger number. It's worth checking both.` });
    });
    let describe = (pays) => {
      let parts = billsAndSavings(pays, bills, savings), one = (i) => ({
        pays: pays[i],
        ...parts[i],
        pctTenths: basisPay[i] > 0 ? divRoundHalfUp(pays[i] * 1e3, basisPay[i]) : null,
        leftAfterShared: take[i] - pays[i],
        leftAfterOwn: take[i] - pays[i] - own[i]
      });
      return [one(0), one(1)];
    }, shortfalls = (r) => [0, 1].flatMap((i) => {
      let p = r[i], n = names[i];
      return p.leftAfterShared < 0 && take[i] === 0 ? [{ code: "ZERO_TAKEHOME", partner: i, brief: `${n} has $0 take-home pay to cover this.`, text: `${n} would pay ${formatMoney(p.pays)}, but their take-home pay is $0. The money would have to come from savings or somewhere else.` }] : p.leftAfterShared < 0 ? [{ code: "OVER_TAKEHOME", partner: i, brief: `${n} is ${formatMoney(-p.leftAfterShared)} short${own[i] > 0 ? ", before own costs" : ""}.`, text: `${possessive(n)} part (${formatMoney(p.pays)}) is ${formatMoney(-p.leftAfterShared)} more than their take-home pay (${formatMoney(take[i])}).` }] : p.leftAfterOwn < 0 ? [{ code: "SHORT_AFTER_OWN", partner: i, brief: `${n} is ${formatMoney(-p.leftAfterOwn)} short after their own costs.`, text: `After their own costs (${formatMoney(own[i])}), ${n} would be ${formatMoney(-p.leftAfterOwn)} short each month.` }] : [];
    }), ok = (id, rule, pays) => {
      let r = describe(pays);
      return { id, title: METHOD_TITLES[id], rule, status: "ok", partners: r, warnings: shortfalls(r) };
    }, unavailable = (id, rule, w) => ({ id, title: METHOD_TITLES[id], rule, status: "unavailable", partners: null, warnings: [w] }), equal = ok("equal", "You each pay half, to the nearest cent.", [Math.ceil(T / 2), Math.floor(T / 2)]), propRule = `You each pay the same share of your ${word} pay, to the nearest cent.`, proportional = basisPay[0] + basisPay[1] === 0 ? unavailable("proportional", propRule, { code: "PROP_NO_BASIS", brief: "Needs gross pay above $0.", text: "You entered $0 gross pay for both of you. To split by gross pay, at least one has to be more than $0." }) : ok("proportional", propRule, splitByWeights(T, basisPay)), eqRule = input2.equalIncludesOwn ? "You each have the same amount left after shared costs and your own costs, to the nearest cent." : "You each have the same amount left after shared costs, to the nearest cent.", base = input2.equalIncludesOwn ? [take[0] - own[0], take[1] - own[1]] : take, gap = base[0] - base[1], equalRemaining;
    if (Math.abs(gap) <= T) {
      let a = Math.floor((T + gap + 1) / 2);
      equalRemaining = ok("equalRemaining", eqRule, [a, T - a]);
    } else {
      let payer = gap > 0 ? 0 : 1, other = payer === 0 ? 1 : 0, transfer = Math.ceil((Math.abs(gap) - T) / 2), r = describe(payer === 0 ? [T, 0] : [0, T]);
      equalRemaining = { id: "equalRemaining", title: METHOD_TITLES.equalRemaining, rule: eqRule, status: "closest", partners: r, warnings: [
        { code: "EQ_INFEASIBLE", partner: payer, brief: `Not possible here. Closest: ${names[payer]} pays it all.`, text: `Splitting the shared costs can't leave you both with the same amount here. ${names[payer]} would have to pay all ${formatMoney(T)} and also give ${names[other]} ${formatMoney(transfer)} a month. That goes beyond splitting costs. The numbers shown are the closest split: ${names[payer]} pays all of the shared costs.` },
        ...shortfalls(r)
      ] };
    }
    let [ta, tb] = input2.customTenths, cRule = "You choose the percentages.", custom;
    if (ta === null || tb === null) custom = unavailable("custom", cRule, { code: "CUSTOM_MISSING", brief: "Needs two percentages.", text: "Enter a percentage from 0 to 100 for each of you to see this way." });
    else if (ta + tb !== 1e3) {
      let total = ta + tb, off = divRoundHalfUp(T * Math.abs(total - 1e3), 1e3);
      custom = unavailable("custom", cRule, { code: "CUSTOM_SUM", brief: `Percentages add up to ${formatPct(total)}, not 100%.`, text: `Your percentages add up to ${formatPct(total)}. They need to add up to 100%. ${total < 1e3 ? `As they are, about ${formatMoney(off)} of the shared costs isn't covered.` : `As they are, you'd pay about ${formatMoney(off)} more than the shared costs.`}` });
    } else custom = ok("custom", cRule, splitByWeights(T, [ta, tb]));
    return { names, basis: input2.basis, totals: { bills, savings, shared: T, takeHome: have, own }, goalMonthly: goalsM, methods: [equal, proportional, equalRemaining, custom], warnings };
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
  }, parsePercent = (raw) => {
    let s = raw.trim().replace(/\s*%$/, "");
    if (raw.trim() === "") return { state: "empty" };
    let bad = { state: "bad", error: "Type a percentage from 0 to 100." };
    if (!/^\d+(\.\d*)?$/.test(s) && !/^\.\d+$/.test(s)) return bad;
    let [i, dec = ""] = s.split("."), f = dec.replace(/0+$/, "");
    return Number(i || "0") > 100 || Number(i || "0") === 100 && f !== "" ? bad : f.length > 1 ? { state: "bad", error: "Use at most one decimal place, like 46.2." } : { state: "ok", value: Number(i || "0") * 10 + Number(f || "0") };
  }, parseMonths = (raw) => {
    let s = raw.trim();
    if (s === "") return { state: "empty" };
    let m = /^\d{1,4}$/.test(s) ? Number(s) : NaN;
    return m >= LIMITS.minMonths && m <= LIMITS.maxMonths ? { state: "ok", value: m } : { state: "bad", error: `Use a whole number from ${LIMITS.minMonths} to ${LIMITS.maxMonths}.` };
  };
  function evaluate(raw) {
    let names = namesOf([raw.partners[0].name, raw.partners[1].name]), errors = {}, hidden = [], missing = [], unfinished = [], leftOut = {}, leftOutNames = [], leave = (field, what, need) => {
      leftOut[field] = `Not included yet: ${need}`, leftOutNames.push(what), unfinished.push({ field, text: `${what} is not included in these results: ${need}` });
    }, typed = raw.partners.some((p) => p.take.trim() || p.gross.trim() || p.own.some((o) => o.amount.trim() || o.label.trim())) || raw.goals.length > 0 || raw.bills.some((b) => b.amount.trim() || b.label.trim() && b.label !== b.suggested), read = (key, what, f) => (f.state === "bad" && (errors[key] = f.error, hidden.push({ field: key, text: `${what} can't be read.` })), f.state === "ok" ? f.value : null), lines = (kind, rows, owner, fallback) => {
      let out = [], bad = !1;
      return rows.forEach((r, i) => {
        let key = `${kind}-${i}`, label = cleanText(r.label, LIMITS.maxLabel, r.suggested ?? fallback), f = parseMoney(r.amount), what = `${owner ? `${possessive(owner)} ` : ""}\u201C${label}\u201D`, v = read(key, what, f);
        f.state === "bad" && (bad = !0), v !== null ? out.push({ label, amount: v }) : f.state === "empty" && (r.had || r.label.trim() !== "" && r.label !== r.suggested) && leave(key, what, "it has no amount. Add one, type 0, or remove it.");
      }), { lines: out, bad };
    }, takes = raw.partners.map((p, i) => {
      let f = parseMoney(p.take), v = read(`take-${i}`, `${possessive(names[i])} take-home pay`, f);
      return f.state === "empty" && missing.push({ field: `take-${i}`, text: `Add ${possessive(names[i])} take-home pay. If they have no pay right now, type 0.` }), v === null ? null : toMonthly(v, p.freq);
    }), gross = raw.partners.map((p, i) => read(`gross-${i}`, `${possessive(names[i])} gross pay`, parseMoney(p.gross))), own = raw.partners.map((p, i) => lines(`own-${i}`, p.own, names[i], "Own cost")), bills = lines("bill", raw.bills, null, "Shared bill"), goals = [], goalBad = !1, goalM = raw.goals.map((g, i) => {
      let named = g.label.trim() !== "", label = cleanText(g.label, LIMITS.maxLabel, "Savings goal"), what = named ? `\u201C${label}\u201D` : raw.goals.length > 1 ? `Savings goal ${i + 1}` : "Your savings goal", need = (field, text) => (leave(field, what, text), null);
      if (g.mode === "monthly") {
        let f = parseMoney(g.monthly), v = read(`goal-${i}-monthly`, `${what} amount`, f);
        return f.state === "bad" && (goalBad = !0), v === null ? f.state === "empty" ? need(`goal-${i}-monthly`, "add an amount a month, or remove it.") : null : (goals.push({ label, mode: "monthly", monthly: v }), v);
      }
      let ft = parseMoney(g.target, LIMITS.maxTarget), fm = parseMonths(g.months), fs = parseMoney(g.saved ?? "", LIMITS.maxTarget), t = read(`goal-${i}-target`, `${what} target`, ft), m = read(`goal-${i}-months`, `${what} number of months`, fm), saved = read(`goal-${i}-saved`, `${what} amount already saved`, fs);
      if (ft.state === "bad" || fm.state === "bad" || fs.state === "bad")
        return goalBad = !0, null;
      if (t === null && m === null) return need(`goal-${i}-target`, "add a target and a number of months, or remove it.");
      if (t === null) return need(`goal-${i}-target`, "add the target amount.");
      if (m === null) return need(`goal-${i}-months`, "add the number of months.");
      let goal = { label, mode: "target", target: t, months: m, ...saved ? { saved } : {} };
      return goals.push(goal), goalMonthly(goal);
    }), total = (ls) => ls.reduce((s, l) => s + l.amount, 0), billsTotal = total(bills.lines), savingsTotal = goalM.reduce((s, x) => s + (x ?? 0), 0);
    !missing.length && takes[0] === 0 && takes[1] === 0 && missing.push({ field: "take-0", text: "You entered $0 take-home pay for both of you. The comparison needs pay above $0 for at least one of you." });
    let done = billsTotal === 0 && !bills.lines.some((l) => l.amount > 0) && !leftOutNames.length && goals.length === raw.goals.length && goals.length > 0 && goals.every((g) => g.mode === "target" && g.target > 0 && goalToGo(g) === 0) ? `${goals.length > 1 ? "Your savings goals are" : raw.goals[0].label.trim() ? `\u201C${goals[0].label}\u201D is` : "Your savings goal is"} fully funded. No more contributions are needed.` : null;
    done ? missing.length = 0 : billsTotal + savingsTotal === 0 && missing.push({ field: "bill-0", text: bills.lines.length + goals.length > 0 ? "Your shared bills and savings add up to $0. Add at least one amount above $0." : "Add at least one shared bill or savings goal." });
    let pct = raw.custom.map((c, i) => {
      let f = parsePercent(c);
      return f.state === "bad" && (errors[`custom-${i}`] = f.error), f.state !== "ok" && unfinished.push({ field: `custom-${i}`, text: f.state === "bad" ? `Custom is hidden: ${possessive(names[i])} percentage can't be read.` : `Custom is hidden: ${possessive(names[i])} percentage is blank.` }), f.state === "ok" ? f.value : null;
    });
    pct[0] !== null && pct[1] !== null && pct[0] + pct[1] !== 1e3 && unfinished.push({ field: "custom-0", text: `Custom is hidden: the percentages add up to ${formatPct(pct[0] + pct[1])}, not 100%.` });
    let grossReady = gross[0] !== null && gross[1] !== null, needGross = raw.basis === "gross" && !grossReady ? gross[0] === null ? 0 : 1 : null, basis = needGross === null ? raw.basis : "takeHome";
    needGross !== null && unfinished.push({ field: `gross-${needGross}`, text: `By income is hidden: ${possessive(names[needGross])} gross pay is missing. Add it, or choose take-home.` });
    let state = typed ? hidden.length ? "invalid" : missing.length || done ? "missing" : "ready" : "blank", input2 = null, result = null;
    if (state === "ready" && takes[0] !== null && takes[1] !== null) {
      let partner = (i, takeHome) => ({ name: raw.partners[i].name, takeHome, gross: gross[i], own: own[i].lines });
      if (input2 = { partners: [partner(0, takes[0]), partner(1, takes[1])], bills: bills.lines, goals, basis, equalIncludesOwn: raw.equalIncludesOwn, customTenths: pct }, result = split(input2), needGross !== null) {
        let who = possessive(names[needGross]);
        result.methods = result.methods.map((m) => m.id !== "proportional" ? m : {
          ...m,
          status: "unavailable",
          partners: null,
          rule: "You each pay the same share of your gross pay, to the nearest cent.",
          warnings: [{ code: "GROSS_MISSING", brief: `Needs ${who} gross pay.`, text: `You chose gross pay, but ${who} gross pay is missing. Add it in step 1, or choose take-home. Until then, the other ways show percentages of take-home pay.` }]
        });
      }
    }
    let why = state === "blank" ? "Fill in your pay and shared bills first." : state !== "ready" ? hidden[0]?.text ?? done ?? missing[0].text : unfinished.length ? unfinished[0].text : null;
    return {
      state,
      done: state === "missing" ? done : null,
      names,
      errors,
      hidden: state === "invalid" ? hidden : state === "missing" ? missing : [],
      unfinished: state === "ready" ? unfinished : [],
      leftOut,
      leftOutNames,
      input: input2,
      result,
      copyBlocked: why,
      payMonthly: takes,
      goalMonthly: goalM,
      subtotals: { bills: bills.bad ? null : billsTotal, savings: goalBad ? null : savingsTotal, own: own.map((o) => o.bad ? null : total(o.lines)) },
      grossReady
    };
  }
  var LINK = "theexpensivebanana.com/money-together/split/", partsOf = (r, p) => r.totals.bills > 0 && r.totals.savings > 0 ? `: ${formatMoney(p.bills)} bills + ${formatMoney(p.savings)} savings` : "";
  function fullSummary(input2, r) {
    let L = ["Four ways to split our shared costs", "(amounts are per month)", ""], basis = r.basis === "gross" ? "gross" : "take-home";
    [0, 1].forEach((i) => {
      let p = input2.partners[i];
      L.push(`${r.names[i]}: take-home pay ${formatMoney(p.takeHome)}${p.gross !== null ? `, gross pay ${formatMoney(p.gross)}` : ""}`), p.own.length && L.push(`  Own costs ${formatMoney(r.totals.own[i])}: ${p.own.map((l) => `${l.label} ${formatMoney(l.amount)}`).join(", ")}`);
    }), L.push("", `Shared bills: ${formatMoney(r.totals.bills)}`, ...input2.bills.map((l) => `  ${l.label} ${formatMoney(l.amount)}`)), L.push(`Shared savings: ${formatMoney(r.totals.savings)}`, ...input2.goals.map((g, i) => `  ${g.label} ${formatMoney(r.goalMonthly[i])}${g.mode === "target" ? ` (${formatMoney(g.target)} in ${g.months} ${g.months === 1 ? "month" : "months"}${g.saved ? `, ${formatMoney(g.saved)} already saved` : ""}${goalNote(g) ? `, ${goalNote(g)}` : ""})` : ""}`)), L.push(`Shared total: ${formatMoney(r.totals.shared)}`);
    for (let m of r.methods)
      L.push("", `${m.title.toUpperCase()}${m.id === "custom" && input2.customTenths[0] !== null && input2.customTenths[1] !== null ? ` (${formatPct(input2.customTenths[0])} / ${formatPct(input2.customTenths[1])})` : ""}: ${m.rule}`), m.partners && (m.status === "closest" && L.push("  Not possible as a split. This is the closest:"), [0, 1].forEach((i) => {
        let p = m.partners[i];
        L.push(`  ${r.names[i]} pays ${formatMoney(p.pays)}${partsOf(r, p)}`), L.push(`    ${p.pctTenths === null ? `$0 ${basis} pay` : `${formatPct(p.pctTenths)} of ${basis} pay`}, ${formatMoney(p.leftAfterShared)} left${r.totals.own[i] > 0 ? `, ${formatMoney(p.leftAfterOwn)} after own costs` : ""}`);
      })), m.warnings.forEach((w) => L.push(`  Note: ${w.text}`));
    return r.warnings.length && L.push("", ...r.warnings.map((w) => `Note: ${w.text}`)), L.push("", `"Left" only counts the costs above. It isn't all spending money.`, 'No way is the "right" one. Pick what works for both of you.', `Made with ${LINK} (educational, not financial advice)`), L.join(`
`);
  }
  function contributionsSummary(r, id) {
    let m = r.methods.find((x) => x.id === id);
    if (!m?.partners || m.status !== "ok") throw new Error("contributionsSummary: this way has no split to share");
    let both = r.totals.bills > 0 && r.totals.savings > 0, L = ["What we each put in every month", ""];
    return [0, 1].forEach((i) => L.push(`${r.names[i]}: ${formatMoney(m.partners[i].pays)}`, ...both ? [`  Shared bills ${formatMoney(m.partners[i].bills)}`, `  Shared savings ${formatMoney(m.partners[i].savings)}`] : [])), L.push("", `Total: ${formatMoney(r.totals.shared)}${both ? ` (${formatMoney(r.totals.bills)} bills + ${formatMoney(r.totals.savings)} savings)` : r.totals.savings > 0 ? " (shared savings)" : " (shared bills)"}`, `Made with ${LINK}`), L.join(`
`);
  }
  var contributionsUnavailable = (r, id) => {
    let m = r.methods.find((x) => x.id === id);
    return m.status === "ok" ? null : m.status === "closest" ? "not possible as a split here" : "not ready";
  }, revealNote = (id, input2, r) => {
    let text = "Your pay is not in this text, but that doesn't always keep it private. ";
    if (id === "proportional") {
      let pay = input2?.basis === "gross" ? "gross pay" : "pay", zero = r ? r.methods.find((m) => m.id === id)?.partners?.findIndex((p) => p.pays === 0) ?? -1 : -1;
      return `${text}Split by income, your payments compare the same way your pays do. Anyone who knows one person's ${pay}, including each of you, can closely estimate the other's.${zero >= 0 ? ` ${possessive(r.names[zero])} $0.00 payment could mean $0 ${pay}, or a payment that rounded to zero. The smaller the payments, the rougher the estimate.` : ""}`;
    }
    return id === "equalRemaining" ? input2?.equalIncludesOwn ? `${text}Your payments are as many dollars apart as your pays are after own costs. Anyone who knows one person's pay and own costs, including each of you, can work out what the other's pay is after own costs, to the cent or one cent off. With the other's own costs too, they can work out the pay itself.` : `${text}Your payments are as many dollars apart as your pays are. Anyone who knows one person's pay, including each of you, can work out the other's exactly, to the cent or one cent off.` : id === "custom" ? `${text}These payments follow the percentages you typed. If you based those on your pay, anyone who knows one person's pay can closely estimate the other's.` : "Your pay is not in this text. These payments are half each whatever you are paid, so they don't show it.";
  }, shortNote = (id, r) => r.methods.find((x) => x.id === id).partners?.some((p) => p.leftAfterShared < 0 || p.leftAfterOwn < 0) ?? !1 ? "With the costs you entered, this way leaves a shortfall. The text you copy doesn't mention it, so you may want to talk about it first." : "", goalNote = (g) => g.mode !== "target" ? "" : g.saved && goalToGo(g) === 0 ? "you're already there" : goalToGo(g) % g.months !== 0 ? "rounded up, so the last month can be smaller" : "", trackSteps = (g) => g.mode !== "target" || goalToGo(g) === 0 || g.months > 60 ? null : { saved: formatMoney(g.saved ?? 0), target: formatMoney(g.target), months: g.months }, SUGGESTED = ["Rent or mortgage", "Utilities", "Groceries"], EXAMPLE = {
    partners: [{ name: "Alex", take: "4,000", freq: "monthly", gross: "", own: [{ label: "", amount: "" }] }, { name: "Sam", take: "2,500", freq: "monthly", gross: "", own: [{ label: "Student loan", amount: "300" }] }],
    bills: [{ label: "Rent or mortgage", amount: "1,800" }, { label: "Utilities", amount: "350" }, { label: "Groceries", amount: "600" }],
    goals: [{ label: "Emergency fund", mode: "target", monthly: "", target: "6,000", months: "24" }],
    basis: "takeHome",
    equalIncludesOwn: !1,
    custom: ["50", "50"]
  }, BLANK = {
    partners: [{ name: "", take: "", freq: "monthly", gross: "", own: [{ label: "", amount: "" }] }, { name: "", take: "", freq: "monthly", gross: "", own: [{ label: "", amount: "" }] }],
    bills: SUGGESTED.map((s) => ({ label: s, suggested: s, amount: "" })),
    goals: [],
    basis: "takeHome",
    equalIncludesOwn: !1,
    custom: ["50", "50"]
  }, sameForm = (a, b) => {
    let rows = (l) => l.map((r) => [r.label, r.amount]), key = (f) => JSON.stringify([f.partners.map((p) => [p.name, p.take, p.freq, p.gross, rows(p.own)]), rows(f.bills), f.goals.map((g) => [g.label, g.mode, g.monthly, g.target, g.months, g.saved ?? ""]), f.basis, f.equalIncludesOwn, f.custom]);
    return key(a) === key(b);
  };

  // src/split/app.ts
  var $ = (id) => {
    let e = document.getElementById(id);
    if (!e) throw new Error(`missing #${id}`);
    return e;
  }, input = (id) => $(id);
  function el(tag, attrs = {}, ...kids) {
    let n = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n.append(...kids.filter((k) => k !== null && k !== !1)), n;
  }
  var uid = 0, nid = (p) => `${p}${++uid}`, TWO = [0, 1], moneyBox = (id, value, label) => {
    let field = el("input", { id, inputmode: "decimal", autocomplete: "off", "aria-describedby": `${id}-err`, ...label ? { "aria-label": label } : {} });
    return field.value = value, { field, box: el("div", { class: "money" }, el("span", { "aria-hidden": "true" }, "$"), field), err: el("p", { class: "err", id: `${id}-err`, hidden: "" }) };
  }, removeRow = (row, add) => {
    let next = (row.nextElementSibling ?? row.previousElementSibling)?.querySelector(".x") ?? $(add);
    row.remove(), render(), next.focus();
  };
  function addLine(list, add, r) {
    let m = moneyBox(nid("m"), r.amount), name = el("input", { class: "text", maxlength: String(LIMITS.maxLabel), autocomplete: "off", "aria-label": list === "bills" ? "Bill name" : "Cost name", placeholder: list === "bills" ? "Bill" : "Student loan" });
    name.value = r.label;
    let x = el("button", { type: "button", class: "x" }, "\xD7"), todo = el("p", { class: "todo", id: nid("todo"), hidden: "" });
    m.field.setAttribute("aria-describedby", `${m.field.id}-err ${todo.id}`);
    let row = el("li", { class: "line" }, name, m.box, x, m.err, todo);
    r.suggested && (row.dataset.suggested = r.suggested);
    let relabel = () => {
      let n = name.value.trim() || (list === "bills" ? "bill" : "cost");
      m.field.setAttribute("aria-label", `${n}, amount a month`), x.setAttribute("aria-label", `Remove ${n}`);
    };
    return relabel(), name.addEventListener("input", relabel), x.addEventListener("click", () => removeRow(row, add)), $(list).append(row), name;
  }
  function addGoal(g) {
    let nameId = nid("g"), group = nid("mode"), monthsId = nid("n"), name = el("input", { class: "text", id: nameId, maxlength: String(LIMITS.maxLabel), autocomplete: "off", placeholder: "Emergency fund" });
    name.value = g.label;
    let x = el("button", { type: "button", class: "x", "aria-label": "Remove this goal" }, "\xD7"), radio = (value, text) => {
      let r = el("input", { type: "radio", name: group, value, autocomplete: "off" });
      return r.checked = g.mode === value, el("label", { class: "pick" }, r, text);
    }, target = moneyBox(nid("m"), g.target), monthly = moneyBox(nid("m"), g.monthly), saved = moneyBox(nid("m"), g.saved ?? ""), months = el("input", { class: "text", id: monthsId, inputmode: "numeric", autocomplete: "off", "aria-describedby": `${monthsId}-err` });
    months.value = g.months;
    let conv = el("p", { class: "conv note", "data-r": "conv" }), todo = el("p", { class: "todo", id: nid("todo"), hidden: "" });
    for (let f of [target.field, monthly.field, months, saved.field]) f.setAttribute("aria-describedby", `${f.getAttribute("aria-describedby")} ${todo.id}`);
    monthly.field.dataset.r = "monthly", target.field.dataset.r = "target", months.dataset.r = "months", name.dataset.r = "label", saved.field.dataset.r = "saved";
    let track = el(
      "details",
      { class: "more track", hidden: "" },
      el("summary", {}, "Track this in the Savings Blueprint"),
      el("p", {}, "Our free planner ticks off each deposit. Open it and type these yourself. Type the full target: the planner takes off what you\u2019ve saved, so don\u2019t subtract it first."),
      el("dl", { "data-r": "steps" }),
      el("p", { class: "note" }, BLUEPRINT_NOTE + " To keep it, use another browser or the printable Workbook for this goal. Plans stay on that device and don\u2019t sync."),
      el("p", {}, el("a", { href: "../../blueprint/" }, "Open the Savings Blueprint"), " \xB7 ", el("a", { href: "../../workbook/" }, "Printable Workbook"))
    ), box = el(
      "div",
      { class: "goal", role: "group", "aria-label": "Savings goal" },
      el("div", { class: "goal-top" }, el("div", {}, el("label", { for: nameId }, "Goal"), name), x),
      el("fieldset", { class: "seg" }, el("legend", { class: "visually-hidden" }, "How do you want to set this goal?"), radio("target", "Target"), radio("monthly", "Monthly")),
      el(
        "div",
        { class: "pair", "data-mode": "target" },
        el("div", {}, el("label", { for: target.field.id }, "Target"), target.box, target.err),
        el("div", {}, el("label", { for: monthsId }, "Months to get there"), months, el("p", { class: "err", id: `${monthsId}-err`, hidden: "" })),
        el("div", { class: "wide" }, el("label", { for: saved.field.id }, "Already saved ", el("small", {}, "(optional)")), saved.box, saved.err)
      ),
      el("div", { "data-mode": "monthly" }, el("label", { for: monthly.field.id }, "Each month"), monthly.box, monthly.err),
      conv,
      todo,
      track
    );
    return name.addEventListener("input", () => x.setAttribute("aria-label", name.value.trim() ? `Remove ${name.value.trim()}` : "Remove this goal")), g.label && x.setAttribute("aria-label", `Remove ${g.label}`), x.addEventListener("click", () => removeRow(box, "add-goal")), $("goals").append(box), name;
  }
  var emptyGoal = () => ({ label: "", mode: "target", monthly: "", target: "", months: "" });
  function readForm() {
    let fields = /* @__PURE__ */ new Map(), text = (key, node) => (fields.set(key, node), node.value), lines = (list, kind) => Array.from($(list).querySelectorAll(".line"), (row, i) => {
      let [name, amount2] = Array.from(row.querySelectorAll("input"));
      return amount2.value.trim() && (row.dataset.had = "1"), { label: name.value, suggested: row.dataset.suggested, amount: text(`${kind}-${i}`, amount2), had: row.dataset.had === "1" };
    }), partner = (i) => ({ name: input(`name-${i}`).value, take: text(`take-${i}`, input(`take-${i}`)), freq: $(`freq-${i}`).value, gross: text(`gross-${i}`, input(`gross-${i}`)), own: lines(`own-${i}`, `own-${i}`) }), goals = Array.from($("goals").querySelectorAll(".goal"), (box, i) => {
      let f = (r) => box.querySelector(`input[data-r=${r}]`);
      return {
        label: f("label").value,
        mode: box.querySelector("input[type=radio]:checked")?.value === "monthly" ? "monthly" : "target",
        monthly: text(`goal-${i}-monthly`, f("monthly")),
        target: text(`goal-${i}-target`, f("target")),
        months: text(`goal-${i}-months`, f("months")),
        saved: text(`goal-${i}-saved`, f("saved"))
      };
    });
    return { fields, raw: {
      partners: [partner(0), partner(1)],
      bills: lines("bills", "bill"),
      goals,
      basis: input("basis-gross").checked ? "gross" : "takeHome",
      equalIncludesOwn: input("inc-own").checked,
      custom: [text("custom-0", input("custom-0")), text("custom-1", input("custom-1"))]
    } };
  }
  var now, fieldMap = /* @__PURE__ */ new Map(), setText = (node, t) => {
    node.textContent !== t && (node.textContent = t);
  };
  function goTo(field) {
    let f = fieldMap.get(field);
    if (!f) {
      $("add-bill").focus();
      return;
    }
    for (let d = f.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = !0;
    f.focus(), f.scrollIntoView({ block: "center" });
  }
  var notice = (text, alert, field) => {
    let n = el("div", { class: `notice${alert ? " alert" : ""}` }), p = el("div", {}, el("p", {}, text));
    if (field) {
      let b = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${text}` }, "Go to it");
      b.addEventListener("click", () => goTo(field)), p.append(b);
    }
    return n.append(p), n;
  };
  function renderErrors(e) {
    fieldMap.forEach((f, key) => {
      let msg = e.errors[key], show = !!msg && (document.activeElement !== f || f.dataset.shown === "1");
      show ? f.dataset.shown = "1" : msg || delete f.dataset.shown, (f.closest(".money") ?? f).classList.toggle("bad", show), show ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid");
      let err = $(`${f.id}-err`);
      err.hidden = !show, setText(err, show ? msg : "");
    });
  }
  var amount = (v) => formatMoney(v).split(/(?<=,)/).flatMap((t, i) => i ? [el("wbr", {}), document.createTextNode(t)] : [document.createTextNode(t)]);
  function renderTable(e, r) {
    let both = r.totals.bills > 0 && r.totals.savings > 0, anyOwn = r.totals.own[0] + r.totals.own[1] > 0, table = $("table"), row = (cls, label, v, signed = !1) => el("tr", { class: cls }, el("th", { scope: "row" }, label), ...TWO.map((i) => el("td", signed && v[i] < 0 ? { class: "neg" } : {}, ...amount(v[i])))), bodies = r.methods.map((m) => {
      let c = e.input.customTenths, sub = m.id === "custom" && m.partners && c[0] !== null && c[1] !== null ? ` ${formatPct(c[0])} / ${formatPct(c[1])}` : m.id === "proportional" && r.basis === "gross" ? " using gross pay" : "", head = el("th", { scope: "rowgroup", colspan: "3" }, m.title, sub ? el("small", {}, sub) : null, ...m.warnings.map((w) => el("span", { class: "flag" }, el("i", { "aria-hidden": "true" }, "!"), el("span", {}, el("span", { class: "visually-hidden" }, "Warning: "), w.brief)))), body = el("tbody", { "data-m": m.id }, el("tr", { class: "m" }, head));
      if (m.partners) {
        let [a, b] = m.partners;
        body.append(row("pays", "Pays", [a.pays, b.pays])), both && body.append(row("part", "Bills", [a.bills, b.bills]), row("part", "Savings", [a.savings, b.savings])), body.append(row("left", "Left", [a.leftAfterShared, b.leftAfterShared], !0)), anyOwn && body.append(row("own", "After own costs", [a.leftAfterOwn, b.leftAfterOwn], !0));
      }
      return body;
    });
    table.replaceChildren(table.caption, el("colgroup", {}, el("col"), el("col"), el("col")), el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Each month"), ...r.names.map((n) => el("th", { scope: "col" }, n)))), ...bodies), table.setAttribute("role", "table");
    for (let [q, role] of [["thead,tbody", "rowgroup"], ["tr", "row"], ["td", "cell"], ["th[scope=col]", "columnheader"], ["th[scope=row],th[scope=rowgroup]", "rowheader"]]) table.querySelectorAll(q).forEach((n) => n.setAttribute("role", role));
    let parts = $("parts"), openParts = both && parts.getAttribute("aria-expanded") === "true";
    parts.hidden = !both, setText(parts, openParts ? "Hide bills and savings" : "Show bills and savings"), table.querySelectorAll("tr.part").forEach((t) => {
      t.hidden = !openParts;
    });
    let goals = r.totals.savings > 0, bills = r.totals.bills > 0;
    setText($("sharing"), `You're sharing ${formatMoney(r.totals.shared)}: ${goals && bills ? `${formatMoney(r.totals.bills)} bills + ${formatMoney(r.totals.savings)} savings` : goals ? "all savings" : "all bills"}.${e.leftOutNames.length ? ` Not counted: ${e.leftOutNames.join(", ")}.` : ""}`);
  }
  function renderWay(m, e, r) {
    let out = [];
    if (m.partners) {
      let own = r.totals.own, take = e.input.partners.map((p) => p.takeHome), basis = r.basis === "gross" ? "gross" : "take-home", anyOwn = own[0] + own[1] > 0, col = (i) => {
        let p = m.partners[i], line = (label, v, signed = !1) => el("div", {}, el("dt", {}, label), el("dd", signed && v < 0 ? { class: "neg" } : {}, ...amount(v))), s = Math.min(p.pays, take[i]), o = Math.min(own[i], take[i] - s), l = take[i] - s - o, bar = el("div", { class: "bar", "aria-hidden": "true" });
        for (let [cls, v] of [["s", s], ["o", o], ["l", l]]) if (v > 0) {
          let seg = el("i", { class: cls });
          seg.style.flexGrow = String(v), bar.append(seg);
        }
        return el(
          "div",
          {},
          el("h4", {}, r.names[i]),
          el("p", { class: "big" }, ...amount(p.pays)),
          el("p", { class: "pct" }, p.pctTenths === null ? `$0 ${basis} pay` : `${formatPct(p.pctTenths)} of ${basis}`),
          bar,
          el("dl", {}, line("Left", p.leftAfterShared, !0), anyOwn ? line("After own", p.leftAfterOwn, !0) : null)
        );
      }, key = (cls, t) => el("span", {}, el("i", { class: cls }), t);
      out.push(el("div", { class: "who" }, col(0), col(1)), el("p", { class: "legend", "aria-hidden": "true" }, el("span", {}, "Bar = take-home pay:"), key("s", "Shared"), anyOwn && key("o", "Own costs"), key("l", "Left")));
    }
    return m.warnings.forEach((w) => out.push(notice(w.text, !0))), out;
  }
  var texts = { simple: "", full: "" }, blocked = { simple: null, full: null }, exampleState = () => [!$("example-note").hidden, sameForm(readForm().raw, EXAMPLE)], mark = () => exampleLine(...exampleState());
  function renderCopy(e) {
    showExampleTag(...exampleState());
    let pick = $("pick-way");
    for (let o of Array.from(pick.options)) {
      if (!o.value) continue;
      let why = e.result ? contributionsUnavailable(e.result, o.value) : null;
      o.disabled = why !== null, setText(o, METHOD_TITLES[o.value] + (why ? ` (${why})` : ""));
    }
    e.result && pick.value && pick.selectedOptions[0].disabled && (pick.value = "");
    let id = pick.value;
    blocked.full = e.copyBlocked, blocked.simple = e.copyBlocked ?? (id ? null : "Choose a way first.");
    let before = { ...texts };
    texts.full = blocked.full === null && e.input && e.result ? mark() + fullSummary(e.input, e.result) : "", texts.simple = blocked.simple === null && e.result && id ? mark() + contributionsSummary(e.result, id) : "", $("copy-why").classList.toggle("plain", !!e.done), setText($("copy-why"), e.done ? "There are no monthly amounts to copy." : e.copyBlocked ? `Can't copy yet. ${e.copyBlocked}` : ""), setText($("reveal"), id ? revealNote(id, e.input, e.result) : "Pick one, so the text shows only what you agreed on. Then read here what it can still show about your pay.");
    let short = id && e.result ? shortNote(id, e.result) : "";
    setText($("short"), short), $("short").hidden = !short;
    for (let k of ["simple", "full"]) {
      $(`copy-${k}`).setAttribute("aria-disabled", String(blocked[k] !== null));
      let t = $(`text-${k}`);
      t.value !== texts[k] && (t.value = texts[k]), $(`see-${k}`).hidden = blocked[k] !== null, texts[k] !== before[k] && setText($(`said-${k}`), "");
    }
  }
  var said = "", timer = 0;
  function announce(e) {
    let r = e.result, flagged = r ? r.methods.filter((m) => m.warnings.length).length : 0, msg = e.state === "blank" ? "" : r ? ["Comparison ready.", ...r.warnings.map((w) => w.brief), flagged ? `${flagged} of 4 ways ${flagged === 1 ? "has" : "have"} a warning.` : "", ...e.unfinished.map((u) => u.text)].filter(Boolean).join(" ") : e.done ?? `Comparison hidden. ${e.hidden[0]?.text ?? ""}`;
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      msg !== said && (said = msg, $("status").textContent = msg);
    }, 900);
  }
  function render() {
    let { raw, fields } = readForm();
    fieldMap = fields;
    let e = now = evaluate(raw);
    document.querySelectorAll("[data-name]").forEach((n) => setText(n, e.names[Number(n.dataset.name)])), TWO.forEach((i) => {
      document.querySelector(`.partner[data-p="${i}"]`).setAttribute("aria-label", e.names[i]), setText(document.querySelector(`label[for=freq-${i}]`), `${e.names[i]} is paid this amount`);
      let v = e.payMonthly[i];
      setText($(`conv-${i}`), v !== null && raw.partners[i].freq !== "monthly" ? `= ${formatMoney(v)} a month` : "");
    }), renderErrors(e), document.querySelectorAll(".goal").forEach((box, i) => {
      let g = raw.goals[i];
      box.querySelectorAll("[data-mode]").forEach((d) => {
        d.hidden = d.dataset.mode !== g.mode;
      });
      let m = e.goalMonthly[i], t = parseMoney(g.target, LIMITS.maxTarget), n = parseMonths(g.months), had = parseMoney(g.saved ?? "", LIMITS.maxTarget), goal = m !== null && t.state === "ok" && n.state === "ok" && had.state !== "bad" ? { label: "", mode: "target", target: t.value, months: n.value, saved: had.state === "ok" ? had.value : 0 } : null, up = goal ? goalNote(goal) : "", steps = goal && g.mode === "target" ? trackSteps(goal) : null, track = box.querySelector(".track");
      if (track.hidden = !steps, steps) {
        let rows = [["Money in your bank accounts today", `${steps.saved} (only what\u2019s saved for this goal, not your whole balance)`], ["My own amount: target", steps.target], ["How long", `${steps.months} ${steps.months === 1 ? "month" : "months"}`]], dl = track.querySelector("dl"), sig2 = JSON.stringify(rows);
        dl.dataset.sig !== sig2 && (dl.dataset.sig = sig2, dl.replaceChildren(...rows.map(([a2, b2]) => el("div", {}, el("dt", {}, a2), el("dd", {}, b2)))));
      }
      setText(box.querySelector(".conv"), g.mode === "target" && m !== null ? `= ${formatMoney(m)} a month${up ? ` (${up})` : ""}` : "");
    }), document.querySelectorAll(".goal, .line").forEach((box) => {
      let key = Array.from(fields).find(([k, f]) => e.leftOut[k] && box.contains(f))?.[0], todo = box.querySelector(".todo");
      todo.hidden = !key, setText(todo, key ? e.leftOut[key] : ""), box.classList.toggle("left-out", !!key);
    });
    let { bills, savings, own } = e.subtotals, dash = "not ready", more = (n) => n > 0 ? " so far" : "", openGoals = e.goalMonthly.filter((g) => g === null).length, openBills = Object.keys(e.leftOut).filter((k) => k.startsWith("bill-")).length;
    setText($("sub-bills"), bills === null ? dash : formatMoney(bills) + more(openBills)), setText($("sub-savings"), savings === null ? dash : formatMoney(savings) + more(openGoals)), setText($("sub-total"), bills === null || savings === null ? dash : `${formatMoney(bills + savings)} a month${more(openGoals + openBills)}`), setText($("own-sum"), own[0] || own[1] ? TWO.filter((i) => own[i]).map((i) => `${e.names[i]} ${formatMoney(own[i])}`).join(" \xB7 ") : "Add costs only one of you pays"), $("add-bill").hidden = raw.bills.length >= LIMITS.maxBills, $("add-goal").hidden = raw.goals.length >= LIMITS.maxGoals, setText($("example-says"), sameForm(raw, EXAMPLE) ? "These are example numbers." : "The example, with your changes."), TWO.forEach((i) => {
      $(`add-own-${i}`).hidden = raw.partners[i].own.length >= LIMITS.maxOwn;
    });
    let a = parsePercent(raw.custom[0]), b = parsePercent(raw.custom[1]), slider = input("slider");
    a.state === "ok" && (slider.value = String(Math.round(a.value / 10))), slider.setAttribute("aria-valuetext", a.state === "ok" && b.state === "ok" ? `${e.names[0]} ${formatPct(a.value)}, ${e.names[1]} ${formatPct(b.value)}` : "Percentages not ready");
    let fix = $("fix"), fixable = a.state === "ok" && !(b.state === "ok" && a.value + b.value === 1e3);
    fix.hidden = !fixable, a.state === "ok" && (fix.dataset.v = formatPct(1e3 - a.value).slice(0, -1), setText(fix, `Make ${e.names[1]} ${formatPct(1e3 - a.value)}`)), input("basis-gross").disabled = !e.grossReady && raw.basis !== "gross", setText($("basis-hint"), e.grossReady ? "Gross is before tax. If one of you saves more for retirement from each paycheck, gross keeps that from lowering their part." : "To use gross pay, add it for both of you in step 1.");
    let r = e.result, notices = [];
    if (!r && e.state !== "blank") {
      let typing = e.state === "invalid" && e.hidden.length === 1 && document.activeElement === fields.get(e.hidden[0].field) && fields.get(e.hidden[0].field)?.dataset.shown !== "1";
      if (e.done) {
        let n = notice(e.done, !1);
        n.classList.add("good"), notices.push(n);
      } else typing ? notices.push(notice("Comparison hidden until you finish typing.", !1)) : (notices.push(...e.hidden.map((h) => notice(h.text, e.state === "invalid", h.field))), notices.push(el("p", { class: "note" }, "The comparison is hidden so you never see numbers that don't match what you typed.")));
    }
    r && notices.push(...r.warnings.map((w) => notice(w.text, !0)), ...e.unfinished.map((u) => notice(u.text, !0, u.field)));
    let sig = notices.map((n) => n.className + n.textContent).join("|"), holder = $("notices");
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...notices));
    for (let [id, hide] of [["empty", e.state !== "blank"], ["ways", e.state === "blank"], ["copy", e.state === "blank"]]) $(id).hidden = hide;
    $("shown").hidden = !r, r ? renderTable(e, r) : $("table").replaceChildren($("table").caption), document.querySelectorAll(".way").forEach((d) => {
      let id = d.dataset.m, m = r?.methods.find((x) => x.id === id), rules = { equal: "You each pay half, to the nearest cent.", proportional: "You each pay the same share of your pay, to the nearest cent.", equalRemaining: "You each have the same amount left after shared costs, to the nearest cent.", custom: "You choose the percentages." };
      setText(d.querySelector(".rule"), m?.rule ?? rules[id]), id === "equalRemaining" && setText(d.querySelector(".know"), raw.equalIncludesOwn ? "What you have left after own costs is the same, when a split can do that. Your payments depend on your pay and your own costs." : "What you have left is equal, when a split can do that. If your pays are different, your payments usually aren't."), d.querySelector(".body").replaceChildren(...m && r ? renderWay(m, e, r) : []);
      let mark2 = d.querySelector(".mark"), n = m?.warnings.length ?? 0;
      mark2.hidden = n === 0, setText(mark2, n ? `! ${n === 1 ? "Warning" : `${n} warnings`}` : "");
    }), renderCopy(e), announce(e);
  }
  function fill(f) {
    TWO.forEach((i) => {
      let p = f?.partners[i];
      input(`name-${i}`).value = p?.name ?? "", input(`take-${i}`).value = p?.take ?? "", input(`gross-${i}`).value = p?.gross ?? "", $(`freq-${i}`).value = p?.freq ?? "monthly", $(`own-${i}`).replaceChildren(), (p?.own.length ? p.own : [{ label: "", amount: "" }]).forEach((o) => addLine(`own-${i}`, `add-own-${i}`, o)), input(`custom-${i}`).value = f?.custom[i] ?? "50";
    }), $("bills").replaceChildren(), $("goals").replaceChildren(), (f?.bills ?? SUGGESTED.map((s) => ({ label: s, suggested: s, amount: "" }))).forEach((b) => addLine("bills", "add-bill", b)), f?.goals.forEach(addGoal), input("basis-take").checked = !0, input("inc-own").checked = !1, $("pick-way").value = "", $("parts").setAttribute("aria-expanded", "false"), $("said-clear").textContent = "", render();
  }
  var exampleShown = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, render();
  }, restored = () => {
    $("example-note").hidden && sameForm(readForm().raw, EXAMPLE) && exampleShown(!0);
  };
  function clearAll() {
    fill(null), exampleShown(!1), ["gross-more", "own-more", "see-simple", "see-full"].forEach((id) => {
      $(id).open = !1;
    });
  }
  var main = $("split");
  main.addEventListener("input", (ev) => {
    let t = ev.target;
    if (t.id === "slider") {
      let v = Number(input("slider").value);
      input("custom-0").value = String(v), input("custom-1").value = String(100 - v);
    }
    t.matches("textarea") || ($("said-clear").textContent = "", render());
  });
  main.addEventListener("change", (ev) => {
    ev.target.matches("textarea") || render();
  });
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  var addTo = (btn, make) => $(btn).addEventListener("click", () => {
    let f = make();
    render(), f.focus();
  });
  $("parts").addEventListener("click", () => {
    $("parts").setAttribute("aria-expanded", String($("parts").getAttribute("aria-expanded") !== "true")), render();
  });
  addTo("add-bill", () => addLine("bills", "add-bill", { label: "", amount: "" }));
  addTo("add-goal", () => addGoal(emptyGoal()));
  TWO.forEach((i) => addTo(`add-own-${i}`, () => addLine(`own-${i}`, `add-own-${i}`, { label: "", amount: "" })));
  $("fix").addEventListener("click", () => {
    input("custom-1").value = $("fix").dataset.v ?? "", render(), input("custom-1").focus();
  });
  var useExample = () => {
    fill(EXAMPLE), exampleShown(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    render(), sameForm(readForm().raw, BLANK) ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    exampleShown(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    clearAll(), input("take-0").focus();
  });
  $("clear").addEventListener("click", () => {
    clearAll(), $("said-clear").textContent = "Cleared. Anything you copied may still be on your clipboard.";
  });
  for (let k of ["simple", "full"]) $(`copy-${k}`).addEventListener("click", () => {
    render();
    let why = blocked[k], says = $(`said-${k}`);
    if (why !== null) {
      now.copyBlocked ? $("copy-why").focus() : $("pick-way").focus();
      return;
    }
    let done = () => {
      says.textContent = "Copied. Paste it into a message.";
    }, failed = () => {
      let t = $(`text-${k}`);
      $(`see-${k}`).open = !0, t.focus(), t.select(), says.textContent = "Your browser didn't copy it. The text is selected below: copy it from there.";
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
    navigator.clipboard.writeText(texts[k]).then(settle(done), settle(failed));
  });
  var jump = $("jump"), placeJump = () => {
    let hide = $("results").getBoundingClientRect().top < window.innerHeight * 0.7 || !!document.activeElement?.matches("input:not([type=radio]):not([type=checkbox]):not([type=range])");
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
    $("results").scrollIntoView({ block: "start" }), $("h-cmp").focus({ preventScroll: !0 });
  });
  window.addEventListener("scroll", placeJump, { passive: !0 });
  window.addEventListener("resize", placeJump);
  main.addEventListener("focusin", placeJump);
  main.addEventListener("focusout", soon);
  window.matchMedia("(min-width:900px)").matches && document.querySelectorAll(".way").forEach((d) => {
    d.open = !0;
  });
  SUGGESTED.forEach((s) => addLine("bills", "add-bill", { label: s, suggested: s, amount: "" }));
  TWO.forEach((i) => addLine(`own-${i}`, `add-own-${i}`, { label: "", amount: "" }));
  render();
  placeJump();
  window.addEventListener("DOMContentLoaded", render);
  window.addEventListener("load", () => {
    render(), restored(), placeJump();
  });
  window.addEventListener("pageshow", () => {
    render(), restored(), window.setTimeout(render, 0), placeJump();
  });
})();
