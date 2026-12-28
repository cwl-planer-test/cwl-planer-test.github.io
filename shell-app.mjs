// GENERIERT aus planner-ui/app.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Composition root: state, actions (the only place that mutates), lazy route loading, UI-state preservation.
import { h, icon } from "./shell-dom.mjs?v=1.76.0";
import { createStore } from "./shell-store.mjs?v=1.76.0";
import { createThemeController } from "./shell-theme.mjs?v=1.76.0";
import { createShell, renderMehr } from "./shell-shell.mjs?v=1.76.0";
import { parseHash, buildNavigation, NAV_MODES, resolveVariant, EXISTING_APP_URL } from "./shell-nav-config.mjs?v=1.76.0";
import { openDialog, button, enableSpotlight, iconButton, keepEmailField, compactTiles } from "./shell-c-ui.mjs?v=1.76.0";
import { STORAGE_NOTICE } from "./shell-c-guest-notice.mjs?v=1.76.0";
import { topicsForContext, topicsFor } from "./shell-help-content.mjs?v=1.76.0";
import { createEmptySource, assertSource } from "./shell-source.mjs?v=1.76.0";
import { installRegistry, createExtensionHost } from "./shell-extensions.mjs?v=1.76.0";
import { manualRefreshPolicy, sameAutoRosterScope } from "./shell-data-status.mjs?v=1.76.0";
import { emptyWorkspace, guestWorkspace, legacyDraftWorkspace, restoredGuestWorkspace } from "./shell-workspace.mjs?v=1.76.0";
import { createGuestStore } from "./shell-guest-store.mjs?v=1.76.0";
import { hasLegacyLocal, inspectLegacyLocal } from "./shell-legacy-migration.mjs?v=1.76.0";
import { lineupCandidates, displayName, statusLine } from "./shell-c-lineup-picker.mjs?v=1.76.0";
import { playedDaysOf, snapshotsFor, getRules, profileOf, rulesContext, lineupPlayer } from "./shell-plan-adapter.mjs?v=1.76.0";
import { ROLES, can, planEditable } from "./shell-permissions.mjs?v=1.76.0";

const VIEW_LOADERS = {
  plan: () => import("./shell-v-plan.mjs?v=1.76.0").then(m => ctx => (ctx.state.sub === "saison" ? import("./shell-v-saison.mjs?v=1.76.0").then(x => x.renderSaison(ctx)) : m.renderPlan(ctx))),
  kader: () => import("./shell-v-kader.mjs?v=1.76.0").then(m => m.renderKader),
  einsaetze: () => import("./shell-v-einsaetze.mjs?v=1.76.0").then(m => m.renderEinsaetze),
  statistik: () => import("./shell-v-statistik.mjs?v=1.76.0").then(m => m.renderStatistik),
  "clan-tools": () => import("./shell-v-clan-tools.mjs?v=1.76.0").then(m => m.renderClanTools),
  "clan-konto": () => import("./shell-v-clan-konto.mjs?v=1.76.0").then(m => m.renderClanKonto),
  einstellungen: () => import("./shell-v-einstellungen.mjs?v=1.76.0").then(m => m.renderEinstellungen),
  hilfe: () => import("./shell-v-hilfe.mjs?v=1.76.0").then(m => m.renderHilfe),
  archiv: () => import("./shell-v-archiv.mjs?v=1.76.0").then(m => m.renderArchiv),
  install: () => import("./shell-v-install.mjs?v=1.76.0").then(m => m.renderInstall),
  updates: () => import("./shell-v-updates.mjs?v=1.76.0").then(m => m.renderUpdates),
  ext: () => import("./shell-v-ext.mjs?v=1.76.0").then(m => m.renderExtension),
  mehr: () => Promise.resolve(renderMehr),
};

/** User-facing text for a refused command of the live app (the app stays the authority for every rule). */
const DRAFT_NOTE = "Entwurf geändert · noch nicht eingereicht. Der Clanführer übernimmt Änderungen erst nach deiner Einreichung.";
export function commandMessage(reason, size) {
  return ({ read_only: "Nur lesen: Mit deiner Rolle kannst du das nicht ändern.", vize_released: "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich",
    war_not_finished: "Dieser Krieg ist noch nicht beendet. Clash übernimmt die Aufstellung nach Kriegsende.", previous_days_first: "Spiele zuerst die davor liegenden Tage ab.",
    lineup_size: "Die Aufstellung muss genau " + size + " Spieler enthalten.", not_last_day: "Nur der zuletzt bestätigte Tag kann entsperrt werden",
    unknown_member: "Dieses Mitglied gibt es nicht mehr.", fixed_player: "Fixspieler werden an allen verfügbaren Tagen gesetzt.", api_managed: "Das kommt aus dem verknüpften Clash-Clan.", strength_automatic: "Die 3★-Stärke wird automatisch aus den Statistiken ermittelt.", day_played: "Tag abgeschlossen – für Änderungen die Aufstellung im Plan öffnen.", invalid_value: "Dieser Wert ist nicht erlaubt.", field_not_allowed: "Dieses Feld lässt sich hier nicht ändern.", draft_changed: "Der Entwurf hat sich geändert. Bitte prüfe die Änderungen und reiche erneut ein.", no_conflict: "Es liegt kein Cloud-Konflikt vor.", no_issue: "Es gibt kein Speicherproblem mehr.", not_offered: "Diese Aktion ist hier nicht möglich.", owner_only: "Das kann nur der Clanführer.", unknown_suggestion: "Diesen Vorschlag gibt es nicht mehr. Bitte aktualisieren.", unavailable: "Das ist gerade nicht verfügbar.", no_draft: "Es gibt keinen offenen Entwurf.", planning_conflict: "Bitte beheb zuerst die Konflikte in der Planung.", not_confirmed: "Der Vorschlag wurde nicht bestätigt.", submit_failed: "Der Vorschlag konnte nicht eingereicht werden.", no_selection: "Bitte zuerst Mitglieder auswählen.", local_list: "Die Leistungsanzeige gibt es nur im Cloud-Clan.", not_removed: "Das Mitglied wurde nicht entfernt.", no_members: "Es gibt keine Mitglieder.", loading: "Der Clan wird noch geladen. Bitte einen Moment warten.", former_member: "Ehemalige Mitglieder lassen sich nicht ändern.", offline: "Du bist offline. Bearbeiten ist erst wieder mit Verbindung möglich.", unavailable: "Diese Änderung ist in dieser Version noch nicht angeschlossen.", plan_released: "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich", config_locked: "Während einer laufenden CWL sind die Grunddaten gesperrt", cloud_active: "Lokale Profile gibt es nur ohne Cloud-Clan.", unknown_profile: "Dieses Profil gibt es nicht mehr.", no_file: "Bitte eine Datei auswählen.", newer: "Backup ist neuer als diese App – zuerst App aktualisieren", unreadable: "Backup konnte nicht gelesen werden", cancelled: "Abgebrochen. Keine Daten geändert.", managed_by_clash: "Dieser Clan wird über Clash geführt: eine neue CWL beginnt automatisch.", not_cloud: "Das gibt es nur im Cloud-Clan mit Clash-Verknüpfung.", refresh_failed: "Die CWL-Daten ließen sich gerade nicht laden." })[reason] || "Das konnte gerade nicht gespeichert werden.";
}

