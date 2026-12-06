# Tests

## Unit-Tests

`tests/unit/lib.test.mjs` testet die reine Logik aus `lib.js` (IDs/slugify, HTML-Escaping,
Foto-Prüfung, Mengen addieren, Suche, QR-Links/Scanner, Zuschnitt nach Freistellung).
`tests/unit/runde2.test.mjs`: Einheiten, Schrittweite ±50, Pfad/Unterbehälter/Zyklen, eindeutige
IDs für Unterbehälter, MHD (Schnellwahl, Status, Sommerzeit), Datumserkennung aus OCR-Text,
GS1-Verfallsdatum (AI 17, ersatzweise Mindesthaltbarkeit AI 15) aus DataMatrix-Rohtext, Klammer-Schreibweise und Digital Link.
`tests/unit/runde3.test.mjs`: Liste "läuft bald ab" (Filter 3/7 Tage, Sortierung, Monats-/Jahreswechsel,
Sommerzeit, Texte "heute"/"in 3 Tagen"), Umzugsziel aus gescanntem QR-Code (fremde Links, eigener und
unbekannter Behälter werden abgelehnt).
Paket Übungsmodus/Icons/Einführung: `tests/unit/icons.test.mjs` (125 Namen → Icon, Komposita, Plural,
Fehltreffer wie "Bleistift" ≠ Ei, Datenprüfung der Icons), `tests/unit/uebung.test.mjs` (Übungs-Datenschicht:
Beispieldaten gültig, set/merge/update/delete, increment, Batch atomar, Abfragen, Listener, Persistenz,
voller Speicher), `tests/unit/tutorial.test.mjs` (Schritte, Zustand, Bedingungen),
`tests/unit/uebung-links.test.mjs` (Übungs-QR-Links, Scan echter/Übungs-Codes).
Paket Schutz: `tests/unit/schutz.test.mjs` (Anmelde-Mails pro Gerät: 60 s Abstand, 3/Stunde, 5/Tag;
Formatprüfung der Adresse; Rücksprung-Adresse nur mit `c`/`n`; QR-Bogen höchstens 500 Behälter;
Übungs-Grenzen 60 Behälter / 400 Artikel / 20 Fotos / 2 Mio. Zeichen, alles-oder-nichts, Stand über der Grenze bleibt änderbar).
Paket Ziel: `tests/unit/ziel.test.mjs` (46 Tests: Ziel erreicht, Prüfung Selbst/Zyklus/schon dort,
Auswahl, Vererbung über Kisten und Unterbehälter, ungültige/gelöschte Ziele, Umzugskisten erkennen,
ähnliche Namen, Vorschläge aus gleichem Namen und aus der Kategorie mit vielen Fällen – eindeutig,
mehrdeutig, Boxen/Kisten ausgeschlossen, kurze Wörter nur am Wortanfang –, Beispieldaten der Übung,
Vorauswahl im Verschieben-Dialog, gekürzter Pfad, Auspacken-Gruppen).
Braucht nur Node.js (getestet mit v16.16.0), kein Java, kein Netz:

```sh
npm install
npm test
```

## Firestore-Regeln-Tests

Die Datei `tests/rules/rules.test.mjs` prüft `firestore.rules` gegen den lokalen
Firestore-Emulator (Zugriff nur für Mitglieder, Validierung von Namen/Menge/Einheit/Foto,
gültige IDs, `increment`, Collection-Group-Suche, Verschieben per Batch; Runde 2: `type`/`parent`
am Behälter, Behälter löschen, `mhd` am Artikel, neue Einheiten, Umzug mehrerer Artikel per Batch).

`tests/rules/lock.test.mjs` prüft das optionale Artikel-Feld `icon` (Muster `^[a-z0-9-]{1,40}$`), die
Owner-Rolle (`role == "owner"` im eigenen members-Dokument, nur in der Konsole setzbar) und die Sperre über
`settings/lock`: Bei `locked == true` dürfen nur Owner unter `containers/**` schreiben, Lesen bleibt für
alle Mitglieder erlaubt. Mitglieder dürfen ihr eigenes members-Dokument lesen (für role/name), fremde
und die Liste nicht; members bleibt für alle unschreibbar. Ein Batch-Test mit 8 verschobenen Artikeln
(16 Schreibvorgänge) zeigt, dass wiederholte `get()`/`exists()` auf dasselbe Dokument nur einmal gegen
das Limit von 20 pro Batch zählen (nur im Emulator geprüft).

`tests/rules/besucher.test.mjs` (Paket Schutz): sechs Arten von Besuchern – nicht angemeldet, Konto mit
unbestätigter Adresse, bestätigt aber nicht in members, anonym, fremdes Konto mit Mitglieds- bzw. Owner-Adresse
ohne Bestätigung – lesen nichts (Behälter, Artikel, Listen, Collection-Group, members, settings/lock, unbekannte
Sammlungen) und schreiben nichts (auch keine Freischaltung, keine Sperre, keine eigenen Sammlungen).

