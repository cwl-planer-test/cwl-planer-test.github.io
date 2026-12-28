// GENERIERT aus planner-ui/help-content.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Help of the new surface. The texts come from cloud-help-content.mjs (one source for both surfaces); this file only holds what differs
// here: names of places (PLACES), topics whose steps are different (HERE) and topics that exist only here (EXTRA).
// tests/shell-help.test.cjs checks that every [[label]] shown here exists in the new surface.
import { CATEGORIES, AUDIENCE, GUEST_EXTRAS, TOPICS as APP_TOPICS, FAQ as APP_FAQ, blockTexts, plain, searchHelp as searchIn, topicsForView } from "./cloud-help-content.mjs?v=1.76.0";

export { CATEGORIES, AUDIENCE, GUEST_EXTRAS, blockTexts, plain };

/** Places that have another name here. Order matters: paths before single names. */
const PLACES = [
  ["[[Mehr]] → [[Clanverwaltung]]", "[[Clan-Tools]] → [[Clanverwaltung]]"],
  ["[[Mehr]] → [[Clanprofile]]", "[[Einstellungen]] → [[Clanprofile]]"],
  ["(unter [[Mehr]], im Zahnrad oder über das Konto-Symbol)", "(im Zahnrad oder über das Konto-Symbol)"],
  ["Unter [[CWL-Regeln & Grunddaten]] wählbar", "Unter [[Einstellungen]] → [[CWL-Regeln & Grunddaten]] wählbar"],
  ["[[Mitglieder aktualisieren]]", "[[Jetzt abgleichen]]"],
  ["[[Goldpass-Verlosung]]", "[[Goldpass]]"],
  ["[[Mitglieder manuell hinzufügen]]", "[[Mitglieder hinzufügen]]"],
  ["als [[Entschuldigt]], [[Später prüfen]] oder [[Pause prüfen]] festhalten", "mit [[Entschuldigen]], [[Später]] oder [[Pause prüfen]] festhalten"],
  ["[[Abmelden]]: über das Konto-Symbol oben.", "[[Vom Cloud-Konto abmelden]]: unter [[Clan & Konto]]."],
  ["zählt das mit; an der Karte steht, woher.", "zählt das mit."],
  ["[[Mitglieder]]", "[[Kader]]"],
  ["Mitgliederliste ist die einzige Stelle", "Kader-Liste ist die einzige Stelle"],
];
const rename = v => typeof v === "string" ? PLACES.reduce((s, [a, b]) => s.replaceAll(a, b), v) : Array.isArray(v) ? v.map(rename) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rename(x)])) : v;

