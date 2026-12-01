# KALEM e.V. – Vereinswebsite

Vereinswebsite für Kultur Miteinander Erleben in Gifhorn. Node.js erzeugt HTML und optimiert Bilder mit Sharp. CSS und JavaScript laufen ohne Framework im Browser. GitHub Pages liefert die statischen Dateien unter https://kalem-ev.de/ aus.

## Lokal arbeiten

Node.js 22 ab Version 22.12 und npm werden benötigt.

```sh
npm ci
npm run build
npm start
```

Die Vorschau läuft unter http://127.0.0.1:8080. Nach Inhaltsänderungen erneut bauen. Für eine Prüfung zu einem anderen Zeitpunkt kann die Umgebungsvariable `KALEM_BUILD_DATE` auf einen ISO-Zeitpunkt mit Zeitzone gesetzt werden.

```sh
npm run lint
npm test
npx playwright install chromium
npm run test:browser
```

Die statischen Tests brauchen einen vorherigen Build. Für die Browserprüfung muss der lokale Port 8080 frei sein.

## Wo Änderungen hingehören

| Inhalt | Datei oder Ordner |
| --- | --- |
| Vereinsdaten, Domain, Sprache und Navigation | `src/data/site.json` |
| Vereinsgeschichte und Aktivitäten | `src/data/about.json`, `src/data/activities.json` |
| Veranstaltungen, Berichte und Veranstaltungsalben | Je eine JSON-Datei unter `src/data/events/` |
| Projekte und ihre Fotoalben | `src/data/projects.json` |
| Partner, Sponsoren und Förderer | `src/data/partners.json` |
| Rechtliche Texte | `src/content/` |
| Originalbilder und Logos | `images/` |
| Farben, Schrift und Abstände | CSS-Variablen in `src/assets/site.css` |
| Gemeinsames Layout und SEO | `scripts/layout.mjs`, `scripts/build.mjs` |
| Pflegeroutinen, Vorlagen und offene Punkte | `docs/` |

Neue oder historische Veranstaltungen werden gleich erfasst. Eine Vorlage kopieren, die Felder ausfüllen und den Build starten. Der Build übernimmt Datum, Archivierung, Filter, Seiten und Sitemap. Änderungen an einer bestehenden Veranstaltung erfolgen in derselben Datei. Ändert sich nach Veröffentlichung der URL-Slug oder das Jahr, muss die bisherige URL als Weiterleitung erhalten bleiben.

Für eine Galerie die freigegebenen Bilddateien unter `images/` ablegen und ihre Pfade in `gallery` (Veranstaltung) oder `images` (Projekt) eintragen. Projekt- und Partnerdateien sind Listen. Neue Einträge darin anlegen und Partner bei Bedarf über Veranstaltungs-ID oder Projekt-Slug zuordnen. Das vollständige Logo liegt unter `images/logo.png`, die Bildmarke unter `images/favicon.png`. Bei einem Dateinamenwechsel auch die Verweise im Build aktualisieren.

Für Veranstaltungssuchergebnisse kann die jeweilige Veranstaltungsdatei `seoTitle` und `seoDescription` enthalten. Statische Seiten beziehen ihre Metadaten aus dem Build. Derzeit gibt es eine vollständige deutsche Ausgabe. Weitere Sprachen benötigen eigene vollständige Texte, eigene URLs und erst dann zugehörige `hreflang`-Verweise. Die Seitensprache wird zentral gesetzt.

## GitHub Pages

Pull Requests bauen und testen die Website. GitHub Actions veröffentlicht aus `main` nach Pushes, bei manuellem Start auf `main` und täglich nach Zeitplan. Nur `dist/` wird als Pages-Artefakt hochgeladen. Die Pages-Quelle muss auf **GitHub Actions** stehen. Die Domain bleibt `kalem-ev.de`.

Wenn ein Build ein fehlendes Bild meldet, Dateiname und Groß-/Kleinschreibung kontrollieren. Für falsche Termine zuerst ISO-Datum, lokale Uhrzeit und den Zeitpunkt des letzten erfolgreichen Builds prüfen. Wenn eine Seite in der Vorschau fehlt, den Build erneut ausführen und die erzeugte URL prüfen.

[Anleitung zur Inhaltspflege](docs/CONTENT-GUIDE.md) · [Architektur](docs/ARCHITECTURE.md) · [Offene Punkte](docs/TODO.md) · [Änderungen](docs/CHANGELOG.md) · [Testbericht](docs/TEST-REPORT.md)
