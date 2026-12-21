// Intelligenter Planer (Beta): reine Darstellungsmodelle ohne DOM, Speicher, Netz oder Schreibzugriff.
// Die Altansicht (cwl-strategic-pilot-view.mjs) und die Shell zeichnen dieselben Modelle; Texte und Regeln stehen nur hier.
// Ein "Block" ist ein Baustein der Ergebnisanzeige: {t:"h3"|"h4"|"p"|"small"|"strong"|"line"|"change"|"notice"|"cards"|"details"|"section"|"decision"|"publish", ...}.
export const MODE_OPTIONS = [["balanced", "Ausgewogen"], ["performance", "Leistung"], ["development", "Förderung"]];
export const MODE_LABELS = Object.fromEntries(MODE_OPTIONS);
export const FILTER_OPTIONS = [["all", "Alle Spieler"], ["changes", "Nur Änderungen"], ["review", "Prüfbedarf"]];
export const ANSWER_OPTIONS = [["unknown", "Offen"], ["yes", "Zusage"], ["no", "Absage"]];
export const FORMAT_SIZES = [15, 30];
export const DAY_COUNTS = [5, 7];
export const TEXT = {
  unavailable: "Vorschau derzeit nicht verfügbar. Bitte Planstand prüfen.",
  changed: "Planstand geändert oder nicht verfügbar. Bitte neu berechnen.",
  expired: "Die Vorschau ist nicht mehr aktuell. Bitte neu berechnen.",
  draftChanged: "Entwurf geändert. Bitte neu berechnen.",
  modeChanged: "Gewählten Modus neu berechnen.",
  running: "Vorschau wird berechnet …",
  published: "Strategische Aufstellung übernommen. Prüfe den gemeinsamen Plan.",
  publishFailed: "Aufstellung konnte nicht übernommen werden. Bitte neu berechnen und Cloud-Stand prüfen.",
  settingsSaving: "Einstellung wird gespeichert …",
  settingsDone: "Einstellung gespeichert.",
  settingsDraft: "Im Entwurf geändert · Vorschlag noch einreichen.",
  settingsFailed: "Einstellung nicht bestätigt. Bitte Cloud-Stand prüfen.",
  settingsReset: "Einstellung geändert. Berechnungsdetails bei Bedarf neu prüfen.",
};
const ERRORS = {
  strategic_context_changed: "Plan wurde während der Prüfung aktualisiert.",
  strategic_access: "Zugriff oder Clan-Verknüpfung konnte nicht bestätigt werden.",
  strategic_live_unavailable: "Aktuelle CWL-Daten konnten nicht bestätigt werden.",
  pilot_live_unavailable: "CWL-Format oder registrierter Kader konnte nicht bestätigt werden.",
  pilot_live_scope: "CWL-Datenstand abgelaufen oder unpassend.",
  pilot_plan_conflict: "Planungsregeln oder aktuelle Aufstellung verhindern eine sichere Empfehlung.",
  strategic_history_unavailable: "Spielerhistorie derzeit nicht vollständig verfügbar.",
  pilot_history_unavailable: "Spielerhistorie derzeit nicht verfügbar.",
  strategic_preview_worker_unavailable: "Berechnungsmodul konnte nicht gestartet werden. Bitte App neu laden und erneut versuchen.",
  strategic_preview_timeout: "Die Berechnung hat das Zeitlimit erreicht. Bitte erneut versuchen.",
};
export const errorText = (error) => ERRORS[error?.message] || "Berechnungsdetails derzeit nicht verfügbar.";

const line = (a, b) => ({ t: "line", a, b });
const change = (day, removed, added) => ({ t: "change", day, removed, added });
const notice = (kind, title, text) => ({ t: "notice", kind, title, text });
const stamp = (ms) => new Date(ms).toLocaleString("de-AT", { dateStyle: "short", timeStyle: "short" });
const number = (x) => (Number.isFinite(x) ? x.toLocaleString("de-AT", { maximumFractionDigits: 2 }) : "–");

