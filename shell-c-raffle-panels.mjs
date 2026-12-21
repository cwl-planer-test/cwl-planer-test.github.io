// GENERIERT aus planner-ui/components/raffle-panels.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// CWL-Goldpass and Grind raffles in the shell: the SAME view modules as the existing page (cwl-goldpass-view.mjs, cwl-activity-campaign-view.mjs),
// created into persistent containers of the shell (source.raffle). Requests, rules, draw and handover logic stay in those modules and in the existing
// cloud module; the shell supplies the frame, the access check, the confirmation dialog and the styling bridge (.pl-lp in components.css).
// A view is created on first use and dropped as soon as the account or clan scope changes; nothing of an old clan stays visible.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { askDialog } from "./shell-c-legacy-dialog.mjs?v=1.74.0";

const confirmWith = async (message, { title = "Bitte bestätigen", confirmText = "Bestätigen", danger = false } = {}) =>
  (await askDialog({ title, message, buttons: [{ value: "confirm", text: confirmText, primary: !danger, danger }, { value: "cancel", text: "Abbrechen" }] })).value === "confirm";
const LOADING = { cwl: "Vorschau wird geladen …", grind: "Verlosungen werden geladen …" };
const FAILED = { cwl: "Goldpass-Vorschau konnte nicht geladen werden. Bitte erneut öffnen.", grind: "Verlosung konnte nicht geladen werden. Bitte erneut öffnen." };
export const RAFFLE_COPY = {
  cwl: { lead: "Regeln je CWL-Saison einstellen, Gewinnchancen prüfen und nach bestätigten Ergebnissen einmalig offiziell ziehen.", explainTitle: "So werden die Chancen berechnet", explain: "Spieler werden anhand ihres Clash-Tags und tatsächlich belegter CWL-Einsätze berücksichtigt, nicht anhand geplanter Aufstellungen. Die empfohlene Vorlage zählt 1 Los je durchgeführtem Angriff und 3 Zusatzlose je Dreier. Mindestanzahl an Dreiern und Ausschluss bei bestätigten Fehlangriffen sind einstellbar. Bestehende Regeln bleiben gültig. Startlose gelten, wenn aktiviert, nur einmal pro Teilnehmer. Die Chance entspricht den eigenen Losen geteilt durch alle gültigen Lose. Die Testziehung ist unverbindlich und speichert nichts; die Losbahn enthüllt nur das bereits ermittelte Ergebnis. Veranstalter bitte ausdrücklich kennzeichnen; Discord-Mitgliedschaft ist nicht automatisch bekannt. Bei laufenden oder unvollständigen Runden kann sich die Vorschau ändern. Der Server bestätigt die vollständigen Rundenergebnisse und speichert die Regeln je Saison. Erst nach ausdrücklicher Bestätigung wird ein Gewinner zufällig und entsprechend den Losgewichten gezogen. Das offizielle Ergebnis bleibt unverändert. Kein automatischer Kauf oder Versand eines Goldpasses." },
  grind: { lead: "Zeitraum und erreichbare Ziele festlegen, Fortschritt verfolgen und nach Abschluss einen Gewinner ziehen." },
};
const scopeOf = c => c ? c.clanId + "|" + c.clanTag + "|" + c.session : null;

const slots = new Map();
/** Persistent container for one raffle kind ("cwl" or "grind"); a notice when the existing rules would not offer the raffle; null without module support. */
export function rafflePanel(ctx, kind) {
  const api = ctx.source.raffle;
  if (!api) return null;
  let slot = slots.get(kind);
  if (!slot || slot.source !== ctx.source) {
    slot?.view?.destroy?.();
    const root = h("div", { class: "pl-lp", "data-key": "raffle:" + kind });
    const notice = h("p", { class: "statusline", "data-key": "raffle-unavailable", text: "Die Verlosung steht dem Clanführer eines mit Clash verknüpften Clans zur Verfügung." });
    slot = { source: ctx.source, root, notice, view: null, scope: null, token: 0, loading: false };
    slots.set(kind, slot);
  }
  const c = api.context(kind), next = scopeOf(c);
  const retained = slot.view?.accessChanged?.(c);
  if (!c || (slot.scope !== null && slot.scope !== next) || (slot.view && retained === false)) { slot.token++; slot.view = null; slot.scope = null; slot.loading = false; slot.root.replaceChildren(); }
  if (!c) return slot.notice;
  const reopen = !slot.root.isConnected;
  if (!slot.view && !slot.loading) {
    slot.loading = true; slot.scope = next; const token = ++slot.token;
    slot.root.textContent = LOADING[kind];
    api.create(kind, { root: slot.root, confirm: confirmWith, isActive: () => slot.root.isConnected })
      .then(view => {
        const now = api.context(kind);
        if (token !== slot.token || !now || scopeOf(now) !== next) return;
        slot.view = view; slot.loading = false; view.open();
      })
      .catch(() => { if (token === slot.token) { slot.loading = false; slot.root.textContent = FAILED[kind]; } });
  } else if (slot.view && reopen) slot.view.open();
  return slot.root;
}
export function resetRaffles() { for (const s of slots.values()) s.view?.destroy?.(); slots.clear(); }
