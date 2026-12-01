# Inhalte pflegen

1. Einen Arbeitsbranch anlegen und eine passende Datei aus [den Vorlagen](templates/) öffnen.
2. Nur bestätigte Angaben übernehmen. Optionale Felder können ganz entfallen.
3. Ortszeit in Gifhorn verwenden. Daten als `JJJJ-MM-TT`, Uhrzeiten als `HH:MM` schreiben.
4. Fotos über ihren Repository-Pfad eintragen. Nur freigegebene Motive und sachliche Bildbeschreibungen verwenden.
5. Lokal bauen, die Seite im Browser prüfen und einen Pull Request öffnen.

**Termin oder Rückblick.** Die Datei gehört nach `src/data/events/`. Die Kombination aus Veranstaltungsjahr und Slug muss eindeutig sein. Wiederkehrende Einzeltermine können denselben Slug in verschiedenen Jahren verwenden, brauchen aber jeweils eine eigene ID. Einen Textbericht über `report` ergänzen. Absätze werden durch eine Leerzeile getrennt. Für Absagen `status: "abgesagt"`, für Verschiebungen ohne neuen Termin `status: "verschoben"` eintragen. Sobald ein Ersatztermin bestätigt ist, Datum und Status aktualisieren und ggf. die alte URL sichern.

**Anmeldung.** Nur die freigegebene HTTPS-Adresse verwenden. `registrationDeadline` gilt bis Tagesende, sofern keine `registrationDeadlineTime` angegeben ist. Die statische Veröffentlichung aktualisiert den Status beim nächsten erfolgreichen Build. Bei kurzfristigen Änderungen den Pages-Workflow auf dem produktiven Branch manuell starten, sobald der geprüfte Inhalt dort liegt.

**Fotoalbum.** Bilder in der gewünschten Reihenfolge in `gallery` oder `images` angeben. Bereits veröffentlichte Originale bleiben im Repository. Neue Vereinsfotos brauchen vor ihrer Aufnahme in öffentliche Daten eine bestätigte Freigabe.

**Angebote, Projekte und Partner.** Den passenden Eintrag in der jeweiligen JSON-Liste ergänzen. Partnerkategorien sind `Kooperationspartner`, `Veranstaltungspartner`, `Sponsor` und `Förderer`. Die Verknüpfungen nutzen Veranstaltungs-IDs und Projekt-Slugs. Aktuelle Angebots- und Projektstatus erst nach Bestätigung ergänzen.

**Adresse und Kontakt.** Die zentralen Daten in `src/data/site.json` bearbeiten. Bei Anschriftsänderungen auch Satzung und rechtsverbindliche Angaben intern prüfen lassen.