export function initialState(opts = {}, source = createEmptySource()) {
  const now = opts.now ?? Date.now();
  const ws = source.initialWorkspace({ ...opts, now });
  return {
    navMode: NAV_MODES.includes(opts.variant) ? opts.variant : "auto", variant: "A", playedDays: [],
    ...ws, role: ROLES.includes(opts.role) ? opts.role : (ws.role || (ws.clan ? "owner" : "guest")),
    route: "plan", sub: null, themeMode: "dark", compactTiles: compactTiles(), clans: source.clans.map(c => ({ ...c })),
    onboarding: { tag: "", status: "idle", error: null }, legacy: { result: null, fileName: null },
    help: { query: "" }, goldpassTab: "cwl", updates: { query: "", status: "idle" }, install: { platform: null },
    // Browser-local guest draft (decision 18.12.). source = where the draft came from; storage = state of the local storage.
    guest: { source: null, savedAt: null, restored: false, storage: "ok" },
    // Header bell (only sources that have notifications, i.e. the existing app): unread count and availability; the entries are read when the dialog opens.
    notifications: source.notifications?.model?.() ?? null,
    // Live CWL workspace of the existing app (war days, Clash comparison); null for sources without it.
    live: source.live?.model?.() ?? null,
    // Season page and plan shortcut of the existing app (group table, rounds, players); null for sources without it.
    season: source.season?.model?.() ?? null,
    // Archive of past CWLs (seasons with group table, rounds, players, deployments); null for sources without it.
    archive: source.archive?.model?.() ?? null,
    // Current normal clan war (card on the Plan page); null without a running/prepared war or for sources without it.
    currentWar: source.currentWar?.model?.() ?? null,
    // Ranked tab of the statistics (leaderboard, filters, tournament detail); null for sources without it.
    ranked: source.ranked?.model?.() ?? null,
  };
}

