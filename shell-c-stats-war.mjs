// GENERIERT aus planner-ui/components/stats-war.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// War report and CWL season of the statistics archive, as dialogs of the shell. The view models (reportView, seasonView) come from the archive module
// of the existing statistics (same texts, same numbers, same data gaps); this file only draws them. The report itself is read like the old dialog does.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { openDialog, segmented, button, list, row } from "./shell-c-ui.mjs?v=1.74.0";
import { reportView, seasonView, playerPageSize } from "./shell-stats-model.mjs?v=1.74.0";

const pageSize = () => playerPageSize(globalThis.innerWidth || 390);

function pager(p, go) {
  if (!p || p.pages <= 1) return null;
  return h("div", { class: "pl-pager", "data-key": "war-pager" }, h("small", { text: p.total + " Einträge" }),
    button("‹", { variant: "quiet", key: "war-prev", disabled: p.page <= 1, onClick: () => go(p.page - 1), title: "Vorige Seite" }), h("span", { text: p.page + " / " + p.pages }),
    button("›", { variant: "quiet", key: "war-next", disabled: p.page >= p.pages, onClick: () => go(p.page + 1), title: "Nächste Seite" }));
}
const seg = (items, value, key, label, onPick) => segmented(items.map(([v, t]) => ({ value: v, label: t })), value, onPick, { label, key, role: "group" });
// a player is a link (profile) only for tracked, authorized members
const who = (p, openProfile) => p.link && openProfile ? h("button", { type: "button", class: "pl-link", "data-key": "war-player:" + p.tag, text: p.label, onClick: () => openProfile(p.tag) }) : h("span", { text: p.label });
const hitLine = (x, openProfile) => h("span", { class: "pl-war-hit" }, who(x.player, openProfile), " · " + x.stars + " ★ · " + x.destruction);

/** deps: {getEvidence(), loadReport(w), openProfile(tag)}. One dialog per war; the report is read once and re-read when the data version changes. */
export function openWarReport({ key, getEvidence, loadReport, openProfile }) {
  const detail = { kind: "war", key, q: { view: "score", team: "own", direction: "off", page: 1 }, loading: true, failed: false, report: null };
  const body = h("div", { class: "pl-stack", "data-key": "war-report" });
  const dlg = openDialog({ title: "Kriegsbericht", body, wide: true });
  let seen = null;
  async function fetchReport(ev) {
    const w = ev.archive.lookup.get(key);
    if (!w) { detail.loading = false; detail.failed = true; return draw(); }
    detail.loading = true; detail.failed = false; seen = ev;
    try {
      const r = await loadReport(w);
      if (seen !== ev) return;
      if (!r && detail.report) throw new Error("missing_report");
      detail.report = r;
    } catch { if (seen !== ev) return; detail.failed = true; }
    detail.loading = false;
    if (dlg.isConnected) draw();
  }
  function draw() {
    const ev = getEvidence();
    if (!ev) { body.replaceChildren(h("p", { text: "Statistik gerade nicht verfügbar." })); return; }
    if (seen !== ev) { void fetchReport(ev); }
    const m = reportView(ev, detail, pageSize());
    if (m.missing) { body.replaceChildren(h("p", { "data-key": "war-missing", text: m.text })); return; }
    const set = (patch) => { Object.assign(detail.q, patch); draw(); };
    const kids = [
      h("p", { class: "pl-sub", "data-key": "war-head", text: m.date + " · " + m.size + " vs. " + m.size + " · " + m.result + (m.status ? " " + m.status : "") }),
      m.gaps ? h("p", { class: "pl-hint", "data-key": "war-gaps", text: "Datenlage: " + m.gaps }) : null,
      h("div", { class: "pl-war-score", "data-key": "war-score" }, h("b", { text: m.ownName }), h("strong", { text: m.versus }), h("b", { text: m.enemyName })),
      seg(m.views, m.view, "war-view", "Berichtsansicht", v => set({ view: v, page: 1 })),
    ];
    if (m.view === "score") {
      kids.push(h("table", { class: "pl-war-table" }, h("tbody", {}, m.rows.map(([name, a, b]) => h("tr", {}, h("td", { text: String(a) }), h("th", { text: name }), h("td", { text: String(b) }))))), h("p", { class: "pl-hint", text: m.note }));
    } else if (m.view === "log") {
      kids.push(button(m.reverse.label, { variant: "quiet", key: "war-reverse", onClick: () => set({ reverse: !detail.q.reverse }) }), pager(m.page, n => set({ page: n })),
        m.entries.length ? list(m.entries.map(a => h("div", { class: "pl-row pl-war-event", "data-key": "war-event" }, h("span", { class: "pl-row-main" },
          h("span", { class: "pl-row-sub", "data-own": String(a.own), text: (a.own ? "Eigen" : "Gegner") + " · Nr. " + a.order }),
          h("span", { class: "pl-row-title" }, who(a.attacker, openProfile), " → ", hitLine(a.hit, openProfile)))))) : h("p", { class: "pl-muted", text: m.empty }), pager(m.page, n => set({ page: n })));
    } else {
      kids.push(seg(m.teams, m.team, "war-team", "Mannschaft", v => set({ team: v, page: 1 })), seg(m.directions, m.direction, "war-direction", "Richtung", v => set({ direction: v, page: 1 })), pager(m.page, n => set({ page: n })),
        m.entries.length ? list(m.entries.map(p => h("div", { class: "pl-row pl-war-event", "data-key": "war-line" }, h("span", { class: "pl-row-main" },
          h("span", { class: "pl-row-title" }, who(p.player, openProfile), " · RH " + p.th), h("span", { class: "pl-row-sub", text: p.note }), ...p.hits.map(x => hitLine(x, openProfile)))))) : h("p", { class: "pl-muted", text: m.empty }), pager(m.page, n => set({ page: n })));
    }
    body.replaceChildren(...kids.filter(Boolean));
  }
  draw();
  return { dialog: dlg, redraw: draw };
}

/** deps: {getEvidence(), openWar(key)}. */
export function openSeason({ runId, getEvidence, openWar }) {
  const body = h("div", { class: "pl-stack", "data-key": "war-season" });
  const dlg = openDialog({ title: "CWL-Durchgang", body, wide: true });
  const ev = getEvidence();
  if (!ev) { body.append(h("p", { text: "Statistik gerade nicht verfügbar." })); return { dialog: dlg }; }
  const m = seasonView(ev, runId, pageSize());
  if (m.missing) { body.append(h("p", { "data-key": "season-missing", text: m.text })); return { dialog: dlg }; }
  body.append(h("h3", { "data-key": "season-title", text: m.label }),
    list(m.wars.map(w => row({ title: (w.hasDay ? "Tag " + w.day + " · " : "") + w.opponent, sub: w.date + " · " + w.size + " vs. " + w.size, trail: h("span", { class: "pl-num" }, h("b", { text: w.result }), h("small", { text: " " + w.versus })), onClick: () => openWar(w.key), key: "season-war:" + w.key, chevron: true }))),
    m.group ? h("h3", { text: m.group.title }) : h("p", { class: "pl-hint", text: m.noGroup }),
    m.group ? list(m.group.clans.map(c => row({ title: c.position + ". " + c.name, trail: h("b", { class: "pl-num", text: c.stars + " ★ · " + c.wins + " Siege" }), key: "season-clan:" + c.position }))) : null);
  return { dialog: dlg };
}
