// Redaktioneller Update-Verlauf für Nutzer. Die Daten der regulären Cloud-Releases
// basieren auf den offiziellen GitHub-Veröffentlichungen, nicht auf Commit-Zeitpunkten.
// Bei jedem neuen Cloud-App-Release eine verständliche neue Version vorn ergänzen.
// Vor v1.0.0 waren Versionen anders benannt; ihre Einzeldaten sind nicht belegbar.
export const releaseHistory = [
  {"version": "v1.76.0", "releaseType": "minor", "date": "2026-12-28", "title": "Neue Hilfe mit Suche und häufigen Fragen", "description": "Anleitungen sind nach Aufgaben geordnet. Der Hilfe-Knopf zeigt passende Themen zur aktuellen Seite."},
  {"version": "v1.75.0", "releaseType": "minor", "date": "2026-12-28", "title": "Clanverwaltung auch für Vizes", "description": "Vizes sehen unter Mehr → Clanverwaltung Vorschläge, Nachweise und Regeln. Ändern kann weiterhin nur der Clanführer."},
  {"version": "v1.74.0", "releaseType": "minor", "date": "2026-12-15", "title": "Ranked-Wochenübersicht und Statistik-Feinschliff", "description": "Statistik: Ranked zeigt laufende Leistungswerte, einen Wechsel zur abgeschlossenen Woche und den besten Spieler der letzten belegten Woche; Spielerzeilen und Profilfenster sind leichter bedienbar."},
  {"version": "v1.73.0", "releaseType": "minor", "date": "2026-12-15", "title": "Ranked-Überblick und bessere Bedienung", "description": "Ranked zeigt bestätigte Teilnehmer und bei fehlenden laufenden Kampflimits einen datierten Wochenrückblick. Turnierdetails, mobile Statistik, CWL-Pause und Goldpass-Aktualisierung sind leichter zu bedienen."},
  {"version": "v1.72.0", "releaseType": "minor", "date": "2026-12-14", "title": "Grind-Eventabschluss und Statistik", "description": "Grind: kompakter Fortschritt, belegte Namen und Eventabschluss. Statistik: Ranked je Liga, klarere Vergleiche, gemeinsame Aktualisierung und belegte Kriegsergebnisse."},
  {"version": "v1.71.1", "releaseType": "patch", "date": "2026-12-13", "title": "Spielerform bei älteren Kriegen", "description": "Statistik: Vollständig belegte eigene Angriffe zählen zur Spielerform auch bei lückenhaften historischen Clankriegen."},
  {"version": "v1.71.0", "releaseType": "minor", "date": "2026-12-13", "title": "Spielerduelle und Kriegsarchiv", "description": "Vergleiche Spieler, Rathausstufen und Zeiträume. Öffne im Kriegsarchiv CW- und CWL-Berichte und verfolge die Spielerform über die Zeit."},
  {"version": "v1.70.0", "releaseType": "minor", "date": "2026-12-12", "title": "Clan-Statistik und Spielerprofile", "description": "Sieh die letzten 30 Tage im Überblick, filtere CW und CWL und öffne Spielerprofile mit Form und Ranked. Beim Grind siehst du vorab, welche Raid-Wochenenden zählen."},
  {"version": "v1.69.0", "releaseType": "minor", "date": "2026-12-12", "title": "Live-Fortschritt im Goldpass Grind", "description": "Laufende CWs und volle Raid-Wochenenden zählen direkt im Grind-Balken. Lose folgen nach Bestätigung."},
  {"version": "v1.68.1", "releaseType": "patch", "date": "2026-12-12", "title": "Raid-Wertung im Weihnachts-Grind", "description": "Beim Weihnachts-Grind zählen auch Angriffe vor Eventstart am ersten Raid-Wochenende. Maßgeblich ist der bestätigte persönliche Endstand."},
  {"version": "v1.68.0", "releaseType": "minor", "date": "2026-12-12", "title": "Live-Fortschritt und Kriegsstatistik", "description": "Goldpass Grind zeigt laufende Raids und CW-Angriffe separat. Beim ClashPerk-Import kannst du Konflikte ausschließen."},
  {
    "version": "v1.67.0",
    "releaseType": "minor",
    "date": "2026-12-12",
    "title": "Kriegsstatistik und ClashPerk-Import",
    "description": "Die Importvorschau zeigt Duplikate, Ergänzungen und offene Kriege. Die Kriegsstatistik zeigt, welche verpassten Angriffe pro Spieler belegt sind."
  },
  {
  "version": "v1.66.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "Ranked-Statistik für deinen Clan",
  "description": "Statistik: Ranked-Turniere vergleichen, Angriffe und Verteidigungen nachsehen und den Ligaverlauf im Clan verfolgen."
},
  {
  "version": "v1.65.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "Mehrfachaccounts komfortabel verwalten",
  "description": "Clanverwaltung: Alle Zweitaccounts direkt am Hauptaccount ansehen, weitere eigenständige Accounts hinzufügen und einzelne Zuordnungen lösen. Bestehende Eventregeln und Ziehungsbelege bleiben unverändert."
},
  {
  "version": "v1.64.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "Grind: Gewinnübergabe und Datenerhalt",
  "description": "Grind: tatsächliche Goldpass-Übergabe separat bestätigen, wenn die Serverfunktion freigegeben ist. Abgesicherte Bereinigung temporärer Aktivitätsdaten vorbereitet; automatische Löschung bleibt deaktiviert."
},
  {
  "version": "v1.63.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "CWL-Goldpass: kompakte Regeln",
  "description": "CWL-Goldpass: kompakte Losregeln und Teilnahmebedingungen, direkt erreichbare Vorlagen und häufige Loswerte, klar getrennte Ziehungsaktionen und Teilnehmerübersicht. Bestehende Regeln und Ziehungen unverändert."
},
  {
  "version": "v1.62.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "CWL-Goldpass: kompakte Teilnehmeransicht",
  "description": "CWL-Goldpass: kompakte Teilnehmerkarten mit Suche, Filter und Seitenwechsel. Direkte Teilnahmeoptionen, Losdetails bei Bedarf und besser erreichbare Ziehungsaktionen. Regeln und Ergebnisse unverändert."
},
  {
  "version": "v1.61.0",
  "releaseType": "minor",
  "date": "2026-12-11",
  "title": "Grind: private Problemmeldungen",
  "description": "Grind: private Problemmeldungen ohne Login mit Empfangsbestätigung und privatem Posteingang in der Eventverwaltung. Eventregeln und Gewinnziehung unverändert."
},
  {
      "version": "v1.60.0",
      "releaseType": "minor",
      "date": "2026-12-11",
      "title": "Grind: klare Regeln und Gewinngewichtung",
      "description": "Grind: klare Pflicht- und Wahlziele, Veranstalter-Hinweis, Datenaktualität und kopierbare Problemmeldung. Kompakte Einstellungen mit Gewinngewichtung; gespeicherte Events unverändert."
  },
  {
      "version": "v1.59.0",
      "releaseType": "minor",
      "date": "2026-12-10",
      "title": "Grind: dynamische Stufen und Clanspiele",
      "description": "Grind: drei zeitabhängige Aktivitätsstufen für Multiplayer, Ranked und weitere Ziele. Optionale Clanspiele mit Grund- und Bonuszielen je Runde; gespeicherte Events bleiben unverändert."
  },
  {
    "version": "v1.58.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Einzelziele und offizieller Eventabschluss",
    "description": "Grind: einzelne Pflicht- und Wahlziele, klare Abschlussanzeige, Gewinnerprüfung und faire Nachziehungen mit öffentlicher Historie. Stabilere Datum- und Uhrzeitauswahl auf dem iPhone."
  },
  {
    "version": "v1.57.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Verlosungen sicher löschen",
    "description": "Grind: geplante, laufende und beendete ungezogene Verlosungen sicher löschen. Offizielle Ziehungen und allgemeine Aktivitätsdaten bleiben erhalten."
  },
  {
    "version": "v1.56.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Öffentliche Ziehung und bessere Navigation",
    "description": "Grind: öffentliche Wiederholung der offiziellen Ziehung, Rückweg zum Planer nur beim Verwaltungsaufruf und übersichtlichere Entwurfsbearbeitung."
  },
  {
    "version": "v1.55.1",
    "releaseType": "patch",
    "date": "2026-12-10",
    "title": "Grind: Smartphone-Layout und getrennte Spielmodi",
    "description": "Grind: korrigierte Smartphone-Verwaltung mit sauber gruppierten Datums- und Uhrzeitfeldern sowie unabhängigen Freigaben für Multiplayer, Ranked und Legende."
  },
  {
    "version": "v1.55.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Genaue Eventzeiten und kompakte Verwaltung",
    "description": "Grind: kompakte Verwaltung, genaue Start- und Endzeiten in österreichischer Lokalzeit und keine Abstimmung als neues Teilnahmeziel. Bestehende Events bleiben unverändert."
  },
  {
    "version": "v1.54.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Öffentliche Eventseite",
    "description": "Eventlink ohne Anmeldung teilen, eigenen Spieler merken und Fortschritt aller Teilnehmer im Obsidian-Gold-Design ansehen. Ranked, Multiplayer und Clanspiele zunächst nur zur Tracking-Prüfung."
  },
  {
    "version": "v1.53.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Flexible Ziele und Bonuslose",
    "description": "Pflicht- und Wahlkategorien kombinieren, zusätzliche Kategorien oder höhere Ziele optional mit begrenzten Bonuslosen belohnen. CWL bleibt getrennt, frühere Ziehungen bleiben erhalten."
  },
  {
    "version": "v1.52.0",
    "releaseType": "minor",
    "date": "2026-12-10",
    "title": "Grind: Raid-Wochenenden und passende Zeiträume",
    "description": "Raid-Angriffe, vollständige Wochenenden und Hauptstadtgold als optionale Grind-Ziele. Zielvorlagen berücksichtigen vollständige Spieltermine. Die Raid-Erfassung wird erst nach bestätigtem Dienststatus angeboten."
  },
  {
    "version": "v1.51.1",
    "releaseType": "patch",
    "date": "2026-12-09",
    "title": "Grind: Spendenfortschritt zuverlässig abgrenzen",
    "description": "Nur belegte Spendenzuwächse im Kampagnenzeitraum zählen. Unklare Intervalle werden angezeigt; vorhandene Fortschritte und Sicherungen bleiben erhalten."
  },
  {
    "version": "v1.51.0",
    "releaseType": "minor",
    "date": "2026-12-09",
    "title": "Goldpass: Faire Lose und neue Ziehung",
    "description": "CWL-Regeln einfach vorbereiten, Mindestdreier und Fehlangriff-Ausnahmen festlegen. Neue Losbahn mit Gewinner-Enthüllung für CWL und Grind."
  },
  {
    "version": "v1.50.0",
    "releaseType": "minor",
    "date": "2026-12-09",
    "title": "CWL: Kurzfristige Aufstellungswechsel",
    "description": "Bei aktiviertem Aufstellungsschutz möglichst wenige Spieler kurzfristig tauschen, das reparierte Team bei Live-Abgleichen erhalten und notwendige Wechsel nachvollziehen."
  },
  {
    "version": "v1.49.0",
    "releaseType": "minor",
    "date": "2026-12-09",
    "title": "CWL: Aufstellung, Leistung und Berechnung",
    "description": "Aufstellungsentscheidungen nachvollziehen, Kombi-Form und aktuelle CWL-Hitrate vergleichen, Vorschauen schneller laden und unabhängige Änderungen bei Planvorschlägen erhalten."
  },
  {
    "version": "v1.48.1",
    "releaseType": "patch",
    "date": "2026-12-08",
    "title": "CWL: Planungsmodus und Serverabgleich stabilisiert",
    "description": "CWL: Leistungsmodus und Automatik lassen sich unabhängig vom Berechnungsergebnis speichern. Manuelle Neuberechnungen werden zuverlässig angestoßen; Planstand und Warteanzeige bleiben nachvollziehbar."
  },
  {
  "version": "v1.48.0",
  "releaseType": "minor",
  "date": "2026-12-03",
  "title": "Benachrichtigungen und breite CWL-Ansicht",
  "description": "Benachrichtigungen bündeln relevante Clanänderungen und Freigaben. Breite Bildschirme nutzen drei übersichtliche Bereiche; Mobilgeräte behalten ihre kompakte Ansicht."
},
  {
  "version": "v1.47.0",
  "releaseType": "minor",
  "date": "2026-12-03",
  "title": "CWL: Gemeinsame Änderungen automatisch abgleichen",
  "description": "Kompatible Änderungen an Mitgliederregeln während der laufenden CWL werden geprüft zusammengeführt. Echte Konflikte zeigen Spieler, Tag und Werte; offene Entwürfe bleiben geschützt."
},
  {
  "version": "v1.46.1",
  "releaseType": "patch",
  "date": "2026-12-03",
  "title": "CWL: Berechnungszeiten im Überblick",
  "description": "CWL zeigt letzte erfolgreiche Berechnung, tatsächliche Aufstellungsänderung und Clash-Datenstand getrennt. Auch ein unverändertes Ergebnis erhält einen echten Berechnungszeitpunkt."
},
  {
  "version": "v1.46.0",
  "releaseType": "minor",
  "date": "2026-12-03",
  "title": "CWL-Aufstellung manuell neu berechnen",
  "description": "CWL: Berechtigte können die intelligente Aufstellung neu berechnen und den Auftragsstatus verfolgen. Der bisherige gültige Plan bleibt währenddessen sichtbar."
},
  {
  "version": "v1.45.4",
  "releaseType": "patch",
  "date": "2026-12-03",
  "title": "CWL-Ladeanzeige und Planstand",
  "description": "CWL: korrigierte mobile Ladeleiste, geschätzter Berechnungsfortschritt mit Restzeit und manueller Abruf des gespeicherten Planstands."
},
  {
        "version": "v1.45.3",
        "releaseType": "patch",
        "date": "2026-12-03",
        "title": "Ruhiger Abgleich und klarere CWL-Details",
        "description": "CWL: ruhiger Hintergrundabgleich, durchgehender Ladezustand mit Wartezeit, direkter Clash-Abgleich und kompaktere Berechnungsdetails."
  },
  {
      "version": "v1.45.2",
      "releaseType": "patch",
      "date": "2026-12-03",
      "title": "CWL übersichtlicher und Ladephasen sichtbar",
      "description": "CWL: kompakter Desktop, sichtbare Ladephasen und reaktionsfähige Vorschau. Die Form nutzt die letzte abgeschlossene Liga; bereits bekannte Daten werden sinnvoll wiederverwendet."
  },
  {
      "version": "v1.45.1",
      "releaseType": "patch",
      "date": "2026-12-03",
      "title": "Aufstellung und CWL-Form verbessert",
      "description": "CWL: markierte Aufstellung mit direktem Wechselabgleich, Gruppenstand bei den Kriegstagen und übersichtliche Planung. November-CWL-Daten werden bei bestätigter Herkunft berücksichtigt."
  },
  {
      "version": "v1.45.0",
      "releaseType": "minor",
      "date": "2026-12-03",
      "title": "Kompakte CWL-Kriegstage",
      "description": "CWL: Kriegstage und Planung getrennt, Wechsel und Soll-Team direkt erreichbar. Automatische Berechnung korrigiert, vorzeitiger Abschluss verhindert."
  },
  {
      "version": "v1.44.3",
      "releaseType": "patch",
      "date": "2026-12-01",
      "title": "Rathaus-Basis der Formwerte",
      "description": "Mitglieder: Formwerte zeigen die tatsächliche Rathaus-Basis nur bei einem RH-Wechsel. Aufgeklappt sind die gleichwertigen Angriffe je RH sichtbar. Ein Rathauswechsel allein führt nicht mehr zu einem vorläufigen Wert."
  },
  {
      "version": "v1.44.2",
      "releaseType": "patch",
      "date": "2026-12-01",
      "title": "Strategische CWL-Planung korrigiert",
      "description": "Zuverlässigkeit, 8-Sterne-Ziele, historische Angriffe und alle drei Planungsmodi korrigiert. Einheitlicher Gesamtplan und transparenter Datenumfang."
  },
  {
      "version": "v1.44.1",
      "releaseType": "patch",
      "date": "2026-12-01",
      "title": "Formwerte nach Rathaus-Upgrades",
      "description": "Letzte abgeschlossene CWL statt älterer Ersatzdaten; gleichwertige Angriffe innerhalb des gewählten Zeitraums bleiben nach RH-Upgrades gültig. Mobile Sortierauswahl und Navigation bereinigt."
  },
  {
      "version": "v1.44.0",
      "releaseType": "minor",
      "date": "2026-12-01",
      "title": "CWL-Kriegstage als direkte Arbeitsbereiche",
      "description": "Vorbereitung, laufende und beendete Kriege mit phasengerechten Ansichten. Offene Angriffe, Aufstellungsabgleich und Gegner direkt erreichbar; aktuelle Tage auch mobil per Schnellwahl."
  },
  {
      "version": "v1.43.0",
      "releaseType": "minor",
      "date": "2026-11-30",
      "title": "Mitglieder und Kaderplanung neu aufgebaut",
      "description": "Mitglieder als kompakte Vergleichsliste statt Karten. Kaderplanung mit getrennten Schritten für Konfiguration, Teilnahme und Ergebnis; direkter Rückweg und Tagesregeln ohne weiteres Aufklappen."
  },

  {
      "version": "v1.42.0",
      "releaseType": "minor",
      "date": "2026-11-30",
      "title": "Mitglieder und CWL auf Handy und Ultrawide",
      "description": "Mitglieder und Kaderplanung getrennt, kompaktere Spielerkarten, bessere Flächennutzung bis Ultrawide und größere Touchflächen für Kriegstage. Einheitliche Statusfarben und vollständige Spielernamen."
  },

  {
      "version": "v1.41.0",
      "releaseType": "minor",
      "date": "2026-11-28",
      "title": "Einstellungen und Clan & Konto übersichtlicher",
      "description": "Kompaktes Zahnrad und neu gruppiertes Mehr-Menü. Mitgliederabgleich direkt im Mitgliederbereich, Freigaben und Vorschläge im Änderungsverlauf, Sicherungen zentral unter Backup & Import und verbesserte Rücknavigation."
  },

  {
      "version": "v1.40.0",
      "releaseType": "minor",
      "date": "2026-11-28",
      "title": "Clanverwaltung übersichtlicher",
      "description": "Clanverwaltung mit getrennten Bereichen für Handlungsbedarf, Mitgliedsmerkmale und Regeln. Offene Fälle je Spieler, Suche, verständliche Kriterien und dezente Statusfarben; bestehende Entscheidungen bleiben erhalten."
  },

  {
      "version": "v1.39.0",
      "releaseType": "minor",
      "date": "2026-11-27",
      "title": "Goldpass-Verlosungen an einem Ort",
      "description": "CWL- und Grind-Verlosung gemeinsam öffnen, Zielvorlagen vergleichen, Machbarkeit prüfen und unverbindlich testen. Bestehende Regeln und Ziehungen bleiben erhalten."
  },

  {
      "version": "v1.38.0",
      "releaseType": "minor",
      "date": "2026-11-27",
      "title": "Intelligenter CWL-Planer (Beta)",
      "description": "Für alle mit Clash verbundenen Cloud-Clans: drei Leistungsmodi, gemeinsame automatische Aufstellung, Kaderempfehlungen und unverbindliche Ziele für offene Angriffe. Mitgliedervorgaben bleiben geschützt."
  },

  {
      "version": "v1.37.0",
      "releaseType": "minor",
      "date": "2026-11-26",
      "title": "Mitgliederform 2.0",
      "description": "CW-, CWL- und Kombi-Form getrennt sortieren, aktuelle Rathausstufe bevorzugen und berechtigte Zweitclan-Daten berücksichtigen. RH19-Symbol und persönliche Sortierung."
  },

  {
      "version": "v1.36.0",
      "releaseType": "minor",
      "date": "2026-11-26",
      "title": "Mitgliedsmerkmale und faire Grind-Verlosung",
      "description": "Discord zentral pflegen, Mehrfachaccounts zuordnen und optional je Person ein Los vergeben; Grind-Testziehung mit Glücksrad."
  },

  {
      "version": "v1.35.0",
      "releaseType": "minor",
      "date": "2026-11-26",
      "title": "Faire CWL-Goldpass-Verlosung",
      "description": "Drei Losvorlagen, nachvollziehbare Lose je Angriff, unverbindliche Testziehung und ein Glücksrad mit proportionalen Gewinnchancen."
  },

  {
    "version": "v1.34.0",
    "releaseType": "minor",
    "date": "2026-11-25",
    "title": "Grind-Verlosung",
    "description": "Grind-Ziele mit drei Vorlagen festlegen, Spenden und CW/CWL verfolgen, Discord und Abstimmungen markieren und nach Ende einmalig einen Gewinner ziehen; beide Verlosungsarten haben eine Ziehungsanimation."
  },

  {
    "version": "v1.33.0",
    "releaseType": "minor",
    "date": "2026-11-25",
    "title": "Goldpass-Verlosung abschließen",
    "description": "Regeln je Saison dauerhaft speichern, Gewinnchancen prüfen und nach bestätigten CWL-Ergebnissen einmalig offiziell ziehen. Das Ergebnis bleibt mit seinen Nachweisen erhalten."
  },

  {
    "version": "v1.32.0",
    "releaseType": "minor",
    "date": "2026-11-25",
    "title": "Goldpass-Gewinnchancen berechnen",
    "description": "Unter Mehr kannst du die Goldpass-Teilnahme und Gewinnchancen unverbindlich berechnen. Regeln und Ziehung werden noch nicht dauerhaft gespeichert. Der Saisonwechsel läuft serverseitig."
  },

  {
    "version": "v1.31.2",
    "releaseType": "patch",
    "date": "2026-11-25",
    "title": "CWL-Wechsel und normale Clankriege",
    "description": "Der alte Saisonplan bleibt geschützt; ab dem zweiten normalen CW nach der CWL steht auch die Vorbereitung im Plan oben, sofern belegt."
  },

  {
    "version": "v1.31.1",
    "releaseType": "patch",
    "date": "2026-11-25",
    "title": "Beförderungskriterien besser verstehen",
    "description": "Die Clanverwaltung zeigt erfüllte Leistungskriterien und unterscheidet fehlende Daten von noch nicht erreichten Voraussetzungen."
  },

  {
    "version": "v1.31.0",
    "releaseType": "minor",
    "date": "2026-11-24",
    "title": "Offene Clan-Prüfungen gebündelt",
    "description": "Beförderungs-, Rückkehr- und Fehlangriffshinweise je Spieler gemeinsam prüfen, mit belegten offenen CW- und CWL-Fehlangriffen und direkten Nachweislinks."
  },

  {
    "version": "v1.30.1",
    "releaseType": "patch",
    "date": "2026-11-24",
    "title": "Direkt zur letzten CWL-Einsatzübersicht",
    "description": "Zwischen zwei CWLs führt der Archiv-Button direkt zum jüngsten verfügbaren Archiv-Eintrag und dessen Einsatzverteilung."
  },

  {
    "version": "v1.30.0",
    "releaseType": "minor",
    "date": "2026-11-24",
    "title": "Tagesregeln unverbindlich durchrechnen",
    "description": "Im Plan lassen sich AUTO, MUSS und RAUS als Was-wäre-wenn testen. Spielerwechsel, Einsatzzahlen und Konflikte werden gezeigt, ohne Änderungen zu speichern."
  },

  {
    "version": "v1.29.0",
    "releaseType": "minor",
    "date": "2026-11-23",
    "title": "Historische CWL-Einsätze getrennt nach Plan und Clash",
    "description": "Der CWL-Rückblick zeigt geplante und bestätigte Einsatz-Tage getrennt, belegte Sterne und 8★-Ergebnisse mit Datenlücken. Neue Archive sichern damalige Ziele und Fix-/Rotation."
  },

  {
    "version": "v1.28.1",
    "releaseType": "patch",
    "date": "2026-11-22",
    "title": "Neue Cloud-Konten klarer und sicherer",
    "description": "Noch nicht verbundene Konten zeigen keine alten Clan-Zugänge oder Änderungsverläufe. Beim Wechsel werden zuvor geladene Angaben entfernt; die Clan-Eingaben enthalten neutrale Beispiele."
  },

  {
    "version": "v1.28.0",
    "releaseType": "minor",
    "date": "2026-11-22",
    "title": "Vollständige Clan-Backups als Datei",
    "description": "Clanbesitzer können Planung, Kriegsstatistiken und Archive zusammen sichern. Nach einer sicheren Prüfung ist die Wiederherstellung nur in neue, unbenutzte Ersatzclans mit passendem Clash-Tag möglich."
  },

  {
    "version": "v1.27.0",
    "releaseType": "minor",
    "date": "2026-11-18",
    "title": "Verpasste Angriffe in normalen CWs prüfen",
    "description": "Normale Clankriege können fehlende Angriffe jetzt eindeutig belegen. Die Clanführung kann einzelne Fälle prüfen, entschuldigen und Entscheidungen nachvollziehen."
  },

  {
    "version": "v1.26.0",
    "releaseType": "minor",
    "date": "2026-11-17",
    "title": "Bestätigte CWL-Fehlangriffe prüfen",
    "description": "Die Clanverwaltung zeigt belegte verpasste CWL-Angriffe, berücksichtigt Entschuldigungen und weist bei zwei aufeinanderfolgenden Fällen bei Ältesten auf eine manuelle Rangprüfung hin."
  },

  {
    "version": "v1.25.0",
    "releaseType": "minor",
    "date": "2026-11-16",
    "title": "Ranghinweise gezielt prüfen",
    "description": "In der Clanverwaltung stehen offene Beförderungs- und Rückkehrhinweise zuerst. Weitere Spieler und ihre belegten Nachweise lassen sich bei Bedarf anzeigen."
  },

  {
    "version": "v1.24.0",
    "releaseType": "minor",
    "date": "2026-11-15",
    "title": "Zerstörungsprozente in der Spielerform",
    "description": "Bei gleichem Formwert und gleicher Ø-Sterne-Leistung entscheidet der vollständig belegte Ø-Zerstörungswert; die Formdetails zeigen die zugrunde liegenden Prozentdaten."
  },

  {
    "version": "v1.23.3",
    "releaseType": "patch",
    "date": "2026-11-15",
    "title": "Clanwechsel sicherer laden",
    "description": "Beim Wechsel zwischen Clans bleiben andere Daten verborgen. Bei einer unterbrochenen Verbindung gibt es eine klare Fehlermeldung und eine Möglichkeit zum erneuten Laden."
  },

  {
    "version": "v1.23.2",
    "releaseType": "patch",
    "date": "2026-11-15",
    "title": "Spielerform leichter lesen",
    "description": "In Mitglieder steht die Zahl der vergleichbaren Angriffe jetzt ausgeschrieben. 3★-Quote, Zuverlässigkeit und die CW-Vergleichsform sind getrennt; die Spielerhilfe erklärt ihre Herkunft."
  },

  {
    "version": "v1.23.1",
    "releaseType": "patch",
    "date": "2026-11-15",
    "title": "Vorläufige Spielerform bei belegten Fehlangriffen",
    "description": "Auch bei unvollständigen Logs wird aus nachweislichen Fehlangriffen eine Zuverlässigkeit und Spielerform berechnet, klar mit ≈ als vorläufig markiert."
  },

  {
    "version": "v1.23.0",
    "releaseType": "minor",
    "date": "2026-11-15",
    "title": "Einfachere Statistikfilter und getrennte Spielerform",
    "description": "Direkte CW/CWL- und Zeitraumfilter, optional die letzten X Kriege. Gesamtform und CWL-Form sind getrennt; Mitglieder zeigen die letzte CWL oder ausdrücklich gekennzeichnete CW-Form mit Zuverlässigkeit."
  },

  {
    "version": "v1.22.2",
    "releaseType": "patch",
    "date": "2026-11-14",
    "title": "Alte ClashPerk-Logs ohne Angriffsdoppelung nachreichen",
    "description": "Historische ClashPerk-Angriffsnummern werden beim Import sicher und nur mit identischem Angriffsnachweis zugeordnet. Alte Sterne und Kriegsdaten bleiben erhalten."
  },

  {
    "version": "v1.22.1",
    "releaseType": "patch",
    "date": "2026-11-14",
    "title": "ClashPerk-Import und alte CWs sicher korrigiert",
    "description": "Identische API- und ClashPerk-Kriege werden bei vollständigem Angriffsabgleich sicher erkannt. Ältere, tatsächlich beendete Kriege erscheinen mit ehrlicher Datenabdeckung in der Statistik."
  },

  {
    "version": "v1.22.0",
    "releaseType": "minor",
    "date": "2026-11-14",
    "title": "Aktuelles Rathaus mit API-Prüfzeitpunkt",
    "description": "Bei Spielern mit dokumentierten Angriffen lässt sich das aktuelle öffentliche Clash-Profil auf Wunsch abrufen. Aktuelles Rathaus und Clan werden mit Prüfzeitpunkt von der historischen Leistung getrennt."
  },

  {
    "version": "v1.21.0",
    "releaseType": "minor",
    "date": "2026-11-14",
    "title": "Spielerform und mobile Statistik verständlicher",
    "description": "Die Statistik zeigt jetzt die tatsächliche Sortierkennzahl, nur eine Zuverlässigkeitsangabe und kompakte Filter. Weitere Clanbelege eines Spielers können mit bestehender Berechtigung bei Bedarf abgerufen werden."
  },

  {
    "version": "v1.20.0",
    "releaseType": "minor",
    "date": "2026-11-14",
    "title": "Spielerform mit Zuverlässigkeit und Zeitraumfiltern",
    "description": "Die Spielerform zeigt die Leistung samt Stichprobe und belegter Zuverlässigkeit. Die Spielerstatistik lässt sich zusätzlich nach 30, 90, 180 oder 365 Tagen filtern."
  },

  {
    "version": "v1.19.1",
    "releaseType": "patch",
    "date": "2026-11-14",
    "title": "ClashPerk-Daten sicher und übersichtlich abgleichen",
    "description": "API- und ClashPerk-Angriffe werden bei eindeutig verifizierten Doppelmeldungen nur einmal gezählt. Missed-Exporte lassen sich nachreichen. Für unklare Kriegszuordnungen stoppt der Import, statt Ergebnisse zu vermischen."
  },

  {
    "version": "v1.19.0",
    "releaseType": "minor",
    "date": "2026-11-14",
    "title": "Alte CW- und CWL-Kriege aus ClashPerk übernehmen",
    "description": "Originale Excel-Dateien aus Discord direkt prüfen und importieren. Die Vorschau schützt gespeicherte Ergebnisse; Statistiken bleiben beim Clanwechsel richtig zugeordnet."
  },

  {
    "version": "v1.18.1",
    "releaseType": "patch",
    "date": "2026-11-12",
    "title": "CWL-Archiv ohne doppelte Monatseinträge",
    "description": "Gruppentabelle, Kriegstage, Spieler und gespeicherte Einsätze stehen jetzt gemeinsam in einer Saisonkarte. Manuelle Pläne ohne eindeutige Clash-Zuordnung bleiben getrennt."
  },

  {
    "version": "v1.18.0",
    "releaseType": "minor",
    "date": "2026-11-11",
    "title": "Der CWL-Rückblick bleibt im Archiv",
    "description": "Frühere Kriegstage, Gruppentabelle und Spielerleistungen sind jetzt direkt beim archivierten Plan zu sehen. Bekannte Gruppenspiele können nach Saisonende erneut mit Clash abgeglichen werden."
  },

  {
    "version": "v1.17.0",
    "releaseType": "minor",
    "date": "2026-11-11",
    "title": "CWL-Größe und kurze Ligen werden automatisch erkannt",
    "description": "Verknüpfte Clans übernehmen die Kriegsgröße und die Zahl der Kriege aus Clash. Auch fünf Kriege bei sechs Clans werden im Plan und Saisonrückblick richtig behandelt. Offline bleiben eigene Formate möglich."
  },
  {
    "version": "v1.16.72",
    "releaseType": "patch",
    "date": "2026-11-11",
    "title": "Freigaben bei Saisonwechsel sicherer",
    "description": "Alte Browser-Tabs können nach einem CWL-Neustart keine Freigaben oder Vorschläge in den neuen Plan übernehmen. Ein von Clash belegter letzter Kriegstag sperrt außerdem die Freigabe der alten Saison."
  },
  {
    "version": "v1.16.71",
    "releaseType": "patch",
    "date": "2026-11-11",
    "title": "Planfreigabe nur für die aktuelle CWL",
    "description": "Nach einer bestätigten CWL-Pause wird kein abgelaufener Plan mehr zur Freigabe angeboten. Mit der neuen Vorbereitung steht die Freigabe wieder zur Verfügung. Frühere Vorschläge und Planstände bleiben erhalten."
  },
  {
    "version": "v1.16.70",
    "releaseType": "patch",
    "date": "2026-11-11",
    "title": "Nach der CWL direkt zum Archiv",
    "description": "Zwischen den CWLs wird die alte Einsatzübersicht ausgeblendet. Stattdessen führt ein Link zu den gespeicherten Ergebnissen und Aufstellungen. Neue CWLs bleiben schon während der Vorbereitung sichtbar."
  },
  {
    "version": "v1.16.69",
    "date": "2026-11-11",
    "title": "Archiv, Einstellungen und Clanrechte verständlicher",
    "description": "Gruppenergebnisse und ältere CWL-Pläne sind leichter zu unterscheiden. Clanrollen, gemeinsame Sicherungsstände und lokale Backups werden klarer erklärt."
  },
  {
    "version": "v1.16.68",
    "date": "2026-11-11",
    "title": "Vergleiche und Kriegsverlauf klarer erklärt",
    "description": "Statistiken zeigen verständlicher, welche Angriffe zählen. Kalenderwochen, leere Auswertungen und erfasste Sterne sind eindeutig beschriftet."
  },
  {
    "version": "v1.16.67",
    "date": "2026-11-11",
    "title": "Einsätze und Mitglieder verständlicher bedienen",
    "description": "Klarere Filter, Einsatzziele und Hinweise zum Datenstand. Tagesregeln lassen sich deutlicher öffnen und schließen; die Planung bleibt unverändert."
  },
  {
    "version": "v1.16.66",
    "date": "2026-11-11",
    "title": "Neuer Update-Verlauf: Was hat sich verändert?",
    "description": "Ein neuer Verlauf zeigt alle dokumentierten Updates mit Veröffentlichungsdatum. Frühere Entwicklungsstände sind getrennt erklärt. Die Hinweise zum neuesten Update bleiben in den Einstellungen."
  },
  {
    "version": "v1.16.65",
    "date": "2026-11-11",
    "title": "Clanverwaltung: Vorschläge leichter verstehen und prüfen",
    "description": "Hinweise zu Clanrängen sind leichter verständlich. Vorschläge lassen sich als geprüft markieren, ausblenden und wieder anzeigen – ohne Änderungen im Spiel."
  },
  {
    "version": "v1.16.64",
    "date": "2026-11-11",
    "title": "Statistiken klarer erklärt",
    "description": "Spielerform und Statistiküberblick verwenden kürzere, verständlichere Begriffe. Hinweise zur Aussagekraft weniger Angriffe bleiben erhalten."
  },
  {
    "version": "v1.16.63",
    "date": "2026-11-11",
    "title": "Ruhigerer App-Start ohne unnötiges Flackern",
    "description": "Beim Öffnen einer gespeicherten Cloud-Anmeldung erscheint zuerst der richtige Clan. Gleichbleibende Live-Kriegsdaten lassen Listen und Scrollposition in Ruhe."
  },
  {
    "version": "v1.16.62",
    "date": "2026-11-11",
    "title": "Beide Angriffe im normalen Clankrieg sichtbar",
    "description": "Beim normalen Clankrieg stehen der erste und zweite Angriff gemeinsam unter dem jeweiligen Spieler."
  },
  {
    "version": "v1.16.61",
    "date": "2026-11-11",
    "title": "Aktueller Clankrieg im Mittelpunkt, letzte CWL im Rückblick",
    "description": "Sobald ein normaler Clankrieg läuft, steht er oben. Die letzte CWL bleibt als aufklappbarer Rückblick erhalten; die nächste Cloud-CWL wird nach gesicherter Archivierung vorbereitet."
  },
  {
    "version": "v1.16.60",
    "date": "2026-11-11",
    "title": "CWL-Abschluss: doppelte Archive verhindert"
  },
  {
    "version": "v1.16.59",
    "date": "2026-11-11",
    "title": "CWL-Ergebnisse und normale Clankriege auf der Planseite",
    "description": "Abgeschlossene CWLs bleiben auf der Planseite nachvollziehbar. Zwischen den Ligen erscheinen dort die normalen Clankriege."
  },
  {
    "version": "v1.16.58",
    "date": "2026-11-10",
    "title": "Hinweise der Clanverwaltung abhaken oder ausblenden",
    "description": "Berechtigte Clanbesitzer können einen Prüfhinweis als erledigt markieren oder bewusst ausblenden. Spielränge werden nicht automatisch geändert."
  },
  {
    "version": "v1.16.57",
    "date": "2026-11-10",
    "title": "Treue zum Clan bei Beförderungsvorschlägen berücksichtigen",
    "description": "Belegte Clanzeit und Spenden können einen manuellen Hinweis auf mögliche Beförderungen geben. Unbekannte Zeit bleibt unbekannt."
  },
  {
    "version": "v1.16.56",
    "date": "2026-11-10",
    "title": "Kriterien für Beförderungsvorschläge selbst festlegen",
    "description": "Der Clanbesitzer kann Mindestzeit, Anzahl erfolgreicher Angriffe und die nötige 3-Sterne-Quote für Vorschläge anpassen."
  },
  {
    "version": "v1.16.55",
    "date": "2026-11-10",
    "title": "Spenden und frühere Clanränge als zusätzliche Hinweise"
  },
  {
    "version": "v1.16.54",
    "date": "2026-11-10",
    "title": "Clanzugehörigkeit nur aus bestätigten Clanlisten ableiten"
  },
  {
    "version": "v1.16.53",
    "date": "2026-11-10",
    "title": "Erste Übersicht für Clanränge und Prüfhinweise"
  },
  {
    "version": "v1.16.52",
    "date": "2026-11-09",
    "title": "Offene Einsatzziele und Filter zuverlässiger anzeigen",
    "description": "Einsatzziele wie 3 von 4 werden korrekt als offen erkannt. Filter lassen sich kombinieren und einzeln entfernen."
  },
  {
    "version": "v1.16.51",
    "date": "2026-11-09",
    "title": "Einsatzfilter deutlich vereinfacht"
  },
  {
    "version": "v1.16.50",
    "date": "2026-11-09",
    "title": "Einsätze nach Rotation, Ziel und 8-Sterne-Status filtern",
    "description": "Rotierende Spieler, offene oder erreichte Einsatzziele und der 8-Sterne-Status lassen sich gezielt anzeigen."
  },
  {
    "version": "v1.16.49",
    "date": "2026-11-09",
    "title": "Ältere bestätigte verpasste Angriffe wieder aufrufbar"
  },
  {
    "version": "v1.16.48",
    "date": "2026-11-09",
    "title": "Vergangene Einsätze vor einer Spielerpause richtig berücksichtigen"
  },
  {
    "version": "v1.16.47",
    "date": "2026-11-09",
    "title": "Spielerpausen nur nach bestätigter Entscheidung übernehmen",
    "description": "Eine Pause nach bestätigten verpassten Angriffen erfordert eine bewusste Entscheidung des Clanbesitzers."
  },
  {
    "version": "v1.16.46",
    "date": "2026-11-09",
    "title": "Entscheidungen zu verpassten Angriffen nachvollziehbar speichern"
  },
  {
    "version": "v1.16.45",
    "date": "2026-11-09",
    "title": "Verpasste Angriffe vor einer Entscheidung prüfen"
  },
  {
    "version": "v1.16.44",
    "date": "2026-11-09",
    "title": "An offene Angriffe kurz vor Kriegsende erinnern",
    "description": "Im laufenden Krieg erinnert die App an noch offene Angriffe in der letzten Stunde, ohne sie vorzeitig als verpasst zu werten."
  },
  {
    "version": "v1.16.43",
    "date": "2026-11-09",
    "title": "Einsatzfortschritt aus echten Angriffen statt nur Kriegstagen"
  },
  {
    "version": "v1.16.42",
    "date": "2026-11-09",
    "title": "Gold-Design als Standard für neue Nutzer",
    "description": "Neue Nutzer starten im Gold-Design. Bereits gewählte Farbschemata bleiben erhalten."
  },
  {
    "version": "v1.16.41",
    "date": "2026-11-09",
    "title": "Einzahl und Mehrzahl bei Kriegen und Angriffen verbessert"
  },
  {
    "version": "v1.16.40",
    "date": "2026-11-09",
    "title": "Klarer anzeigen, welche Kriege bereits ausgewertet sind"
  },
  {
    "version": "v1.16.39",
    "date": "2026-11-09",
    "title": "Spielernamen in der Statistik richtig sortieren"
  },
  {
    "version": "v1.16.38",
    "date": "2026-11-09",
    "title": "Hilfe für Einsatzplanung und Mitglieder aktualisiert"
  },
  {
    "version": "v1.16.37",
    "date": "2026-11-09",
    "title": "Installationsanleitung verständlicher gemacht"
  },
  {
    "version": "v1.16.36",
    "date": "2026-11-09",
    "title": "Aktuelle Spielernamen in allen Statistiken anzeigen"
  },
  {
    "version": "v1.16.35",
    "date": "2026-11-08",
    "title": "Statistik nach tatsächlich abgeschlossenen Kriegen filtern"
  },
  {
    "version": "v1.16.34",
    "date": "2026-11-08",
    "title": "Spieler ohne gespeicherte Angriffe weiterhin anzeigen"
  },
  {
    "version": "v1.16.33",
    "date": "2026-11-08",
    "title": "Datumsangaben in Statistiken besser lesbar",
    "description": "In Diagrammen erscheinen verständliche Tages-, Wochen- und Monatsangaben statt schwer lesbarer Kurzformate."
  },
  {
    "version": "v1.16.32",
    "date": "2026-11-08",
    "title": "Geöffnete Statistikdetails bei Updates beibehalten"
  },
  {
    "version": "v1.16.31",
    "date": "2026-11-08",
    "title": "Mitgliederliste springt bei Updates nicht mehr weg"
  },
  {
    "version": "v1.16.30",
    "date": "2026-11-08",
    "title": "Mitgliedersuche und Spielerdetails am Handy verbessert"
  },
  {
    "version": "v1.16.29",
    "date": "2026-11-08",
    "title": "Spielertage deutlicher auf- und zuklappen"
  },
  {
    "version": "v1.16.28",
    "date": "2026-11-08",
    "title": "Kriegsverlauf auf Smartphones besser lesen"
  },
  {
    "version": "v1.16.27",
    "date": "2026-11-08",
    "title": "Spielerwerte beim Vergleich eindeutig zuordnen"
  },
  {
    "version": "v1.16.26",
    "date": "2026-11-08",
    "title": "Spielerform auf kleinen Bildschirmen verbessert"
  },
  {
    "version": "v1.16.25",
    "date": "2026-11-08",
    "title": "Alle Statistikbereiche am Handy leichter erreichbar"
  },
  {
    "version": "v1.16.24",
    "date": "2026-11-08",
    "title": "Zusatzinformationen in der Statistik bei Bedarf anzeigen"
  },
  {
    "version": "v1.16.23",
    "date": "2026-11-08",
    "title": "Offene Statistikdetails beim Aktualisieren erhalten"
  },
  {
    "version": "v1.16.22",
    "date": "2026-11-07",
    "title": "Statistikübersicht verständlicher und stabiler"
  },
  {
    "version": "v1.16.21",
    "date": "2026-11-07",
    "title": "Verpasste CWL-Angriffe nur mit sicherem Nachweis zählen"
  },
  {
    "version": "v1.16.20",
    "date": "2026-11-07",
    "title": "Rathausvergleiche nach Kriegsart trennen"
  },
  {
    "version": "v1.16.19",
    "date": "2026-11-07",
    "title": "Tagesregeln bleiben beim Aktualisieren bedienbar"
  },
  {
    "version": "v1.16.18",
    "date": "2026-11-07",
    "title": "Spieler im Clash-Chat korrekt erwähnen",
    "description": "Der Text zum Aufstellungswechsel lässt sich so kopieren, dass Erwähnungen im Clash-Chat erkannt werden."
  },
  {
    "version": "v1.16.17",
    "date": "2026-11-07",
    "title": "Aufstellungswechsel auch nach dem Tausch kopieren"
  },
  {
    "version": "v1.16.16",
    "date": "2026-11-07",
    "title": "3-Sterne-Quote und Sortierung der Mitglieder verbessert"
  },
  {
    "version": "v1.16.15",
    "date": "2026-11-06",
    "title": "Spielerduelle und Vergleiche übersichtlicher"
  },
  {
    "version": "v1.16.14",
    "date": "2026-11-06",
    "title": "Spielerdetails unter Einsätze wieder erreichbar"
  },
  {
    "version": "v1.16.13",
    "date": "2026-11-06",
    "title": "Kriegsverlauf zeigt echte Abstände und Datenlücken"
  },
  {
    "version": "v1.16.12",
    "date": "2026-11-06",
    "title": "Spielerform mit aussagekräftigerer Sortierung"
  },
  {
    "version": "v1.16.11",
    "date": "2026-11-06",
    "title": "Status der automatischen Kriegsdatenerfassung sichtbar"
  },
  {
    "version": "v1.16.10",
    "date": "2026-11-06",
    "title": "CWL-Ansicht am Handy verbessert"
  },
  {
    "version": "v1.16.9",
    "date": "2026-11-06",
    "title": "Kompaktere Übersichten und Freigaben auf Mobilgeräten"
  },
  {
    "version": "v1.16.8",
    "date": "2026-11-06",
    "title": "Trefferquote und Oberflächen verständlicher"
  },
  {
    "version": "v1.16.7",
    "date": "2026-11-06",
    "title": "Freigaben und Vorschläge zurückhaltender anzeigen"
  },
  {
    "version": "v1.16.6",
    "date": "2026-11-06",
    "title": "Aufstellungswechsel in einem übersichtlichen Dialog"
  },
  {
    "version": "v1.16.5",
    "date": "2026-11-06",
    "title": "Einladungen können erneut kopiert werden"
  },
  {
    "version": "v1.16.4",
    "date": "2026-11-06",
    "title": "Aufstellungswechsel und 8-Sterne-Fortschritt klarer"
  },
  {
    "version": "v1.16.3",
    "date": "2026-11-06",
    "title": "Gewohnte CWL-Aufstellung wiederhergestellt"
  },
  {
    "version": "v1.16.2",
    "date": "2026-11-06",
    "title": "Doppelte Teamlisten aus dem CWL-Plan entfernt"
  },
  {
    "version": "v1.16.1",
    "date": "2026-11-06",
    "title": "CWL-Aufstellungen mit Einsatz- und Medaillenübersicht"
  },
  {
    "version": "v1.16.0",
    "date": "2026-11-06",
    "title": "Neuer Statistikbereich mit eigenen Auswertungen",
    "description": "Statistiken sind in getrennte, klar benannte Bereiche gegliedert – mit eigenständigen Zeiträumen und Vergleichen."
  },
  {
    "version": "v1.15.9",
    "date": "2026-11-06",
    "title": "Beendete Clankriege automatisch für Statistiken erfassen",
    "description": "Abgeschlossene Kriege können für spätere Auswertungen übernommen werden; unvollständige Daten bleiben als solche gekennzeichnet."
  },
  {
    "version": "v1.15.8",
    "date": "2026-11-06",
    "title": "CWL-Daten, Spielerduelle und Entwicklung im Vergleich"
  },
  {
    "version": "v1.15.7",
    "date": "2026-11-05",
    "title": "Statistik und Einsatzübersicht einfacher bedienen"
  },
  {
    "version": "v1.15.6",
    "date": "2026-11-05",
    "title": "Faire Tageswechsel ohne Unterbrechung"
  },
  {
    "version": "v1.15.5",
    "date": "2026-11-05",
    "title": "Statistiken und Datenherkunft besser erklären"
  },
  {
    "version": "v1.15.4",
    "date": "2026-11-05",
    "title": "Einsatzverteilung auf dem Handy verbessert"
  },
  {
    "version": "v1.15.3",
    "date": "2026-11-05",
    "title": "Aktuelle Spielerform mit passenden Vergleichswerten"
  },
  {
    "version": "v1.15.2",
    "date": "2026-11-05",
    "title": "Verpasste Angriffe klarer einordnen"
  },
  {
    "version": "v1.15.1",
    "date": "2026-11-05",
    "title": "Zurück-Navigation auf dem Handy verbessert"
  },
  {
    "version": "v1.15.0",
    "date": "2026-11-05",
    "title": "8-Sterne-Ziel für CWL-Medaillen erkennbar",
    "description": "Der Fortschritt zu acht Sternen für die reguläre CWL-Ligabelohnung ist im Plan sichtbar."
  },
  {
    "version": "v1.14.8",
    "date": "2026-11-05",
    "title": "Bedienflächen auf Smartphones vergrößert"
  },
  {
    "version": "v1.14.7",
    "date": "2026-11-05",
    "title": "Einstellungen und Installationshilfe verbessert"
  },
  {
    "version": "v1.14.6",
    "date": "2026-11-04",
    "title": "Einheitliches App-Logo und Link-Vorschaubild"
  },
  {
    "version": "v1.14.5",
    "date": "2026-11-04",
    "title": "App-Installation leichter finden"
  },
  {
    "version": "v1.14.4",
    "date": "2026-11-04",
    "title": "Android-App öffnet wieder den gemeinsamen Planer"
  },
  {
    "version": "v1.14.3",
    "date": "2026-11-04",
    "title": "Scrollposition beim Cloud-Abgleich erhalten"
  },
  {
    "version": "v1.14.2",
    "date": "2026-11-04",
    "title": "Flüssigeres Scrollen bei langen Listen"
  },
  {
    "version": "v1.14.1",
    "date": "2026-11-04",
    "title": "Geöffnete Bereiche bei Live-Updates behalten"
  },
  {
    "version": "v1.14.0",
    "date": "2026-11-04",
    "title": "Neues Menü Mehr mit eigenen Unterseiten",
    "description": "Unter Mehr führen eigene Seiten zu Konto, Regeln, Archiven und Hilfe – auf dem Handy ohne lange Einstellungslisten."
  },
  {
    "version": "v1.13.0",
    "date": "2026-11-04",
    "title": "CWL-Archiv bleibt bei Aktualisierung geöffnet"
  },
  {
    "version": "v1.12.0",
    "date": "2026-11-04",
    "title": "Live-CWL im Plan und eigene Aufstellungen im Archiv",
    "description": "Die laufende CWL ist direkt im Plan zu finden; vergangene Aufstellungen liegen im Archiv."
  },
  {
    "version": "v1.11.0",
    "date": "2026-11-04",
    "title": "Vergangene CWL-Gruppen dauerhaft speichern",
    "description": "CWL-Gruppen und Resultate bleiben auch nach Ende der Liga abrufbar."
  },
  {
    "version": "v1.10.0",
    "date": "2026-11-04",
    "title": "CWL-Gruppe mit Tabelle und einzelnen Runden",
    "description": "Gruppentabelle, einzelne Runden und Gegner lassen sich innerhalb einer CWL ansehen."
  },
  {
    "version": "v1.9.0",
    "date": "2026-11-04",
    "title": "Eigene Seiten für aktuelle und vergangene CWLs"
  },
  {
    "version": "v1.8.2",
    "date": "2026-11-04",
    "title": "CWL-Abgleich und Bedienung am Handy verbessert"
  },
  {
    "version": "v1.8.1",
    "date": "2026-11-03",
    "title": "Aufstellungen und Spielerwechsel in der CWL"
  },
  {
    "version": "v1.8.0",
    "date": "2026-11-03",
    "title": "CWL-Informationen übersichtlich dargestellt"
  },
  {
    "version": "v1.7.0",
    "date": "2026-11-03",
    "title": "Planer einfacher zu bedienen"
  },
  {
    "version": "v1.6.0",
    "date": "2026-11-03",
    "title": "CWL planen und auf bevorstehende Tage vorbereiten",
    "description": "Vorbereitung, Einsatzverteilung und Planung für die bevorstehende CWL wurden ausgebaut."
  },
  {
    "version": "v1.5.2",
    "date": "2026-11-03",
    "title": "Clanwechsel und Kopfbereich verbessert"
  },
  {
    "version": "v1.5.1",
    "date": "2026-11-03",
    "title": "Schneller zwischen Clans wechseln"
  },
  {
    "version": "v1.5.0",
    "date": "2026-11-03",
    "title": "Navigation passt sich an Handy und Desktop an"
  },
  {
    "version": "v1.4.9",
    "date": "2026-11-02",
    "title": "Kleine Darstellungsverbesserungen"
  },
  {
    "version": "v1.4.8",
    "date": "2026-11-02",
    "title": "Mitglieder- und Statistikansichten verbessert"
  },
  {
    "version": "v1.4.7",
    "date": "2026-11-02",
    "title": "Planfreigabe nachgebessert"
  },
  {
    "version": "v1.4.6",
    "date": "2026-11-02",
    "title": "Pläne freigeben und Änderungen vorschlagen",
    "description": "Besitzer können Pläne freigeben. Vizes können Änderungen zur Prüfung vorschlagen."
  },
  {
    "version": "v1.4.5",
    "date": "2026-11-02",
    "title": "Bedienung des Planers verbessert"
  },
  {
    "version": "v1.4.4",
    "date": "2026-11-02",
    "title": "Mitglieder und Statistiken erweitert"
  },
  {
    "version": "v1.4.3",
    "date": "2026-11-02",
    "title": "CWL-Daten und Mitgliederabgleich verbessert"
  },
  {
    "version": "v1.4.2",
    "date": "2026-11-01",
    "title": "Einladungen vereinfacht"
  },
  {
    "version": "v1.4.1",
    "date": "2026-11-01",
    "title": "Mitgliederverwaltung erweitert"
  },
  {
    "version": "v1.4.0",
    "date": "2026-11-01",
    "title": "Neue Oberfläche und Statistikfunktionen"
  },
  {
    "version": "v1.3.9",
    "date": "2026-11-01",
    "title": "Statistik und Navigation verbessert"
  },
  {
    "version": "v1.3.8",
    "date": "2026-11-01",
    "title": "Allgemeine Verbesserungen"
  },
  {
    "version": "v1.3.7",
    "date": "2026-10-31",
    "title": "Einstellungen über das Zahnrad erreichbar"
  },
  {
    "version": "v1.3.6",
    "date": "2026-10-31",
    "title": "Probleme beim Mitgliederabgleich in Safari behoben"
  },
  {
    "version": "v1.3.5",
    "date": "2026-10-31",
    "title": "Clanübersicht, Statistik und Mitgliederabgleich verbessert"
  },
  {
    "version": "v1.3.4",
    "date": "2026-10-31",
    "title": "CWL-Statistik nach vollständigen Saisons filtern"
  },
  {
    "version": "v1.3.3",
    "date": "2026-10-31",
    "title": "Fehler beim Import alter Statistiken behoben"
  },
  {
    "version": "v1.3.2",
    "date": "2026-10-31",
    "title": "Verpasste Angriffe nachtragen und sicher abmelden"
  },
  {
    "version": "v1.3.1",
    "date": "2026-10-31",
    "title": "Frühere verpasste Angriffe erfassen"
  },
  {
    "version": "v1.3.0",
    "date": "2026-10-31",
    "title": "Eigener Statistikbereich mit historischen Kriegen",
    "description": "Abgeschlossene Kriege und frühere Angriffe können in einem eigenen Statistikbereich ausgewertet werden."
  },
  {
    "version": "v1.2.2",
    "date": "2026-10-31",
    "title": "CWL-Angriffe kompakter anzeigen"
  },
  {
    "version": "v1.2.1",
    "date": "2026-10-31",
    "title": "Aktueller Kriegsstand und Clanwappen sichtbar"
  },
  {
    "version": "v1.2.0",
    "date": "2026-10-31",
    "title": "Gemeinsamer Cloud-Planer mit CWL-Livedaten",
    "description": "Der gemeinsame Online-Planer erhielt den ersten offiziellen Cloud-Stand und optionale aktuelle CWL-Daten."
  },
  {
    "version": "v1.0.1",
    "date": "2026-10-30",
    "title": "Erste Fehlerkorrekturen im lokalen Planer"
  },
  {
    "version": "v1.0.0",
    "date": "2026-10-29",
    "title": "Erste regulär versionierte Planer-Grundlage"
  }
];