/** Replacements per topic: only the fields that differ from cloud-help-content.mjs. */
const HERE = {
  "member-list": { title: "Kader pflegen",
    summary: "Der Kader entscheidet, wer eingeplant werden kann.",
    blocks: [
      { list: [
        "[[Dabei]]: Der Spieler wird eingeplant. Ausgeschaltet steht er auf Pause und bleibt in der Liste.",
        "[[Fix]]: Er ist für jeden verfügbaren Tag gesetzt.",
        "[[Details]] öffnet Tagesregeln, Einsatzziel und Notiz. Abweichungen vom Normalfall stehen direkt in der Zeile.",
        "[[Mehrfachauswahl]] ändert mehrere Spieler auf einmal.",
        "[[Neu]] und [[Ausgetreten]] zeigen Änderungen in eurem Clash-Clan. Ausgetretene lassen sich nicht mehr einplanen.",
      ] },
      { p: "[[Planfreigabe]] oben rechts öffnet Freigabe und Vorschläge. [[Planungsmodus]] neben der Mitgliederliste enthält Automatik, Leistungsmodus und Empfehlungen, sobald er für deinen Clan verfügbar ist." },
    ] },
  "read-plan": {
    summary: "Jeder Kriegstag zeigt, wer spielt, wer neu dazukommt und wer pausiert.",
    blocks: [
      { list: [
        "Tag in der Leiste wählen oder mit [[Alle Tage]] alle anzeigen.",
        "Jede Kachel ist ein Spieler mit Leistungswert, Hitrate und Einsätzen. Am Handy siehst du das Wichtigste, Antippen öffnet den Rest.",
        "Der Balken unter dem Leistungswert ist ab 80 grün, ab 60 gelb und darunter rot.",
        "„Rein“ und „Raus“ zeigen die Wechsel zum Vortag. „Rotation“ oben nennt, wie oft Spieler ohne festen Platz drankommen, zum Beispiel 2–3×.",
        "Das ⓘ am Tag öffnet [[Auswahl erklärt]]: warum jeder Spieler drin oder draußen ist.",
        "[[Gesamtplan kopieren]] erstellt einen Text für den Clanchat.",
      ] },
      { head: "Welcher Leistungswert?" },
      { terms: [
        ["[[Kombi-Form]], [[CW-Form]], [[CWL-Form]]", "Der Formwert aus den jeweiligen Kriegen. Für die Form zählen nur Angriffe gegen ein gleich hohes Rathaus."],
        ["[[Hitrate]]", "Anteil der 3-Sterne-Angriffe an den letzten bis zu 7 Angriffen aus beendeten Kriegen, gegen alle Rathausstufen."],
        ["[[CWL aktuell]]", "Sterne und Angriffe der laufenden CWL."],
      ] },
      { p: "Du wechselst ihn mit [[Leistungsanzeige]]. Steht „Keine Form“ da, erklärt das kleine i den Grund." },
      { p: "Nach Kriegsende übernimmt die App im verbundenen Clan die tatsächliche Aufstellung. [[Manuell als gespielt bestätigen]] ist nur der Ersatz, falls das nicht klappt. Gespielte Tage bleiben fest, bis du sie entsperrst." },
    ],
    keywords: ["aufstellung", "kriegstag", "warum", "kopieren", "chat", "discord", "rein", "raus", "leistungsanzeige", "kachel", "farbe", "balken"] },
  "smart-planner": {
    blocks: patch => [
      { p: "Du findest ihn im [[Kader]] unter [[Planungsmodus]], vor der CWL mit Kaderempfehlungen, während der Liga mit der Strategie. Der [[Plan]] zeigt, ob der Standardplan oder die intelligente Aufstellung gilt." },
      patch(1), patch(2),
      { more: ["Berechnungsdetails",
        "[[Berechnungsdetails prüfen]] zeigt „Warum diese Aufstellung?“ je Kriegstag, inklusive früherer Veröffentlichung und dem in Clash erfassten Team. Die Angaben gelten für den Zeitpunkt der Berechnung.",
        "Kurz vor Kampfbeginn tauscht der Planer bei einer geänderten Tagesregel möglichst wenige Spieler aus. Neue Angriffe allein lösen keinen Wechsel aus."] },
    ] },
  "war-day": {
    blocks: [
      { list: [
        "Die Knöpfe [[Vorbereitung]] und [[Aktueller Krieg]] springen zum passenden Tag.",
        "Vorbereitung: Die Ansicht „Aufstellung“ vergleicht mit Clash. Ein roter Rahmen heißt: steht in Clash, soll laut Plan aber raus. Antippen zeigt, wer dafür reinkommt. „In Clash“ zeigt die echte Aufstellung, „Gegner“ das gegnerische Team.",
        "Laufender Krieg: offene Angriffe zuerst. Nach Kriegsende die Ergebnisse.",
      ] },
      { note: "Ändern musst du die Aufstellung in Clash selbst. Gespeicherte oder unvollständige Daten sind gekennzeichnet." },
    ],
    keywords: ["wechsel", "rein", "raus", "abgleich", "gegner", "angriffe offen", "rot", "tauschen", "auswechseln"] },
  season: {
    blocks: patch => [{ steps: ["Im [[Plan]] ganz oben [[CWL aktuell · Gruppenstand]] öffnen.", "Zwischen Gruppe, Runden und Clan wechseln."] }, patch(1)] },
  deployments: {
    blocks: patch => [
      { p: "Jeder Spieler hat eine Kachel. „3 von 7 Tagen“ zählt gespielte und geplante Tage zusammen; im Balken ist Grün gespielt, Gold geplant. Darunter stehen Angriffswerte, Einsatzziel und der Weg zu 8 Sternen. Am Handy öffnet Antippen diese Werte und die einzelnen Tage." },
      patch(0), patch(1), patch(2), patch(3), { p: "„6 von 7 Tagen verfügbar“ bedeutet: An sechs Tagen gilt kein RAUS. Das ist kein Einsatzziel." },
    ] },
  filters: {
    blocks: patch => [{ list: patch(0).list.filter(x => !/Chip/.test(x)).concat("[[Zurücksetzen]] entfernt Suche und Filter.") }],
    keywords: ["suche", "sortieren", "hitrate"] },
  "stats-tabs": {
    summary: "Die Statistik hat vier Reiter. Jeder beantwortet eine andere Frage.",
    blocks: patch => {
      const text = name => patch(0).terms.find(([k]) => k === "[[" + name + "]]")[1];
      return [
        { terms: [
          ["[[Überblick]]", text("Überblick")],
          ["[[Spieler]] → [[CW & CWL]]", text("CW & CWL")],
          ["[[Spieler]] → [[Spielerform]]", text("Spielerform")],
          ["[[Vergleich]]", text("Vergleiche")],
          ["[[Verlauf]] → [[Verlauf & Kriegsarchiv]]", text("Verlauf & Kriegsarchiv")],
          ["[[Verlauf]] → [[Ranked]]", text("Ranked")],
        ] },
        { p: "Tippe auf einen Namen, um das Spielerprofil zu öffnen. Die Statistik verändert nie eine Aufstellung." },
      ];
    } },
  compare: { blocks: patch => [{ p: "Unter [[Statistik]] → [[Vergleich]] gibt es vier Arten:" }, patch(1), patch(2)] },
  approval: {
    blocks: patch => [{ list: ["Planfreigabe und Vorschläge verwaltest du ausschließlich im [[Kader]] unter [[Planfreigabe]].", ...patch(0).list.slice(1)] }] },
  notifications: {
    blocks: [{ list: ["[[Handlungsbedarf]] filtert auf offene Freigabeaufgaben.", "„Gelesen“ gilt nur auf diesem Gerät, je Clan und Konto.", "Weitere Aktivitäten stehen unter [[Clan & Konto]] im [[Änderungsverlauf]]."] }] },
  "backup-cloud": {
    blocks: patch => [{ steps: ["[[Clan-Tools]] → [[Backup]] öffnen.", ...patch(0).steps.slice(1)] }, patch(1), patch(2)] },
  "plan-snapshots": {
    blocks: [{ p: "Unter [[Clan-Tools]] → [[Backup]] → [[Erweiterte Wiederherstellung · nur CWL-Plan]] → [[Automatische Plan-Sicherungspunkte]]. Sie enthalten nur den Plan, keine Statistik und keine Konten." }] },
  "backup-local": {
    blocks: patch => [{ p: "Unter [[Einstellungen]] → [[Backup & Import]]:" }, patch(0), patch(1)] },
  archive: {
    blocks: patch => [{ list: ["Du findest es in den [[Einstellungen]], als Beobachter oder Gast unter [[Mehr]].", ...patch(0).list] }, patch(1)] },
  appearance: {
    blocks: [{ p: "Unter [[Darstellung]] wählst du [[Dunkel]], [[Hell]] oder [[System]]. „System“ folgt deinem Gerät. Die Wahl gilt für dieses Gerät." }],
    keywords: ["theme", "farbschema", "dunkel", "hell", "zahnrad"] },
  updates: {
    blocks: [{ p: "[[Einstellungen]] → [[Update-Verlauf]] zeigt alle Änderungen mit Datum. Die App aktualisiert sich automatisch." }] },
  "missing-tab": {
    blocks: patch => [patch(0), patch(1), patch(2), { list: [
      ...patch(3).list.slice(0, 3),
      "[[Clanprofile]] stehen in den [[Einstellungen]] nur ohne Cloud-Clan, [[CWL-Regeln & Grunddaten]] nur ohne Verknüpfung mit Clash.",
    ] }] },
  report: {
    blocks: patch => [{ p: "Der Knopf [[Fehler / Problem melden]] steht oben in der Hilfe. Du brauchst ein GitHub-Konto." }, patch(1), patch(2)] },
};