/** Timing note of a finished preview (title attribute / tooltip). Empty when not measured. */
export function timingText(t) {
  if (!t || !Number.isFinite(t.totalMs)) return { suffix: "", title: null };
  const parts = [["Zugriff", t.membershipMs], ["Berechtigung", t.capabilityMs], ["Modul", t.moduleMs], ["Spielerhistorie", t.historyMs], ["CWL-Daten", t.projectionMs], ["Zugriff erneut", t.recheckMembershipMs], ["Berechtigung erneut", t.recheckCapabilityMs], ["Berechnungsmodul", t.solverMs]]
    .filter(([, v]) => Number.isFinite(v)).map(([k, v]) => k + ": " + (v / 1000).toLocaleString("de-AT", { maximumFractionDigits: 2 }) + " s").join(" · ") + " · Parallele Schritte überlappen.";
  return { suffix: " · Berechnet in " + (t.totalMs / 1000).toLocaleString("de-AT", { maximumFractionDigits: 1 }) + " s", title: parts };
}

// ---------------------------------------------------------------- Kader (roster phase)
export const formatText = (s) => "Annahme: " + s.format.slots + " gegen " + s.format.slots + " · " + s.format.days + " Kriegstage. Das tatsächliche Format steht noch nicht fest.";

/** Result frame of a roster preview: either the list of problems or the scenario choice + notes. */
export function rosterModel(s, { shared = false } = {}) {
  const text = formatText(s);
  if (s.issues?.length) return { kind: "issues", formatText: text, title: "Entwurf noch nicht möglich", message: "Bitte die folgenden Vorgaben prüfen.", issues: s.issues, after: "Dein bestehender Plan bleibt unverändert." };
  const notes = [shared ? "Dabei, Fix und Tagesregeln stammen aus der gemeinsamen Mitgliederliste. Eine Kaderempfehlung meldet niemanden in Clash an." : "Die Empfehlungen sind keine Teilnahmeentscheidung. Setze Dabei, Fix und Tagesregeln weiterhin in der Mitgliederliste."];
  if (s.participation?.no) notes.push(s.participation.no === 1 ? "Eine Absage wurde nur für diesen Entwurf berücksichtigt." : s.participation.no + " Absagen wurden nur für diesen Entwurf berücksichtigt.");
  if (s.oldSeason) notes.push("Der bisherige CWL-Plan bleibt unverändert. Tagesregeln und Einsatzziele der alten Saison gelten nicht für diesen Entwurf. Fix-Spieler und allgemeine Einstellungen bleiben berücksichtigt.");
  return {
    kind: "roster", heading: "Kadervergleich", formatText: text, notes,
    scenarios: s.scenarios.map((sc) => ({ value: String(sc.size), label: sc.size + " Spieler" + (sc.excluded.length ? " · prüfen" : " · alle") })),
  };
}

