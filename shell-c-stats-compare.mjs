// GENERIERT aus planner-ui/components/stats-compare.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// "Vergleich" of the statistics, natively in the shell: player duel, attacks by Town Hall (matrix), Ranked duel and period comparison.
// Every number, text and selection comes from compareView (the model of the old page, cwl-stats-analysis.mjs compareModels); this file only draws it.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, segmented, button, meter } from "./shell-c-ui.mjs?v=1.74.0";
import { statChart } from "./shell-c-stat-chart.mjs?v=1.74.0";

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": "cmp-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, t]) => { const o = h("option", { value: String(v), text: String(t) }); if (String(v) === String(value)) o.selected = true; return o; })));
const seg = (items, value, key, label, onPick) => segmented(items.map(([v, t]) => ({ value: v, label: t })), value, onPick, { label, key, role: "group" });
const pager = (p, key, go) => p && p.pages > 1 ? h("div", { class: "pl-pager", "data-key": key }, h("small", { text: p.total + " Einträge" }),
  button("‹", { variant: "quiet", key: key + "-prev", disabled: p.page <= 1, onClick: () => go(p.page - 1), title: "Vorige Seite" }), h("span", { text: p.page + " / " + p.pages }),
  button("›", { variant: "quiet", key: key + "-next", disabled: p.page >= p.pages, onClick: () => go(p.page + 1), title: "Nächste Seite" })) : null;
const note = text => h("p", { class: "pl-hint", text });
/** An unknown value (null) draws an empty bar, never a full or half one. */
const bar = (v, rtl) => h("div", { class: "pl-meter" + (rtl ? " pl-cmp-rtl" : ""), role: "presentation" }, h("i", { style: `width:${Math.max(0, Math.min(100, v ?? 0))}%` }));
const mirror = m => h("div", { class: "pl-cmp-mirror", "data-key": "cmp-mirror:" + m.label }, h("b", { class: "pl-num", text: m.a }), bar(m.aBar, true), h("span", { text: m.label }), bar(m.bBar), h("b", { class: "pl-num", text: m.b }));

function picker(m, on) {
  return h("div", { class: "pl-stack pl-cmp-picker", "data-key": "cmp-picker" },
    h("div", { class: "pl-statrow" },
      h("label", { class: "pl-field pl-statsearch" }, h("span", { class: "pl-sr", text: "Name oder Tag" }),
        h("input", { class: "pl-input", type: "search", placeholder: "Name oder Tag", value: m.search, "data-key": "cmp-search", "aria-label": "Name oder Tag", onInput: e => on.change("search", e.target.value) })),
      select("Rathaus", "th", m.th.value, m.th.options, v => on.change("th", v)),
      button("Schließen", { variant: "quiet", key: "cmp-pick-close", onClick: () => on.pick("") })),
    note(m.note),
    m.rows.length ? h("div", { class: "pl-cmp-list" }, m.rows.map(p => h("button", { type: "button", class: "pl-cmp-choice", "data-key": "cmp-select:" + p.tag, onClick: () => on.select(p.tag) },
      h("span", {}, h("b", { text: p.name + " · RH " + (p.th || "–") + (p.former ? " · ehem." : "") }), h("small", { text: p.tag })), h("span", { class: "pl-num", text: p.attacks + " AG" })))) : h("p", { class: "pl-muted", "data-key": "cmp-empty", text: m.empty }),
    pager(m.page, "cmp-pager", on.page));
}

function periodBlock(m, q, on) {
  return h("div", { class: "pl-stack", "data-key": "cmp-period-view" },
    h("h4", { class: "pl-cmp-h", text: m.title }),
    h("div", { class: "pl-cmp-scroll" }, h("table", { class: "pl-cmp-table" }, h("thead", {}, h("tr", {}, ["Messwert", "Jetzt", "Davor", "Δ"].map(t => h("th", { scope: "col", text: t })))),
      h("tbody", {}, m.rows.map(r => h("tr", { "data-key": "cmp-prow:" + r.label }, h("td", { text: r.label }), h("td", { class: "pl-num", text: r.now }), h("td", { class: "pl-num", text: r.before }), h("td", { class: "pl-num", text: r.delta })))))),
    note(m.note),
    select("Kennzahl", "metric", m.metric, m.metrics, v => on.change("metric", v)),
    statChart(m.series, { metric: m.metric, title: "Zeitraumvergleich", relative: true, openWar: on.openWar }));
}