/** Topics that only make sense here. */
const EXTRA = [
  { id: "data-status", after: "loading", cat: "problems", title: "Wie aktuell sind die Daten?", views: ["plan", "members", "stats"], who: "cloud",
    summary: "Der Punkt in der Kopfzeile zeigt den Datenstand.",
    blocks: [
      { list: [
        "Antippen zeigt je Datenart den letzten erfolgreichen Abruf.",
        "Ein „nächster Abruf“ steht nur da, wenn er wirklich bekannt ist.",
        "[[Aktualisieren]] erscheint nur, wenn es neue Daten bringen kann. Einen Abruf bei Clash starten nur Clanführer und Vize; er ist zeitlich begrenzt.",
      ] },
    ],
    keywords: ["datenstand", "aktualität", "sync", "aktualisieren", "refresh", "grau", "veraltet", "punkt"], related: ["roster-failed"] },
];
/** Topics that need a function the connected source may not offer. */
const NEEDS = { report: "bugReport" };

function here(t) {
  const own = HERE[t.id] || {}, base = rename(t);
  return { ...base, ...own, ...(typeof own.blocks === "function" ? { blocks: own.blocks(i => base.blocks[i]) } : {}) };
}
export const TOPICS = Object.freeze((() => {
  const out = APP_TOPICS.map(here);
  for (const { after, ...t } of EXTRA) out.splice(out.findIndex(x => x.id === after) + 1, 0, t);
  return out;
})());
export const FAQ = Object.freeze(APP_FAQ.map(rename));

