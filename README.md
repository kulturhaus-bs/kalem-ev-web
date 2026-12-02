# KALEM e.V. – Entwicklerhandbuch

## Veranstaltungsportal mit Supabase

Die Verwaltung liegt unter `/admin/`. Im [Einrichtungshandbuch](docs/SUPABASE.md) findest du den kostenlosen Projektstart, Rechte, Einladungen, den Import des Altbestands, GitHub Pages sowie Sicherung und Wiederherstellung. Prüfe neue Backend-Änderungen mit `npm test` und den Anmeldeablauf mit `npm run test:browser`.

[Deutsch](README.md) · [English](README.en.md) · [Türkçe](README.tr.md)

## 1. Vom ersten Klonen zur Vorschau

Die Website besteht aus statischen HTML-Seiten. Du bearbeitest Texte und Bilder im Repository. Node.js erzeugt daraus einen Ordner namens `dist`. Der lokale Server zeigt dessen Inhalt. Installiere Git und Node.js 22 (mindestens 22.12) mit npm. Öffne PowerShell oder ein Terminal und führe die Befehle einzeln aus.

```sh
git clone https://github.com/kulturhaus-bs/kalem-ev-web.git
cd kalem-ev-web
git status
node --version
npm ci
npm run build
npm start
```

Öffne http://127.0.0.1:8080/ im Browser. Mit Strg+C beendest du die Vorschau. Wenn du bereits einen Checkout hast, beginne mit `git status` in dessen Ordner. `npm ci` installiert die im Lockfile festgehaltenen Versionen. Baue nach jeder Änderung erneut, auch nach CSS-Änderungen. Ein neues Terminal kann bauen, während der Server läuft.

## 2. Die richtige Quelldatei finden
| Änderung | Einstieg |
| --- | --- |
| Adresse, Telefon, E-Mail, WhatsApp, Instagram, Kartenlink, Hauptmenü, Domain | `src/data/site.json` |
| Vereinsgeschichte, Angebote, Projekte, Partner | `src/data/{about,activities,projects,partners}.json` |
| Spendenkonto, PayPal | `src/data/donations.json` |
| Startseite, Seitenfolge, Veranstaltungsdetails, Sitemap | `scripts/build.mjs` |
| Kopf- und Fußzeile, Social-Media-Vorschau, Seitentitel | `scripts/layout.mjs` |
| Farben, Schrift, Abstände, Mobilansicht, Druck | `src/assets/site.css` |
| Menü, Suche, Filter, Fotodialog, Teilen | `src/assets/site.mjs` |
| Satzung, Impressum, Datenschutz | `src/content/` |

## 3. Eine Veranstaltung hinzufügen, ändern oder archivieren

1. Kopiere `docs/templates/veranstaltung.json` nach `src/data/events/`. Benenne die Datei etwa `kulturabend-2027.json`. Öffne sie im Texteditor. JSON braucht doppelte Anführungszeichen. Nach dem letzten Feld steht kein Komma.

2. Setze eine eindeutige `id`, einen stabilen `slug`, `title`, `description`, `startDate` (JJJJ-MM-TT) und `category`. Kategorien und Statuswerte stehen in `scripts/events.mjs`. Der Slug bildet mit dem Jahr die öffentliche Adresse. Für Änderungen denselben Datensatz bearbeiten. Bei einem URL-Wechsel die alte Adresse als Weiterleitung erhalten.

3. Ergänze bei Bedarf Uhrzeit (HH:MM), Ort, Bild, Anmeldelink und Anmeldeschluss. Für einen Rückblick `report` und `gallery` ergänzen. Der Build ordnet den Termin anhand der Berliner Zeit ein. Prüfe Liste, Detailseite, Archiv und gegebenenfalls den Kalenderdownload. Für Einladungen mit `directLink` nur die Einladung selbst prüfen. Sie bleibt aus Menü, Suche und Sitemap ausgeschlossen.

## 4. Bilder, Galerien und Partner

Lege ein freigegebenes Original unter `images/` ab. Verwende den exakten Pfad einschließlich Großschreibung. Das erste Gebäudefoto wird über `buildingPhoto` im Build gewählt. Das Logo liegt in `images/logo.png`, das Favicon in `images/favicon.png`. Sharp erzeugt die Webvarianten anhand der referenzierten Originale. Prüfe auf dem Handy, ob das Motiv erkennbar ist.

