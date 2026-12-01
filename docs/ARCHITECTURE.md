# Architektur

Die Ausgangsversion bestand aus sechs manuell gepflegten HTML-Seiten, einem Bootstrap-Stylesheet mit projektspezifischen Ergänzungen, zwei Browser-Skripten und einer JSON-Datei für die Galerie. Header und Footer waren mehrfach hinterlegt. Rechtsinhalte waren auf der Startseite als Modals verfügbar. Das Anmeldeformular war eingebettet. Der Workflow lieferte das Repository-Verzeichnis aus.

Der neue Build nutzt Node.js und ein gemeinsames HTML-Layout. Die Architektur bleibt für GitHub Pages statisch. Ein zusätzlicher Static Site Generator hätte bei der geringen Seitenzahl eine weitere Vorlagensprache und Konfiguration hinzugefügt. Die fachliche Veranstaltungslogik liegt in `scripts/events.mjs` und ist unabhängig vom HTTP-Server und Browser testbar.

- `src/data/` enthält Vereins- und Inhaltsdaten. Pro Veranstaltung gibt es eine JSON-Datei.
- `scripts/build.mjs` erzeugt Listen, Detailseiten, Rechtsseiten, Kalenderdateien, robots.txt und Sitemap.
- `scripts/layout.mjs` liefert die gemeinsamen Navigationen, Metadaten, Breadcrumbs und strukturierten Daten.
- `scripts/assets.mjs` erzeugt responsive WebP-Größen, Icon-Dateien und die soziale Standardvorschau aus vorhandenen Originalen.
- `src/assets/` enthält die Gestaltung und progressive Browserfunktionen. Navigation, Inhalte, Kontakt- und Bildlinks stehen bereits im HTML.
- `dist/` ist das einzige Pages-Artefakt. Die GitHub-Actions-Umgebung erhält Schreibrecht für Pages und OIDC nur im Deployment-Job.

Zeitabhängige Einträge verwenden Europe/Berlin. Die tägliche Veröffentlichung aktualisiert die statische Zuordnung zum Archiv und die Freigabe der Anmeldelinks. Der frühere Iftar-Pfad enthält einen Link zur neuen Detailseite und verweist per Canonical dorthin. Alte Rechtsfragmente werden mit JavaScript auf die Rechtsseiten weitergeleitet.

Im Browser gibt es keine Einbindung externer Fonts, Bibliotheken, Karten oder Formulare. Analysewerkzeuge sind Entwicklungsabhängigkeiten. GitHub-Pages-HTTP-Sicherheitsheader sind über diese Dateien nicht frei konfigurierbar.
