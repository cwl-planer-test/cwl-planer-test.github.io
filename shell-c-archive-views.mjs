// GENERIERT aus planner-ui/components/archive-views.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Archive of past CWLs, natively in the shell: one row per season with the tabs Kriegstage / Tabelle / Spieler / Einsätze (group table, all
// encounters with our line-ups, saved plans with deployment evidence and deletion). Texts, rules and numbers come from the model of the
// existing archive module (`source.archive`, cwl-group-archive.mjs); the shell draws them and calls the same load / refresh / delete actions.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, surface, segmented } from "./shell-c-ui.mjs?v=1.74.0";
import { roundsView, playersView, badgeNode, clanNode, tableNode } from "./shell-c-season-views.mjs?v=1.74.0";

/** `<details>` whose open state is kept in the shell state (survives every re-render and refresh of the model). */
function disclosure(ctx, key, defaultOpen, summaryNodes, children, cls = "") {
  const want = () => (ctx.state.archiveOpen[key] ?? defaultOpen) === true;
  const d = h("details", { class: "pl-arch-det " + cls, "data-key": "arch-det:" + key, open: want() ? "" : null }, h("summary", {}, summaryNodes), children);
  d.addEventListener("toggle", () => { if (d.open !== want()) ctx.set({ archiveOpen: { ...ctx.state.archiveOpen, [key]: d.open } }); });
  return d;
}
const note = (text, cls = "pl-hint") => h("p", { class: cls, text });

function lineup(ctx, l) {
  if (!l) return null;
  return disclosure(ctx, l.key, false, [h("span", { text: l.heading }), h("small", { text: l.status })],
    h("div", { class: "pl-arch-roster" }, l.rows.map(r => h("div", { class: "pl-arch-player" }, h("b", { text: r.name }), r.meta ? h("small", { text: r.meta }) : null))));
}

function evidence(ctx, e) {
  const label = p => [h("b", { text: p.name }), p.tag ? h("small", { text: p.tag }) : null];
  const table = e.rows.length
    ? h("div", { class: "pl-season-scroll" }, h("table", { class: "pl-season-table", "aria-label": e.tableLabel }, h("thead", {}, h("tr", {}, e.headers.map(x => h("th", { scope: "col", text: x })))),
        h("tbody", {}, e.rows.map(p => h("tr", {}, h("td", {}, label(p)), h("td", { text: p.role }), h("td", { text: p.target }), h("td", { text: p.planned }), h("td", { text: p.actual }), h("td", { text: p.attacks }), h("td", { text: p.stars }), h("td", { text: p.bonus }))))))
    : h("p", { class: "pl-muted", text: e.empty });
  const d = e.dayView;
  const day = d ? disclosure(ctx, d.key, false, h("span", { text: d.summary }), [note(d.note),
    h("div", { class: "pl-season-scroll" }, h("table", { class: "pl-season-table", "aria-label": d.tableLabel }, h("thead", {}, h("tr", {}, d.headers.map(x => h("th", { scope: "col", text: x })))),
      h("tbody", {}, d.rows.map(p => h("tr", {}, h("td", {}, label(p)), p.cells.map(c => h("td", { text: c })))))))]) : null;
  return h("div", { class: "pl-arch-evidence" }, h("h3", { text: e.title }), note(e.summary), note(e.notes), table, day);
}

function savedPlan(ctx, p) {
  return disclosure(ctx, p.key, p.open, h("span", { text: p.summary }), [h("p", { class: "pl-muted", text: p.description }), evidence(ctx, p.evidence),
    p.rosters ? disclosure(ctx, p.rosters.key, false, h("span", { text: p.rosters.summary }), h("div", { class: "pl-arch-rounds" }, p.rosters.days.map(d => disclosure(ctx, d.key, false, h("span", { text: d.heading }),
      h("div", { class: "pl-arch-roster" }, d.players.map(n => h("div", { class: "pl-arch-player" }, h("b", { text: n }))))))), "pl-arch-sub") : null,
    p.deleteLabel ? h("div", { class: "pl-arch-danger" }, button(p.deleteLabel, { key: "archive-delete:" + p.id, onClick: () => ctx.source.archive.deletePlan(p.id) })) : null], "pl-arch-plan");
}

