// GENERIERT aus planner-ui/components/stats-history.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// "Verlauf & Kriegsarchiv" of the statistics, natively in the shell: the performance curve (CW / CWL, metric, grouping) and the war archive
// (clan wars with filters, CWL seasons). The view models (historyView) come from the archive and analysis modules of the existing statistics.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, segmented, button } from "./shell-c-ui.mjs?v=1.74.0";
import { statChart } from "./shell-c-stat-chart.mjs?v=1.74.0";

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": "hist-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, t]) => { const o = h("option", { value: String(v), text: t }); if (String(v) === String(value)) o.selected = true; return o; })));
const seg = (items, value, key, label, onPick) => segmented(items.map(([v, t]) => ({ value: v, label: t })), value, onPick, { label, key, role: "group" });

/** view: historyView(...); on: {mode(v), change(key, value), page(n), openWar(key), openSeason(id), toArchive()} */
export function historyPanel(view, q, on) {
  const nav = seg(view.modes, view.mode, "hist-mode", "Ansicht", on.mode);
  if (view.mode === "curve") {
    const t = view.timeline;
    return h("div", { class: "pl-stack" }, surface({ title: "Verlauf" }, nav,
      h("div", { class: "pl-statrow" }, seg(view.kinds, q.type, "hist-type", "Kriegsart", v => on.change("type", v)),
        select("Zeitraum", "period", q.period, view.periods, v => on.change("period", v)),
        q.period === "last" ? h("label", { class: "pl-field pl-statsel" }, h("span", { text: "Letzte X Kriege" }), h("input", { class: "pl-input", type: "number", min: 1, max: 9999, value: q.limit, "data-key": "hist-limit", onChange: e => on.change("limit", e.target.value) })) : null),
      h("div", { class: "pl-statrow" }, select("Kennzahl", "metric", q.metric, t.metrics, v => on.change("metric", v)), select("Gruppierung", "unit", q.unit, t.units, v => on.change("unit", v))),
      statChart(t.series, { metric: q.metric, title: "Leistungsverlauf", openWar: on.openWar }),
      h("p", { class: "pl-hint", text: "Zeitraumbeginn in UTC · gestrichelt über Messlücken. Punkte zeigen die Stichprobe." }),
      button("Kriege ansehen ↗", { variant: "quiet", key: "hist-to-archive", onClick: on.toArchive })));
  }
  const f = view.filters;
  const rows = view.rows.map(r => r.kind === "run"
    ? row({ title: r.label, sub: r.days, trail: h("b", { class: "pl-num", text: r.trail }), onClick: () => on.openSeason(r.id), key: "hist-run:" + r.id, chevron: true })
    : row({ title: (r.hasDay ? "Tag " + r.day + " · " : "") + r.opponent, sub: r.date + " · " + r.size + " vs. " + r.size, trail: h("span", { class: "pl-num" }, h("b", { text: r.result }), h("small", { text: " " + r.versus })), onClick: () => on.openWar(r.key), key: "hist-war:" + r.key, chevron: true }));
  const pager = view.page.pages > 1 ? h("div", { class: "pl-pager", "data-key": "hist-pager" }, h("small", { text: view.page.total + " Einträge" }),
    button("‹", { variant: "quiet", key: "hist-prev", disabled: view.page.page <= 1, onClick: () => on.page(view.page.page - 1), title: "Vorige Seite" }), h("span", { text: view.page.page + " / " + view.page.pages }),
    button("›", { variant: "quiet", key: "hist-next", disabled: view.page.page >= view.page.pages, onClick: () => on.page(view.page.page + 1), title: "Nächste Seite" })) : null;
  return h("div", { class: "pl-stack" },
    surface({ title: "Kriegsarchiv" }, nav, seg(view.sides, view.side, "hist-side", "Kriegsart", v => on.change("side", v)),
      f ? h("div", { class: "pl-statrow" },
        h("label", { class: "pl-field pl-statsearch" }, h("span", { class: "pl-sr", text: "Gegner suchen" }), h("input", { class: "pl-input", type: "search", placeholder: "Gegner suchen", value: f.search, "data-key": "hist-search", "aria-label": "Gegner suchen", onInput: e => on.change("search", e.target.value) })),
        select("Ergebnis", "result", f.result.value, f.result.options, v => on.change("result", v)), select("Archivzeitraum", "span", f.span.value, f.span.options, v => on.change("span", v))) : null,
      f ? h("p", { class: "pl-hint", text: f.note }) : null),
    surface({ flush: true }, pager, rows.length ? list(rows) : h("p", { class: "pl-muted", style: "padding:12px 16px", "data-key": "hist-empty", text: view.empty }), pager));
}
