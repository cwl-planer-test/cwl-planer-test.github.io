// GENERIERT aus planner-ui/components/settings-panels.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Settings pages of the shell: CWL base data (Regeln), local profiles and Backup & Import. They show the same fields, limits, locks and texts as the
// settings of the existing app and write through the SAME functions (source.settings): war size and number of wars (`setSlots`, `changeDays`),
// profile actions of the offline planner (the same buttons and prompts), the local backup file import (`importBackupFile`) and, for Cloud clans,
// second instances of the portable cloud backup (#178) and of the plan restore points on the shell's own nodes (same modules, same RPCs).
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, button, banner, field } from "./shell-c-ui.mjs?v=1.74.0";
import { askDialog } from "./shell-c-legacy-dialog.mjs?v=1.74.0";

const LOCAL_TIME = { dateStyle: "medium", timeStyle: "short" };
const fmtDate = ms => new Date(ms).toLocaleString("de-AT", LOCAL_TIME);

export const SETTINGS_COPY = {
  rulesNote: "Mit Clash verbunden: Größe und Kriegszahl kommen automatisch aus der Liga. Ohne Cloud-Verknüpfung kannst du manuell planen, auch mit historischen oder eigenen Formaten bis 50 Spielern pro Krieg.",
  lockPlayed: "🔒 Sobald eine CWL läuft, bleiben Kriegsgröße und Anzahl Kriege gesperrt. Für andere Grunddaten eine neue CWL starten.",
  lockApi: "Clash bestimmt die CWL-Kriegsgröße und Anzahl der Kriege. Nach einer offiziellen Auslosung übernimmt die App die Werte automatisch; bei unbekannten Daten bleibt die bisherige Planung erhalten.",
  viewer: "Als Beobachter kannst du die CWL-Regeln ansehen, aber nicht bearbeiten.",
  restricted: "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich",
  roster: "Den automatischen Abgleich, seinen Status und die manuelle Prüfung findest du direkt im Kader-Tab.",
  profileIntro: "Jedes Profil hat eine eigene Mitgliederliste, Regeln, aktuelle CWL und CWL-Archive.",
  profilesCloud: "Lokale Clanprofile verwalten. Cloud-Clans findest du unter Clan & Konto.",
  backupLocal: "Lokale Plan-Dateien exportieren oder eine JSON-Sicherung einlesen.",
  backupCloud: "Vollständige Clan-Daten sichern und eine Datei erst nach Prüfung in neue Ersatzclans wiederherstellen.",
  noteLocal: "Im lokalen Planer werden Änderungen auf diesem Gerät gespeichert. Für einen Gerätewechsel empfiehlt sich ein Backup.",
  noteCloud: "Im gemeinsamen Clan werden Änderungen online gespeichert. Erstelle bei Bedarf zusätzlich eine eigene Sicherung.",
  planImport: "Nur für alte lokale Plan-Dateien: ersetzt den aktuellen gemeinsamen Plan, nicht die vollständigen Clan-Daten. Nutze für einen Gerätewechsel das portable Backup oben.",
  snapshots: "Bis zu fünf Sicherungsstände des gemeinsamen CWL-Plans. Nur der Besitzer kann einen alten Planstand wiederherstellen. Kriegsstatistiken, Benutzerkonten und Zugriffsrechte sind nicht enthalten.",
};

const report = (ctx, res) => { if (res && !res.ok && res.reason !== "cancelled") ctx.toast(res.message || ctx.commandMessage(res.reason)); return res; };
const note = (text, key, cls = "pl-muted") => h("p", { class: cls, "data-key": key, text });

/* ----------------------------------------------------------------------------------------------- CWL base data */

