"use strict";
(() => {
  // src/finance/planner.ts
  var PER_YEAR = { weekly: 52, biweekly: 26, monthly: 12 }, DAY = 864e5, parse = (iso2) => {
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso2);
    if (!m) throw new Error(`bad date ${iso2}`);
    let t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new Error(`bad date ${iso2}`);
    return d;
  }, iso = (d) => d.toISOString().slice(0, 10);
  var addDays = (s, n) => iso(new Date(parse(s).getTime() + n * DAY)), addMonths = (s, n) => {
    let d = parse(s), y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate(), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return iso(new Date(Date.UTC(y, m, Math.min(day, last))));
  };
  var depositCount = (rhythm, months) => {
    if (!Number.isInteger(months) || months < 1 || months > 60) throw new Error(`months ${months} outside 1\u201360`);
    return rhythm === "monthly" ? months : Math.floor(PER_YEAR[rhythm] * months / 12);
  }, depositDate = (start, rhythm, k) => rhythm === "weekly" ? addDays(start, 7 * k) : rhythm === "biweekly" ? addDays(start, 14 * k) : addMonths(start, k), schedule = (start, rhythm, count, perCents, gapCents, balanceCents) => {
    let rows = [], cum = 0;
    for (let k = 0; k < count && cum < gapCents; k++) {
      let deposit = k === count - 1 ? gapCents - cum : Math.min(perCents, gapCents - cum);
      cum += deposit, rows.push({ k, date: depositDate(start, rhythm, k), depositCents: deposit, cumulativeCents: cum, balanceCents: balanceCents + cum });
    }
    return rows;
  }, planFor = ({ start, months, rhythm, balanceCents, targetCents }) => {
    let gapCents = Math.max(0, targetCents - balanceCents), count = depositCount(rhythm, months);
    if (gapCents === 0) return { gapCents, count, perCents: 0, rows: [], endDate: start, alreadyThere: !0 };
    let perCents = Math.ceil(gapCents / count - 1e-9), rows = schedule(start, rhythm, count, perCents, gapCents, balanceCents);
    return { gapCents, count, perCents, rows, endDate: rows[rows.length - 1].date, alreadyThere: !1 };
  }, MAX_REVERSE_YEARS = 10, reverseFor = ({ start, rhythm, amountCents, balanceCents, targetCents }) => {
    let gapCents = Math.max(0, targetCents - balanceCents);
    if (gapCents === 0) return { gapCents, count: 0, endDate: start, rows: [], tooLong: !1, alreadyThere: !0, months: 0 };
    if (!(amountCents > 0)) return null;
    let count = Math.ceil(gapCents / amountCents - 1e-9), tooLong = count > PER_YEAR[rhythm] * MAX_REVERSE_YEARS;
    if (tooLong) return { gapCents, count, endDate: null, rows: [], tooLong, alreadyThere: !1, months: null };
    let rows = schedule(start, rhythm, count, amountCents, gapCents, balanceCents), endDate = rows[rows.length - 1].date;
    return { gapCents, count, endDate, rows, tooLong, alreadyThere: !1, months: monthsBetween(start, endDate) };
  }, monthsBetween = (a, b) => {
    let x = parse(a), y = parse(b), m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth());
    return y.getUTCDate() > x.getUTCDate() && (m += 1), Math.max(0, m);
  }, durationLabel = (months) => {
    let y = Math.floor(months / 12), m = months % 12, ys = y === 0 ? "" : y === 1 ? "1 year" : `${y} years`, ms = m === 0 ? "" : m === 1 ? "1 month" : `${m} months`;
    return [ys, ms].filter(Boolean).join(" ") || "0 months";
  }, MILESTONES = [0.25, 0.5, 0.75, 1], milestones = (rows, gapCents, shares = MILESTONES) => shares.map((share) => {
    let goal = Math.ceil(gapCents * share - 1e-9), hit = rows.find((r) => r.cumulativeCents >= goal) ?? null;
    return { share, amountCents: goal, date: hit?.date ?? null, k: hit?.k ?? null };
  });
  var byMonth = (rows) => {
    let out = [];
    for (let r of rows) {
      let ym = r.date.slice(0, 7);
      (!out.length || out[out.length - 1].ym !== ym) && out.push({ ym, deposits: [] }), out[out.length - 1].deposits.push(r);
    }
    return out;
  }, parseDollars = (s) => {
    let t = s.replace(/[$,\s]/g, "");
    if (t === "" || !/^\d*\.?\d{0,2}$/.test(t) || t === ".") return null;
    let v = Number(t);
    return !Number.isFinite(v) || v < 0 || v > 1e9 ? null : Math.round(v * 100);
  };

  // src/finance/savingsChallenge.ts
  var jan1 = (year) => Date.UTC(year, 0, 1), daysInYear = (year) => Math.round((jan1(year + 1) - jan1(year)) / 864e5);
  var monthOf = (day, year = 2027) => new Date(jan1(year) + day * 864e5).getUTCMonth(), isoDate = (day, year = 2027) => new Date(jan1(year) + day * 864e5).toISOString().slice(0, 10), DAYS_2027 = daysInYear(2027), WEEKS_2027 = Math.floor(DAYS_2027 / 7), SPARE_DAYS_2027 = DAYS_2027 - WEEKS_2027 * 7, toCents = (dollars) => Math.round(dollars * 100), weeklyLadder = ({ id, label, start = 1, step = 1, weeks = WEEKS_2027, order = "up" }) => {
    let amounts = Array.from({ length: weeks }, (_, w) => toCents(start) + w * toCents(step));
    return order === "down" && amounts.reverse(), { id, label, deposits: amounts.map((cents, w) => ({ day: w * 7, cents })) };
  }, flatWeekly = ({ id, label, amount, weeks = WEEKS_2027 }) => ({ id, label, deposits: Array.from({ length: weeks }, (_, w) => ({ day: w * 7, cents: toCents(amount) })) }), flatDaily = ({ id, label, amount, days: days2 = DAYS_2027 }) => ({ id, label, deposits: Array.from({ length: days2 }, (_, d) => ({ day: d, cents: toCents(amount) })) }), dailyLadder = ({ id, label, step = 0.01, days: days2 = DAYS_2027, order = "up" }) => {
    let amounts = Array.from({ length: days2 }, (_, d) => (d + 1) * toCents(step));
    return order === "down" && amounts.reverse(), { id, label, deposits: amounts.map((cents, d) => ({ day: d, cents })) };
  }, FIRST_PAYDAY_2027 = 7, PAYCHECKS_PER_YEAR = 26, paydays = (first = FIRST_PAYDAY_2027, count = PAYCHECKS_PER_YEAR) => Array.from({ length: count }, (_, k) => first + 14 * k), perPaycheck = ({ id, label, amount, first = FIRST_PAYDAY_2027, count = PAYCHECKS_PER_YEAR }) => ({ id, label, deposits: paydays(first, count).map((day) => ({ day, cents: toCents(amount) })) }), paycheckPairs52 = ({ id, label, first = FIRST_PAYDAY_2027, order = "up" }) => {
    let amounts = Array.from({ length: PAYCHECKS_PER_YEAR }, (_, k) => toCents(2 * k + 1) + toCents(2 * k + 2));
    return order === "down" && amounts.reverse(), { id, label, deposits: paydays(first).map((day, k) => ({ day, cents: amounts[k] })) };
  }, squares = ({ id, label, n, order = "up", days: days2 = DAYS_2027 }) => {
    let amounts = Array.from({ length: n }, (_, i) => toCents(i + 1));
    return order === "down" && amounts.reverse(), { id, label, deposits: amounts.map((cents, i) => ({ day: Math.floor(i * days2 / n), cents })) };
  }, envelopes100Days = ({ id, label, order = "up" }) => {
    let amounts = Array.from({ length: 100 }, (_, i) => toCents(i + 1));
    return order === "down" && amounts.reverse(), { id, label, deposits: amounts.map((cents, d) => ({ day: d, cents })) };
  };
  var summarize = (c, year = 2027) => {
    let days2 = daysInYear(year);
    for (let d of c.deposits) {
      if (!Number.isInteger(d.cents) || d.cents < 0) throw new Error(`${c.id}: bad deposit ${d.cents}`);
      if (d.day < 0 || d.day >= days2) throw new Error(`${c.id}: deposit day ${d.day} outside ${year}`);
    }
    let byDay = new Array(days2).fill(0);
    for (let d of c.deposits) byDay[d.day] += d.cents;
    let totalCents = byDay.reduce((a, b) => a + b, 0), peakDepositCents = -1, peakDepositDay = 0;
    for (let d of c.deposits) d.cents > peakDepositCents && (peakDepositCents = d.cents, peakDepositDay = d.day);
    let peakWeekCents = -1, peakWeekStartDay = 0;
    for (let s = 0; s + 7 <= days2; s++) {
      let w = 0;
      for (let k = s; k < s + 7; k++) w += byDay[k];
      w > peakWeekCents && (peakWeekCents = w, peakWeekStartDay = s);
    }
    let monthlyCents = new Array(12).fill(0);
    byDay.forEach((cents, day) => {
      monthlyCents[monthOf(day, year)] += cents;
    });
    let peakMonth = 0;
    return monthlyCents.forEach((m, i) => {
      m > monthlyCents[peakMonth] && (peakMonth = i);
    }), {
      id: c.id,
      label: c.label,
      count: c.deposits.length,
      totalCents,
      perDay: totalCents / 100 / days2,
      perWeek: totalCents / 100 / WEEKS_2027,
      perMonth: totalCents / 100 / 12,
      peakDepositCents,
      peakDepositDay,
      peakDepositDate: isoDate(peakDepositDay, year),
      peakWeekCents,
      peakWeekStartDay,
      monthlyCents,
      peakMonth,
      peakMonthCents: monthlyCents[peakMonth],
      lastDepositDay: Math.max(...c.deposits.map((d) => d.day))
    };
  };
  var usd = (cents, { whole = !1 } = {}) => {
    let c = Math.round(cents), s = (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `$${whole && c % 100 === 0 ? s.slice(0, -3) : s}`;
  };
  var CHALLENGES = {
    classic52: weeklyLadder({ id: "classic52", label: "52-week classic ($1 \u2192 $52)" }),
    reverse52: weeklyLadder({ id: "reverse52", label: "52-week reverse ($52 \u2192 $1)", order: "down" }),
    flat52: flatWeekly({ id: "flat52", label: "52-week flat ($26.50 every week)", amount: 26.5 }),
    half52: weeklyLadder({ id: "half52", label: "Half-size 52-week ($0.50 \u2192 $26)", start: 0.5, step: 0.5 }),
    pairs52: paycheckPairs52({ id: "pairs52", label: "26-paycheck 52-week ($3 \u2192 $103 a payday)" }),
    squares50: squares({ id: "squares50", label: "50-square chart ($1\u2013$50)", n: 50 }),
    squares100: squares({ id: "squares100", label: "100-square / 100-envelope chart ($1\u2013$100), spread over 2027", n: 100 }),
    envelopes100days: envelopes100Days({ id: "envelopes100days", label: "100 envelopes in 100 days (original pace)" }),
    squares200: squares({ id: "squares200", label: "200-square chart ($1\u2013$200)", n: 200 }),
    pennyDaily: dailyLadder({ id: "pennyDaily", label: "Penny-a-day ladder ($0.01 \u2192 $3.65)" }),
    dollarDaily: flatDaily({ id: "dollarDaily", label: "$1 a day", amount: 1 }),
    five_weekly: flatWeekly({ id: "five_weekly", label: "$5 a week (e.g. one $5 bill a week)", amount: 5 }),
    ten_weekly: flatWeekly({ id: "ten_weekly", label: "$10 a week", amount: 10 }),
    twenty_weekly: flatWeekly({ id: "twenty_weekly", label: "$20 a week", amount: 20 }),
    pay25: perPaycheck({ id: "pay25", label: "$25 every payday (26)", amount: 25 }),
    pay50: perPaycheck({ id: "pay50", label: "$50 every payday (26)", amount: 50 })
  }, FRONT_LOADED = {
    squares50: squares({ id: "squares50down", label: "50-square, largest first", n: 50, order: "down" }),
    squares100: squares({ id: "squares100down", label: "100-square, largest first", n: 100, order: "down" }),
    squares200: squares({ id: "squares200down", label: "200-square, largest first", n: 200, order: "down" }),
    pairs52: paycheckPairs52({ id: "pairs52down", label: "26-paycheck 52-week, largest first", order: "down" }),
    pennyDaily: dailyLadder({ id: "pennyDailyDown", label: "Penny-a-day ladder, reversed", order: "down" }),
    envelopes100days: envelopes100Days({ id: "envelopes100daysDown", label: "100 envelopes in 100 days, largest first", order: "down" })
  }, SUMMARIES = Object.fromEntries(Object.entries(CHALLENGES).map(([k, c]) => [k, summarize(c)])), FRONT_SUMMARIES = Object.fromEntries(Object.entries(FRONT_LOADED).map(([k, c]) => [k, summarize(c)]));
  var SCF_2025_TRANSACTION = {
    survey: "SCF 2025",
    table: "Table 3",
    dollars: 2025,
    unit: "family",
    measure: "transaction accounts",
    pctHolding: 98.7,
    medianHolders: 8200,
    meanHolders: 62900,
    /** The 2022 survey's conditional median, restated in 2025 dollars by the Fed (Table 3), and as published in 2022 dollars. */
    median2022In2025Dollars: 8800,
    median2022Nominal: 8e3,
    /** Not published as thresholds: computable only from the public microdata (`implicatePercentile`). */
    p75: null,
    p80: null,
    p90: null
  }, BENCHMARKS = [
    {
      id: "shed400",
      amount: 400,
      label: "The Fed's $400 surprise-expense test",
      definition: "SHED 2025 (adults, Oct 2025): 63% would cover a $400 emergency expense using cash or its equivalent; a behaviour, not a balance"
    },
    {
      id: "bankrate1000",
      amount: 1e3,
      label: "A $1,000 emergency",
      definition: "Bankrate/YouGov, Dec 2025 (adults): 47% could cover it from savings; survey self-report"
    },
    {
      id: "scfMedian",
      amount: SCF_2025_TRANSACTION.medianHolders,
      label: "The typical U.S. family's bank balance",
      definition: "SCF 2025, families with transaction accounts (98.7%): half had less than $8,200 (2025 dollars)"
    }
  ];

  // src/finance/scf2025.results.json
  var scf2025_results_default = {
    runId: 52153698032,
    sha256: "183d1ecb39c83bd3c5bd7d69ee28ae2f96a23c2d8311650126c3c3bdbc126fb8",
    bytes: 2148297,
    csv: "SCFP2025.csv",
    rows: 21800,
    cells: [
      {
        id: "all",
        label: "All families",
        n: 4360,
        nMax: 4360,
        pct: {
          "0.1": 204,
          "0.15": 500,
          "0.2": 940.4,
          "0.25": 1458,
          "0.3": 2050,
          "0.35": 3006,
          "0.4": 4170.2,
          "0.45": 5960,
          "0.5": 7948,
          "0.55": 10370,
          "0.6": 13340,
          "0.65": 17478,
          "0.7": 24422,
          "0.75": 34400,
          "0.8": 49698,
          "0.85": 72180,
          "0.9": 118700,
          "0.95": 248912,
          "0.99": 942682
        },
        tail: {
          "0.1": 397,
          "0.15": 608,
          "0.2": 804,
          "0.25": 979,
          "0.3": 1125,
          "0.35": 1296,
          "0.4": 1499,
          "0.45": 1683,
          "0.5": 1852,
          "0.55": 2324,
          "0.6": 2138,
          "0.65": 1970,
          "0.7": 1779,
          "0.75": 1579,
          "0.8": 1361,
          "0.85": 1151,
          "0.9": 909,
          "0.95": 624,
          "0.99": 264
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.012766263379914192,
        shareNoAccount: 0.012766263379914192,
        condMedian: 8226,
        condMean: 62802.38174361247,
        publish: "all"
      },
      {
        id: "one-person",
        label: "One-person units: FAMSTRUCT in {2, 3} (not married/LWP, no children)",
        n: 1143,
        nMax: 1143,
        pct: {
          "0.1": 92,
          "0.15": 196,
          "0.2": 378.4,
          "0.25": 656,
          "0.3": 974,
          "0.35": 1316,
          "0.4": 1756,
          "0.45": 2404.2,
          "0.5": 3404,
          "0.55": 4560,
          "0.6": 6844,
          "0.65": 9004,
          "0.7": 11550,
          "0.75": 16506,
          "0.8": 24312,
          "0.85": 36326,
          "0.9": 65256,
          "0.95": 150840,
          "0.99": 570502
        },
        tail: {
          "0.1": 127,
          "0.15": 178,
          "0.2": 245,
          "0.25": 306,
          "0.3": 352,
          "0.35": 412,
          "0.4": 457,
          "0.45": 512,
          "0.5": 559,
          "0.55": 520,
          "0.6": 464,
          "0.65": 416,
          "0.7": 375,
          "0.75": 324,
          "0.8": 269,
          "0.85": 217,
          "0.9": 158,
          "0.95": 95,
          "0.99": 35
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.021410480345840904,
        shareNoAccount: 0.021410480345840904,
        condMedian: 3640,
        condMean: 35332.65286504764,
        publish: "all"
      },
      {
        id: "one-person-under35",
        label: "One-person units, Under 35",
        n: 235,
        nMax: 235,
        pct: {
          "0.1": 124,
          "0.15": 320,
          "0.2": 634,
          "0.25": 750.2,
          "0.3": 1020.2,
          "0.35": 1370,
          "0.4": 1872,
          "0.45": 2450,
          "0.5": 3452,
          "0.55": 4636,
          "0.6": 6814,
          "0.65": 8282,
          "0.7": 10076,
          "0.75": 11642,
          "0.8": 14800,
          "0.85": 19780,
          "0.9": 30778,
          "0.95": 51680.2,
          "0.99": 103034
        },
        tail: {
          "0.1": 22,
          "0.15": 36,
          "0.2": 53,
          "0.25": 60,
          "0.3": 68,
          "0.35": 82,
          "0.4": 92,
          "0.45": 105,
          "0.5": 113,
          "0.55": 99,
          "0.6": 89,
          "0.65": 79,
          "0.7": 70,
          "0.75": 60,
          "0.8": 46,
          "0.85": 37,
          "0.9": 21,
          "0.95": 11,
          "0.99": 3
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !1,
          "0.99": !1
        },
        shareZero: 0.028016203690254725,
        shareNoAccount: 0.028016203690254725,
        condMedian: 3746,
        condMean: 11524.576482006747,
        publish: "all"
      },
      {
        id: "one-person-35to44",
        label: "One-person units, 35\u201344",
        n: 142,
        nMax: 142,
        pct: {
          "0.1": 80,
          "0.15": 202.4,
          "0.2": 301,
          "0.25": 538,
          "0.3": 900,
          "0.35": 1e3,
          "0.4": 1416,
          "0.45": 1640,
          "0.5": 2100,
          "0.55": 3180,
          "0.6": 3924,
          "0.65": 5e3,
          "0.7": 7170,
          "0.75": 9840,
          "0.8": 15298,
          "0.85": 19350.6,
          "0.9": 31280,
          "0.95": 85060,
          "0.99": 299567
        },
        tail: {
          "0.1": 16,
          "0.15": 21,
          "0.2": 28,
          "0.25": 35,
          "0.3": 46,
          "0.35": 49,
          "0.4": 58,
          "0.45": 61,
          "0.5": 66,
          "0.55": 66,
          "0.6": 60,
          "0.65": 49,
          "0.7": 43,
          "0.75": 36,
          "0.8": 28,
          "0.85": 22,
          "0.9": 13,
          "0.95": 8,
          "0.99": 1
        },
        pub: {
          "0.1": !1,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !1,
          "0.95": !1,
          "0.99": !1
        },
        shareZero: 0.029336270873013333,
        shareNoAccount: 0.029336270873013333,
        condMedian: 2266,
        condMean: 18506.97768107081,
        publish: "P50-P80 only"
      },
      {
        id: "one-person-45to54",
        label: "One-person units, 45\u201354",
        n: 152,
        nMax: 152,
        pct: {
          "0.1": 34.2,
          "0.15": 96,
          "0.2": 168,
          "0.25": 215,
          "0.3": 287,
          "0.35": 550,
          "0.4": 836,
          "0.45": 1420,
          "0.5": 2178,
          "0.55": 3310.2,
          "0.6": 4344,
          "0.65": 6080,
          "0.7": 8220,
          "0.75": 10260,
          "0.8": 13520,
          "0.85": 17766,
          "0.9": 35710,
          "0.95": 63500,
          "0.99": 181100
        },
        tail: {
          "0.1": 18,
          "0.15": 26,
          "0.2": 34,
          "0.25": 41,
          "0.3": 46,
          "0.35": 53,
          "0.4": 63,
          "0.45": 72,
          "0.5": 69,
          "0.55": 61,
          "0.6": 54,
          "0.65": 44,
          "0.7": 40,
          "0.75": 35,
          "0.8": 29,
          "0.85": 26,
          "0.9": 19,
          "0.95": 11,
          "0.99": 4
        },
        pub: {
          "0.1": !1,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !1,
          "0.95": !1,
          "0.99": !1
        },
        shareZero: 0.03160729528531132,
        shareNoAccount: 0.03160729528531132,
        condMedian: 2596,
        condMean: 20523.16733294964,
        publish: "P50-P80 only"
      },
      {
        id: "one-person-55to64",
        label: "One-person units, 55\u201364",
        n: 189,
        nMax: 189,
        pct: {
          "0.1": 38,
          "0.15": 128.2,
          "0.2": 296,
          "0.25": 444,
          "0.3": 670,
          "0.35": 990,
          "0.4": 1242,
          "0.45": 1490,
          "0.5": 1862,
          "0.55": 2370,
          "0.6": 3060,
          "0.65": 4432,
          "0.7": 8440,
          "0.75": 11812,
          "0.8": 17458,
          "0.85": 29012,
          "0.9": 45200,
          "0.95": 123400,
          "0.99": 566446
        },
        tail: {
          "0.1": 15,
          "0.15": 25,
          "0.2": 35,
          "0.25": 45,
          "0.3": 52,
          "0.35": 61,
          "0.4": 71,
          "0.45": 79,
          "0.5": 86,
          "0.55": 89,
          "0.6": 83,
          "0.65": 75,
          "0.7": 65,
          "0.75": 55,
          "0.8": 49,
          "0.85": 40,
          "0.9": 30,
          "0.95": 20,
          "0.99": 5
        },
        pub: {
          "0.1": !1,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !1
        },
        shareZero: 0.03284145947438936,
        shareNoAccount: 0.03284145947438936,
        condMedian: 2005,
        condMean: 30820.85521952737,
        publish: "P50-P80 only"
      },
      {
        id: "one-person-65plus",
        label: "One-person units, 65+",
        n: 425,
        nMax: 425,
        pct: {
          "0.1": 100,
          "0.15": 258,
          "0.2": 526,
          "0.25": 994,
          "0.3": 1456,
          "0.35": 1990,
          "0.4": 3004,
          "0.45": 4070,
          "0.5": 5440,
          "0.55": 8e3,
          "0.6": 10530,
          "0.65": 16760,
          "0.7": 23900,
          "0.75": 31e3,
          "0.8": 48400,
          "0.85": 77780,
          "0.9": 149200,
          "0.95": 222680,
          "0.99": 786800
        },
        tail: {
          "0.1": 40,
          "0.15": 63,
          "0.2": 90,
          "0.25": 109,
          "0.3": 129,
          "0.35": 143,
          "0.4": 159,
          "0.45": 179,
          "0.5": 197,
          "0.55": 202,
          "0.6": 188,
          "0.65": 173,
          "0.7": 152,
          "0.75": 133,
          "0.8": 113,
          "0.85": 92,
          "0.9": 67,
          "0.95": 47,
          "0.99": 19
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !1
        },
        shareZero: 0.008172702010326825,
        shareNoAccount: 0.008172702010326825,
        condMedian: 5568,
        condMean: 58532.953378794286,
        publish: "all"
      },
      {
        id: "unpartnered",
        label: "Unpartnered adults (MARRIED = 2: families headed by one adult, no spouse or partner)",
        n: 1647,
        nMax: 1647,
        pct: {
          "0.1": 70,
          "0.15": 182.2,
          "0.2": 302,
          "0.25": 514,
          "0.3": 808,
          "0.35": 1100,
          "0.4": 1500,
          "0.45": 2000.2,
          "0.5": 2920,
          "0.55": 3908,
          "0.6": 5098,
          "0.65": 7696,
          "0.7": 10062,
          "0.75": 13504,
          "0.8": 20000.2,
          "0.85": 31210,
          "0.9": 53758,
          "0.95": 108280,
          "0.99": 433820
        },
        tail: {
          "0.1": 180,
          "0.15": 269,
          "0.2": 346,
          "0.25": 441,
          "0.3": 528,
          "0.35": 611,
          "0.4": 677,
          "0.45": 745,
          "0.5": 794,
          "0.55": 731,
          "0.6": 654,
          "0.65": 567,
          "0.7": 502,
          "0.75": 431,
          "0.8": 361,
          "0.85": 285,
          "0.9": 208,
          "0.95": 135,
          "0.99": 46
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.022961769427568772,
        shareNoAccount: 0.022961769427568772,
        condMedian: 3002,
        condMean: 29604.22934771362,
        publish: "all"
      },
      {
        id: "partnered",
        label: "Couples (MARRIED = 1), context only",
        n: 2713,
        nMax: 2713,
        pct: {
          "0.1": 860,
          "0.15": 1692.4,
          "0.2": 2642.2,
          "0.25": 3792,
          "0.3": 5344,
          "0.35": 6960,
          "0.4": 9152,
          "0.45": 11528,
          "0.5": 14588,
          "0.55": 18524,
          "0.6": 24444,
          "0.65": 32024,
          "0.7": 43164,
          "0.75": 55340,
          "0.8": 77490,
          "0.85": 112842,
          "0.9": 172442,
          "0.95": 349691,
          "0.99": 1238660
        },
        tail: {
          "0.1": 235,
          "0.15": 340,
          "0.2": 437,
          "0.25": 529,
          "0.3": 634,
          "0.35": 727,
          "0.4": 811,
          "0.45": 920,
          "0.5": 1022,
          "0.55": 1564,
          "0.6": 1452,
          "0.65": 1337,
          "0.7": 1205,
          "0.75": 1082,
          "0.8": 954,
          "0.85": 805,
          "0.9": 653,
          "0.95": 438,
          "0.99": 184
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.004565150885885728,
        shareNoAccount: 0.004565150885885728,
        condMedian: 14738,
        condMean: 89004.62406181838,
        publish: "all"
      },
      {
        id: "all-under35",
        label: "All families, head Under 35",
        n: 628,
        nMax: 628,
        pct: {
          "0.1": 194,
          "0.15": 348,
          "0.2": 594,
          "0.25": 804,
          "0.3": 1229,
          "0.35": 1926,
          "0.4": 2467,
          "0.45": 3342.2,
          "0.5": 4686,
          "0.55": 5956,
          "0.6": 7486,
          "0.65": 10126,
          "0.7": 12134,
          "0.75": 16232,
          "0.8": 19780,
          "0.85": 28372,
          "0.9": 45118,
          "0.95": 81904,
          "0.99": 286184
        },
        tail: {
          "0.1": 66,
          "0.15": 98,
          "0.2": 130,
          "0.25": 159,
          "0.3": 196,
          "0.35": 235,
          "0.4": 262,
          "0.45": 296,
          "0.5": 293,
          "0.55": 261,
          "0.6": 238,
          "0.65": 209,
          "0.7": 183,
          "0.75": 149,
          "0.8": 121,
          "0.85": 92,
          "0.9": 63,
          "0.95": 31,
          "0.99": 7
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !1
        },
        shareZero: 0.019062517488485073,
        shareNoAccount: 0.019062517488485073,
        condMedian: 5e3,
        condMean: 20519.993273448177,
        publish: "all"
      },
      {
        id: "unpartnered-under35",
        label: "Unpartnered adults, Under 35",
        n: 321,
        nMax: 321,
        pct: {
          "0.1": 80,
          "0.15": 214,
          "0.2": 316,
          "0.25": 510,
          "0.3": 682,
          "0.35": 830.2,
          "0.4": 1103,
          "0.45": 1470,
          "0.5": 1958,
          "0.55": 2886,
          "0.6": 3986,
          "0.65": 5478,
          "0.7": 7410,
          "0.75": 10004,
          "0.8": 11628,
          "0.85": 15270,
          "0.9": 22162,
          "0.95": 40080,
          "0.99": 99039
        },
        tail: {
          "0.1": 31,
          "0.15": 46,
          "0.2": 65,
          "0.25": 79,
          "0.3": 96,
          "0.35": 108,
          "0.4": 120,
          "0.45": 142,
          "0.5": 151,
          "0.55": 137,
          "0.6": 121,
          "0.65": 103,
          "0.7": 89,
          "0.75": 75,
          "0.8": 62,
          "0.85": 47,
          "0.9": 33,
          "0.95": 15,
          "0.99": 4
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !1,
          "0.99": !1
        },
        shareZero: 0.0339513698876308,
        shareNoAccount: 0.0339513698876308,
        condMedian: 2146,
        condMean: 9329.813636907584,
        publish: "all"
      },
      {
        id: "all-35to44",
        label: "All families, head 35\u201344",
        n: 779,
        nMax: 779,
        pct: {
          "0.1": 154.2,
          "0.15": 332.2,
          "0.2": 724,
          "0.25": 1100,
          "0.3": 1520,
          "0.35": 2110,
          "0.4": 3074,
          "0.45": 4294,
          "0.5": 6220,
          "0.55": 8314,
          "0.6": 10920,
          "0.65": 14040,
          "0.7": 17486,
          "0.75": 22728.2,
          "0.8": 33596.2,
          "0.85": 50310,
          "0.9": 78696,
          "0.95": 151102,
          "0.99": 721564
        },
        tail: {
          "0.1": 87,
          "0.15": 126,
          "0.2": 172,
          "0.25": 203,
          "0.3": 227,
          "0.35": 257,
          "0.4": 290,
          "0.45": 324,
          "0.5": 376,
          "0.55": 368,
          "0.6": 335,
          "0.65": 301,
          "0.7": 263,
          "0.75": 227,
          "0.8": 180,
          "0.85": 144,
          "0.9": 105,
          "0.95": 64,
          "0.99": 21
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.015637862657218338,
        shareNoAccount: 0.015637862657218338,
        condMedian: 6644,
        condMean: 40776.66441352559,
        publish: "all"
      },
      {
        id: "unpartnered-35to44",
        label: "Unpartnered adults, 35\u201344",
        n: 289,
        nMax: 289,
        pct: {
          "0.1": 44,
          "0.15": 106.2,
          "0.2": 230,
          "0.25": 320,
          "0.3": 576,
          "0.35": 900,
          "0.4": 1018,
          "0.45": 1484,
          "0.5": 2016,
          "0.55": 2266.2,
          "0.6": 3266,
          "0.65": 4606,
          "0.7": 6474,
          "0.75": 9188,
          "0.8": 11276,
          "0.85": 15634,
          "0.9": 19e3,
          "0.95": 46e3,
          "0.99": 126400
        },
        tail: {
          "0.1": 33,
          "0.15": 46,
          "0.2": 62,
          "0.25": 77,
          "0.3": 93,
          "0.35": 113,
          "0.4": 123,
          "0.45": 135,
          "0.5": 140,
          "0.55": 128,
          "0.6": 116,
          "0.65": 99,
          "0.7": 81,
          "0.75": 70,
          "0.8": 57,
          "0.85": 39,
          "0.9": 28,
          "0.95": 14,
          "0.99": 3
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !1,
          "0.99": !1
        },
        shareZero: 0.02429488126222872,
        shareNoAccount: 0.02429488126222872,
        condMedian: 2029,
        condMean: 12156.86729468557,
        publish: "all"
      },
      {
        id: "all-45to54",
        label: "All families, head 45\u201354",
        n: 832,
        nMax: 832,
        pct: {
          "0.1": 196,
          "0.15": 410,
          "0.2": 964,
          "0.25": 1777.2,
          "0.3": 2743.6,
          "0.35": 3664.2,
          "0.4": 4624,
          "0.45": 6584,
          "0.5": 9068,
          "0.55": 11644,
          "0.6": 15402,
          "0.65": 22180.2,
          "0.7": 29596.2,
          "0.75": 41422,
          "0.8": 57093,
          "0.85": 81700,
          "0.9": 134344.2,
          "0.95": 285864,
          "0.99": 818828
        },
        tail: {
          "0.1": 88,
          "0.15": 119,
          "0.2": 161,
          "0.25": 197,
          "0.3": 232,
          "0.35": 266,
          "0.4": 293,
          "0.45": 326,
          "0.5": 367,
          "0.55": 421,
          "0.6": 389,
          "0.65": 353,
          "0.7": 319,
          "0.75": 284,
          "0.8": 244,
          "0.85": 210,
          "0.9": 162,
          "0.95": 106,
          "0.99": 42
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.013044412286459264,
        shareNoAccount: 0.013044412286459264,
        condMedian: 9280.4,
        condMean: 62708.0499935705,
        publish: "all"
      },
      {
        id: "unpartnered-45to54",
        label: "Unpartnered adults, 45\u201354",
        n: 279,
        nMax: 279,
        pct: {
          "0.1": 62.2,
          "0.15": 134,
          "0.2": 210,
          "0.25": 291,
          "0.3": 544,
          "0.35": 878,
          "0.4": 1338,
          "0.45": 2002,
          "0.5": 2757,
          "0.55": 3706,
          "0.6": 4844,
          "0.65": 7260,
          "0.7": 9800,
          "0.75": 12736,
          "0.8": 15907,
          "0.85": 29176,
          "0.9": 42698,
          "0.95": 71620,
          "0.99": 159880.2
        },
        tail: {
          "0.1": 35,
          "0.15": 52,
          "0.2": 63,
          "0.25": 75,
          "0.3": 92,
          "0.35": 109,
          "0.4": 124,
          "0.45": 138,
          "0.5": 124,
          "0.55": 110,
          "0.6": 99,
          "0.65": 83,
          "0.7": 74,
          "0.75": 64,
          "0.8": 56,
          "0.85": 47,
          "0.9": 35,
          "0.95": 22,
          "0.99": 11
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !1
        },
        shareZero: 0.02611093201531604,
        shareNoAccount: 0.02611093201531604,
        condMedian: 2924,
        condMean: 21054.68244357549,
        publish: "all"
      },
      {
        id: "all-55to64",
        label: "All families, head 55\u201364",
        n: 841,
        nMax: 841,
        pct: {
          "0.1": 208.2,
          "0.15": 484,
          "0.2": 984,
          "0.25": 1368,
          "0.3": 2020,
          "0.35": 2988,
          "0.4": 4420,
          "0.45": 6558.2,
          "0.5": 9236,
          "0.55": 12560,
          "0.6": 16346,
          "0.65": 27711,
          "0.7": 39342,
          "0.75": 51528,
          "0.8": 70190,
          "0.85": 97338,
          "0.9": 154446,
          "0.95": 357830,
          "0.99": 1520250
        },
        tail: {
          "0.1": 63,
          "0.15": 97,
          "0.2": 133,
          "0.25": 160,
          "0.3": 190,
          "0.35": 220,
          "0.4": 247,
          "0.45": 272,
          "0.5": 305,
          "0.55": 491,
          "0.6": 462,
          "0.65": 424,
          "0.7": 388,
          "0.75": 352,
          "0.8": 312,
          "0.85": 269,
          "0.9": 214,
          "0.95": 135,
          "0.99": 57
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.016469494656666743,
        shareNoAccount: 0.016469494656666743,
        condMedian: 9806,
        condMean: 90659.68656646514,
        publish: "all"
      },
      {
        id: "unpartnered-55to64",
        label: "Unpartnered adults, 55\u201364",
        n: 267,
        nMax: 267,
        pct: {
          "0.1": 42,
          "0.15": 140.2,
          "0.2": 282,
          "0.25": 448,
          "0.3": 646,
          "0.35": 984,
          "0.4": 1195,
          "0.45": 1464,
          "0.5": 1942,
          "0.55": 2584,
          "0.6": 3224,
          "0.65": 4740,
          "0.7": 9006,
          "0.75": 12420,
          "0.8": 17458,
          "0.85": 34462,
          "0.9": 53302,
          "0.95": 123400,
          "0.99": 515046
        },
        tail: {
          "0.1": 23,
          "0.15": 37,
          "0.2": 51,
          "0.25": 65,
          "0.3": 76,
          "0.35": 88,
          "0.4": 99,
          "0.45": 112,
          "0.5": 123,
          "0.55": 125,
          "0.6": 116,
          "0.65": 104,
          "0.7": 88,
          "0.75": 77,
          "0.8": 67,
          "0.85": 53,
          "0.9": 42,
          "0.95": 28,
          "0.99": 10
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !1
        },
        shareZero: 0.03755003937042205,
        shareNoAccount: 0.03755003937042205,
        condMedian: 2122,
        condMean: 30679.151312569516,
        publish: "all"
      },
      {
        id: "all-65plus",
        label: "All families, head 65+",
        n: 1280,
        nMax: 1280,
        pct: {
          "0.1": 398,
          "0.15": 950,
          "0.2": 1502,
          "0.25": 2326,
          "0.3": 3360,
          "0.35": 4780,
          "0.4": 6840,
          "0.45": 8818,
          "0.5": 11164,
          "0.55": 14218,
          "0.6": 19720,
          "0.65": 26740,
          "0.7": 35704,
          "0.75": 49861,
          "0.8": 71510,
          "0.85": 111010,
          "0.9": 175200,
          "0.95": 349121,
          "0.99": 1171230
        },
        tail: {
          "0.1": 105,
          "0.15": 152,
          "0.2": 190,
          "0.25": 242,
          "0.3": 283,
          "0.35": 328,
          "0.4": 384,
          "0.45": 427,
          "0.5": 471,
          "0.55": 759,
          "0.6": 713,
          "0.65": 664,
          "0.7": 602,
          "0.75": 534,
          "0.8": 470,
          "0.85": 398,
          "0.9": 331,
          "0.95": 224,
          "0.99": 105
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.004648781938010151,
        shareNoAccount: 0.004648781938010151,
        condMedian: 11240.4,
        condMean: 87087.04321295209,
        publish: "all"
      },
      {
        id: "unpartnered-65plus",
        label: "Unpartnered adults, 65+",
        n: 491,
        nMax: 491,
        pct: {
          "0.1": 100,
          "0.15": 258,
          "0.2": 516,
          "0.25": 960,
          "0.3": 1352,
          "0.35": 1972,
          "0.4": 2842,
          "0.45": 3778,
          "0.5": 5040,
          "0.55": 7110,
          "0.6": 9912,
          "0.65": 13016,
          "0.7": 21300,
          "0.75": 26684,
          "0.8": 40870,
          "0.85": 71e3,
          "0.9": 113140,
          "0.95": 211006,
          "0.99": 726600
        },
        tail: {
          "0.1": 46,
          "0.15": 72,
          "0.2": 105,
          "0.25": 123,
          "0.3": 150,
          "0.35": 172,
          "0.4": 191,
          "0.45": 213,
          "0.5": 231,
          "0.55": 227,
          "0.6": 209,
          "0.65": 196,
          "0.7": 173,
          "0.75": 155,
          "0.8": 129,
          "0.85": 102,
          "0.9": 77,
          "0.95": 51,
          "0.99": 21
        },
        pub: {
          "0.1": !0,
          "0.15": !0,
          "0.2": !0,
          "0.25": !0,
          "0.3": !0,
          "0.35": !0,
          "0.4": !0,
          "0.45": !0,
          "0.5": !0,
          "0.55": !0,
          "0.6": !0,
          "0.65": !0,
          "0.7": !0,
          "0.75": !0,
          "0.8": !0,
          "0.85": !0,
          "0.9": !0,
          "0.95": !0,
          "0.99": !0
        },
        shareZero: 0.007079585108339903,
        shareNoAccount: 0.007079585108339903,
        condMedian: 5066,
        condMean: 52502.41822068682,
        publish: "all"
      }
    ]
  };

  // src/finance/scf2025Benchmarks.ts
  var displayRound = (dollars) => dollars < 1e4 ? Math.round(dollars / 100) * 100 : Math.round(dollars / 1e3) * 1e3, cell = (id) => {
    let c = scf2025_results_default.cells.find((x) => x.id === id);
    if (!c) throw new Error(`SCF cell ${id} missing`);
    return c;
  }, isPub = (c, p) => {
    let pub = c.pub;
    return pub && String(p) in pub ? pub[String(p)] === !0 : c.publish === "all" || c.publish === "P50-P80 only" && p <= 0.8;
  }, BANDS = [
    { id: "all", label: "All ages" },
    { id: "under35", label: "Under 35" },
    { id: "35to44", label: "35\u201344" },
    { id: "45to54", label: "45\u201354" },
    { id: "55to64", label: "55\u201364" },
    { id: "65plus", label: "65 and older" }
  ], PREFIX = { onePerson: "one-person", unpartnered: "unpartnered", allFamilies: "all" }, gridFor = (pop2, band) => {
    let c = scf2025_results_default.cells.find((x) => x.id === (band === "all" ? PREFIX[pop2] : `${PREFIX[pop2]}-${band}`));
    return c ? Object.entries(c.pct).map(([k, exact]) => ({ p: Number(k), exact, amount: displayRound(exact), publishable: isPub(c, Number(k)) })).sort((a, b) => a.p - b.p) : [];
  }, nFor = (pop2, band) => scf2025_results_default.cells.find((x) => x.id === (band === "all" ? PREFIX[pop2] : `${PREFIX[pop2]}-${band}`))?.n ?? null, percentileLabel = (p) => {
    let k = Math.round(p * 100), nth = `${k}${k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"} percentile`;
    return k === 50 ? `The middle (${nth})` : k > 50 ? `Top ${100 - k}% (${nth})` : nth.charAt(0).toUpperCase() + nth.slice(1);
  }, LEVELS = [["p50", "The middle", 0.5], ["p75", "Top 25%", 0.75], ["p90", "Top 10%", 0.9], ["p95", "Top 5%", 0.95]], levelsOf = (c) => LEVELS.map(([id, label, share]) => {
    let exact = c.pct[String(share)], ok = isPub(c, share);
    return { id, label, share, exact, amount: ok ? displayRound(exact) : null };
  }), pop = (id, label, definition, all, u35) => ({
    id,
    label,
    definition,
    n: cell(all).n,
    levels: levelsOf(cell(all)),
    under35: { n: cell(u35).n, levels: levelsOf(cell(u35)), publishable: levelsOf(cell(u35)).every((l) => l.amount !== null) }
  }), SCF2025_BENCHMARKS = {
    status: "verified",
    survey: "Federal Reserve Survey of Consumer Finances 2025",
    measure: "Transaction accounts (checking, savings, money market deposit accounts and funds, brokerage call accounts, prepaid cards), balance at the 2025 interview, 2025 dollars",
    runId: scf2025_results_default.runId,
    sha256: scf2025_results_default.sha256,
    populations: [
      pop(
        "onePerson",
        "Single adults, no kids",
        "Single adults with no spouse or partner and no children (SCF one-person units: FAMSTRUCT 2 or 3). Other financially dependent adults in the unit can't be identified.",
        "one-person",
        "one-person-under35"
      ),
      pop(
        "unpartnered",
        "All single adults",
        "Unpartnered adults: families headed by one adult with no spouse or partner (SCF MARRIED = 2); may include children.",
        "unpartnered",
        "unpartnered-under35"
      ),
      pop(
        "allFamilies",
        "All U.S. families",
        "All families (the SCF's unit: one person or a couple and the people who depend on them financially).",
        "all",
        "all-under35"
      )
    ],
    /** Published, verified (Bulletin Oct 2026, Table 3): families holding transaction accounts, conditional on holding. */
    published: { pctHolding: 98.7, medianHolders: 8200, meanHolders: 62900 }
  };

  // src/blueprint/draft.ts
  var INPUT_KEYS = ["path", "balance", "mode", "pop", "band", "level", "target", "start", "len", "unit", "afford", "affordRhythm", "track"], pickInputs = (s) => Object.fromEntries(INPUT_KEYS.map((k) => [k, s[k]])), sameInputs = (a, b) => INPUT_KEYS.every((k) => a[k] === b[k]), MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], nice = (iso2) => `${MONTHS[Number(iso2.slice(5, 7)) - 1]} ${Number(iso2.slice(8))}, ${iso2.slice(0, 4)}`, RLABEL = { weekly: "a week", biweekly: "every 2 weeks", monthly: "a month" }, money = (c) => usd(c, { whole: !0 }), defaultStartFor = (today) => today < "2027-01-01" ? "2027-01-01" : today, pops = SCF2025_BENCHMARKS.populations, bandsWithData = (pop2) => BANDS.filter((b) => gridFor(pop2, b.id).some((g) => g.publishable)), normalized = (i) => {
    let band = bandsWithData(i.pop).some((b) => b.id === i.band) ? i.band : "all", grid = gridFor(i.pop, band).filter((g) => g.publishable).slice().reverse(), level = grid.some((g) => String(g.p) === i.level) ? i.level : String(grid.find((g) => g.p === 0.5)?.p ?? grid[0]?.p ?? "");
    return { band, level };
  }, legacySig = (path, trackId, balanceCents, targetCents, start, rows) => JSON.stringify([path, trackId, balanceCents, targetCents, start, rows.length, rows[0]?.depositCents]);
  function computeDraft(inp, today) {
    let bal = parseDollars(inp.balance || "0"), balanceCents = bal ?? 0, g = inp.mode === "bench" ? gridFor(inp.pop, inp.band).filter((x) => x.publishable).find((x) => String(x.p) === inp.level) : void 0, tgt = inp.mode === "custom" ? parseDollars(inp.target) : g ? g.amount * 100 : null, n = Number(inp.len), mm = !Number.isInteger(n) || n < 1 ? null : inp.unit === "years" ? n * 12 : n, m = mm !== null && mm >= 1 && mm <= 60 ? mm : null, popLabel = pops.find((p) => p.id === inp.pop).label.toLowerCase(), bandLabel = BANDS.find((b) => b.id === inp.band).label.toLowerCase(), view = {
      gapText: "",
      amounts: [],
      affordOut: "",
      affordCompare: "",
      trackOptions: [],
      targetLine: tgt === null ? "" : g ? `Target: ${money(tgt)} \xB7 ${percentileLabel(g.p).toLowerCase()} for ${popLabel}, ${bandLabel} (2025 survey)` : `Target: ${money(tgt)}`
    }, start = inp.start || defaultStartFor(today), affordCents = parseDollars(inp.afford || ""), none = () => ({ ok: !1, balanceValid: bal !== null, balanceCents, targetCents: tgt, months: m, start, view, tracks: [], track: null, gapCents: 0, sig: "" });
    if (inp.path === "afford") {
      if (tgt === null || bal === null || !affordCents)
        return view.affordOut = "Enter what you can save and pick what you are saving toward.", none();
      if (tgt <= balanceCents)
        return view.affordOut = `You're already at ${money(tgt)} or more. Pick a higher target.`, none();
    } else if (tgt === null || bal === null || m === null) return none();
    if (inp.path === "goal" && tgt <= balanceCents)
      return view.gapText = `You're already at ${money(tgt)} or more. Pick a higher target.`, none();
    let months_ = m ?? 12, plans = ["weekly", "biweekly", "monthly"].map((r) => ({ r, p: planFor({ start, months: months_, rhythm: r, balanceCents, targetCents: tgt }) }));
    view.gapText = `New savings needed: ${money(plans[0].p.gapCents)} (from ${money(balanceCents)} to ${money(tgt)}) in ${durationLabel(months_)}.`, view.amounts = plans.map(({ r, p }) => ({ per: usd(p.perCents), label: RLABEL[r], small: `${p.count} deposits \xB7 done ${nice(p.endDate)}` }));
    let rev = affordCents ? reverseFor({ start, rhythm: inp.affordRhythm, amountCents: affordCents, balanceCents, targetCents: tgt }) : null;
    if (rev && !rev.alreadyThere) {
      view.affordOut = rev.tooLong ? `At ${usd(affordCents)} ${RLABEL[inp.affordRhythm]}, it would take more than 10 years. Try a nearer target or a bigger amount.` : `At ${usd(affordCents)} ${RLABEL[inp.affordRhythm]}, you'd reach ${money(tgt)} on ${nice(rev.endDate)}: ${rev.count} deposits, about ${durationLabel(Math.max(1, rev.months))} from your start.`;
      let oneYear = planFor({ start, months: 12, rhythm: inp.affordRhythm, balanceCents, targetCents: tgt });
      view.affordCompare = `To get there in 1 year instead: ${usd(oneYear.perCents)} ${RLABEL[inp.affordRhythm]}. In 3 years: ${usd(planFor({ start, months: 36, rhythm: inp.affordRhythm, balanceCents, targetCents: tgt }).perCents)} ${RLABEL[inp.affordRhythm]}.`;
    }
    let tracks = inp.path === "goal" ? plans.map(({ r, p }) => ({ id: r, label: `${usd(p.perCents)} ${RLABEL[r]} (${durationLabel(months_)})`, rows: p.rows })) : rev && !rev.tooLong && !rev.alreadyThere ? [{ id: "afford", label: `My amount: ${usd(affordCents)} ${RLABEL[inp.affordRhythm]}`, rows: rev.rows }] : [];
    if (view.trackOptions = tracks.map((t) => ({ id: t.id, label: t.label })), !tracks.length || inp.path === null) return { ...none(), view };
    let track = tracks.find((t) => t.id === inp.track) ?? tracks[0];
    return {
      ok: !0,
      balanceValid: !0,
      balanceCents,
      targetCents: tgt,
      months: m,
      start,
      view,
      tracks,
      track,
      gapCents: tgt - balanceCents,
      sig: legacySig(inp.path, track.id, balanceCents, tgt, start, track.rows)
    };
  }
  var milestoneTuples = (rows, gapCents) => milestones(rows, gapCents).map((x) => [x.share, x.amountCents, x.date]);
  function viewForSchedule(inp, trackId, balanceCents, targetCents, rows) {
    let rhythm = trackId === "afford" ? inp.affordRhythm : trackId, first = rows[0]?.[1] ?? 0, last = rows[rows.length - 1]?.[0] ?? "", n = Number(inp.len), mm = !Number.isInteger(n) || n < 1 ? null : inp.unit === "years" ? n * 12 : n, popLabel = pops.find((p) => p.id === inp.pop)?.label.toLowerCase() ?? "", bandLabel = BANDS.find((b) => b.id === inp.band)?.label.toLowerCase() ?? "", targetLine = inp.mode === "bench" && inp.level ? `Target: ${money(targetCents)} \xB7 ${percentileLabel(Number(inp.level)).toLowerCase()} for ${popLabel}, ${bandLabel} (2025 survey)` : `Target: ${money(targetCents)}`, label = trackId === "afford" ? `My amount: ${usd(first)} ${RLABEL[rhythm]}` : `${usd(first)} ${RLABEL[rhythm]}${mm ? ` (${durationLabel(mm)})` : ""}`;
    return {
      gapText: mm && trackId !== "afford" ? `New savings needed: ${money(targetCents - balanceCents)} (from ${money(balanceCents)} to ${money(targetCents)}) in ${durationLabel(mm)}.` : "",
      targetLine,
      amounts: [{ per: usd(first), label: RLABEL[rhythm], small: `${rows.length} deposits \xB7 done ${last ? nice(last) : ""}` }],
      affordOut: "",
      affordCompare: "",
      trackOptions: [{ id: trackId, label }]
    };
  }

  // src/blueprint/storage-model.ts
  var SCHEMA_VERSION = 3, APP_VERSION = "v3.4", ENGINE_VERSION = "planner-2026-12-27", fnv1a = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++)
      h ^= s.charCodeAt(i), h = Math.imul(h, 16777619) >>> 0;
    return h.toString(16).padStart(8, "0");
  }, checksumOf = (p) => fnv1a(JSON.stringify([p.id, p.inputs, p.rows, p.balanceCents, p.targetCents, p.gapCents, p.start, p.trackId, p.rhythm])), planChecksumOk = (p) => checksumOf(p) === p.checksum, rowsOf = (p) => {
    let cum = 0;
    return p.rows.map(([date, depositCents], k) => (cum += depositCents, { k, date, depositCents, cumulativeCents: cum, balanceCents: p.balanceCents + cum }));
  }, tickedTotal = (p) => {
    let t = new Set(p.ticks);
    return p.rows.filter(([d]) => t.has(d)).reduce((s, [, c]) => s + c, 0);
  }, isFrozen = (p) => !!p && p.status === "active" && p.ticks.length > 0;
  function snapshot(d, inputs, id, now, dataRun, extra = {}) {
    if (!d.ok || !d.track) throw new Error("snapshot: no valid plan");
    let rhythm = d.track.id === "afford" ? inputs.affordRhythm : d.track.id, base2 = {
      id,
      status: "active",
      createdAt: now,
      frozenAt: null,
      engine: ENGINE_VERSION,
      dataRun,
      legacySig: d.sig,
      inputs: { ...pickInputs(inputs), track: d.track.id },
      view: JSON.parse(JSON.stringify(d.view)),
      trackId: d.track.id,
      trackLabel: d.track.label,
      rhythm,
      balanceCents: d.balanceCents,
      targetCents: d.targetCents,
      gapCents: d.gapCents,
      start: d.start,
      rows: d.track.rows.map((r) => [r.date, r.depositCents]),
      miles: milestoneTuples(d.track.rows, d.gapCents),
      ticks: [],
      ...extra
    };
    return { ...base2, checksum: checksumOf(base2) };
  }
  var reseal = (p) => {
    let { checksum: _c, ...rest } = p;
    return { ...p, checksum: checksumOf(rest) };
  };
  function rowsFromLegacySig(sig, inputs) {
    let a;
    try {
      a = JSON.parse(sig);
    } catch {
      return null;
    }
    if (!Array.isArray(a) || a.length !== 7) return null;
    let [path, trackId, bal, tgt, start, count, first] = a;
    if (![bal, tgt, count, first].every((x) => Number.isInteger(x) && x >= 0) || typeof start != "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start) || count < 1 || count > 600 || tgt <= bal) return null;
    let rhythm = trackId === "afford" ? inputs.affordRhythm : trackId;
    if (!["weekly", "biweekly", "monthly"].includes(rhythm)) return null;
    let gap = tgt - bal, rows = [], cum = 0;
    for (let k = 0; k < count && cum < gap; k++) {
      let dep = k === count - 1 ? gap - cum : Math.min(first, gap - cum);
      cum += dep, rows.push([depositDate(start, rhythm, k), dep]);
    }
    return cum !== gap ? null : { rows, balanceCents: bal, targetCents: tgt, start, trackId, rhythm, path };
  }
  var legacyTicksOf = (s, key) => {
    let v = s.ticks?.[key];
    return Array.isArray(v) ? v.filter((x) => typeof x == "string") : [];
  }, sorted = (xs) => [...xs].sort(), eq = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), onSchedule = (p, ticks) => {
    let d = new Set(p.rows.map(([x]) => x));
    return [...new Set(ticks.filter((t) => d.has(t)))];
  };
  function writeLegacy(s) {
    let p = s.activePlanId ? s.plans?.[s.activePlanId] : void 0;
    (!s.ticks || typeof s.ticks != "object") && (s.ticks = {}), p && p.status === "active" ? (p.ticks.length ? s.ticks[p.legacySig] = sorted(p.ticks) : delete s.ticks[p.legacySig], s.legacyMirror = { planId: p.id, sig: p.legacySig, ticks: sorted(p.ticks) }) : s.legacyMirror = null;
  }
  function reconcile(raw, ctx2) {
    let s = raw, notes = [];
    (!s.ticks || typeof s.ticks != "object" || Array.isArray(s.ticks)) && (s.ticks = {}), (!s.plans || typeof s.plans != "object") && (s.plans = {}), s.activePlanId === void 0 && (s.activePlanId = null);
    let inputs = pickInputs(s), active = s.activePlanId ? s.plans[s.activePlanId] : void 0;
    if (active && active.status !== "active" && (s.activePlanId = null, active = void 0), active && isFrozen(active)) {
      let legacy = legacyTicksOf(s, active.legacySig), mirror = s.legacyMirror && s.legacyMirror.planId === active.id ? s.legacyMirror.ticks : active.ticks;
      sameInputs(inputs, active.inputs) ? eq(legacy, mirror) || (s.plans[active.id] = reseal({ ...active, ticks: onSchedule(active, legacy) }), active = s.plans[active.id], notes.push("older release changed the ticks: adopted")) : (s.plans[active.id] = reseal({ ...active, status: "archived", archivedAt: ctx2.now, archivedReason: "cleared-elsewhere" }), s.activePlanId = null, active = void 0, notes.push("older release changed the plan: archived"));
    }
    if (!isFrozen(active)) {
      let d = computeDraft(inputs, ctx2.today), sig = d.ok ? d.sig : "";
      d.ok && d.track && !legacyTicksOf(s, sig).length && legacyTicksOf(s, d.track.id).length && (s.ticks[sig] = legacyTicksOf(s, d.track.id), delete s.ticks[d.track.id], notes.push("rhythm-keyed ticks moved"));
      let ticks = sig ? legacyTicksOf(s, sig) : [], rec = null;
      if (d.ok && ticks.length && (rec = snapshot(d, inputs, ctx2.newId(), ctx2.now, ctx2.dataRun)), !rec) {
        let match = Object.keys(s.ticks).filter((k) => k.startsWith("[") && legacyTicksOf(s, k).length && !Object.values(s.plans).some((p) => p.legacySig === k)).map((k) => ({ k, r: rowsFromLegacySig(k, inputs) })).filter((x) => x.r && x.r.path === inputs.path && x.r.start === (inputs.start || x.r.start) && (x.r.trackId === "afford" ? inputs.path === "afford" : !0)), bal = d.balanceCents, mine = match.filter((x) => x.r.balanceCents === bal);
        if (mine.length === 1) {
          let r = mine[0].r;
          sig = mine[0].k, ticks = legacyTicksOf(s, sig);
          let base2 = d.ok ? snapshot(d, inputs, ctx2.newId(), ctx2.now, ctx2.dataRun) : null, rowsRows = r.rows.map(([date, dep], k) => ({ k, date, depositCents: dep, cumulativeCents: 0, balanceCents: 0 })), cum = 0;
          rowsRows.forEach((x) => {
            cum += x.depositCents, x.cumulativeCents = cum, x.balanceCents = r.balanceCents + cum;
          });
          let view = viewForSchedule(inputs, r.trackId, r.balanceCents, r.targetCents, r.rows), recBase = {
            id: base2?.id ?? ctx2.newId(),
            status: "active",
            createdAt: ctx2.now,
            frozenAt: null,
            engine: "legacy-signature",
            dataRun: ctx2.dataRun,
            legacySig: sig,
            inputs: { ...inputs, track: r.trackId },
            view,
            trackId: r.trackId,
            trackLabel: view.trackOptions.find((o) => o.id === r.trackId)?.label ?? r.trackId,
            rhythm: r.rhythm,
            balanceCents: r.balanceCents,
            targetCents: r.targetCents,
            gapCents: r.targetCents - r.balanceCents,
            start: r.start,
            rows: r.rows,
            miles: milestoneTuples(rowsRows, r.targetCents - r.balanceCents),
            ticks: []
          };
          rec = { ...recBase, checksum: checksumOf(recBase) }, notes.push("rebuilt from the legacy signature");
        }
      }
      if (rec && ticks.length) {
        let prev = s.activePlanId ? s.plans[s.activePlanId] : void 0;
        prev && prev.status === "active" && (s.plans[prev.id] = reseal({ ...prev, status: "archived", archivedAt: ctx2.now, archivedReason: "cleared-elsewhere" })), rec = reseal({ ...rec, ticks: onSchedule(rec, ticks), frozenAt: ctx2.now }), s.plans[rec.id] = rec, s.activePlanId = rec.id, active = rec, s.legacyMirror = { planId: rec.id, sig: rec.legacySig, ticks: sorted(rec.ticks) }, notes.push("legacy plan migrated");
      }
      for (let k of Object.keys(s.ticks)) {
        if (!k.startsWith("[") || !legacyTicksOf(s, k).length || Object.values(s.plans).some((p) => p.legacySig === k)) continue;
        let r = rowsFromLegacySig(k, inputs);
        if (!r) continue;
        let rr = rowsOf({ rows: r.rows, balanceCents: r.balanceCents }), b = {
          id: ctx2.newId(),
          status: "archived",
          createdAt: ctx2.now,
          frozenAt: ctx2.now,
          archivedAt: ctx2.now,
          archivedReason: "recovered",
          engine: "legacy-signature",
          dataRun: ctx2.dataRun,
          legacySig: k,
          inputs: { ...inputs, path: r.path, track: r.trackId },
          view: { gapText: "", targetLine: "", amounts: [], affordOut: "", affordCompare: "", trackOptions: [] },
          trackId: r.trackId,
          trackLabel: r.trackId,
          rhythm: r.rhythm,
          balanceCents: r.balanceCents,
          targetCents: r.targetCents,
          gapCents: r.targetCents - r.balanceCents,
          start: r.start,
          rows: r.rows,
          miles: milestoneTuples(rr, r.targetCents - r.balanceCents),
          ticks: onSchedule({ rows: r.rows }, legacyTicksOf(s, k))
        };
        s.plans[b.id] = { ...b, checksum: checksumOf(b) }, notes.push("other legacy ticks archived");
      }
    }
    return s.schemaVersion = SCHEMA_VERSION, s.appVersion = APP_VERSION, writeLegacy(s), { s, notes };
  }
  function carryForward(s, ctx2) {
    let p = s.activePlanId ? s.plans?.[s.activePlanId] : void 0;
    if (!p || !isFrozen(p)) return null;
    let carried = tickedTotal(p), id = ctx2.newId();
    s.plans[p.id] = reseal({ ...p, status: "archived", archivedAt: ctx2.now, archivedReason: "carried", carriedOutCents: carried, carriedTo: id }), s.ticks && typeof s.ticks == "object" && delete s.ticks[p.legacySig];
    let newBalanceCents = p.balanceCents + carried;
    s.balance = (newBalanceCents / 100).toFixed(2), s.start = defaultStartFor(ctx2.today), s.activePlanId = null;
    let d = computeDraft(pickInputs(s), ctx2.today), newPlanId = null;
    if (d.ok) {
      let np = snapshot(d, pickInputs(s), id, ctx2.now, ctx2.dataRun, { carriedFrom: p.id, carriedInCents: carried });
      s.plans[np.id] = np, s.activePlanId = np.id, newPlanId = np.id;
    } else s.plans[p.id] = reseal({ ...s.plans[p.id], carriedTo: void 0 });
    return writeLegacy(s), { carriedCents: carried, newBalanceCents, newPlanId };
  }
  function breakdown(s, p) {
    let newCents = tickedTotal(p), totalCents = p.balanceCents + newCents, prevRec = p.carriedFrom ? s.plans?.[p.carriedFrom] : void 0, prev = prevRec ? (() => {
      let t = [...prevRec.ticks].sort();
      return { id: prevRec.id, balanceCents: prevRec.balanceCents, targetCents: prevRec.targetCents, savedCents: prevRec.carriedOutCents ?? tickedTotal(prevRec), deposits: prevRec.ticks.length, firstTick: t[0] ?? null, lastTick: t[t.length - 1] ?? null };
    })() : null, carriedCents = prev && p.balanceCents === prev.balanceCents + prev.savedCents ? p.balanceCents : null;
    return {
      startCents: p.balanceCents,
      carriedCents,
      newCents,
      newDeposits: p.ticks.length,
      totalCents,
      remainingCents: p.targetCents - totalCents,
      goalCents: p.targetCents,
      share: p.targetCents > 0 ? Math.min(1, totalCents / p.targetCents) : 1,
      prev
    };
  }

  // src/blueprint/storage.ts
  var KEY_PREFIX = "teb-preview-";
  var REGISTRY = {
    blueprint: { main: "blueprint-v2", beforeRestore: "blueprint-v2-before-restore" }
    // future tools: '<tool>': {main: '<tool>-v1'}
  };
  function toolStorage(tool) {
    let keys = REGISTRY[tool], full = (name) => {
      if (!(name in keys)) throw new Error(`${tool} has no storage key "${name}"`);
      return KEY_PREFIX + keys[name];
    };
    return {
      key: full,
      get: (name) => localStorage.getItem(full(name)),
      set: (name, value) => localStorage.setItem(full(name), value),
      remove: (name) => localStorage.removeItem(full(name))
    };
  }

  // src/blueprint/backup.ts
  var BACKUP_FORMAT = "teb-backup", BACKUP_VERSION = 1, MAX_BACKUP_BYTES = 512 * 1024, CODE_PREFIX = "TEB1.", makeBackup = (data, now) => {
    let clean = JSON.parse(JSON.stringify(data));
    return {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_VERSION,
      tool: "blueprint",
      site: "theexpensivebanana.com",
      createdAt: now,
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      checksum: fnv1a(JSON.stringify(clean)),
      data: clean
    };
  }, backupFilename = (today) => `savings-blueprint-backup-${today}.json`, b64encode = (text) => {
    let bytes = new TextEncoder().encode(text), bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }, b64decode = (code) => {
    let bin = atob(code), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }, backupCode = (b) => CODE_PREFIX + b64encode(JSON.stringify(b)), ISO = /^\d{4}-\d{2}-\d{2}$/, isInt = (x, max = 1e11) => Number.isInteger(x) && x >= 0 && x <= max, money2 = (c) => usd(c, { whole: !0 });
  function problemsIn(data) {
    if (!data || typeof data != "object" || Array.isArray(data)) return "The backup has no saved plan in it.";
    let d = data;
    for (let k of INPUT_KEYS) {
      let v = d[k];
      if (k === "path") {
        if (!(v === null || v === "goal" || v === "afford")) return "The saved choices in this backup are damaged.";
        continue;
      }
      if (v !== void 0 && (typeof v != "string" || v.length > 40)) return "The saved choices in this backup are damaged.";
    }
    if (d.ticks !== void 0 && (typeof d.ticks != "object" || d.ticks === null || Array.isArray(d.ticks))) return "The ticked deposits in this backup are damaged.";
    for (let v of Object.values(d.ticks ?? {}))
      if (!Array.isArray(v) || v.length > 1e3 || !v.every((x) => typeof x == "string" && ISO.test(x))) return "The ticked deposits in this backup are damaged.";
    let plans = d.plans ?? {};
    if (typeof plans != "object" || Array.isArray(plans)) return "The plans in this backup are damaged.";
    for (let [id, raw] of Object.entries(plans)) {
      let p = raw;
      if (!p || typeof p != "object" || p.id !== id || !["active", "archived"].includes(p.status)) return "A plan in this backup is damaged.";
      if (!isInt(p.balanceCents) || !isInt(p.targetCents) || !isInt(p.gapCents) || p.gapCents !== p.targetCents - p.balanceCents) return "A plan in this backup has amounts that don't add up.";
      if (!Array.isArray(p.rows) || p.rows.length < 1 || p.rows.length > 1e3 || !p.rows.every((r) => Array.isArray(r) && typeof r[0] == "string" && ISO.test(r[0]) && isInt(r[1], 1e10))) return "A plan's deposit schedule in this backup is damaged.";
      if (p.rows.reduce((s, r) => s + r[1], 0) !== p.gapCents) return "A plan in this backup has deposits that don't add up to its target.";
      if (!Array.isArray(p.ticks) || !p.ticks.every((t) => typeof t == "string" && p.rows.some((r) => r[0] === t))) return "A plan in this backup has ticks on dates that aren't in its schedule.";
      if (!planChecksumOk(p)) return "A plan in this backup has been changed or damaged (its check doesn't match).";
    }
    let act = d.activePlanId;
    return act != null && (typeof act != "string" || !(act in plans) || plans[act].status !== "active") ? "The backup points to a plan that isn't in it." : null;
  }
  function summarize2(data) {
    let p = data.activePlanId ? data.plans?.[data.activePlanId] ?? null : null, lines = [], ticked = 0, savedCents = 0;
    if (p) {
      ticked = p.ticks.length, savedCents = tickedTotal(p);
      let per = p.rows[0] ? usd(p.rows[0][1]) : "", rl = { weekly: "a week", biweekly: "every 2 weeks", monthly: "a month" }[p.rhythm];
      lines.push(`Plan: ${money2(p.balanceCents)} \u2192 ${money2(p.targetCents)} \xB7 ${per} ${rl}`), lines.push(`${ticked} of ${p.rows.length} deposits ticked (${usd(savedCents)} saved)`);
    } else lines.push("No plan being tracked: your saved choices only.");
    let arch = Object.values(data.plans ?? {}).filter((x) => x.status === "archived").length;
    return arch && lines.push(`${arch} earlier plan${arch === 1 ? "" : "s"} kept in history`), { lines, plan: p, ticked, savedCents };
  }
  function parseBackup(text) {
    if (typeof text == "string" && text.length > MAX_BACKUP_BYTES) return { ok: !1, reason: "That file is too big to be a Savings Blueprint backup." };
    if (typeof text != "string" || !text.trim()) return { ok: !1, reason: "That file or code is empty." };
    let t = text.trim();
    if (t.startsWith(CODE_PREFIX))
      try {
        t = b64decode(t.slice(CODE_PREFIX.length).replace(/\s+/g, ""));
      } catch {
        return { ok: !1, reason: "That backup code is incomplete or damaged. Copy the whole code and try again." };
      }
    let b;
    try {
      b = JSON.parse(t);
    } catch {
      return { ok: !1, reason: "That isn't a Savings Blueprint backup (it can't be read)." };
    }
    if (!b || typeof b != "object" || b.format !== BACKUP_FORMAT || b.tool !== "blueprint") return { ok: !1, reason: "That isn't a Savings Blueprint backup." };
    if (b.formatVersion !== BACKUP_VERSION || !Number.isInteger(b.schemaVersion) || b.schemaVersion > SCHEMA_VERSION) return { ok: !1, reason: "This backup was made by a newer version of the planner. Reload the page and try again." };
    if (typeof b.checksum != "string" || fnv1a(JSON.stringify(b.data)) !== b.checksum) return { ok: !1, reason: "This backup has been changed or damaged (its check doesn't match), so it wasn't used." };
    let problem = problemsIn(b.data);
    return problem ? { ok: !1, reason: `${problem} It wasn't used.` } : { ok: !0, backup: b, summary: summarize2(b.data) };
  }
  var REMIND_EVERY_TICKS = 4, REMIND_AFTER_DAYS = 30, QUIET_DAYS = 7, days = (a, now) => a && !Number.isNaN(Date.parse(a)) ? (Date.parse(now) - Date.parse(a)) / 864e5 : null;
  function shouldRemind(info, now, firstTickAt) {
    let since = info?.sinceLast ?? 0;
    if (since < 1 || [days(info?.dismissedOn, now), days(info?.lastAt, now)].some((d) => d !== null && d < QUIET_DAYS)) return !1;
    if (since - (info?.dismissedAt ?? 0) >= REMIND_EVERY_TICKS) return !0;
    if ((info?.dismissedAt ?? 0) >= since) return !1;
    let age = days(info?.lastAt ?? firstTickAt ?? void 0, now);
    return age !== null && age >= REMIND_AFTER_DAYS;
  }
  var reminderText = (sinceLast, everBackedUp) => `No account means your plan lives only on this device. ${everBackedUp ? `You've ticked ${sinceLast} deposit${sinceLast === 1 ? "" : "s"} since your last backup.` : `You've ticked ${sinceLast} deposit${sinceLast === 1 ? "" : "s"} and haven't saved a backup yet.`} A backup keeps a copy you control.`;

  // src/blueprint/app.ts
  var store = toolStorage("blueprint"), $ = (id) => document.getElementById(id), money3 = (c) => usd(c, { whole: !0 }), pad = (n) => String(n).padStart(2, "0"), todayIso = () => {
    let d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, defaultStart = () => defaultStartFor(todayIso()), MONTHS2 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], nice2 = (iso2) => `${MONTHS2[Number(iso2.slice(5, 7)) - 1]} ${Number(iso2.slice(8))}, ${iso2.slice(0, 4)}`, RLABEL2 = { weekly: "a week", biweekly: "every 2 weeks", monthly: "a month" }, newId = () => {
    let r = "";
    try {
      let a = new Uint32Array(2);
      crypto.getRandomValues(a), r = a[0].toString(36) + a[1].toString(36);
    } catch {
      r = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    return `p${Date.now().toString(36)}${r}`.slice(0, 24);
  }, ctx = () => ({ today: todayIso(), now: (/* @__PURE__ */ new Date()).toISOString(), newId, dataRun: String(SCF2025_BENCHMARKS.runId) }), storageOk = !0, base = () => ({ path: null, balance: "", mode: "bench", pop: "onePerson", band: "all", level: "0.5", target: "", start: defaultStart(), len: "1", unit: "years", afford: "", affordRhythm: "weekly", track: "weekly", ticks: {} }), load = () => {
    let raw = null;
    try {
      let text = store.get("main");
      try {
        raw = text ? JSON.parse(text) : null;
      } catch {
        if (text)
          try {
            store.set("beforeRestore", text);
          } catch {
          }
        raw = null;
      }
    } catch {
      storageOk = !1;
    }
    let s = { ...base(), ...raw && typeof raw == "object" && !Array.isArray(raw) ? raw : {} };
    try {
      return reconcile(s, ctx()).s;
    } catch {
      return s;
    }
  }, save = () => {
    try {
      writeLegacy(state), store.set("main", JSON.stringify(state));
    } catch {
      storageOk = !1;
    }
  }, state = load(), pops2 = SCF2025_BENCHMARKS.populations, activePlan = () => state.activePlanId && state.plans?.[state.activePlanId]?.status === "active" ? state.plans[state.activePlanId] : null, putPlan = (p) => {
    state.plans = { ...state.plans ?? {}, [p.id]: reseal(p) };
  }, el = (tag, cls, text) => {
    let e = document.createElement(tag);
    return cls && (e.className = cls), text !== void 0 && (e.textContent = text), e;
  }, shortLabel = (p) => percentileLabel(p).replace(/ \(.*\)$/, ""), pubGrid = () => gridFor(state.pop, state.band).filter((g) => g.publishable);
  function fillSelects(saved) {
    saved || Object.assign(state, normalized(state));
    let ps = $("population");
    ps.options.length || pops2.forEach((p) => ps.add(new Option(p.label, p.id))), ps.value = state.pop;
    let bs = $("band"), bands = bandsWithData(state.pop);
    bs.replaceChildren(), bands.forEach((b) => bs.add(new Option(`${b.label} \xB7 ${nFor(state.pop, b.id)} surveyed`, b.id))), bands.some((b) => b.id === state.band) || bs.add(new Option(BANDS.find((b) => b.id === state.band)?.label ?? state.band, state.band)), bs.value = state.band;
    let ls = $("level"), grid = pubGrid().slice().reverse();
    ls.replaceChildren(), grid.forEach((g) => ls.add(new Option(`${shortLabel(g.p)} \xB7 about ${money3(g.amount * 100)}`, String(g.p)))), saved && saved.inputs.mode === "bench" && !grid.some((g) => String(g.p) === state.level) && ls.add(new Option(`${shortLabel(Number(state.level))} \xB7 about ${money3(saved.targetCents)}`, state.level)), ls.value = state.level;
    let pop2 = pops2.find((p) => p.id === state.pop);
    $("bench-def").textContent = `${pop2.definition.replace(/ \(SCF[^)]*\)/, "")}${state.band === "all" ? "" : ` Age of the household head: ${BANDS.find((b) => b.id === state.band).label}.`} Bank balances (checking, savings, money market and similar accounts) in the 2025 survey: a 2025 snapshot, not a prediction. Levels with too few households aren't shown.`;
  }
  function renderStanding(balanceCents) {
    let below = gridFor(state.pop, state.band).filter((g) => g.publishable).filter((g) => g.amount * 100 <= balanceCents).pop(), pop2 = pops2.find((p) => p.id === state.pop);
    $("standing").textContent = balanceCents > 0 && below ? `Compared with the 2025 survey, your balance is at or above the ${Math.round(below.p * 100)}th-percentile benchmark for ${pop2.label.toLowerCase()}, ${BANDS.find((b) => b.id === state.band).label.toLowerCase()} (about ${money3(below.amount * 100)}). That's a 2025 snapshot, not your ranking today or in the future.` : "";
  }
  function renderTable() {
    let wrap = $("bench-table");
    wrap.replaceChildren();
    let pop2 = pops2.find((p) => p.id === state.pop), t = el("table"), cap = el("caption", void 0, `${pop2.label}, ${BANDS.find((b) => b.id === state.band).label.toLowerCase()} \xB7 2025 survey benchmarks`);
    t.append(cap);
    let h = t.insertRow();
    ["Level", "About"].forEach((x) => {
      let th = el("th", void 0, x);
      h.append(th);
    }), pubGrid().slice().reverse().forEach((g) => {
      let r = t.insertRow();
      r.insertCell().textContent = percentileLabel(g.p), r.insertCell().textContent = money3(g.amount * 100);
    }), wrap.append(t);
  }
  var LOCKABLE = ["choose", "where", "afford-card", "target-card", "timeline-card"];
  function layout(hasPlan, locked) {
    let p = state.path;
    $("path-goal").setAttribute("aria-pressed", String(p === "goal")), $("path-afford").setAttribute("aria-pressed", String(p === "afford")), $("choose").classList.toggle("done", p !== null);
    let n = 0;
    document.querySelectorAll("section[data-path]").forEach((sec) => {
      let want = sec.dataset.path;
      sec.hidden = p === null || !(want === "both" || want === p) || sec.hasAttribute("data-needs-plan") && !hasPlan;
      let step = sec.querySelector(".step");
      !sec.hidden && step && (step.textContent = String(++n));
    }), $("target-title").textContent = p === "afford" ? "What are you saving toward?" : "Your goal", $("start-a").value = state.start, $("start").value = state.start, $("plan-missing").hidden = hasPlan || p !== "goal", LOCKABLE.forEach((id) => {
      let sec = $(id);
      sec.classList.toggle("locked", locked), sec.querySelectorAll("input, select, button").forEach((c) => {
        c.disabled = locked;
      });
    }), $("track").disabled = locked, $("lock").hidden = !locked;
  }
  var finish = (hasPlan, locked = !1) => {
    layout(hasPlan, locked), markShortcuts(), save(), updateNudge();
  }, draftNow = null;
  function planForTicking() {
    let a = activePlan();
    if (a && isFrozen(a)) return a;
    if (!draftNow || !draftNow.ok) return null;
    let keep = a ? { carriedFrom: a.carriedFrom, carriedInCents: a.carriedInCents } : {}, p = snapshot(draftNow, state, a?.id ?? newId(), a?.createdAt ?? (/* @__PURE__ */ new Date()).toISOString(), String(SCF2025_BENCHMARKS.runId), keep);
    return putPlan(p), state.activePlanId = p.id, state.plans[p.id];
  }
  function update() {
    let saved = (() => {
      let a = activePlan();
      return isFrozen(a) ? a : null;
    })();
    saved && Object.assign(state, saved.inputs), $("track").replaceChildren(), $("next").textContent = "", $("mode-bench").setAttribute("aria-checked", String(state.mode === "bench")), $("mode-custom").setAttribute("aria-checked", String(state.mode === "custom")), $("bench").hidden = state.mode !== "bench", $("custom").hidden = state.mode !== "custom", fillSelects(saved);
    let amounts = $("amounts");
    amounts.replaceChildren();
    let ticks = $("ticks");
    ticks.replaceChildren();
    let miles = $("miles");
    miles.replaceChildren();
    let area = $("print-area");
    area.replaceChildren(), $("fill").style.width = "0", $("progress").textContent = "", $("storage-note").hidden = storageOk;
    let d = saved ? null : computeDraft(state, todayIso());
    draftNow = d;
    let view = saved ? saved.view : d.view, balanceCents = saved ? saved.balanceCents : d.balanceCents;
    renderStanding(balanceCents), renderTable(), $("balance-err").hidden = saved ? !0 : d.balanceValid, $("target-err").hidden = saved ? !0 : state.mode !== "custom" || state.target === "" || d.targetCents !== null;
    let n = Number(state.len), mm = !Number.isInteger(n) || n < 1 ? null : state.unit === "years" ? n * 12 : n;
    $("len-err").hidden = saved ? !0 : mm !== null && mm >= 1 && mm <= 60;
    let ap = activePlan();
    if ($("carry-note").hidden = !(ap && ap.carriedInCents), ap && ap.carriedInCents && ($("carry-note").textContent = `Your starting balance includes ${usd(ap.carriedInCents)} carried forward from your previous plan. Adjust your goal or timeline if you like, then tick your first deposit.`), $("target-line").textContent = view.targetLine, $("gap").textContent = view.gapText, view.amounts.forEach((x) => {
      let box = el("div", "amt-box");
      box.append(el("b", void 0, x.per), el("span", void 0, x.label), el("small", void 0, x.small)), amounts.append(box);
    }), $("afford-out").textContent = view.affordOut, $("afford-compare").textContent = view.affordCompare, !saved && (!d.ok || state.path === null)) {
      finish(!1);
      return;
    }
    if (!saved) {
      let a = activePlan();
      a && !isFrozen(a) && planForTicking();
    }
    let tr = saved ? { id: saved.trackId, label: saved.trackLabel, rows: rowsOf(saved) } : d.track, ts = $("track");
    view.trackOptions.forEach((t) => ts.add(new Option(t.label, t.id))), view.trackOptions.some((t) => t.id === tr.id) || ts.add(new Option(tr.label, tr.id)), state.track = tr.id, ts.value = tr.id;
    let tgt = saved ? saved.targetCents : d.targetCents, gapCents = saved ? saved.gapCents : d.gapCents, ticked = new Set(saved ? saved.ticks : []), locked = ticked.size > 0, nextRow = tr.rows.find((r) => !ticked.has(r.date));
    $("next").textContent = nextRow ? `Next deposit: ${nice2(nextRow.date)} \xB7 save ${usd(nextRow.depositCents)}` : "Every deposit is ticked. Goal reached!", $("lock-msg").textContent = `Tracking in progress: ${ticked.size} deposit${ticked.size === 1 ? "" : "s"} ticked. Your plan is locked so your progress stays accurate.`;
    let savedCents = tr.rows.filter((r) => ticked.has(r.date)).reduce((sum2, r) => sum2 + r.depositCents, 0);
    renderBreakdown(saved ?? activePlan());
    let share = gapCents === 0 ? 1 : Math.min(1, savedCents / gapCents);
    $("fill").style.width = `${(share * 100).toFixed(1)}%`, $("progress").textContent = `Saved so far: ${usd(savedCents)} of ${money3(gapCents)} (${Math.floor(share * 100)}%). Balance if all ticked deposits are in: ${money3(balanceCents + savedCents)}.`;
    let ms = saved ? saved.miles : milestoneTuples(tr.rows, gapCents);
    ms.forEach(([shareM, amountCents, date]) => {
      let li = el("li", savedCents >= amountCents ? "done" : void 0);
      li.append(el("b", void 0, `${Math.round(shareM * 100)}% \xB7 ${money3(balanceCents + amountCents)}`), el("span", void 0, savedCents >= amountCents ? "Reached \u2713" : date ? `On plan: ${nice2(date)}` : "")), miles.append(li);
    }), tr.rows.forEach((row) => {
      let li = el("li"), lab = el("label"), cb = el("input");
      cb.type = "checkbox", cb.checked = ticked.has(row.date), cb.addEventListener("change", () => {
        let p = planForTicking();
        if (!p) {
          update();
          return;
        }
        let set = new Set(p.ticks);
        cb.checked ? set.add(row.date) : set.delete(row.date), putPlan({ ...p, ticks: Array.from(set).sort(), frozenAt: p.frozenAt ?? (/* @__PURE__ */ new Date()).toISOString() }), onTicked(cb.checked), update();
      }), lab.append(cb, el("span", void 0, `${nice2(row.date)} \xB7 save ${usd(row.depositCents)}`), el("span", "run", `\u2192 ${money3(row.balanceCents)}`)), li.append(lab), ticks.append(li);
    });
    let head = el("div", "cal-head");
    head.append(el("span", void 0, `My plan: ${money3(balanceCents)} \u2192 ${money3(tgt)}`), el("span", void 0, tr.label));
    let sum = el("div", "p-sum"), rhythm = tr.id === "afford" ? state.affordRhythm : tr.id;
    [
      ["Starting balance", money3(balanceCents)],
      ["Target", money3(tgt)],
      ["To save", money3(gapCents)],
      ["Deposit", `${usd(tr.rows[0]?.depositCents ?? 0)} ${RLABEL2[rhythm]}`],
      ["Deposits", String(tr.rows.length)],
      ["Target date", nice2(tr.rows[tr.rows.length - 1].date)]
    ].forEach(([k, v]) => {
      let dv = el("div");
      dv.append(el("span", void 0, k), el("b", void 0, v)), sum.append(dv);
    });
    let pm = el("div", "p-miles");
    ms.forEach(([shareM, amountCents, date]) => pm.append(el("span", void 0, `\u2610 ${Math.round(shareM * 100)}%: ${money3(balanceCents + amountCents)}${date ? ` by ${nice2(date)}` : ""}`)));
    let calMonths = byMonth(tr.rows), grid = el("div", calMonths.length > 12 ? "cal many" : "cal");
    calMonths.forEach((mo) => {
      let box = el("div", "m");
      box.append(el("h3", void 0, `${MONTHS2[Number(mo.ym.slice(5)) - 1]} ${mo.ym.slice(0, 4)}`));
      let line = el("div", "ticks-inline");
      mo.deposits.forEach((x) => line.append(el("span", void 0, String(Number(x.date.slice(8)))))), box.append(line, el("div", "end", `\u2192 ${money3(mo.deposits[mo.deposits.length - 1].balanceCents)}`)), grid.append(box);
    });
    let foot = el("p", "cal-foot", 'Tick each deposit date. "\u2192" = your balance after that month if every deposit is made. Own money set aside; no interest. Benchmarks: Fed SCF 2025 (2025 survey benchmarks, not predictions). Not financial advice. The Expensive Banana Savings Blueprint \xB7 theexpensivebanana.com/blueprint');
    area.append(head, sum, pm, grid, foot), finish(!0, locked);
  }
  function renderBreakdown(p) {
    let b = p ? breakdown(state, p) : null, show = !!b && !!b.prev;
    if ($("breakdown").hidden = !show, $("new-bar").hidden = show, $("progress").hidden = show, !b || !show) return;
    $("bd-start-label").textContent = b.carriedCents !== null ? "Carried forward from your previous plan" : "Starting balance", $("bd-start").textContent = usd(b.startCents), $("bd-new-label").textContent = `Saved since this plan began (${b.newDeposits} deposit${b.newDeposits === 1 ? "" : "s"})`, $("bd-new").textContent = usd(b.newCents), $("bd-total").textContent = usd(b.totalCents), $("bd-remaining-label").textContent = `Still to save to reach ${money3(b.goalCents)}`, $("bd-remaining").textContent = usd(b.remainingCents);
    let pct = Math.floor(b.share * 100), bar = $("bd-bar");
    bar.max = b.goalCents, bar.value = b.totalCents, $("bd-share").textContent = `${pct}% of your ${money3(b.goalCents)} goal, counting everything you've saved`;
    let pv = b.prev, when = pv.firstTick && pv.lastTick ? ` (${nice2(pv.firstTick)}${pv.lastTick !== pv.firstTick ? ` to ${nice2(pv.lastTick)}` : ""})` : "";
    $("bd-prev").textContent = `Previous plan (kept in your history): ${money3(pv.balanceCents)} \u2192 ${money3(pv.targetCents)}. You saved ${usd(pv.savedCents)} in ${pv.deposits} deposit${pv.deposits === 1 ? "" : "s"}${when}, carried into this plan.${b.carriedCents === null ? " You changed the starting balance after carrying it forward." : ""}`;
  }
  function onTicked(checked) {
    if (!checked) return;
    let b = state.backupInfo ?? {};
    state.backupInfo = { ...b, sinceLast: (b.sinceLast ?? 0) + 1 };
  }
  function updateNudge() {
    let p = activePlan(), first = p && p.ticks.length ? p.frozenAt ?? p.createdAt : null, show = !!p && isFrozen(p) && shouldRemind(state.backupInfo, (/* @__PURE__ */ new Date()).toISOString(), first);
    $("backup-nudge").hidden = !show, show && ($("nudge-msg").textContent = reminderText(state.backupInfo?.sinceLast ?? 0, !!state.backupInfo?.lastAt));
  }
  var inApp = () => /Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|GSA\//i.test(navigator.userAgent);
  function markBackedUp() {
    state.backupInfo = { lastAt: (/* @__PURE__ */ new Date()).toISOString(), sinceLast: 0, dismissedAt: 0 }, save(), updateNudge();
  }
  function backupMsg(text) {
    $("backup-msg").textContent = text;
    let row = $("row-backup-msg");
    row.textContent = text, row.hidden = !text;
  }
  function saveBackup() {
    let b = makeBackup(state, (/* @__PURE__ */ new Date()).toISOString()), name = backupFilename(todayIso());
    try {
      let url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], { type: "application/json" })), a = document.createElement("a");
      a.href = url, a.download = name, a.rel = "noopener", document.body.append(a), a.click(), a.remove(), setTimeout(() => URL.revokeObjectURL(url), 3e4), backupMsg(inApp() ? 'If nothing downloaded (this app may block downloads), use "Copy backup code" and paste it into Notes or an email to yourself.' : `Backup saved as ${name}. Keep it in Files, Drive or an email to yourself.`);
    } catch {
      backupMsg('This browser blocked the download. Use "Copy backup code" instead.');
    }
    markBackedUp();
  }
  async function copyCode() {
    let code = backupCode(makeBackup(state, (/* @__PURE__ */ new Date()).toISOString())), out = $("backup-code-out"), copied = !1;
    try {
      await navigator.clipboard.writeText(code), copied = !0;
    } catch {
    }
    out.value = code, out.hidden = copied, copied || (out.focus(), out.select()), backupMsg(copied ? "Backup code copied. Paste it into Notes or an email to yourself." : "Copy this code (select all, then Copy) and paste it into Notes or an email to yourself."), markBackedUp();
  }
  var pending = null;
  function showRestore(text) {
    let r = parseBackup(text);
    if ($("restore-confirm").hidden = !0, $("restore-err").hidden = !0, pending = null, !r.ok) {
      $("restore-err").textContent = r.reason, $("restore-err").hidden = !1;
      return;
    }
    pending = r.backup;
    let made = new Date(r.backup.createdAt), madeLocal = Number.isNaN(made.getTime()) ? "" : `${made.getFullYear()}-${pad(made.getMonth() + 1)}-${pad(made.getDate())}`;
    $("restore-summary").textContent = `${madeLocal ? `Backup from ${nice2(madeLocal)}
` : ""}${r.summary.lines.join(`
`)}`;
    let cur = summarize2(state);
    $("restore-current").textContent = cur.plan ? `This replaces the plan on this device now (${cur.lines[0].replace("Plan: ", "")}, ${cur.ticked} ticked). A safety copy of it is kept on this device.` : "This replaces the saved choices on this device. A safety copy is kept on this device.", $("restore-confirm").hidden = !1, $("restore-confirm").scrollIntoView({ block: "nearest" });
  }
  function bindMoney(id, key) {
    let i = $(id);
    i.value = state[key], i.addEventListener("input", () => {
      state[key] = i.value, update();
    });
  }
  function presetFrom(q) {
    if (!q.has("pop") && !q.has("age") && !q.has("level")) return null;
    let pop2 = q.get("pop") ?? state.pop, band = q.get("age") ?? state.band;
    if (!pops2.some((p) => p.id === pop2) || !BANDS.some((b) => b.id === band)) return null;
    let grid = gridFor(pop2, band).filter((g) => g.publishable), want = q.get("level") ?? state.level, level = grid.some((g) => String(g.p) === want) ? want : !q.has("level") && grid.some((g) => g.p === 0.5) ? "0.5" : null;
    return level === null ? null : $("lock").hidden ? (state.path = "goal", state.mode = "bench", state.pop = pop2, state.band = band, state.level = level, "applied") : "kept";
  }
  function showPreset(result) {
    let note = $("preset-note");
    if (result === "applied") {
      update();
      let pop2 = pops2.find((p) => p.id === state.pop).label, band = BANDS.find((b) => b.id === state.band).label.toLowerCase();
      note.textContent = `Set: ${pop2}, ${band}, ${shortLabel(Number(state.level)).toLowerCase()}. Change anything below: your balance, household, age, level or timeline.`;
    } else
      note.textContent = 'You have a plan in progress with ticked deposits, so we kept it. To try another benchmark, use "Edit my plan" in Track it.';
    note.hidden = !1, $("target-card").scrollIntoView({ block: "start" });
  }
  function markShortcuts() {
    document.querySelectorAll("a[data-pop], a[data-age]").forEach((a) => {
      state.mode === "bench" && state.path !== null && (a.dataset.pop ? a.dataset.pop === state.pop : a.dataset.age === state.band) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    });
    let how = document.getElementById("how");
    how && (how.hidden = state.path !== null), document.querySelectorAll('a[href="#how"]').forEach((a) => {
      a.hidden = state.path !== null;
    });
  }
  function init() {
    bindMoney("balance", "balance"), bindMoney("target", "target"), bindMoney("afford", "afford"), $("mode-bench").addEventListener("click", () => {
      state.mode = "bench", update();
    }), $("mode-custom").addEventListener("click", () => {
      state.mode = "custom", update();
    }), $("population").addEventListener("change", (e) => {
      state.pop = e.target.value, update();
    }), $("band").addEventListener("change", (e) => {
      state.band = e.target.value, update();
    }), $("level").addEventListener("change", (e) => {
      state.level = e.target.value, update();
    });
    let start = $("start");
    start.value = state.start, start.addEventListener("change", () => {
      state.start = start.value || defaultStart(), update();
    });
    let startA = $("start-a");
    startA.value = state.start, startA.addEventListener("change", () => {
      state.start = startA.value || defaultStart(), update();
    }), $("path-goal").addEventListener("click", () => {
      state.path = "goal", update(), $("where").scrollIntoView({ behavior: "smooth", block: "start" });
    }), $("path-afford").addEventListener("click", () => {
      state.path = "afford", update(), $("where").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    let len = $("len");
    len.value = state.len, len.addEventListener("input", () => {
      state.len = len.value, update();
    });
    let unit = $("unit");
    unit.value = state.unit, unit.addEventListener("change", () => {
      state.unit = unit.value, update();
    });
    let ar = $("afford-rhythm");
    ar.value = state.affordRhythm, ar.addEventListener("change", () => {
      state.affordRhythm = ar.value, update();
    }), $("track").addEventListener("change", (e) => {
      state.track = e.target.value, update();
    }), $("edit-plan").addEventListener("click", () => {
      let p = activePlan(), n = p?.ticks.length ?? 0, saved = p ? tickedTotal(p) : 0;
      $("confirm-msg").textContent = `Editing your plan clears the ${n} ticked deposit${n === 1 ? "" : "s"} on it (your inputs stay). Carry your savings forward to keep the ${usd(saved)} you've recorded: your new starting balance becomes ${money3((p?.balanceCents ?? 0) + saved)}, starting ${nice2(defaultStart())}. Print your plan first if you want a record.`, $("confirm").hidden = !1;
    }), $("carry-yes").addEventListener("click", () => {
      $("confirm").hidden = !0, carryForward(state, ctx()) && ($("balance").value = state.balance, $("start").value = state.start, $("start-a").value = state.start), update(), $("where").scrollIntoView({ block: "start" });
    }), $("confirm-no").addEventListener("click", () => {
      $("confirm").hidden = !0;
    }), $("confirm-yes").addEventListener("click", () => {
      let p = activePlan();
      p && (putPlan({ ...p, status: "archived", archivedAt: (/* @__PURE__ */ new Date()).toISOString(), archivedReason: "cleared" }), state.ticks && typeof state.ticks == "object" && delete state.ticks[p.legacySig], state.activePlanId = null), $("confirm").hidden = !0, update();
    }), $("print").addEventListener("click", () => {
      try {
        window.print();
      } catch {
        $("inapp").hidden = !1;
      }
    }), $("inapp").hidden = !/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|GSA\//i.test(navigator.userAgent), $("clear").addEventListener("click", () => {
      $("clear-confirm").hidden = !1;
    }), $("clear-no").addEventListener("click", () => {
      $("clear-confirm").hidden = !0;
    }), $("clear-yes").addEventListener("click", () => {
      $("clear-confirm").hidden = !0;
      try {
        store.remove("main"), store.remove("beforeRestore");
      } catch {
      }
      for (let k of Object.keys(state)) delete state[k];
      Object.assign(state, base()), ["balance", "target", "afford"].forEach((id) => {
        $(id).value = "";
      }), start.value = state.start, len.value = state.len, unit.value = state.unit, ar.value = state.affordRhythm, update();
    }), $("backup-save").addEventListener("click", saveBackup), $("row-backup-save").addEventListener("click", saveBackup), $("nudge-save").addEventListener("click", saveBackup), $("backup-copy").addEventListener("click", () => {
      copyCode();
    }), $("nudge-later").addEventListener("click", () => {
      state.backupInfo = { ...state.backupInfo ?? {}, dismissedAt: state.backupInfo?.sinceLast ?? 0, dismissedOn: (/* @__PURE__ */ new Date()).toISOString() }, save(), updateNudge();
    });
    let file = $("restore-file");
    file.addEventListener("change", () => {
      let f = file.files && file.files[0];
      if (!f) return;
      if (f.size > 512 * 1024) {
        $("restore-confirm").hidden = !0, pending = null, $("restore-err").textContent = "That file is too big to be a Savings Blueprint backup.", $("restore-err").hidden = !1, file.value = "";
        return;
      }
      let rd = new FileReader();
      rd.onload = () => {
        showRestore(String(rd.result ?? "")), file.value = "";
      }, rd.onerror = () => {
        $("restore-err").textContent = "That file couldn't be read.", $("restore-err").hidden = !1, file.value = "";
      }, rd.readAsText(f);
    }), $("restore-check").addEventListener("click", () => showRestore($("restore-code").value)), $("restore-no").addEventListener("click", () => {
      pending = null, $("restore-confirm").hidden = !0;
    }), $("restore-yes").addEventListener("click", () => {
      if (pending)
        try {
          let prev = store.get("main");
          prev && store.set("beforeRestore", prev);
          let data = reconcile(JSON.parse(JSON.stringify(pending.data)), ctx()).s;
          data.backupInfo = { lastAt: pending.createdAt, sinceLast: 0, dismissedAt: 0 }, writeLegacy(data), store.set("main", JSON.stringify(data)), location.reload();
        } catch {
          $("restore-err").textContent = "This browser isn't letting the page save data (private mode?), so the backup couldn't be restored here.", $("restore-err").hidden = !1;
        }
    }), update();
    let q = null;
    try {
      q = new URLSearchParams(location.search);
    } catch {
    }
    if (q && (q.has("pop") || q.has("age") || q.has("level"))) {
      try {
        history.replaceState(null, "", location.pathname + location.hash);
      } catch {
      }
      let r = presetFrom(q);
      r && showPreset(r);
    }
    document.querySelectorAll("a.shortcut").forEach((a) => a.addEventListener("click", (e) => {
      let r = presetFrom(new URLSearchParams((a.getAttribute("href") ?? "").replace(/^[^?]*\?/, "")));
      r && (e.preventDefault(), showPreset(r));
    }));
  }
  init();
})();
