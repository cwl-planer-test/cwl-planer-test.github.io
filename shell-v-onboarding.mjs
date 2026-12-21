// GENERIERT aus planner-ui/views/onboarding.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { surface, field, button, banner, lockedPanel, row, list } from "./shell-c-ui.mjs?v=1.74.0";
import { guestStorageNote } from "./shell-c-guest-notice.mjs?v=1.74.0";

/** Entry for people without a connected clan: guest or freshly registered. */
export function renderOnboarding(ctx) {
  const { state } = ctx;
  const ob = state.onboarding;
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: state.role === "guest" ? "Willkommen" : "Clan verbinden" }),
    h("h1", { text: "Plane deine CWL" }), h("p", { class: "pl-sub", text: "Gib den Tag deines Clans ein. Du kannst sofort eine Aufstellung planen." })),
    h("div", { class: "pl-actions" }, ctx.helpButton("onboarding"))));

  const form = h("form", { class: "pl-stack", novalidate: true, onSubmit: e => { e.preventDefault(); ctx.loadClan(); } },
    field({ label: "Clan-Tag", id: "ob-tag", value: ob.tag, placeholder: "#2PQ", hint: ob.status === "idle" ? "Mit oder ohne #. Nur öffentliche Clan-Daten werden geladen." : null,
      error: ob.status === "error" ? ob.error?.message : null, key: "ob-tag", autocomplete: "off", inputmode: "text", maxlength: 16, onInput: v => ctx.setOnboardingTag(v) }),
    h("div", { class: "pl-actions" },
      h("button", { class: "pl-btn primary", type: "submit", "data-key": "ob-load", disabled: ob.status === "loading", "aria-busy": ob.status === "loading" ? "true" : null },
        icon(ob.status === "loading" ? "refresh" : "search"), h("span", { text: ob.status === "loading" ? "Clan wird geladen …" : "Clan laden" })),
      ob.status === "error" && ob.error?.code !== "invalid_tag" && ob.error?.code !== "not_found" ? button("Erneut versuchen", { onClick: () => ctx.loadClan(), key: "ob-retry" }) : null));
  page.append(h("div", { class: "pl-split" },
    h("div", { class: "pl-stack" }, surface({ title: "Clan über Tag auswählen", spot: true }, form),
      state.role === "guest" ? banner({ title: "Ohne Konto, nur in diesem Browser", iconName: "info", tone: "info", text: "Dein Entwurf wird in diesem Browser gespeichert (keine Cloud, kein Backup) und bleibt nach dem Neuladen erhalten. Zum Teilen und für Statistik brauchst du ein Konto." }) : null,
      guestStorageNote(state)),
    h("div", { class: "pl-stack" },
      surface({ title: "Mit Konto zusätzlich" }, list([
        row({ title: "Plan speichern und teilen", sub: "Mit Vize und Beobachtern gemeinsam planen", lead: "share", locked: state.role === "guest" }),
        row({ title: "Statistik und Spielerform", sub: "Private Auswertungen deines Clans", lead: "statistik", locked: state.role === "guest" }),
        row({ title: "Clan-Tools", sub: "Handlungsbedarf, Goldpass, Archiv, Backup", lead: "tools", locked: state.role === "guest" }),
      ]), state.role === "guest" ? h("div", { class: "pl-actions", style: "margin-top:12px" }, button("Anmelden oder registrieren", { variant: "primary", onClick: ctx.openAuth, key: "ob-auth" })) : null),
      surface({ title: "Altes Offline-Backup?" }, h("p", { class: "pl-muted", text: state.legacy.localFound ? "In diesem Browser liegen Daten des Offline-Planers. Du kannst sie einmalig als Gast-Entwurf öffnen. Sie bleiben unverändert, nichts wird hochgeladen." : "Du kannst ein altes Backup einmalig als Gast-Entwurf öffnen. Das Backup bleibt unverändert, nichts wird hochgeladen." }),
        h("div", { class: "pl-actions", style: "margin-top:10px" }, button(state.legacy.localFound ? "Altdaten prüfen" : "Backup prüfen", { onClick: () => ctx.navigate("clan-konto", "altdaten"), iconName: "upload", key: "ob-legacy" }))))));
  return page;
}