function matrixBlock(m, on) {
  const out = [select("Messwert", "metric", m.metric, m.metrics, v => on.change("metric", v)), h("p", { text: m.intro })];
  for (const g of m.groups) {
    out.push(h("h4", { class: "pl-cmp-h", text: g.label }));
    for (const r of g.rows) out.push(h("div", { class: "pl-cmp-match", "data-key": "cmp-match:" + g.label + ":" + r.name }, h("b", { text: r.name }), bar(r.bar), h("span", { class: "pl-num", text: r.text })));
  }
  if (!m.table) { out.push(h("p", { class: "pl-muted", "data-key": "cmp-nopairs", text: m.empty })); return out; }
  out.push(h("h4", { class: "pl-cmp-h", text: "Angreifer ↓ · Gegner →" }), note(m.table.note),
    h("div", { class: "pl-cmp-scroll" }, h("table", { class: "pl-cmp-table pl-cmp-matrix" },
      h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "RH" }), m.table.cols.map(c => h("th", { scope: "col", text: String(c) })))),
      h("tbody", {}, m.table.rows.map(r => h("tr", {}, h("th", { scope: "row", text: String(r.th) }), r.cells.map(c => h("td", { class: c.same ? "same" : "" },
        c.n ? h("button", { type: "button", class: "pl-cmp-cell", style: `--heat:${c.heat}%`, "data-key": "cmp-cell:" + c.key, "aria-pressed": String(c.pressed), onClick: () => on.cell(c.key) }, h("b", { text: c.value }), h("small", { text: c.n + " AG" })) : "–"))))))));
  if (m.cell) {
    out.push(h("h4", { class: "pl-cmp-h", text: m.cell.title }), pager(m.cell.page, "cmp-pager", on.page),
      ...m.cell.rows.map((a, i) => h("div", { class: "pl-cmp-hit", "data-key": "cmp-hit:" + i }, button(a.name, { variant: "quiet", key: "cmp-hit-player:" + a.tag, onClick: () => on.openPlayer(a.tag, null) }), button(a.label, { variant: "quiet", key: "cmp-hit-war:" + a.warKey, onClick: () => on.openWar(a.warKey) }))),
      pager(m.cell.page, "cmp-pager2", on.page));
  }
  return out;
}

function duelBlock(m, q, on) {
  const out = [];
  if (m.league) out.push(h("div", { class: "pl-statrow", "data-key": "cmp-league" }, select("Turnierbeginn", "season", m.league.season.value, m.league.season.options, v => on.change("season", v)),
    select("Liga", "tier", m.league.tier.value, m.league.tier.options, v => on.change("tier", v)), select("Regeln und Limits", "group", m.league.group.value, m.league.group.options, v => on.change("group", v))), note(m.league.note));
  else if (m.match) out.push(seg(m.match.tabs, m.match.value, "cmp-match", "Gegner", on.match));
  if (m.message && !m.versus) { out.push(h("p", { class: "pl-muted", "data-key": "cmp-message", text: m.message })); return out; }
  if (m.period) {
    out.push(h("div", { class: "pl-statrow", "data-key": "cmp-period-pick" }, button("Spieler wählen", { variant: "quiet", key: "cmp-pick:a", onClick: () => on.pick("a") }), button("Clan", { variant: "quiet", key: "cmp-clan", onClick: () => on.select("") }),
      m.period.player ? button(m.period.player.name + " ↗", { variant: "quiet", key: "cmp-open:" + m.period.player.tag, onClick: () => on.openPlayer(m.period.player.tag, null) }) : null));
    out.push(m.picker ? picker(m.picker, on) : periodBlock(m.period.view, q, on));
    return out;
  }
  const head = (p, k) => h("div", { class: "pl-cmp-head" }, button("Auswählen", { variant: "quiet", key: "cmp-pick:" + k, onClick: () => on.pick(k) }),
    h("button", { type: "button", class: "pl-cmp-player", "data-key": "cmp-player:" + k, onClick: () => on.openPlayer(p.tag, p.entry) }, h("b", { text: p.name + " ↗" }),
      h("small", { text: "RH " + (p.th || "–") + " · " + p.attacks + " AG" + (p.league ? " · " + p.league : "") })));
  out.push(h("div", { class: "pl-cmp-versus", "data-key": "cmp-versus" }, head(m.versus.a, "a"), button("⇄", { variant: "quiet", key: "cmp-swap", title: "Spieler tauschen", onClick: on.swap }), head(m.versus.b, "b")));
  if (m.picker) { out.push(picker(m.picker, on)); return out; }
  if (m.small) out.push(note(m.small));
  if (m.sections) {
    for (const sec of m.sections) out.push(h("h4", { class: "pl-cmp-h", text: sec.title }), ...sec.mirrors.map(mirror), ...sec.notes.map(note));
  } else out.push(...m.mirrors.map(mirror));
  out.push(note(m.foot));
  return out;
}

/** view: compareView(...): {mode, modes, controls, kinds, periods, matrix|duel, rank}; on: {mode, change, pick, select, swap, cell, match, page, openPlayer(tag, entry), openWar(key)} */
export function comparePanel(view, q, on) {
  const nav = seg(view.modes, view.mode, "cmp-mode", "Vergleichsart", on.mode);
  nav.classList.add("pl-cmp-modes"); // four long names: wrap instead of scrolling out of sight
  const controls = view.controls ? h("div", { class: "pl-statrow" }, seg(view.kinds, q.type, "cmp-type", "Kriegsart", v => on.change("type", v)),
    select("Zeitraum", "period", q.period, view.periods, v => on.change("period", v)),
    q.period === "last" ? h("label", { class: "pl-field pl-statsel" }, h("span", { text: "Letzte X Kriege" }), h("input", { class: "pl-input", type: "number", min: 1, max: 9999, value: q.limit, "data-key": "cmp-limit", onChange: e => on.change("limit", e.target.value) })) : null) : null;
  let body;
  if (view.rank?.state === "loading") body = [h("p", { class: "pl-muted", "data-key": "cmp-rank-loading", text: "Ranked-Daten werden geladen …" })];
  else if (view.rank?.state === "failed") body = [h("p", { class: "pl-muted", "data-key": "cmp-rank-failed", text: "Ranked-Daten sind gerade nicht verfügbar. Bitte aktualisiere die Ansicht." })];
  else body = view.matrix ? matrixBlock(view.matrix, on) : duelBlock(view.duel, q, on);
  return h("div", { class: "pl-stack" }, surface({ title: "Vergleich" }, nav, controls, h("div", { class: "pl-stack pl-cmp-body", "data-key": "cmp-body" }, body)));
}
