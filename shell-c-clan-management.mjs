// GENERIERT aus planner-ui/components/clan-management.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Clanverwaltung im Rahmen der Shell. Es gilt dieselbe Fachlogik wie in der bestehenden Seite: Vorschau, Prüfentscheidungen und Regeln kommen aus
// window.CWLClanManagement, window.CWLPlanRules und window.CWLClanMissedReview, Daten und Speichern laufen über CWLCloud (fetchManagementRoster,
// saveManagementReview, saveManagementRules), normale Clankriege über CWLNormalCwUI und die Mitgliedsmerkmale über cwl-activity-member-view.mjs.
// Dieses Modul enthält nur die Darstellung und den Ablauf (Texte und Zustände Zeile für Zeile wie die bestehende Seite, Parität: tests/shell-clan-management.test.cjs).
// Die Darstellungslogik steht damit zweimal im Repository (inline in cloud-app.html und hier); sie wird erst zusammengeführt, wenn die alte Seite entfällt.
// Der Container ist dauerhaft, damit Filter, Aufklappzustände, Eingaben und Scrollposition einen Neuaufbau der Shell überstehen.
const el = (tag, text = "", cls = "") => { const x = document.createElement(tag); if (text !== "") x.textContent = text; if (cls) x.className = cls; return x; };
const SECTIONS = [["actions", "Handlungsbedarf", "Prüfungen"], ["members", "Mitgliedsmerkmale", "Merkmale"], ["rules", "Regeln", null]];
const SOURCES = [["overview", "Übersicht", "Alle"], ["rank", "Ränge", null], ["cw", "Clankriege", "CW"], ["cwl", "CWL", null]];
const RULE_FIELDS = [
  ["performance", "performance_min_days", "Mindestens bestätigte Clantage", 1, 365, 14, true], ["performance", "performance_min_attacks", "Mindestens belegte Angriffe", 1, 100, 10, true],
  ["performance", "performance_three_star_percent", "Hitrate mindestens (%)", 0, 100, 80, true], ["performance", "performance_lookback_days", "Angriffe aus den letzten Tagen", 7, 730, 14, true],
  ["loyalty", "loyalty_min_days", "Mindestens bestätigte Clantage", 1, 730, 60, true], ["loyalty", "loyalty_min_donations", "Mindestens zusätzliche Spenden (belegt)", 1, 100000, 50, true],
  ["loyalty", "loyalty_min_active_days", "Mindestens Tage mit neuen Spenden", 1, 365, 3, true], ["loyalty", "loyalty_lookback_days", "Spenden der letzten Tage", 7, 365, 30, true],
  ["loyalty", "absence_reset_days", "Rückkehr prüfen ab (Tage Abwesenheit; leer = nie)", 1, 365, 10, false],
];
const EXPLANATION = "Die Beobachtung startet erst ab Aktivierung; ältere Clanzeit und frühere Ränge sind unbekannt. Clanzeit wird nur zwischen bestätigten vollständigen Mitgliederlisten (maximal 3 Stunden Abstand) gutgeschrieben. Spendenzuwächse zählen ausschließlich als beobachtete positive Änderungen zwischen vollständigen API-Snapshots; nicht erfasste Spenden sind unbekannt, ein Reset des Saisonwertes ist kein Negativsignal. Ein früherer Ältestenrang kann zur Wiederherstellungsprüfung erscheinen; unbemerkte Kurzwechsel bleiben unbekannt. Längere beobachtete Abwesenheit führt nur zu einer manuellen Prüfung; keine automatische Löschung der Clanzeit. Prüfhinweise lassen sich quittieren (bis sich relevante Nachweise ändern) oder als Ausnahme bis zur bewussten Aufhebung ausblenden; beide Entscheidungen bleiben clanprivat. Keine automatische Beförderung, Degradierung oder Änderung am CWL-Plan.";
const NORMAL_NOTE = "Nur künftig vollständig dokumentierte, abgeschlossene normale CWs dieses Clans zählen. Bei einem Ältesten kann ein vollständig verpasster Krieg (0/2) oder ein Fehlangriff in zwei aufeinanderfolgenden dokumentierten CWs eine manuelle Degradierungsprüfung auslösen. Quittierungen und Entschuldigungen sind dokumentiert und jederzeit wieder zu öffnen. Kein Clash-Rang wird automatisch geändert. Alte Kriege und der letzte Login bleiben unbekannt.";
const CWL_NOTE = "Hier zählen ausschließlich abgeschlossene, vollständig belegte CWL-Kriege aus diesem Clan der letzten 90 Tage. Dokumentierte Entschuldigungen werden berücksichtigt. Normale CWs werden in einem eigenen Abschnitt geprüft, soweit künftig vollständige Belege vorliegen. Clash liefert keinen letzten Login: Eine Kick-Empfehlung wegen angeblicher Offlinezeit ist daher nicht möglich. Alle Rangänderungen bleiben manuell im Spiel.";

let current = null;
/** Persistent Clanverwaltung container for the shell, or null when the source has no management access (preview). Never throws. */
export function managementPanel(ctx) {
  const api = ctx.source.management;
  if (!api) return null;
  if (!current || current.source !== ctx.source) current = createPanel(ctx.source);
  return current.mount();
}
export function resetManagement() { current?.reset(); current = null; }