export const topicById = (id, topics = TOPICS) => topics.find(t => t.id === id) || null;
/** Topics of functions the connected source does not offer are left out, never described as working. */
export const topicsFor = source => TOPICS.filter(t => !NEEDS[t.id] || Boolean(source?.[NEEDS[t.id]]));
export const searchHelp = (query, topics = TOPICS, faq = FAQ) => searchIn(query, topics, faq);

/** The view names of cloud-help-content.mjs for a place of the new surface. */
const VIEW_OF = { plan: "plan", kader: "members", einsaetze: "summary", "clan-konto": "account", onboarding: "account", archiv: "archive", install: "install", updates: "settings", mehr: "more" };
const SUB_VIEW = {
  plan: { saison: "season" },
  statistik: { spieler: "stats:players", form: "stats:form", vergleich: "stats:compare", verlauf: "stats:history", ranked: "stats:ranked" },
  "clan-tools": { verwaltung: "management", goldpass: "goldpass", backup: "backup" },
  einstellungen: { regeln: "rules", profile: "profiles", backup: "backup" },
};
const ROUTE_DEFAULT = { statistik: "stats:overview", "clan-tools": "management", einstellungen: "settings" };
export const viewFor = (route, sub = null) => SUB_VIEW[route]?.[sub] || VIEW_OF[route] || ROUTE_DEFAULT[route] || null;
export function topicsForContext(route, sub = null, topics = TOPICS, limit = 4) {
  const view = viewFor(route, sub);
  return view ? topicsForView(view, limit, topics) : [];
}

/** "Direkt dorthin": the place in the new surface, or null when this person cannot use it. `state` is the shell state. */
export function targetOf(topic, state) {
  const cloud = state.role !== "guest" && !state.localProfile, who = topic.who;
  if (who === "guest" && cloud) return null;
  if (["cloud", "lead", "owner"].includes(who) && !cloud && topic.go !== "account") return null;
  if (who === "owner" && state.role !== "owner") return null;
  if (who === "lead" && !["owner", "editor"].includes(state.role)) return null;
  const places = {
    account: ["clan-konto"], profiles: ["einstellungen", "profile"], members: ["kader"], plan: ["plan"], summary: ["einsaetze"], stats: ["statistik"],
    rules: ["einstellungen", "regeln"], backup: cloud && state.role === "owner" ? ["clan-tools", "backup"] : ["einstellungen", "backup"],
    management: ["clan-tools", "verwaltung"], goldpass: ["clan-tools", "goldpass"], grind: ["clan-tools", "goldpass"], archive: ["archiv"], install: ["install"], settings: ["einstellungen"],
  };
  if (topic.go === "stats" && !cloud) return null;
  if (topic.go === "rules" && cloud && state.cwl?.sizeConfirmed) return null; // Clash provides both values, the page is hidden then
  const to = places[topic.go];
  return to ? { route: to[0], sub: to[1] || null, goldpassTab: topic.go === "grind" ? "grind" : topic.go === "goldpass" ? "cwl" : null } : null;
}

const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
/** Short text passage around the first search word, so a result shows why it matched. Empty if only the title or a keyword matched. */
export function matchSnippet(t, query, size = 90) {
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  for (const text of [t.summary, ...t.blocks.flatMap(blockTexts)].filter(Boolean).map(plain)) {
    let hay = ""; const at = [];
    for (let i = 0; i < text.length; i++) { const n = fold(text[i]); hay += n; for (let k = 0; k < n.length; k++) at.push(i); }
    const hit = words.map(w => hay.indexOf(w)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    if (hit === undefined) continue;
    let from = Math.max(0, at[hit] - Math.floor(size / 3));
    if (from) from = text.indexOf(" ", from) + 1 || from;
    const to = Math.min(text.length, from + size);
    return (from ? "… " : "") + text.slice(from, to).trim() + (to < text.length ? " …" : "");
  }
  return "";
}
