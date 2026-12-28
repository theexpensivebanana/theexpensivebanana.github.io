"use strict";
(() => {
  // src/finance/planner.ts
  var MAX_MONTHS = 60;
  var PER_YEAR = { weekly: 52, biweekly: 26, monthly: 12 };
  var DAY = 864e5;
  var parse = (iso2) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso2);
    if (!m) throw new Error(`bad date ${iso2}`);
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new Error(`bad date ${iso2}`);
    return d;
  };
  var iso = (d) => d.toISOString().slice(0, 10);
  var addDays = (s, n) => iso(new Date(parse(s).getTime() + n * DAY));
  var addMonths = (s, n) => {
    const d = parse(s);
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return iso(new Date(Date.UTC(y, m, Math.min(day, last))));
  };
  var depositCount = (rhythm, months2) => {
    if (!Number.isInteger(months2) || months2 < 1 || months2 > MAX_MONTHS) throw new Error(`months ${months2} outside 1\u2013${MAX_MONTHS}`);
    return rhythm === "monthly" ? months2 : Math.floor(PER_YEAR[rhythm] * months2 / 12);
  };
  var depositDate = (start, rhythm, k) => rhythm === "weekly" ? addDays(start, 7 * k) : rhythm === "biweekly" ? addDays(start, 14 * k) : addMonths(start, k);
  var schedule = (start, rhythm, count, perCents, gapCents, balanceCents) => {
    const rows = [];
    let cum = 0;
    for (let k = 0; k < count && cum < gapCents; k++) {
      const deposit = k === count - 1 ? gapCents - cum : Math.min(perCents, gapCents - cum);
      cum += deposit;
      rows.push({ k, date: depositDate(start, rhythm, k), depositCents: deposit, cumulativeCents: cum, balanceCents: balanceCents + cum });
    }
    return rows;
  };
  var planFor = ({ start, months: months2, rhythm, balanceCents, targetCents: targetCents2 }) => {
    const gapCents = Math.max(0, targetCents2 - balanceCents);
    const count = depositCount(rhythm, months2);
    if (gapCents === 0) return { gapCents, count, perCents: 0, rows: [], endDate: start, alreadyThere: true };
    const perCents = Math.ceil(gapCents / count - 1e-9);
    const rows = schedule(start, rhythm, count, perCents, gapCents, balanceCents);
    return { gapCents, count, perCents, rows, endDate: rows[rows.length - 1].date, alreadyThere: false };
  };
  var MAX_REVERSE_YEARS = 10;
  var reverseFor = ({ start, rhythm, amountCents, balanceCents, targetCents: targetCents2 }) => {
    const gapCents = Math.max(0, targetCents2 - balanceCents);
    if (gapCents === 0) return { gapCents, count: 0, endDate: start, rows: [], tooLong: false, alreadyThere: true, months: 0 };
    if (!(amountCents > 0)) return null;
    const count = Math.ceil(gapCents / amountCents - 1e-9);
    const tooLong = count > PER_YEAR[rhythm] * MAX_REVERSE_YEARS;
    if (tooLong) return { gapCents, count, endDate: null, rows: [], tooLong, alreadyThere: false, months: null };
    const rows = schedule(start, rhythm, count, amountCents, gapCents, balanceCents);
    const endDate = rows[rows.length - 1].date;
    return { gapCents, count, endDate, rows, tooLong, alreadyThere: false, months: monthsBetween(start, endDate) };
  };
  var monthsBetween = (a, b) => {
    const x = parse(a), y = parse(b);
    let m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth());
    if (y.getUTCDate() > x.getUTCDate()) m += 1;
    return Math.max(0, m);
  };
  var durationLabel = (months2) => {
    const y = Math.floor(months2 / 12), m = months2 % 12;
    const ys = y === 0 ? "" : y === 1 ? "1 year" : `${y} years`;
    const ms = m === 0 ? "" : m === 1 ? "1 month" : `${m} months`;
    return [ys, ms].filter(Boolean).join(" ") || "0 months";
  };
  var MILESTONES = [0.25, 0.5, 0.75, 1];
  var milestones = (rows, gapCents, shares = MILESTONES) => shares.map((share) => {
    const goal = Math.ceil(gapCents * share - 1e-9);
    const hit = rows.find((r) => r.cumulativeCents >= goal) ?? null;
    return { share, amountCents: goal, date: hit?.date ?? null, k: hit?.k ?? null };
  });
  var progressOf = (rows, ticked, gapCents) => {
    const savedCents = rows.filter((r) => ticked.has(r.date)).reduce((s, r) => s + r.depositCents, 0);
    return { savedCents, share: gapCents === 0 ? 1 : Math.min(1, savedCents / gapCents) };
  };
  var byMonth = (rows) => {
    const out = [];
    for (const r of rows) {
      const ym = r.date.slice(0, 7);
      if (!out.length || out[out.length - 1].ym !== ym) out.push({ ym, deposits: [] });
      out[out.length - 1].deposits.push(r);
    }
    return out;
  };
  var parseDollars = (s) => {
    const t = s.replace(/[$,\s]/g, "");
    if (t === "" || !/^\d*\.?\d{0,2}$/.test(t) || t === ".") return null;
    const v = Number(t);
    if (!Number.isFinite(v) || v < 0 || v > 1e9) return null;
    return Math.round(v * 100);
  };

  // src/finance/savingsChallenge.ts
  var YEAR = 2027;
  var DAY_MS = 864e5;
  var jan1 = (year) => Date.UTC(year, 0, 1);
  var daysInYear = (year) => Math.round((jan1(year + 1) - jan1(year)) / DAY_MS);
  var monthOf = (day, year = YEAR) => new Date(jan1(year) + day * DAY_MS).getUTCMonth();
  var isoDate = (day, year = YEAR) => new Date(jan1(year) + day * DAY_MS).toISOString().slice(0, 10);
  var DAYS_2027 = daysInYear(YEAR);
  var WEEKS_2027 = Math.floor(DAYS_2027 / 7);
  var SPARE_DAYS_2027 = DAYS_2027 - WEEKS_2027 * 7;
  var toCents = (dollars) => Math.round(dollars * 100);
  var weeklyLadder = ({ id, label, start = 1, step = 1, weeks = WEEKS_2027, order = "up" }) => {
    const amounts = Array.from({ length: weeks }, (_, w) => toCents(start) + w * toCents(step));
    if (order === "down") amounts.reverse();
    return { id, label, deposits: amounts.map((cents, w) => ({ day: w * 7, cents })) };
  };
  var flatWeekly = ({ id, label, amount, weeks = WEEKS_2027 }) => ({ id, label, deposits: Array.from({ length: weeks }, (_, w) => ({ day: w * 7, cents: toCents(amount) })) });
  var flatDaily = ({ id, label, amount, days = DAYS_2027 }) => ({ id, label, deposits: Array.from({ length: days }, (_, d) => ({ day: d, cents: toCents(amount) })) });
  var dailyLadder = ({ id, label, step = 0.01, days = DAYS_2027, order = "up" }) => {
    const amounts = Array.from({ length: days }, (_, d) => (d + 1) * toCents(step));
    if (order === "down") amounts.reverse();
    return { id, label, deposits: amounts.map((cents, d) => ({ day: d, cents })) };
  };
  var FIRST_PAYDAY_2027 = 7;
  var PAYCHECKS_PER_YEAR = 26;
  var paydays = (first = FIRST_PAYDAY_2027, count = PAYCHECKS_PER_YEAR) => Array.from({ length: count }, (_, k) => first + 14 * k);
  var perPaycheck = ({ id, label, amount, first = FIRST_PAYDAY_2027, count = PAYCHECKS_PER_YEAR }) => ({ id, label, deposits: paydays(first, count).map((day) => ({ day, cents: toCents(amount) })) });
  var paycheckPairs52 = ({ id, label, first = FIRST_PAYDAY_2027, order = "up" }) => {
    const amounts = Array.from({ length: PAYCHECKS_PER_YEAR }, (_, k) => toCents(2 * k + 1) + toCents(2 * k + 2));
    if (order === "down") amounts.reverse();
    return { id, label, deposits: paydays(first).map((day, k) => ({ day, cents: amounts[k] })) };
  };
  var squares = ({ id, label, n, order = "up", days = DAYS_2027 }) => {
    const amounts = Array.from({ length: n }, (_, i) => toCents(i + 1));
    if (order === "down") amounts.reverse();
    return { id, label, deposits: amounts.map((cents, i) => ({ day: Math.floor(i * days / n), cents })) };
  };
  var envelopes100Days = ({ id, label, order = "up" }) => {
    const amounts = Array.from({ length: 100 }, (_, i) => toCents(i + 1));
    if (order === "down") amounts.reverse();
    return { id, label, deposits: amounts.map((cents, d) => ({ day: d, cents })) };
  };
  var summarize = (c, year = YEAR) => {
    const days = daysInYear(year);
    for (const d of c.deposits) {
      if (!Number.isInteger(d.cents) || d.cents < 0) throw new Error(`${c.id}: bad deposit ${d.cents}`);
      if (d.day < 0 || d.day >= days) throw new Error(`${c.id}: deposit day ${d.day} outside ${year}`);
    }
    const byDay = new Array(days).fill(0);
    for (const d of c.deposits) byDay[d.day] += d.cents;
    const totalCents = byDay.reduce((a, b) => a + b, 0);
    let peakDepositCents = -1, peakDepositDay = 0;
    for (const d of c.deposits) if (d.cents > peakDepositCents) {
      peakDepositCents = d.cents;
      peakDepositDay = d.day;
    }
    let peakWeekCents = -1, peakWeekStartDay = 0;
    for (let s = 0; s + 7 <= days; s++) {
      let w = 0;
      for (let k = s; k < s + 7; k++) w += byDay[k];
      if (w > peakWeekCents) {
        peakWeekCents = w;
        peakWeekStartDay = s;
      }
    }
    const monthlyCents = new Array(12).fill(0);
    byDay.forEach((cents, day) => {
      monthlyCents[monthOf(day, year)] += cents;
    });
    let peakMonth = 0;
    monthlyCents.forEach((m, i) => {
      if (m > monthlyCents[peakMonth]) peakMonth = i;
    });
    return {
      id: c.id,
      label: c.label,
      count: c.deposits.length,
      totalCents,
      perDay: totalCents / 100 / days,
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
  var usd = (cents, { whole = false } = {}) => {
    const c = Math.round(cents);
    const s = (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
  };
  var FRONT_LOADED = {
    squares50: squares({ id: "squares50down", label: "50-square, largest first", n: 50, order: "down" }),
    squares100: squares({ id: "squares100down", label: "100-square, largest first", n: 100, order: "down" }),
    squares200: squares({ id: "squares200down", label: "200-square, largest first", n: 200, order: "down" }),
    pairs52: paycheckPairs52({ id: "pairs52down", label: "26-paycheck 52-week, largest first", order: "down" }),
    pennyDaily: dailyLadder({ id: "pennyDailyDown", label: "Penny-a-day ladder, reversed", order: "down" }),
    envelopes100days: envelopes100Days({ id: "envelopes100daysDown", label: "100 envelopes in 100 days, largest first", order: "down" })
  };
  var SUMMARIES = Object.fromEntries(Object.entries(CHALLENGES).map(([k, c]) => [k, summarize(c)]));
  var FRONT_SUMMARIES = Object.fromEntries(Object.entries(FRONT_LOADED).map(([k, c]) => [k, summarize(c)]));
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
  };
  var BENCHMARKS = [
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": false,
          "0.99": false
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
          "0.1": false,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": false,
          "0.95": false,
          "0.99": false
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
          "0.1": false,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": false,
          "0.95": false,
          "0.99": false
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
          "0.1": false,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": false,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": false,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": false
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
          "0.1": true,
          "0.15": true,
          "0.2": true,
          "0.25": true,
          "0.3": true,
          "0.35": true,
          "0.4": true,
          "0.45": true,
          "0.5": true,
          "0.55": true,
          "0.6": true,
          "0.65": true,
          "0.7": true,
          "0.75": true,
          "0.8": true,
          "0.85": true,
          "0.9": true,
          "0.95": true,
          "0.99": true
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
  var displayRound = (dollars) => dollars < 1e4 ? Math.round(dollars / 100) * 100 : Math.round(dollars / 1e3) * 1e3;
  var cell = (id) => {
    const c = scf2025_results_default.cells.find((x) => x.id === id);
    if (!c) throw new Error(`SCF cell ${id} missing`);
    return c;
  };
  var isPub = (c, p) => {
    const pub = c.pub;
    if (pub && String(p) in pub) return pub[String(p)] === true;
    return c.publish === "all" || c.publish === "P50-P80 only" && p <= 0.8;
  };
  var BANDS = [
    { id: "all", label: "All ages" },
    { id: "under35", label: "Under 35" },
    { id: "35to44", label: "35\u201344" },
    { id: "45to54", label: "45\u201354" },
    { id: "55to64", label: "55\u201364" },
    { id: "65plus", label: "65 and older" }
  ];
  var PREFIX = { onePerson: "one-person", unpartnered: "unpartnered", allFamilies: "all" };
  var gridFor = (pop2, band) => {
    const c = scf2025_results_default.cells.find((x) => x.id === (band === "all" ? PREFIX[pop2] : `${PREFIX[pop2]}-${band}`));
    if (!c) return [];
    return Object.entries(c.pct).map(([k, exact]) => ({ p: Number(k), exact, amount: displayRound(exact), publishable: isPub(c, Number(k)) })).sort((a, b) => a.p - b.p);
  };
  var nFor = (pop2, band) => scf2025_results_default.cells.find((x) => x.id === (band === "all" ? PREFIX[pop2] : `${PREFIX[pop2]}-${band}`))?.n ?? null;
  var percentileLabel = (p) => {
    const k = Math.round(p * 100);
    const nth = `${k}${k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"} percentile`;
    return k === 50 ? `The middle (${nth})` : k > 50 ? `Top ${100 - k}% (${nth})` : nth.charAt(0).toUpperCase() + nth.slice(1);
  };
  var LEVELS = [["p50", "The middle", 0.5], ["p75", "Top 25%", 0.75], ["p90", "Top 10%", 0.9], ["p95", "Top 5%", 0.95]];
  var levelsOf = (c) => LEVELS.map(([id, label, share]) => {
    const exact = c.pct[String(share)];
    const ok = isPub(c, share);
    return { id, label, share, exact, amount: ok ? displayRound(exact) : null };
  });
  var pop = (id, label, definition, all, u35) => ({
    id,
    label,
    definition,
    n: cell(all).n,
    levels: levelsOf(cell(all)),
    under35: { n: cell(u35).n, levels: levelsOf(cell(u35)), publishable: levelsOf(cell(u35)).every((l) => l.amount !== null) }
  });
  var SCF2025_BENCHMARKS = {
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

  // src/blueprint/app.ts
  var KEY = "teb-blueprint-v2-preview";
  var $ = (id) => document.getElementById(id);
  var money = (c) => usd(c, { whole: true });
  var pad = (n) => String(n).padStart(2, "0");
  var todayIso = () => {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  var defaultStart = () => todayIso() < "2027-01-01" ? "2027-01-01" : todayIso();
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var nice = (iso2) => `${MONTHS[Number(iso2.slice(5, 7)) - 1]} ${Number(iso2.slice(8))}, ${iso2.slice(0, 4)}`;
  var RLABEL = { weekly: "a week", biweekly: "every 2 weeks", monthly: "a month" };
  var storageOk = true;
  var base = () => ({ path: null, balance: "", mode: "bench", pop: "onePerson", band: "all", level: "0.5", target: "", start: defaultStart(), len: "1", unit: "years", afford: "", affordRhythm: "weekly", track: "weekly", ticks: {} });
  var load = () => {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? { ...base(), ...JSON.parse(raw) } : base();
    } catch {
      storageOk = false;
      return base();
    }
  };
  var save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      storageOk = false;
    }
  };
  var state = load();
  var pops = SCF2025_BENCHMARKS.populations;
  var el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== void 0) e.textContent = text;
    return e;
  };
  var shortLabel = (p) => percentileLabel(p).replace(/ \(.*\)$/, "");
  var bandsWithData = (pop2) => BANDS.filter((b) => gridFor(pop2, b.id).some((g) => g.publishable));
  var pubGrid = () => gridFor(state.pop, state.band).filter((g) => g.publishable);
  function fillSelects() {
    const ps = $("population");
    if (!ps.options.length) pops.forEach((p) => ps.add(new Option(p.label, p.id)));
    ps.value = state.pop;
    const bs = $("band");
    const bands = bandsWithData(state.pop);
    if (!bands.some((b) => b.id === state.band)) state.band = "all";
    bs.replaceChildren();
    bands.forEach((b) => bs.add(new Option(`${b.label} \xB7 ${nFor(state.pop, b.id)} surveyed`, b.id)));
    bs.value = state.band;
    const ls = $("level");
    const grid = pubGrid().slice().reverse();
    if (!grid.some((g) => String(g.p) === state.level)) state.level = String(grid.find((g) => g.p === 0.5)?.p ?? grid[0]?.p ?? "");
    ls.replaceChildren();
    grid.forEach((g) => ls.add(new Option(`${shortLabel(g.p)} \xB7 about ${money(g.amount * 100)}`, String(g.p))));
    ls.value = state.level;
    const pop2 = pops.find((p) => p.id === state.pop);
    $("bench-def").textContent = `${pop2.definition.replace(/ \(SCF[^)]*\)/, "")}${state.band === "all" ? "" : ` Age of the household head: ${BANDS.find((b) => b.id === state.band).label}.`} Bank balances (checking, savings, money market and similar accounts) in the 2025 survey: a 2025 snapshot, not a prediction. Levels with too few households aren't shown.`;
  }
  function targetCents() {
    if (state.mode === "custom") return parseDollars(state.target);
    const g = pubGrid().find((x) => String(x.p) === state.level);
    return g ? g.amount * 100 : null;
  }
  function months() {
    const n = Number(state.len);
    if (!Number.isInteger(n) || n < 1) return null;
    const m = state.unit === "years" ? n * 12 : n;
    return m >= 1 && m <= MAX_MONTHS ? m : null;
  }
  function renderStanding(balanceCents) {
    const grid = gridFor(state.pop, state.band).filter((g) => g.publishable);
    const below = grid.filter((g) => g.amount * 100 <= balanceCents).pop();
    const pop2 = pops.find((p) => p.id === state.pop);
    $("standing").textContent = balanceCents > 0 && below ? `Compared with the 2025 survey, your balance is at or above the ${Math.round(below.p * 100)}th-percentile benchmark for ${pop2.label.toLowerCase()}, ${BANDS.find((b) => b.id === state.band).label.toLowerCase()} (about ${money(below.amount * 100)}). That's a 2025 snapshot, not your ranking today or in the future.` : "";
  }
  function renderTable() {
    const wrap = $("bench-table");
    wrap.replaceChildren();
    const pop2 = pops.find((p) => p.id === state.pop);
    const t = el("table");
    const cap = el("caption", void 0, `${pop2.label}, ${BANDS.find((b) => b.id === state.band).label.toLowerCase()} \xB7 2025 survey benchmarks`);
    t.append(cap);
    const h = t.insertRow();
    ["Level", "About"].forEach((x) => {
      const th = el("th", void 0, x);
      h.append(th);
    });
    pubGrid().slice().reverse().forEach((g) => {
      const r = t.insertRow();
      r.insertCell().textContent = percentileLabel(g.p);
      r.insertCell().textContent = money(g.amount * 100);
    });
    wrap.append(t);
  }
  var LOCKABLE = ["choose", "where", "afford-card", "target-card", "timeline-card"];
  function layout(hasPlan, locked) {
    const p = state.path;
    $("path-goal").setAttribute("aria-pressed", String(p === "goal"));
    $("path-afford").setAttribute("aria-pressed", String(p === "afford"));
    $("choose").classList.toggle("done", p !== null);
    let n = 0;
    document.querySelectorAll("section[data-path]").forEach((sec) => {
      const want = sec.dataset.path;
      sec.hidden = p === null || !(want === "both" || want === p) || sec.hasAttribute("data-needs-plan") && !hasPlan;
      const step = sec.querySelector(".step");
      if (!sec.hidden && step) step.textContent = String(++n);
    });
    $("target-title").textContent = p === "afford" ? "What are you saving toward?" : "Your goal";
    $("start-a").value = state.start;
    $("start").value = state.start;
    $("plan-missing").hidden = hasPlan || p !== "goal";
    LOCKABLE.forEach((id) => {
      const sec = $(id);
      sec.classList.toggle("locked", locked);
      sec.querySelectorAll("input, select, button").forEach((c) => {
        c.disabled = locked;
      });
    });
    $("track").disabled = locked;
    $("lock").hidden = !locked;
  }
  var currentSig = "";
  var finish = (hasPlan, locked = false) => {
    layout(hasPlan, locked);
    markShortcuts();
    save();
  };
  function update() {
    $("track").replaceChildren();
    $("next").textContent = "";
    const bal = parseDollars(state.balance || "0");
    $("balance-err").hidden = bal !== null;
    const balanceCents = bal ?? 0;
    $("mode-bench").setAttribute("aria-checked", String(state.mode === "bench"));
    $("mode-custom").setAttribute("aria-checked", String(state.mode === "custom"));
    $("bench").hidden = state.mode !== "bench";
    $("custom").hidden = state.mode !== "custom";
    fillSelects();
    renderStanding(balanceCents);
    renderTable();
    const tgt = targetCents();
    $("target-err").hidden = state.mode !== "custom" || state.target === "" || tgt !== null;
    const m = months();
    $("len-err").hidden = m !== null;
    const g = state.mode === "bench" ? pubGrid().find((x) => String(x.p) === state.level) : void 0;
    const popLabel = pops.find((p) => p.id === state.pop).label.toLowerCase();
    const bandLabel = BANDS.find((b) => b.id === state.band).label.toLowerCase();
    $("target-line").textContent = tgt === null ? "" : g ? `Target: ${money(tgt)} \xB7 ${percentileLabel(g.p).toLowerCase()} for ${popLabel}, ${bandLabel} (2025 survey)` : `Target: ${money(tgt)}`;
    const amounts = $("amounts");
    amounts.replaceChildren();
    const ticks = $("ticks");
    ticks.replaceChildren();
    const miles = $("miles");
    miles.replaceChildren();
    const area = $("print-area");
    area.replaceChildren();
    $("afford-out").textContent = "";
    $("fill").style.width = "0";
    $("progress").textContent = "";
    $("storage-note").hidden = storageOk;
    const start = state.start || defaultStart();
    const affordCents = parseDollars(state.afford || "");
    $("afford-compare").textContent = "";
    if (state.path === "afford") {
      if (tgt === null || bal === null || !affordCents) {
        $("afford-out").textContent = "Enter what you can save and pick what you are saving toward.";
        finish(false);
        return;
      }
      if (tgt <= balanceCents) {
        $("afford-out").textContent = `You're already at ${money(tgt)} or more. Pick a higher target.`;
        finish(false);
        return;
      }
    } else if (tgt === null || bal === null || m === null) {
      $("gap").textContent = "";
      finish(false);
      return;
    }
    if (state.path === "goal" && tgt <= balanceCents) {
      $("gap").textContent = `You're already at ${money(tgt)} or more. Pick a higher target.`;
      finish(false);
      return;
    }
    const months_ = m ?? 12;
    const plans = ["weekly", "biweekly", "monthly"].map((r) => ({ r, p: planFor({ start, months: months_, rhythm: r, balanceCents, targetCents: tgt }) }));
    $("gap").textContent = `New savings needed: ${money(plans[0].p.gapCents)} (from ${money(balanceCents)} to ${money(tgt)}) in ${durationLabel(months_)}.`;
    plans.forEach(({ r, p }) => {
      const box = el("div", "amt-box");
      box.append(el("b", void 0, usd(p.perCents)), el("span", void 0, RLABEL[r]), el("small", void 0, `${p.count} deposits \xB7 done ${nice(p.endDate)}`));
      amounts.append(box);
    });
    const rev = affordCents ? reverseFor({ start, rhythm: state.affordRhythm, amountCents: affordCents, balanceCents, targetCents: tgt }) : null;
    if (rev && !rev.alreadyThere) {
      $("afford-out").textContent = rev.tooLong ? `At ${usd(affordCents)} ${RLABEL[state.affordRhythm]}, it would take more than 10 years. Try a nearer target or a bigger amount.` : `At ${usd(affordCents)} ${RLABEL[state.affordRhythm]}, you'd reach ${money(tgt)} on ${nice(rev.endDate)}: ${rev.count} deposits, about ${durationLabel(Math.max(1, rev.months))} from your start.`;
      const oneYear = planFor({ start, months: 12, rhythm: state.affordRhythm, balanceCents, targetCents: tgt });
      $("afford-compare").textContent = `To get there in 1 year instead: ${usd(oneYear.perCents)} ${RLABEL[state.affordRhythm]}. In 3 years: ${usd(planFor({ start, months: 36, rhythm: state.affordRhythm, balanceCents, targetCents: tgt }).perCents)} ${RLABEL[state.affordRhythm]}.`;
    }
    const tracks = state.path === "goal" ? plans.map(({ r, p }) => ({ id: r, label: `${usd(p.perCents)} ${RLABEL[r]} (${durationLabel(months_)})`, rows: p.rows })) : rev && !rev.tooLong && !rev.alreadyThere ? [{ id: "afford", label: `My amount: ${usd(affordCents)} ${RLABEL[state.affordRhythm]}`, rows: rev.rows }] : [];
    if (!tracks.length || state.path === null) {
      finish(false);
      return;
    }
    const ts = $("track");
    ts.replaceChildren();
    tracks.forEach((t) => ts.add(new Option(t.label, t.id)));
    if (!tracks.some((t) => t.id === state.track)) state.track = tracks[0].id;
    ts.value = state.track;
    const tr = tracks.find((t) => t.id === state.track);
    const gapCents = tgt - balanceCents;
    currentSig = JSON.stringify([state.path, tr.id, balanceCents, tgt, start, tr.rows.length, tr.rows[0]?.depositCents]);
    if (!state.ticks[currentSig] && Array.isArray(state.ticks[tr.id])) {
      state.ticks[currentSig] = state.ticks[tr.id];
      delete state.ticks[tr.id];
    }
    const ticked = new Set(state.ticks[currentSig] ?? []);
    const locked = ticked.size > 0;
    const nextRow = tr.rows.find((r) => !ticked.has(r.date));
    $("next").textContent = nextRow ? `Next deposit: ${nice(nextRow.date)} \xB7 save ${usd(nextRow.depositCents)}` : "Every deposit is ticked. Goal reached!";
    $("lock-msg").textContent = `Tracking in progress: ${ticked.size} deposit${ticked.size === 1 ? "" : "s"} ticked. Your plan is locked so your progress stays accurate.`;
    const prog = progressOf(tr.rows, ticked, gapCents);
    $("fill").style.width = `${(prog.share * 100).toFixed(1)}%`;
    $("progress").textContent = `Saved so far: ${usd(prog.savedCents)} of ${money(gapCents)} (${Math.floor(prog.share * 100)}%). Balance if all ticked deposits are in: ${money(balanceCents + prog.savedCents)}.`;
    const ms = milestones(tr.rows, gapCents);
    ms.forEach((x) => {
      const li = el("li", prog.savedCents >= x.amountCents ? "done" : void 0);
      li.append(el("b", void 0, `${Math.round(x.share * 100)}% \xB7 ${money(balanceCents + x.amountCents)}`), el("span", void 0, prog.savedCents >= x.amountCents ? "Reached \u2713" : x.date ? `On plan: ${nice(x.date)}` : ""));
      miles.append(li);
    });
    tr.rows.forEach((row) => {
      const li = el("li");
      const lab = el("label");
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = ticked.has(row.date);
      cb.addEventListener("change", () => {
        const set = new Set(state.ticks[currentSig] ?? []);
        if (cb.checked) set.add(row.date);
        else set.delete(row.date);
        if (set.size) state.ticks[currentSig] = Array.from(set);
        else delete state.ticks[currentSig];
        update();
      });
      lab.append(cb, el("span", void 0, `${nice(row.date)} \xB7 save ${usd(row.depositCents)}`), el("span", "run", `\u2192 ${money(row.balanceCents)}`));
      li.append(lab);
      ticks.append(li);
    });
    const head = el("div", "cal-head");
    head.append(el("span", void 0, `My plan: ${money(balanceCents)} \u2192 ${money(tgt)}`), el("span", void 0, tr.label));
    const sum = el("div", "p-sum");
    [
      ["Starting balance", money(balanceCents)],
      ["Target", money(tgt)],
      ["To save", money(gapCents)],
      ["Deposit", `${usd(tr.rows[0]?.depositCents ?? 0)} ${tr.id === "afford" ? RLABEL[state.affordRhythm] : RLABEL[tr.id]}`],
      ["Deposits", String(tr.rows.length)],
      ["Target date", nice(tr.rows[tr.rows.length - 1].date)]
    ].forEach(([k, v]) => {
      const d = el("div");
      d.append(el("span", void 0, k), el("b", void 0, v));
      sum.append(d);
    });
    const pm = el("div", "p-miles");
    ms.forEach((x) => pm.append(el("span", void 0, `\u2610 ${Math.round(x.share * 100)}%: ${money(balanceCents + x.amountCents)}${x.date ? ` by ${nice(x.date)}` : ""}`)));
    const calMonths = byMonth(tr.rows);
    const grid = el("div", calMonths.length > 12 ? "cal many" : "cal");
    calMonths.forEach((mo) => {
      const box = el("div", "m");
      box.append(el("h3", void 0, `${MONTHS[Number(mo.ym.slice(5)) - 1]} ${mo.ym.slice(0, 4)}`));
      const line = el("div", "ticks-inline");
      mo.deposits.forEach((d) => line.append(el("span", void 0, String(Number(d.date.slice(8))))));
      box.append(line, el("div", "end", `\u2192 ${money(mo.deposits[mo.deposits.length - 1].balanceCents)}`));
      grid.append(box);
    });
    const foot = el("p", "cal-foot", 'Tick each deposit date. "\u2192" = your balance after that month if every deposit is made. Own money set aside; no interest. Benchmarks: Fed SCF 2025 (2025 survey benchmarks, not predictions). Not financial advice. The Expensive Banana Savings Blueprint \xB7 theexpensivebanana.com/blueprint');
    area.append(head, sum, pm, grid, foot);
    finish(true, locked);
  }
  function bindMoney(id, key) {
    const i = $(id);
    i.value = state[key];
    i.addEventListener("input", () => {
      state[key] = i.value;
      update();
    });
  }
  function presetFrom(q) {
    if (!q.has("pop") && !q.has("age") && !q.has("level")) return null;
    const pop2 = q.get("pop") ?? state.pop, band = q.get("age") ?? state.band;
    if (!pops.some((p) => p.id === pop2) || !BANDS.some((b) => b.id === band)) return null;
    const grid = gridFor(pop2, band).filter((g) => g.publishable);
    const want = q.get("level") ?? state.level;
    const level = grid.some((g) => String(g.p) === want) ? want : !q.has("level") && grid.some((g) => g.p === 0.5) ? "0.5" : null;
    if (level === null) return null;
    if (!$("lock").hidden) return "kept";
    state.path = "goal";
    state.mode = "bench";
    state.pop = pop2;
    state.band = band;
    state.level = level;
    return "applied";
  }
  function showPreset(result) {
    const note = $("preset-note");
    if (result === "applied") {
      update();
      const pop2 = pops.find((p) => p.id === state.pop).label;
      const band = BANDS.find((b) => b.id === state.band).label.toLowerCase();
      note.textContent = `Set: ${pop2}, ${band}, ${shortLabel(Number(state.level)).toLowerCase()}. Change anything below: your balance, household, age, level or timeline.`;
    } else {
      note.textContent = 'You have a plan in progress with ticked deposits, so we kept it. To try another benchmark, use "Edit my plan" in Track it.';
    }
    note.hidden = false;
    $("target-card").scrollIntoView({ block: "start" });
  }
  function markShortcuts() {
    document.querySelectorAll("a[data-pop], a[data-age]").forEach((a) => {
      const on = state.mode === "bench" && state.path !== null && (a.dataset.pop ? a.dataset.pop === state.pop : a.dataset.age === state.band);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    const how = document.getElementById("how");
    if (how) how.hidden = state.path !== null;
    document.querySelectorAll('a[href="#how"]').forEach((a) => {
      a.hidden = state.path !== null;
    });
  }
  function init() {
    bindMoney("balance", "balance");
    bindMoney("target", "target");
    bindMoney("afford", "afford");
    $("mode-bench").addEventListener("click", () => {
      state.mode = "bench";
      update();
    });
    $("mode-custom").addEventListener("click", () => {
      state.mode = "custom";
      update();
    });
    $("population").addEventListener("change", (e) => {
      state.pop = e.target.value;
      update();
    });
    $("band").addEventListener("change", (e) => {
      state.band = e.target.value;
      update();
    });
    $("level").addEventListener("change", (e) => {
      state.level = e.target.value;
      update();
    });
    const start = $("start");
    start.value = state.start;
    start.addEventListener("change", () => {
      state.start = start.value || defaultStart();
      update();
    });
    const startA = $("start-a");
    startA.value = state.start;
    startA.addEventListener("change", () => {
      state.start = startA.value || defaultStart();
      update();
    });
    $("path-goal").addEventListener("click", () => {
      state.path = "goal";
      update();
      $("where").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("path-afford").addEventListener("click", () => {
      state.path = "afford";
      update();
      $("where").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const len = $("len");
    len.value = state.len;
    len.addEventListener("input", () => {
      state.len = len.value;
      update();
    });
    const unit = $("unit");
    unit.value = state.unit;
    unit.addEventListener("change", () => {
      state.unit = unit.value;
      update();
    });
    const ar = $("afford-rhythm");
    ar.value = state.affordRhythm;
    ar.addEventListener("change", () => {
      state.affordRhythm = ar.value;
      update();
    });
    $("track").addEventListener("change", (e) => {
      state.track = e.target.value;
      update();
    });
    $("edit-plan").addEventListener("click", () => {
      const n = (state.ticks[currentSig] ?? []).length;
      $("confirm-msg").textContent = `Editing your plan clears the ${n} ticked deposit${n === 1 ? "" : "s"} on it (your inputs stay). Print your plan first if you want a record.`;
      $("confirm").hidden = false;
    });
    $("confirm-no").addEventListener("click", () => {
      $("confirm").hidden = true;
    });
    $("confirm-yes").addEventListener("click", () => {
      delete state.ticks[currentSig];
      $("confirm").hidden = true;
      update();
    });
    $("print").addEventListener("click", () => {
      try {
        window.print();
      } catch {
        $("inapp").hidden = false;
      }
    });
    $("inapp").hidden = !/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|GSA\//i.test(navigator.userAgent);
    $("clear").addEventListener("click", () => {
      try {
        localStorage.removeItem(KEY);
      } catch {
      }
      Object.assign(state, base());
      ["balance", "target", "afford"].forEach((id) => {
        $(id).value = "";
      });
      start.value = state.start;
      len.value = state.len;
      unit.value = state.unit;
      ar.value = state.affordRhythm;
      update();
    });
    update();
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
      const r = presetFrom(q);
      if (r) showPreset(r);
    }
    document.querySelectorAll("a.shortcut").forEach((a) => a.addEventListener("click", (e) => {
      const r = presetFrom(new URLSearchParams((a.getAttribute("href") ?? "").replace(/^[^?]*\?/, "")));
      if (!r) return;
      e.preventDefault();
      showPreset(r);
    }));
  }
  init();
})();