export async function mountPlanner(root, opts = {}) {
  const source = assertSource(opts.source || createEmptySource());
  const store = createStore(initialState(opts, source), s => ({ variant: resolveVariant(s.navMode, s.role), playedDays: playedDaysOf(s.lockedLineups) }));
  const theme = createThemeController();
  if (opts.theme) theme.set(opts.theme);
  store.set({ themeMode: theme.mode });
  const roster = opts.rosterSource || source.roster;
  const refresher = opts.refreshSource || source.refresher;
  const live = Boolean(source.commands); // backed by the existing app: its profile is the only data, no browser-local guest draft
  const guestStore = opts.guestStore || createGuestStore({ now: () => now() });
  // Restore this browser's guest draft. Only for guests without a clan in this session (an explicit demo/preview clan wins),
  // and never for signed-in roles: the guest draft is not account data and is never transferred automatically.
  if (!live && store.get().role === "guest" && !store.get().clan) {
    const r = guestStore.read();
    if (r.status === "ok") store.set({ ...restoredGuestWorkspace(r.draft), guest: { source: r.draft.source, savedAt: r.savedAt, restored: true, storage: "ok" } });
    else if (r.status !== "empty") store.set(s => ({ guest: { ...s.guest, storage: r.status } }));
  }
  // Old planner data in THIS browser (read-only detection; adopting always needs an explicit click, nothing is moved or deleted).
  const legacyStorage = opts.legacyStorage || globalThis.localStorage;
  store.set(s => ({ legacy: { ...s.legacy, localFound: hasLegacyLocal(legacyStorage) } }));
  const inflight = new Map(); // mode -> {scope, promise}
  const isCurrent = sc => sameAutoRosterScope(sc, { clanId: store.get().clan?.tag ?? null, epoch, role: store.get().role });
  let epoch = 0; // bumped whenever the clan context is replaced; late answers of older contexts are dropped
  const clock = { offset: 0 };
  const now = () => (opts.now ?? Date.now()) + clock.offset;
  const toastHost = h("div", { class: "pl-toast", role: "status", "aria-live": "polite" });
  document.body.append(toastHost);
  let toastTimer = null;

  const registry = installRegistry(window), extHost = createExtensionHost(document);
  const ctx = {
    get state() { return store.get(); },
    theme, now, source,
    // Data status of the header: the live app knows its own fetch times; guest draft and preview carry them in the state.
    syncStatus: () => source.syncStatus && store.get().role !== "guest" ? source.syncStatus() : store.get().sync,
    refreshModes: refresher?.modes || ["db", "api"],
    // The live app cannot know whether the database has something newer, so reloading stays possible there.
    newerKnown: () => refresher?.kind === "cloud" || store.get().newerAvailable,
    extensions: { registry, host: extHost, makeCtx: () => makeExtensionCtx() },
    set: (patch, mode) => store.set(patch, mode),
    commandMessage,
    navigate(route, sub = null) { location.hash = "#/" + [route, sub].filter(Boolean).join("/"); },
    toast(text) { toastHost.textContent = text; toastHost.style.display = "block"; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastHost.style.display = "none"; }, 3200); },
    async copyText(text) { try { await navigator.clipboard.writeText(text); ctx.toast("Gesamtplan kopiert"); } catch { ctx.toast("Kopieren nicht erlaubt. Markiere den Text bitte manuell."); } },
    helpButton: route => iconButton("help", "Hilfe zu dieser Ansicht", { key: "ctx-help", onClick: () => ctx.openHelpContext(route) }),
    refreshButton(mode) {
      const s = store.get();
      const pol = manualRefreshPolicy({ mode, role: s.role, lastRefreshAt: s.lastRefresh[mode], newerKnownAvailable: ctx.newerKnown(), now: now() });
      return pol.allowed ? button("Aktualisieren", { iconName: "refresh", key: "refresh-inline", onClick: () => ctx.refresh(mode) }) : null;
    },
    async refresh(mode) {
      const s = store.get();
      // One running refresh per mode and clan context: a second tap while the first is still running joins it
      // (the cooldown below is only written after the await, so it cannot prevent parallel calls).
      const scope = { clanId: s.clan?.tag ?? null, epoch, role: s.role };
      const running = inflight.get(mode);
      if (running && sameAutoRosterScope(running.scope, scope)) { ctx.toast("Aktualisierung läuft bereits."); return running.promise; }
      const pol = manualRefreshPolicy({ mode, role: s.role, lastRefreshAt: s.lastRefresh[mode], newerKnownAvailable: ctx.newerKnown(), now: now() });
      if (!pol.allowed) { ctx.toast(pol.reason); return; }
      const promise = (async () => {
        let r;
        try { r = await refresher.run(mode); } catch { if (isCurrent(scope)) ctx.toast("Aktualisierung fehlgeschlagen. Der bisherige Stand bleibt."); return; }
        if (!isCurrent(scope)) return; // clan, account context or role changed meanwhile: late answer is dropped
        store.set(cur => ({ sync: cur.sync.map(x => r.ids.includes(x.id) ? { ...x, lastSuccessAt: r.at, simulated: Boolean(r.simulated) } : x), lastRefresh: { ...cur.lastRefresh, [mode]: r.at }, newerAvailable: false }));
        ctx.toast(r.simulated ? (mode === "api" ? "Simulierter Abruf bei Clash (Vorschau)" : "Simuliert aus Datenbank neu geladen (Vorschau)") : (mode === "api" ? "Von Clash abgerufen" : "Aus der Datenbank neu geladen"));
      })().finally(() => { if (inflight.get(mode)?.promise === promise) inflight.delete(mode); });
      inflight.set(mode, { scope, promise });
      return promise;
    },
    openAuth() {
      // The account page has its own sign-in form; leaving for the previous interface is only needed without it.
      if (source.account) { ctx.navigate("clan-konto"); return; }
      const body = h("div", { class: "pl-stack" }, h("p", { text: "Mit Konto speicherst du Pläne, planst gemeinsam und nutzt private Statistik." }),
        h("ol", { class: "pl-steps" }, ...["Anmelden oder registrieren.", "Deinen Clan verbinden.", "Dein Gast-Entwurf bleibt in diesem Browser. Er wird nicht automatisch in dein Konto übernommen.", "Bestehende Cloud-Clans werden nie überschrieben."].map(t => h("li", {}, h("span", { text: t })))),
        h("div", { class: "pl-actions" }, h("a", { class: "pl-btn primary", href: EXISTING_APP_URL, "data-key": "auth-go" }, icon("user"), h("span", { text: "Zur Anmeldung" })), button("Später", { variant: "quiet", onClick: () => dlg.close(), key: "auth-later" })));
      const dlg = openDialog({ title: "Anmelden oder registrieren", body });
    },
    scanLegacyLocal() { store.set(s => ({ legacy: { ...s.legacy, result: inspectLegacyLocal(legacyStorage), fileName: "Dieser Browser" } })); },
    openConnectClan() {
      if (source.account?.model().signedIn) { ctx.navigate("clan-konto"); return; }
      const s = store.get();
      if (s.role === "guest" || !s.clan) { ctx.navigate("plan"); if (s.clan) ctx.confirmResetGuest(); return; } // lookup form lives in the onboarding
      const dlg = openDialog({ title: "Weiteren Clan verbinden", body: h("div", { class: "pl-stack" },
        h("p", { text: "Einen weiteren Clan verbindest du in der bestehenden App. Der Tag allein macht dich nicht zum Eigentümer; Größe und Saisondaten kommen aus Clash." }),
        h("p", { class: "pl-hint", text: "Die Vorschau übergibt dabei keine Daten und ändert nichts an deinen Clans." }),
        h("div", { class: "pl-actions" }, h("a", { class: "pl-btn primary", href: EXISTING_APP_URL, "data-key": "connect-go" }, icon("link"), h("span", { text: "Bestehende App öffnen" })), button("Abbrechen", { variant: "quiet", onClick: () => dlg.close(), key: "connect-cancel" }))) });
    },
    async openHelpContext(route) {
      const { contextHelpBody } = await import("./shell-v-hilfe.mjs?v=1.76.0");
      const to = id => { dlg.close(); ctx.openHelpTopic(id); }, s = store.get(), cloud = s.role !== "guest" && !s.localProfile;
      const topics = topicsForContext(route, route === s.route ? s.sub : null, topicsFor(source)).filter(t => t.who !== "guest" || !cloud);
      const dlg = openDialog({ title: "Hilfe zu dieser Ansicht", body: contextHelpBody(topics, { onTopic: to, onMore: () => to(null) }) });
    },
    openHelpTopic(id) { store.set(s => ({ help: { ...s.help, query: "" } })); ctx.navigate("hilfe", id); },
    async openReport() {
      const { reportBody } = await import("./shell-v-hilfe.mjs?v=1.76.0");
      const s = store.get();
      const dlg = openDialog({ title: "Problem melden", body: reportBody({ route: s.route, variant: s.variant, onSend: p => { ctx.lastReport = p; }, onCancel: () => dlg.close() }) });
    },
    setOnboardingTag: tag => store.set(s => ({ onboarding: { ...s.onboarding, tag, error: s.onboarding.status === "error" ? s.onboarding.error : null } }), "silent"),
    async loadClan() {
      if (live) { ctx.toast("Eine Clan-Abfrage per Tag gibt es in dieser Ansicht noch nicht."); return; }
      const tag = store.get().onboarding.tag;
      const my = ++epoch;
      store.set(s => ({ onboarding: { ...s.onboarding, status: "loading", error: null } }));
      try {
        const r = await roster.load(tag);
        if (my !== epoch) return; // reset/switch happened while the lookup was running
        // A lookup by tag is always the public guest view: roster only, season size only if the source confirms one.
        store.set({ ...guestWorkspace(r), guest: { source: "tag", savedAt: null, restored: false, storage: store.get().guest.storage === "newer" ? "newer" : "ok" }, onboarding: { tag: r.clan.tag, status: "idle", error: null } });
      } catch (e) {
        if (my !== epoch) return;
        store.set(s => ({ onboarding: { ...s.onboarding, status: "error", error: { code: e.code || "network", message: e.message } } }));
      }
    },
    /** Immediate reset of the in-memory clan context (dev bar / signed-in roles). Guests use confirmResetGuest(). */
    resetGuestClan() { epoch++; store.set({ ...emptyWorkspace(), guest: { source: null, savedAt: null, restored: false, storage: "ok" }, onboarding: { tag: "", status: "idle", error: null } }); lastSaved = null; ctx.navigate("plan"); },
    /** Explicit, confirmed reset of the browser-local guest draft. */
    confirmResetGuest() {
      const dlg = openDialog({ title: "Entwurf zurücksetzen?", body: h("div", { class: "pl-stack" },
        h("p", { text: "Dein Gast-Entwurf wird aus diesem Browser gelöscht. Das lässt sich nicht rückgängig machen." }),
        h("p", { class: "pl-hint", text: "Dein altes Offline-Backup und Konten sind davon nicht betroffen." }),
        h("div", { class: "pl-actions" }, button("Entwurf löschen", { variant: "primary", iconName: "check", key: "guest-reset-confirm", onClick: () => { dlg.close(); ctx.clearGuestDraft(); } }), button("Abbrechen", { variant: "quiet", key: "guest-reset-cancel", onClick: () => dlg.close() }))) });
    },
    clearGuestDraft() {
      const r = guestStore.clear();
      if (!r.ok) { // truthful: the draft is still stored, so keep it on screen and say so
        store.set(s => ({ guest: { ...s.guest, storage: r.reason } }));
        ctx.toast("Der Entwurf konnte nicht gelöscht werden und bleibt in diesem Browser gespeichert.");
        return;
      }
      ctx.resetGuestClan(); ctx.toast("Entwurf gelöscht");
    },
    async openNotifications() { const { openNotificationDialog } = await import("./shell-c-notification-dialog.mjs?v=1.76.0"); openNotificationDialog(ctx); },
    async openMemberDetail(id) { const { openMemberDetail } = await import("./shell-c-member-detail.mjs?v=1.76.0"); openMemberDetail(ctx, id); },
    /** Player details of the live app (read model) and their edits (same functions as the member card). */
    memberDetail(id) { return source.memberDetail?.(id) ?? null; },
    async editMember(id, field, value) {
      if (!source.commands?.editMember) { ctx.toast(commandMessage("unavailable")); return { ok: false }; }
      const res = await source.commands.editMember(id, field, value);
      if (!res.ok) ctx.toast(res.message || commandMessage(res.reason));
      return res;
    },
    /** Cloud conflict: same check as a tap on the save badge of the existing app. */
    async openConflict() {
      if (!source.commands?.openConflict) { ctx.toast(commandMessage("unavailable")); return; }
      const res = await source.commands.openConflict();
      if (!res.ok) ctx.toast(res.message || commandMessage(res.reason));
    },
    /** Local storage trouble: the safe buttons of the recovery banner of the existing app. */
    recoveryAction(action) {
      const res = source.commands?.recovery?.(action) ?? { ok: false, reason: "unavailable" };
      if (!res.ok) ctx.toast(commandMessage(res.reason));
    },
    /** Owner: release / reopen the plan; the existing app asks for the confirmation itself (its dialog is shown on top of the shell). */
    async toggleRelease() {
      if (!source.commands?.toggleRelease) { ctx.toast(commandMessage("unavailable")); return; }
      const res = await source.commands.toggleRelease();
      if (!res.ok) ctx.toast(res.message || commandMessage(res.reason));
    },
    /** Owner accepts / rejects, a Vize withdraws a suggestion (same cloud functions as the plan panel). */
    async decideSuggestion(id, action) {
      if (!source.commands?.decideSuggestion) { ctx.toast(commandMessage("unavailable")); return; }
      const res = await source.commands.decideSuggestion(id, action);
      if (!res.ok) ctx.toast(res.message || commandMessage(res.reason));
    },
    /** Vize: show the changes in an own dialog, then submit through the existing app (same function as its button). */
    openSubmitDraft() {
      const r = store.get().review;
      if (!source.commands?.submitDraft || !r?.hasDraft) { ctx.toast(commandMessage("no_draft")); return; }
      const shown = r.changes.slice(0, 12), more = r.changes.length - shown.length;
      let busy = false;
      const body = h("div", { class: "pl-stack" }, h("p", { text: "Diese Änderungen legst du dem Clanführer zur Prüfung vor:" }),
        h("ul", { class: "pl-steps", "data-key": "draft-changes" }, (shown.length ? shown : ["Vorgeschlagene Planänderung"]).map(c => h("li", {}, h("span", { text: c })))),
        more > 0 ? h("p", { class: "pl-hint", text: `und ${more} weitere` }) : null,
        h("div", { class: "pl-actions" }, button("Vorschlag einreichen", { variant: "primary", key: "draft-confirm", onClick: async () => {
          if (busy) return; busy = true;
          const res = await source.commands.submitDraft({ confirmed: true, expectedChanges: shown.concat(more > 0 ? r.changes.slice(12) : []) });
          dlg.close();
          ctx.toast(res.ok ? "Änderungsvorschlag eingereicht" : (res.message || commandMessage(res.reason)));
        } }), button("Abbrechen", { variant: "quiet", key: "draft-cancel", onClick: () => dlg.close() })));
      const dlg = openDialog({ title: "Änderung vorschlagen", body });
    },
    adoptLegacy(draft) {
      if (live) { ctx.toast("Backups übernimmst du in der bestehenden App."); return; } // never mix a draft into the profile of the existing app
      const apply = () => { epoch++; lastSaved = null; store.set({ ...legacyDraftWorkspace(draft), guest: { source: "legacy", savedAt: null, restored: false, storage: store.get().guest.storage === "newer" ? "newer" : "ok" } }); const st = store.get().guest.storage; ctx.toast(st === "ok" ? "Entwurf geöffnet und in diesem Browser gespeichert. Dein altes Backup bleibt unverändert." : "Entwurf geöffnet, aber nicht gespeichert: " + (STORAGE_NOTICE[st] || "Speichern nicht möglich.") + " Dein altes Backup bleibt unverändert."); ctx.navigate("plan"); };
      const s = store.get();
      if (!(s.role === "guest" && s.clan && s.guest.source)) return apply();
      const dlg = openDialog({ title: "Gespeicherten Entwurf ersetzen?", body: h("div", { class: "pl-stack" }, h("p", { text: `Dein gespeicherter Entwurf „${s.clan.name}“ wird durch „${draft.clanName}“ ersetzt.` }),
        h("div", { class: "pl-actions" }, button("Ersetzen", { variant: "primary", key: "legacy-replace-confirm", onClick: () => { dlg.close(); apply(); } }), button("Abbrechen", { variant: "quiet", key: "legacy-replace-cancel", onClick: () => dlg.close() }))) });
    },
    /** Clans the person can switch to: the cloud account's own list (same source as Clan & Konto) or the fixture clans of the preview. */
    clanChoices() {
      const s = store.get();
      if (source.kind === "cloud" && source.account) {
        const m = source.account.model();
        if (m.signedIn) return m.clans.map(c => ({ id: c.id, name: c.name, tag: c.tag || "", role: c.role, active: c.id === m.clanId, cloud: true }));
      }
      return s.clans.map(c => ({ id: c.tag, name: c.name, tag: c.tag, role: c.role, active: c.tag === s.clan?.tag, lastSeen: c.lastSeen }));
    },
    async switchClanChoice(choice) {
      if (!choice || choice.active) return;
      if (!choice.cloud) { ctx.switchClan(choice.tag); return; }
      if (store.get().role === "guest") return;
      const r = await source.account.commands.selectClan(choice.id);
      ctx.toast(r?.ok === false ? (r.message || "Der Clanwechsel hat gerade nicht geklappt. Bitte versuche es erneut.") : "Clan gewechselt: " + choice.name);
    },
    switchClan(tag) {
      const s = store.get();
      if (s.role === "guest") return; // guests hold one public clan per session
      const c = s.clans.find(x => x.tag === tag); if (!c) return;
      epoch++;
      // Role, roster, statistics, freshness, season size and stored lineups are replaced as ONE unit.
      store.set({ ...source.switchWorkspace(tag, { now: now() }), onboarding: { tag: "", status: "idle", error: null } });
      ctx.toast("Clan gewechselt: " + c.name);
    },
    updateMember(id, patch) {
      if (!can(store.get().role, "kaderEdit")) { ctx.toast("Den Kader ändern Vize und Eigentümer."); return; }
      if (source.commands) { const r = source.commands.updateMember(id, patch); if (!r.ok) ctx.toast(commandMessage(r.reason)); return; } // success message and draft note come from the existing app's own toast (no second one) // the live app saves and re-renders, the shell follows
      store.set(cur => ({ members: cur.members.map(m => m.id === id ? { ...m, ...patch } : m) }));
    },
    /** Lineup dialog of the existing app ("Manuell als gespielt bestätigen" / "Gespielte Aufstellung ändern"): pick exactly `slots` players. */
    openLineupEditor(day, preset) {
      const s = store.get(), rules = getRules(), prof = profileOf(s), can = rules.canConfirmDay(prof, day - 1, rulesContext(s));
      if (!planEditable(s)) { ctx.toast(s.planLocked ? "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich" : "Aufstellungen speichern Vize und Eigentümer."); return; }
      if (!s.cwl.sizeConfirmed) { ctx.toast("Die Teamgröße ist noch nicht bestätigt."); return; }
      if (!can.ok) { ctx.toast(can.reason === "previous_days_first" ? "Spiele zuerst die davor liegenden Tage ab." : "Dieser Tag kann gerade nicht bestätigt werden."); return; }
      const slots = s.cwl.size, chosen = new Set(preset);
      const count = h("p", { class: "pl-muted", role: "status", "aria-live": "polite" }), save = button("Speichern", { variant: "primary", iconName: "check", key: "lineup-save", onClick: () => { dlg.close(); ctx.lockDay(day, [...chosen]); } });
      const refresh = () => { count.textContent = `${chosen.size}/${slots} Spieler gewählt`; save.disabled = chosen.size !== slots; };
      const query = h("input", { type: "search", class: "pl-input", placeholder: "Name oder Tag suchen", "aria-label": "Spieler suchen", "data-key": "lineup-search", onInput: () => renderList() });
      const list = h("ul", { class: "pl-lineup-pick" });
      // Same candidate scope as the existing app: all current + archived members (also not registered for CWL), with status.
      const renderList = () => {
        const cur = store.get(), items = lineupCandidates(cur, chosen, day, query.value);
        list.replaceChildren(...(items.length ? items.map(m => h("li", {}, h("label", { class: "pl-pick" },
          h("input", { type: "checkbox", "data-key": "lineup-pick:" + m.id, checked: chosen.has(m.id), onChange: e => { e.target.checked ? chosen.add(m.id) : chosen.delete(m.id); refresh(); } }),
          h("span", {}, h("b", { class: "pl-row-title", text: displayName(cur, m) }), h("small", { class: "pl-th", text: statusLine(cur, m) }))))) : [h("li", { class: "pl-muted", text: "Keine Spieler gefunden." })]));
      };
      const dlg = openDialog({ title: `Tag ${day} – eingesetzte Spieler`, body: h("div", { class: "pl-stack" }, query, count, list, h("div", { class: "pl-actions" }, save, button("Abbrechen", { variant: "quiet", key: "lineup-cancel", onClick: () => dlg.close() }))) });
      renderList(); refresh();
    },
    /** Confirm a day as played (shared rules): next playable day or an already played day (edit), full lineup; players are frozen as snapshots. */
    lockDay(day, lineup) {
      const s = store.get();
      if (!planEditable(s)) { ctx.toast(s.planLocked ? "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich" : "Aufstellungen speichern Vize und Eigentümer."); return; }
      if (!s.cwl.sizeConfirmed) { ctx.toast("Die Teamgröße ist noch nicht bestätigt."); return; }
      const r = getRules().confirmDay(profileOf(s), day - 1, lineup, rulesContext(s));
      if (!r.ok) { ctx.toast(r.reason === "lineup_size" ? "Die Aufstellung muss genau " + s.cwl.size + " Spieler enthalten." : r.reason === "previous_days_first" ? "Spiele zuerst die davor liegenden Tage ab." : "Dieser Tag kann gerade nicht bestätigt werden."); return; }
      if (source.commands) {
        const c = source.commands.confirmDay(day, r.entry.lineup);
        if (!c.ok) { ctx.toast(commandMessage(c.reason, s.cwl.size)); return; }
        store.set({ selectedDay: r.edit ? day : Math.min(day + 1, s.days ?? 7) }); if (!live) ctx.toast(c.draft ? DRAFT_NOTE : `Tag ${day} bestätigt`); return;
      }
      store.set({ lockedLineups: { ...s.lockedLineups, [day]: [...r.entry.lineup] }, lockedSnapshots: { ...s.lockedSnapshots, [day]: r.entry.snapshots }, selectedDay: r.edit ? day : Math.min(day + 1, s.days ?? 7) });
      ctx.toast(`Tag ${day} gespeichert`);
    },
    /** Same rules as the existing app: only the last confirmed day, never while the plan is released for Vize, always after a confirmation. */
    unlockDay(day) {
      const s = store.get();
      if (!planEditable(s)) { ctx.toast(s.planLocked ? "Nur der Clanführer kann gespielte Tage entsperren" : "Aufstellungen speichern Vize und Eigentümer."); return; }
      if (!getRules().canUnlockDay(profileOf(s), day - 1, rulesContext(s)).ok) { ctx.toast("Nur der zuletzt bestätigte Tag kann entsperrt werden"); return; }
      const dlg = openDialog({ title: `Tag ${day} wieder als ungeplant markieren?`, body: h("div", { class: "pl-stack" },
        h("p", { text: `Das gespeicherte tatsächliche Line-up wird entfernt und Tag ${day} sowie spätere offene Tage werden neu berechnet.` }),
        h("div", { class: "pl-actions" }, button("Tag entsperren", { variant: "primary", key: "unlock-confirm", onClick: () => {
          dlg.close();
          const cur = store.get(), l = { ...cur.lockedLineups }, sn = { ...cur.lockedSnapshots };
          if (!getRules().canUnlockDay(profileOf(cur), day - 1, rulesContext(cur)).ok) return; // state moved while the dialog was open
          if (source.commands) { const c = source.commands.unlockDay(day); if (!c.ok) ctx.toast(commandMessage(c.reason)); else { store.set({ selectedDay: day }); } return; }
          delete l[day]; delete sn[day]; store.set({ lockedLineups: l, lockedSnapshots: sn, selectedDay: day });
        } }), button("Abbrechen", { variant: "quiet", key: "unlock-cancel", onClick: () => dlg.close() }))) });
    },
  };

  const shell = createShell(root, ctx);
  let lastRoute = null, renderToken = 0;

  // Read-only live view for extensions; no clients, no write access.
  function makeExtensionCtx() {
    return Object.freeze({
      get role() { return store.get().role; }, get clanId() { return null; }, get clanTag() { return store.get().clan?.tag ?? null; },
      get user() { return store.get().role === "guest" ? null : { id: null }; },
      get theme() { return { mode: theme.mode, resolved: theme.resolved }; },
      toast: text => ctx.toast(String(text)), navigate: (route, sub) => ctx.navigate(route, sub), now,
    });
  }
  async function renderRoute() {
    const token = ++renderToken;
    const s = store.get();
    const fn = await VIEW_LOADERS[s.route]();
    if (token !== renderToken) return;
    const snap = captureUi(shell.main);
    const page = s.loading ? h("div", { class: "pl-stack", role: "status", "data-key": "startup-loading" }, h("p", { text: "Dein Clan wird geladen …" })) : await fn(ctx);
    if (token !== renderToken) return;
    const sameRoute = lastRoute === s.route + "/" + s.sub;
    if (sameRoute) page.classList.add("pl-noanim");
    shell.main.replaceChildren(page);
    if (s.route !== "ext") extHost.leave();
    restoreUi(shell.main, snap, !sameRoute, s.route === "hilfe" && snap.key === "help-q");
    lastRoute = s.route + "/" + s.sub;
    if (s.route === "statistik" && s.sub === "ranked" && !sameRoute) source.ranked?.open?.(); // load (or repaint) Ranked once per visit
    if (s.route === "archiv" && !sameRoute) source.archive?.open?.(); // load (or repaint) the archive once per visit, not on every render
  }
  const rerender = () => { shell.renderChrome(); return renderRoute(); };
  store.subscribe(() => { rerender(); });
  // The statistics module of the existing app loads its data on its own schedule: the native Statistik follows it.
  source.stats?.subscribe?.(() => { if (store.get().route === "statistik") renderRoute(); });
  // Intelligenter Planer (Beta): the panel appears or disappears with the existing app's release lock and CWL phase (the panel itself keeps its state).
  let strategicSeen = null;
  source.strategic?.subscribe?.(() => { const c = source.strategic.context(), key = c ? c.phase + "|" + c.role : ""; if (key !== strategicSeen) { strategicSeen = key; if (["kader", "plan"].includes(store.get().route)) renderRoute(); } });
  // A password never stays in the form after login/logout, and unsaved account input never follows into another clan or account (shared devices).
  const accountKey = () => { const m = source.account.model(); return { key: [m.signedIn, m.userId || "", m.clanId || ""].join("|"), clanId: m.clanId || "", userId: m.userId || "" }; };
  let seenAccount = source.account?.model ? accountKey() : null;
  source.account?.subscribe?.(() => {
    const m = source.account.model(), key = accountKey().key;
    if (seenAccount !== null && key !== seenAccount.key) {
      const keepAlias = seenAccount.clanId === (m.clanId || "") && seenAccount.userId === (m.userId || "");
      store.set(st => ({ accountForm: { ...st.accountForm, ...(keepAlias ? {} : { alias: null }), auth: { ...st.accountForm?.auth, password: "", newPw: "", newPw2: "" } } }));
    }
    seenAccount = { key, clanId: m.clanId || "", userId: m.userId || "" };
    if (store.get().route === "clan-konto") renderRoute(); syncInvite();
  });
  const syncInvite = () => import("./shell-c-invite-welcome.mjs?v=1.76.0").then(m => m.syncInviteDialog(ctx));

  // Persist the guest draft (only guests, only drafts that came from a tag lookup or an adopted legacy backup).
  let lastSaved = null;
  store.subscribe(s => {
    if (live || s.localProfile || s.role !== "guest" || !s.clan || !s.guest.source) return;
    const snapshot = JSON.stringify({ c: s.clan, m: s.members, z: s.cwl, o: s.guest.source });
    if (snapshot === lastSaved) return;
    lastSaved = snapshot;
    const res = guestStore.write({ clan: s.clan, members: s.members, cwl: s.cwl, source: s.guest.source, loadedAt: s.sync[0]?.lastSuccessAt });
    const next = res.ok ? { ...s.guest, savedAt: res.savedAt, storage: "ok" } : { ...s.guest, storage: res.reason };
    if (next.storage !== s.guest.storage || next.savedAt !== s.guest.savedAt) store.set({ guest: next }, "silent");
  });

  let onHash = null, onResize = null;
  try { // a failing mount must not leave its toast host or window listener behind (the loader falls back to the existing app)
  const applyHash = () => { const { route, sub } = parseHash(location.hash); store.set({ route, sub }); };
  onHash = () => { applyHash(); document.getElementById("pl-main")?.focus({ preventScroll: true }); window.scrollTo(0, 0); };
  window.addEventListener("hashchange", onHash);
  onResize = () => { const c = compactTiles(); if (c !== store.get().compactTiles) store.set({ compactTiles: c }); }; // turning the phone can leave the compact tiles
  window.addEventListener("resize", onResize);
  if (opts.route) location.hash = "#/" + opts.route;
  registry.subscribe(() => store.set(s => ({ extRev: (s.extRev || 0) + 1 })));
  // Sources backed by a live app (existing app profile): take over its data changes in place. Only data fields are replaced,
  // never filters, route or scroll; focus and caret survive through the normal re-render handling.
  if (typeof source.subscribe === "function" && typeof source.readWorkspace === "function") {
    let queued = false;
    source.subscribe(() => {
      if (queued) return; queued = true;
      queueMicrotask(() => { queued = false; if (store.get().guest.source) return; const d = source.readWorkspace(); if (d && !d.clan) store.set({ loading: Boolean(d.loading) }); else if (d?.clan) { const cur = store.get(), other = d.scope != null && cur.scope != null && d.scope !== cur.scope; store.set({ ...d, role: ROLES.includes(d.role) ? d.role : cur.role, ...(other ? { kader: { ...cur.kader, selecting: false, selected: [] }, selectedDay: null, tileOpen: null, liveSwap: null } : {}) }); } });
    });
  }
  source.notifications?.subscribe?.(() => store.set({ notifications: source.notifications.model() }));
  source.live?.subscribe?.(() => store.set({ live: source.live.model() }));
  source.season?.subscribe?.(() => store.set({ season: source.season.model() }));
  source.archive?.subscribe?.(() => store.set({ archive: source.archive.model() }));
  source.currentWar?.subscribe?.(() => store.set({ currentWar: source.currentWar.model() }));
  source.ranked?.subscribe?.(() => store.set({ ranked: source.ranked.model() }));
  const { route, sub } = parseHash(location.hash);
  store.set({ route, sub });
  enableSpotlight(document.body);
  if (opts.dev) mountDevBar(ctx, store);
  } catch (e) { if (onHash) window.removeEventListener("hashchange", onHash); if (onResize) window.removeEventListener("resize", onResize); toastHost.remove(); throw e; }
  const api = { store, ctx, refresher, theme, whenIdle: () => renderRoute(), simulateAutoRefresh() { store.set(s => ({ sync: s.sync.map(x => ({ ...x, lastSuccessAt: now() })), members: s.members.map(m => ({ ...m })) })); }, setNewerAvailable(v = true) { store.set({ newerAvailable: v }); } };
  if (live && source.account) { window.CWLShellAccount = { open: () => ctx.navigate("clan-konto") }; document.documentElement.classList.add("pl-account-native"); syncInvite(); } // login, reset and invitations of the existing app open in the shell
  if (live) { // confirmations and short messages of the existing app (also in its hosted views) use the shell's dialog and toast
    window.CWLShellDialogs = { ask: o => import("./shell-c-legacy-dialog.mjs?v=1.76.0").then(m => m.askDialog(o)) };
    window.CWLShellToast = text => ctx.toast(text);
  }
  if (opts.expose ?? true) window.__planner = api; // debug handle: the product mount only exposes it on request (?shelldebug)
  return api;
}