export const earlyMilestones = [
  {
    "version": "v1",
    "title": "Erster CWL-Planer als Prototyp"
  },
  {
    "version": "v2",
    "title": "Bessere Darstellung auf iPhones"
  },
  {
    "version": "v3",
    "title": "Tagesansicht und gesamten Plan kopieren"
  },
  {
    "version": "v4",
    "title": "Mehrere Clanprofile, Mitgliederlisten und Sicherungen"
  },
  {
    "version": "v5",
    "title": "Mitglieder importieren und Verfügbarkeit festlegen"
  },
  {
    "version": "v6",
    "title": "Mehrere Mitglieder gemeinsam bearbeiten"
  },
  {
    "version": "v7",
    "title": "Hilfe, Rathausstufen und Sortierung"
  },
  {
    "version": "v8",
    "title": "3-Sterne-Einstufungen und Tagesziele"
  },
  {
    "version": "v9",
    "title": "Live-CWL, vergangene Ergebnisse und Archive"
  },
  {
    "version": "v9.1",
    "title": "Kompaktere Ansichten und Mitgliederbedienung"
  },
  {
    "version": "v9.2",
    "title": "Eigene Dialoge und erstes Cyberpunk-Design"
  },
  {
    "version": "v9.3",
    "title": "Helles Cyberpunk-Design und flüssigere Bedienung"
  },
  {
    "version": "v9.4–v9.4.2",
    "title": "Lesbarkeit und Darstellung verfeinert"
  },
  {
    "version": "v9.6.0",
    "title": "Größeres Update für Planung, Archiv und mobile Nutzung"
  },
  {
    "version": "v9.6.1",
    "title": "Korrektur für die iPhone-Installation"
  }
];

export function groupReleasesByDate(items = releaseHistory){
 const groups=[];
 for(const item of items){
  let current=groups.at(-1);
  if(!current||current.date!==item.date){current={date:item.date,items:[]};groups.push(current)}
  current.items.push(item);
 }
 return groups;
}
