// GENERIERT aus planner-ui/views/einsaetze.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, meter, field, emptyState, button, lockedPanel } from "./shell-c-ui.mjs?v=1.74.0";
import { planModel, rosterEmptyState } from "./shell-v-plan.mjs?v=1.74.0";
import { participants } from "./shell-plan-adapter.mjs?v=1.74.0";

const num = v => (v == null ? "–" : v); // unknown stays unknown
export async function renderEinsaetze(ctx) {
  const { state } = ctx;
  if (state.sub === "alle" && ctx.source.summaryDetail) { const { renderEinsaetzeDetails } = await import("./shell-v-einsaetze-details.mjs?v=1.74.0"); return renderEinsaetzeDetails(ctx); }
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Einsätze" }), h("h1", { text: "Einsatzverteilung" }),
    h("p", { class: "pl-sub", text: "Wie oft jeder Spieler spielt und noch eingeplant ist." })), h("div", { class: "pl-actions" }, ctx.helpButton("einsaetze"))));
  if (!state.clan) { page.append(emptyState({ title: "Noch kein Clan", message: "Lade zuerst einen Clan über seinen Tag.", action: button("Clan wählen", { onClick: () => ctx.navigate("plan"), variant: "primary" }) })); return page; }
  const plan = planModel(state), days = state.days ?? 7;
  if (plan.status === "error" && !participants(state.members).length && !(state.playedDays || []).length) { page.append(rosterEmptyState(ctx, "Sobald Spieler im Kader stehen, siehst du hier, wie oft jeder spielt.", "die Verteilung")); return page; }
  if (plan.status !== "ok") { page.append(lockedPanel({ title: "Noch keine Verteilung", reason: plan.status === "error" ? "Planung nicht vollständig – bitte Vorgaben prüfen." + (plan.message ? " " + plan.message : "") : "Die Verteilung erscheint, sobald die offizielle CWL-Größe bestätigt ist." })); return page; }
  // Live app: the rows of the existing Einsätze view (confirmed attacks if known, else locked lineups; unknown stays unknown).
  // Fixture source: derived from the shell's own plan model.
  const part = participants(state.members);
  const fromApp = state.planSource === "app" && Array.isArray(state.summary);
  const all = fromApp ? state.summary.map(r => ({ id: r.id, name: r.name, fixed: r.fixed, rotating: r.current && r.participating && !r.fixed, count: r.count, played: r.played, open: r.open, unknown: r.unknown, missed: r.missed, attacks: r.fromAttacks === true }))
    : part.map(m => { const t = plan.days.filter(d => d.lineup.includes(m.id)).length, p = plan.days.filter(d => d.locked && d.lineup.includes(m.id)).length; return { id: m.id, name: m.name, fixed: m.fixed, rotating: !m.fixed, count: t, played: p, open: t - p, unknown: 0, missed: 0 }; });
  // Fixed players play every day by design and are excluded from the fairness spread.
  const totals = all.filter(r => r.rotating && r.count != null).map(r => r.count);
  const spread = totals.length ? Math.max(...totals) - Math.min(...totals) : 0;
  const q = state.einsaetze.query.trim().toLowerCase();
  const rows = all.filter(r => !q || r.name.toLowerCase().includes(q));
  page.append(surface({ title: "Fairness", actions: chip(spread <= 1 ? "sehr fair" : spread === 2 ? "fair" : "ungleich", spread <= 1 ? "good" : spread === 2 ? "gold" : "warn") },
    h("p", { class: "pl-muted", text: `Unterschied: ${spread} ${spread === 1 ? "Einsatz" : "Einsätze"} zwischen meisten und wenigsten.` }),
    h("div", { style: "margin-top:12px" }, field({ label: "Spieler suchen", id: "ein-q", value: state.einsaetze.query, placeholder: "Name", key: "ein-q", onInput: v => ctx.set(s => ({ einsaetze: { ...s.einsaetze, query: v } })) }))));
  if (ctx.source.summaryDetail) page.append(surface({ flush: true, title: "Weitere Ansichten" }, list([row({ title: "Filter, Sortierung und Spielerdetails", sub: "Gespielt, verfügbar und verpasst je Spieler, mit Angriffen der laufenden CWL", lead: "tools", chevron: true, onClick: () => ctx.navigate("einsaetze", "alle"), key: "einsaetze-all" })])));
  page.append(surface({ flush: true, title: `${rows.length} Spieler` }, list(rows.map(r => {
    const extra = [r.unknown ? `${r.unknown} unbekannt` : null, r.missed ? `${r.missed} verpasst` : null].filter(Boolean).join(" · ");
    return h("div", { class: "pl-fair", "data-key": "fair:" + r.id }, h("div", { class: "pl-fair-top" }, h("span", { class: "pl-row-title", text: r.name }), h("span", { class: "pl-num pl-muted", title: r.attacks ? "Aus den Angriffen der laufenden CWL: ausgeführt und noch offen" : "Aus gespielten Tagen und Plan", text: `${num(r.played)} ${r.attacks ? "ausgeführt" : "gespielt"} · ${num(r.open)} ${r.attacks ? "offen" : "geplant"} · ${num(r.count)}/${days}` + (extra ? " · " + extra : "") })), meter(Math.min(1, (r.count ?? 0) / days)));
  }))));
  return page;
}
