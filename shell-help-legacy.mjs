// GENERIERT aus planner-ui/help-legacy.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// GENERIERT aus #view-help in cloud-app.html durch scripts/shell/extract-help.cjs. Nicht von Hand ändern.
// Hilfetexte der bestehenden App, wortgleich (nur Orte, die in der Shell anders heißen, sind angepasst: „Mitglieder“ = „Kader“, Planungsmodus, Gruppenstand). Block: { p: Segmente } Absatz, { li: Segmente, n } Schritt; Segment: Text oder { b: Text } (fett).
export const LEGACY_HELP = Object.freeze([
 {
  "id": "h01",
  "section": "Überblick",
  "title": "Überblick",
  "titleSynthetic": true,
  "blocks": [
   {
    "p": [
     "Der Planer verteilt eure Clanmitglieder auf bis zu sieben CWL-Kriegstage. Du legst fest, wer dabei ist, wer gesetzt wird und welche Regeln gelten. Im gemeinsamen Cloud-Clan können nach Kriegsende die tatsächlichen Einsätze und Ergebnisse ergänzt werden."
    ]
   },
   {
    "p": [
     "Alle veröffentlichten Änderungen findest du im Zahnrad unter „Alle Updates ansehen“. Ohne verbundenen Cloud-Clan bleibt auch Mehr → Update-Verlauf verfügbar."
    ]
   },
   {
    "p": [
     "Das Zahnrad enthält Darstellung, App-Version und Clan & Konto. Unter Mehr findest du Verwaltung, Verlosungen, Archiv und Sicherungen. Im verbundenen Clan steht der Status des automatischen Mitgliederabgleichs direkt unter Mitglieder; er läuft bei geöffneter App."
    ]
   }
  ]
 },
 {
  "id": "h02",
  "section": "Gemeinsam planen",
  "title": "Gemeinsam planen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Nach der Anmeldung arbeitest du ausschließlich im ausgewählten Cloud-Clan. Änderungen werden gemeinsam gespeichert und nach Möglichkeit automatisch auf anderen Geräten übernommen. Der lokale Gastmodus bleibt getrennt."
    ]
   }
  ]
 },
 {
  "id": "h03",
  "section": "Gemeinsam planen",
  "title": "Benachrichtigungen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Die Glocke in der Kopfzeile zeigt relevante Änderungen anderer Clanmitglieder und bestätigte Freigabeereignisse. Unter „Handlungsbedarf“ findest du offene Freigabeaufgaben. Gelesen-Markierungen gelten nur auf diesem Gerät und für den jeweiligen Clan und Account. Der Änderungslog enthält weitere Aktivitäten; echte Speicherkonflikte werden weiterhin direkt angezeigt."
    ]
   }
  ]
 },
 {
  "id": "h04",
  "section": "Gemeinsam planen",
  "title": "CWL auf breiten Bildschirmen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Die Kriegstagsansicht nutzt bei genügend Platz drei Bereiche für Übersicht, Aufstellung und Gruppenkontext. Auf normalen Bildschirmen und Mobilgeräten passt sich die Anordnung automatisch an. Der Planungsmodus bleibt separat erreichbar."
    ]
   }
  ]
 },
 {
  "id": "h05",
  "section": "Gemeinsam planen",
  "title": "Berechnungsdetails",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Unter Kader → Planungsmodus → Berechnungsdetails prüfen findest du „Warum diese Aufstellung?“. Wähle einen Kriegstag; die vorherige Veröffentlichung und das in Clash erfasste Team werden getrennt verglichen. Form, Einsatzzahlen, Vorgaben und Gegnerstichprobe beziehen sich auf den jeweiligen Berechnungszeitpunkt. Fehlende alte Begründungen werden nicht durch heutige Daten ersetzt. Ein niedrigerer Tageskostenwert ist nur ein Teil der gemeinsamen Mehrtagesoptimierung."
    ]
   }
  ]
 },
 {
  "id": "h06",
  "section": "Gemeinsam planen",
  "title": "Kurzfristige Wechsel",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Wenn der serverseitige Aufstellungsschutz aktiv ist und du kurz vor dem bestätigten Kampfbeginn eine Tagesregel änderst, werden möglichst wenige Spieler des nächsten Teams ausgetauscht. FIX, MUSS, RAUS, feste Einsatzziele und Mindestteilnahme bleiben gültig. Neue Angriffe allein lösen keinen Notfallwechsel aus. Der zuletzt reparierte Kader bleibt bis zum Kampfbeginn geschützt; bei einem ausdrücklichen Moduswechsel endet der Schutz. Die Änderung in Clash erfolgt weiterhin manuell."
    ]
   }
  ]
 },
 {
  "id": "h07",
  "section": "Gemeinsam planen",
  "title": "Intelligenter CWL-Planer (Beta)",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "In allen mit Clash verbundenen Cloud-Clans findest du vor der CWL die Kaderempfehlungen unter Kader, während der Liga die Strategie unter Plan. Wähle Leistung, Ausgewogen oder Förderung. Deine Mitgliedervorgaben (Dabei, Fix, Ausfälle und Einsatzziele) gelten weiterhin. Bei gesperrten Vorgaben kann der Vize Änderungen vorschlagen; erst der Clanführer gibt sie frei. Die aktivierte automatische Planung berechnet die gemeinsame Aufstellung serverseitig auch ohne geöffneten Browser. Neue gespeicherte Vorgaben können zeitnah, Kriegsdaten regelmäßig neu einfließen. Gestartete Kriege verwenden die bestätigte tatsächliche Aufstellung. Bei fehlenden oder widersprüchlichen Daten kann die strategische Berechnung ausstehen; der normale Plan bleibt verfügbar. Angriffsziele und Kaderempfehlungen sind unverbindliche Hinweise, keine automatischen Änderungen in Clash. Basislayout, Armeestrategie und individuelle Matchups bleiben eure Entscheidung. Die Bewertung ist noch nicht in einer echten Liga erprobt."
    ]
   }
  ]
 },
 {
  "id": "h08",
  "section": "Gemeinsam planen",
  "title": "Planer-Zugänge",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Über das Wolkensymbol öffnest du „Clan & Konto“. Der Besitzer verwaltet alle Zugänge und Einladungen. Vizes dürfen eigene Links bearbeiten sowie Beobachter entfernen oder sperren. Die Rollen betreffen nur den Planer, nicht den Clash-Clan. Ohne verbundenen Clan gibt es noch keine Planer-Zugänge; der Clanname und Clan-Tag beim Hinzufügen sind nur Eingabebeispiele und keine Kontoempfehlungen."
    ]
   }
  ]
 },
 {
  "id": "h09",
  "section": "Gemeinsam planen",
  "title": "Clanverwaltung – Handlungsbedarf",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Nur der Besitzer des verknüpften Cloud-Clans öffnet unter Mehr → Clanverwaltung einen aktuellen, nur lesenden Clash-Rangabgleich. Unter „Handlungsbedarf → Übersicht“ stehen bestehende Beförderungs-, Rückkehr-, CW- und CWL-Hinweise je Spieler. Die Personenzahl zählt jeden Spieler einmal; offene Fälle zählen jede offene Rangprüfung und jeden Krieg mit offenem Fehlangriff einzeln. Bei fehlenden Quellen gelten die Zahlen nur für die verfügbaren Daten. „Ränge“, „Clankriege“ und „CWL“ öffnen die vorhandenen Nachweise und Entscheidungen. „Mitgliedsmerkmale“ enthält Discord und Mehrfachaccounts; „Regeln“ enthält die Kriterien für diesen Clan. Die Zahl offener belegter Fehlangriffe zählt bei normalen CWs bis zu zwei Angriffe pro Krieg und in der CWL einen pro Krieg. Bei fehlenden Quellen ist sie nur eine Untergrenze; eine kriegsübergreifende Serie wird daraus nicht abgeleitet. Fehlende Quellen werden ausdrücklich genannt; die Schaltflächen führen zu den jeweiligen Nachweisen. Unter „Ränge“ zeigt „Offene Vorschläge“ die noch zu prüfenden Beförderungs- und Rückkehrhinweise. Sind frühere Prüfentscheidungen nicht abrufbar, sind Ranghinweise vorläufig und können nicht gespeichert werden. Unter „Gesamte Liste“ sind auch Mitglieder ohne Empfehlung und mit fehlenden Nachweisen sichtbar. „Details anzeigen“ öffnet die Clanzeit, die Angriffs- und Spendenbelege sowie die vorhandenen Prüfentscheidungen; beim Aktualisieren bleiben geöffnete Details erhalten, beim Clanwechsel werden sie zurückgesetzt. Eine Beförderung, Degradierung oder ein Kick wird niemals durch diese Seite automatisch durchgeführt. Mitglied und Ältester sind mögliche Prüffälle. Vizes und Clanführer werden von Beförderungs-, Degradierungs- und Kick-Prüfungen ausgenommen. Die Clash-API liefert weder ein historisches Eintrittsdatum noch den letzten Login. Seit Aktivierung werden regelmäßige vollständige Clanlisten automatisch ausgewertet. Zeit wird nur zwischen zwei bestätigten Listen mit höchstens drei Stunden Abstand gutgeschrieben. Austritte pausieren den Zähler, Rückkehr setzt ihn nicht zurück; ältere und nicht beobachtete Zeit bleibt unbekannt. Der Owner sieht belegte Zeit, aktuelle API-Spenden und bestätigte Spendenzuwächse. Frühere Ingame-Ränge werden nur nach tatsächlich beobachtetem Austritt gespeichert und bei Rückkehr gegebenenfalls als manuelle Prüferinnerung angezeigt. Positive Spendenveränderungen sind ein Aktivitätssignal, aber weder letzter Login noch Beweis für Offline-Zeit. Vor dem ersten Snapshot und bei unbemerkten Kurzwechseln bleibt die Historie unbekannt. Unter „Kriterien für Beförderungen“ kannst du je Clan die Mindest-Clanzeit (Standard 14 Tage), Mindestangriffe (10), Hitrate (80 %) und den Zeitraum (14 Tage) ändern. Der Leistungspfad zeigt eine manuelle Beförderungsprüfung ausschließlich bei genügend belegter Clanzeit und dokumentierten Angriffen aus abgeschlossenen API-Kriegen dieses Clans. Fehlende Daten zählen nicht als 0★; 1/1 ist keine belastbare Quote. Der Treuepfad ist optional und standardmäßig aus: Nach Aktivierung können bestätigte Clanzeit, positive beobachtete Spendenzuwächse an mehreren Tagen sowie ein frisches Spendenereignis eine ",
     {
      "b": "manuelle Beförderungsprüfung"
     },
     " auslösen – auch ohne CW-Teilnahme. Die voreingestellten Werte sind 60 Clantage, 50 nachweislich hinzugekommene Spenden und 3 Spendentage in 30 Tagen. Bei einer beobachteten längeren Abwesenheitsserie (Standard 10 Tage) wird die Qualifikation nur zur Überprüfung markiert, niemals stillschweigend zurückgesetzt. Nicht beobachtete Spenden, lückenhafte API-Zeiten und tatsächliche Offline-Zeit bleiben unbekannt. Ob Pflichtangriffe versäumt wurden, kann der Treuepfad nicht beweisen. Einen belegten Vorschlag kann der Besitzer im Planer mit ",
     {
      "b": "„Als geprüft markieren“"
     },
     " abhaken: Er bleibt bei unveränderten relevanten Nachweisen abgehakt und wird bei neuen entscheidenden Belegen wieder offen. Mit ",
     {
      "b": "„Vorschlag ausblenden“"
     },
     " wird nur dieser Hinweis für diesen Clan und Spieler unterdrückt, bis er mit „Wieder anzeigen“ zurückgeholt wird. Diese Entscheidungen bleiben innerhalb des verknüpften Cloud-Clans und ändern nichts in Clash. „Prüfung wieder öffnen“ macht einen abgehakten Hinweis erneut sichtbar. Für künftig vollständig belegte normale CW-Fehlangriffe gibt es im getrennten CW-Prüfbereich jetzt eine eigene, nachvollziehbare Entschuldigung; alte unbekannte Kriege werden nicht nachträglich bewertet. Auswärtige Clanangriffe werden erst nach datenschutzsicherer Freigabe einbezogen. Es gibt keine automatische Degradierung, Kick- oder Ingame-Rangänderung; der Abruf ändert keine CWL-Pläne."
    ]
   }
  ]
 },
 {
  "id": "h10",
  "section": "Gemeinsam planen",
  "title": "Normale CWs prüfen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Für vollständig belegte normale CWs werden zwei Angriffe pro Spieler gewertet. 0/2 oder zwei aufeinanderfolgende dokumentierte Kriege mit Fehlangriffen können beim Ältesten einen manuellen Ranghinweis auslösen. Einzelne Ereignisse lassen sich quittieren, entschuldigen, wieder öffnen und anhand der chronologischen Entscheidungen nachprüfen. Unvollständige Kriege und der letzte Login bleiben unbekannt; im Spiel ändert sich nichts automatisch."
    ]
   }
  ]
 },
 {
  "id": "h11",
  "section": "Gemeinsam planen",
  "title": "Verpasste CWL-Angriffe",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Unter „Handlungsbedarf → CWL“ gibt es eine eigene Auswertung für bestätigte CWL-Fehlangriffe der letzten 90 Tage. Ein aktueller Ältester mit zwei aufeinanderfolgenden, vollständig belegten Fehlangriffen erhält den Hinweis „Degradierung prüfen“; eine in der App dokumentierte Entschuldigung wird berücksichtigt. Nicht bestätigte und importierte Kriege zählen ausdrücklich nicht. Normale Clankriege mit vollständig belegten Angriffen werden getrennt ausgewertet. Ohne letzten Login gibt es keine Offline-Kick-Regel. Hier kannst du nichts automatisch degradieren oder als schuldhaft markieren."
    ]
   }
  ]
 },
 {
  "id": "h12",
  "section": "Gemeinsam planen",
  "title": "Clash-Mitglieder abgleichen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Der gemeinsame Planer kann die Mitglieder automatisch abgleichen. Unter „Mehr → CWL-Regeln & Grunddaten“ lässt sich das ausschalten. Bei ausgetretenen Spielern, die noch eingeplant sind, prüfst du die Änderung vor dem Übernehmen. Bei einem Clash-Ausfall ist die manuelle Notfallbearbeitung nur nach ausdrücklicher Aktivierung möglich."
    ]
   }
  ]
 },
 {
  "id": "h13",
  "section": "Gemeinsam planen",
  "title": "Mitglieder bearbeiten",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "„Dabei“, „Fix“, Rotation, Einsatzziel und Notizen verwaltest du in der Mitgliederliste. Name und Rathaus kommen bei API-verknüpften Spielern aus Clash und sind normalerweise schreibgeschützt. Die Statistik berechnet Angriffskennzahlen aus vorhandenen Kriegsdaten."
    ]
   }
  ]
 },
 {
  "id": "h14",
  "section": "Gemeinsam planen",
  "title": "Was-wäre-wenn für CWL-Tage",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Im Tab „Plan“ öffnest du über das Info-Symbol (ⓘ) eines noch nicht fixierten Kriegstags „Auswahl erklärt“. Unter „Was wäre, wenn …?“ kannst du für einen Teilnehmer testweise AUTO, MUSS oder RAUS setzen. Die Vorschau berechnet mit demselben fairen Planer alle Tage erneut und zeigt Wechsel, Gesamteinsätze und Regelkonflikte. Sie verändert ",
     {
      "b": "weder deine Tagesregeln noch den Cloud-Plan oder die Aufstellung in Clash"
     },
     ". Tatsächlich ändern kannst du die Regel nur unter „Kader → Tagesregeln“. Es ist keine gegner- oder statistikorientierte Leistungsprognose."
    ]
   }
  ]
 },
 {
  "id": "h15",
  "section": "Gemeinsam planen",
  "title": "Änderungen und Konflikte",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Bei Änderungen anderer Clanführer erscheint ein Hinweis. Ist deine eigene Bearbeitung noch offen, wird nicht unbemerkt überschrieben. Unter „Clan & Konto“ kannst du den aktuellen Stand prüfen und den Änderungsverlauf ansehen. Belegte Planänderungen, die letzte gespeicherte Freigabe und Vorschlagsentscheidungen der Clanführung stehen zuerst. Ältere Freigabewechsel wurden nicht vollständig protokolliert."
    ]
   }
  ]
 },
 {
  "id": "h16",
  "section": "Gemeinsam planen",
  "title": "Vollständiges Cloud-Backup / Full Cloud backup",
  "cloud": true,
  "blocks": [
   {
    "p": [
     {
      "b": "Mehr → Backup & Import:"
     },
     " Nur der Clanbesitzer kann mit „Backup herunterladen“ alle 17 Datenbereiche je ausgewähltem Clan als JSON mit serverseitigem Herkunftsbeleg sichern: Plan, gespielte und gesperrte CWL-Tage, Angriffshistorie, Archive und Entscheidungen. Das Backup enthält weder Passwörter noch Zugangsrechte. „Backup wiederherstellen“ prüft die Datei zuerst. Wähle für jeden Quellclan einen zuvor unter „Clan & Konto“ neu angelegten, noch unbenutzten eigenen Clan mit identischem Clash-Tag. Aktive Clans und alte Clan-UUIDs können nicht überschrieben werden. Prüfe die Vorschau, bestätige die Zuordnung und gib das Bestätigungswort ein. Bei mehreren Clans wird alles zusammen oder gar nichts wiederhergestellt. Die letzten fünf automatischen Sicherungen unter „Mehr → Backup & Import → Erweiterte Wiederherstellung“ betreffen weiterhin nur den gemeinsamen CWL-Plan, nicht die komplette Angriffshistorie."
    ],
    "lang": "de"
   },
   {
    "p": [
     {
      "b": "Bei Datenbank-Totalverlust:"
     },
     " Die JSON-Datei allein ist kein fälschungssicherer Beleg für alte API-Angriffe. Der ursprüngliche Serverbeleg muss zusammen mit alten Auth-Konten aus einem nach Ausstellung erstellten, verschlüsselten Betreiber-Backup erhalten sein. Die App erfindet keine Konten, historischen Angriffe oder Herkunftsnachweise."
    ],
    "lang": "de"
   },
   {
    "p": [
     {
      "b": "More → Backup & Import:"
     },
     " Only a clan owner can download all 17 portable data areas per selected clan, including the plan, locked/played CWL days, verified attacks, archives and decisions, with an original server receipt. Passwords and access roles are excluded. Restore backup first checks the file, then requires a newly created, unused owner-controlled replacement clan with the same Clash tag for every source. It never overwrites an active clan or restores into the old clan UUID. Review the preview, confirm the mapping and type the confirmation word. Multiple clans restore together or not at all. Existing automatic snapshots under More → Backup & Import → Advanced recovery still protect only the plan."
    ],
    "lang": "en"
   },
   {
    "p": [
     {
      "b": "Total database loss:"
     },
     " A JSON file alone cannot establish historic API-attack provenance. An independently retained encrypted operator database backup created after the original receipt must preserve that receipt and the original Auth identities. Lost accounts, collector evidence and attack authors are never fabricated."
    ],
    "lang": "en"
   }
  ]
 },
 {
  "id": "h17",
  "section": "Gemeinsam planen",
  "title": "Einladungen annehmen",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Ein Link öffnet direkt ein kleines Beitrittsfenster mit Planername und Zugriffsrolle. Bereits angemeldete Personen müssen nur ihren angezeigten Namen prüfen und „Beitreten“ wählen. Ohne Konto erfolgt zunächst die Anmeldung oder Registrierung. Nach der E-Mail-Bestätigung bleibt die Einladung erhalten. Gruppenlinks gelten 24 Stunden, sieben Tage oder bis zum Widerruf."
    ]
   }
  ]
 },
 {
  "id": "h18",
  "section": "Gemeinsam planen",
  "title": "Passwort vergessen?",
  "cloud": true,
  "blocks": [
   {
    "p": [
     "Bei der Anmeldung kannst du einen Wiederherstellungslink per E-Mail anfordern und ein neues Passwort vergeben. Deine Clanrechte und CWL-Daten bleiben dabei erhalten."
    ]
   }
  ]
 },
 {
  "id": "h19",
  "section": "Gemeinsam planen",
  "title": "Hinweise zur Planung",
  "cloud": true,
  "titleSynthetic": true,
  "blocks": [
   {
    "p": [
     "Während einer CWL führt „Plan“ direkt zu den aktuellen Aufgaben; im „Kader“ unter „Planungsmodus“ findest du Automatik und Leistungsmodus. Die Planfreigabe und Vorschläge verwaltest du ausschließlich bei „Kader“. Beim Übernehmen eines Vorschlags bleiben unabhängige neuere Änderungen erhalten. Hat sich dieselbe Einstellung oder die Kriegsphase geändert, prüfe den Vorschlag erneut. Bei ausreichend Platz stehen Tagesauswahl und Übersicht neben dem Kriegstag; auf schmaleren Fenstern bleibt der Kriegstag über die ganze Inhaltsbreite lesbar. Sind die CWL-Daten kurzzeitig nicht aktuell, bleibt der Planungsmodus sichtbar, Änderungen sind aber gesperrt, bis Daten und Zugriff wieder bestätigt sind. Den Gruppenstand öffnest du im Plan ganz oben. Im Vorbereitungstag zeigt „Aufstellung“ den Clash-Abgleich mit rot markierten Auswechselspielern; die Liste darüber nennt Raus und Rein, und beim Antippen einer roten Kachel erscheinen die möglichen Einwechselspieler. „In Clash“ zeigt die tatsächliche Aufstellung ohne Wechselmarkierungen. Bei aktivierter Automatik ist keine manuelle Vorschau erforderlich: Der sichtbare Planstatus zeigt, ob die serverseitige Berechnung vorliegt. Vor Wechseln immer die aktuellen Clash-Daten prüfen. Der Plan zeigt bekannte Gegner, Rathaus-Verteilungen und – soweit von Clash freigegeben – vorläufige Tagesaufstellungen. Wechselhinweise vergleichen Clash mit der Empfehlung und verändern deinen Plan nicht. Nach Kriegsende kann der Planer tatsächliche Aufstellungen übernehmen. ",
     {
      "b": "Nach der CWL"
     },
     " zeigt „Plan“ die gespeicherten Saisonergebnisse, Gruppentabelle, Kriegsrunden und Spielerleistungen direkt auf der Seite statt der bisherigen Tagesaufstellungen. Fehlt das letzte offiziell bestätigte Ergebnis, bleibt der Abschluss offen; ein Krieg wird nicht einfach als gespielt gezählt. Der ",
     {
      "b": "CWL-Rückblick"
     },
     " hat die drei Bereiche Kriegstage, Tabelle und Spieler. Läuft ein normaler Clankrieg oder ist dessen Abschluss noch bei Clash abrufbar, steht er oben; die letzte CWL bleibt darunter aufklappbar. Ohne angezeigten Clankrieg ist die letzte CWL dagegen der Hauptinhalt und kann nicht zu einer leeren Planseite eingeklappt werden. Bei der Vorbereitung des ersten normalen CWs nach der CWL bleibt der Rückblick geöffnet und die Vorbereitung folgt darunter. Sobald ein früherer normaler CW dieser Pause belegt ist, steht auch die nächste Vorbereitung oben. Fehlt der Nachweis, bleibt die bisherige Reihenfolge erhalten. Beim Öffnen mit gespeicherter Cloud-Anmeldung und beim Wechsel zwischen Cloud-Clans erscheint eine Ladeansicht, bis das gewählte Profil und der erste Clash-Status geladen wurden. Im Clankrieg siehst du Sterne, Zerstörung und die Angriffe beider Seiten. Unter „Unser Team“ und „Gegner“ werden die Angriffe je Spieler als „1. Angriff“ und „2. Angriff“ aufgeführt, sobald Clash sie meldet. Ein noch fehlender Eintrag bedeutet nicht automatisch, dass ein Angriff verpasst wurde. „Top-Angriff“ ist die beste dokumentierte Leistung nach Sternen und Schaden, nicht die offizielle Clash-Auszeichnung „Heroischster Angriff“. ",
     {
      "b": "Neue CWL automatisch:"
     },
     " Sobald Clash die neue Liga meldet, legt der Cloud-Clanführer den bisherigen Saisonstand im Archiv ab – notfalls als unvollständigen 6/7-Stand – und öffnet den neuen Plan. Voraussetzung sind eine Cloudverbindung und die erforderlichen Clanrechte; bis zur erfolgreichen Sicherung bleibt der bisherige Stand geschützt. Deshalb gibt es im API-verbundenen Cloud-Clan keinen manuellen Neustart-Knopf. In der Offline-PWA werden Abschluss und Neustart weiterhin selbst ausgelöst. Ohne aktuelle Clash-Daten bleibt der gespeicherte Plan erhalten. In einer bestätigten CWL-Pause wird der Planstatus ausgeblendet; bei unklarer Saison oder lokaler Planung bleibt er sichtbar."
    ]
   }
  ]
 },
 {
  "id": "h20",
  "section": "Weitere Hinweise",
  "title": "Mitglieder nach einer CWL",
  "blocks": [
   {
    "p": [
     "Spieler, die für die alte CWL in den Zweitclan gewechselt sind und inzwischen zurückgekehrt sind, lösen keine neuen Aufstellungsentscheidungen für die bereits beendete CWL aus. Der Mitgliederabgleich zeigt echte Clanwechsel weiterhin an; bei ungewöhnlich vielen Änderungen ist vor der Übernahme eine manuelle Prüfung nötig."
    ]
   }
  ]
 },
 {
  "id": "h21",
  "section": "Weitere Hinweise",
  "title": "Clan-Statistik → Ranked",
  "blocks": [
   {
    "p": [
     "Vergleiche die zuletzt erfassten Turniere oder wähle eine Saison. Die Zahl vor dem Namen ist der Clanrang in deiner Auswahl. Der Name öffnet das Profil. Über die Werte oder den Pfeil kommst du direkt zu Turnierplatz, Kampflog und Ligaverlauf. Der Überblick zählt bestätigte aktuelle Teilnehmer. Die Leistung zeigt belegte Kämpfe je Liga, Woche, Modus und Limitprofil, auch bei unbekannten Limits. Mit den Pfeilen wechselst du zwischen aktueller und abgeschlossener Woche. Leistungsdetails zeigen die Datenbasis und bei Bedarf die Gruppenauswahl. Jede Kennzahl verwendet ihre eigene Stichprobe. Verteidigung zeigt gegnerische Dreier und Sterne gegen eigene Spieler. Niedrigere Werte sind dort besser. Duelle und Rangbewertungen erfordern weiterhin belegte Vergleichbarkeit. Die Auszeichnung „Bester Spieler“ zeigt den Spieler mit dem besten belegten Endergebnis der höchsten nachweisbaren Liga in der angegebenen abgeschlossenen Woche. Der Planer synchronisiert Ranked im Hintergrund. Über Aktualisieren prüfst du die gespeicherte Kriegshistorie und Ranked gemeinsam; dabei bleibt deine Auswahl erhalten. Bei historischen Importen kann das Kampflog fehlen."
    ]
   }
  ]
 },
 {
  "id": "h22",
  "section": "Weitere Hinweise",
  "title": "Live im Goldpass Grind",
  "blocks": [
   {
    "p": [
     "zeigt den Zwischenstand seit der letzten Erfassung. Erst die bestätigte Wertung zählt für Lose. Normalerweise muss das ganze Raid-Wochenende im Event liegen. Beim Weihnachts-Grind zählt auch der 11.–14. Dezember mit allen Angriffen vor Eventstart."
    ]
   }
  ]
 },
 {
  "id": "h23",
  "section": "Weitere Hinweise",
  "title": "Die Importvorschau erlaubt es, Konflikte auszuschließen",
  "titleSynthetic": true,
  "blocks": [
   {
    "p": [
     "Die Importvorschau erlaubt es, Konflikte auszuschließen. Bei einem vorläufigen Krieg müssen alle bekannten Angriffe und die Aufstellung zum vollständigen Export passen. Das Infozeichen im Verlauf erklärt offene Bilanzen."
    ]
   }
  ]
 },
 {
  "id": "h24",
  "section": "Weitere Hinweise",
  "title": "Alte Kriege aus ClashPerk ergänzen",
  "blocks": [
   {
    "p": [
     "Öffne Discord und erstelle für den gewünschten Clan vier Exporte: zweimal ",
     {
      "b": "/export attack-log"
     },
     " (jeweils für ",
     {
      "b": "Regular"
     },
     " und ",
     {
      "b": "CWL"
     },
     ") und zweimal ",
     {
      "b": "/export missed"
     },
     " (wenn angeboten ebenfalls getrennt nach ",
     {
      "b": "Regular"
     },
     " und ",
     {
      "b": "CWL"
     },
     "), jeweils mit ",
     {
      "b": "limit 100"
     },
     ". Ein gemeinsamer Missed-Export kann weniger historische Kriege abdecken. Wähle unter ",
     {
      "b": "clans"
     },
     " jedes Mal denselben Clan wie in der App. Unter ",
     {
      "b": "Statistik → Überblick"
     },
     " lassen sich die originalen Excel-Dateien gemeinsam oder nacheinander hochladen. Die Vorschau zeigt je Datei den erkannten Inhalt und Zeitraum, Duplikate, Ergänzungen und Konflikte. Du kannst neue Kriege mit offenen Angaben bewusst einbeziehen. Identische API-/ClashPerk-Kriege zählen in der Statistik nur einmal; unklare Überschneidungen werden blockiert. Fehlende Nachweise bleiben unbekannt."
    ]
   }
  ]
 },
 {
  "id": "h25",
  "section": "So gehst du vor",
  "title": "So gehst du vor",
  "blocks": [
   {
    "li": [
     {
      "b": "Mitglieder prüfen"
     },
     " – Im gemeinsamen Clan kannst du Spieler aus Clash übernehmen, im Gastmodus fügst du sie selbst hinzu. Prüfe unter „Kader“, wer für die CWL auf „Dabei“ steht."
    ],
    "n": "1"
   },
   {
    "li": [
     {
      "b": "Besonderheiten festlegen"
     },
     " – Fixspieler markieren und bei Bedarf einzelne Tage auf „MUSS“ oder „RAUS“ setzen."
    ],
    "n": "2"
   },
   {
    "li": [
     {
      "b": "Plan prüfen"
     },
     " – Unter „Plan“ siehst du die Aufstellung für jeden Krieg. Du kannst zwischen den Tagen wechseln oder sie alle anzeigen."
    ],
    "n": "3"
   },
   {
    "li": [
     {
      "b": "Aufstellung prüfen"
     },
     " – Während der Vorbereitung zeigt Clash eine vorläufige Auswahl. Der Planer nennt nötige Wechsel. Nach dem Krieg können tatsächliche Einsätze aus Clash übernommen oder von der Clanführung bestätigt werden."
    ],
    "n": "4"
   }
  ]
 },
 {
  "id": "h26",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Dabei / Pause",
  "blocks": [
   {
    "p": [
     "„Dabei“ bedeutet: Der Spieler kann für diese CWL eingeplant werden. Bei „Pause“ bleibt er in der Mitgliederliste, wird aber nicht neu eingeteilt."
    ]
   }
  ]
 },
 {
  "id": "h27",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Fix",
  "blocks": [
   {
    "p": [
     "Der Spieler ist für jeden verfügbaren CWL-Tag gesetzt. „RAUS“ und bereits gespielte oder freigegebene Tage werden berücksichtigt. Wenn die Regeln nicht zusammenpassen, zeigt der Planer den Konflikt an."
    ]
   }
  ]
 },
 {
  "id": "h28",
  "section": "Was bedeuten die Einstellungen?",
  "title": "AUTO / MUSS / RAUS",
  "blocks": [
   {
    "p": [
     "Pro Kriegstag: „AUTO“ lässt den Planer entscheiden, „MUSS“ verlangt den Einsatz, „RAUS“ schließt ihn für diesen Tag aus. Durch Antippen wechselst du die Einstellung."
    ]
   }
  ]
 },
 {
  "id": "h29",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Erst ab / Raus ab",
  "blocks": [
   {
    "p": [
     "Damit begrenzt du die verfügbaren Tage. Beispiel: „Erst ab Tag 2“ und „Raus ab Tag 6“ bedeutet: Tag 2 bis 5 sind möglich."
    ]
   }
  ]
 },
 {
  "id": "h30",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Rotation & Einsatzziel",
  "blocks": [
   {
    "p": [
     "Für Rotationsspieler wählst du „Bevorzugt“, „Ausgewogen“ oder „Seltener“. Ein genaues Einsatzziel hat Vorrang; die wählbaren Tage passen zur aktuellen CWL-Länge. Wer an allen verfügbaren Tagen spielen soll, wird als Fixspieler markiert. Alte Prioritäten bleiben erhalten, bis du sie bewusst umstellst."
    ]
   }
  ]
 },
 {
  "id": "h31",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Clan wechseln & Laden",
  "blocks": [
   {
    "p": [
     "Beim Wechsel zwischen verknüpften Clans bleibt die vorherige Clanansicht verborgen, bis das neue Profil geladen wurde. Bei einem Verbindungsproblem erscheint „Erneut laden“ statt gemischter Clan-Daten. Bereits gespeicherte Pläne bleiben bestehen. Beim Start und bei längeren Abrufen zeigen Ladeleiste und Text den tatsächlichen Arbeitsschritt. In der laufenden Planung bleibt die App bedienbar; „Planstand prüfen“ ist auch bei gültiger Aufstellung verfügbar und prüft die aktuelle Profilrevision und das gespeicherte Serverergebnis, ohne eine zusätzliche Berechnung zu starten. „Neu berechnen“ fordert dagegen eine erneute Serverberechnung an; bei gültigem bisherigen Plan bleibt dieser währenddessen sichtbar. Der Auftragsstatus zeigt auch unveränderte Ergebnisse. Letzte Berechnung, Aufstellungsänderung und Clash-Datenstand sind getrennt; der Serverabruf bleibt ein eigener Zeitpunkt. Unbekannte ältere Zeiten werden nicht nachträglich geschätzt. Bei ausstehender intelligenter Aufstellung zeigt der Balken eine ausdrücklich geschätzte Wartezeit und den geschätzten Fortschritt. Die normale Serverprüfung läuft ungefähr einmal pro Minute; die App prüft neue Ergebnisse häufiger. Bei Verzögerung endet die Prozent- und Restzeitschätzung; der Ergebnisabruf läuft weiter. Modus und Automatik können bei gültigem Clan- und Zyklusstand unabhängig von der Berechnung gespeichert werden. Die App bestätigt den Speicherstatus; erst ein bestätigtes Ergebnis gilt als fertig. Unter Kriegstage kannst du Clash-Daten direkt abgleichen. Der vorläufige Standardplan ist in dieser Phase keine Wechselanweisung. Erfolgreiche gemeinsame Aktualisierungen laufen im Hintergrund; nicht automatisch auflösbare Konflikte schützen deine offenen Änderungen. Im lokalen Offline-Planer gelten eigene Profile."
    ]
   }
  ]
 },
 {
  "id": "h32",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Rathaus & Planung",
  "blocks": [
   {
    "p": [
     "RH bedeutet Rathausstufe. Im verbundenen Cloud-Clan stammt die aktuelle Stufe aus Clash, nicht aus einer manuellen Eingabe. Historische Angriffe behalten ihre damalige Rathausstufe. In der Offline-Planung kann die Stärke manuell geschätzt werden. Die automatische CWL-Einteilung nutzt weiterhin Fairness, Einsatzziele und Tagesregeln; der Formwert ist keine automatische Einsatzgarantie."
    ]
   }
  ]
 },
 {
  "id": "h33",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Formwerte in Mitglieder",
  "blocks": [
   {
    "p": [
     "Wähle CW-Form (30 Tage), CWL-Form (letzte abgeschlossene Liga) oder Kombi-Form (CW der letzten 30 Tage, letzte abgeschlossene CWL und bereits abgeschlossene Tage der laufenden CWL; keine ältere persönliche Liga als Ersatz). Der gewählte Wert steht groß auf der Karte. Angriffe gegen dasselbe Rathaus zum Zeitpunkt des Angriffs zählen für die Leistung. Auch nach einem Upgrade bleiben diese Angriffe im jeweiligen Zeitraum gültig. Nur wenn frühere Rathausstufen einfließen, zeigt die Liste die tatsächliche Basis (z. B. Basis: RH18 + 19). In der geöffneten Karte stehen die Angriffszahlen je Rathausstufe. Ein Upgrade allein macht den Wert nicht vorläufig. Die Sortierung nach Leistung verwendet genau den angezeigten Wert. Kleine Stichproben sind vorläufig. Die Hitrate umfasst nur vergleichbare ausgeführte Angriffe. Zuverlässigkeit berücksichtigt alle belegten ausgeführten und verpassten Pflichtangriffe im gewählten Zeitraum, unabhängig vom RH. Die Form kombiniert 65 % Leistung und 35 % Zuverlässigkeit. Ist die Zuverlässigkeit nicht ausreichend belegt, erscheint nur der Leistungsindex mit „≈“ und „Nur Leistung“. Unvollständige Nachweise bleiben vorläufig oder unbekannt. Die Sortierung ist deine persönliche Ansicht und verändert nicht die Planung. Bei weiteren verknüpften Clans, für die du bereits Leserechte hast, zählen dokumentierte Angriffe desselben Spielertags mit. Die Quellen stehen auf der Karte. Nicht sicher abgleichbare Doppelimporte werden für diese Form ausgelassen."
    ]
   }
  ]
 },
 {
  "id": "h34",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Spielerstatistik & Spielerform",
  "blocks": [
   {
    "p": [
     "Öffne unter CW & CWL oder Spielerform einen Namen für das Profil. Mit ✕ kommst du zur gleichen Liste zurück. Im Überblick gelten 30 Tage. Der Formrang setzt je nach Zeitraum 6, 12 oder 20 gleichwertige Angriffe voraus. Die Statistik beeinflusst die Aufstellung nicht. Ø Sterne bedeutet durchschnittlich erreichte Sterne pro Angriff. Nutze das Info-Symbol für die berücksichtigten Rathausstufen. Lücken bei anderen Spielern verhindern deinen Formrang nicht, wenn deine eigenen Angriffe und Ausfälle vollständig belegt sind. Ohne bestätigte persönliche Zuverlässigkeit gibt es keinen Formrang. Aktuelles RH und berechtigte Clan-Historien kannst du im Profil abfragen."
    ]
   }
  ]
 },
 {
  "id": "h35",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Nachweise & andere Clans",
  "blocks": [
   {
    "p": [
     "Unbekannte Angriffe werden nicht als verpasst angenommen. Importierte und über Clash erfasste Angriffe bleiben mit ihrer Herkunft und Datenabdeckung nachvollziehbar. Bei berechtigtem Zugriff kannst du in „Angriffsdetails“ auch dokumentierte Angriffe eines Spielers aus anderen eigenen Clans gezielt anzeigen; sie werden nicht ungeprüft addiert. Das ",
     {
      "b": "aktuelle öffentliche Clash-Profil"
     },
     " kann mit Prüfzeitpunkt gesondert abgerufen werden und verändert historische Angriffe nicht."
    ]
   }
  ]
 },
 {
  "id": "h36",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Mehr: Goldpass-Verlosung",
  "blocks": [
   {
    "p": [
     "Der Clanbesitzer kann je CWL-Saison eine optionale Verlosung vorbereiten. Die empfohlene Vorlage zählt 1 Los je Angriff und 3 Zusatzlose je Dreier. Mindestanzahl an Dreiern und Ausschluss bei bestätigten Fehlangriffen lassen sich einstellen; eine ausdrücklich erlaubte Ausnahme betrifft nur den Fehlangriff. Andere Vorlagen bleiben verfügbar. Startlose gelten einmal je Teilnehmer. Mindestleistung und eigene Regeln bleiben einstellbar. Eine unverbindliche Testziehung mit Losbahn ist jederzeit möglich, sobald gültige Lose vorhanden sind. Während der CWL ist die Vorschau vorläufig. Der Server bestätigt die vollständigen Aufstellungen und Angriffszahlen, bevor die offizielle Ziehung möglich ist. Speichere die Regeln und prüfe den Veranstalter. Erst die ausdrückliche Bestätigung zieht einen Gewinner entsprechend den Losen. Das Ergebnis ist einmalig und bleibt mit seinen Regeln und Teilnehmerdaten erhalten. Kein automatischer Kauf oder Versand."
    ]
   }
  ]
 },
 {
  "id": "h37",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Goldpass: Flexible Grind-Ziele",
  "blocks": [
   {
    "p": [
     "Standardmäßig müssen alle gewählten Ziele erfüllt sein. Neue Grind-Events werten einzelne Pflicht- und Wahlziele; alte Kategorien bleiben unverändert. Die drei Stufen schlagen zeitabhängige Ziele vor, die du vor dem Start anpassen kannst. Multiplayer, Ranked und Clanspiele sind separat wählbar. Clanspiele nutzen beobachtete Games-Champion-Zuwächse; echte Punkte sind erst während der Spiele überprüfbar. Wähle sie daher als optionales Ziel. Bonuslose sind optional und begrenzt. Die Gewinngewichtung bezeichnet das relative Losgewicht, nicht die absolute Gewinnwahrscheinlichkeit. Die öffentliche Eventseite bietet private Problemmeldungen an die Clanverwaltung. Discord bleibt als Alternative verfügbar. Offene Nachweise werden vor der Ziehung geprüft. CWL hat eine eigene Verlosung."
    ]
   }
  ]
 },
 {
  "id": "h38",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Goldpass: Grind-Raids",
  "blocks": [
   {
    "p": [
     "Neue Raid-Ziele stehen bereit, sobald der Hintergrunddienst aktiv ist. Nur belegte abgeschlossene Wochenenden innerhalb des Kampagnenzeitraums zählen; das persönliche Angriffslimit enthält den Bonusangriff. Fehlende oder widersprüchliche Daten bleiben offen. Die Zeitraumvorschau ist eine Schätzung, noch keine Ranked-Wertung. Raid-Rohdaten sind im verschlüsselten Serverbackup, nicht im manuellen Clanexport enthalten."
    ]
   }
  ]
 },
 {
  "id": "h39",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Goldpass: Grind-Spenden",
  "blocks": [
   {
    "p": [
     "Der Spendenfortschritt beginnt bei null. Nur Zuwächse zwischen bestätigten Beobachtungen, die vollständig im Kampagnenzeitraum liegen, zählen. Bereits belegte Zuwächse bleiben bei einem Zählerreset oder einer Rückkehr in den Clan erhalten. Alte Spendenstände werden nicht übernommen. Spieler können während der Kampagne beitreten. Nicht eindeutig zuordenbare Intervalle und unbemerkte Resets können Lücken verursachen; offene Teilnahmefälle werden vor der Ziehung geprüft."
    ]
   }
  ]
 },
 {
  "id": "h40",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Mehr: Clan & Konto, Archiv und Sicherungen",
  "blocks": [
   {
    "p": [
     "Unter ",
     {
      "b": "Clan & Konto"
     },
     " wechselst du zwischen deinen verbundenen Clans und siehst deine ",
     {
      "b": "App-Rolle"
     },
     ". Beobachter können lesen, aber nicht den CWL-Plan oder die Clanregeln bearbeiten. Vizes können je nach Planfreigabe mitplanen; der Besitzer verwaltet die wichtigsten Rechte. Diese App-Rollen sind keine Clash-Ränge. Im ",
     {
      "b": "CWL-Archiv"
     },
     " erscheint jede offiziell zugeordnete Saison nur einmal. Öffne den Monat und wechsle zwischen ",
     {
      "b": "Kriegstage, Tabelle, Spieler und Einsätze"
     },
     ". Die ",
     {
      "b": "Gruppenergebnisse aus Clash"
     },
     " und deine ",
     {
      "b": "archivierten CWL-Pläne"
     },
     " bleiben technisch unabhängig, werden aber innerhalb desselben Saisonrückblicks angezeigt. Manuelle und importierte Pläne ohne sichere Clan-Zuordnung behalten einen eigenen Eintrag – allein derselbe Monatsname reicht nicht für eine Zusammenführung. Bei fehlenden Clash-Ergebnissen bleiben gesicherte ",
     {
      "b": "Planaufstellungen"
     },
     " sichtbar, ohne als tatsächliche Einsätze zu gelten. Unter ",
     {
      "b": "Einsätze"
     },
     " gibt es eine Übersicht mit geplanter Aufstellung, bestätigter Clash-Aufstellung, Angriffs-/Sternbelegen und einer ausklappbaren Tagesmatrix. Über ",
     {
      "b": "Mit Clash abgleichen"
     },
     " kannst du bekannte Endstände erneut prüfen; unbekannte Ergebnisse werden nicht geschätzt. Nur mit Bearbeitungsrecht lassen sich einzelne gespeicherte Pläne im Reiter Einsätze löschen. ",
     {
      "b": "Automatische Plan-Sicherungspunkte"
     },
     " unter Backup & Import → Erweiterte Wiederherstellung enthalten frühere CWL-Planstände, nicht die Statistik oder Benutzerkonten; nur der Besitzer kann sie wiederherstellen. Unter ",
     {
      "b": "Backup & Import"
     },
     " kannst du zusätzlich eine JSON-Datei exportieren. Vor dem Löschen eines Archivplans solltest du eine eigene Sicherung anlegen."
    ]
   }
  ]
 },
 {
  "id": "h41",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Statistik: Vergleiche & Verlauf",
  "blocks": [
   {
    "p": [
     "Vergleiche zwei Spieler, historische Rathausstufen oder zwei gleich lange Zeiträume. Ranked-Duelle setzen dieselbe Liga, denselben Modus, Turnierstart und belegte Limits voraus. Im Verlauf markieren gestrichelte Linien Abstände zwischen Messungen. Öffne im Kriegsarchiv einen Gegner oder CWL-Tag für Aufstellung und Log. Bestätigte Endsterne entscheiden; bei Gleichstand zählt die Gesamtzerstörung. Fehlende oder widersprüchliche Ergebnisse bleiben offen. Eine Aufstellung allein belegt keine verpassten Angriffe."
    ]
   }
  ]
 },
 {
  "id": "h42",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Einsatzverteilung",
  "blocks": [
   {
    "p": [
     "Im ",
     {
      "b": "gemeinsamen Cloud-Clan"
     },
     " bedeutet ",
     {
      "b": "Ausgeführt"
     },
     " einen durch Clash belegten Angriff dieser CWL – auch wenn der Krieg noch läuft. ",
     {
      "b": "Offen"
     },
     " sind geplante oder in Clash fixierte Einsätze ohne belegten Angriff; ein bereits abgeschlossener Kriegstag ohne Angriffsbeleg ist ",
     {
      "b": "ungeklärt"
     },
     ", nicht automatisch ein verpasster oder ausgeführter Angriff. ",
     {
      "b": "Gesamt"
     },
     " umfasst die dokumentierten Einsätze und die Planung. Im ",
     {
      "b": "lokalen Gastmodus"
     },
     " bleiben Gespielt/Geplant die manuell bestätigten Kriegstage. „6 von 7 Tagen verfügbar“ bedeutet: An sechs Kriegstagen gilt kein „RAUS“. Das ist ",
     {
      "b": "kein Einsatzziel"
     },
     ". Tippe auf einen Spieler für einzelne Kriegstage: geplant, in Clash fix, gespielt oder bereits angegriffen, mit belegten 0–3★-Ergebnissen; daneben stehen in der Cloud die ",
     {
      "b": "Hitrate und Ø Sterne der aktuell erfassten CWL-Angriffe"
     },
     " mit Fallzahl. Die Mitgliederliste zeigt dagegen bevorzugt die Form aus der letzten belegten CWL, sonst ausdrücklich die letzten fünf normalen CWs; das ist eine andere Datenbasis als die aktuelle Einsatzverteilung. Das ",
     {
      "b": "8★-Ziel"
     },
     " zählt kumulierte CWL-Sterne, keine Durchschnittssterne. Bei unvollständigem Datenstand ist ein unbekannter Angriff keine 0★ und ein geplanter Angriff keine Garantie."
    ]
   }
  ]
 },
 {
  "id": "h43",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Kriegsgröße und verkürzte CWL",
  "blocks": [
   {
    "p": [
     "Mit einem verknüpften Clash-Clan übernimmt die Cloud-Planung die offiziell gemeldete Größe der Tagesaufstellung (etwa 15 oder 30) und die Zahl der Kriege. Acht Clans spielen normalerweise sieben Kriege; bei sechs Clans sind es fünf. Während Clash noch keine verlässlichen Gruppendaten liefert, bleibt der bisherige Plan erhalten. Gespielte Tage werden bei einer Abweichung nicht automatisch umgeschrieben. Die Teilnehmerliste ist nicht dasselbe wie die Größe einer einzelnen Kriegsaufstellung. Für lokale Pläne ohne API kannst du Größe und Kriegstage weiterhin selbst wählen; alte 5-gegen-5-CWLs bleiben im Archiv nachvollziehbar."
    ]
   }
  ]
 },
 {
  "id": "h44",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Planfreigabe zwischen den CWLs",
  "blocks": [
   {
    "p": [
     "Im verknüpften Cloud-Clan kann der Clanführer die aktuelle Planung während der Vorbereitung und laufenden CWL freigeben. Nach einem durch Clash bestätigten Saisonende oder während einer bestätigten Pause zeigt „Kader“ stattdessen einen kurzen Hinweis. Sobald eine neue CWL offiziell erkannt und der neue Plan eröffnet ist, steht die Freigabe wieder bereit. Alte Freigaben und Vorschläge bleiben bei ihrer Saison. Bei unklaren Clash-Daten wird kein Saisonende angenommen. Im Gastmodus ändert sich nichts. Serverseitig werden Freigaben und Vorschläge außerdem an Saison und Planzyklus gebunden. Ein alter Tab muss nach einem Zykluswechsel neu laden. Ist der letzte CWL-Krieg durch Clash als beendet belegt, sperrt der Server weitere Freigaben für diese Saison. Fehlen Abschlussnachweise, wird kein Ende erfunden."
    ]
   }
  ]
 },
 {
  "id": "h45",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Einsätze zwischen den CWLs",
  "blocks": [
   {
    "p": [
     "Nach einer durch Clash bestätigten beendeten CWL oder in einer bestätigten CWL-Pause zeigt „Einsätze“ keine alten Balken, Filter oder 8-Sterne-Ziele mehr als aktuell. Stattdessen öffnet „Letzte CWL im Archiv ansehen“ direkt den jüngsten verfügbaren Archiv-Eintrag im Tab „Einsätze“. Wenn kein Archiv vorliegt, erscheint die normale Archiv-Leermeldung. Im Archiv unterscheidet die Einsatzübersicht damalige ",
     {
      "b": "Planaufstellungen"
     },
     " (P) von ",
     {
      "b": "nachweislich in Clash aufgestellten Teams"
     },
     " (✓) und nur bei beendetem Krieg belegten Angriffs-Sternen. Die 8★-Anzeige ist bei Datenlücken ausdrücklich unklar. Einsatzziel und Fix-/Rotationsstatus werden erst für neu archivierte CWLs als Stand beim Archivieren gespeichert; ältere Ziele bleiben „nicht überliefert“. Fehlende Sterne oder Einsätze werden nicht nachträglich berechnet. Sobald Clash eine neue CWL meldet, erscheinen die neuen Einsätze bereits in der Vorbereitung vor Tag 1. Bei unklaren oder verzögerten Clash-Daten bleibt der bekannte Stand geschützt."
    ]
   }
  ]
 },
 {
  "id": "h46",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Filter in Einsätze",
  "blocks": [
   {
    "p": [
     "Mit ",
     {
      "b": "＋ Filter"
     },
     " wählst du beispielsweise ",
     {
      "b": "Rotierende Spieler"
     },
     ", ",
     {
      "b": "Ziel offen"
     },
     " oder ",
     {
      "b": "8 Sterne offen"
     },
     ". Jeder Filter erscheint als Chip und lässt sich mit ",
     {
      "b": "×"
     },
     " einzeln entfernen. Verschiedene Filter kannst du kombinieren; eine andere Auswahl innerhalb derselben Gruppe ersetzt die vorige. ",
     {
      "b": "Ziel offen"
     },
     " zeigt Spieler, denen laut Plan oder persönlichem Einsatzziel noch bestätigte Angriffe fehlen – beispielsweise ",
     {
      "b": "3/4"
     },
     " oder ",
     {
      "b": "1/5"
     },
     ". ",
     {
      "b": "Ziel erreicht"
     },
     " bedeutet, dass die entsprechende Zahl bestätigt ist. ",
     {
      "b": "Im Plan: 3/4 Einsätze"
     },
     " meint die aktuell vorgesehenen Einsätze, ",
     {
      "b": "Ziel: 3/4 Einsätze"
     },
     " ein ausdrücklich festgelegtes Einsatzziel. Nur echte Angriffe zählen als ausgeführt. ",
     {
      "b": "8 Sterne offen"
     },
     " und ",
     {
      "b": "8 Sterne erreicht"
     },
     " beziehen sich auf die bestätigten Sterne dieser CWL. Bei unvollständigen Clash-Daten bleibt der Status ungeklärt, statt fehlende Angriffe zu erfinden. Mit der Suche kannst du einen Spieler direkt finden."
    ]
   }
  ]
 },
 {
  "id": "h47",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Mitglieder und Leistungsanzeige",
  "blocks": [
   {
    "p": [
     "Die Mitgliederliste ist die einzige verbindliche Quelle für Dabei, Fix, Tagesregeln und Einsatzziele. Die persönliche Leistungsanzeige ist unabhängig von der Sortierung. Sortiere nach Leistung, um exakt nach dem ausgewählten Wert zu ordnen. CW-Form und kombinierte Kennzahlen verwenden die letzten 30 Tage; CWL-Form die letzte dokumentierte Liga. CWL-Form bleibt bis zur nächsten abgeschlossenen Liga gültig, auch nach einem Rathaus-Upgrade. Für CW-Form und kombinierte Kennzahlen zählen auch Angriffe auf dem früheren Rathaus innerhalb der letzten 30 Tage. Außerhalb des Zeitfensters bleiben ältere Ergebnisse nur im Rückblick. Fehlende vergleichbare Angriffe erscheinen als Strich; die CWL-Form greift nicht auf eine ältere Liga zurück. Die Anzeige verändert keine Planungsformel. Im intelligenten Planer siehst du, ob die Automatik aktiviert ist; im Plan siehst du, ob die strategische Aufstellung tatsächlich angewendet wird."
    ]
   }
  ]
 },
 {
  "id": "h48",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Kriegstag direkt bedienen",
  "blocks": [
   {
    "p": [
     "Unter Plan führt die Schnellwahl bei eindeutigem aktuellem Clash-Stand zum laufenden Krieg oder zur Vorbereitung. In der Vorbereitung stehen die geplante Aufstellung und der Abgleich zuerst; „In Clash“ und „Gegner“ zeigen die gemeldeten Teams. Im laufenden Krieg stehen offene Angriffe zuerst, nach Kriegsende die Ergebnisse. Über die Reiter wechselst du zwischen den Ansichten. Gespeicherte oder unvollständige Daten sind gekennzeichnet. Die Aufstellung in Clash ändert sich dadurch nicht."
    ]
   }
  ]
 },
 {
  "id": "h49",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Letzte Stunde im CWL-Krieg",
  "blocks": [
   {
    "p": [
     "Bei frischem Clash-Datenstand und belegter Kriegsendzeit erinnert der Plan an offene Angriffe innerhalb der letzten 60 Minuten. Das bedeutet ",
     {
      "b": "noch nicht angegriffen laut letztem Abruf"
     },
     ", nicht „vergessen“. Ist der Datenstand veraltet, erscheint nur ein neutraler Prüfhinweis. Berechtigte Clanführer können „Im Spiel erinnert“ auf ",
     {
      "b": "diesem Gerät"
     },
     " quittieren: Das markiert keinen Angriff, ändert keine Aufstellung und wird nicht mit anderen Geräten synchronisiert. Neue offene Spieler werden erneut angezeigt. Bei geschlossener App gibt es damit keine Push-Erinnerung; nach Kriegsende bleibt eine spätere Entscheidung über weitere Einsätze manuell."
    ]
   }
  ]
 },
 {
  "id": "h50",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Verpasster CWL-Angriff – weitere Einsätze",
  "blocks": [
   {
    "p": [
     "Nur wenn ein CWL-Krieg laut vollständiger, frischer Clash-Datenlage abgeschlossen ist und der Angriff tatsächlich nicht erfolgte, zeigt der Plan eine ",
     {
      "b": "schreibgeschützte Prüfempfehlung"
     },
     " je Spieler. Dabei unterscheidet er spätere noch prüfbare Plan-Tage von bereits gesperrten oder laufenden Clash-Kriegen und nennt Fix/MUSS-Regeln sowie feste Einsatzziele. Die ",
     {
      "b": "Prüfempfehlung allein"
     },
     " verändert weder Spieler noch Aufstellungen. Der Clanführer kann bei zusätzlich bestätigtem Collector-Nachweis eine Entscheidung mit gemeinsamer Historie dokumentieren und einen noch änderbaren Vorbereitungstag anschließend ",
     {
      "b": "einzeln"
     },
     " zur Übernahme prüfen. Ältere belegte Vorfälle bleiben auch während neuer Erinnerungen über die Tagesauswahl erreichbar. Es gibt keinen automatischen Ersatzwechsel in Clash."
    ]
   }
  ]
 },
 {
  "id": "h51",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Clanverwaltung: normale CWs prüfen",
  "blocks": [
   {
    "p": [
     "Jeder Teilnehmer eines normalen Clankriegs kann zwei Angriffe ausführen. Nur bei endgültig abgeschlossenem Krieg, vollständiger Aufstellung und übereinstimmender Angriffsanzahl wird ein fehlender Angriff belegt. Unter Mehr → Clanverwaltung → Handlungsbedarf → Clankriege stehen die nachgewiesenen normalen Clankriege aus den letzten 90 Tagen. 0/2 ausgeführte Angriffe ist ein schwerwiegender Prüfgrund; bei einem Ältesten kann daraus „Degradierung prüfen“ entstehen, ebenso bei Fehlangriffen in zwei aufeinanderfolgenden dokumentierten CWs. Der Clanführer kann einen einzelnen belegten Fall mit Notiz ",
     {
      "b": "als geprüft markieren"
     },
     ", ",
     {
      "b": "entschuldigen"
     },
     " oder ",
     {
      "b": "wieder öffnen"
     },
     ". Der Verlauf bleibt sichtbar; nichts wird in Clash oder im Einsatzplan automatisch geändert. Die Auswertung beginnt erst bei neuen vollständig beobachteten Kriegen und gilt nicht für unbekannte Historie. Wenn ein Abruf ausfällt, erscheint keine künstliche Null oder Degradierung. Der letzte Login ist nicht verfügbar; daraus kann kein Kick berechnet werden."
    ]
   }
  ]
 },
 {
  "id": "h52",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Clanverwaltung: verpasste CWL-Angriffe",
  "blocks": [
   {
    "p": [
     "Unter Mehr → Clanverwaltung → Handlungsbedarf → CWL kann der Clanführer belegte verpasste CWL-Angriffe der letzten 90 Tage sehen. Nur abgeschlossene CWL-Kriege mit vollständig bestätigter Aufstellung und Angriffserfassung aus dem eigenen Clan zählen. Als entschuldigt dokumentierte Fälle sind keine offenen Hinweise. Bei zwei zeitlich aufeinanderfolgenden vollständig erfassten CWL-Kriegen mit bestätigtem Fehlangriff kann für einen aktuellen Ältesten „Degradierung prüfen“ erscheinen. Das ist ",
     {
      "b": "keine automatische Degradierung"
     },
     " und nicht der Nachweis eines schuldhaften Verhaltens. Ein einzelner Fehlangriff wird nur zur Prüfung gezeigt. Historische Importlücken und unvollständige Kriege bleiben unbekannt. Normale Clankriege werden separat bei vollständigem Nachweis geprüft; die Clash-API kennt keinen letzten Login, deshalb kein „Kick nach 3 Tagen offline“."
    ]
   }
  ]
 },
 {
  "id": "h53",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Owner-Entscheidungen bei CWL-Misses",
  "blocks": [
   {
    "p": [
     "Ist ein verpasster Angriff sowohl im abgeschlossenen Clash-Krieg als auch im vollständigen Statistik-Collector nachgewiesen, kann der ",
     {
      "b": "Clanführer"
     },
     " den Fall mit einer optionalen Notiz als ",
     {
      "b": "Entschuldigt"
     },
     ", ",
     {
      "b": "Später prüfen"
     },
     " oder ",
     {
      "b": "Pause prüfen"
     },
     " dokumentieren. Die Entscheidungen sind für berechtigte Mitglieder des gemeinsamen Clans sichtbar, chronologisch nachvollziehbar und nachträglich nicht löschbar. Die neueste Entscheidung wird direkt am Spieler angezeigt; ein neuer Beschluss ergänzt den Verlauf statt den alten zu überschreiben. Diese Funktion ",
     {
      "b": "pausiert den Spieler nicht automatisch"
     },
     " und verändert weder Fix-/MUSS-Regeln noch bereits fixierte Aufstellungen. Wenn der Collector noch keinen vollständigen Miss bestätigt hat, ist keine verbindliche Dokumentation möglich. Für eine echte Umbesetzung muss der Owner den Plan separat prüfen und bearbeiten."
    ]
   }
  ]
 },
 {
  "id": "h54",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Eine bestätigte CWL-Tagespause übernehmen",
  "blocks": [
   {
    "p": [
     "Nach einem ",
     {
      "b": "belegten"
     },
     " verpassten CWL-Angriff kann der Clanführer zunächst „Pause prüfen“ dokumentieren. Für einen späteren Kriegstag, der sich nach einem frischen Clash-Abgleich noch ",
     {
      "b": "in der Vorbereitung"
     },
     " befindet (mindestens 30 Minuten bis Kampfbeginn), erscheint gegebenenfalls die Schaltfläche „Pause im Plan übernehmen“. Vor der verbindlichen Bestätigung prüft der Planer die exakten Einsatzziele, Fix-/MUSS-Regeln, vollständig besetzte Aufstellungen, unveränderbare Clash-Tage und den rechnerischen 8★-Bonus. Nur wenn keine neuen Konflikte entstehen, wird für ",
     {
      "b": "diesen einen Tag"
     },
     " die bisherige AUTO-Regel auf RAUS gesetzt, zusammen mit einem gemeinsamen Audit-Eintrag. Die Änderung ist kein Clash-Wechsel: ",
     {
      "b": "Die Aufstellung im Spiel muss weiterhin manuell angepasst werden."
     },
     " In der Bestätigung siehst du außerdem die geänderten Gesamteinsätze pro Spieler sowie die Rotationsspanne vor/nach dem Solver-Lauf. Diese Spannweite ist eine Orientierung, keine Fairnessgarantie. Weitere Tage sind nicht automatisch pausiert und müssen jeweils separat nachgeprüft werden. Bei Datenlücken oder Konflikten wird die Übernahme blockiert; der normale manuelle Plan bleibt unverändert."
    ]
   }
  ]
 },
 {
  "id": "h55",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Tagesregel unverbindlich durchrechnen",
  "blocks": [
   {
    "p": [
     "Unter ",
     {
      "b": "Plan → Tag → ⓘ Auswahl erklären"
     },
     " gibt es für noch offene Kriegstage die ausklappbare Was-wäre-wenn-Vorschau. Wähle Spieler und eine hypothetische Tagesregel (AUTO / MUSS / RAUS). Der Planer prüft alle CWL-Tage, behält gesperrte Aufstellungen und konkrete Einsatzziele bei und zeigt veränderte Aufstellungen sowie Einsatzzahlen. Bei Widersprüchen erscheint ein Konflikt statt eines vermeintlich gültigen Vorschlags. ",
     {
      "b": "Es wird nichts gespeichert oder übernommen."
     },
     " Echte Änderungen erfolgen wie bisher unter Kader → Tagesregeln; im Cloud-Plan gelten weiterhin die Freigabe- und Rollenrechte. Es gibt noch keinen automatischen Strategiemodus und keine Siegwahrscheinlichkeiten."
    ]
   }
  ]
 },
 {
  "id": "h56",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Fairness-Anzeige",
  "blocks": [
   {
    "p": [
     "Sie vergleicht die Anzahl der Einsätze von Rotationsspielern. Fixspieler und unterschiedliche Verfügbarkeiten können die Verteilung beeinflussen – die Anzeige ist eine Orientierung, keine Garantie."
    ]
   }
  ]
 },
 {
  "id": "h57",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Gespielten Tag korrigieren",
  "blocks": [
   {
    "p": [
     "Wenn andere Spieler teilgenommen haben als geplant, kann die berechtigte Clanführung die gespeicherte Aufstellung korrigieren. Bereits bestätigte Tage bleiben geschützt; der Plan für kommende Tage wird neu berechnet."
    ]
   }
  ]
 },
 {
  "id": "h58",
  "section": "Was bedeuten die Einstellungen?",
  "title": "Neue CWL starten",
  "blocks": [
   {
    "p": [
     "Eine abgeschlossene oder begonnene CWL wird vorher im Archiv abgelegt. Die Mitglieder bleiben erhalten, die gespielten Tage und Tagesregeln beginnen neu."
    ]
   }
  ]
 },
 {
  "id": "h59",
  "section": "Speicherung und Backup",
  "title": "Speicherung und Backup",
  "blocks": [
   {
    "p": [
     {
      "b": "Gemeinsamer Cloud-Clan:"
     },
     " Änderungen werden online gespeichert und zwischen berechtigten Geräten abgeglichen. Bei einem Speicherkonflikt musst du den Cloud-Stand neu laden. ",
     {
      "b": "Ohne Anmeldung:"
     },
     " Dein Plan bleibt nur in diesem Browser bzw. in der installierten App. Über ",
     {
      "b": "Mehr → Backup & Import"
     },
     " kannst du eine eigene JSON-Sicherung erstellen. Beim Wiederherstellen können vorhandene Profile ersetzt werden."
    ]
   }
  ]
 }
]);
