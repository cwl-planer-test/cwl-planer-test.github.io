// GENERIERT aus planner-ui/components/save-status.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Honest save state of the live app: what the Cloud badge of the existing app says, plus the open draft of a Vize.
// Nothing is shown without data from the source (no invented "saved").
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { banner, button, chip, surface } from "./shell-c-ui.mjs?v=1.74.0";

export const saveTone = s => s.error || s.conflict || s.offline ? "warn" : /gespeichert$/.test(s.text) ? "good" : "info";

/** Save state of the existing app, shown in the shell frame on every view (also the embedded ones). Conflict gets the same action as the badge. */
export function saveStatusLine(ctx) {
  const s = ctx.state.saveStatus;
  if (!s) return null;
  const label = s.offline && !s.error ? "Offline" : s.text;
  return h("div", { class: "pl-savestatus", role: "status", "aria-live": "polite", "data-key": "save-status" },
    chip(label, saveTone(s), s.error || s.conflict || s.offline ? "alert" : null),
    s.conflict ? button("Konflikt prüfen", { key: "conflict-open", variant: "quiet", onClick: ctx.openConflict }) : null);
}

const ISSUE_BUTTON = { export: ["JSON-Backup jetzt sichern", "primary"], retry: ["Speichern erneut versuchen", ""], accept: ["Wiederhergestellten Stand übernehmen", "primary"], import: ["Backup wiederherstellen", ""] };
/** Browser storage trouble (data may exist only in the open window): same warning and safe actions as the existing app. */
export function storageIssueBanner(ctx) {
  const i = ctx.state.storageIssue;
  if (!i) return null;
  return banner({ title: "Lokaler Speicher benötigt Aufmerksamkeit", text: i.message, tone: "warn", iconName: "alert",
    actions: i.actions.map(a => button(ISSUE_BUTTON[a][0], { variant: ISSUE_BUTTON[a][1], key: "storage-" + a, onClick: () => ctx.recoveryAction(a) })) });
}

/** Banner for a Vize with an open draft on a released plan, with the own submit dialog (never the hidden confirmation of the existing app). */
export function draftBanner(ctx) {
  const r = ctx.state.review;
  if (!r?.isEditor || !r.planReleased) return null;
  if (!r.hasDraft) return r.pending ? banner({ title: "Vorschlag eingereicht", text: `${r.pending} ${r.pending === 1 ? "Vorschlag wartet" : "Vorschläge warten"} auf den Clanführer.`, tone: "info", iconName: "info" }) : null;
  return banner({ title: "Dein Entwurf ist noch nicht eingereicht", tone: "warn", iconName: "alert",
    text: "Erst nach Freigabe durch den Clanführer werden Änderungen übernommen." + (r.planningOk ? "" : " Bitte beheb zuerst die Konflikte in der Planung."),
    actions: [button("Vorschlag einreichen", { variant: "primary", key: "draft-submit", disabled: !r.planningOk, onClick: ctx.openSubmitDraft })] });
}

const hasReview = r => Boolean(r && !r.paused && (r.isOwner || r.isEditor));
const STATUS = { pending: "Eingereicht", accepted: "Angenommen", rejected: "Abgelehnt", stale: "Veraltet", withdrawn: "Zurückgezogen" };

/**
 * Plan release and suggestions, the same states and texts as the plan panel of the existing app:
 * the owner releases or reopens the plan and accepts or rejects suggestions, a Vize sees and withdraws their own.
 * Shown only when the source reports review data (cloud clan, owner or Vize).
 */