`tests/rules/ziel.test.mjs` (Paket Ziel): optionales `target` an Behältern und Artikeln (String, 1–100
Zeichen, ohne "/"; beim Behälter nicht die eigene ID), setzen/entfernen per merge, update, deleteField und
Batch; ungültige Werte abgelehnt; Nicht-Mitglieder und (bei Sperre) Nicht-Owner dürfen kein Ziel setzen.

`tests/rules/schreibrechte.test.mjs` (Paket Schreibrechte): ohne `write` nur lesen, nur `write === true`
zählt, Sperre gilt auch mit Schreibrecht, Owner schreibt immer; Owner listet/liest `members` und ändert bei
Nicht-Ownern nur `write` (bool) – kein role/name, kein Anlegen/Löschen, keine Owner-Einträge; Mitglieder und
Fremde können Schreibrechte weder ändern noch auflisten.

### Voraussetzungen

- Node.js 16 oder neuer (getestet mit v16.16.0), danach einmal `npm install`.
- Java 11 oder neuer für den Firestore-Emulator (getestet mit Eclipse Temurin 17 JRE).
  Eine portable JRE/JDK genügt, sie muss nur beim Aufruf im `PATH` stehen.
  Sie braucht das Modul `jdk.httpserver` (`java --list-modules`); abgespeckte Laufzeiten, die andere
  Programme mitbringen, fehlt es oft – dann bricht der Emulator mit `NoClassDefFoundError:
  com/sun/net/httpserver/HttpHandler` ab.
- Die Versionen sind auf Node 16 abgestimmt und fest eingetragen:
  `firebase-tools@12.9.1`, `firebase@9.23.0`, `@firebase/rules-unit-testing@2.0.7`.
  Der Eintrag `overrides.universal-analytics = 0.5.3` in `package.json` ist nötig, weil
  `universal-analytics@0.5.4` ein reines ESM-`uuid` zieht, an dem `firebase-tools@12` abstürzt.
  Neuere `firebase-tools`-Versionen (ab 13) brauchen Node 18+, ab 14 auch Java 21.

### Starten

```sh
npm run test:rules
```

Mit portabler Java (Git Bash), Pfad anpassen:

```sh
export JAVA_HOME="/c/pfad/zu/jdk-17-jre"
export PATH="$JAVA_HOME/bin:$PATH"
npm run test:rules
```

PowerShell:

```powershell
$env:JAVA_HOME = "C:\pfad\zu\jdk-17-jre"; $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
npm run test:rules
```

Das Script startet den Emulator (Port 8080, siehe `firebase.json`), führt die Mocha-Tests aus
und beendet den Emulator wieder.

### Hinweis: demo-Projekt

Die Tests laufen mit der Projekt-ID `demo-kraft-inventar`. Projekt-IDs mit `demo-`-Präfix
sind für Firebase garantiert offline: Es wird kein echtes Projekt angesprochen, es braucht
kein `firebase login`, und es wird nichts deployt. Die Warnung „You are not currently
authenticated“ beim Start kann ignoriert werden. Testnutzer verwenden nur Platzhalter-Adressen
(`@example.com`).

## Browser-Smoke-Tests (Playwright)

`tests/e2e/smoke.mjs` startet einen lokalen Webserver und öffnet die App in Edge/Chrome (headless,
`playwright-core` – kein Browser-Download, benutzt den installierten Edge bzw. Chrome; anderer Pfad
über `E2E_BROWSER_PATH`, Fenster sichtbar mit `E2E_HEADED=1`). Firebase wird komplett durch
In-Memory-Fakes ersetzt (`tests/e2e/fake-firebase/`), Anfragen an Google/Firebase werden blockiert
und als Fehler gewertet. Geprüft: Übersicht und Suche, +/− per increment ohne Foto, Rückgängig,
Menge addieren, Verschieben, XSS, keine CSP-Verletzungen, QR lokal, Handy-Layout (360 px, Knöpfe ≥ 44 px),
Doppeltipp, ungültige Links; Runde 2 (Tests 10–16): Einheiten/±50, Hierarchie (oberste Ebene, Pfad,
Unterbehälter, "liegt in" ohne Kreise), Behälter löschen nur wenn leer + Rückgängig, Leiste unten
und "zuletzt geöffnet", Umzugsmodus + Rückgängig, MHD (Schnellwahl, Kalender, entfernen,
Kamera mit gefälschter Texterkennung bzw. gefälschtem BarcodeDetector – immer mit Bestätigung);
Tests 17–18: Auto-Anlegen nur über Links von aussen, Löschen auf anderem Gerät, "Alle" beachtet den
Filter, Dialoge liegen über der Leiste unten.
Runde 3: Test 19 Liste "läuft bald ab" (3/7 Tage, Sortierung, Pfad, XSS, 360 px, Antippen öffnet und
markiert, nur eine Artikel-Abfrage – der Fake zählt `getDocs` in `window.__queries`); Test 20 Umzugsziel
per QR-Code mit gefälschtem `BarcodeDetector` und gefälschter Kamera (`captureStream` eines Canvas):
fremder Code, eigener und unbekannter Behälter abgelehnt (nichts angelegt), Escape schliesst nur den
Scanner, gültiges Ziel wird ausgewählt und verschoben.
Firebase wird seit Runde 2 aus `vendor/firebase-10.14.1/` geladen; die Tests ersetzen genau diese
Dateien durch die Fakes, jede Anfrage an gstatic.com gilt als Fehler.

