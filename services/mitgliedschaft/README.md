# Onlineantrag aktivieren

Der Formularservice gehört zum Google-Konto e.v.kalem@gmail.com. Er verwendet dessen Versandkontingent und sendet den ausgefüllten PDF-Antrag in einer Nachricht an das Vereinspostfach mit Blindkopie an die bestätigte Adresse. Es gibt keine automatische Aufnahme oder Kontobelastung.

1. Im Vereinskonto ein eigenständiges Google-Apps-Script-Projekt anlegen. Code.gs und die HTML-Datei Form mit dem Inhalt dieses Verzeichnisses übernehmen.
2. Unter „Bereitstellen“ eine Web-App erstellen, als ausführendes Konto den Eigentümer und als Zugriff die öffentliche Zielgruppe wählen. Die notwendigen Google-Berechtigungen im Vereinskonto freigeben. Die Besitzprüfung im Code bindet den Versand an das Vereinskonto.
3. Die endgültige HTTPS-Adresse mit der Endung /exec in src/data/site.json unter membershipEndpoint eintragen. Im Vereinsnamen vor der Aktivierung die einfache elektronische Unterzeichnung akzeptieren, die tatsächlichen Datenschutzhinweise prüfen und einen Probeantrag mit einer eigenen zweiten E-Mail-Adresse durchführen. Vereinskopie und Mitgliedskopie einschließlich PDF kontrollieren.
4. Website neu bauen. Für den Mitgliedsantrag ist der öffentliche Online-Endpunkt erforderlich.

Die Unterschrift besteht aus bewusst eingegebenem Namen, bestätigter Erklärung, E-Mail-Code, Zeitstempel, Textfassung und Antragsnummer. Die PDF enthält keine qualifizierte elektronische Signatur. Der Verein bewahrt die empfangenen Anträge nach seinen festgelegten Fristen auf. Codes laufen nach zehn Minuten ab. Skript-Cache und Versandquote sind begrenzt.

Das Vereinsformular enthält keine Gläubiger-ID. Der Onlineantrag fragt deshalb nach dem Wunsch, ein separates SEPA-Mandat zu erhalten. Vor einem vollständigen elektronischen Einzugsverfahren Gläubiger-ID, bankseitige Akzeptanz und Mandatstext bestätigen lassen.
