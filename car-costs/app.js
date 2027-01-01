"use strict";
(() => {
  // src/site/exampleTag.ts
  var exampleTag = (shown, untouched) => shown ? untouched ? "Example numbers" : "Example numbers, with your changes" : "";
  function showExampleTag(shown, untouched) {
    let n = document.getElementById("ex-tag"), t = exampleTag(shown, untouched);
    n && (n.hidden = !t, n.textContent !== t && (n.textContent = t));
  }

  // src/finance/index.ts
  var loanPayment = ({ principal, annualRate, months }) => {
    if (assertFinite({ principal, annualRate, months }), months <= 0) throw new RangeError("months must be > 0");
    let r = annualRate / 12;
    return r === 0 ? principal / months : principal * r / (1 - Math.pow(1 + r, -months));
  };
  var assertFinite = (o) => {
    for (let [k, v] of Object.entries(o))
      if (!Number.isFinite(v)) throw new TypeError(`${k} must be a finite number (got ${v})`);
  };

  // src/finance/carCompare.ts
  var sum = (a) => a.reduce((x, y) => x + y, 0), spread = (y, m) => Math.round(y * m / 12) - Math.round(y * (m - 1) / 12), runningAt = (r, m, registered, end) => spread(r.insurance, m) + spread(r.energy, m) + spread(r.upkeep, m) + (m > registered && (m - registered) % 12 === 0 && m < end ? r.registration : 0), gapOf = (s) => ({ credit: Math.max(0, s.tradeValue - s.payoff), short: Math.max(0, s.payoff - s.tradeValue) }), miles = (s) => s.milesPerYear * s.months / 12;
  function finish(s, flows, x) {
    let paid = sum(flows), equity = x.carValue - x.owed, net = paid - equity - x.short;
    return { ok: !0, day: x.day, upfront: flows[0], firstMonth: flows[1], payment: x.payment, financed: x.financed, paid, interest: x.interest, carValue: x.carValue, owed: x.owed, equity, net, oldDebt: x.short, perMonth: Math.round(net / s.months), perMile: miles(s) ? net / miles(s) : null, extraMiles: x.extraMiles, flows, balances: x.balances, parts: x.parts };
  }
  function buy(s, o) {
    if (!Number.isInteger(s.months) || s.months < 12) return { ok: !1, why: "bad-months" };
    let { credit, short } = gapOf(s), rolled = o.loan && s.roll ? short : 0, financed = o.loan ? o.price + o.fees + rolled - o.down - credit : 0;
    if (financed < 0 || !o.loan && credit > o.price + o.fees) return { ok: !1, why: "down-too-big" };
    let cash = o.loan ? o.down : o.price + o.fees - credit, flows = [cash + credit + (short - rolled)], balances = [financed], pay = o.loan && financed ? Math.round(loanPayment({ principal: financed, annualRate: o.loan.rate, months: o.loan.months })) : 0, bal = financed, interest = 0, run2 = 0;
    for (let m = 1; m <= s.months; m++) {
      let p = 0;
      if (bal > 0) {
        let i = Math.round(bal * o.loan.rate / 12);
        p = m === o.loan.months ? bal + i : Math.min(pay, bal + i), interest += i, bal += i - p;
      }
      let r = runningAt(o.running, m, 0, s.months);
      run2 += r, flows.push(p + r), balances.push(bal);
    }
    return finish(s, flows, { day: { cash, tradeEquity: credit, firstPayment: 0, oldDebtCash: short - rolled, oldDebtRolled: rolled, tradeBack: 0 }, payment: pay, financed, interest, carValue: o.resale, owed: bal, short, extraMiles: 0, balances, parts: { valueLost: o.price - o.resale, interest, fees: o.fees, lease: 0, running: run2 } });
  }
  function lease(s, o) {
    if (!Number.isInteger(s.months) || s.months < 12) return { ok: !1, why: "bad-months" };
    let again = o.then === "again", T = o.term;
    if (s.months < T || again && s.months % T !== 0) return { ok: !1, why: "lease-still-running" };
    let { credit, short } = gapOf(s), rolled = s.roll && o.rollRate !== void 0 ? short : 0, count = again ? s.months / T : 1, due = o.signing + (o.firstIn ? 0 : o.payment), used = Math.min(credit, due), rollPay = rolled ? Math.round(loanPayment({ principal: rolled, annualRate: o.rollRate, months: T })) : 0, extra = Math.max(0, Math.round((s.milesPerYear - o.milesAllowed) * T / 12)), turnIn = o.dispositionFee + Math.round(extra * o.perExtraMile), owe = rolled, rollInterest = 0, rollFlow = Array.from({ length: T + 1 }, (_, m) => {
      if (!m || !rolled) return 0;
      let i = Math.round(owe * o.rollRate / 12), p = m === T ? owe + i : Math.min(rollPay, owe + i);
      return rollInterest += i, owe += i - p, p;
    }), flows = Array.from({ length: s.months + 1 }, () => 0), run2 = 0, charges = 0, pay = (m, c) => {
      flows[m] += c, charges += c;
    };
    for (let k = 0; k < count; k++) {
      let at = k * T;
      pay(at, due);
      for (let j = 1; j < T; j++) pay(at + j, o.payment);
      again && pay(at + T, turnIn);
    }
    for (let m = 1; m <= s.months; m++) {
      let mine = !again && m > T, started = mine ? T : Math.floor((m - 1) / T) * T, r = runningAt(mine ? o.buyout.running : o.running, m, started, mine ? s.months : Math.min(started + T, s.months));
      run2 += r, flows[m] += r, m <= T && (flows[m] += rollFlow[m]);
    }
    flows[0] += short - rolled, again || (flows[T] += o.buyout.price + o.buyout.fees);
    let value = again ? 0 : o.buyout.resale;
    return finish(s, flows, { day: { cash: due - used, tradeEquity: used, firstPayment: o.payment, oldDebtCash: short - rolled, oldDebtRolled: rolled, tradeBack: credit - used }, payment: o.payment + rollPay, financed: rolled, interest: rollInterest, carValue: value, owed: 0, short, extraMiles: again ? extra * count : 0, balances: [], parts: { valueLost: again ? 0 : o.buyout.price - value, interest: rollInterest, fees: again ? 0 : o.buyout.fees, lease: charges, running: run2 } });
  }
  var monthlyRate = (yearly) => (1 + yearly) ** (1 / 12) - 1;
  function invest(s, r, p) {
    let i = monthlyRate(p.rate), shorts = [], bal = p.start + gapOf(s).credit - r.flows[0], put = 0, taken = 0;
    bal < 0 && (shorts.push({ month: 0, amount: -bal }), bal = 0), put = bal;
    for (let m = 1; m <= s.months; m++) {
      bal = Math.round(bal * (1 + i));
      let spare = p.budget - r.flows[m];
      if (spare >= 0)
        bal += spare, put += spare;
      else {
        let t = Math.min(-spare, bal);
        bal -= t, taken += t, t < -spare && shorts.push({ month: m, amount: -spare - t });
      }
    }
    return { put, taken, gain: bal - (put - taken), end: bal, equity: r.equity, combined: bal + r.equity, shorts, short: shorts.reduce((a, x) => a + x.amount, 0) };
  }
  function budgetNeeded(s, r, p) {
    if (p.start + gapOf(s).credit < r.flows[0]) return null;
    let lo = 0, hi = Math.ceil(Math.max(...r.flows.slice(1)) / 100);
    for (; lo < hi; ) {
      let mid = lo + hi >> 1;
      invest(s, r, { ...p, budget: mid * 100 }).shorts.length ? lo = mid + 1 : hi = mid;
    }
    return lo * 100;
  }
  var $ = (d) => Math.round(d * 100), run = (insurance, energy, upkeep, registration) => ({ insurance: $(insurance), energy: $(energy), upkeep: $(upkeep), registration: $(registration) }), EXAMPLE = {
    shared: { months: 72, milesPerYear: 12e3, tradeValue: 0, payoff: 0, roll: !1 },
    newCar: { kind: "buy", price: $(4e4), fees: $(3e3), down: $(5e3), loan: { rate: 0.065, months: 60 }, resale: $(16e3), running: run(2100, 2100, 1400, 200) },
    used: { kind: "buy", price: $(26e3), fees: $(2e3), down: $(5e3), loan: { rate: 0.11, months: 60 }, resale: $(11e3), running: run(1900, 2100, 2e3, 200) },
    lease: { kind: "lease", signing: $(3550), firstIn: !0, payment: $(550), term: 36, dispositionFee: $(400), milesAllowed: 12e3, perExtraMile: 25, then: "again", running: run(2100, 2100, 900, 200) },
    plan: { start: $(1e4), budget: $(1250), rate: 0.07 }
  };

  // src/finance/split.ts
  var LIMITS = { maxMoney: 1e8, maxTarget: 1e9, minMonths: 1, maxMonths: 120, maxBills: 20, maxOwn: 10, maxGoals: 5, maxName: 20, maxLabel: 40 };
  var formatMoney = (cents2) => {
    let a = Math.abs(cents2);
    return `${cents2 < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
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

  // src/carcosts/model.ts
  var KINDS = ["new", "used", "lease"], NAME = { new: "New", used: "Used", lease: "Lease" }, RUN = ["insurance", "fuel", "upkeep", "registration"], BUY = ["price", "fees", "down", "low", "high", ...RUN], LEASE = ["signing", "payment", "turnin", ...RUN, "bprice", "bfees", "low", "high", "bupkeep"], MONEY = ["trade", "payoff", "start", "budget", ...BUY.map((k) => `new-${k}`), ...BUY.map((k) => `used-${k}`), ...LEASE.map((k) => `lease-${k}`)], OTHER = ["months", "miles", "new-rate", "new-term", "used-rate", "used-term", "lease-term", "lease-miles", "lease-permile", "lease-rollrate", "custom"], FIELDS = [...MONEY, ...OTHER], RADIOS = { old: ["no", "yes"], roll: ["cash", "loan"], newpay: ["loan", "cash"], usedpay: ["loan", "cash"], first: ["in", "extra"], then: ["again", "own"], rate: ["-5", "0", "5", "7", "10", "custom"], resale: ["low", "high"] }, RATES = { "-5": "Loss scenario", 0: "No growth", 5: "Lower growth scenario", 7: "Illustrative growth scenario", 10: "Historical benchmark", custom: "Custom return" }, usd = (c) => {
    let d = Math.round(Math.abs(c) / 100);
    return `${c < 0 && d ? "\u2212" : ""}$${d.toLocaleString("en-US")}`;
  }, exact = (c) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, span = (a, b) => usd(a) === usd(b) ? usd(a) : `${usd(Math.min(a, b))} to ${usd(Math.max(a, b))}`, whole = (raw, lo, hi, what) => {
    let s = raw.trim();
    if (!s) return { state: "empty" };
    let n = /^(\d{1,3}(,\d{3})+|\d{1,6})$/.test(s) ? Number(s.replace(/,/g, "")) : NaN;
    return n >= lo && n <= hi ? { state: "ok", value: n } : { state: "bad", error: `Use a whole number of ${what}, from ${lo} to ${hi.toLocaleString("en-US")}.` };
  }, percent = (raw, lo, hi, eg) => {
    let s = raw.trim().replace(/\s*%$/, "").replace(/^[−–]/, "-");
    if (!raw.trim()) return { state: "empty" };
    let n = /^-?(\d{1,3}(\.\d{0,3})?|\.\d{1,3})$/.test(s) ? Number(s) : NaN;
    return n >= lo && n <= hi ? { state: "ok", value: Math.round(n * 1e3) / 1e5 } : { state: "bad", error: `Type a percentage like ${eg}, from ${lo < 0 ? `\u2212${-lo}` : lo} to ${hi}.` };
  }, WORD = { trade: "What your old car is worth", payoff: "What you still owe on it", start: "Your starting cash", budget: "Your monthly car budget", price: "the price", fees: "taxes and fees", down: "the down payment", low: "the low resale value", high: "the high resale value", insurance: "insurance", fuel: "fuel or charging", upkeep: "upkeep and repairs", registration: "registration renewals", signing: "the amount due at signing", payment: "the monthly payment", turnin: "the turn-in fee", bprice: "the price to buy it", bfees: "taxes and fees to buy it", bupkeep: "upkeep after you buy it", rate: "the interest rate", term: "the length", miles: "the miles allowed", permile: "the extra-mile charge", rollrate: "the yearly rate on the old debt" }, MUST = /* @__PURE__ */ new Set(["price", "down", "low", "high", "rate", "term", "signing", "payment", "miles", "bprice", "rollrate", "permile"]), say = (k, key) => `${NAME[k]}: ${WORD[key]}`;
  function evaluate(f) {
    let { v, r } = f, kinds = KINDS.filter((k) => f.on[k]), errors = {}, bad = [], missing = [], skipped = [], out = { state: "blank", errors, hidden: [], kinds, months: 0, cards: [], verdict: "", oldNote: "", month: null, day: null, whole: null, skipped, inv: null, raw: { low: {}, high: {}, inv: {} } }, get = (id, p, what, need2) => (p.state === "bad" && (errors[id] = p.error, bad.push({ field: id, text: `${what}: ${p.error}` })), p.state === "empty" && need2 && missing.push({ field: id, text: need2 }), p.state === "ok" ? p.value : null), flag = (field2, text) => {
      errors[field2] = text, bad.push({ field: field2, text });
    }, months = get("months", whole(v.months, 12, 180, "months"), "Months to compare", "Add how many months to compare. 72 is six years.") ?? 0, miles2 = get("miles", whole(v.miles, 0, 1e5, "miles"), "Miles a year", "Add the miles you drive in a year.") ?? 0, old = r.old === "yes", tradeValue = old ? get("trade", parseMoney(v.trade), WORD.trade, "Add what your old car is worth.") ?? 0 : 0, payoff = old ? get("payoff", parseMoney(v.payoff), WORD.payoff, "Add what you still owe on your old car. If nothing, type 0.") ?? 0 : 0, roll = old && payoff > tradeValue && r.roll === "loan", shared = { months, milesPerYear: miles2, tradeValue, payoff, roll }, field = (k, key) => {
      let id = `${k}-${key}`, raw = v[id] ?? "", p = key === "rate" || key === "rollrate" ? percent(raw, 0, 40, "6.5") : key === "term" ? whole(raw, k === "lease" ? 12 : 6, k === "lease" ? 60 : 120, "months") : key === "miles" ? whole(raw, 0, 1e5, "miles") : key === "permile" ? percentCents(raw) : parseMoney(raw), x = get(id, p, say(k, key), MUST.has(key) ? `Add ${say(k, key)}.${["down", "rate", "rollrate", "low", "signing", "permile"].includes(key) ? " If there\u2019s none, type 0." : ""}` : null);
      return p.state === "empty" && !MUST.has(key) && skipped.push(say(k, key)), x ?? 0;
    }, running = (k) => ({ insurance: field(k, "insurance"), energy: field(k, "fuel"), upkeep: field(k, "upkeep"), registration: field(k, "registration") }), make = {};
    for (let k of kinds)
      if (k !== "lease") {
        let price = field(k, "price"), fees = field(k, "fees"), loan = r[`${k}pay`] === "loan", down = loan ? field(k, "down") : 0, rate2 = loan ? field(k, "rate") : 0, term = loan ? field(k, "term") : 0, low2 = field(k, "low"), high2 = field(k, "high"), run2 = running(k);
        v[`${k}-price`].trim() && !errors[`${k}-price`] && price === 0 && flag(`${k}-price`, "Type a price above $0."), low2 > high2 && v[`${k}-high`].trim() && !errors[`${k}-low`] && flag(`${k}-high`, "The high resale value should be at least the low one."), make[k] = (hi) => buy(shared, { kind: "buy", price, fees, down, loan: loan ? { rate: rate2, months: term } : null, resale: hi ? high2 : low2, running: run2 });
      } else {
        let signing = field(k, "signing"), payment = field(k, "payment"), term = field(k, "term"), own = r.then === "own", allowed = field(k, "miles"), permile = field(k, "permile"), turnin = own ? 0 : field(k, "turnin"), run2 = running(k), rollRate = roll ? field(k, "rollrate") : void 0, b = own ? { price: field(k, "bprice"), fees: field(k, "bfees"), low: field(k, "low"), high: field(k, "high"), upkeep: field(k, "bupkeep") } : null;
        if (b && b.low > b.high && v["lease-high"].trim() && !errors["lease-low"] && flag("lease-high", "The high resale value should be at least the low one."), r.first === "in" && payment > signing && v["lease-signing"].trim() && !errors["lease-signing"] && flag("lease-signing", "This is less than one monthly payment. If the first payment isn\u2019t in it, choose \u201CNo, it\u2019s extra\u201D below."), months && term && !errors.months && !errors["lease-term"] && (own ? months < term : months % term !== 0)) {
          let a = Math.floor(months / term) * term, fits = [a, a + term].filter((m) => m >= 12 && m <= 180);
          flag("months", own ? `The lease lasts ${term} months, so compare at least ${term} months.` : `A ${term}-month lease would still be running at month ${months}, and ending one early can cost thousands. Compare ${fits.join(" or ")} months instead.`);
        }
        make[k] = (hi) => lease(shared, { kind: "lease", signing, firstIn: r.first === "in", payment, term, dispositionFee: turnin, milesAllowed: allowed, perExtraMile: permile, then: own ? "buyout" : "again", buyout: b ? { price: b.price, fees: b.fees, resale: hi ? b.high : b.low, running: { ...run2, upkeep: b.upkeep } } : void 0, rollRate, running: run2 });
      }
    let start = get("start", parseMoney(v.start), WORD.start, null), budget = get("budget", parseMoney(v.budget), WORD.budget, null), custom = r.rate === "custom" ? get("custom", percent(v.custom, -50, 20, "6"), "Custom return", null) : null, invBad = bad.filter((b) => ["start", "budget", "custom"].includes(b.field)), mainBad = bad.filter((b) => !invBad.includes(b));
    if (!FIELDS.some((k) => v[k].trim())) return out;
    if (kinds.length < 2)
      return out.state = "missing", out.hidden = [{ field: `on-${KINDS.find((k) => !f.on[k])}`, text: "Choose at least two options to compare." }], out;
    if (mainBad.length || missing.length)
      return out.state = mainBad.length ? "invalid" : "missing", out.hidden = mainBad.length ? mainBad : missing, out;
    for (let k of kinds) for (let hi of [!1, !0]) {
      let x = make[k](hi);
      if (!x.ok) {
        let at = x.why === "down-too-big" && r[`${k}pay`] === "loan" ? `${k}-down` : x.why === "down-too-big" ? `${k}-price` : "months";
        return flag(at, x.why === "down-too-big" ? "The cash down, plus what your old car adds, is more than the car costs." : "These months don\u2019t fit that lease."), out.state = "invalid", out.hidden = [{ field: at, text: `${NAME[k]}: ${errors[at]}` }], out;
      }
      out.raw[hi ? "high" : "low"][k] = x;
    }
    out.state = "ready", out.months = months;
    let { low, high } = out.raw, L = kinds.map((k) => low[k]), H = kinds.map((k) => high[k]), heads = kinds.map((k) => NAME[k]), some = (g) => L.some((x) => g(x) !== 0), row = (label2, g, more = {}) => ({ label: label2, cells: L.map(g), ...more });
    out.cards = kinds.map((k) => {
      let a = low[k], b = high[k], buyIt = k !== "lease";
      return { title: NAME[k], big: span(a.net, b.net), each: `That averages ${span(a.perMonth, b.perMonth)} a month${miles2 ? `, or ${cents(b.perMile, a.perMile)} a mile` : ""}.`, pays: buyIt && !a.payment ? "No loan." : `${buyIt ? "Loan" : "Lease"} payment: ${exact(a.payment)} a month.`, gap: skipped.some((t) => t.startsWith(`${NAME[k]}:`)) ? "Some costs are missing." : "" };
    });
    let best = kinds.map((k, i) => ({ k, worst: L[i].net, rest: Math.min(...H.filter((_, j) => j !== i).map((x) => x.net)) })).find((x) => x.worst < x.rest);
    out.verdict = skipped.length ? "We can\u2019t compare which costs the least yet: some costs are missing. Fill them in, or type 0 if there are none." : best ? `On these numbers, ${NAME[best.k].toLowerCase()} costs the least with either resale value: at least ${usd(best.rest - best.worst)} less than the next one.` : "No single option is cheapest every time. The order depends on what the cars sell for.", out.day = { heads, rows: [
      row("Cash toward the car or lease", (x) => usd(x.day.cash), { hint: "The down payment or full price, or the amount due at signing." }),
      ...some((x) => x.day.oldDebtCash) ? [row("Cash to clear the old loan", (x) => usd(x.day.oldDebtCash))] : [],
      row("Total cash that day", (x) => usd(x.day.cash + x.day.oldDebtCash), { total: !0 }),
      row("First monthly payment", (x, i) => kinds[i] === "lease" ? `${exact(x.day.firstPayment)}, already counted above` : x.payment ? `${exact(x.payment)}, due a month later` : "None"),
      ...some((x) => x.day.tradeEquity + x.day.tradeBack) ? [row("Old car\u2019s value used (not cash)", (x) => usd(x.day.tradeEquity), { hint: "What it\u2019s worth minus what you owe on it." })] : [],
      ...some((x) => x.day.tradeBack) ? [row("Old car\u2019s value left over, yours to keep", (x) => usd(x.day.tradeBack))] : [],
      ...some((x) => x.day.oldDebtRolled) ? [row("Old debt added to the new loan or lease", (x) => usd(x.day.oldDebtRolled), { hint: "Not paid that day. You pay it later, with interest." })] : []
    ] }, out.month = { heads, rows: [row("Loan or lease payment", (x) => x.payment ? exact(x.payment) : "None", { hint: roll ? "Includes paying off the old car\u2019s debt." : void 0 }), row("Insurance, fuel and upkeep", (x) => exact(x.firstMonth - x.payment), { hint: "A year\u2019s cost, divided by 12." }), row("Estimated first month", (x) => exact(x.firstMonth), { total: !0, hint: "After day one. Registration renewals come later, once a year." })] }, out.whole = { heads, rows: [
      row("Everything you\u2019d pay", (x) => usd(x.paid), { hint: old && tradeValue > payoff ? "Includes the old car\u2019s value you put in." : void 0 }),
      ...some((x) => x.owed) ? [row("Plus the loan still owed at the end", (x) => usd(x.owed))] : [],
      ...some((x) => x.oldDebt) ? [row("Minus the old car\u2019s debt", (x) => usd(x.oldDebt), { hint: "You\u2019d owe it whichever you choose, so it isn\u2019t a cost of the next car." })] : [],
      row("Minus what the car\u2019s worth, low", (x) => usd(x.carValue)),
      row("Net cost if it sells low", (x) => usd(x.net), { total: !0 }),
      row("Minus what the car\u2019s worth, high", (_, i) => usd(H[i].carValue)),
      row("Net cost if it sells high", (_, i) => usd(H[i].net), { total: !0 }),
      row("Interest in those totals", (x) => usd(x.interest), { hint: kinds.includes("lease") ? "A lease\u2019s own finance charge is inside its payment, so it isn\u2019t shown here." : void 0 }),
      ...some((x) => x.extraMiles) ? [row("Extra miles charged", (x) => x.extraMiles ? x.extraMiles.toLocaleString("en-US") : "0")] : []
    ] }, out.oldNote = old ? payoff > tradeValue ? `Your old car is worth ${usd(tradeValue)} and you owe ${usd(payoff)}, so ${usd(payoff - tradeValue)} of its debt is left to pay. ${roll ? `You chose to add it to the new loan or lease, where it costs interest. An option paid in full clears it in cash.${kinds.includes("lease") ? " For the lease, this is an approximation: a leasing company may refuse it, or work it out differently. Your contract has the real terms." : ""}` : "You chose to pay it in cash on day one."} It\u2019s shown on its own line, not as a cost of the next car.` : `Your old car is worth ${usd(tradeValue)} and you owe ${usd(payoff)}, so it brings ${usd(tradeValue - payoff)}. That\u2019s your money, so it counts as paid, just like cash.` : "";
    let rate = r.rate === "custom" ? custom : Number(r.rate) / 100, need = invBad[0] ?? (start === null ? { field: "start", text: "Add the cash you\u2019d start with. It\u2019s the same for every option." } : budget === null ? { field: "budget", text: "Add what you could put toward a car and investing each month. It\u2019s the same for every option." } : rate === null ? { field: "custom", text: "Add your custom return." } : null), label = rate === null ? "" : `${(rate * 100).toFixed(r.rate === "10" ? 1 : 3).replace(r.rate === "10" ? /$^/ : /\.?0+$/, "").replace("-", "\u2212")}%`;
    if (out.inv = { need, table: null, shorts: [], rate: label, note: "" }, !need) {
      let use = r.resale === "high" ? H : L, plan = { start, budget, rate }, credit = Math.max(0, tradeValue - payoff), I = use.map((x) => invest(shared, x, plan));
      kinds.forEach((k, i) => {
        out.raw.inv[k] = I[i];
      });
      let line = (label2, g, more = {}) => ({ label: label2, cells: I.map((x, i) => usd(g(x, i))), ...more }), short = I.some((x) => x.short > 0);
      out.inv.table = { heads, rows: [line("Total vehicle expenses", (_, i) => use[i].paid), line("Left over to invest", (_, i) => plan.start + credit + plan.budget * months - use[i].paid, { hint: `Starting cash${credit ? ", your old car\u2019s value" : ""} and ${months} months of budget, minus those expenses.` }), line("Put into investments", (x) => x.put), ...I.some((x) => x.taken) ? [line("Taken back out for big months", (x) => x.taken, { hint: "When a month costs more than your budget, like a second lease signing." })] : [], ...short ? [line("Budget shortfall, not covered", (x) => x.short, { hint: "Money you\u2019d still have to find. We don\u2019t count it as invested." })] : [], line(rate < 0 ? "Hypothetical investment loss" : "Hypothetical investment gain", (x) => x.gain), line("Ending investment balance", (x) => x.end, { total: !0 }), line("Car value minus any loan still owed", (x) => x.equity), { label: "Balance and car value together", cells: I.map((x) => `${usd(x.combined)}${x.short ? `, but ${usd(x.short)} short` : ""}`), total: !0 }] }, out.inv.shorts = I.flatMap((x, i) => {
        if (!x.short) return [];
        let first = x.shorts[0], later = x.shorts.filter((s) => s.month > 0), n = budgetNeeded(shared, use[i], plan);
        return [`${heads[i]}: ${first.month === 0 ? `your starting money is ${usd(first.amount)} short on day one${later.length ? `, and your budget runs short in ${later.length} later ${later.length === 1 ? "month" : "months"}` : ""}` : `your budget and investments run short in ${later.length} ${later.length === 1 ? "month" : "months"}, starting in month ${first.month}`}. That\u2019s ${usd(x.short)} in all.${n !== null ? ` About ${usd(n)} a month would cover it.` : ""}`];
      }), out.inv.note = (skipped.length ? "Some costs are missing, so these totals may look better than they really are. " : "") + (short ? "An option with a shortfall isn\u2019t a fair match for the others until the missing money is found." : "Every option starts with the same cash and uses the same monthly budget.");
    }
    return out;
  }
  var percentCents = (raw) => {
    let s = raw.trim().replace(/\s*¢$/, "");
    if (!s) return { state: "empty" };
    let n = /^(\d{1,3}(\.\d{1,2})?|\.\d{1,2})$/.test(s) ? Number(s) : NaN;
    return n <= 200 ? { state: "ok", value: n } : { state: "bad", error: "Type cents a mile, like 25, up to 200." };
  }, cents = (a, b) => {
    let f = (x) => `${Math.round(x)}\xA2`;
    return f(a) === f(b) ? f(a) : `${f(a)} to ${f(b)}`;
  }, fill = (x = {}) => Object.fromEntries(FIELDS.map((k) => [k, x[k] ?? ""])), R = (x = {}) => ({ old: "no", roll: "cash", newpay: "loan", usedpay: "loan", first: "in", then: "again", rate: "7", resale: "low", ...x }), BLANK2 = { on: { new: !0, used: !0, lease: !0 }, v: fill(), r: R() }, EXAMPLE2 = { on: { new: !0, used: !0, lease: !0 }, r: R(), v: fill({ months: "72", miles: "12,000", start: "10,000", budget: "1,250", "new-price": "40,000", "new-fees": "3,000", "new-down": "5,000", "new-rate": "6.5", "new-term": "60", "new-low": "14,000", "new-high": "18,000", "new-insurance": "2,100", "new-fuel": "2,100", "new-upkeep": "1,400", "new-registration": "200", "used-price": "26,000", "used-fees": "2,000", "used-down": "5,000", "used-rate": "11", "used-term": "60", "used-low": "9,000", "used-high": "13,000", "used-insurance": "1,900", "used-fuel": "2,100", "used-upkeep": "2,000", "used-registration": "200", "lease-signing": "3,550", "lease-payment": "550", "lease-term": "36", "lease-turnin": "400", "lease-miles": "12,000", "lease-permile": "25", "lease-insurance": "2,100", "lease-fuel": "2,100", "lease-upkeep": "900", "lease-registration": "200" }) }, sameForm = (a, b) => [a, b].map((f) => JSON.stringify([KINDS.map((k) => f.on[k]), FIELDS.map((k) => f.v[k]), Object.keys(RADIOS).map((k) => f.r[k])])).every((x, _, all) => x === all[0]);

  // src/carcosts/app.ts
  var $2 = (id) => {
    let e = document.getElementById(id);
    if (!e) throw new Error(`missing #${id}`);
    return e;
  }, input = (id) => $2(id), setText = (n, t) => {
    n.textContent !== t && (n.textContent = t);
  };
  function el(tag, attrs = {}, ...kids) {
    let n = document.createElement(tag);
    for (let [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n.append(...kids), n;
  }
  document.querySelectorAll("[data-f]").forEach((d) => {
    let { f: id, l, o, h, s = "$" } = d.dataset, owner = d.closest("[data-kind]")?.dataset.kind, box = el("input", { id, inputmode: id === "custom" ? "text" : "decimal", autocomplete: "off", "aria-describedby": `${id}-err${h ? ` ${id}-hint` : ""}` }), mark = el("span", { "aria-hidden": "true" }, s);
    d.append(el("label", { for: id }, ...owner ? [el("span", { class: "visually-hidden" }, `${NAME[owner]}: `)] : [], l, ...o ? [" ", el("small", {}, o)] : []), el("div", { class: `money${s === "$" ? "" : " after"}` }, ...s === "$" ? [mark, box] : [box, mark]), el("p", { class: "err", id: `${id}-err`, hidden: "" }), ...h ? [el("p", { class: "note", id: `${id}-hint` }, h)] : []);
  });
  var radio = (name) => document.querySelector(`input[name=${name}]:checked`).value, read = () => ({ on: Object.fromEntries(KINDS.map((k) => [k, input(`on-${k}`).checked])), v: Object.fromEntries(FIELDS.map((k) => [k, input(k).value])), r: Object.fromEntries(Object.keys(RADIOS).map((k) => [k, radio(k)])) }), swap = (holder, sig, make) => {
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...make()));
  }, table = (t, caption) => el("table", { class: "ranked" }, el("caption", { class: "visually-hidden" }, caption), el("thead", {}, el("tr", {}, el("td", {}), ...t.heads.map((h) => el("th", { scope: "col" }, h)))), el("tbody", {}, ...t.rows.map((r) => el("tr", r.total ? { class: "sum" } : {}, el("th", { scope: "row" }, r.label, ...r.hint ? [el("small", {}, r.hint)] : []), ...r.cells.map((c, i) => el("td", { "data-who": t.heads[i] }, c)))))), open = (n) => {
    let d = n.closest("details");
    d && (d.open = !0), n.focus(), n.scrollIntoView({ block: "center" });
  }, notice = (text, field, alert = !1) => {
    let inner = el("div", {}, el("p", {}, text));
    if (field) {
      let go = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${text}` }, "Go to it");
      go.addEventListener("click", () => open(input(field))), inner.append(go);
    }
    return el("div", { class: `notice${alert ? " alert" : ""}` }, inner);
  }, said = "", timer = 0;
  function announce(e) {
    let m = e.state === "blank" ? "" : e.state !== "ready" ? `Results hidden. ${e.hidden[0]?.text ?? ""}` : `${e.cards.map((c) => `${c.title}: ${c.big}.`).join(" ")} ${e.verdict}`;
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      m !== said && (said = m, $2("status").textContent = m);
    }, 900);
  }
  function render() {
    let raw = read(), e = evaluate(raw), ready = e.state === "ready", active = document.activeElement, r = raw.r, n = (id) => Number(raw.v[id].replace(/[$,\s]/g, "")) || 0, on = { old: r.old === "yes", short: r.old === "yes" && n("payoff") > n("trade"), roll: r.old === "yes" && n("payoff") > n("trade") && r.roll === "loan", newloan: r.newpay === "loan", usedloan: r.usedpay === "loan", again: r.then === "again", own: r.then === "own", custom: r.rate === "custom" };
    document.querySelectorAll("[data-only]").forEach((d) => {
      d.hidden = !on[d.dataset.only];
    }), KINDS.forEach((k) => {
      $2(`card-${k}`).hidden = !raw.on[k];
    });
    for (let id of FIELDS) {
      let f = input(id), msg = e.errors[id], show = !!msg && (active !== f || f.dataset.shown === "1");
      show ? f.dataset.shown = "1" : msg || delete f.dataset.shown, f.closest(".money").classList.toggle("bad", show), show ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid");
      let err = $2(`${id}-err`);
      err.hidden = !show, setText(err, show ? msg : "");
    }
    let untouched = sameForm(raw, EXAMPLE2);
    setText($2("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($2("example-clear"), untouched ? "Clear them" : "Clear everything"), showExampleTag(!$2("example-note").hidden, untouched), $2("empty").hidden = e.state !== "blank", $2("shown").hidden = !ready, $2("go").hidden = !ready;
    let typing = e.state === "missing" && !!active?.closest(".inputs") && active.matches("input[inputmode]"), notes = ready ? [] : typing ? [["Your results appear when the boxes without \u201Coptional\u201D are filled in. Want to compare only two? Untick one in step 2.", !1]] : e.hidden.map((h) => [h.text, e.state === "invalid", h.field]);
    if (swap($2("notices"), JSON.stringify(notes), () => notes.slice(0, 4).map(([t, alert, field]) => notice(t, field, alert)).concat(notes.length > 4 ? [el("p", { class: "note" }, `And ${notes.length - 4} more.`)] : [])), ready) {
      setText($2("over"), `Net cost over ${e.months} months`);
      let left = e.skipped.length ? `Not counted yet: ${e.skipped.join("; ")}. The real cost may be higher. None? Type 0.` : "";
      $2("skipped").hidden = !left, setText($2("skipped"), left), swap($2("cards"), JSON.stringify(e.cards), () => e.cards.map((c) => el("section", { class: "way2" }, el("h4", {}, c.title), el("p", { class: "big" }, c.big), el("p", {}, c.each), el("p", {}, c.pays), ...c.gap ? [el("p", { class: "gap" }, c.gap)] : []))), setText($2("verdict"), e.verdict), $2("old-note").hidden = !e.oldNote, setText($2("old-note"), e.oldNote), swap($2("month"), JSON.stringify(e.month), () => [table(e.month, "The first month")]), swap($2("day"), JSON.stringify(e.day), () => [table(e.day, "Money on day one")]), swap($2("whole"), JSON.stringify(e.whole), () => [table(e.whole, `Costs over ${e.months} months`)]);
      let v = e.inv;
      $2("inv-out").hidden = !v.table, $2("inv-need").hidden = !v.need, swap($2("inv-need"), JSON.stringify(v.need), () => v.need ? [notice(v.need.text, v.need.field)] : []), v.table && (setText($2("inv-title"), `If investments returned ${v.rate} a year`), setText($2("inv-kind"), `${RATES[r.rate]}. Hypothetical, not a forecast.`), swap($2("inv-shorts"), JSON.stringify(v.shorts), () => v.shorts.map((t) => notice(t, void 0, !0))), swap($2("inv-table"), JSON.stringify(v.table), () => [table(v.table, `Investing what\u2019s left, at ${v.rate} a year`)]), setText($2("inv-note"), v.note));
    }
    announce(e);
  }
  var pick = (name, v) => {
    document.querySelector(`input[name=${name}][value="${v}"]`).checked = !0;
  };
  function fill2(f) {
    KINDS.forEach((k) => {
      input(`on-${k}`).checked = f.on[k];
    }), Object.entries(f.r).forEach(([k, v]) => pick(k, v)), FIELDS.forEach((k) => {
      input(k).value = f.v[k];
    }), setText($2("said-clear"), ""), render();
  }
  var example = (on) => {
    $2("example-note").hidden = !on, $2("example").hidden = on, $2("example-ask").hidden = !0, render();
  }, useExample = () => {
    fill2(EXAMPLE2), example(!0), $2("example-clear").focus();
  };
  $2("example").addEventListener("click", () => {
    evaluate(read()).state === "blank" ? useExample() : ($2("example").hidden = !0, $2("example-ask").hidden = !1, $2("example-no").focus());
  });
  $2("example-yes").addEventListener("click", useExample);
  $2("example-no").addEventListener("click", () => {
    example(!1), $2("example").focus();
  });
  $2("example-clear").addEventListener("click", () => {
    fill2(BLANK2), example(!1), input("months").focus();
  });
  $2("clear").addEventListener("click", () => {
    fill2(BLANK2), example(!1), setText($2("said-clear"), "Cleared.");
  });
  $2("go").addEventListener("click", () => {
    $2("results").scrollIntoView({ block: "start" }), $2("h-res").focus({ preventScroll: !0 });
  });
  $2("print").addEventListener("click", () => window.print());
  $2("form").addEventListener("submit", (ev) => ev.preventDefault());
  var main = $2("cars"), changed = () => {
    setText($2("said-clear"), ""), render();
  };
  main.addEventListener("input", changed);
  main.addEventListener("change", changed);
  main.addEventListener("focusout", (ev) => {
    ev.target.matches("input") && window.setTimeout(render, 0);
  });
  render();
  window.addEventListener("load", render);
  window.addEventListener("pageshow", () => {
    window.setTimeout(render, 0), $2("example-note").hidden && sameForm(read(), EXAMPLE2) && example(!0);
  });
})();
