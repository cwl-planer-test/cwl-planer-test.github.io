// GENERIERT aus planner-ui/components/guest-notice.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Honest copy for the browser-local guest draft (decision 18.12., #356). Shared by Plan, Onboarding and Clan & Konto.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { banner, button } from "./shell-c-ui.mjs?v=1.74.0";

export const STORAGE_NOTICE = Object.freeze({
  quota: "Der Speicher dieses Browsers ist voll. Der Entwurf geht beim Neuladen verloren.",
  unavailable: "Dieser Browser erlaubt kein Speichern (z. B. privater Modus). Der Entwurf geht beim Neuladen verloren.",
  too_large: "Der Entwurf ist zu groß zum Speichern. Er geht beim Neuladen verloren.",
  clear_failed: "Der Entwurf konnte nicht aus dem Browser-Speicher gelöscht werden. Er bleibt beim Neuladen erhalten.",
  corrupt: "Ein früher gespeicherter Entwurf war nicht lesbar und wurde ignoriert.",
  newer: "Ein gespeicherter Entwurf stammt von einer neueren App-Version. Er bleibt unverändert und wird nicht überschrieben.",
  newer_blocked: "Ein gespeicherter Entwurf stammt von einer neueren App-Version. Er bleibt unverändert und wird nicht überschrieben.",
});

export const fmtSaved = ms => Number.isFinite(ms) ? new Date(ms).toLocaleString("de-AT", { dateStyle: "short", timeStyle: "short" }) : null;

/** Banner for guests. `draft` = the draft came from a tag lookup / legacy backup and is stored in this browser. */
export function guestBanner(ctx) {
  const { state } = ctx, g = state.guest;
  if (state.role !== "guest") return null;
  const note = STORAGE_NOTICE[g.storage];
  if (state.localProfile) { // the profile of the existing app in this browser, not a preview
    return banner({ title: "Lokales Profil", iconName: "info", tone: "info", text: "Dieser Plan ist nur in diesem Browser gespeichert. Zum gemeinsamen Planen im Clan und für Cloud-Sicherung melde dich an.",
      actions: [button("Anmelden oder registrieren", { variant: "primary", onClick: ctx.openAuth, key: "guest-auth" })] });
  }
  if (!g.source) {
    return banner({ title: "Gastmodus · Vorschau", iconName: "info", tone: "info", text: "Dieser Clan stammt aus der Vorschau und wird nicht gespeichert. Zum Speichern in der Cloud und gemeinsamen Planen anmelden.",
      actions: [button("Anmelden oder registrieren", { variant: "primary", onClick: ctx.openAuth, key: "guest-auth" })] });
  }
  const saved = fmtSaved(g.savedAt);
  return banner({ title: "Gastmodus · Entwurf in diesem Browser", iconName: note ? "alert" : "info", tone: note ? "warn" : "info",
    text: "Dein Entwurf ist nur in diesem Browser gespeichert: keine Cloud, kein Backup, keine automatische Übernahme in ein Konto." + (saved ? ` Zuletzt gespeichert: ${saved}.` : "") + (note ? " " + note : ""),
    actions: [button("Anmelden oder registrieren", { variant: "primary", onClick: ctx.openAuth, key: "guest-auth" }), button("Entwurf zurücksetzen", { onClick: ctx.confirmResetGuest, key: "guest-reset" })] });
}

/** Storage problems that matter on the empty onboarding screen (e.g. an unreadable earlier draft). */
export function guestStorageNote(state) {
  const note = state.role === "guest" ? STORAGE_NOTICE[state.guest.storage] : null;
  return note ? banner({ title: "Hinweis zum Browser-Speicher", iconName: "alert", tone: "warn", text: note }) : null;
}