/** War size and number of wars. Same limits and locks as the two fields of the settings of the existing app. */
export function rulesPanel(ctx) {
  const api = ctx.source.settings, cfg = api?.config?.();
  if (!cfg) return surface({ title: "CWL-Grunddaten" }, note("Die Grunddaten stehen gerade nicht zur Verfügung.", "cfg-unavailable"));
  const locked = cfg.viewer || cfg.apiLinked || cfg.played || cfg.restricted;
  const custom = ![15, 30].includes(cfg.slots);
  const commit = async (fieldName, value, input) => {
    const res = await api.setConfig(fieldName, value);
    if (!res.ok) ctx.toast(res.message || ctx.commandMessage(res.reason));
    else if (res.draft) ctx.toast("Entwurf geändert · noch nicht eingereicht");
    // the fields always show what is stored (a refused or cancelled change leaves the old value, a clamped one shows the clamped value)
    const now = api.config?.();
    if (now) { days.value = String(now.days); slots.value = String(now.slots); if (![15, 30].includes(now.slots)) { preset.value = "custom"; slots.hidden = false; } else { preset.value = String(now.slots); slots.hidden = true; } }
  };
  const preset = h("select", { class: "pl-select", disabled: locked, "data-key": "cfg-slots-preset", "aria-label": "Spieler pro Krieg" },
    h("option", { value: "15", text: "15 Spieler" }), h("option", { value: "30", text: "30 Spieler" }), h("option", { value: "custom", text: "Individuell / Event …" }));
  preset.value = custom ? "custom" : String(cfg.slots);
  const slots = h("input", { class: "pl-input", type: "number", min: "1", max: "50", disabled: locked, "data-key": "cfg-slots-custom", "aria-label": "Individuelle Spielerzahl pro Krieg" });
  slots.value = String(cfg.slots);
  slots.hidden = preset.value !== "custom";
  preset.addEventListener("change", () => { if (preset.value === "custom") { slots.hidden = false; slots.focus(); } else { slots.hidden = true; commit("slots", Number(preset.value), null); } });
  slots.addEventListener("change", () => commit("slots", slots.value, slots));
  const days = h("input", { class: "pl-input", type: "number", min: "1", max: "7", disabled: locked, "data-key": "cfg-days", "aria-label": "Anzahl Kriege" });
  days.value = String(cfg.days);
  days.addEventListener("change", () => commit("days", days.value, days));
  const lockText = cfg.restricted ? SETTINGS_COPY.restricted : cfg.apiLinked ? SETTINGS_COPY.lockApi : cfg.played ? SETTINGS_COPY.lockPlayed : null;
  return h("div", { class: "pl-stack" },
    cfg.viewer ? banner({ title: "Nur ansehen", text: SETTINGS_COPY.viewer, iconName: "lock", tone: "info" }) : null,
    surface({ title: "CWL-Grunddaten" },
      h("div", { class: "pl-field" }, h("label", { text: "Spieler pro Krieg" }), preset, slots),
      h("div", { class: "pl-field" }, h("label", { text: "Anzahl Kriege" }), days),
      lockText ? note(lockText, "cfg-lock", "pl-hint") : null,
      note(SETTINGS_COPY.rulesNote, "cfg-note", "pl-hint")),
    surface({ title: "Clash-Mitglieder" }, note(SETTINGS_COPY.roster, "cfg-roster")));
}

/* ----------------------------------------------------------------------------------------------- local profiles */

/** Local profiles of the offline planner; a Cloud clan lists its clans under Clan & Konto. */
export function profilesPanel(ctx) {
  const api = ctx.source.settings, info = api?.profiles?.();
  if (!info) return surface({ title: "Clanprofile" }, note("Die Profile stehen gerade nicht zur Verfügung.", "prof-unavailable"));
  if (info.cloud) return surface({ title: "Clanprofile" }, note(SETTINGS_COPY.profilesCloud, "prof-cloud"),
    h("div", { class: "pl-actions", style: "margin-top:12px" }, button("Clan & Konto öffnen", { variant: "primary", key: "prof-open-account", onClick: () => ctx.navigate("clan-konto") })));
  const run = async (action, arg) => report(ctx, await api.localProfile(action, arg));
  const active = info.items.find(p => p.id === info.activeId);
  return h("div", { class: "pl-stack" },
    surface({ title: "Profile / Clans", actions: chip(info.items.length + " Profil" + (info.items.length === 1 ? "" : "e"), "good") },
      h("p", { class: "pl-row-title", "data-key": "prof-active", text: active?.name ?? "" }), note(SETTINGS_COPY.profileIntro, "prof-intro")),
    surface({ title: "Profil wählen", flush: true }, list(info.items.map(p => row({ title: p.name, sub: p.members + " Mitglieder · " + p.archives + " Archive", lead: "tools",
      trail: p.id === info.activeId ? chip("Aktiv", "good", "check") : null, onClick: p.id === info.activeId ? null : () => run("select", p.id), key: "prof:" + p.id })))),
    surface({ title: "Aktionen" }, h("div", { class: "pl-actions" },
      button("+ Neues Profil", { onClick: () => run("create"), key: "prof-new" }),
      button("Profil duplizieren", { onClick: () => run("duplicate"), key: "prof-copy" }),
      button("Umbenennen", { onClick: () => run("rename"), key: "prof-rename" }),
      button("Profil löschen", { variant: "danger", onClick: () => run("delete"), key: "prof-delete" }),
      button("⚠ Profil vollständig zurücksetzen", { variant: "danger", onClick: () => run("reset"), key: "prof-reset" }))));
}

/* ----------------------------------------------------------------------------------------------- backup & import */

let backupSlot = null;

