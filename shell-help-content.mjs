// GENERIERT aus planner-ui/help-content.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Modular help. One topic = one task or question. Topics are plain data so they can be searched,
// shown in context (?-button per view) and verified against the real app.
//  status "existing": describes a function that exists today; `requires` lists markers that MUST be found in
//                     cloud-app.html (checked by tests/planner-ui-help.test.cjs).
//  status "new-shell": describes behaviour of the new shell; must be re-verified when it is integrated.
export const SECTIONS = Object.freeze(["Erste Schritte", "Anleitungen", "Fragen & Antworten", "Installation"]);

export const TOPICS = Object.freeze([
  { id: "start-guest", section: "Erste Schritte", status: "new-shell", title: "Ohne Konto ausprobieren", context: ["plan", "onboarding"],
    summary: "Gib deinen Clan-Tag ein und plane sofort eine Aufstellung, ohne Anmeldung.",
    steps: ["Clan-Tag eingeben (mit oder ohne #).", "Teilnehmer auswählen. Der Plan wird sofort berechnet.", "Zum Teilen oder gemeinsamen Planen anmelden."],
    note: "Dein Gast-Entwurf bleibt in diesem Browser gespeichert (keine Cloud, kein Backup, keine automatische Übernahme in ein Konto). Du kannst ihn jederzeit bewusst zurücksetzen.", keywords: ["gast", "tag", "ohne konto", "temporär"], requires: [] },
  { id: "start-account", section: "Erste Schritte", status: "existing", title: "Mit Konto anmelden und Clan verbinden", context: ["clan-konto"],
    summary: "Mit einem Konto wird der Plan gespeichert und mit Vize und Beobachtern geteilt.",
    steps: ["Clan & Konto öffnen.", "Anmelden oder registrieren.", "Clan mit seinem Tag verbinden. Größe und Saisondaten kommen aus Clash."],
    keywords: ["anmelden", "registrieren", "konto", "clan verbinden"], requires: ['id="view-account"', 'id="cloudOpen"'] },
  { id: "plan-read", section: "Anleitungen", status: "existing", title: "Den CWL-Plan lesen", context: ["plan"],
    summary: "Jeder Kriegstag zeigt, wer startet, wer neu dazukommt und wer pausiert.",
    steps: ["Läuft eine CWL, öffnet „CWL aktuell“ ganz oben den Gruppenstand und die Runden.", "Kriegstag über die Tag-Auswahl wählen. „Vorbereitung“ springt direkt zum nächsten Krieg.", "Am Vorbereitungstag sind Spieler rot, die in Clash stehen, aber laut Plan raus sollen. Antippen zeigt, wer dafür reinkommt.", "Jede Kachel zeigt einen Spieler mit Leistungswert, aktueller Hitrate und ausgeführten oder offenen Einsätzen. Am Handy siehst du das Wichtigste, Antippen öffnet den Rest.", "Der Balken unter dem Leistungswert ist ab 80 grün, ab 60 gelb und darunter rot.", "„Leistungsanzeige“ wechselt zwischen Kombi-, CW- und CWL-Form, Hitrate und CWL aktuell. Die Hitrate ist der Anteil der 3-Sterne-Angriffe an den letzten bis zu 7 Angriffen aus beendeten Kriegen, gegen alle Rathausstufen. Die Form ist genauer: Sie berücksichtigt auch, wie viele Angriffe vorliegen und ob jemand Angriffe ausgelassen hat.", "Steht „Keine Form“ da, erklärt das kleine i den Grund. Für die Form zählen nur Angriffe gegen ein gleich hohes Rathaus.", "„Rein“ und „Raus“ zeigen die Wechsel zum Vortag.", "„Rotation“ oben nennt, wie oft Spieler ohne festen Platz drankommen, zum Beispiel 2–3×.", "Gespielte Tage bleiben fest, bis du sie entsperrst.", "Darunter steht, ob der Standardplan oder die intelligente Aufstellung gilt. Einstellen kannst du das im Kader unter „Planungsmodus“.", "Der Clankrieg darüber kommt direkt von Clash. „Von Clash abgerufen“ nennt die Uhrzeit, „Aktualisieren“ holt den neuesten Stand."],
    keywords: ["plan", "kriegstag", "rein", "raus", "aufstellung", "vorbereitung", "gruppenstand"], requires: ['id="view-plan"', 'data-view="plan"'] },
  { id: "kader", section: "Anleitungen", status: "existing", title: "Kader pflegen", context: ["kader"],
    summary: "Lege fest, wer an der CWL teilnimmt und wer fest gesetzt ist.",
    steps: ["„Dabei“ schaltet die Teilnahme.", "„Fix“ setzt Spieler für jeden Tag.", "„Details“ öffnet Tagesregeln, Einsatzziel und Notiz. Abweichungen vom Normalfall stehen direkt in der Zeile.", "„Neu“ und „Ausgetreten“ zeigen Änderungen im Clash-Clan. Ausgetretene lassen sich nicht mehr einplanen.", "Der Plan rechnet sich danach neu.", "„Planfreigabe“ oben rechts öffnet Freigabe und Vorschläge der Vize.", "„Planungsmodus“ neben der Mitgliederliste enthält Automatik, Leistungsmodus und Empfehlungen, sobald er für deinen Clan verfügbar ist."],
    keywords: ["mitglieder", "kader", "dabei", "fix", "teilnahme", "planfreigabe", "vorschlag", "planungsmodus", "automatik"], requires: ['id="view-members"', 'data-view="members"'] },
  { id: "einsaetze", section: "Anleitungen", status: "existing", title: "Einsatzverteilung verstehen", context: ["einsaetze"],
    summary: "Zeigt pro Spieler, wie oft er gespielt hat und wie oft er noch eingeplant ist.",
    steps: ["Spieler suchen oder filtern. Am Handy öffnet „Filter“ die Auswahl.", "„3 von 7 Tagen“ zählt gespielte und geplante Tage zusammen. Im Balken ist Grün bereits gespielt, Gold noch geplant.", "Jeder Spieler hat eine Kachel. Unter dem Balken stehen seine Angriffswerte, das Einsatzziel und der Weg zu 8 Sternen. Am Handy öffnet Antippen diese Werte und die Einsatztage.", "Unterschiede von einem Einsatz gelten als fair. „Hinweise des Planers“ erklärt Besonderheiten."],
    keywords: ["einsätze", "fairness", "verteilung"], requires: ['id="view-summary"', 'data-view="summary"'] },
  { id: "statistik", section: "Anleitungen", status: "existing", title: "Statistik lesen", context: ["statistik"],
    summary: "Kriegsstatistiken, Spielerform, Vergleiche und Ranked für deinen Clan.",
    steps: ["Reiter wählen.", "Zeitraum und Kriegsart einschränken.", "„Unbekannt“ bleibt unbekannt und wird nie als 0 gezählt."],
    keywords: ["statistik", "form", "ranked", "vergleich", "dreierquote"], requires: ['id="view-stats"', 'data-stats-section="overview"'] },
  { id: "datenstand", section: "Anleitungen", status: "new-shell", title: "Was bedeutet der Datenstand?", context: ["statistik", "plan", "kader"],
    summary: "Der Punkt in der Kopfzeile zeigt, wie aktuell die Daten sind.",
    steps: ["Antippen zeigt je Datenart den letzten erfolgreichen Abruf.", "Einen Rhythmus oder „nächster Abruf“ gibt es nur, wenn er wirklich bekannt ist.", "Aktualisieren erscheint nur, wenn es neue Daten bringen kann."],
    keywords: ["datenstand", "aktualität", "sync", "aktualisieren"], requires: [] },
  { id: "clan-tools", section: "Anleitungen", status: "existing", title: "Clan-Tools für Vize und Eigentümer", context: ["clan-tools"],
    summary: "Handlungsbedarf, Rangprüfung, Goldpass, Archiv und Backup an einem Ort.",
    steps: ["Clanverwaltung zeigt belegte Vorschläge. Es wird nichts automatisch geändert.", "Goldpass und CWL-Archiv öffnen die jeweiligen Bereiche."],
    keywords: ["clanverwaltung", "goldpass", "archiv", "rang"], requires: ['id="view-clan-management"', 'id="view-archive"'] },
  { id: "backup", section: "Anleitungen", status: "existing", title: "Backup und Wiederherstellung", context: ["clan-tools", "einstellungen"],
    summary: "Sichere alle deine Clans als Datei. Wiederherstellen prüft die Datei vorher.",
    steps: ["Backup herunterladen.", "Zum Wiederherstellen die Datei wählen und die Prüfung abwarten.", "Erst dann bestätigen."],
    note: "Backups enthalten keine Passwörter und keine Zugriffsrechte.", keywords: ["backup", "sichern", "wiederherstellen", "datei"], requires: ['id="cloudPortableDownload"', 'id="cloudPortableRestore"'] },
  { id: "faq-stats-empty", section: "Fragen & Antworten", status: "new-shell", title: "Warum sehe ich keine Statistik?", context: ["statistik"],
    summary: "Private Clanstatistiken brauchen ein Konto und einen verbundenen Clan.", steps: ["Anmelden.", "Clan verbinden.", "Nach dem ersten Abruf erscheinen die Daten."], keywords: ["statistik leer", "gast", "gesperrt"], requires: [] },
  { id: "faq-refresh", section: "Fragen & Antworten", status: "new-shell", title: "Warum kann ich nicht aktualisieren?", context: ["statistik", "plan"],
    summary: "Aktualisieren ist nur möglich, wenn es schneller neue Daten bringt und deine Rolle es erlaubt.", steps: ["Beobachter lesen nur aus der Datenbank.", "Ein Abruf bei Clash ist für Vize und Eigentümer und zeitlich begrenzt."], keywords: ["aktualisieren", "refresh", "grau"], requires: [] },
  { id: "faq-zero", section: "Fragen & Antworten", status: "existing", title: "Warum steht dort „–“ statt 0?", context: ["statistik", "einsaetze"],
    summary: "Fehlen Nachweise, zeigt der Planer „–“. Eine 0 heißt wirklich: belegt keine.", steps: ["Lücken in den Kriegsdaten zählen nicht als 0.", "Die Datenabdeckung steht im Statistik-Überblick."], keywords: ["null", "unbekannt", "lücke"], requires: ['data-stats-section="overview"'] },
  { id: "faq-offline", section: "Fragen & Antworten", status: "new-shell", title: "Was passiert mit meinen alten Offline-Daten?", context: ["clan-konto", "onboarding"],
    summary: "Du kannst dein altes Backup einmalig als Gast-Entwurf öffnen. Nichts wird gelöscht oder hochgeladen.", steps: ["Alte Backup-Datei auswählen.", "Profil prüfen und als Entwurf öffnen.", "Der Entwurf bleibt in diesem Browser. In ein Konto wird nichts automatisch übernommen."], keywords: ["offline", "altdaten", "backup", "übernehmen"], requires: [] },
  { id: "install", section: "Installation", status: "existing", title: "Als App installieren", context: ["einstellungen"],
    summary: "Der Planer lässt sich ohne App Store auf iPhone, Android und PC installieren.", steps: ["iPhone: Safari, Teilen, „Zum Home-Bildschirm“.", "Android: Browsermenü, „App installieren“.", "PC: Installationssymbol in der Adresszeile."], keywords: ["installieren", "pwa", "home-bildschirm"], requires: ['id="view-install"'] },
  { id: "report", feature: "report", section: "Fragen & Antworten", status: "new-shell", title: "Problem privat melden", context: ["hilfe", "einstellungen"],
    summary: "Meldungen gehen privat an die Entwicklung. Du siehst vorher genau, was mitgesendet wird.", steps: ["Beschreibe das Problem.", "Wähle freiwillig Ansicht und Gerätetyp.", "Prüfe die Vorschau und sende."], keywords: ["problem", "fehler", "melden", "bug"], requires: [] },
]);