/* ---- UI state preservation across re-renders (focus, caret, scroll of inner containers) ---- */
function captureUi(main) {
  const a = document.activeElement;
  const key = a && main.contains(a) ? a.getAttribute("data-key") : null;
  return { key, node: key ? a : null, start: key && "selectionStart" in a ? a.selectionStart : null, end: key && "selectionEnd" in a ? a.selectionEnd : null, scrollY: window.scrollY, listScroll: [...main.querySelectorAll(".pl-seg")].map(e => e.scrollLeft) };
}
/** `typing`: the search field of the help leads from a sub-page to the results while the person keeps typing. */
function restoreUi(main, snap, routeChanged, typing = false) {
  if (routeChanged && !typing) { return; }
  window.scrollTo(0, routeChanged ? 0 : snap.scrollY);
  main.querySelectorAll(".pl-seg").forEach((e, i) => { if (snap.listScroll[i]) e.scrollLeft = snap.listScroll[i]; });
  if (snap.key) {
    let el = [...main.querySelectorAll("[data-key]")].find(e => e.getAttribute("data-key") === snap.key);
    if (el) el = keepEmailField(el, snap.node);
    if (el && !el.disabled) { el.focus({ preventScroll: true }); if (snap.start !== null && el.setSelectionRange) try { el.setSelectionRange(snap.start, snap.end); } catch { /* not a text field */ } }
  }
}