`tests/e2e/features.mjs` (läuft mit `npm run test:e2e` nach smoke.mjs; einzeln:
`node tests/e2e/features.mjs <filter>`): F1–F2 Icon-Vorschlag, Wahl im Raster, Anzeige-Reihenfolge,
Icons in Suche/Ablaufliste, 360 px; F3–F4 Übungsmodus ohne Anmeldung (Firebase wird nicht ausgeführt,
keine Anfragen an Google), Speichern in localStorage, Zurücksetzen, Beenden, Übungs-QR-Codes, echter
Code im Übungsmodus → nur Hinweis; F6b Owner schaltet Schreibrechte (nur `write` geschrieben), F6c Mitglied
ohne Schreibrecht: Knöpfe ohne Hinweis ausgeblendet, Freigabe/Entzug wirkt live; F5–F6 Sperre als Nicht-Owner (alles ausgeblendet, keine Schreibzugriffe)
und als Owner (sperren/entsperren mit Bestätigung, Name statt Adresse); F7–F8 Einführung komplett
durchgespielt (13 Schritte, 360 px), Hinweis einmalig, Escape; F9 Abmelden löscht Übungsdaten,
Kopfzeile bei 360 px.
Paket Schutz: F10 Übungs-Grenzen (Meldung mit "Übung zurücksetzen"), Foto in der Übung klein (≤ 320 px,
≤ 60 KB) ohne Freistellung und ohne Anfragen an fremde Server, kein preconnect; F11 Anmeldeseite
(Formatprüfung, Bot-Falle, neutrale Meldung, Rücksprung-Adresse, Abkühlzeit, Stundenlimit nach Neuladen,
Tageslimit von Firebase mit gefälschtem `auth/quota-exceeded`); F12 eingebettet in fremde Seite → nichts
bedienbar (index.html und qr.html), überlange `?c=`, QR-Bogen mit 1000 Behältern im Link → 500.

`tests/e2e/ziel.mjs` (Paket Ziel, läuft mit `npm run test:e2e` nach features.mjs): Z1 Behälter-Ziel im
Bearbeiten-Dialog (ohne sich selbst/Unterbehälter, Vererbung in den Unterbehälter, "liegt in" = Ziel
entfernt das Ziel, Name mit HTML), Z2 Artikel-Ziel in den Details (eigenes/geerbtes, Rückgängig,
Entfernen), Z3 Mehrfachauswahl "Ziel" (ein Batch), Z4 Vorschläge (kursiv, nie gespeichert, genau eine
Artikel-Abfrage, nach Neuladen keine; Auspacken-Ansicht; normaler Behälter wie bisher ohne Abfrage),
Z5 Verschieben mit Vorauswahl (einzeln, mehrere, Vorschlag), Ankunft entfernt das Ziel, Rückgängig,
Z6 Sperre, Z7 Übungsmodus, Z8 360 px (kein Scrollen, Knöpfe ≥ 44 px), Z9 Umpacken behält geerbtes
Ziel, Umbenennen lässt das Ziel stehen, Speichern ohne Änderung schreibt nichts.

```sh
npm run test:e2e
```

Optional, lädt ca. 56 MB aus dem Netz: prüft, ob die echte Freistellungs-Bibliothek unter der
Content-Security-Policy aus `index.html` funktioniert:

```sh
npm run test:e2e:cutout
```

Optional, lädt ca. 4 MB von cdn.jsdelivr.net: prüft, ob die Texterkennung fürs MHD (`ocr.js`,
tesseract.js 7.0.0) unter der CSP aus `index.html` läuft und aus einem gezeichneten Etikett
"MHD 12.03.27" das richtige Datum vorschlägt (mit `--ohne-unsafe-eval` auch ohne 'unsafe-eval'):

```sh
npm run test:e2e:ocr
```

Optional, lädt reCAPTCHA von www.google.com/www.gstatic.com (kein Firebase-Projekt: Projekt `demo-…`,
ungültiger Platzhalter-Schlüssel, Anfragen an *.googleapis.com blockiert): würde App Check mit dem selbst
gehosteten Firebase unter der CSP laufen? Prüft die CSP aus `index.html` einmal unverändert (muss reCAPTCHA
blockieren) und einmal mit `script-src` + `https://www.google.com https://www.gstatic.com` (keine Verletzung):

```sh
npm run test:e2e:appcheck
```
