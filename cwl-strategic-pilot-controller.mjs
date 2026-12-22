// Intelligenter Planer (Beta): Zustandsmaschine ohne DOM. Altansicht und Shell binden dieselbe Steuerung;
// sie liest den Kontext (getContext), berechnet Vorschauen (load), speichert die gemeinsame Einstellung (setMode) und übernimmt eine Aufstellung (publish)
// ausschließlich über die vom Cloud-Modul übergebenen Funktionen. Kein Speicher, kein Netz, keine eigene Fachlogik.
import { MODE_LABELS, TEXT, errorText, timingText } from "./cwl-strategic-pilot-model.mjs?v=1.74.0";

export function createStrategicController({ getContext, load, setMode, publish, showMember, isOpen = () => true, clock = () => Date.now() }) {
  const listeners = new Set();
  let scope = null, token = null, sequence = 0, busy = false, stored = null, storedCtx = null, interim = false, expiryTimer = null;
  let candidates = [], candidateSignature = "", answers = new Map(), search = "", countsText = "";
  let step = "config", settingsPending = null, settingsText = "", settingsHidden = true;
  let statusText = "", statusTitle = null, format = "15", days = "7", modeValue = "balanced", workspace = "daily", epoch = 0, focusSeq = 0, focusStep = null;
  const settingsReady = (c) => !!c?.canSetMode && (c.settingsReady ?? c.ready);

  function summarize() {
    let yes = 0, no = 0;
    for (const a of answers.values()) { if (a === "yes") yes++; else if (a === "no") no++; }
    countsText = yes + " zugesagt · " + no + " abgesagt · " + (candidates.length - yes - no) + " offen";
  }
  function setCandidates(list) {
    const next = Array.isArray(list) ? list : [], sig = JSON.stringify(next);
    if (sig === candidateSignature) return;
    const previous = new Map(candidates.map((m) => [m.id, m.tag]));
    for (const id of [...answers.keys()]) if (!next.some((m) => m.id === id && m.tag === previous.get(id))) answers.delete(id);
    candidates = next; candidateSignature = sig; summarize();
  }
  function clear(message = "") {
    statusTitle = null;
    if (expiryTimer !== null) { clearTimeout(expiryTimer); expiryTimer = null; }
    stored = null; storedCtx = null; interim = false; statusText = message;
    if (workspace === "roster" && step === "result") step = "config";
  }
  function invalidateDraft() { sequence++; busy = false; clear(TEXT.draftChanged); sync(); }
  function armExpiry() {
    if (!stored) return;
    expiryTimer = setTimeout(() => { expiryTimer = null; sync(); }, Math.max(0, stored.expiresAt - clock()));
  }

  /** Everything a view draws (texts, enabled states, lists), derived from the state and the context c. */
  function snapshot(c = getContext()) {
    const shared = c?.sharedParticipation === true, active = workspace === "roster";
    if (shared && step === "participation") step = "config";
    const q = search.trim().toLocaleLowerCase("de");
    const visible = candidates.filter((m) => String(m.name).toLocaleLowerCase("de").includes(q) || String(m.tag).toLowerCase().includes(q))
      .map((m) => ({ id: m.id, tag: m.tag, name: m.name, fixed: !!m.fixed, label: m.name + (m.fixed ? " · Fix" : ""), answer: answers.get(m.id) || "unknown" }));
    const snap = { ctx: c, hidden: !c, epoch, workspace, busy, result: stored, resultCtx: storedCtx, interim, focus: { seq: focusSeq, step: focusStep } };
    snap.status = { text: statusText, title: statusTitle };
    snap.settingsStatus = { hidden: settingsHidden, text: settingsText };
    snap.steps = {
      active, shared, current: step, backHidden: shared, participationHidden: shared,
      configLabel: shared ? "Konfiguration" : "1 · Konfiguration", resultLabel: shared ? "Ergebnis" : "3 · Ergebnis", resultDisabled: !stored,
      sharedLinkHidden: !(active && shared),
      controlsHidden: active && step === "participation", participationPaneHidden: !(active && step === "participation"), resultPaneHidden: active && step === "participation",
      countPreview: shared ? candidates.length + " dabei · " + candidates.filter((m) => m.fixed).length + " Fixspieler · aus Mitgliederliste" : countsText,
      feedback: statusText,
    };
    snap.draft = { visible: false, format, days, disabled: true, search, candidates: visible, countsText, empty: "Keine Spieler gefunden." };
    snap.mode = { value: modeValue, disabled: true, note: "", shared: false };
    snap.auto = { hidden: true, active: false, status: "", checked: false, label: "", title: "", disabled: true };
    snap.button = { text: "Vorschau berechnen", disabled: true };
    snap.summary = ""; snap.subtitle = ""; snap.ariaBusy = busy || !!settingsPending;
    if (!c) return snap;
    const ready = !!c.ready, daily = c.phase === "daily";
    snap.summary = c.phase === "roster" ? "CWL-Kaderempfehlungen · Beta" : "Planungsmodus · " + (MODE_LABELS[c.sharedMode] || "Beta") + (c.automatic ? " · Auto" : "");
    snap.draft.visible = c.phase === "roster"; snap.draft.disabled = !ready || busy;
    snap.subtitle = c.phase === "roster" ? (c.sharedParticipation ? "Kaderempfehlung aus euren gemeinsamen Mitgliedervorgaben. Anmeldung in Clash noch nicht bestätigt." : "Kaderentwurf für die nächste CWL · Anmeldung und Teilnahme nicht bestätigt.") : "Automatik und Modus · Beta";
    snap.mode.shared = !!c.sharedMode;
    if (c.sharedMode) {
      snap.mode.value = settingsPending?.value ?? c.sharedMode;
      snap.mode.note = c.modeDraft ? "Dein Vorschlag · noch nicht gemeinsam gespeichert." : c.canSetMode ? "Gemeinsame Clan-Einstellung · gilt bis zur nächsten Änderung." : "Gemeinsamer Modus · aktuell nicht bearbeitbar.";
    }
    snap.mode.disabled = busy || !!settingsPending || (c.sharedMode ? !settingsReady(c) : !ready);
    snap.auto.hidden = !c.sharedMode; snap.auto.active = c.automatic === true; snap.auto.checked = c.automatic === true;
    snap.auto.status = c.modeDraft ? "Änderung vorgeschlagen · noch nicht gemeinsam freigegeben" : c.automatic ? "Automatik aktiv · Berechnung auf dem Server. Der Status oben zeigt, welcher Plan tatsächlich gilt." : "Automatische Planung aus · Standardplan; strategische Vorschau optional.";
    snap.auto.label = "Automatische Planung " + (c.automatic ? "an" : "aus");
    snap.auto.title = c.automatic ? "Aufstellung wird serverseitig berechnet. Mitgliedervorgaben bleiben erhalten." : "Nach Freigabe der Mitgliedervorgaben berechnet der Server die Aufstellung beim nächsten Abruf.";
    snap.auto.disabled = !settingsReady(c) || busy || !!settingsPending;
    snap.button.text = busy ? "Wird verarbeitet …" : stored ? (daily && c.automatic ? "Berechnungsdetails aktualisieren" : "Vorschau neu berechnen") : (daily && c.automatic ? "Berechnungsdetails prüfen" : "Vorschau berechnen");
    snap.button.disabled = !ready || busy || !!settingsPending;
    if (c.stale) {
      snap.auto.active = false;
      snap.auto.status = settingsReady(c) ? "CWL-Daten werden erneut geprüft. Die Einstellungen sind verfügbar; die Vorschau wartet auf aktuelle Daten." : "CWL-Daten oder Zugriff werden erneut geprüft. Die Einstellungen bleiben sichtbar; Änderungen sind vorübergehend gesperrt.";
    }
    return snap;
  }
  function emit(c) { const ctx = c === undefined ? getContext() : c; for (const f of [...listeners]) f(ctx); }

  /** Reconcile with the current context: scope change, plan change, expiry. Call whenever the app state may have changed. */
  function sync() {
    const c = getContext(), next = c?.key ?? null, nextToken = c?.token ?? null;
    if (next !== scope) {
      sequence++; busy = false; settingsPending = null; settingsHidden = true; settingsText = ""; scope = next; token = nextToken; epoch++;
      modeValue = "balanced"; step = "config"; answers.clear(); candidates = []; candidateSignature = ""; countsText = ""; search = "";
      if (c) { format = String(c.slots); days = String(c.days); }
      clear();
    } else if (nextToken !== token || (!c?.ready && (busy || stored))) {
      const shown = busy || stored || statusText; // ohne Vorschau und Meldung gibt es nichts, das veraltet sein könnte
      sequence++; busy = false; token = nextToken; clear(shown ? TEXT.changed : "");
    }
    if (stored && stored.expiresAt <= clock()) clear(TEXT.expired);
    if (c) {
      setCandidates(c.phase === "roster" ? c.candidates : []);
      if (c.sharedMode) modeValue = settingsPending?.value ?? c.sharedMode;
      if (c.ready && statusText === TEXT.unavailable) statusText = "";
      if (!c.ready && !statusText) statusText = TEXT.unavailable;
    }
    emit(c);
  }

  /** The view reports which workspace it is in ("roster" = Kader-Phase, own roster workspace; otherwise "daily"). */
  function setWorkspace(value, { silent = false } = {}) {
    const next = value === "roster" ? "roster" : "daily";
    if (next === workspace) return;
    workspace = next;
    if (!silent) emit();
  }
  function selectStep(target, focus = false) {
    if (workspace !== "roster" || (target === "result" && !stored) || (target === "participation" && getContext()?.sharedParticipation === true)) return;
    step = target;
    if (focus) { focusSeq++; focusStep = target; }
    emit();
  }
  function setFormat(value) { format = String(value); invalidateDraft(); }
  function setDays(value) { days = String(value); invalidateDraft(); }
  function setSearch(value) { search = String(value ?? ""); emit(); }
  function setAnswer(id, value) {
    if (value === "unknown") answers.delete(id); else answers.set(id, value);
    summarize(); invalidateDraft();
  }
  function setModeValue(value) {
    const c = getContext();
    if (!c?.sharedMode) { modeValue = value; sequence++; busy = false; clear(TEXT.modeChanged); sync(); return Promise.resolve(); }
    modeValue = value;
    return changeSettings(c, value, c.automatic === true);
  }
  function toggleAuto() { const c = getContext(); return changeSettings(c, c?.sharedMode, !c?.automatic); }

  // The configuration write has its own lifecycle, independent of previews.
  async function changeSettings(c, value, enable) {
    if (!settingsReady(c) || busy || settingsPending || typeof setMode !== "function") { sync(); return; }
    const request = { key: c.key, value, enable }; settingsPending = request;
    sequence++; clear(TEXT.settingsReset);
    settingsHidden = false; settingsText = TEXT.settingsSaving; sync();
    try {
      await setMode(value, c, enable);
      if (settingsPending !== request || getContext()?.key !== request.key) return;
      settingsText = getContext()?.modeDraft ? TEXT.settingsDraft : TEXT.settingsDone;
    } catch {
      if (settingsPending === request && getContext()?.key === request.key) settingsText = TEXT.settingsFailed;
    } finally { if (settingsPending === request) { settingsPending = null; sync(); } }
  }

  async function run() {
    sync(); const c = getContext(); if (!c?.ready || busy) return;
    const ticket = ++sequence, expectedMode = modeValue; busy = true; clear(TEXT.running);
    // Already published evidence needs no fresh history or solver round-trip.
    const showPublished = (cc) => { if (cc?.phase === "daily" && cc.automatic && (cc.publishedDecision || cc.publishedRepair)) { interim = true; storedCtx = cc; } };
    showPublished(c); emit();
    try {
      const draft = c.phase === "roster" ? { slots: Number(format), days: Number(days), answers: c.sharedParticipation ? [] : candidates.filter((m) => answers.has(m.id)).map((m) => ({ id: m.id, tag: m.tag, intent: answers.get(m.id) })) } : null;
      sync();
      const report = (message) => {
        const current = getContext();
        if (ticket !== sequence || current?.key !== c.key || current?.token !== c.token || !current.ready) return;
        statusText = message; emit();
      };
      const result = await load(expectedMode, c, draft, report, true), latest = getContext();
      if (ticket !== sequence || latest?.key !== c.key || latest?.token !== c.token || !latest.ready) return;
      if (!result || result.canApply !== false || result.mode !== expectedMode || result.kind !== c.phase || !Number.isFinite(result.expiresAt) || result.expiresAt <= clock()) throw Error("invalid_result");
      stored = result; storedCtx = getContext(); interim = false;
      statusText = result.historyNote + " · Beta: Empfehlungen manuell prüfen. Dein Plan bleibt unverändert.";
      const t = timingText(result.previewTiming);
      statusText += t.suffix; statusTitle = t.title;
      if (result.kind === "roster" && workspace === "roster") { step = "result"; if (isOpen()) { focusSeq++; focusStep = "result"; } }
      armExpiry();
    } catch (error) {
      if (ticket === sequence) {
        clear(errorText(error) + " Dein Plan bleibt unverändert.");
        const latest = getContext();
        showPublished(latest?.key === c.key && latest.token === c.token && latest.ready ? latest : null);
      }
    } finally { if (ticket === sequence) { busy = false; sync(); } else emit(); }
  }

  /** "Aufstellung übernehmen": the result must still be the one shown; the cloud module re-validates everything. */
  async function publishResult() {
    const s = stored, c = storedCtx;
    if (!s || !c || busy || s.expiresAt <= clock() || typeof publish !== "function") return;
    busy = true; emit();
    try { if (await publish(s, c)) clear(TEXT.published); }
    catch { if (getContext()?.key === c.key) clear(TEXT.publishFailed); }
    finally { busy = false; sync(); }
  }
  /** Jump from a roster row to the member list: only while the result is current. */
  function jump(id, before) {
    const c = getContext();
    if (!stored || c?.key !== scope || c?.token !== token || stored.expiresAt <= clock()) return false;
    before?.(); showMember(id, c); return true;
  }

  return {
    sync, snapshot, run, setWorkspace, selectStep, setFormat, setDays, setSearch, setAnswer, setModeValue, toggleAuto, publishResult, jump,
    canPublish: typeof publish === "function", canJump: typeof showMember === "function",
    subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
    destroy() { if (expiryTimer !== null) clearTimeout(expiryTimer); expiryTimer = null; sequence++; listeners.clear(); },
  };
}