/** One scenario of the roster preview. workspace = the roster step view (metric tiles) instead of the flat list. */
export function rosterScenario(s, { size, filter = "all", shared = false, workspace = false }) {
  const sc = s.scenarios.find((x) => String(x.size) === String(size)) || s.scenarios[0], m = sc.metrics, overview = [];
  const metric = (label, value) => overview.push({ t: "metric", label, value });
  if (workspace) {
    metric("Einsätze je Spieler", m.minAppearances + "–" + m.maxAppearances);
    metric("Spieler mit 3+ Einsätzen", String(m.theoreticalMedalOpportunities));
    if (shared) { metric("Geplante Reserve", String(Math.max(0, sc.size - s.format.slots))); metric("Clash-Anmeldung", "Offen"); }
    else {
      metric("Bestätigte Reserve (mind.)", String(Math.max(0, m.minimumConfirmedReserve)));
      metric(m.minimumConfirmedReserve < 0 ? "Zusagen fehlen (mind.)" : "Teilnahme offen", String(m.minimumConfirmedReserve < 0 ? -m.minimumConfirmedReserve : m.conditional || 0));
      if (m.conditional && m.minimumConfirmedReserve < 0) overview.push({ t: "hint", text: m.conditional + " Spieler mit offener Teilnahme." });
    }
  } else {
    overview.push(line("Geplante Einsätze pro Spieler", m.minAppearances + "–" + m.maxAppearances));
    overview.push(line("Spieler mit 3+ Einsätzen", String(m.theoreticalMedalOpportunities)));
    overview.push(line("Bestätigte Ersatzspieler je Tag (mind.)", String(Math.max(0, m.minimumConfirmedReserve))));
    if (m.minimumConfirmedReserve < 0) overview.push(line("Noch benötigte Zusagen (am knappsten Tag)", String(-m.minimumConfirmedReserve)));
    if (m.conditional) overview.push({ t: "p", text: m.conditional + " Spieler mit offener Teilnahme." });
  }
  if (sc.excluded.length) overview.push({ t: "conditional", text: "Einzeln prüfen: " + sc.excluded.join(", ") + ". Keine automatische Ausladung." });
  const rows = sc.rows.filter((x) => filter === "all" || (filter === "changes" && x.changed) || (filter === "review" && x.review)).map((x) => ({
    id: x.id, name: x.name, changed: Boolean(x.changed), suitability: x.suitability || null,
    sub: "RH" + x.townHall + " · " + (x.n ? x.n + " gleich-RH-Angriffe" : "Keine passenden Angriffe") + (x.previousRhN ? " · " + x.previousRhN + " vor RH-Upgrade" : "") + (x.missedKnown > 0 ? " · " + x.missedKnown + " nachgewiesen verpasste AG" : "") + (x.reason ? " · " + x.reason : ""),
    standard: String(x.standard ?? "–"), proposed: String(x.proposed ?? "–"),
  }));
  return { size: String(sc.size), overview, rows, empty: "Keine Spieler für diese Auswahl.", tableLabel: "Geplante Einsätze vergleichen", columns: ["Spieler", "Standard", "Vorschau"] };
}

// ---------------------------------------------------------------- Plan (daily phase)
const FORM_SOURCES = { matchup: "Passende Angriffe", prior_rh: "Allgemeine Form inkl. früherer RH-Stufe", peer_median: "Vergleichswert ähnlicher Spieler", neutral: "Neutraler Ersatzwert" };
const RULES = { fixed: "FIX", must: "MUSS", out: "RAUS", exact: "Festes Einsatzziel", not_eligible: "Nicht verfügbar", auto: "Automatisch" };
const RULE_VALUE = { auto: "AUTO", must: "MUSS", out: "RAUS", preferred: "Bevorzugt", balanced: "Ausgewogen", less: "Seltener", performance: "Leistung", development: "Förderung" };
const FIELD_LABEL = { fixed: "Fix", participating: "Dabei", targetDays: "Einsatzziel", rotationWeight: "Rotation", dayRule: "Tagesregel" };

