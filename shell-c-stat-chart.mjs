// GENERIERT aus planner-ui/components/stat-chart.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Line chart of percentages over time, one or two series. Unknown values (y === null) stay real gaps: nothing is interpolated or drawn as 0.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { pct, date, fmt, stars } from "./shell-stats-model.mjs?v=1.74.0";
const NS = "http://www.w3.org/2000/svg";
const COLORS = ["var(--pl-gold)", "var(--pl-info)"];

/** series: [{label, unit, values:[{t, n, y}]}]; returns {svg, points} where points are the plotted values (for tests and the legend). */
/** Scale and number format of a metric of the performance curve (same as the old chart): Ø Sterne 0–3 ★, Angriffe up to the maximum, Form in points, otherwise percent. */
export function metricScale(metric, series) {
  const ys = series.flatMap(s => s.values.map(v => v.y)).filter(v => v !== null && v !== undefined && Number.isFinite(v));
  const high = metric === "averageStars" ? 3 : metric === "attacks" ? Math.max(1, ...ys) : 100;
  const format = n => metric === "averageStars" ? stars(n) + " ★" : metric === "attacks" ? fmt(n) + " AG" : metric === "form" ? fmt(n) + " P" : pct(n);
  return { high, format };
}

export function chartGeometry(series, { width = 600, height = 150, pad = 16, high = 100, domain = null } = {}) {
  const all = series.flatMap(s => s.values.map(v => v.t).filter(Number.isFinite));
  const t0 = domain ? domain[0] : Math.min(...all), t1 = domain ? domain[1] : Math.max(...all); // the period comparison fixes the scale of both periods (day 1 to day 30)
  const x = t => all.length < 2 || t1 === t0 ? width / 2 : pad + (width - 2 * pad) * (t - t0) / (t1 - t0);
  const y = v => pad + (height - 2 * pad) * (1 - v / high);
  return series.map(s => {
    const runs = []; let cur = [];
    for (const v of s.values) { if (v.y === null || v.y === undefined || !Number.isFinite(v.y)) { if (cur.length) runs.push(cur); cur = []; } else cur.push({ ...v, px: x(v.t), py: y(v.y) }); }
    if (cur.length) runs.push(cur);
    return { label: s.label, step: s.step || null, runs, known: runs.flat().length, total: s.values.length };
  });
}

/** opts: {height, metric (default: percent, "form" for the form curve when every series has unit ""), title, openWar(key), relative}; a point shows its note and the wars behind it.
 *  relative (period comparison): both periods share one scale from day 1 to day 30 of the period (labels "Tag N", like the old chart). */
export function statChart(series, { height = 150, metric = null, title = "Dreierquote je Krieg", openWar = null, relative = false } = {}) {
  const kind = metric || (series.every(x => x.unit === "") ? "form" : "hitRate");
  const { high, format } = metricScale(kind, series);
  const start = relative ? series[0].start : null, domain = relative ? [start, start + 29 * series[0].step] : null;
  const geo = chartGeometry(series, { height, high, domain });
  const known = geo.reduce((n, g) => n + g.known, 0);
  const wrap = h("div", { class: "pl-statchart" });
  if (!known) { wrap.append(h("p", { class: "pl-muted", text: "Noch keine Kriege mit belegten Angriffen." })); return wrap; }
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 600 ${height}`); svg.setAttribute("class", "pl-spark"); svg.setAttribute("role", "img"); svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-label", title + ": " + geo.map(g => `${g.label} ${g.known} von ${g.total} Kriegen belegt`).join(", "));
  const gy = v => 16 + (height - 32) * (1 - v / high);
  for (const v of [0, high / 2, high]) { const l = document.createElementNS(NS, "line"); l.setAttribute("class", "grid"); l.setAttribute("x1", 0); l.setAttribute("x2", 600); l.setAttribute("y1", gy(v)); l.setAttribute("y2", gy(v)); svg.append(l); }
  const GAP = 2.2 * 86400000;
  geo.forEach((g, i) => {
    for (const run of g.runs) {
      // consecutive documented wars are connected; a long pause between two of them is drawn dashed (as in the old view), never filled with values
      run.forEach((v, k) => {
        if (!k) return;
        const prev = run[k - 1], p = document.createElementNS(NS, "path");
        p.setAttribute("class", "line"); p.setAttribute("style", `stroke:${COLORS[i % 2]}`);
        if (v.t - prev.t > (g.step || GAP)) p.setAttribute("stroke-dasharray", "5 5");
        p.setAttribute("d", `M${prev.px.toFixed(1)} ${prev.py.toFixed(1)} L${v.px.toFixed(1)} ${v.py.toFixed(1)}`); svg.append(p);
      });
      for (const v of run) {
        const c = document.createElementNS(NS, "circle"); c.setAttribute("cx", v.px.toFixed(1)); c.setAttribute("cy", v.py.toFixed(1)); c.setAttribute("r", run.length > 1 ? 2.5 : 3.5); c.setAttribute("style", `fill:${COLORS[i % 2]}`);
        const label = `${g.label} · ${date(v.actual ?? v.t)} · ${format(v.y)} · ${v.n} AG`;
        c.setAttribute("aria-label", label); c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.setAttribute("data-note", label); c.setAttribute("data-wars", JSON.stringify(v.keys || []));
        const t = document.createElementNS(NS, "title"); t.textContent = label;
        c.append(t); svg.append(c);
      }
    }
  });
  const axis = t => "Tag " + (1 + Math.round((t - start) / 86400000));
  const note = h("output", { class: "pl-chartnote", "data-key": "chart-note" });
  const show = c => {
    note.replaceChildren(c.getAttribute("data-note") + " ");
    if (openWar) for (const key of JSON.parse(c.getAttribute("data-wars") || "[]")) note.append(h("button", { type: "button", class: "pl-link", "data-key": "chart-war:" + key, text: (key.startsWith("cwl:") ? "CWL-Tag" : "Krieg") + " ↗", onClick: () => openWar(key) }));
  };
  svg.addEventListener("click", e => { const c = e.target.closest?.("circle[data-note]"); if (c) show(c); });
  svg.addEventListener("keydown", e => { if (["Enter", " "].includes(e.key) && e.target.matches?.("circle[data-note]")) { e.preventDefault(); show(e.target); } });
  // Time marks under the curve: first and last war of the period (the period comparison names its days in the legend instead).
  const times = relative ? [] : series.flatMap(s => s.values.map(v => v.actual ?? v.t)).filter(Number.isFinite).sort((a, b) => a - b);
  const marks = times.length && date(times[0]) !== date(times[times.length - 1]) ? h("div", { class: "pl-chart-x", "data-key": "chart-x" }, h("span", { text: date(times[0]) }), h("span", { text: date(times[times.length - 1]) })) : null;
  wrap.append(svg, ...(marks ? [marks] : []), h("div", { class: "pl-legend" }, geo.map((g, i) => h("span", { class: "pl-legend-item" }, h("i", { style: `background:${COLORS[i % 2]}` }), `${g.label} · ${g.known}/${g.total}`)), h("span", { class: "pl-legend-item", "data-key": "chart-scale", text: "Skala bis " + format(high) }),
    relative ? h("span", { class: "pl-legend-item", "data-key": "chart-axis", text: axis(start) + " – " + axis(domain[1]) }) : null), note);
  return wrap;
}