function createPanel(source) {
  const api = source.management;
  const uid = "pl-cm-" + Math.random().toString(36).slice(2, 7);
  let accessKey = null, request = 0, started = null;
  let rulesLoaded = false, rulesRevision = null, rulesDirty = false;
  let lastPreview = null, reviewsReadable = false, cwlRows = null, normalResult = null, filter = "open";
  const expanded = new Set();
  let memberView = null, memberImport = 0, memberScope = null;

  const dom = { fields: {} };
  const root = el("div", "", "pl-lp"); root.dataset.key = "cm-panel";
  const notice = el("p", "Die Clanverwaltung steht dem Clanführer und den Vizes eines mit Clash verknüpften Clans zur Verfügung.", "statusline"); notice.dataset.key = "cm-unavailable";
  const scopeOf = c => c ? c.clanId + "|" + c.clanTag + "|" + c.session + (c.readOnly ? "|read" : "") : null; // a changed role is a new scope: everything is loaded again
  // Vizes see the same evidence but cannot change rules, decisions or members (as on the existing page; the server refuses it as well).
  const ownerContext = () => { const c = api.context(); return c && !c.readOnly ? c : null; };
  let readOnly = false;
  const L = () => api.logic();

  // ---- Gerüst ----
  const actions = el("div", "", "clan-management-actions");
  dom.refresh = el("button", "↻ Clanliste aktualisieren", "btn small"); dom.refresh.type = "button"; dom.refresh.dataset.key = "cm-refresh";
  dom.status = el("span", "Noch keine Clanliste geprüft.", "statusline"); dom.status.setAttribute("role", "status"); dom.status.setAttribute("aria-live", "polite"); dom.status.dataset.key = "cm-status";
  actions.append(dom.refresh, dom.status);
  const nav = el("nav", "", "management-workspace-nav"); nav.setAttribute("aria-label", "Bereiche der Clanverwaltung");
  dom.sectionButtons = {}; dom.sectionPanels = {};
  for (const [key, label, short] of SECTIONS) {
    const b = el("button", "", "btn"); b.type = "button"; b.dataset.managementSection = key; b.dataset.key = "cm-section:" + key; b.setAttribute("aria-controls", uid + "-s-" + key); b.setAttribute("aria-pressed", String(key === "actions"));
    if (short) { b.setAttribute("aria-label", label); const w = el("span", label, "management-label-wide"), s = el("span", short, "management-label-short"); s.setAttribute("aria-hidden", "true"); b.append(w, s); } else b.textContent = label;
    b.addEventListener("click", () => selectSection(key)); nav.append(b); dom.sectionButtons[key] = b;
    const p = el("section", "", "management-workspace-panel"); p.id = uid + "-s-" + key; p.hidden = key !== "actions"; dom.sectionPanels[key] = p;
    const hd = el("h3", label); hd.id = uid + "-t-" + key; p.setAttribute("aria-labelledby", hd.id); p.append(hd);
  }
  dom.readOnlyNote = el("p", "Nur Ansicht: Regeln und Prüfentscheidungen ändert der Clanführer.", "statusline"); dom.readOnlyNote.hidden = true; dom.readOnlyNote.dataset.key = "cm-read-only";
  root.append(el("p", "Rangänderungen führst du selbst in Clash durch.", "statusline"), dom.readOnlyNote, actions, nav, dom.sectionPanels.members, dom.sectionPanels.rules, dom.sectionPanels.actions);

  // ---- Mitgliedsmerkmale ----
  dom.members = el("details", "", "clan-management-criteria cm-members"); dom.members.dataset.key = "cm-members";
  dom.members.append(el("summary", "Discord & Mehrfachaccounts")); dom.membersContent = el("div", "", "cm-members-content"); dom.members.append(dom.membersContent);
  dom.sectionPanels.members.append(dom.members);
  dom.members.addEventListener("toggle", async () => {
    if (!dom.members.open) return;
    const c = ownerContext(), token = ++memberImport;
    if (!c) { dom.members.open = false; return; }
    memberScope = scopeOf(c);
    try {
      if (!memberView) {
        dom.membersContent.textContent = "Mitgliedsmerkmale werden geladen …";
        const mod = await api.activityMembers();
        const now = ownerContext();
        if (token !== memberImport || !dom.members.open || !now || scopeOf(now) !== scopeOf(c)) return;
        memberView = mod.create({ root: dom.membersContent, getContext: ownerContext });
      }
      memberView.open();
    } catch { if (token === memberImport) dom.membersContent.textContent = "Mitgliedsmerkmale konnten nicht geladen werden. Bitte erneut öffnen."; }
  });

  // ---- Regeln ----
  const rules = dom.sectionPanels.rules;
  rules.append(el("p", "Die gespeicherten Kriterien gelten nur für diesen Clan. Für Fehlangriffe zählen bestätigte Kriegsdaten.", "statusline"));
  dom.criteria = el("details", "", "clan-management-criteria"); dom.criteria.dataset.key = "cm-criteria";
  const crSummary = el("summary", "Wann eine Beförderung prüfen? "); crSummary.append(el("span", "· für diesen Clan", "subtle")); dom.criteria.append(crSummary);
  dom.form = el("form", "", "cm-rules-form"); dom.form.dataset.key = "cm-rules-form";
  dom.form.append(el("p", "Für Leistungsbeförderungen zählen bestätigte Clanzeit und API-Angriffe aus abgeschlossenen Kriegen dieses Clans. Importierte ClashPerk-Angriffe zählen hierfür derzeit nicht. Im Spiel wird nichts automatisch geändert."));
  const toggle = (key, text, checked) => { const l = el("label", "", "clan-rule-toggle"), i = el("input"); i.type = "checkbox"; i.checked = checked; i.dataset.key = "cm-rule:" + key; l.append(i, document.createTextNode(" " + text)); return [l, i]; };
  const fieldBox = group => {
    const box = el("div", "", "clan-rule-fields");
    for (const [g, key, label, min, max, value, required] of RULE_FIELDS) {
      if (g !== group) continue;
      const l = el("label"), i = el("input"); i.type = "number"; i.inputMode = "numeric"; i.min = String(min); i.max = String(max); i.step = "1"; i.value = String(value); i.required = required; i.dataset.key = "cm-rule:" + key;
      l.append(document.createTextNode(label), i); box.append(l); dom.fields[key] = i;
    }
    return box;
  };
  const perfHead = el("div", "", "clan-rule-group-heading"); dom.perfState = el("span", "Aktiv", "clan-rule-path-state"); dom.perfState.dataset.tone = "positive"; perfHead.append(el("h4", "Angriffsleistung"), dom.perfState);
  const [perfToggle, perfInput] = toggle("performance_enabled", "Angriffsleistung berücksichtigen", true); dom.perfEnabled = perfInput;
  const perfFields = fieldBox("performance");
  const future = el("details", "", "clan-rule-future"); const fSummary = el("summary", "Treue & Rückkehr "); dom.loyState = el("span", "Treuepfad inaktiv", "clan-rule-path-state"); dom.loyState.dataset.tone = "neutral"; fSummary.append(dom.loyState); future.append(fSummary);
  future.append(el("p", "Zusätzlich können bestätigte Clanzeit und beobachtete Spenden neue Vorschläge auslösen – auch ohne Kriegsangriffe. Eine längere belegte Abwesenheit erfordert nur eine Prüfung."));
  const [loyToggle, loyInput] = toggle("loyalty_enabled", "Clanzeit und Spenden berücksichtigen", false); dom.loyEnabled = loyInput;
  future.append(loyToggle, fieldBox("loyalty"), el("p", "Zusätzlich muss ein bestätigter Spendenanstieg innerhalb der letzten 14 Tage vorliegen. Fehlende Beobachtungen gelten nicht als Untätigkeit; ob CW-Angriffe versäumt wurden, ist getrennt zu prüfen.", "small"));
  dom.draft = el("p", "", "clan-rule-draft-summary"); dom.draft.setAttribute("aria-live", "polite"); dom.draft.dataset.key = "cm-rules-draft";
  const ruleActions = el("div", "", "clan-rule-actions");
  dom.save = el("button", "Kriterien speichern", "btn small primary"); dom.save.type = "submit"; dom.save.disabled = true; dom.save.dataset.key = "cm-rules-save";
  dom.ruleStatus = el("span", "Kriterien werden geladen …", "cm-rules-status"); dom.ruleStatus.setAttribute("role", "status"); dom.ruleStatus.setAttribute("aria-live", "polite"); dom.ruleStatus.dataset.key = "cm-rules-status";
  ruleActions.append(dom.save, dom.ruleStatus);
  dom.form.append(perfHead, perfToggle, perfFields, future, dom.draft, ruleActions);
  dom.criteria.append(dom.form); rules.append(dom.criteria);
  const policy = el("div", "", "clan-rule-policy");
  const sem = (text, tone) => { const s = el("span", text, "semantic-text"); s.dataset.tone = tone; return s; };
  const l1 = el("p", "", "statusline"); l1.append(sem("Fehlangriff prüfen", "warning"), document.createTextNode(" · Nur bestätigte Fälle aus abgeschlossenen Kriegen."));
  const l2 = el("p", "", "statusline"); l2.append(sem("Degradierung prüfen", "negative"), document.createTextNode(" · Schwere oder wiederholte Fehlangriffe nach den bestehenden Prüfregeln. Keine automatische Rangänderung."));
  policy.append(el("h4", "Fehlangriffe und Aktivität"), l1, l2, el("p", "Diese Prüfregeln sind derzeit nicht über dieses Formular einstellbar. Vize und Clanführer sind ausgenommen. Der letzte Login ist nicht verfügbar.", "statusline"));
  rules.append(policy);

  // ---- Handlungsbedarf ----
  const act = dom.sectionPanels.actions;
  const srcNav = el("nav", "", "management-source-nav"); srcNav.setAttribute("aria-label", "Prüfbereich");
  dom.sourceButtons = {}; dom.sourcePanels = {};
  for (const [key, label, short] of SOURCES) {
    const b = el("button", "", "btn small"); b.type = "button"; b.dataset.managementSource = key; b.dataset.key = "cm-source:" + key; b.setAttribute("aria-controls", uid + "-p-" + key); b.setAttribute("aria-pressed", String(key === "overview"));
    if (short) { b.setAttribute("aria-label", key === "cw" ? "Normale Clankriege" : label); const w = el("span", label, "management-label-wide"), s = el("span", short, "management-label-short"); s.setAttribute("aria-hidden", "true"); b.append(w, s); } else b.textContent = label;
    b.addEventListener("click", () => selectSource(key)); srcNav.append(b); dom.sourceButtons[key] = b;
    const p = el("div", "", "management-source-panel"); p.id = uid + "-p-" + key; p.hidden = key !== "overview"; dom.sourcePanels[key] = p;
  }
  act.append(srcNav, dom.sourcePanels.overview, dom.sourcePanels.rank, dom.sourcePanels.cw, dom.sourcePanels.cwl);
  // Übersicht
  dom.summary = el("div", "", "clan-management-summary"); dom.summary.hidden = true; dom.summary.dataset.key = "cm-summary";
  dom.overview = el("details", "", "clan-management-criteria"); dom.overview.open = true; dom.overview.hidden = true; dom.overview.dataset.key = "cm-overview";
  dom.overviewHeading = el("summary", "Offene Prüfungen"); dom.overview.append(dom.overviewHeading);
  dom.search = el("div", "", "management-search"); dom.search.hidden = true;
  const qLabel = el("label", "Spieler suchen"); qLabel.htmlFor = uid + "-q"; dom.query = el("input"); dom.query.id = uid + "-q"; dom.query.type = "search"; dom.query.placeholder = "Name oder Spieler-Tag"; dom.query.autocomplete = "off"; dom.query.dataset.key = "cm-action-query";
  dom.matches = el("span", "", "statusline"); dom.matches.setAttribute("role", "status");
  dom.search.append(qLabel, dom.query, dom.matches);
  dom.actionList = el("div", "", "clan-management-list"); dom.actionList.setAttribute("role", "list"); dom.actionList.setAttribute("aria-label", "Spieler mit offenen Prüfungen"); dom.actionList.dataset.key = "cm-action-list";
  dom.coverageBox = el("details", "", "clan-management-evidence"); dom.coverageBox.append(el("summary", "Datenlage & Zählweise")); dom.coverage = el("p", "", "statusline"); dom.coverageBox.append(dom.coverage);
  dom.overview.append(dom.search, dom.actionList, dom.coverageBox);
  dom.sourcePanels.overview.append(dom.summary, dom.overview, el("p", "Die Übersicht zählt Personen einmal. Öffne einen Prüfbereich, um Gründe und vorhandene Entscheidungen anzusehen. Clash liefert keine verlässliche letzte Onlinezeit. Deshalb gibt es keine automatische Kick-Empfehlung wegen Offlinezeit.", "statusline"));
  dom.query.addEventListener("input", () => renderActionOverview());
  // Ränge
  dom.filters = el("div", "", "clan-management-filter"); dom.filters.setAttribute("role", "group"); dom.filters.setAttribute("aria-label", "Ranghinweise anzeigen"); dom.filters.hidden = true;
  dom.filterOpen = el("button", "Offene Vorschläge "); dom.filterOpen.type = "button"; dom.filterOpen.dataset.managementFilter = "open"; dom.filterOpen.dataset.key = "cm-filter:open"; dom.openCount = el("span", "0"); dom.filterOpen.append(dom.openCount);
  dom.filterAll = el("button", "Gesamte Liste"); dom.filterAll.type = "button"; dom.filterAll.dataset.managementFilter = "all"; dom.filterAll.dataset.key = "cm-filter:all";
  dom.filters.append(dom.filterOpen, dom.filterAll);
  dom.filters.addEventListener("click", event => { const b = event.target.closest("button[data-management-filter]"); if (!b) return; filter = b.dataset.managementFilter; renderRows(false); b.focus({ preventScroll: true }); });
  const explain = el("details", "", "clan-management-criteria clan-management-explanation"); explain.append(el("summary", "Wie entstehen diese Vorschläge?"), el("p", EXPLANATION, "clan-management-disclaimer"));
  dom.rankList = el("div", "", "clan-management-list"); dom.rankList.setAttribute("role", "list"); dom.rankList.setAttribute("aria-label", "Prüfbare Ingame-Ränge"); dom.rankList.dataset.key = "cm-rank-list";
  dom.sourcePanels.rank.append(el("h4", "Beförderung und Rückkehr"), dom.filters, explain, dom.rankList);
  // Normale Clankriege (gemeinsame Ansicht CWLNormalCwUI, zweite Instanz in diesen Elementen)
  dom.normalPanel = el("details", "", "clan-management-criteria clan-management-explanation"); dom.normalHeading = el("summary", "Normale Clankriege · Angriffe prüfen");
  dom.normalList = el("div", "", "clan-management-list"); dom.normalList.setAttribute("role", "list"); dom.normalList.setAttribute("aria-label", "Verpasste Angriffe in normalen Clankriegen"); dom.normalList.dataset.key = "cm-normal-list";
  dom.normalPanel.append(dom.normalHeading, dom.normalList, el("p", NORMAL_NOTE, "clan-management-disclaimer"));
  dom.sourcePanels.cw.append(el("h4", "Normale Clankriege"), dom.normalPanel);
  const normalUi = api.normalCw({ clanManagementNormalPanel: dom.normalPanel, clanManagementNormalHeading: dom.normalHeading, clanManagementNormalList: dom.normalList });
  // CWL
  dom.missedPanel = el("details", "", "clan-management-criteria clan-management-explanation"); dom.missedHeading = el("summary", "Verpasste CWL-Angriffe · Nachweise prüfen");
  dom.missedList = el("div", "", "clan-management-list"); dom.missedList.setAttribute("role", "list"); dom.missedList.setAttribute("aria-label", "Bestätigte CWL-Fehlangriffe"); dom.missedList.dataset.key = "cm-cwl-list";
  dom.missedPanel.append(dom.missedHeading, dom.missedList, el("p", CWL_NOTE, "clan-management-disclaimer"));
  dom.sourcePanels.cwl.append(el("h4", "CWL"), dom.missedPanel);

  // ---- Auswahl ----
  function selectSection(key) {
    if (!dom.sectionPanels[key]) return;
    root.dataset.managementSection = key;
    for (const [name, p] of Object.entries(dom.sectionPanels)) p.hidden = name !== key;
    for (const [name, b] of Object.entries(dom.sectionButtons)) b.setAttribute("aria-pressed", String(name === key));
    if (key === "members") dom.members.open = true;
    if (key === "rules") dom.criteria.open = true;
  }
  function selectSource(key) {
    if (!dom.sourcePanels[key]) return;
    for (const [name, p] of Object.entries(dom.sourcePanels)) p.hidden = name !== key;
    for (const [name, b] of Object.entries(dom.sourceButtons)) b.setAttribute("aria-pressed", String(name === key));
    if (key === "cw") dom.normalPanel.open = true;
    if (key === "cwl") dom.missedPanel.open = true;
  }

  // ---- Regelformular ----
  function displayRules(r) {
    for (const f of RULE_FIELDS) dom.fields[f[1]].value = r[f[1]] === null ? "" : String(r[f[1]]);
    dom.perfEnabled.checked = r.performance_enabled; dom.loyEnabled.checked = r.loyalty_enabled;
    renderRuleDraft();
  }
  function readRules() {
    const input = { performance_enabled: dom.perfEnabled.checked, loyalty_enabled: dom.loyEnabled.checked };
    for (const f of RULE_FIELDS) { const key = f[1], v = dom.fields[key].value.trim(); input[key] = key === "absence_reset_days" && v === "" ? null : v === "" ? NaN : Number(v); }
    return L().cm.normalizeRules(input);
  }
  function setRuleStatus(message, tone = "neutral") { dom.ruleStatus.textContent = message; dom.ruleStatus.dataset.tone = tone; }
  function renderRuleDraft() {
    const p = dom.perfEnabled.checked, l = dom.loyEnabled.checked;
    dom.perfState.textContent = p ? "Aktiv" : "Inaktiv"; dom.perfState.dataset.tone = p ? "positive" : "neutral";
    dom.loyState.textContent = l ? "Treuepfad aktiv" : "Treuepfad inaktiv"; dom.loyState.dataset.tone = l ? "positive" : "neutral";
    try {
      const r = readRules(), parts = [];
      if (p) parts.push("Leistung: ab " + r.performance_min_days + " Clantagen, " + r.performance_min_attacks + " Angriffen und " + r.performance_three_star_percent + " % Dreiern (letzte " + r.performance_lookback_days + " Tage).");
      if (l) parts.push("Treue: ab " + r.loyalty_min_days + " Clantagen, " + r.loyalty_min_donations + " zusätzlichen Spenden an mindestens " + r.loyalty_min_active_days + " Tagen (letzte " + r.loyalty_lookback_days + " Tage).");
      if (!parts.length) parts.push("Keine leistungs- oder treuebasierte Beförderungsprüfung aktiv. Frühere Ränge und Fehlangriffe werden getrennt geprüft.");
      dom.draft.textContent = (rulesDirty ? "Entwurf: " : "Aktuelle Kriterien: ") + parts.join(" "); dom.draft.dataset.tone = "neutral";
    } catch { dom.draft.textContent = "Bitte gültige Grenzwerte eingeben. Benötigte Spendentage dürfen den Zeitraum nicht überschreiten."; dom.draft.dataset.tone = "warning"; }
  }
  dom.criteria.addEventListener("input", () => {
    if (!rulesLoaded) return;
    rulesDirty = true; dom.save.disabled = false; renderRuleDraft();
    setRuleStatus("Ungespeicherte Änderungen · Bewertung verwendet noch die gespeicherten Kriterien.", "warning");
  });
  dom.form.addEventListener("submit", event => { event.preventDefault(); saveRules(); });

  // ---- Listen ----
  function renderMisses(members, payload) {
    dom.missedList.replaceChildren();
    const rows = L().missed?.evaluate(members, payload) ?? null;
    if (rows === null) {
      dom.missedHeading.textContent = "Verpasste CWL-Angriffe · Prüfung nicht verfügbar";
      dom.missedList.append(el("p", "Die Nachweise oder Entscheidungen sind nicht vollständig abrufbar. Deshalb gibt es keine Degradierungsempfehlung.", "clan-management-empty")); return null;
    }
    const severe = rows.filter(i => i.severe).length;
    dom.missedHeading.textContent = "Verpasste CWL-Angriffe · " + (rows.length ? rows.length + " Spieler prüfen" + (severe ? " · " + severe + " Ranghinweis" : "") : "keine offenen Nachweise");
    if (!rows.length) { dom.missedList.append(el("p", "In vollständig erfassten CWL-Kriegen der letzten 90 Tage sind keine offenen Fehlangriffe belegt. Nicht erfasste Kriege bleiben unbekannt.", "clan-management-empty")); return rows; }
    for (const item of rows) {
      const node = el("div", "", "clan-management-person"); node.setAttribute("role", "listitem"); node.dataset.playerTag = item.tag;
      const status = el("div", item.status, "clan-management-person-status"); status.dataset.review = item.severe ? "severe" : "warning";
      node.append(el("strong", item.name), status, el("small", item.note)); dom.missedList.append(node);
    }
    return rows;
  }
  function clearActionOverview() {
    dom.overview.hidden = true; dom.overview.open = true; dom.overviewHeading.textContent = "Offene Prüfungen"; dom.coverage.textContent = "";
    dom.search.hidden = true; dom.matches.textContent = ""; dom.actionList.replaceChildren();
  }
  function jumpAction(tag, sourceKey) {
    const list = { rank: dom.rankList, cw: dom.normalList, cwl: dom.missedList }[sourceKey]; if (!list) return;
    selectSection("actions"); selectSource(sourceKey);
    if (sourceKey === "rank") { filter = "open"; renderRows(false); } else (sourceKey === "cw" ? dom.normalPanel : dom.missedPanel).open = true;
    const row = [...list.querySelectorAll("[data-player-tag]")].find(x => x.dataset.playerTag === tag); if (!row) return;
    const details = row.querySelector("details");
    if (details) { details.open = true; if (sourceKey === "rank") expanded.add(tag); }
    const target = details?.querySelector("summary") || row; if (target === row) target.tabIndex = -1;
    target.focus({ preventScroll: true }); row.scrollIntoView?.({ block: "nearest" });
  }
  function renderActionOverview() {
    const model = L().cm?.buildActionOverview({ preview: lastPreview, reviewReadable: reviewsReadable, cwlRows, normalResult });
    if (!model) { clearActionOverview(); return; }
    const labels = { rank: "Beförderung / Rückkehr", cw: "Normale Clankriege", cwl: "CWL" };
    dom.overviewHeading.textContent = (model.complete ? "" : "Mindestens ") + model.rows.length + " Spieler zu prüfen · " + model.openCases + " " + (model.openCases === 1 ? "offener Fall" : "offene Fälle") + (model.complete ? "" : " (bekannt)");
    dom.coverage.textContent = Object.keys(labels).map(k => labels[k] + ": " + (model.counts[k] === null ? "nicht verfügbar" : model.counts[k] + " Spieler / " + model.caseCounts[k] + " Fälle")).join(" · ") +
      ". Ein Fall ist eine Rangprüfung oder ein Krieg mit offenem Fehlangriff. Spieler werden nur einmal gezählt. Fehlende Quellen sind nicht bewertet.";
    const query = (dom.query.value || "").trim().toLocaleLowerCase("de");
    const filtered = model.rows.filter(p => !query || [p.name, p.tag].some(v => String(v || "").toLocaleLowerCase("de").includes(query)));
    dom.search.hidden = !model.rows.length && !query;
    dom.matches.textContent = query ? filtered.length + " von " + model.rows.length + " Spielern" : "";
    dom.actionList.replaceChildren();
    if (model.rows.length && !filtered.length) dom.actionList.append(el("p", "Keine passenden Spieler mit offenen Prüfungen. Suche ändern oder leeren.", "clan-management-empty"));
    if (!model.rows.length) dom.actionList.append(el("p", model.complete ? "Keine offenen Hinweise in den erfassten Daten. Nicht beobachtete Kriege oder Aktivität bleiben unbekannt." : "Keine offenen Hinweise in den verfügbaren Quellen. Nicht verfügbare Quellen sind nicht bewertet.", "clan-management-empty"));
    for (const person of filtered) {
      const row = el("div", "", "clan-management-person"); row.setAttribute("role", "listitem"); row.dataset.playerTag = person.tag;
      const head = el("div", "", "clan-management-person-head"); head.append(el("strong", person.name), el("span", "Clash: " + person.rankLabel, "clan-management-rank"));
      const status = el("div", "", "clan-management-person-status");
      const other = person.sources.some(x => x !== "rank");
      status.dataset.review = person.severe ? "severe" : other ? "warning" : "positive";
      status.textContent = person.severe ? (person.conflicting ? "Degradierung und Ranghinweis gemeinsam prüfen" : "Degradierung prüfen") : person.conflicting ? "Mehrere Hinweise gemeinsam prüfen" : other ? "Fehlangriff prüfen" : person.rankReasons.some(x => x.kind === "return_rank") ? "Früheren Rang prüfen" : "Beförderung prüfen";
      const missed = el("small");
      if (other) missed.textContent = person.openMisses > 0 ? (person.missCountComplete ? "" : "Mindestens ") + person.openMisses + " offene belegte Fehlangriffe" + (person.missCountComplete ? "" : " · weitere Nachweise unklar") : "Angriffszahl nicht vollständig verfügbar";
      const reasons = el("small", person.rankReasons.map(x => x.label).join(" · "));
      const caseLine = el("small", (person.caseCountComplete ? "" : "Mindestens ") + person.openCases + " " + (person.openCases === 1 ? "offener Fall" : "offene Fälle"));
      const buttons = el("div", "", "clan-rule-actions management-case-actions");
      for (const k of person.sources) {
        const b = el("button", labels[k] + " (" + { rank: person.openRankCases, cw: person.openCwCases, cwl: person.openCwlCases }[k] + ") öffnen", "btn small"); b.type = "button";
        b.setAttribute("aria-label", labels[k] + " für " + person.name + " ansehen"); b.onclick = () => jumpAction(person.tag, k); buttons.append(b);
      }
      row.append(head, status, caseLine); if (reasons.textContent) row.append(reasons); if (missed.textContent) row.append(missed); row.append(buttons); dom.actionList.append(row);
    }
    dom.overview.hidden = false;
  }
  function renderReviewSummary() {
    if (!lastPreview) return;
    dom.summary.textContent = lastPreview.total + " Spieler in Clash" + (!reviewsReadable ? " · gespeicherte Prüfstände nicht abrufbar" : "") + " · Änderungen am Rang nur in Clash";
    dom.summary.hidden = false; renderActionOverview();
  }
  function renderReviewAction(group, person, item) {
    group.replaceChildren(el("span", item.label + ":", "review-label"), el("span", item.state === "acknowledged" ? "Geprüft" : item.state === "exception" ? "Ausgeblendet" : "Offen", "review-state"));
    if (readOnly) return;
    const choices = item.state === "open" ? [["Als geprüft markieren", "acknowledged"], ["Vorschlag ausblenden", "exception"]] : [[item.state === "exception" ? "Wieder anzeigen" : "Prüfung wieder öffnen", "open"]];
    for (const [title, disposition] of choices) {
      const b = el("button", title, "btn small"); b.type = "button"; b.setAttribute("aria-label", item.label + " für " + person.name + ": " + title);
      b.onclick = () => saveReview(person, item, disposition, group); group.append(b);
    }
  }
  function renderProgress(p) {
    const info = el("div", "", "clan-management-progress"); info.setAttribute("role", "listitem");
    const metrics = el("dl");
    for (const [label, value] of [["Mindestens " + p.minDays + " Clantage", p.timeOK], ["Mindestens " + p.minAttacks + " API-Angriffe", p.attackCountOK], ["Angriffszahl und " + p.minQuote + " % Hitrate", p.attackAndQuoteOK], ["Alle Leistungskriterien erfüllt", p.allOK]]) {
      const r = el("div"); r.append(el("dt", label), el("dd", p.known ? value + " / " + p.known : "–")); metrics.append(r);
    }
    const days = p.maxSeconds === null ? null : Math.floor(p.maxSeconds / 864) / 100;
    const note = el("p", (days === null ? "" : "Längste belegte Clanzeit der auswertbaren Mitglieder: " + days.toLocaleString("de-AT", { maximumFractionDigits: 2 }) + " Tage. ") +
      (p.unknown === 1 ? "Bei einem Mitglied fehlen aktuelle Nachweise. " : p.unknown ? "Bei " + p.unknown + " Mitgliedern fehlen aktuelle Nachweise. " : "") + "Treue und Rückkehr werden getrennt geprüft. Bereits geprüfte oder ausgeblendete Vorschläge erscheinen nicht erneut.");
    info.append(el("h3", "Leistungsbeförderung · Kriterien"), el("p", p.known + " von " + p.candidates + " Mitgliedern auswertbar · Angriffe der letzten " + p.lookback + " Tage"), metrics, note); return info;
  }
  function renderRows(preserveViewport = true) {
    const list = dom.rankList;
    if (!lastPreview) { list.replaceChildren(); dom.filters.hidden = true; return; }
    const previousFocus = preserveViewport && list.contains(document.activeElement) ? document.activeElement.closest("[data-player-tag]")?.dataset.playerTag : null;
    const anchor = preserveViewport && list.firstElementChild?.getAttribute("data-player-tag") ? [...list.querySelectorAll("[data-player-tag]")].find(r => r.classList.contains("clan-management-person") && r.getBoundingClientRect().bottom > 0) : null;
    const anchorTag = anchor?.dataset.playerTag, anchorY = anchor?.getBoundingClientRect().top;
    const rows = lastPreview.rows.map(person => ({ person, openCases: L().rules.managementOpenCases(person) }));
    dom.openCount.textContent = String(rows.filter(r => r.openCases.length > 0).length); dom.filters.hidden = false;
    for (const b of dom.filters.querySelectorAll("[data-management-filter]")) b.setAttribute("aria-pressed", String(b.dataset.managementFilter === filter));
    const filtered = (filter === "open" ? rows.filter(r => r.openCases.length) : rows).sort((a, b) => Number(b.openCases.length > 0) - Number(a.openCases.length > 0) || a.person.name.localeCompare(b.person.name, "de", { sensitivity: "base" }));
    list.replaceChildren();
    if (!filtered.length) {
      const empty = el("p", filter === "open" ? (!reviewsReadable ? "Prüfentscheidungen nicht verfügbar. Vorschlagsstatus derzeit nicht bestätigt." : "Keine offenen Vorschläge für Ränge. Für weitere Spieler und fehlende Nachweise „Gesamte Liste“ wählen.") : "Keine Mitglieder oder Ältesten für diese Prüfung vorhanden. Vize und Clanführer sind ausgenommen.", "clan-management-empty");
      empty.setAttribute("role", "listitem"); list.append(empty);
      const progress = lastPreview.performanceProgress; if (filter === "open" && progress?.candidates > 0) list.append(renderProgress(progress));
      return;
    }
    for (const { person, openCases } of filtered) {
      const row = el("div", "", "clan-management-person"); row.setAttribute("role", "listitem"); row.dataset.playerTag = person.tag;
      const head = el("div", "", "clan-management-person-head"); head.append(el("strong", person.name), el("span", "Clash: " + person.rankLabel, "clan-management-rank")); row.append(head);
      const [label, reason] = L().rules.managementRowSummary(person, openCases);
      const status = el("div", !reviewsReadable && openCases.length ? "Vorläufig: " + label : label, "clan-management-person-status");
      status.dataset.review = openCases.length ? (reviewsReadable ? "positive" : "unknown") : person.rank === "unknown" ? "unknown" : "none"; row.append(status, el("small", reason));
      const disclosure = el("details", "", "clan-management-evidence"); disclosure.dataset.playerTag = person.tag; disclosure.open = expanded.has(person.tag);
      const summary = el("summary"), caption = el("span", disclosure.open ? "Details schließen" : "Details anzeigen"); summary.append(caption); disclosure.append(summary);
      const body = el("div", "", "clan-management-evidence-body");
      const details = [["Clanzeit", person.tenureNote], ["Spenden", person.donationNote], ["Früherer Rang", person.returnRankNote], ["Angriffsleistung", person.promotionNote], ["Treueprüfung", person.loyaltyNote], ["Rang", person.rank === "unknown" ? "Aktueller Clash-Rang nicht bestätigt" : null]].filter(([, v]) => !!v);
      if (!details.length) body.append(el("p", "Noch keine ausreichend belegten Daten verfügbar.", "clan-management-evidence-empty"));
      for (const [title, value] of details) { const p = el("p"); p.append(el("strong", title + ": "), document.createTextNode(value)); body.append(p); }
      if (reviewsReadable) for (const item of person.reviewCases || []) {
        const group = el("div", "", "clan-management-review-actions"); group.setAttribute("role", "group"); group.setAttribute("aria-label", item.label + " für " + person.name); renderReviewAction(group, person, item); body.append(group);
      }
      if (!reviewsReadable && openCases.length) body.append(el("p", "Gespeicherte Prüfentscheidungen nicht abrufbar. Änderungen sind vorerst gesperrt."));
      disclosure.append(body);
      disclosure.addEventListener("toggle", () => { if (!disclosure.isConnected) return; if (disclosure.open) expanded.add(person.tag); else expanded.delete(person.tag); caption.textContent = disclosure.open ? "Details schließen" : "Details anzeigen"; });
      row.append(disclosure); list.append(row);
    }
    if (previousFocus) [...list.querySelectorAll(".clan-management-person")].find(r => r.dataset.playerTag === previousFocus)?.querySelector("summary")?.focus({ preventScroll: true });
    if (anchorTag && Number.isFinite(anchorY)) { const next = [...list.querySelectorAll(".clan-management-person")].find(r => r.dataset.playerTag === anchorTag); if (next) window.scrollBy(0, next.getBoundingClientRect().top - anchorY); }
  }

  // ---- Zustand ----
  function clear() {
    request++; selectSection("actions"); selectSource("overview");
    dom.members.open = false; dom.criteria.open = false; dom.query.value = ""; dom.coverageBox.open = false;
    dom.rankList.replaceChildren(); dom.summary.hidden = true; dom.status.textContent = "Noch keine Clanliste geprüft."; dom.status.removeAttribute("data-cwl-loading"); dom.refresh.disabled = false;
    rulesLoaded = false; rulesRevision = null; rulesDirty = false; lastPreview = null; reviewsReadable = false; cwlRows = null; normalResult = null;
    clearActionOverview(); expanded.clear(); filter = "open"; normalUi?.clear();
    dom.missedPanel.open = false; dom.missedHeading.textContent = "Verpasste CWL-Angriffe · Nachweise prüfen"; dom.missedList.replaceChildren(); dom.filters.hidden = true;
    displayRules(L().cm.DEFAULT_RULES); dom.save.disabled = true; setRuleStatus("Kriterien werden geladen …");
    started = null;
  }
  /** Reacts to a changed account or clan like the existing page: everything of the old clan is dropped, nothing is carried over. Returns true when reset. */
  function sync() {
    const c = api.context(), next = scopeOf(c);
    const retained = memberView?.accessChanged?.(ownerContext());
    if (!c || c.readOnly || (memberScope !== null && memberScope !== next) || (memberView && retained === false)) {
      memberScope = null; memberImport++; dom.members.open = false; dom.membersContent.replaceChildren();
    }
    if (next === accessKey) return false;
    accessKey = next; readOnly = c?.readOnly === true; applyAccess(); clear(); return true;
  }
  function applyAccess() {
    dom.readOnlyNote.hidden = !readOnly; dom.save.hidden = readOnly; dom.sectionButtons.members.hidden = readOnly;
    for (const i of [...Object.values(dom.fields), dom.perfEnabled, dom.loyEnabled]) i.disabled = readOnly;
  }
  const stillCurrent = key => scopeOf(api.context()) === key;

  async function refresh() {
    const c = api.context(); if (!c) return;
    const token = ++request, key = scopeOf(c); started = key;
    dom.refresh.disabled = true; dom.status.textContent = "Clash-Mitglieder und Nachweise werden geladen …"; dom.status.dataset.cwlLoading = "true";
    try {
      const result = await api.fetchRoster();
      if (token !== request || !stillCurrent(key)) return;
      const loadedRules = result.rules || null;
      const base = L().cm?.buildPreview(result.members, result.tenure, result.evidence, loadedRules, result.loyalty);
      const preview = L().cm?.applyReviewDecisions(base, result.reviewDecisions);
      if (!rulesDirty) {
        displayRules(loadedRules || L().cm.DEFAULT_RULES); rulesRevision = result.ruleRevision; rulesLoaded = true; dom.save.disabled = true;
        setRuleStatus(result.ruleRevision === null ? "Standardwerte für diesen Clan" : "Kriterien gespeichert", result.ruleRevision === null ? "neutral" : "positive");
      }
      if (!preview?.ok) throw Error("Die Clash-Liste ist unvollständig oder enthält doppelte Spieler-Tags.");
      lastPreview = preview; reviewsReadable = Array.isArray(result.reviewDecisions); normalResult = null;
      cwlRows = renderMisses(result.members, result.missedReview); renderRows();
      normalUi?.render(result.members, result.normalCwReview, result.clashTag, r => { if (token !== request || !stillCurrent(key)) return; normalResult = r; renderReviewSummary(); });
      renderReviewSummary();
      dom.status.textContent = "Clash zuletzt geprüft: " + new Date(result.checkedAt).toLocaleString("de-AT", { dateStyle: "short", timeStyle: "short" }) +
        (result.tenure === null ? " · Clanzeit derzeit nicht abrufbar." : " · Clanzeit zählt nur für bestätigte Zeiträume.") +
        (loadedRules?.loyalty_enabled && result.loyalty === null ? " · Treuenachweise derzeit nicht abrufbar." : "") + (!reviewsReadable ? " · gespeicherte Entscheidungen nicht verfügbar." : "");
    } catch (err) {
      if (token !== request) return;
      lastPreview = null; cwlRows = null; normalResult = null; clearActionOverview(); dom.summary.hidden = true; dom.filters.hidden = true; dom.rankList.replaceChildren(); dom.missedList.replaceChildren();
      dom.missedHeading.textContent = "Verpasste CWL-Angriffe · Prüfung nicht verfügbar"; normalUi?.clear();
      dom.status.textContent = err?.message || "Clanliste nicht erreichbar – bitte später erneut prüfen.";
    } finally { if (token === request) { dom.refresh.disabled = false; delete dom.status.dataset.cwlLoading; } }
  }
  async function saveReview(person, item, disposition, group) {
    const token = request, key = scopeOf(api.context());
    if (readOnly || !reviewsReadable || !key || key !== accessKey || !group?.isConnected) return;
    const buttons = [...group.querySelectorAll("button")]; buttons.forEach(b => { b.disabled = true; });
    try {
      const stored = await api.saveReview(person.tag, item.kind, disposition, item.fingerprint, item.revision);
      if (token !== request || !stillCurrent(key) || !group.isConnected) return;
      item.revision = stored.revision; item.state = disposition; expanded.add(person.tag);
      renderReviewSummary(); renderRows(false);
      const updated = [...dom.rankList.querySelectorAll(".clan-management-person")].find(r => r.dataset.playerTag === person.tag);
      (updated?.querySelector("summary") || dom.filterOpen).focus({ preventScroll: true });
    } catch (err) {
      if (token !== request || !group.isConnected) return;
      buttons.forEach(b => { b.disabled = false; }); group.append(el("span", err?.message || "Änderung fehlgeschlagen. Bitte erneut prüfen.", "review-error"));
    }
  }
  async function saveRules() {
    const key = scopeOf(api.context()); if (readOnly || !key || !rulesLoaded) return;
    const token = request;
    let r;
    try { r = readRules(); } catch { setRuleStatus("Ungültiger Grenzwert – bitte zulässige Werte eintragen.", "warning"); return; }
    dom.save.disabled = true; setRuleStatus("Kriterien werden gespeichert …");
    try {
      const result = await api.saveRules(r, rulesRevision);
      if (token !== request || !stillCurrent(key)) return;
      rulesRevision = result.revision; rulesDirty = false; displayRules(result.rules); setRuleStatus("Gespeichert · Bewertung wird aktualisiert.", "positive"); refresh();
    } catch (err) {
      if (token !== request) return;
      setRuleStatus(err?.message || "Regeln konnten nicht gespeichert werden.", "negative"); dom.save.disabled = false;
    }
  }
  dom.refresh.addEventListener("click", () => refresh());
  displayRules(L().cm.DEFAULT_RULES); setRuleStatus("Kriterien werden geladen …");

  return {
    source,
    mount() {
      const changed = sync();
      if (!api.context()) return notice;
      // Like the existing page: every (re-)entry loads fresh data; a re-render while the page is shown does not.
      if (started !== accessKey || (changed && !dom.refresh.disabled)) refresh();
      else if (!root.isConnected && !dom.refresh.disabled) refresh();
      return root;
    },
    reset() { request++; memberImport++; memberView = null; },
  };
}
