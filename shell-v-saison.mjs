// GENERIERT aus planner-ui/views/saison.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// CWL-Saison (Plan → CWL aktuell): group table, rounds and clan of the running or last CWL, natively in the shell. Caption, texts and values come from the
// model of the existing season page (`source.season`, cwl-season-view.mjs); the shell draws them and calls the same refresh action as its button.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, button, emptyState } from "./shell-c-ui.mjs?v=1.74.0";
import { seasonViewBody, seasonTabs } from "./shell-c-season-views.mjs?v=1.74.0";

export function renderSaison(ctx) {
  const { state } = ctx, s = state.season;
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Clan War League" }), h("h1", { text: "CWL-Saison" }), h("p", { class: "pl-sub", text: "Gruppe, Runden und Clan der laufenden oder letzten CWL." })),
    h("div", { class: "pl-actions" }, button("‹ Zurück zum Plan", { variant: "quiet", onClick: () => ctx.navigate("plan"), key: "season-back" }))));
  if (!s || !ctx.source.season) { page.append(surface({}, emptyState({ title: "Gerade nicht verfügbar", message: "Die Saisonansicht steht hier nicht zur Verfügung.", iconName: "alert" }))); return page; }
  const tab = s.tabs.some(t => t.id === state.seasonTab) ? state.seasonTab : "rounds";
  const body = h("div", { class: "pl-stack" }, h("p", { class: "pl-muted", role: "status", "aria-live": "polite", "data-key": "season-caption", text: s.caption }));
  if (s.connected) body.append(h("div", { class: "pl-actions", style: "margin:8px 0 12px" }, button("↻ CWL-Daten aktualisieren", { key: "season-refresh", onClick: () => ctx.source.season.refresh() })));
  if (s.state !== "ready") body.append(h("p", { class: "pl-muted", "data-key": "season-message", text: s.message }));
  else body.append(seasonTabs(s.tabs, tab, id => ctx.set({ seasonTab: id }), { label: "Saisonansichten", key: "season-tab" }),
    h("div", { role: "region", "aria-live": "polite", "aria-label": "CWL-Saisondaten", "data-key": "season-content" }, seasonViewBody(s.views, tab)));
  page.append(surface({}, body));
  return page;
}