export function reviewPanel(ctx) {
  const r = ctx.state.review;
  if (!hasReview(r) || !ctx.state.reviewOpen) return null;
  const locked = r.planReleased, owner = r.isOwner, pending = r.suggestions.filter(s => s.status === "pending").length;
  const hint = owner
    ? (locked ? "Du kannst weiterhin direkt bearbeiten. Vize senden Vorschläge, die du übernehmen oder ablehnen kannst." : "Du und deine Vize könnt den Plan gemeinsam bearbeiten. Nach der Freigabe reichen Vize Änderungen nur noch als Vorschlag ein.")
    : (locked ? "Du kannst Spieler und Tagesregeln ändern, aber erst durch „Vorschlag einreichen“ gelangt der Entwurf zum Clanführer." : "Deine Änderungen werden direkt für alle gespeichert.");
  const items = r.suggestions.map(s => h("div", { class: "pl-suggestion", "data-key": "sug:" + s.id },
    h("div", { class: "pl-row-main" }, h("span", { class: "pl-row-title", text: owner ? "Vorschlag von " + (s.author || "Vize") : "Dein Vorschlag · " + (STATUS[s.status] || s.status) }),
      s.submittedAt ? h("span", { class: "pl-row-sub", text: new Date(s.submittedAt).toLocaleString("de-AT", { dateStyle: "short", timeStyle: "short" }) }) : null),
    h("ul", { class: "pl-steps", "data-key": "sug-changes:" + s.id }, (s.changes.length ? s.changes : ["Vorgeschlagene Planänderung"]).slice(0, 12).map(c => h("li", {}, h("span", { text: c })))),
    s.status === "pending" ? h("div", { class: "pl-actions" }, owner
      ? [button("Übernehmen", { variant: "primary", key: "sug-accept:" + s.id, onClick: () => ctx.decideSuggestion(s.id, "accept") }), button("Ablehnen", { key: "sug-reject:" + s.id, onClick: () => ctx.decideSuggestion(s.id, "reject") })]
      : [button("Zurückziehen", { key: "sug-withdraw:" + s.id, onClick: () => ctx.decideSuggestion(s.id, "withdraw") })]) : null));
  return surface({ title: "Planfreigabe", cls: "pl-release", actions: h("span", { class: "pl-release-state" }, owner && pending ? chip(`${pending} ${pending === 1 ? "Vorschlag" : "Vorschläge"} offen`, "warn") : null, chip(locked ? "Freigegeben" : "Offen", locked ? "good" : "gold")) },
    h("p", { class: "pl-muted", "data-key": "review-hint", text: hint }),
    owner ? h("div", { class: "pl-actions" }, button(locked ? "Plan wieder öffnen" : "Plan freigeben", { variant: locked ? "" : "primary", key: "release-toggle", disabled: !locked && !r.planningOk, title: !locked && !r.planningOk ? "Zuerst Konflikte bei Einsatzzielen und Tagesregeln beheben." : null, onClick: ctx.toggleRelease })) : null,
    items.length ? h("div", { class: "pl-stack", style: "margin-top:12px" }, items) : (!owner && locked ? h("p", { class: "pl-muted", style: "margin-top:10px", text: "Noch keine Vorschläge eingereicht. Deine Änderungen werden erst nach dem Einreichen verschickt." }) : null));
}

/** Button in the head of the Kader page: shows the state of the release and opens the panel. It takes no line of its own away from the member list. */
export function reviewToggle(ctx) {
  const r = ctx.state.review;
  if (!hasReview(r)) return null;
  const open = ctx.state.reviewOpen === true, pending = r.isOwner ? r.suggestions.filter(s => s.status === "pending").length : 0;
  return h("button", { type: "button", class: "pl-btn pl-release-toggle", "data-key": "review-toggle", "aria-expanded": String(open), onClick: () => ctx.set({ reviewOpen: !open }) },
    h("span", { text: "Planfreigabe" }), pending ? chip(`${pending} offen`, "warn") : chip(r.planReleased ? "Freigegeben" : "Offen", r.planReleased ? "good" : "gold"), icon("chevron", "pl-release-chevron"));
}

/** Plan page: the release itself is managed on the Kader page; only suggestions waiting for the owner are announced here. */
export function pendingSuggestionsBanner(ctx) {
  const r = ctx.state.review, n = r && !r.paused && r.isOwner ? r.suggestions.filter(s => s.status === "pending").length : 0;
  return n ? banner({ title: `${n} ${n === 1 ? "Vorschlag" : "Vorschläge"} offen`, text: "Ein Vize hat Änderungen am freigegebenen Plan eingereicht.", tone: "info", iconName: "info",
    actions: [button("Vorschläge ansehen", { key: "to-suggestions", onClick: () => { ctx.set({ reviewOpen: true }); ctx.navigate("kader"); } })] }) : null;
}