function pane(ctx, p) {
  if (p.kind === "empty") return h("p", { class: "pl-muted", text: p.text });
  if (p.kind === "rounds") return roundsView(p.view);
  if (p.kind === "players") return playersView(p.view);
  if (p.kind === "group") {
    const t = p.table, matches = p.matches;
    return h("div", { class: "pl-season-view", "data-view": "group" },
      tableNode("pl-season-table", t.headers, t.rows.map(r => h("tr", { class: r.own ? "pl-season-own" : null }, h("td", { text: r.position + "." }), h("td", {}, clanNode(r)), h("td", { text: r.wins }), h("td", {}, h("b", { text: r.stars })), h("td", { text: r.destruction })))),
      disclosure(ctx, matches.key, false, h("span", { text: matches.summary }), h("div", { class: "pl-arch-rounds" }, matches.rounds.map(round => disclosure(ctx, round.key, false, h("span", { text: round.heading }), [
        h("div", { class: "pl-season-matches" }, round.matches.length ? round.matches.map(m => (!m.available ? h("div", { class: "pl-season-match pl-season-missing", text: m.text })
          : h("div", { class: "pl-season-match" + (m.own ? " pl-season-own" : "") }, clanNode(m.clan), h("span", { class: "pl-season-score" }, h("b", { text: m.score }), h("small", { text: m.state })), clanNode(m.opponent, " right"))))
          : h("p", { class: "pl-muted", text: round.empty })),
        round.lineup ? lineup(ctx, round.lineup) : round.note ? note(round.note, "pl-muted") : null], "pl-arch-sub")))),
      p.provisional ? note(p.provisional, "pl-muted") : null);
  }
  if (p.kind === "plans") return h("div", { class: "pl-arch-plans" }, p.plans.map(x => savedPlan(ctx, x)));
  return evidence(ctx, p.evidence);
}

/** The whole archive list (loading / empty / error note and one disclosure per season). */
export function archiveList(ctx) {
  const m = ctx.state.archive;
  const box = h("div", { class: "pl-stack", "data-key": "archive-content" });
  if (m.state === "loading") { box.append(h("p", { class: "pl-muted", role: "status", "data-key": "archive-loading", text: m.loadingText })); return box; }
  if (m.state === "empty") { box.append(h("p", { class: "pl-muted", "data-key": "archive-empty", text: m.emptyText })); return box; }
  if (m.loadError) box.append(note(m.errorText, "pl-muted"));
  for (const e of m.entries) {
    const tab = m.tabs.some(t => t.id === ctx.state.archiveTab[e.id]) ? ctx.state.archiveTab[e.id] : "rounds";
    box.append(disclosure(ctx, e.id, false, [h("span", { class: "pl-arch-head" }, h("b", { text: e.label }), h("small", { text: e.meta })), h("span", { class: "pl-chip", text: e.statusLabel })],
      [note(e.intro, "pl-muted"), segmented(m.tabs.map(t => ({ value: t.id, label: t.label })), tab, id => ctx.set({ archiveTab: { ...ctx.state.archiveTab, [e.id]: id } }), { label: "Saisonrückblick", key: "archive-tab:" + e.id }),
       h("div", { role: "tabpanel", "data-unified-panel": tab }, pane(ctx, e.panes[tab] || { kind: "empty", text: "" }))], "pl-arch-item"));
  }
  return box;
}

export function archiveRefresh(ctx) {
  const m = ctx.state.archive;
  if (!m.refreshVisible) return null;
  const btn = button("Mit Clash abgleichen", { key: "archive-refresh", iconName: "refresh", onClick: async () => {
    btn.disabled = true; btn.setAttribute("aria-busy", "true");
    try { await ctx.source.archive.refresh(); } finally { if (btn.isConnected) { btn.disabled = false; btn.removeAttribute("aria-busy"); } }
  } });
  if (m.busy) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
  return h("div", { class: "pl-actions", style: "margin:0 0 12px" }, btn);
}