Für Projekte `docs/templates/projekt.json` als Beispiel für einen neuen Listeneintrag verwenden. `images` bestimmt die Reihenfolge. Bei Veranstaltungen entsprechen `galleryAlt` und `galleryCaptions` derselben Reihenfolge wie `gallery`. Bei Partnern Logo und Website im Partnerdatensatz pflegen. `eventOnly` und die zugeordneten Veranstaltungs-IDs für einladungsspezifische Partner erhalten.

## 5. Spenden und Mitgliedsantrag

Für eine neue Spendenverbindung Empfänger, IBAN, BIC, Bank und PayPal-Link in `donations.json` prüfen. Startseite und Spendenseite verwenden dieselbe Komponente aus `scripts/membership.mjs`. Nach dem Build auf beiden Seiten Zeichen für Zeichen mit den bestätigten Bankdaten vergleichen und den PayPal-Empfänger vor einer Zahlung prüfen.

Die Druckansicht wird in `scripts/membership.mjs` erstellt. Das Word-Original liegt in `src/downloads/`. Der Onlineantrag läuft separat in Google Apps Script. Übertrage `services/mitgliedschaft/Code.gs` und `Form.html` in das Vereinsprojekt. Für eine Aktualisierung unter „Bereitstellungen verwalten“ eine neue Version derselben Web-App bereitstellen. Die öffentliche URL endet auf `/exec` und steht als `membershipEndpoint` in `site.json`. Ein leerer Wert blendet den Onlineknopf aus.

Mit einer eigenen zweiten E-Mail-Adresse testen. Link ohne Google-Anmeldung öffnen, Code bestätigen, Antrag absenden, PDF im Vereinspostfach und in der Mitgliedskopie prüfen. Der eingegebene Name dokumentiert die einfache elektronische Unterzeichnung. Die SEPA-Auswahl fordert ein Mandat an. Versandberechtigungen im Vereinskonto verwalten. Details siehe [Formularservice](services/mitgliedschaft/README.md).

## 6. Übersetzungen und neue Seiten

Deutsch nutzt die bisherigen Adressen. Englisch beginnt mit `/en/`, Türkisch mit `/tr/`. Der Sprachschalter öffnet die aktuelle Seite in der anderen Sprache. Bilder, Dateien, Zahlungslinks und externe Dienste werden gemeinsam genutzt. Für neue Texte zuerst die deutsche Quelle ändern und bauen. Wenn eine Übersetzung fehlt, nennt `dist/missing-translations.json` die exakten Schlüssel. Ergänze für jeden Schlüssel beide Werte in `src/data/translations.json` und baue erneut.

```json
"Mitglied werden": {
  "en": "Become a member",
  "tr": "Üye olun"
}
```

Das Beispiel ist ein Eintrag im vorhandenen JSON-Objekt. Namen und Kontodaten exakt beibehalten. Bei einem neuen Seitentyp einen `page(...)`-Aufruf in `scripts/build.mjs` ergänzen, Titel und Beschreibung setzen und die Seite über einen passenden Link erreichbar machen. Dynamische Bedienelemente in `site.mjs` separat in allen Sprachen testen. Bei Satzungsänderungen Absatz-IDs und Querverweise prüfen. Fachtexte vor Veröffentlichung sprachlich prüfen lassen.

## 7. Prüfen, veröffentlichen und eine Änderung zurücknehmen