function buildBackup(api) {
  const el = {};
  const n = (id, node) => { el[id] = node; return node; };
  const btn = (id, label, cls = "pl-btn", extra = {}) => n(id, h("button", { type: "button", class: cls, text: label, ...extra }));
  // local part (offline planner); the portable module shows it only without a Cloud clan
  const lastText = h("b", { text: "noch nie" });
  const local = n("localBackupActions", h("div", { class: "pl-actions", "data-key": "bk-local" },
    h("button", { type: "button", class: "pl-btn", text: "Aktuelles Profil exportieren", "data-key": "bk-export-profile" }),
    h("button", { type: "button", class: "pl-btn", text: "Komplettes Backup erstellen", "data-key": "bk-export-all" }),
    h("button", { type: "button", class: "pl-btn", text: "Backup wiederherstellen", "data-key": "bk-import" })));
  const localFile = h("input", { type: "file", accept: "application/json,.json", hidden: true, "data-key": "bk-import-file" });
  const localLast = n("localBackupLast", h("p", { class: "pl-muted", "data-key": "bk-last" }, "Letztes manuelles Backup: ", lastText));
  // portable cloud backup
  const portable = n("cloudPortableBackupSection", h("section", { class: "pl-stack", "aria-labelledby": "pl-portable-title", "data-key": "bk-portable", hidden: true },
    h("div", { class: "pl-sechead" }, h("div", {}, n("cloudPortableTitle", h("h3", { id: "pl-portable-title" })), n("cloudPortableIntro", h("p", { class: "pl-muted" }))),
      h("label", { class: "pl-field" }, n("cloudPortableLanguageLabel", h("span")),
        n("cloudPortableLanguage", h("select", { class: "pl-select" }, h("option", { value: "de", text: "Deutsch", selected: true }), h("option", { value: "en", text: "English" }))))),
    h("label", { class: "pl-field" }, n("cloudPortableScopeLabel", h("span")),
      n("cloudPortableScope", h("select", { class: "pl-select", "data-key": "bk-scope" }, n("cloudPortableScopeAll", h("option", { value: "all", selected: true })), n("cloudPortableScopeCurrent", h("option", { value: "current" }))))),
    h("div", { class: "pl-actions" }, btn("cloudPortableDownload", "", "pl-btn primary", { "data-key": "bk-download" }), btn("cloudPortableRestore", "", "pl-btn", { "data-key": "bk-restore" })),
    n("cloudPortableFile", h("input", { type: "file", accept: ".json,application/json", hidden: true, "data-key": "bk-file" })),
    n("cloudPortableDisclaimer", h("p", { class: "pl-hint" })),
    n("cloudPortableStatus", h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "bk-status" })),
    n("cloudPortableFileInfo", h("div", { class: "pl-stack", hidden: true })),
    n("cloudPortableTargets", h("div", { class: "pl-stack", hidden: true })),
    btn("cloudPortablePreview", "", "pl-btn", { hidden: true, "data-key": "bk-preview" }),
    n("cloudPortablePreviewResult", h("div", { class: "pl-stack", hidden: true })),
    btn("cloudPortableApply", "", "pl-btn danger", { hidden: true, "data-key": "bk-apply" })));
  // older plan file + automatic plan restore points
  const planStatus = n("cloudBackupStatus", h("p", { class: "pl-hint", "aria-live": "polite", "data-key": "snap-status" }));
  const importStatus = h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "plan-import-status" });
  const snapshots = h("details", { class: "pl-minor", "data-key": "snap-details" }, h("summary", { text: "Automatische Plan-Sicherungspunkte" }),
    h("p", { class: "pl-muted", text: SETTINGS_COPY.snapshots }),
    h("div", { class: "pl-actions" }, btn("cloudLoadSnapshots", "Sicherungspunkte anzeigen", "pl-btn", { "data-key": "snap-load" })),
    h("label", { class: "pl-field" }, h("span", { text: "Gespeicherter Stand" }),
      n("cloudSnapshotSelect", h("select", { class: "pl-select", "aria-label": "Wiederherstellungspunkt", "data-key": "snap-select" }, h("option", { value: "", text: "Noch keine Sicherung ausgewählt" })))),
    h("div", { class: "pl-actions" }, btn("cloudDownloadSnapshot", "Als JSON herunterladen", "pl-btn", { disabled: true, "data-key": "snap-download" }),
      btn("cloudRestoreSnapshot", "Stand wiederherstellen", "pl-btn danger", { hidden: true, disabled: true, "data-key": "snap-restore" })), planStatus);
  const planFile = n("cloudImportFile", h("input", { type: "file", accept: "application/json,.json", "data-key": "plan-file", "aria-label": "Ältere Plan-Datei" }));
  const planImport = h("details", { class: "pl-minor", "data-key": "plan-import" }, h("summary", { text: "Erweiterte Wiederherstellung · nur CWL-Plan" }),
    h("h4", { text: "Ältere lokale Plan-Datei übernehmen" }), h("p", { class: "pl-muted", text: SETTINGS_COPY.planImport }), planFile,
    h("div", { class: "pl-actions" }, btn("cloudImportProfile", "Profil übernehmen", "pl-btn", { "data-key": "plan-import-go" })), importStatus, snapshots);
  const root = h("div", { class: "pl-stack", "data-key": "backup-panel" }, local, localFile, localLast, portable, planImport);
  return { el, root, api, lastText, localFile, planFile, planImport, snapshots, importStatus, portable, bound: false, scope: null, instance: null };
}

