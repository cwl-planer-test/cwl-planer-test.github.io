// GENERIERT aus planner-ui/views/einstellungen.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, segmented, button, chip, isUnwired } from "./shell-c-ui.mjs?v=1.74.0";
import { extensionsSurface } from "./shell-c-extension-list.mjs?v=1.74.0";
import { rulesPanel, profilesPanel, backupPanel } from "./shell-c-settings-panels.mjs?v=1.74.0";

const SUBPAGES = {
  regeln: { title: "CWL-Regeln & Grunddaten", hint: "Kriegsgröße, Anzahl der Tage und automatische Mitgliederpflege.", panel: rulesPanel },
  profile: { title: "Clanprofile", hint: "Lokale Clanprofile verwalten. Cloud-Clans findest du unter Clan & Konto.", panel: profilesPanel },
  backup: { title: "Backup & Import", hint: "Daten sichern, wiederherstellen und Plan-Dateien einlesen.", panel: backupPanel },
};

export const THEME_OPTIONS = [{ value: "dark", label: "Dunkel" }, { value: "light", label: "Hell" }, { value: "system", label: "System" }];

/** Compact app settings. Used both as the gear quick menu (compact) and as the full page. */
export function themeControl(ctx) {
  return segmented(THEME_OPTIONS, ctx.theme.mode, v => { ctx.theme.set(v); ctx.set({ themeMode: v }); }, { label: "Darstellung", key: "theme", role: "group" });
}

export function renderEinstellungen(ctx) {
  const { state } = ctx;
  const page = h("div", { class: "pl-page" });
  const sub = SUBPAGES[state.sub];
  if (sub && ctx.source.settings) { // native pages for the plan and data settings (same functions as the settings of the existing app)
    page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Einstellungen" }), h("h1", { text: sub.title }), h("p", { class: "pl-sub", text: sub.hint })),
      h("div", { class: "pl-actions" }, button("Zurück", { onClick: () => ctx.navigate("einstellungen"), iconName: "back", variant: "quiet", key: "set-back" }), ctx.helpButton("einstellungen"))));
    page.append(sub.panel(ctx));
    return page;
  }
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "App" }), h("h1", { text: "Einstellungen" }), h("p", { class: "pl-sub", text: "Darstellung, Clanwechsel und Hilfe." })), h("div", { class: "pl-actions" }, ctx.helpButton("einstellungen"))));
  page.append(h("div", { class: "pl-split" }, h("div", { class: "pl-stack" },
    surface({ title: "Darstellung" }, h("p", { class: "pl-muted", style: "margin-bottom:10px", text: "System folgt der Einstellung deines Geräts. Animationen folgen „Bewegung reduzieren“ deines Geräts." }), themeControl(ctx),
      h("div", { style: "margin-top:12px" }, h("span", { class: "pl-chip", text: "Aktiv: " + (ctx.theme.resolved === "dark" ? "Dunkel" : "Hell") }))),
    surface({ title: "Clan wechseln", flush: true }, state.role === "guest" ? h("p", { class: "pl-muted pl-inset", text: "Als Gast gibt es einen Clan pro Sitzung. Lade einen anderen Tag, um zu wechseln." }) : list(ctx.clanChoices().map(c => row({ title: c.name, sub: c.tag || "ohne Tag", lead: "tools", trail: c.active ? chip("Aktiv", "good", "check") : null, onClick: () => ctx.switchClanChoice(c), key: "sw:" + (c.tag || c.id) }))))),
    h("div", { class: "pl-stack" },
    ...(ctx.source.settings ? [surface({ title: "Plan und Daten", flush: true }, list([
      row({ title: "Clan & Konto", sub: "Clans, Zugänge, Einladungen und Anmeldung", lead: "user", chevron: true, onClick: () => ctx.navigate("clan-konto"), key: "set-account" }),
      // A Clash-linked clan gets war size and length from Clash; a signed-in cloud account has no local profiles to manage.
      ...(ctx.source.settings.config?.()?.apiLinked ? [] : [
      row({ title: "CWL-Regeln & Grunddaten", sub: "Kriegsgröße, Anzahl der Tage, automatische Mitgliederpflege", lead: "gear", chevron: true, onClick: () => ctx.navigate("einstellungen", "regeln"), key: "set-rules" })]),
      ...(ctx.source.settings.profiles?.()?.cloud ? [] : [
      row({ title: "Clanprofile", sub: "Lokale Clanprofile verwalten", lead: "tools", chevron: true, onClick: () => ctx.navigate("einstellungen", "profile"), key: "set-profiles" })]),
      row({ title: "Backup & Import", sub: "Daten sichern, wiederherstellen und Plan-Dateien einlesen.", lead: "backup", chevron: true, onClick: () => ctx.navigate("einstellungen", "backup"), key: "set-backup" })]))] : []),
    surface({ title: "Archiv, Hilfe und App", flush: true }, list([
      ...(state.variant === "B" ? [row({ title: "CWL-Archiv", sub: "Vergangene CWLs, Kriegstage und Einsätze", lead: "archive", chevron: true, onClick: () => ctx.navigate("archiv"), key: "set-archiv" })] : []), // variant A has it under "Mehr"
      row({ title: "Hilfe und Fragen", sub: "Anleitungen, FAQ, Installation", lead: "help", chevron: true, onClick: () => ctx.navigate("hilfe"), key: "set-help" }),
      row({ title: "Als App installieren", sub: "iPhone, Android und PC ohne App Store", lead: "install", chevron: true, onClick: () => ctx.navigate("install"), key: "set-install" }),
      row({ title: "Update-Verlauf", sub: "Was ist neu? Alle Änderungen bis heute", lead: "info", chevron: true, onClick: () => ctx.navigate("updates"), key: "set-updates" }),
      ...(isUnwired(ctx.source, "report") ? [] : [row({ title: "Problem melden", sub: "Privat, mit Vorschau der Angaben", lead: "flag", chevron: true, onClick: ctx.openReport, key: "set-report" })])])),
    ...(state.variant === "B" ? [extensionsSurface(ctx)].filter(Boolean) : []), // variant A lists extensions under "Mehr"
    surface({ title: "Version" }, h("p", { class: "pl-muted", "data-key": "app-version", text: ctx.source.version ? `CWL Planer ${ctx.source.version}. Die Versionsnotizen stehen im Update-Verlauf.` : "Vorschau der neuen App-Shell. Die Versionsnotizen der Cloud-App stehen im Update-Verlauf." })))));
  return page;
}
