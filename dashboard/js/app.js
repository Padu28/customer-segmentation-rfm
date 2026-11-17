/* RFM Compass dashboard application. Plain script, no build step: open index.html directly or serve the folder. */
(function () {
  "use strict";
  const C = window.Charts;
  const D = window.RFM_DATA;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  if (!D) {
    $("#main").innerHTML = `<section class="panel"><h1>No data found</h1><p style="margin-top:10px">Run <code>rfm-compass run</code> (or <code>python -m rfmcompass run</code>) to create <code>dashboard/data/rfm_data.js</code>, then reload this page.</p></section>`;
    return;
  }

  /* ---------------- data ---------------- */
  const COUNTRY_NAMES = {
    KR: "South Korea", PK: "Pakistan", MM: "Myanmar", VN: "Vietnam", IN: "India", SA: "Saudi Arabia",
    PH: "Philippines", AF: "Afghanistan", CN: "China", BD: "Bangladesh", ID: "Indonesia", TH: "Thailand",
    IQ: "Iraq", MY: "Malaysia", JP: "Japan", IR: "Iran", TR: "Turkey", UZ: "Uzbekistan"
  };
  const cname = c => COUNTRY_NAMES[c] || c;
  const SEGS = D.segments;
  const PB = D.playbook;
  const segColor = i => (i >= 0 && SEGS[i] ? PB[SEGS[i]].color : "#9AA3AE");
  const keyColor = k => (k === "new" ? "#6C8EBF" : k === "inactive" ? "#B9BEC7" : PB[k] ? PB[k].color : "#999");
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const segLabel = k => (k === "new" ? "New customers" : k === "inactive" ? "No longer active" : cap(k));
  const HEALTH = { "champions": 10, "loyal customers": 9, "potential loyalists": 8, "recent customers": 7, "promising": 6,
    "need attention": 5, "about to sleep": 4, "at risk": 3, "can't lose": 3, "hibernating": 2, "lost": 1 };

  const F = D.customer_fields;
  const idx = Object.fromEntries(F.map((f, i) => [f, i]));
  const customers = D.customers.map(row => {
    const o = {};
    F.forEach((f, i) => { o[f] = row[i]; });
    o.segName = SEGS[o.segment];
    o.prevName = o.prev === -1 ? "new" : SEGS[o.prev] || "new";
    return o;
  });
  const byKey = new Map(customers.map(c => [c.key, c]));
  void idx;

  /* ---------------- persistent bits (best effort) ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("rfm:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("rfm:" + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const contacted = new Set(store.get("contacted", []));

  /* ---------------- state ---------------- */
  const state = {
    view: "overview", country: "", seg: null, cell: null, search: "",
    sort: { key: "priority", dir: -1 }, limit: 50, risk: 0
  };

  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.get("view")) state.view = p.get("view");
    if (p.get("country")) state.country = p.get("country");
    if (p.get("seg") != null && p.get("seg") !== "") state.seg = +p.get("seg");
    if (p.get("cell")) { const [r, fm] = p.get("cell").split("-").map(Number); state.cell = { r, fm }; }
    if (p.get("q")) state.search = p.get("q");
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (state.view !== "overview") p.set("view", state.view);
    if (state.country) p.set("country", state.country);
    if (state.seg != null) p.set("seg", state.seg);
    if (state.cell) p.set("cell", state.cell.r + "-" + state.cell.fm);
    if (state.search) p.set("q", state.search);
    const h = p.toString();
    history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
  }

  const inCountry = c => !state.country || c.country === state.country;
  const inFocus = c => (state.seg == null || c.segment === state.seg) &&
    (!state.cell || (c.r === state.cell.r && c.fm === state.cell.fm));
  const countryCustomers = () => customers.filter(inCountry);
  const focused = () => customers.filter(c => inCountry(c) && inFocus(c));

  /* ---------------- helpers ---------------- */
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2200);
  }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countTo(node, value, format) {
    const from = +(node.dataset.v || 0);
    node.dataset.v = value;
    if (reduceMotion) { node.textContent = format(value); return; }
    const t0 = performance.now(), dur = 900;
    cancelAnimationFrame(node._raf);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = format(from + (value - from) * e);
      if (k < 1) node._raf = requestAnimationFrame(step);
    };
    node._raf = requestAnimationFrame(step);
  }
  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * ch[0] + .7152 * ch[1] + .0722 * ch[2];
  }
  const chip = i => `<span class="chip" style="--c:${segColor(i)}">${esc(cap(SEGS[i]))}</span>`;
  const chipKey = k => `<span class="chip" style="--c:${keyColor(k)}">${esc(segLabel(k))}</span>`;

  /* ---------------- header & filters ---------------- */
  function initHeader() {
    $("#snapshotLabel").textContent = `Data up to ${D.meta.snapshot}, last ${D.meta.window_days} days`;
    $("#footMeta").textContent = `RFM Compass v${D.meta.version}. ${D.meta.orders.toLocaleString()} orders from ${D.meta.first_order} to ${D.meta.snapshot}. Generated ${D.meta.generated.slice(0, 10)}.`;
    const countries = Array.from(new Set(customers.map(c => c.country))).sort((a, b) => cname(a).localeCompare(cname(b)));
    $("#country").insertAdjacentHTML("beforeend", countries.map(c => `<option value="${c}">${esc(cname(c))}</option>`).join(""));
    $("#segSelect").insertAdjacentHTML("beforeend", SEGS.map((s, i) => `<option value="${i}">${esc(cap(s))}</option>`).join(""));
    $("#country").value = state.country;
    $("#search").value = state.search;

    $("#country").addEventListener("change", e => { state.country = e.target.value; state.limit = 50; renderAll(); });
    $("#segSelect").addEventListener("change", e => { setSeg(e.target.value === "" ? null : +e.target.value); });
    $("#riskSelect").addEventListener("change", e => { state.risk = +e.target.value; state.limit = 50; renderCalls(); });
    $("#clearFilter").addEventListener("click", () => { state.seg = null; state.cell = null; renderAll(); });
    $("#search").addEventListener("input", e => {
      state.search = e.target.value.trim();
      state.limit = 50;
      if (state.search && state.view !== "calls") setView("calls");
      else renderCalls();
      writeHash();
    });
    $("#search").addEventListener("keydown", e => {
      if (e.key === "Enter") {
        const list = callRows();
        if (list.length) openDrawer(list[0].key);
      }
    });
    $$("[data-goto]").forEach(b => b.addEventListener("click", () => setView(b.dataset.goto)));
    $$(".tabs [role=tab]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
    $("#themeToggle").addEventListener("click", toggleTheme);
    $("#exportCsv").addEventListener("click", exportCsv);
    $("#moreRows").addEventListener("click", () => { state.limit += 50; renderCalls(); });
  }

  function toggleTheme() {
    const html = document.documentElement;
    const next = html.dataset.theme === "dark" ? "light" : "dark";
    html.dataset.theme = next;
    store.set("theme", next);
    // charts read CSS variables, but some colours are baked in at draw time
    renderView(state.view);
  }

  function setSeg(i) {
    state.seg = i;
    state.cell = null;
    state.limit = 50;
    renderAll();
  }

  function setView(v) {
    state.view = v;
    $$(".tabs [role=tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    $$(".view").forEach(s => { s.hidden = s.id !== "view-" + v; });
    renderView(v);
    writeHash();
  }

  function updatePill() {
    const pill = $("#filterPill");
    const parts = [];
    if (state.seg != null) parts.push(cap(SEGS[state.seg]));
    if (state.cell) parts.push(`Recency ${state.cell.r}, frequency and value ${state.cell.fm}`);
    pill.hidden = !parts.length;
    $("#filterText").textContent = parts.join(", ");
    $("#segSelect").value = state.seg == null ? "" : state.seg;
  }

  /* ---------------- overview ---------------- */
  let mapDrawn = false;
  function renderMap() {
    const map = $("#segmentMap");
    const list = countryCustomers();
    const counts = {};
    list.forEach(c => { const k = c.r + "-" + c.fm; counts[k] = (counts[k] || 0) + 1; });
    const max = Math.max(1, ...Object.values(counts));
    const first = !map.children.length;
    if (first) {
      let html = "";
      for (let r = 5; r >= 1; r--) {
        html += `<div class="axis y">${r === 5 ? "Bought recently" : r === 1 ? "Long ago" : ""}</div>`;
        for (let fm = 1; fm <= 5; fm++) {
          html += `<button class="cell" data-r="${r}" data-fm="${fm}"><span class="tint"></span><span class="fill"></span><span class="seg"></span><span class="n">0</span></button>`;
        }
      }
      html += `<div></div>` + [1, 2, 3, 4, 5].map(fm => `<div class="axis">${fm === 1 ? "Rarely, low spend" : fm === 5 ? "Often, high spend" : fm}</div>`).join("");
      map.innerHTML = html;
      $$(".cell", map).forEach(cell => {
        cell.addEventListener("click", () => {
          const r = +cell.dataset.r, fm = +cell.dataset.fm;
          const same = state.cell && state.cell.r === r && state.cell.fm === fm;
          state.cell = same ? null : { r, fm };
          state.seg = null;
          state.limit = 50;
          renderAll();
        });
      });
    }
    $$(".cell", map).forEach(cell => {
      const r = +cell.dataset.r, fm = +cell.dataset.fm;
      const segName = segmentFor(r, fm);
      const color = PB[segName].color;
      const n = counts[r + "-" + fm] || 0;
      const h = n ? Math.max(8, Math.sqrt(n / max) * 100) : 0;
      cell.style.setProperty("--c", color);
      $(".seg", cell).textContent = cap(segName);
      cell.setAttribute("aria-label", `${cap(segName)}: ${n} customers with recency score ${r} and frequency-value score ${fm}`);
      const on = (state.cell && state.cell.r === r && state.cell.fm === fm) || (state.seg != null && SEGS[state.seg] === segName);
      cell.classList.toggle("on", !!on);
      const darkFill = luminance(color) < .32;
      cell.classList.toggle("dark-n", h > 26 && darkFill);
      cell.classList.toggle("light-n", h > 26 && !darkFill);
      cell.classList.toggle("dark-seg", h > 82 && darkFill);
      const fill = $(".fill", cell);
      const nEl = $(".n", cell);
      const delay = first && !mapDrawn ? ((5 - r) + (fm - 1)) * 70 + 150 : 0;
      setTimeout(() => { fill.style.height = h + "%"; countTo(nEl, n, v => Math.round(v).toLocaleString()); }, delay);
    });
    mapDrawn = true;
    map.classList.toggle("focused", state.seg != null || !!state.cell);

    const legend = $("#mapLegend");
    legend.innerHTML = SEGS.map((s, i) => `<li><button aria-pressed="${state.seg === i}" data-i="${i}" style="--c:${PB[s].color}"><i></i>${esc(cap(s))}</button></li>`).join("");
    $$("button", legend).forEach(b => b.addEventListener("click", () => setSeg(state.seg === +b.dataset.i ? null : +b.dataset.i)));
  }

  function segmentFor(r, fm) {
    if (r <= 2) return { 1: "lost", 2: "hibernating", 3: "at risk", 4: "at risk", 5: "can't lose" }[fm];
    if (r === 3) return { 1: "about to sleep", 2: "about to sleep", 3: "need attention" }[fm] || "loyal customers";
    if (r === 4) return { 1: "promising", 2: "potential loyalists", 3: "potential loyalists" }[fm] || "loyal customers";
    return { 1: "recent customers", 2: "potential loyalists", 3: "potential loyalists" }[fm] || "champions";
  }

  function renderFigures() {
    const all = countryCustomers();
    const list = focused();
    const rev = sum(list, c => c.monetary), risk = sum(list, c => c.var);
    const healthy = list.filter(c => c.segName === "champions" || c.segName === "loyal customers").length;
    const allRev = sum(all, c => c.monetary) || 1;
    const scope = state.country ? cname(state.country) : "all countries";
    const set = (id, v, f, note) => { countTo($(`#${id} .fig-value`), v, f); $(`#${id} .fig-note`).textContent = note; };
    set("figRevenue", rev, v => C.fmt(v), state.seg != null || state.cell ? `${C.pct(rev / allRev, 1)} of ${scope}` : scope);
    set("figRisk", risk, v => C.fmt(v), `${C.pct(risk / (rev || 1))} of this revenue`);
    set("figCustomers", list.length, v => Math.round(v).toLocaleString(), `${sum(list, c => c.frequency).toLocaleString()} orders`);
    set("figHealthy", list.length ? healthy / list.length : 0, v => C.pct(v), `${healthy.toLocaleString()} customers`);
  }

  function renderToday() {
    const list = focused().filter(c => !contacted.has(c.key))
      .sort((a, b) => b.priority - a.priority).slice(0, 6);
    $("#todayList").innerHTML = list.length ? list.map(c => `
      <li><button data-key="${esc(c.key)}">
        <span class="who"><b>${esc(c.key)}</b><span>${esc(cap(c.segName))}, ${esc(cname(c.country))}, ${c.recency} days since last order</span></span>
        <span class="amt">${C.fmt(c.var)}<small>at risk</small></span>
      </button></li>`).join("") : `<li style="color:var(--ink-3);padding:8px 0">Everyone in this view has been contacted. Clear the filter or pick another segment.</li>`;
    $$("#todayList button").forEach(b => b.addEventListener("click", () => openDrawer(b.dataset.key)));
  }

  function renderButterfly() {
    const list = countryCustomers();
    const totC = list.length || 1, totR = sum(list, c => c.monetary) || 1;
    const rows = SEGS.map((s, i) => {
      const g = list.filter(c => c.segment === i);
      const rev = sum(g, c => c.monetary);
      return { i, label: cap(s), color: PB[s].color, customers: g.length, revenue: rev, cshare: g.length / totC, rshare: rev / totR };
    });
    C.butterfly($("#butterfly"), rows, { onClick: r => setSeg(state.seg === r.i ? null : r.i) });
  }

  function renderTrend() {
    let data = D.trend;
    if (state.country) {
      data = D.trend_by_country.filter(r => r[0] === state.country).map(r => ({ month: r[1], revenue: r[2], customers: r[3] }));
    }
    C.trend($("#trend"), data);
  }

  function renderPareto() {
    const m = focused().map(c => c.monetary).sort((a, b) => b - a);
    const total = sum(m, x => x) || 1;
    const pts = [];
    let cum = 0, j = 0;
    for (let k = 0; k <= 50; k++) {
      const upto = Math.round(k / 50 * m.length);
      while (j < upto) cum += m[j++];
      pts.push([k / 50, cum / total]);
    }
    const top = C.pareto($("#pareto"), pts);
    $("#paretoNote").textContent = m.length ? `In this view, the top fifth of customers bring ${C.pct(top)} of revenue.` : "No customers in this view.";
  }

  function renderCountryTable() {
    const list = customers.filter(inFocus);
    const groups = {};
    list.forEach(c => {
      const g = groups[c.country] || (groups[c.country] = { c: c.country, n: 0, rev: 0, risk: 0, healthy: 0 });
      g.n++; g.rev += c.monetary; g.risk += c.var;
      if (c.segName === "champions" || c.segName === "loyal customers") g.healthy++;
    });
    const rows = Object.values(groups).sort((a, b) => b.rev - a.rev);
    $("#countryTable").innerHTML = `<thead><tr><th>Country</th><th class="num">Customers</th><th class="num">Revenue</th><th class="num">At risk</th><th>Healthy share</th></tr></thead><tbody>${
      rows.map(g => `<tr data-c="${g.c}" class="${state.country === g.c ? "on" : ""}">
        <td>${esc(cname(g.c))}</td><td class="num">${g.n.toLocaleString()}</td><td class="num">${C.fmt(g.rev)}</td>
        <td class="num">${C.fmt(g.risk)}</td>
        <td><span class="meter" style="--c:var(--jade)"><i style="width:${(g.healthy / g.n * 100).toFixed(0)}%"></i></span>${C.pct(g.healthy / g.n)}</td></tr>`).join("")
    }</tbody>`;
    $$("#countryTable tbody tr").forEach(tr => tr.addEventListener("click", () => {
      state.country = state.country === tr.dataset.c ? "" : tr.dataset.c;
      $("#country").value = state.country;
      renderAll();
    }));
  }

  function renderOverview() {
    renderMap(); renderFigures(); renderToday(); renderButterfly(); renderTrend(); renderPareto(); renderCountryTable();
  }

  /* ---------------- call list ---------------- */
  const COLS = [
    { key: "priority", label: "Priority", num: true },
    { key: "key", label: "Customer" },
    { key: "country", label: "Country" },
    { key: "segment", label: "Segment" },
    { key: "recency", label: "Days since order", num: true },
    { key: "frequency", label: "Orders", num: true },
    { key: "monetary", label: "Revenue", num: true },
    { key: "churn", label: "Churn risk" },
    { key: "var", label: "At risk", num: true },
    { key: "clv", label: "Next 12 months", num: true },
    { key: "spark", label: "Last 12 months", nosort: true },
  ];

  function callRows() {
    const q = state.search.toLowerCase();
    const { key, dir } = state.sort;
    return focused()
      .filter(c => c.churn >= state.risk)
      .filter(c => !q || c.key.toLowerCase().includes(q) || String(c.id).includes(q))
      .sort((a, b) => {
        const va = a[key], vb = b[key];
        return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * dir;
      });
  }

  function renderCalls() {
    const rows = callRows();
    const shown = rows.slice(0, state.limit);
    const t = $("#callTable");
    t.innerHTML = `<thead><tr>${COLS.map(c => `<th class="${c.num ? "num" : ""}" ${c.nosort ? "" : `data-sort="${c.key}"`} ${state.sort.key === c.key ? `aria-sort="${state.sort.dir < 0 ? "descending" : "ascending"}"` : ""}>${c.label}</th>`).join("")}<th>Contacted</th></tr></thead>
      <tbody>${shown.map(c => `<tr data-key="${esc(c.key)}">
        <td class="num"><span class="prio">${Math.round(c.priority)}</span></td>
        <td><b>${esc(c.key)}</b></td>
        <td>${esc(cname(c.country))}</td>
        <td>${chip(c.segment)}</td>
        <td class="num">${c.recency}</td>
        <td class="num">${c.frequency}</td>
        <td class="num">${C.fmt(c.monetary)}</td>
        <td><span class="meter" style="--c:${c.churn > .6 ? "var(--brick)" : c.churn > .3 ? "var(--saffron)" : "var(--jade)"}"><i style="width:${(c.churn * 100).toFixed(0)}%"></i></span>${C.pct(c.churn)}</td>
        <td class="num">${C.fmt(c.var)}</td>
        <td class="num">${C.fmt(c.clv)}</td>
        <td>${C.spark(c.spark)}</td>
        <td>${contacted.has(c.key) ? "Yes" : ""}</td>
      </tr>`).join("")}</tbody>`;
    $("#callCount").textContent = rows.length
      ? `Showing ${shown.length.toLocaleString()} of ${rows.length.toLocaleString()} customers. ${C.fmt(sum(rows, c => c.var))} revenue at risk in this list.`
      : "No customers match these filters. Try a lower churn risk or clear the segment filter.";
    $("#moreRows").hidden = shown.length >= rows.length;
    $$("th[data-sort]", t).forEach(th => th.addEventListener("click", () => {
      const k = th.dataset.sort;
      state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : (["key", "country"].includes(k) ? 1 : -1) };
      renderCalls();
    }));
    $$("tbody tr", t).forEach(tr => tr.addEventListener("click", () => openDrawer(tr.dataset.key)));
  }

  function exportCsv() {
    const rows = callRows();
    const head = ["customer_key", "id", "country", "segment", "priority", "recency_days", "orders", "revenue", "churn_risk", "value_at_risk", "clv_12m", "last_purchase", "next_action", "channel", "contacted"];
    const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    const lines = [head.join(",")].concat(rows.map(c => [c.key, c.id, cname(c.country), c.segName, c.priority, c.recency, c.frequency, c.monetary, c.churn, c.var, c.clv, c.last, PB[c.segName].action, PB[c.segName].channel, contacted.has(c.key) ? "yes" : "no"].map(q).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `call-list-${state.country || "all"}-${D.meta.snapshot}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`Downloaded ${rows.length.toLocaleString()} customers`);
  }

  /* ---------------- drawer ---------------- */
  let lastFocus = null;
  function openDrawer(key) {
    const c = byKey.get(key);
    if (!c) return;
    lastFocus = document.activeElement;
    const play = PB[c.segName];
    const moved = c.prevName !== c.segName;
    const better = HEALTH[c.segName] > (HEALTH[c.prevName] || 0);
    const pips = v => `<div class="pips">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= v ? "on" : ""}"></i>`).join("")}</div>`;
    const months = D.meta.spark_months;
    $("#drawerBody").innerHTML = `
      <div class="d-key">${esc(cname(c.country))}, customer id ${c.id}</div>
      <h2 class="d-title" id="drawerTitle">${esc(c.key)}</h2>
      <div class="d-move">${c.prevName === "new" ? `${chip(c.segment)} <span>New in the last six months</span>`
        : moved ? `${chipKey(c.prevName)} <span>moved to</span> ${chip(c.segment)} <span>${better ? "improving" : "slipping"} since six months ago</span>`
        : `${chip(c.segment)} <span>Same segment as six months ago</span>`}</div>
      <div class="d-grid">
        <div class="d-stat"><span>Recency</span><b>${c.recency} days</b>${pips(c.r)}</div>
        <div class="d-stat"><span>Frequency</span><b>${c.frequency} orders</b>${pips(c.f)}</div>
        <div class="d-stat"><span>Monetary</span><b>${C.fmt(c.monetary)}</b>${pips(c.m)}</div>
        <div class="d-stat"><span>Buys every</span><b>${Math.round(c.gap)} days</b></div>
        <div class="d-stat"><span>Next 12 months</span><b>${C.fmt(c.clv)}</b></div>
        <div class="d-stat"><span>Priority</span><b>${Math.round(c.priority)} / 100</b></div>
      </div>
      <div class="d-section">
        <h3>Churn risk</h3>
        <div class="gauge"><div id="gauge"></div>
          <p>Usually orders every ${Math.round(c.gap)} days; it has been ${c.recency}. ${C.fmt(c.var)} of last year's revenue is at risk.</p></div>
      </div>
      <div class="d-section">
        <h3>Monthly revenue, ${months[0]} to ${months[months.length - 1]}</h3>
        <div id="dSpark"></div>
      </div>
      <div class="d-section d-action">
        <h3>Next best action</h3>
        <p>${esc(play.action)}</p>
        <p class="ch">Channel: ${esc(play.channel)}. ${esc(play.description)}</p>
      </div>
      <div class="d-buttons">
        <button class="btn" id="copyBrief">Copy call brief</button>
        <button class="btn ghost" id="markContacted">${contacted.has(c.key) ? "Mark as not contacted" : "Mark as contacted"}</button>
      </div>`;
    C.gauge($("#gauge"), c.churn, c.churn > .6 ? "var(--brick)" : c.churn > .3 ? "var(--saffron)" : "var(--jade)");
    const sp = $("#dSpark");
    sp.innerHTML = C.spark(c.spark, 400, 90).replace('class="spark"', 'style="width:100%;height:90px" class="spark"');
    $$("rect", sp).forEach((r, i) => C.bindTip(r, `<b>${months[i]}</b><br>${C.fmt(c.spark[i])}`));

    $("#copyBrief").addEventListener("click", () => {
      const brief = [
        `Call brief: ${c.key} (${cname(c.country)})`,
        `Segment: ${cap(c.segName)}${moved && c.prevName !== "new" ? ` (was ${segLabel(c.prevName)} six months ago)` : ""}`,
        `Last order ${c.recency} days ago (${c.last}); usually orders every ${Math.round(c.gap)} days.`,
        `${c.frequency} orders and ${C.fmt(c.monetary)} revenue in the last ${D.meta.window_days} days.`,
        `Churn risk ${C.pct(c.churn)}; ${C.fmt(c.var)} at risk. Expected next 12 months: ${C.fmt(c.clv)}.`,
        `Action: ${play.action}`,
        `Channel: ${play.channel}`,
      ].join("\n");
      const done = () => toast("Call brief copied");
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(brief).then(done, () => fallbackCopy(brief, done));
      else fallbackCopy(brief, done);
    });
    $("#markContacted").addEventListener("click", e => {
      if (contacted.has(c.key)) { contacted.delete(c.key); e.target.textContent = "Mark as contacted"; toast("Marked as not contacted"); }
      else { contacted.add(c.key); e.target.textContent = "Mark as not contacted"; toast("Marked as contacted"); }
      store.set("contacted", Array.from(contacted));
      renderToday(); if (state.view === "calls") renderCalls();
    });

    $("#scrim").hidden = false;
    const dr = $("#drawer");
    dr.classList.add("open");
    dr.setAttribute("aria-hidden", "false");
    $("#drawerClose").focus();
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast("Copy is blocked in this browser"); }
    ta.remove();
  }
  function closeDrawer() {
    const dr = $("#drawer");
    if (!dr.classList.contains("open")) return;
    dr.classList.remove("open");
    dr.setAttribute("aria-hidden", "true");
    $("#scrim").hidden = true;
    if (lastFocus) lastFocus.focus();
  }

  /* ---------------- movement ---------------- */
  function renderMovement() {
    const mf = D.migration_fields;
    const ci = mf.indexOf("country"), si = mf.indexOf("source"), ti = mf.indexOf("target"), ni = mf.indexOf("customers"), ri = mf.indexOf("revenue");
    const agg = {};
    D.migration.forEach(r => {
      if (state.country && r[ci] !== state.country) return;
      const k = r[si] + "|" + r[ti];
      const a = agg[k] || (agg[k] = { source: r[si], target: r[ti], customers: 0, revenue: 0 });
      a.customers += r[ni]; a.revenue += r[ri];
    });
    let flows = Object.values(agg);
    if (state.seg != null) {
      const s = SEGS[state.seg];
      flows = flows.filter(f => f.source === s || f.target === s);
    }
    let up = 0, down = 0, fresh = 0, gone = 0, same = 0;
    flows.forEach(f => {
      if (f.source === "new") fresh += f.customers;
      else if (f.target === "inactive") gone += f.customers;
      else if (HEALTH[f.target] > HEALTH[f.source]) up += f.customers;
      else if (HEALTH[f.target] < HEALTH[f.source]) down += f.customers;
      else same += f.customers;
    });
    const months = Math.round(D.meta.migration_lag_days / 30.4);
    $("#movementIntro").textContent = `Segments ${months} months ago on the left, today on the right${state.country ? ` for ${cname(state.country)}` : ""}${state.seg != null ? `, showing only flows into or out of ${cap(SEGS[state.seg])}` : ""}. Hover a segment to trace it.`;
    $("#movementStats").innerHTML = [
      ["Moved to a healthier segment", up, ""],
      ["Slipped to a weaker segment", down, "warn"],
      ["New customers", fresh, ""],
      ["Stopped buying", gone, "warn"],
    ].map(([l, v, cls]) => `<div class="figure ${cls}"><span class="fig-label">${l}</span><span class="fig-value">${v.toLocaleString()}</span></div>`).join("");
    C.sankey($("#sankey"), flows, {
      order: SEGS, color: keyColor, label: segLabel,
      leftTitle: `${months} months ago`, rightTitle: "Today"
    });
  }

  /* ---------------- cohorts ---------------- */
  function renderCohorts() {
    const co = D.cohorts;
    const ncol = co.values[0] ? co.values[0].length : 0;
    const g = $("#cohortGrid");
    g.classList.remove("in");
    g.style.gridTemplateColumns = `90px 54px repeat(${ncol}, minmax(34px, 1fr))`;
    let html = `<div class="h"></div><div class="h">Customers</div>` + Array.from({ length: ncol }, (_, k) => `<div class="h">${k === 0 ? "First" : "+" + k}</div>`).join("");
    co.labels.forEach((lab, i) => {
      html += `<div class="rl">${lab}</div><div class="rl" style="text-align:right">${co.size[i]}</div>`;
      co.values[i].forEach((v, k) => {
        if (v < 0) { html += `<div></div>`; return; }
        const a = k === 0 ? 1 : Math.min(1, v / .7);
        html += `<div class="c ${a > .55 ? "dark" : ""}" style="background:color-mix(in srgb, var(--jade) ${(a * 100).toFixed(0)}%, var(--surface-2));transition-delay:${(i + k) * 14}ms" title="${lab}, month ${k}: ${C.pct(v, 1)}">${C.pct(v)}</div>`;
      });
    });
    g.innerHTML = html;
    requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add("in")));
  }

  /* ---------------- simulator ---------------- */
  const SIM_SEGS = { "need attention": 25, "about to sleep": 12, "at risk": 20, "can't lose": 30, "hibernating": 5, "lost": 2 };
  const simState = store.get("sim", null) || { rates: Object.assign({}, SIM_SEGS), cost: 60 };
  function renderSimControls() {
    const list = countryCustomers();
    $("#simControls").innerHTML = Object.keys(SIM_SEGS).map(s => {
      const g = list.filter(c => c.segName === s);
      return `<div class="sim-row">
        <span class="chip" style="--c:${PB[s].color}">${esc(cap(s))}</span>
        <output id="o-${s.replace(/\W/g, "")}">${simState.rates[s]}%</output>
        <input type="range" min="0" max="100" step="1" value="${simState.rates[s]}" data-seg="${esc(s)}" aria-label="Share of ${esc(s)} customers won back">
        <span class="meta">${g.length.toLocaleString()} customers, ${C.fmt(sum(g, c => c.monetary))} revenue last year</span>
      </div>`;
    }).join("");
    $$("#simControls input").forEach(inp => inp.addEventListener("input", () => {
      simState.rates[inp.dataset.seg] = +inp.value;
      $("#o-" + inp.dataset.seg.replace(/\W/g, "")).textContent = inp.value + "%";
      renderSimResult();
    }));
    const cost = $("#simCost");
    cost.value = simState.cost;
    $("#simCostOut").textContent = simState.cost;
    cost.oninput = () => { simState.cost = +cost.value; $("#simCostOut").textContent = cost.value; renderSimResult(); };
    renderSimResult();
  }
  function renderSimResult() {
    store.set("sim", simState);
    const list = countryCustomers();
    let recovered = 0, contacts = 0;
    const rows = Object.keys(SIM_SEGS).map(s => {
      const g = list.filter(c => c.segName === s);
      const v = sum(g, c => c.monetary) * simState.rates[s] / 100;
      recovered += v; contacts += g.length;
      return { label: cap(s), value: v, color: PB[s].color };
    });
    const cost = contacts * simState.cost;
    const net = recovered - cost;
    const node = $("#simNet");
    countTo(node, net, v => (v < 0 ? "-" : "") + C.fmt(Math.abs(v)));
    node.classList.toggle("neg", net < 0);
    $("#simRoi").textContent = `${C.fmt(recovered)} recovered from ${contacts.toLocaleString()} contacts costing ${C.fmt(cost)}. ` +
      (cost > 0 ? `Every 1 spent returns ${(recovered / cost).toFixed(1)}.` : "");
    C.simBars($("#simBars"), rows);
  }

  /* ---------------- playbook ---------------- */
  function renderPlaybook() {
    const list = countryCustomers();
    const totR = sum(list, c => c.monetary) || 1;
    $("#playbook").innerHTML = SEGS.map((s, i) => {
      const p = PB[s];
      const g = list.filter(c => c.segment === i);
      const rev = sum(g, c => c.monetary);
      return `<article class="play" style="--c:${p.color}">
        <div class="play-top"><h3>${esc(s)}</h3><span class="urgency" title="Urgency ${p.urgency} of 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= p.urgency ? "on" : ""}"></i>`).join("")}</span></div>
        <p class="desc">${esc(p.description)}</p>
        <div class="act"><b>Do this:</b> ${esc(p.action)}</div>
        <div class="facts">
          <span><b>${g.length.toLocaleString()}</b>customers</span>
          <span><b>${C.pct(rev / totR, 1)}</b>of revenue</span>
          <span><b>${esc(p.channel)}</b>channel</span>
        </div>
        <button class="btn ghost" data-seg="${i}">Show these customers</button>
      </article>`;
    }).join("");
    $$("#playbook [data-seg]").forEach(b => b.addEventListener("click", () => { state.seg = +b.dataset.seg; state.cell = null; updatePill(); setView("calls"); }));
  }

  /* ---------------- orchestration ---------------- */
  function renderView(v) {
    updatePill();
    if (v === "overview") renderOverview();
    else if (v === "calls") renderCalls();
    else if (v === "movement") renderMovement();
    else if (v === "cohorts") renderCohorts();
    else if (v === "simulator") renderSimControls();
    else if (v === "playbook") renderPlaybook();
  }
  function renderAll() {
    renderView(state.view);
    writeHash();
  }

  document.addEventListener("keydown", e => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (e.key === "Escape") { closeDrawer(); if (typing) document.activeElement.blur(); return; }
    if (typing) return;
    if (e.key === "/") { e.preventDefault(); $("#search").focus(); }
    else if (e.key === "t" || e.key === "T") toggleTheme();
    else if (/^[1-6]$/.test(e.key)) setView(["overview", "calls", "movement", "cohorts", "simulator", "playbook"][+e.key - 1]);
  });
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#scrim").addEventListener("click", closeDrawer);

  const savedTheme = store.get("theme", null);
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  else if (window.matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.dataset.theme = "dark";

  readHash();
  initHeader();
  setView(state.view);
})();
