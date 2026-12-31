"use strict";
(() => {
  // src/site/exampleTag.ts
  var exampleTag = (shown, untouched) => shown ? untouched ? "Example numbers" : "Example numbers, with your changes" : "";
  function showExampleTag(shown, untouched) {
    let n = document.getElementById("ex-tag"), t = exampleTag(shown, untouched);
    n && (n.hidden = !t, n.textContent !== t && (n.textContent = t));
  }

  // src/finance/subscriptions.ts
  var RHYTHMS = { weekly: 52, fourWeeks: 13, monthly: 12, quarterly: 4, halfYearly: 2, yearly: 1 }, MAX_AMOUNT = 1e7;
  function yearly(c) {
    if (!Number.isInteger(c.amount) || c.amount < 0 || c.amount > MAX_AMOUNT) throw new Error("amount out of range");
    return c.amount * RHYTHMS[c.rhythm];
  }
  var perMonth = (year) => Math.round(year / 12);
  function totals(charges2) {
    let by = { keep: { year: 0, count: 0 }, cancel: { year: 0, count: 0 }, unsure: { year: 0, count: 0 } };
    for (let c of charges2)
      by[c.decision].year += yearly(c), by[c.decision].count++;
    let year = by.keep.year + by.cancel.year + by.unsure.year;
    return { year, month: perMonth(year), count: charges2.length, by };
  }

  // src/finance/split.ts
  var LIMITS = { maxMoney: 1e8, maxTarget: 1e9, minMonths: 1, maxMonths: 120, maxBills: 20, maxOwn: 10, maxGoals: 5, maxName: 20, maxLabel: 40 };
  var formatMoney = (cents) => {
    let a = Math.abs(cents);
    return `${cents < 0 ? "\u2212" : ""}$${Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${String(a % 100).padStart(2, "0")}`;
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

  // src/subscriptions/model.ts
  var EMPTY = { name: "", amount: "", rhythm: "monthly", decision: "unsure" }, EXAMPLE = [
    { name: "Streaming", amount: "18", rhythm: "monthly", decision: "keep" },
    { name: "Gym", amount: "35", rhythm: "monthly", decision: "unsure" },
    { name: "Photo app", amount: "5", rhythm: "weekly", decision: "cancel" },
    { name: "Delivery membership", amount: "99", rhythm: "yearly", decision: "keep" }
  ], RHYTHM_WORDS = { weekly: "a week", fourWeeks: "every 4 weeks", monthly: "a month", quarterly: "every 3 months", halfYearly: "every 6 months", yearly: "a year" }, isBlank = (r) => !r.name.trim() && !r.amount.trim(), charges = (n) => `${n} ${n === 1 ? "charge" : "charges"}`;
  function evaluate(rows2) {
    let lines = [], issues = [], nums = [];
    if (rows2.forEach((r, i) => {
      if (isBlank(r)) return;
      let name = r.name.trim() || `Charge ${i + 1}`, p = parseMoney(r.amount, MAX_AMOUNT);
      if (p.state === "empty") {
        issues.push({ row: i, text: `${name} isn\u2019t counted yet. Add what it costs.`, bad: !1 });
        return;
      }
      if (p.state === "bad") {
        issues.push({ row: i, text: `${name} isn\u2019t counted. ${p.error}`, bad: !0, error: p.error });
        return;
      }
      let c = { amount: p.value, rhythm: r.rhythm, decision: r.decision }, year = yearly(c);
      nums.push(c), lines.push({ row: i, name, year, yearText: formatMoney(year), paid: `${formatMoney(p.value)} ${RHYTHM_WORDS[r.rhythm]}`, decision: r.decision });
    }), lines.sort((a, b) => b.year - a.year || a.row - b.row), !nums.length) return { lines, issues, total: null };
    let t = totals(nums);
    return { lines, issues, total: {
      year: formatMoney(t.year),
      month: formatMoney(t.month),
      count: charges(t.count),
      cancel: t.by.cancel.count ? formatMoney(t.by.cancel.year) : null,
      unsure: t.by.unsure.count ? formatMoney(t.by.unsure.year) : null,
      after: t.by.cancel.count ? formatMoney(perMonth(t.year - t.by.cancel.year)) : null
    } };
  }

  // src/subscriptions/app.ts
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
  var DECIDE = [["keep", "Keep"], ["cancel", "Cancel"], ["unsure", "Unsure"]], list = $("rows"), next = 0, rows = [];
  function addRow(r) {
    let k = next++, name = el("input", { class: "text", id: `n-${k}`, maxlength: "40", autocomplete: "off", placeholder: "What is it?" }), amount = el("input", { id: `a-${k}`, inputmode: "decimal", autocomplete: "off", "aria-describedby": `e-${k} y-${k}` }), rhythm = el("select", { id: `r-${k}`, autocomplete: "off" }, ...Object.entries(RHYTHM_WORDS).map(([v, t]) => el("option", { value: v }, t))), year = el("p", { class: "conv", id: `y-${k}` }), err = el("p", { class: "err", id: `e-${k}`, hidden: "" }), radios = DECIDE.map(([v]) => el("input", { type: "radio", name: `d-${k}`, value: v, id: `d-${k}-${v}` })), remove = el("button", { type: "button", class: "link" }, "Remove"), node = el(
      "li",
      { class: "sub" },
      el("div", { class: "f" }, el("label", { for: `n-${k}` }, "Name"), name),
      el("div", { class: "pair" }, el("div", {}, el("label", { for: `a-${k}` }, "Cost"), el("div", { class: "money" }, el("span", { "aria-hidden": "true" }, "$"), amount)), el("div", {}, el("label", { for: `r-${k}` }, "How often"), rhythm)),
      err,
      el("fieldset", { class: "seg" }, el("legend", { class: "visually-hidden" }, "What will you do?"), ...DECIDE.map(([, t], i) => el("label", { class: "pick" }, radios[i], t))),
      el("div", { class: "rowfoot" }, year, remove)
    );
    name.value = r.name, amount.value = r.amount, rhythm.value = r.rhythm, radios.forEach((x) => {
      x.checked = x.value === r.decision;
    });
    let box = { node, name, amount, rhythm, year, err, radios, remove };
    return remove.addEventListener("click", () => {
      let i = rows.indexOf(box);
      rows.splice(i, 1), node.remove(), rows.length || addRow(EMPTY), render(), (rows[Math.min(i, rows.length - 1)] ?? rows[0]).name.focus();
    }), rows.push(box), list.append(node), box;
  }
  var read = () => rows.map((b) => ({ name: b.name.value, amount: b.amount.value, rhythm: b.rhythm.value, decision: b.radios.find((x) => x.checked)?.value ?? "unsure" })), said = "", timer = 0;
  function announce(v) {
    let m = v.total ? `${v.issues.length ? "Total so far" : "Total"}: ${v.total.count}, ${v.total.year} a year.${v.issues.length ? ` ${v.issues.length} not counted.` : ""}` : "";
    window.clearTimeout(timer), timer = window.setTimeout(() => {
      m !== said && (said = m, $("status").textContent = m);
    }, 900);
  }
  var swap = (holder, sig, make) => {
    holder.dataset.sig !== sig && (holder.dataset.sig = sig, holder.replaceChildren(...make()));
  };
  function render() {
    let raw = read(), v = evaluate(raw);
    rows.forEach((b, i) => {
      let line = v.lines.find((l) => l.row === i), issue = v.issues.find((x) => x.row === i && x.bad), label = raw[i].name.trim() || `charge ${i + 1}`;
      setText(b.year, line ? `= ${line.yearText} a year` : ""), b.remove.setAttribute("aria-label", `Remove ${label}`), b.node.dataset.d = raw[i].decision;
      let show = !!issue && document.activeElement !== b.amount;
      b.err.hidden = !show, setText(b.err, show ? issue.error : ""), b.amount.closest(".money").classList.toggle("bad", show), show ? b.amount.setAttribute("aria-invalid", "true") : b.amount.removeAttribute("aria-invalid");
    });
    let t = v.total, partial = v.issues.length > 0;
    $("sofar").hidden = !t, t && setText($("sofar-sum"), `${t.year} a year`);
    let untouched = JSON.stringify(raw) === JSON.stringify(EXAMPLE);
    setText($("example-says"), untouched ? "These are example numbers." : "The example, with your changes."), setText($("example-clear"), untouched ? "Clear them" : "Clear everything"), showExampleTag(!$("example-note").hidden, untouched), $("empty").hidden = !!t || v.issues.length > 0, $("shown").hidden = !t, swap($("notices"), JSON.stringify(v.issues), () => v.issues.map((x) => {
      let go = el("button", { type: "button", class: "link", "aria-label": `Go to it: ${x.text}` }, "Go to it");
      return go.addEventListener("click", () => {
        let a = rows[x.row].amount;
        a.focus(), a.scrollIntoView({ block: "center" });
      }), el("div", { class: `notice${x.bad ? " alert" : ""}` }, el("div", {}, el("p", {}, x.text), go));
    })), t && (setText($("total-label"), partial ? "Total so far" : "Total"), $("left-out").hidden = !partial, partial && setText($("left-out"), `Not counted yet: ${v.issues.map((x) => raw[x.row].name.trim() || `charge ${x.row + 1}`).join(", ")}.`), setText($("year"), t.year), setText($("month"), `About ${t.month} in an average month, across ${t.count}.`), $("free").hidden = !t.cancel, t.cancel && (setText($("free-year"), t.cancel), setText($("free-note"), `a year, once you\u2019ve canceled the ones you marked with each company. That leaves about ${t.after} a month.`)), $("unsure").hidden = !t.unsure, t.unsure && setText($("unsure"), `Still deciding: ${t.unsure} a year.`), swap($("ranked"), JSON.stringify(v.lines), () => v.lines.map((l) => el("tr", {}, el("th", { scope: "row" }, l.name, el("small", {}, l.paid)), el("td", {}, l.yearText), el("td", {}, DECIDE.find((d) => d[0] === l.decision)[1]))))), announce(v);
  }
  function fill(all) {
    rows.splice(0).forEach((b) => b.node.remove()), all.forEach(addRow), setText($("said-clear"), ""), render();
  }
  var example = (on) => {
    $("example-note").hidden = !on, $("example").hidden = on, $("example-ask").hidden = !0, render();
  }, useExample = () => {
    fill(EXAMPLE), example(!0), $("example-clear").focus();
  };
  $("example").addEventListener("click", () => {
    read().every(isBlank) ? useExample() : ($("example").hidden = !0, $("example-ask").hidden = !1, $("example-no").focus());
  });
  $("example-yes").addEventListener("click", useExample);
  $("example-no").addEventListener("click", () => {
    example(!1), $("example").focus();
  });
  $("example-clear").addEventListener("click", () => {
    fill([EMPTY]), example(!1), rows[0].name.focus();
  });
  $("clear").addEventListener("click", () => {
    fill([EMPTY]), example(!1), setText($("said-clear"), "Cleared.");
  });
  $("add").addEventListener("click", () => {
    let b = addRow(EMPTY);
    render(), b.name.focus();
  });
  document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => {
    let blank = rows[read().findIndex(isBlank)], row = blank ?? addRow(EMPTY);
    row.name.value = b.dataset.add, render(), row.amount.focus();
  }));
  $("sofar-go").addEventListener("click", () => {
    $("results").scrollIntoView({ block: "start" }), $("h-res").focus({ preventScroll: !0 });
  });
  $("print").addEventListener("click", () => window.print());
  var main = $("subs");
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
  var restored = () => {
    $("example-note").hidden && JSON.stringify(read()) === JSON.stringify(EXAMPLE) && example(!0);
  };
  window.addEventListener("pageshow", restored);
})();