const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");

export function searchHelp(query, topics = TOPICS) {
  const q = norm(query).trim();
  if (!q) return [...topics];
  const words = q.split(/\s+/);
  return topics.map(t => {
    const hay = norm([t.title, t.summary, ...(t.steps || []), t.note, ...(t.keywords || [])].join(" "));
    const score = words.reduce((s, w) => s + (norm(t.title).includes(w) ? 3 : 0) + (hay.includes(w) ? 1 : 0), 0);
    return { t, score, all: words.every(w => hay.includes(w)) };
  }).filter(x => x.all).sort((a, b) => b.score - a.score).map(x => x.t);
}

/** Short text passage around the first search word, so a result shows why it matched. Empty if only the title or a keyword matched. */
export function matchSnippet(t, query, size = 90) {
  const words = norm(query).trim().split(/\s+/).filter(Boolean);
  for (const text of [t.summary, ...(t.steps || []), t.note].filter(Boolean)) {
    let hay = ""; const at = [];
    for (let i = 0; i < text.length; i++) { const n = norm(text[i]); hay += n; for (let k = 0; k < n.length; k++) at.push(i); }
    const hit = words.map(w => hay.indexOf(w)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    if (hit === undefined) continue;
    let from = Math.max(0, at[hit] - Math.floor(size / 3));
    if (from) from = text.indexOf(" ", from) + 1 || from;
    const to = Math.min(text.length, from + size);
    return (from ? "… " : "") + text.slice(from, to).trim() + (to < text.length ? " …" : "");
  }
  return "";
}
/** "Try it without an account" is the first step for guests only; signed-in people get the topics about their current work first. */
export const forRole = (topics, role) => role === "guest" ? topics : [...topics.filter(t => t.id !== "start-guest"), ...topics.filter(t => t.id === "start-guest")];

/** Text of one inline run list (plain text and bold runs). */
export const segmentsText = segs => (segs || []).map(x => (typeof x === "string" ? x : x.b)).join("");
/**
 * Help texts of the existing app (planner-ui/help-legacy.mjs, word for word) in the topic shape of the shell, so they are searched and listed the same way.
 * `legacy` keeps the blocks for display; `cloud` topics only apply with a connected cloud clan (like the old page).
 */
export function legacyTopics(items, { cloud = false } = {}) {
  return (Array.isArray(items) ? items : []).filter(t => cloud || !t.cloud).map(t => ({
    id: "alt:" + t.id, section: t.section, status: "existing", title: t.title, context: [], legacy: t,
    summary: t.blocks.map(b => segmentsText(b.p ?? b.li)).join(" "), steps: [], keywords: [], requires: [] }));
}
/** Sections in display order: the shell's own first, then those of the existing help. */
export const sectionsOf = topics => [...new Set([...SECTIONS, ...topics.map(t => t.section)])].filter(sec => topics.some(t => t.section === sec));

export const topicsForContext = (route, topics = TOPICS) => topics.filter(t => t.context.includes(route));
/** Topics of functions the connected source does not offer yet (`source.unwired`) are left out, never described as working. */
export const topicsFor = source => TOPICS.filter(t => !(t.feature && Array.isArray(source?.unwired) && source.unwired.includes(t.feature)));
export const topicById = id => TOPICS.find(t => t.id === id) || null;
