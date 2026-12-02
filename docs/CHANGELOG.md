# Änderungen

- 2. Dezember 2026: Supabase-Veranstaltungsportal mit rollenbasiertem Zugriff, geschützten Medien, Papierkorb, öffentlicher Detailansicht und wiederholbarem Altbestandsimport ergänzt. Die Umschaltung auf den Datenbankbestand erfolgt nach dem Import über die Repository-Variable `KALEM_CMS_PRIMARY`.

- 2. Dezember 2026: Sprachwahl auf jeder Seite, englische und türkische Seitenadressen, lokalisierte Suche und Galerie. Die Entwicklerhandbücher auf Deutsch, Englisch und Türkisch beschreiben Inhaltspflege, Übersetzung, Formularbetrieb, Tests und Veröffentlichung.

- Sechs separat gepflegte HTML-Seiten in statische Vorlagen und zentrale Daten überführt. Die bisherigen Haupt-URLs bleiben erreichbar. Der alte Iftar-Pfad führt zur neuen Detailseite.
- Startseite, Aktivitäten, Vereinsleben und Kontakt neu gestaltet. Veranstaltungsübersicht, Archiv, Projekte, Partner, Mitmachen, eigenständige Rechtsseiten und 404-Seite ergänzt.
- Drei datierte Einträge aus dem bisherigen Iftar- und Projektbestand übernommen, darunter der Iftar 2027 mit Originalformular und drei zugeordneten Sponsoren.
- Sechs dokumentierte Projekte und deren zuvor eingebundene Galerien übernommen. Originalbilder bleiben im Repository.
- Zentral erzeugte SEO-Metadaten, Sitemap, robots.txt, WebP-Bilder, Vorschaubild, Favicon-Satz sowie Tastaturfunktionen ergänzt.
- Alte Bootstrap-CSS-Datei, Skripte und Galerie-JSON aus dem bisherigen Einstieg entfernt. Layout, Projekt- und Veranstaltungsdaten sowie Browserfunktionen haben neue gemeinsame Quellen.
- Einzelnen Pages-Workflow auf Build und Prüfung umgestellt. Nur die Ausgabedateien werden veröffentlicht. Pull Requests testen die Website, der Produktionseinstieg bleibt auf `main`.
