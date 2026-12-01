# Testbericht vom 1. Dezember 2026

## Build und Funktion

- Syntaxprüfung und Produktionsbuild erfolgreich. Die Ausgabe enthält 24 HTML-Seiten.
- 7 Node-Tests erfolgreich. Geprüft wurden Zeitumstellung, Fristen, Mehrtagestermine, Absagen, Verschiebungen, Sortierung, fehlerhafte Veranstaltungsdaten, der ICS-Kalender sowie alle erzeugten Seiten, internen Links und Assets. Sitemap, robots.txt, Canonicals, strukturierte JSON-LD-Daten und alle 15 Satzungsabschnitte wurden ebenfalls geprüft.
- 10 Playwright-Tests in Chromium erfolgreich. 16 repräsentative Seiten wurden bei jeweils 320, 375, 390, 768, 1024, 1440 und 1920 Pixeln auf horizontales Scrollen und JavaScript-Fehler geprüft. Weitere Prüfungen umfassten mobile Navigation, Suche, Filter, Tastatursteuerung, Fotoansicht, Fokusrückgabe und Zugriff ohne JavaScript.
- Axe meldete auf sechs repräsentativen Seiten keine Verstöße unter den getesteten WCAG-A/AA-Regeln. Eine vollständige manuelle Barrierefreiheitsprüfung steht aus.
- Alle 11 unterschiedlichen externen HTTPS-Ziele der Build-Ausgabe antworteten am Testtag mit HTTP 200. Das ursprüngliche Iftar-Formular war erreichbar und zeigte den Anmeldeschluss 31. Januar 2027. Es wurde keine Anmeldung abgesendet.
- Zeitversetzte Produktionsbuilds haben die geschlossene Iftar-Anmeldung ab dem 1. Februar und die Archivierung ohne ICS-Datei ab dem 20. Februar bestätigt.
- npm audit für die im Projekt verbleibenden Entwicklungsabhängigkeiten meldete null bekannte Schwachstellen. Die ausgelieferte Seite lädt keine fremden JavaScript-Bibliotheken.
- Der lokale Workflow-Entwurf erzeugt nur aus `main` ein Pages-Artefakt. Eine produktive Veröffentlichung war nicht Teil des Tests.

## Lighthouse

Lokale mobile Labormessung mit Lighthouse 12.8.2 und Chromium. Werte auf ganze Punkte, LCP auf Hundertstelsekunden gerundet.

| Seite | Performance | Barrierefreiheit | Best Practices | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Startseite | 100 | 100 | 100 | 100 | 1,88 s | 0 |
| Iftar 2027 | 100 | 100 | 100 | 100 | 1,08 s | 0 |
| Coding-Kurse mit Galerie | 100 | 100 | 100 | 100 | 1,13 s | 0 |

Im ersten mobilen Lauf lag der CLS auf der Startseite bei 0,308. Ursache war das verspätete Einklappen der Navigation. Nach der Korrektur lag er bei 0. Die Labormessung enthält keine realen Nutzungsdaten. INP und die Leistung der veröffentlichten Domain wurden nicht gemessen.
