/* RFM Compass: small, dependency-free SVG chart helpers. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const k in attrs || {}) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function svg(container, w, h) {
    container.innerHTML = "";
    return el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img" }, container);
  }

  function fmt(n, digits) {
    const a = Math.abs(n);
    const d = digits == null ? 1 : digits;
    if (a >= 1e9) return (n / 1e9).toFixed(d) + "B";
    if (a >= 1e6) return (n / 1e6).toFixed(d) + "M";
    if (a >= 1e3) return (n / 1e3).toFixed(a >= 1e5 ? 0 : d) + "K";
    return Math.round(n).toLocaleString();
  }
  const pct = (x, d) => (x * 100).toFixed(d == null ? 0 : d) + "%";

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  /* ---- tooltip ---- */
  let tipEl;
  function tip(html, evt) {
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "tip";
      document.body.appendChild(tipEl);
    }
    if (!html) { tipEl.classList.remove("show"); return; }
    tipEl.innerHTML = html;
    const x = Math.min(evt.clientX + 14, window.innerWidth - tipEl.offsetWidth - 10);
    const y = Math.min(evt.clientY + 14, window.innerHeight - tipEl.offsetHeight - 10);
    tipEl.style.left = x + "px";
    tipEl.style.top = y + "px";
    tipEl.classList.add("show");
  }
  function bindTip(node, html) {
    node.addEventListener("mousemove", e => tip(typeof html === "function" ? html() : html, e));
    node.addEventListener("mouseleave", () => tip(null));
  }

  /* ---- butterfly: customer share (left) vs revenue share (right) ---- */
  function butterfly(container, rows, opts) {
    const W = 640, rowH = 30, top = 28, H = top + rows.length * rowH + 6;
    const mid = W / 2, labelW = 128, half = mid - labelW / 2 - 8;
    const s = svg(container, W, H);
    const maxShare = Math.max(0.0001, ...rows.map(r => Math.max(r.cshare, r.rshare)));
    el("text", { x: mid - labelW / 2 - 8, y: 14, "text-anchor": "end", class: "tick-strong" }, s).textContent = "Share of customers";
    el("text", { x: mid + labelW / 2 + 8, y: 14, class: "tick-strong" }, s).textContent = "Share of revenue";
    rows.forEach((r, i) => {
      const y = top + i * rowH;
      const g = el("g", { style: "cursor:pointer" }, s);
      const lw = (r.cshare / maxShare) * half, rw = (r.rshare / maxShare) * half;
      el("rect", { x: mid - labelW / 2 - 8 - lw, y: y + 4, width: Math.max(lw, 1), height: rowH - 10, rx: 4,
        fill: r.color, opacity: .55, class: "grow r", style: `animation-delay:${i * 40}ms` }, g);
      el("rect", { x: mid + labelW / 2 + 8, y: y + 4, width: Math.max(rw, 1), height: rowH - 10, rx: 4,
        fill: r.color, class: "grow", style: `animation-delay:${i * 40}ms` }, g);
      const t = el("text", { x: mid, y: y + rowH / 2 + 2, "text-anchor": "middle", class: "tick-strong" }, g);
      t.textContent = r.label;
      el("text", { x: mid - labelW / 2 - 14 - lw, y: y + rowH / 2 + 2, "text-anchor": "end" }, g).textContent = pct(r.cshare);
      el("text", { x: mid + labelW / 2 + 14 + rw, y: y + rowH / 2 + 2 }, g).textContent = pct(r.rshare);
      bindTip(g, `<b>${r.label}</b><br>${r.customers.toLocaleString()} customers (${pct(r.cshare, 1)})<br>${fmt(r.revenue)} revenue (${pct(r.rshare, 1)})`);
      if (opts && opts.onClick) g.addEventListener("click", () => opts.onClick(r));
    });
  }

  /* ---- trend: revenue bars + active customers line ---- */
  function trend(container, data) {
    const W = 640, H = 260, L = 46, R = 40, T = 14, B = 30;
    const s = svg(container, W, H);
    const n = data.length;
    if (!n) return;
    const maxRev = niceMax(Math.max(...data.map(d => d.revenue)));
    const maxC = niceMax(Math.max(...data.map(d => d.customers)));
    const x = i => L + (i + .5) * (W - L - R) / n;
    const bw = (W - L - R) / n * .62;
    const y = v => T + (H - T - B) * (1 - v / maxRev);
    const y2 = v => T + (H - T - B) * (1 - v / maxC);
    const grid = el("g", { class: "grid" }, s);
    for (let k = 0; k <= 4; k++) {
      const v = maxRev * k / 4, yy = y(v);
      el("line", { x1: L, x2: W - R, y1: yy, y2: yy }, grid);
      el("text", { x: L - 8, y: yy + 4, "text-anchor": "end" }, s).textContent = fmt(v, 0);
      el("text", { x: W - R + 8, y: yy + 4 }, s).textContent = Math.round(maxC * k / 4);
    }
    data.forEach((d, i) => {
      const h = Math.max(0, y(0) - y(Math.max(d.revenue, 0)));
      const r = el("rect", { x: x(i) - bw / 2, y: y(0) - h, width: bw, height: h, rx: 3, fill: "var(--jade)",
        opacity: .8, class: "grow-y", style: `animation-delay:${i * 25}ms` }, s);
      bindTip(r, `<b>${d.month}</b><br>Revenue ${fmt(d.revenue)}<br>Active buyers ${d.customers.toLocaleString()}`);
      if (i % Math.ceil(n / 8) === 0) el("text", { x: x(i), y: H - 10, "text-anchor": "middle" }, s).textContent = d.month;
    });
    const path = data.map((d, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y2(d.customers).toFixed(1)).join("");
    const p = el("path", { d: path, fill: "none", stroke: "var(--saffron)", "stroke-width": 2.5, "stroke-linejoin": "round", class: "draw" }, s);
    p.style.setProperty("--len", p.getTotalLength ? Math.ceil(p.getTotalLength() + 2) : 2000);
    const lg = el("g", { transform: `translate(${L},${T})` }, s);
    el("rect", { x: 4, y: 0, width: 10, height: 10, rx: 2, fill: "var(--jade)" }, lg);
    el("text", { x: 20, y: 9 }, lg).textContent = "Revenue";
    el("line", { x1: 84, x2: 98, y1: 5, y2: 5, stroke: "var(--saffron)", "stroke-width": 2.5 }, lg);
    el("text", { x: 104, y: 9 }, lg).textContent = "Active buyers (right axis)";
  }

  /* ---- pareto curve ---- */
  function pareto(container, points) {
    const W = 640, H = 260, L = 44, R = 16, T = 12, B = 34;
    const s = svg(container, W, H);
    const x = v => L + v * (W - L - R), y = v => T + (1 - v) * (H - T - B);
    const grid = el("g", { class: "grid" }, s);
    [0, .25, .5, .75, 1].forEach(v => {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v) }, grid);
      el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, s).textContent = pct(v);
      el("text", { x: x(v), y: H - 14, "text-anchor": "middle" }, s).textContent = pct(v);
    });
    el("text", { x: (W + L) / 2, y: H, "text-anchor": "middle" }, s).textContent = "Share of customers, largest first";
    el("line", { x1: x(0), y1: y(0), x2: x(1), y2: y(1), stroke: "var(--ink-3)", "stroke-dasharray": "4 4" }, s);
    const d = points.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + "," + y(p[1]).toFixed(1)).join("");
    el("path", { d: d + `L${x(1)},${y(0)}L${x(0)},${y(0)}Z`, fill: "var(--jade)", opacity: .12 }, s);
    const p = el("path", { d, fill: "none", stroke: "var(--jade)", "stroke-width": 3, class: "draw" }, s);
    p.style.setProperty("--len", p.getTotalLength ? Math.ceil(p.getTotalLength() + 2) : 2000);
    const at20 = points.reduce((best, q) => Math.abs(q[0] - .2) < Math.abs(best[0] - .2) ? q : best, points[0]);
    el("circle", { cx: x(at20[0]), cy: y(at20[1]), r: 5, fill: "var(--saffron)", stroke: "var(--surface)", "stroke-width": 2 }, s);
    el("text", { x: x(at20[0]) + 10, y: y(at20[1]) + 16, class: "tick-strong" }, s).textContent =
      `Top 20% bring ${pct(at20[1])} of revenue`;
    return at20[1];
  }

  /* ---- sankey ---- */
  function sankey(container, flows, opts) {
    const W = 980, H = 560, nodeW = 14, pad = 8, L = 150, R = 150;
    const s = svg(container, W, H);
    const order = opts.order;
    const leftKeys = order.concat(["new"]).filter(k => flows.some(f => f.source === k));
    const rightKeys = order.concat(["inactive"]).filter(k => flows.some(f => f.target === k));
    const total = flows.reduce((a, f) => a + f.customers, 0) || 1;
    const scaleFor = keys => (H - pad * (keys.length - 1) - 20) / total;
    const k = Math.min(scaleFor(leftKeys), scaleFor(rightKeys));
    function layout(keys, field) {
      const nodes = {}; let yy = 10;
      keys.forEach(key => {
        const v = flows.filter(f => f[field] === key).reduce((a, f) => a + f.customers, 0);
        nodes[key] = { y: yy, h: Math.max(v * k, 1.5), v, off: 0 };
        yy += nodes[key].h + pad;
      });
      return nodes;
    }
    const left = layout(leftKeys, "source"), right = layout(rightKeys, "target");
    const x0 = L, x1 = W - R;
    const sorted = flows.slice().sort((a, b) =>
      leftKeys.indexOf(a.source) - leftKeys.indexOf(b.source) || rightKeys.indexOf(a.target) - rightKeys.indexOf(b.target));
    const byTarget = flows.slice().sort((a, b) =>
      rightKeys.indexOf(a.target) - rightKeys.indexOf(b.target) || leftKeys.indexOf(a.source) - leftKeys.indexOf(b.source));
    const tOff = new Map();
    byTarget.forEach(f => {
      const n = right[f.target], h = f.customers * k;
      tOff.set(f, n.y + n.off + h / 2); n.off += h;
    });
    const links = el("g", {}, s);
    const paths = [];
    sorted.forEach((f, i) => {
      const n = left[f.source], h = f.customers * k;
      const ys = n.y + n.off + h / 2; n.off += h;
      const yt = tOff.get(f);
      const mx = (x0 + nodeW + x1) / 2;
      const p = el("path", {
        d: `M${x0 + nodeW},${ys}C${mx},${ys} ${mx},${yt} ${x1},${yt}`,
        class: "link-path", stroke: opts.color(f.target === "inactive" ? f.source : f.target),
        "stroke-width": Math.max(h, 1)
      }, links);
      p.style.opacity = 0;
      p.style.transition = `opacity .5s ease ${120 + i * 6}ms, stroke-opacity .2s`;
      requestAnimationFrame(() => requestAnimationFrame(() => { p.style.opacity = 1; }));
      p.dataset.src = f.source; p.dataset.tgt = f.target;
      bindTip(p, `<b>${opts.label(f.source)}</b> to <b>${opts.label(f.target)}</b><br>${f.customers.toLocaleString()} customers<br>${fmt(f.revenue)} revenue today`);
      paths.push(p);
    });
    function hl(key, side) {
      container.classList.toggle("dim", !!key);
      paths.forEach(p => p.classList.toggle("hl", !!key && p.dataset[side] === key));
    }
    function drawNodes(nodes, keys, x, anchor, side) {
      keys.forEach(key => {
        const n = nodes[key];
        const g = el("g", { class: "node", style: "cursor:default" }, s);
        el("rect", { x, y: n.y, width: nodeW, height: n.h, fill: opts.color(key) }, g);
        const tx = anchor === "end" ? x - 8 : x + nodeW + 8;
        if (n.h > 9) {
          el("text", { x: tx, y: n.y + n.h / 2 + (n.h > 26 ? -2 : 4), "text-anchor": anchor }, g).textContent = opts.label(key);
          if (n.h > 26) el("text", { x: tx, y: n.y + n.h / 2 + 12, "text-anchor": anchor, class: "sub" }, g).textContent = n.v.toLocaleString();
        }
        g.addEventListener("mouseenter", () => hl(key, side));
        g.addEventListener("mouseleave", () => hl(null));
        bindTip(g, `<b>${opts.label(key)}</b><br>${n.v.toLocaleString()} customers`);
      });
    }
    drawNodes(left, leftKeys, x0, "end", "src");
    drawNodes(right, rightKeys, x1, "start", "tgt");
    el("text", { x: x0 + nodeW, y: H - 2, "text-anchor": "end", class: "tick-strong" }, s).textContent = opts.leftTitle;
    el("text", { x: x1, y: H - 2, class: "tick-strong" }, s).textContent = opts.rightTitle;
  }

  /* ---- simulator bars ---- */
  function simBars(container, rows) {
    const W = 560, rowH = 38, H = rows.length * rowH + 8, L = 130;
    const s = svg(container, W, H);
    const max = Math.max(1, ...rows.map(r => r.value));
    rows.forEach((r, i) => {
      const y = i * rowH + 4, w = (W - L - 80) * r.value / max;
      el("text", { x: 0, y: y + rowH / 2 + 2, class: "tick-strong" }, s).textContent = r.label;
      el("rect", { x: L, y: y + 6, width: W - L - 80, height: rowH - 16, rx: 6, fill: "var(--surface-2)" }, s);
      const bar = el("rect", { x: L, y: y + 6, width: 0, height: rowH - 16, rx: 6, fill: r.color }, s);
      bar.style.transition = "width .5s cubic-bezier(.2,.8,.2,1)";
      requestAnimationFrame(() => bar.setAttribute("width", Math.max(w, 0)));
      el("text", { x: L + Math.max(w, 0) + 8, y: y + rowH / 2 + 2 }, s).textContent = fmt(r.value);
    });
  }

  /* ---- half-circle gauge ---- */
  function gauge(container, value, color) {
    const s = svg(container, 120, 70);
    const r = 50, cx = 60, cy = 62;
    const arc = v => {
      const a = Math.PI * (1 - v);
      return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    };
    const [sx, sy] = arc(0), [ex, ey] = arc(1);
    el("path", { d: `M${sx},${sy}A${r},${r} 0 0 1 ${ex},${ey}`, fill: "none", stroke: "var(--line)", "stroke-width": 10, "stroke-linecap": "round" }, s);
    const v = Math.max(0.001, Math.min(value, 0.999));
    const [vx, vy] = arc(v);
    const p = el("path", { d: `M${sx},${sy}A${r},${r} 0 0 1 ${vx},${vy}`, fill: "none", stroke: color, "stroke-width": 10, "stroke-linecap": "round", class: "draw" }, s);
    p.style.setProperty("--len", Math.ceil(Math.PI * r * v + 4));
    const t = el("text", { x: cx, y: cy - 6, "text-anchor": "middle", style: "font:700 20px var(--display);fill:var(--ink)" }, s);
    t.textContent = pct(value);
  }

  /* ---- sparkline bars ---- */
  function spark(values, w, h) {
    const W = w || 84, H = h || 22;
    const max = Math.max(1, ...values.map(v => Math.max(v, 0)));
    const bw = W / Math.max(values.length, 1);
    let out = `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    values.forEach((v, i) => {
      const bh = v > 0 ? Math.max(1.5, (v / max) * (H - 2)) : 1;
      out += `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - bh).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="1" ${v > 0 ? "" : 'opacity=".25"'}/>`;
    });
    return out + "</svg>";
  }

  window.Charts = { el, svg, fmt, pct, tip, bindTip, butterfly, trend, pareto, sankey, simBars, gauge, spark, niceMax };
})();