/** "Warum diese Aufstellung?": intro, optional emergency protection, day choice. blocksFor(day) is the explanation of one day. */
export function decisionModel(s, c) {
  const published = c?.automatic ? c.publishedDecision : null, trace = published || s?.rest?.decisionDetails;
  let intro;
  if (published) intro = "Rechenfaktoren der veröffentlichten Aufstellung · " + stamp(published.observedAt);
  else if (c?.automatic) intro = "Für die veröffentlichte Aufstellung ist keine damalige Begründung gespeichert. Der folgende aktuelle Vergleich erklärt sie nicht rückwirkend.";
  else intro = "Rechenfaktoren der aktuellen Vorschau, noch nicht veröffentlicht.";
  const nameById = new Map((c?.decisionPlayerNames || []).map((m) => [m.id, m.name]));
  const name = (id) => nameById.get(id) || "Unbekannter Spieler";
  const repair = c?.automatic ? c.publishedRepair : null, repairBlocks = [];
  if (repair) {
    repairBlocks.push({ t: "h4", text: "Aufstellung geschützt · Tag " + repair.day });
    repairBlocks.push({ t: "p", text: "Für diesen Vorbereitungstag werden nur notwendige Wechsel empfohlen. Die übrigen Kriegstage bleiben in der normalen Planung." });
    const event = repair.lastChange, e = event?.explanation;
    if (event && e) {
      repairBlocks.push({ t: "small", text: "Letzter Notfallwechsel · " + stamp(event.observedAt) });
      repairBlocks.push({ t: "p", text: e.minimumSwaps === 0 ? "Kein weiterer Wechsel notwendig." : e.minimumSwaps + " notwendige" + (e.minimumSwaps === 1 ? "r Wechsel" : " Wechsel") });
      if (e.minimumSwaps > 0) repairBlocks.push(change(repair.day, event.removed.map(name), event.added.map(name)));
      for (const x of e.requiredRemovals) repairBlocks.push(line(name(x.id), x.reason === "out" ? "RAUS-Vorgabe" : "Nicht verfügbar"));
      for (const x of e.requiredAdditions) repairBlocks.push(line(name(x.id), x.reason === "fixed" ? "FIX-Vorgabe" : "MUSS-Vorgabe"));
      if (e.otherNecessarySwaps > 0) repairBlocks.push({ t: "p", text: e.otherNecessarySwaps + " weitere notwendige Wechsel, damit alle Tagesregeln, Einsatzziele und die Mindestteilnahme eingehalten werden. Eine einzelne Ursache ist nicht eindeutig belegt." });
    } else repairBlocks.push({ t: "p", text: "Für den letzten Wechsel ist keine vollständige Begründung gespeichert." });
    repairBlocks.push({ t: "small", text: "Die Aufstellung im Spiel muss weiterhin manuell angepasst werden." });
  }
  const model = { title: "Warum diese Aufstellung?", intro, repair: repairBlocks, empty: null, dayLabel: "Kriegstag", days: [], defaultDay: null, blocksFor: () => [] };
  if (!Array.isArray(trace?.days) || !trace.days.length) { model.empty = "Keine geprüften zukünftigen Kriegstage mit Berechnungsdetails."; return model; }
  model.days = trace.days.map((d) => ({ value: String(d.day), label: "Tag " + d.day + (d.opponent?.known ? " · Gegner bekannt" : " · vorläufig") }));
  const first = trace.days.find((d) => d.previous?.added?.length || d.added?.length) || trace.days[0];
  model.defaultDay = String(first.day);
  model.blocksFor = (value) => {
    const d = trace.days.find((x) => String(x.day) === String(value)), out = [];
    if (!d) return out;
    const o = d.opponent || {}, n = Number.isInteger(o.n) && o.n >= 0 ? o.n : 0;
    out.push({ t: "strong", text: o.known ? "Gegnerdaten bei dieser Berechnung" : "Gegner noch unbekannt" });
    if (o.known) out.push({ t: "p", text: n + " vergleichbare Angriffe · Ø " + number(o.average) + "★" + (n < 12 ? " · geringe Datenbasis, keine sichere Stärkeeinschätzung." : " · Momentaufnahme, keine Siegprognose.") });
    else out.push({ t: "p", text: "Kein bestätigter Gegner für diesen Tag. Die Planung ist vorläufig." });
    out.push({ t: "small", text: "Gegnerfaktor: " + number(o.pressure) + " · Der Faktor gewichtet die Angriffsform, nicht eine verlässliche Vorhersage des Kriegsergebnisses." });
    const changes = (trace.ruleChanges?.changes || []).filter((x) => x.field !== "dayRule" || x.day === d.day);
    if (changes.length || trace.ruleChanges?.mode) {
      out.push({ t: "h4", text: "Geänderte Vorgaben seit der vorherigen Veröffentlichung" });
      const value = (v) => (v === null ? "Automatisch" : typeof v === "boolean" ? (v ? "Ja" : "Nein") : RULE_VALUE[v] || String(v));
      if (trace.ruleChanges.mode) out.push(line("Planungsmodus", value(trace.ruleChanges.mode.before) + " → " + value(trace.ruleChanges.mode.after)));
      for (const x of changes) out.push(line(name(x.id) + " · " + FIELD_LABEL[x.field], value(x.before) + " → " + value(x.after)));
    }
    if (d.previous && (d.previous.added.length || d.previous.removed.length)) {
      out.push({ t: "h4", text: "Seit der vorherigen veröffentlichten Aufstellung" });
      out.push(change(d.day, d.previous.removed.map(name), d.previous.added.map(name)));
    }
    if (d.added.length || d.removed.length) {
      out.push({ t: "h4", text: d.reference === "clash_preparation" ? "Gegenüber der erfassten Clash-Aufstellung" : "Gegenüber dem Ausgangsplan der Berechnung" });
      out.push(change(d.day, d.removed.map(name), d.added.map(name)));
    }
    const affected = new Set([...d.added, ...d.removed, ...(d.previous?.added || []), ...(d.previous?.removed || [])]);
    if (!affected.size) { out.push({ t: "p", text: "Keine belegte Abweichung für diesen Vergleich." }); return out; }
    if (trace.fallback) out.push({ t: "p", text: "Mindestteilnahme hat Vorrang: Standardaufstellung als Schutzlösung. Die folgenden Werte sind die geprüften Rechenfaktoren." });
    const cards = [];
    for (const p of (d.players || []).filter((p) => affected.has(p.id))) {
      const card = [], included = d.selected.includes(p.id);
      card.push({ t: "strong", text: (included ? "Rein / dabei · " : "Raus / nicht gesetzt · ") + name(p.id) });
      card.push({ t: "p", text: "RH" + p.townHall + " · " + (RULES[p.rule] || "–") + (p.targetDays !== null ? " · Ziel " + p.targetDays + " Einsätze" : "") });
      const old = p.previousPublished ?? p.before;
      card.push(line(p.previousPublished !== null ? "Einsätze vorher → jetzt" : "Einsätze Ausgangsplan → jetzt", old + " → " + p.after));
      card.push(line("Davon bereits gestartet", String(p.played)));
      card.push(line("Angriffsform (Rechenindex)", number(p.form?.index) + (p.form?.n !== null && p.form?.n !== undefined ? " · " + p.form.n + " AG" : "")));
      if (p.form) card.push({ t: "small", text: (FORM_SOURCES[p.form.source] || "Keine belegte Form") + " · Vergleich RH" + p.form.referenceRh });
      if (p.reliability?.verifiedSlots > 0) card.push(line("Verpasste belegte Angriffe", p.reliability.missed + " / " + p.reliability.verifiedSlots));
      card.push(line("Sterne bisher", p.medalStars === null ? "Nicht vollständig belegt" : p.medalStars + " / 8★"));
      if (p.openAttacks) card.push(line("Offene Angriffe", String(p.openAttacks)));
      for (const a of p.currentCwlAttacks || []) card.push(line("CWL Tag " + a.day + " · RH" + a.attackerTh + " gegen RH" + a.defenderTh, a.stars + "★" + (Number.isFinite(a.destruction) ? " · " + a.destruction + " %" : "")));
      if (["fixed", "must", "out", "not_eligible"].includes(p.rule)) card.push({ t: "small", text: "Harte Vorgabe – keine freie Tagesauswahl." });
      else card.push(line("Tageskosten (kleiner ist günstiger)", number(p.dayCost)));
      cards.push(card);
    }
    out.push({ t: "cards", cards });
    out.push({ t: "small", text: "Die Einsätze werden gemeinsam über alle Kriegstage optimiert. Die Tageskosten sind nur ein Teil der Entscheidung; ein einzelner Angriff oder ein direkter Tausch ist damit nicht automatisch als alleinige Ursache bewiesen." });
    return out;
  };
  return model;
}