```sh
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Lint kontrolliert die JavaScript-Syntax. Die statischen Tests lesen den letzten Build. Playwright öffnet einen echten Browser und prüft unter anderem Mobilnavigation, Filter und Barrierefreiheit. Prüfe eine geänderte Ansicht auch selbst per Tastatur und in allen drei Sprachen. Für zeitabhängige Fälle in PowerShell vor dem Build z. B. `$env:KALEM_BUILD_DATE='2027-02-20T12:00:00+01:00'` setzen. Danach mit `Remove-Item Env:KALEM_BUILD_DATE` zurücksetzen.

Erstelle zu Beginn einer Änderung einen Branch. Nach dem Test zeigt `git diff` die Änderungen. Das Beispiel nimmt nur die angegebene Datei auf. Weitere bearbeitete Dateien ausdrücklich hinzufügen.

```sh
git switch -c update/contact
git diff
git add src/data/site.json
git diff --staged
git commit -m "Update contact details"
git push -u origin HEAD
```

Auf GitHub einen Pull Request nach `main` öffnen und die Prüfungen unter Actions ansehen. Der Merge nach `main` startet die Veröffentlichung. In Settings → Pages muss GitHub Actions ausgewählt sein. `.github/workflows/static.yml` baut auch täglich und auf manuellen Start. Nach erfolgreichem Deploy die geänderte Live-Adresse öffnen. Für eine veröffentlichte fehlerhafte Änderung in einem neuen Branch `git revert <commit>` verwenden, testen und einen Pull Request öffnen.

## 8. Fehler finden und dieses Handbuch pflegen

- **Alte Seite sichtbar?** Im richtigen Repository erneut bauen, lokale URL prüfen und neu laden. Bei der Live-Seite den letzten erfolgreichen Deploy und dessen Commit prüfen.

- **Fehlendes Bild oder ungültiges JSON?** Erste Fehlermeldung im Terminal lesen. Pfad, Großschreibung, Kommas und Anführungszeichen kontrollieren. Für unbekannte Felder eine bestehende Veranstaltung derselben Art vergleichen.

- **Anmeldung geschlossen?** Start, Ende, Status und Anmeldefrist im Datensatz sowie den Zeitpunkt des letzten Builds prüfen. **Onlineantrag liefert einen Google-Fehler?** Die bereitgestellte Version muss `doGet` und die HTML-Datei `Form` enthalten. Zugriff abgemeldet testen.

- **Eine Pflegeanleitung ändert sich?** Aktualisiere die zugehörigen Abschnitte aller drei README-Dateien im selben Pull Request. Passe Beispiele, Befehle und Soll-Ergebnisse gemeinsam an. Bei neuen Funktionen auch Tests und [Änderungsprotokoll](docs/CHANGELOG.md) ergänzen. Weitere Projektunterlagen: [Inhaltspflege](docs/CONTENT-GUIDE.md), [Architektur](docs/ARCHITECTURE.md), [offene Punkte](docs/TODO.md), [Testbericht](docs/TEST-REPORT.md).

## 9. Drei typische Änderungen Schritt für Schritt

**Einen Menüpunkt ergänzen.** Öffne `src/data/site.json`. Unter `navigation` ist jeder Eintrag ein Paar aus internem Pfad und sichtbarer Beschriftung. Füge z. B. `["/projekte/", "Projekte"]` an der gewünschten Position ein. Die Seite muss bereits existieren. Ergänze bei Bedarf den Text im Übersetzungskatalog. Prüfe danach den Link im Desktopmenü, im geöffneten Handymenü und mit der Tabulatortaste. Die Links in der Fußzeile findest du separat in `scripts/layout.mjs`.

**Die Startseite umgestalten.** Suche im Build nach `page('/'`. Die Reihenfolge der dort zusammengesetzten Abschnitte ist die Lesereihenfolge. Ändere einen Abschnitt und prüfe seine Überschrift im Kontext. Passe Farben und Abstände über die Variablen in `:root` in `site.css` an. Für Änderungen nur am Einstiegsbereich verwende die vorhandenen Klassen `.hero` und `.hero-grid`. Kontrolliere mindestens 320 und 1440 Pixel Breite sowie das umbrechende Türkisch.

**Eine Galerie nachtragen.** Lege die Fotos unter `images/` ab. Öffne den vorhandenen Veranstaltungseintrag und ergänze etwa `"gallery": ["images/kulturabend/gruppenfoto.jpg"]` und `"galleryAlt": ["Teilnehmende am gemeinsamen Tisch"]`. Die Beispieldatei musst du durch dein eigenes Bild ersetzen. Baue erneut, öffne das Bild, wechsle per Pfeiltasten zum nächsten und schließe die Ansicht mit Escape. Der Fokus soll zum angeklickten Bild zurückkehren.