/* ---- Dev bar (preview only): switch variant, role, theme, states. Never part of the product UI. ---- */
function mountDevBar(ctx, store) {
  const bar = h("div", { class: "pl-devbar", "aria-label": "Prototyp-Steuerung" });
  const chipBtn = (label, fn) => h("button", { class: "pl-chip", type: "button", onClick: fn, "data-dev": label }, label);
  const q = (k, v) => { const u = new URL(location.href); u.searchParams.set(k, v); location.href = u.toString(); };
  bar.append(chipBtn("Nav auto", () => store.set({ navMode: "auto" })), chipBtn("Nav A", () => store.set({ navMode: "A" })), chipBtn("Nav B", () => store.set({ navMode: "B" })),
    ...["owner", "editor", "viewer", "guest"].map(r => chipBtn(r, () => { store.set({ role: r }); })),
    chipBtn("Größe offen", () => store.set(s => ({ cwl: { ...s.cwl, sizeConfirmed: !s.cwl.sizeConfirmed } }))),
    chipBtn("Neuer Stand", () => store.set({ newerAvailable: true })),
    chipBtn("Stats lädt", () => store.set(s => ({ stats: { ...s.stats, dataState: "loading" } }))), chipBtn("Stats Fehler", () => store.set(s => ({ stats: { ...s.stats, dataState: "error" } }))), chipBtn("Stats leer", () => store.set(s => ({ stats: { ...s.stats, dataState: "empty" } }))), chipBtn("Stats ok", () => store.set(s => ({ stats: { ...s.stats, dataState: "ready" } }))),
    chipBtn("Kein Clan", () => ctx.resetGuestClan()));
  document.body.append(bar);
}