/** Whole daily result: ordered blocks for the result area + the player details (medal stars, attack targets). */
export function dailyModel(s, c) {
  const v = s.display, blocks = [];
  blocks.push({ t: "h3", text: "Tagesstrategie" });
  blocks.push({ t: "overview", status: v.tableStatus, data: v.dataStatus });
  blocks.push({ t: "decision", model: decisionModel(s, c) });
  for (const w of s.liveTargets || []) {
    const section = [{ t: "h4", text: "Tag " + w.day + " · Offene Angriffe" }, { t: "p", text: w.openAttacks + " offen · " + w.untripledBases + " Basen unter 3★" }];
    if (!w.openAttacks) section.push(notice("positive", "Alle Angriffe erfasst", "Für diesen Krieg ist kein Angriff mehr offen."));
    else {
      section.push({ t: "p", text: "Unverbindliche Zielvorschläge. Bitte im Spiel absprechen; Basislayout und eigene Strategie können wichtiger sein." });
      for (const a of w.suggestions) section.push(line(a.name + " · #" + a.attackerPosition, a.targetPosition === null ? "Kein klares Ziel" : "Ziel #" + a.targetPosition + " · RH" + a.targetTh + " · bisher " + a.currentStars + "★" + (a.evidenceN ? " · " + a.evidenceN + " passende AG" : " · grobe RH-Einschätzung")));
    }
    blocks.push({ t: "section", cls: "strategic-live-targets", blocks: section });
  }
  if (s.groupStrength?.length) {
    blocks.push({ t: "details", summary: "Stärkeeinschätzung der CWL-Gruppe", blocks: [
      { t: "p", text: "Registrierte Kader (stärkste Rathausstufen nach Kriegsgröße) und beobachtete gleich-RH-Angriffe. Keine bestätigte Tagesaufstellung oder Siegprognose." },
      ...s.groupStrength.map((x) => line((x.rank ?? "–") + ". " + x.name + (x.own ? " · Eigener Clan" : ""), x.meanTopRh === null ? "Kader unbekannt" : "Ø RH " + x.meanTopRh.toFixed(1) + " · " + x.attack.n + " AG")),
    ] });
  }
  if (s.rest?.ok) {
    blocks.push({ t: "h4", text: "Vorschlag für alle verbleibenden Tage" });
    if (s.rest.provisionalDays.length) blocks.push({ t: "p", text: "Tag " + s.rest.provisionalDays.join(", ") + ": Paarung noch unbekannt – vorläufig geplant." });
    for (const w of s.rest.warnings) blocks.push(notice("warning", "Einsatzvorgabe prüfen", w.name + " · Tag " + w.day + ": " + w.alternative + " hat eine höhere vergleichbare Angriffsleistung. Fix/MUSS bleibt erhalten."));
    for (const d of s.rest.changes) blocks.push(change(d.day, d.removed, d.added));
    if (!s.rest.changes.length) blocks.push({ t: "p", text: "Keine Änderung gegenüber dem bisherigen Gesamtplan." });
    if (c?.canPublish) blocks.push({ t: "publish", label: c.role === "vice" && c.modeDraft ? "In Entwurf übernehmen" : "Aufstellung übernehmen", note: "Die Aufstellung wird in den normalen Plan übernommen. Änderungen im Spiel erfolgen weiterhin manuell." });
  }
  if (v.recommendation) {
    blocks.push({ t: "strong", text: "Moduswechsel prüfen" }, { t: "p", text: v.recommendation.reason }, { t: "small", text: "Separater Vergleich für bestätigte Vorbereitungstage – keine Änderung des Gesamtplans." });
    for (const d of v.recommendation.changes) blocks.push(change(d.day, d.removed, d.added));
    blocks.push({ t: "p", text: v.recommendation.medals });
  }
  if (!s.rest?.ok) {
    if (!s.changes.length) {
      if (s.editableDays.length) blocks.push(notice("positive", "Keine Wechsel empfohlen", "Für die geprüften Tage ist im gewählten Modus keine Änderung vorgeschlagen."));
      else blocks.push({ t: "p", text: "Kein bestätigter, bearbeitbarer Vorbereitungstag." });
    }
    for (const d of s.changes) blocks.push(change(d.day, d.removed, d.added));
  }
  const player = {
    medalIntro: "Belegte Sterne · bestätigte Vorbereitungseinsätze, sofern vorhanden.",
    medals: s.display.medals.map((m) => ({ name: m.name, stars: m.stars, note: m.detail !== "0 bestätigte Vorbereitungseinsätze" ? m.detail.replace(/^0 bestätigte Vorbereitungseinsätze · /, "") : null })),
    targetsEmpty: s.targets.length ? null : "Noch keine Zielvorschläge verfügbar.",
    targets: s.targets.flatMap((t) => [line("Tag " + t.day, t.ok ? t.swaps.length + " Zieltausch-Vorschläge" : "Keine Zielvorschau"), ...t.swaps.map((sw) => line("Angreifer " + sw.from + " → Ziel " + sw.to, sw.n + " passende Angriffe"))]),
  };
  return { blocks, player };
}
