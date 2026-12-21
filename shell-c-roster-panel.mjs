// GENERIERT aus planner-ui/components/roster-panel.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Clash comparison of the Kader page (Mitglieder abgleichen, Clan vergleichen, Notfallbearbeitung, automatischer Abgleich) on the shell's own nodes.
// The existing page's functions do the work (cloud-sync.mjs: safeRosterRefresh, applyRoster, enableRosterEmergency, onAutoRosterChange); while this
// panel is registered (source.rosterSync.embed) they write their status, the difference list and the decisions to THESE nodes. Same ids, same texts, same rules.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, button } from "./shell-c-ui.mjs?v=1.74.0";

/** Texts of the existing page (drift-tested against cloud-app.html). */
export const ROSTER_COPY = {
  autoHint: "Neue Spieler und Rathauslevel werden abgeglichen, wenn der Planer geöffnet ist. Bestehende Aufstellungen bleiben geschützt.",
  autoResume: "Automatischen Abgleich wieder aktivieren",
  emergency: "Manuelle Notfallbearbeitung",
  compareTitle: "Aktuellen Clan vergleichen",
  compareIntro: "Prüfe neue, geänderte und ausgetretene Spieler vor dem Übernehmen. CWL-Aufstellungen und manuelle Regeln bleiben erhalten.",
  recheck: "↻ Erneut prüfen",
  apply: "Änderungen übernehmen",
  emptyLinked: "Nutze „Jetzt abgleichen“, um Spieler aus deinem Clash-Clan zu übernehmen.",
};

let slot = null;

function build() {
  const el = {};
  const n = (id, node) => { el[id] = node; node.dataset.rosterId = id; return node; };
  const sync = n("cloudMembersSyncBtn", h("button", { type: "button", class: "pl-btn primary", text: "↻ Jetzt abgleichen", "data-key": "roster-sync" }));
  const autoCheck = h("input", { type: "checkbox", checked: true, "data-key": "roster-auto" });
  const root = n("cloudMembersTools", surface({ title: "Mit Clash abgleichen" }, h("div", { class: "pl-stack", "data-key": "roster-panel" },
    sync,
    n("cloudAutoRosterInfo", h("div", { class: "pl-stack", hidden: true },
      h("p", { class: "pl-hint", text: ROSTER_COPY.autoHint }),
      n("autoRosterStatus", h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "roster-auto-status", text: "Noch kein Abgleich in dieser Sitzung." })),
      n("resumeAutoRosterLabel", h("label", { class: "pl-check", hidden: true }, n("settingsAutoRoster", autoCheck), h("span", { text: ROSTER_COPY.autoResume }))))),
    n("cloudEmergencyStatus", h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "roster-emergency-status", hidden: true })),
    n("cloudEmergencyEnable", h("button", { type: "button", class: "pl-btn", text: ROSTER_COPY.emergency, "data-key": "roster-emergency", hidden: true })),
    n("cloudRosterBox", h("section", { class: "pl-stack", "data-key": "roster-compare", "aria-label": ROSTER_COPY.compareTitle, hidden: true },
      h("h3", { text: ROSTER_COPY.compareTitle }), h("p", { class: "pl-muted", text: ROSTER_COPY.compareIntro }),
      n("cloudRosterStatus", h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "roster-status" })),
      n("cloudFetchRoster", h("button", { type: "button", class: "pl-btn", text: ROSTER_COPY.recheck, "data-key": "roster-recheck" })),
      n("cloudRosterDiff", h("div", { class: "pl-roster-diff", "data-key": "roster-diff", hidden: true })),
      n("cloudDepartedWarnings", h("div", { class: "pl-roster-warn", "data-key": "roster-warn", role: "group", "aria-live": "polite", hidden: true })),
      n("cloudApplyRoster", h("button", { type: "button", class: "pl-btn primary", text: ROSTER_COPY.apply, "data-key": "roster-apply", hidden: true })))))));
  root.hidden = true; // shown by the same rule as on the existing page (cloud clan with access), applied after every render
  return { el, root, source: null, instance: null };
}

/** The comparison panel (persistent: a running comparison, its result and the decisions survive navigation). Null when there is nothing to offer. */
export function rosterPanel(ctx) {
  const api = ctx.source.rosterSync, view = ctx.state.memberView;
  if (!api?.embed || !view?.cloud || view.viewer) return null;
  if (!slot || slot.source !== ctx.source) {
    const s = build();
    s.source = ctx.source;
    s.instance = api.embed(s.el);
    if (!s.instance) return null;
    s.el.cloudFetchRoster.addEventListener("click", () => s.instance.check());
    s.el.cloudMembersSyncBtn.addEventListener("click", () => s.instance.check());
    s.el.cloudApplyRoster.addEventListener("click", () => s.instance.apply());
    s.el.cloudEmergencyEnable.addEventListener("click", () => s.instance.emergency());
    s.el.settingsAutoRoster.addEventListener("change", ev => s.instance.autoChanged(ev));
    slot = s;
  }
  return slot.root;
}

/** Test and shutdown helper. */
export function resetRosterPanel() { slot?.instance?.destroy?.(); slot = null; }
