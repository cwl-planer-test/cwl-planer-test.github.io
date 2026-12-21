// GENERIERT aus planner-ui/components/stats-players.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Native lists "CW & CWL" and "Spielerform" of the statistics. All numbers and hints come from playersView (the old panel's list logic).
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, segmented, button, emptyState, meter } from "./shell-c-ui.mjs?v=1.74.0";

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": "stats-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, t]) => { const o = h("option", { value: String(v), text: t }); if (String(v) === String(value)) o.selected = true; return o; })));

/** view: playersView(...); q: query state; on: {change(key,value), toggleFilter(), clear(), asc(), page(n), open(tag)} */
export function playersPanel(view, q, kinds, on) {
  const { form } = view;
  const controls = h("div", { class: "pl-stack pl-statcontrols" },
    segmented(kinds.map(([value, label]) => ({ value, label })), q.type, v => on.change("type", v), { label: "Kriegsart", key: "stats-type", role: "group" }),
    h("div", { class: "pl-statrow" },
      select("Zeitraum", "period", q.period, view.periods, v => on.change("period", v)),
      q.period === "last" ? h("label", { class: "pl-field pl-statsel" }, h("span", { text: "Letzte X Kriege" }), h("input", { class: "pl-input", type: "number", min: 1, max: 9999, value: q.limit, "data-key": "stats-limit", onChange: e => on.change("limit", e.target.value) })) : null,
      form ? select("Rathaus", "th", q.th, [["", "Alle RH"], ...view.halls.map(x => [x, "RH " + x])], v => on.change("th", v)) : null,
      button("Filter" + (on.filterActive ? " •" : ""), { variant: "quiet", key: "stats-filter", onClick: on.toggleFilter, title: "Filter" })),
    q.filter ? h("div", { class: "pl-statrow", "data-key": "stats-filterbox" },
      form ? null : select("Rathaus", "th", q.th, [["", "Alle Rathäuser"], ...view.halls.map(x => [x, "RH " + x])], v => on.change("th", v)),
      select("Mitgliedschaft", "membership", q.membership, [["", "Alle Spieler"], ["current", "Aktuelle Mitglieder"], ["former", "Ehemalige"]], v => on.change("membership", v)),
      form ? null : select("Gegner-Rathaus", "match", q.match, [["", "Alle Gegner"], ["same", "Gleiches RH"], ["up", "Höheres RH"], ["down", "Niedrigeres RH"], ["plus", "Gleich oder höher"]], v => on.change("match", v)),
      button("Zurücksetzen", { variant: "quiet", key: "stats-clear", onClick: on.clear })) : null,
    h("div", { class: "pl-kpis", "data-key": "stats-kpis" }, view.kpis.map(([label, value]) => h("div", { class: "pl-kpi" }, h("b", { text: value }), h("span", { text: label })))),
    h("div", { class: "pl-statrow" },
      h("label", { class: "pl-field pl-statsearch" }, h("span", { class: "pl-sr", text: "Spieler suchen" }),
        h("input", { class: "pl-input", type: "search", placeholder: "Spieler suchen", value: q.search, "data-key": "stats-search", "aria-label": "Spieler suchen", onInput: e => on.change("search", e.target.value) })),
      select("Sortieren", "sort", q.sort, view.criteria, v => on.change("sort", v)),
      button(q.asc ? "↑" : "↓", { variant: "quiet", key: "stats-asc", onClick: on.asc, title: "Sortierrichtung ändern" })));
  const items = view.rows.map(r => {
    const trail = form
      ? h("span", { class: "pl-num pl-statcell" }, h("b", { text: r.cells[1][1] }), meter((r.meter ?? 0) / 100), h("small", { class: "pl-trend " + r.trend, text: "Trend " + r.cells[2][1] }))
      : h("span", { class: "pl-num pl-statcell" }, h("b", { text: r.cells[2][1] }), meter((r.meter ?? 0) / 100));
    const detail = form ? `${r.cells[0][1]} relevante AG` : [`${r.cells[0][1]} AG`, `${r.cells[1][1]} Dreier`, `Ø ${r.cells[3][1]} ★`, `Ø ${r.cells[4][1]} %`, `Verpasst ${r.cells[5][1]}`].join(" · ");
    return h("div", { class: "pl-statplayer" + (r.thin ? " thin" : ""), "data-key": "player:" + r.tag },
      row({ title: (r.rank ? r.rank + ". " : "") + r.name, sub: r.sub + " · " + detail, trail, onClick: () => on.open(r.tag), key: "open:" + r.tag, chevron: true }),
      r.note ? h("p", { class: "pl-hint", text: r.note }) : null);
  });
  const pager = view.page.pages > 1 ? h("div", { class: "pl-pager", "data-key": "stats-pager" },
    h("small", { text: view.page.total + " Einträge" }),
    button("‹", { variant: "quiet", key: "stats-prev", disabled: view.page.page <= 1, onClick: () => on.page(view.page.page - 1), title: "Vorige Seite" }),
    h("span", { text: view.page.page + " / " + view.page.pages }),
    button("›", { variant: "quiet", key: "stats-next", disabled: view.page.page >= view.page.pages, onClick: () => on.page(view.page.page + 1), title: "Nächste Seite" })) : null;
  return h("div", { class: "pl-stack" },
    surface({ title: form ? "Spielerform" : "CW & CWL" }, controls,
      h("p", { class: "pl-hint", text: view.info }),
      form ? h("details", {}, h("summary", { text: "Wie entsteht der Formwert? · 65 % Leistung + 35 % Zuverlässigkeit" }), h("p", { class: "pl-hint", text: "Erfolge gegen gleichwertige Rathäuser und die Nutzung vorgesehener Angriffe zählen. Längere Serien sind belastbarer. Lücken bei anderen Spielern verhindern deinen Rang nicht, wenn deine eigenen Angriffe und Ausfälle vollständig belegt sind. Ungeklärte persönliche Einsätze verhindern einen Rang. – bedeutet fehlende Vergleichsdaten." })) : null),
    surface({ flush: true }, pager, items.length ? list(items) : h("div", { class: "pl-state" }, h("h2", { text: view.empty.title }), view.empty.text ? h("p", { text: view.empty.text }) : null), pager));
}