const scopeOf = c => c ? [c.userId, c.clanId, c.role, c.epoch, c.active].join("|") : null;

/** Backup & Import: local backup files without a Cloud clan, the portable Cloud backup and the plan restore points in a Cloud clan. */
export function backupPanel(ctx) {
  const api = ctx.source.settings, info = api?.profiles?.();
  if (!api?.backup || !info) return surface({ title: "Backup & Import" }, note("Backup und Wiederherstellung stehen gerade nicht zur Verfügung.", "bk-unavailable"));
  if (!backupSlot || backupSlot.source !== ctx.source) {
    const slot = buildBackup(api);
    slot.source = ctx.source;
    slot.instance = api.backup(slot.el);
    backupSlot = slot;
    bindBackup(ctx, slot);
  }
  const slot = backupSlot, inst = slot.instance, c = inst.context(), next = scopeOf(c);
  if (slot.scope !== next) { // account, clan or role changed: nothing of the old context stays on screen
    slot.scope = next; inst.snapshots.reset(); slot.planFile.value = ""; slot.importStatus.textContent = ""; slot.snapshots.open = false; slot.planImport.open = false;
  }
  slot.lastText.textContent = info.lastBackupAt ? fmtDate(info.lastBackupAt) : "noch nie";
  const cloud = Boolean(c.active);
  slot.el.cloudRestoreSnapshot.hidden = !(cloud && c.role === "owner");
  slot.planImport.hidden = !cloud || !c.clanId;
  slot.el.cloudImportProfile.hidden = c.role === "viewer"; slot.planFile.hidden = c.role === "viewer";
  inst.portable.render();
  inst.snapshots.buttons?.();
  return h("div", { class: "pl-stack" },
    surface({ title: cloud ? null : "Backup & Wiederherstellung" }, note(cloud ? SETTINGS_COPY.backupCloud : SETTINGS_COPY.backupLocal, "bk-intro"), slot.root,
      note(cloud ? SETTINGS_COPY.noteCloud : SETTINGS_COPY.noteLocal, "bk-foot", "pl-hint")));
}

function bindBackup(ctx, slot) {
  const { el, api, instance: inst } = slot;
  inst.portable.init();
  const root = slot.root;
  const find = key => root.querySelector(`[data-key="${key}"]`);
  find("bk-export-profile").addEventListener("click", async () => report(ctx, await api.localProfile("exportProfile")));
  find("bk-export-all").addEventListener("click", async () => report(ctx, await api.localProfile("exportAll")));
  find("bk-import").addEventListener("click", () => slot.localFile.click());
  slot.localFile.addEventListener("change", async () => {
    const f = slot.localFile.files?.[0]; if (!f) return;
    try { report(ctx, await api.importBackup(f)); } finally { slot.localFile.value = ""; }
  });
  const say = (node, res, okText) => { node.textContent = res.ok ? okText : (res.message || ""); node.dataset.state = res.ok ? "status" : "error"; };
  el.cloudLoadSnapshots.addEventListener("click", async () => { const r = await inst.listSnapshots(); if (!r.ok) say(el.cloudBackupStatus, r, ""); });
  el.cloudSnapshotSelect.addEventListener("change", () => inst.snapshots.buttons());
  el.cloudDownloadSnapshot.addEventListener("click", async () => { const r = await inst.downloadSnapshot(); if (!r.ok) say(el.cloudBackupStatus, r, ""); });
  el.cloudRestoreSnapshot.addEventListener("click", async () => { const r = await inst.restoreSnapshot(); if (!r.ok) say(el.cloudBackupStatus, r, ""); });
  el.cloudImportProfile.addEventListener("click", async () => { const r = await inst.importPlan(el.cloudImportFile); say(slot.importStatus, r, "Plan übernommen ✓"); });
}

/** Test and shutdown helper. */
export function resetSettingsPanels() { backupSlot = null; }
