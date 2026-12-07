# KALEM-Veranstaltungsportal in Betrieb nehmen

## 1. Projekt und kostenlose Nutzung

Öffne [das Vereinsprojekt](https://supabase.com/dashboard/project/icvuybjcwixvemlyuvpt). Verwende die Organisation im Free-Tarif. Für einen Neubeginn unter **New project** eine Free-Organisation, einen Standort und ein eigenes Datenbankpasswort auswählen. Speichere das Passwort im Passwortmanager des Vereins. Der Publishable Key aus **Connect** ist für die Website bestimmt. Der persönliche CLI-Zugriff, der Datenbankzugang und der serverseitige Schlüssel gehören in den Passwortmanager. Der Build akzeptiert für das Frontend ausschließlich einen Publishable Key.

GitHub Pages liefert weiterhin HTML aus. Die Datenbank beantwortet öffentliche Anfragen mit ihren RLS-Regeln. Der Browser eines angemeldeten Redakteurs sendet zusätzlich dessen Supabase-Session. Zwei Edge Functions prüfen den Benutzer anhand seines Auth-Tokens. Die Rolle kommt aus der Datenbank. Die Admin-Seite ist eine öffentliche Anmeldemaske. Inhalte und Änderungen sind durch das Backend geschützt.

Der Free-Tarif umfasst begrenzten Speicher und Datenverkehr. Bei Inaktivität können Projekte pausieren. Die vorhandenen statischen Seiten können dann weiterhin angezeigt werden. Dynamische Veranstaltungen benötigen das Backend. Kontrolliere die Auslastung unter **Usage**. [Aktuelle Grenzen](https://supabase.com/pricing)

## 2. Authentifizierung im Dashboard

1. **Authentication → Sign In / Providers** öffnen, E-Mail und Passwort aktivieren und **Allow new users to sign up** deaktivieren. Anonyme Anmeldung ebenfalls ausgeschaltet lassen.
2. Unter **URL Configuration** die Site URL auf `https://kalem-ev.de` und die zulässige Rücksprungadresse auf `https://kalem-ev.de/admin/` setzen. Für Entwicklung eine zusätzliche exakte URL eines Testprojekts zulassen.
3. Unter **Rate Limits** die Anmelde-, Wiederherstellungs- und Mail-Limits prüfen. Auf öffentlich erreichbaren Projekten die Supabase-Limits beibehalten oder verschärfen. Wiederholte Anmeldeversuche dürfen keine zusätzlichen Rechte verleihen.
4. Für Einladungen und Passwort-Reset an Vereinsmitglieder unter **Authentication → Email → SMTP** einen eigenen SMTP-Absender konfigurieren und an ein eigenes Testpostfach senden. Der eingebaute Versand ist beschränkt. Zugangsdaten ausschließlich im Dashboard pflegen. Die Kosten hängen vom gewählten Mailanbieter ab. [Supabase-E-Mail-Versand](https://supabase.com/docs/guides/auth/auth-smtp)

## 3. Datenbank, Storage und Edge Functions bereitstellen

In PowerShell im geklonten Repository arbeiten. Die Supabase CLI fragt die nötigen Anmeldedaten lokal ab. Prüfe bei jedem Dialog die Projekt-ID. Eine separate Testinstanz vor dem produktiven Einsatz ist besonders für Rollen- und Mailtests sinnvoll.

```powershell
npm ci
npx supabase login
npx supabase link --project-ref icvuybjcwixvemlyuvpt
npx.cmd supabase db push --remote --dry-run
npx.cmd supabase db push --remote
npx supabase functions deploy manage-users
npx supabase functions deploy upload-event-media
```

Die versionierten SQL-Dateien unter `supabase/migrations/` erzeugen Tabellen, Indizes, Rollenregeln, Protokollierung und den privaten Bucket `event-media`. Prüfe im Dashboard, dass der Bucket als **Private** angezeigt wird. Für das Frontend müssen Data API und die API-Freigabe des Schemas `public` aktiv sein. Die Funktionen verwenden die von Supabase bereitgestellten Projektvariablen im Serverkontext. Die JWT-Prüfung innerhalb jeder Funktion verwendet `auth.getUser(token)`. Vor dem Öffnen des Portals beide Funktionen bereitstellen. Die Storage-Regeln verweigern direkte Browser-Uploads.

## 4. Ersten Administrator anlegen

Lege in **Authentication → Users → Add user** die Adresse `e.v.kalem@gmail.com` mit einem neuen, individuell vergebenen Passwort an. Bestätige die Kontoinhaberschaft und kopiere die Benutzer-UUID aus dem Dashboard. Vergleiche Adresse und UUID vor dem Ausführen des folgenden SQL im **SQL Editor**. Ersetze genau den UUID-Platzhalter. Die Abfrage legt nur ein fehlendes Profil für die angegebene Adresse an. Ein bestehendes Profil wird nicht überschrieben.

```sql
insert into public.profiles(id,email,role,active)
select id,email,'admin',true from auth.users
where id='HIER-DIE-BENUTZER-UUID'::uuid
  and lower(email)='e.v.kalem@gmail.com'
on conflict(id) do nothing
returning id,email,role,active;
```

Öffne `/admin/` und melde dich an. Bei leerem Ergebnis Profil im SQL Editor kontrollieren. Für weitere Konten im Portal **Benutzerverwaltung → Einladen** verwenden. Die eingeladene Person öffnet ihren Mail-Link und setzt ein Passwort. Der Schutz greift auch bei direktem Zugriff auf die Daten-API. Ein deaktiviertes Profil verliert seine Verwaltungsrechte auch bei noch laufender Sitzung.

## 5. Vorhandene Veranstaltungen importieren

Der Standardbuild nutzt die bisherigen statischen Termine als Übergang. Der Import überspringt Datensätze mit `directLink`, insbesondere die Iftar-Einladung. Bestehende JSON-Dateien und Bilder im Repository bleiben erhalten. Zuerst Anzahl und Pfade prüfen:

```powershell
node scripts/import-events.mjs
```

Für den Schreibvorgang die privaten Umgebungsvariablen aus dem eigenen, geschützten Terminal setzen. Mit PowerShell 7 verhindert die maskierte Eingabe, dass der Schlüssel als Klartextbefehl in die Historie gelangt.

```powershell
$env:SUPABASE_URL = 'https://icvuybjcwixvemlyuvpt.supabase.co'
$env:SUPABASE_SERVICE_ROLE_KEY = Read-Host 'Serverseitiger Supabase-Schlüssel' -MaskInput
try { node scripts/import-events.mjs --apply } finally { Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY }
```

Ein importierter Termin startet als Entwurf. Nach Zuordnung der Bilder schaltet der Import ihn frei. Bereits abgeschlossene Importe werden anhand der bisherigen ID übersprungen. Nach einer Unterbrechung denselben Befehl wiederholen. Einen Importprozess zur selben Zeit ausführen. Bilder liegen unter `events/{UUID}/cover/`, `gallery/` oder `documents/`. Prüfe vor dem Umschalten Stichproben mit Bericht, Galerie und Anmeldefrist sowie die Gesamtzahl. Im Übergangsmodus können bereits früher öffentlich eingecheckte Daten weiterhin über ihre ursprünglichen statischen URLs gelesen werden.

## 6. Lokal testen und Pages aktivieren

```powershell
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:browser
npm start
```

Die lokale Vorschau liegt unter `http://127.0.0.1:8080/admin/`. Das Frontend enthält die angegebene öffentliche Projektadresse. Testkonten und Testprojekte verwenden, sobald der lokale Browser Daten verändern soll. Zum Wechsel vor dem Build `SUPABASE_URL` und `SUPABASE_PUBLISHABLE_KEY` setzen. Die Vorlage `.env.example` enthält Platzhalter. Für den Build werden Prozessvariablen gelesen.

Nach erfolgreichem Import unter **GitHub → Settings → Secrets and variables → Actions → Variables** die Repository-Variable `KALEM_CMS_PRIMARY` mit dem Wert `true` anlegen. Lokal entspricht dies `$env:KALEM_CMS_PRIMARY='true'` vor dem Build. Der Produktionsbuild ersetzt alte öffentliche Detailseiten durch eine Auflösung ihrer bisherigen ID und erzeugt die öffentliche Einladung weiterhin separat. Neue Details sind unter `/veranstaltungen/?event=SLUG` erreichbar. Der Server liefert für diesen Pfad die vorhandene Vereinsseite mit HTTP 200 aus, auch bei direktem Aufruf. Der Slug bleibt beim Umbenennen stabil. Beim Pages-Build mit aktivem CMS erhalten neue veröffentlichte und archivierte Termine zusätzlich eine statische Adresse unter /veranstaltungen/SLUG/. Sie enthält den Text und die Metadaten des letzten erfolgreichen Builds. Anmeldung und Medien bleiben über die dynamische Detailansicht erreichbar. Nach Veröffentlichung, Rücknahme oder Löschung eines Termins den Pages-Workflow erneut ausführen, damit die statische Ausgabe aktualisiert wird.

Pull Request nach `main` öffnen, die Prüfungen abwarten und erst danach zusammenführen. **Settings → Pages → Source** muss **GitHub Actions** verwenden. Der vorhandene Workflow lädt genau ein Pages-Artefakt hoch. In einem privaten Browserfenster prüfen, dass ein veröffentlichter Termin sichtbar ist, die Anmeldung funktioniert und ein Entwurf über den gleichen Weg unsichtbar bleibt. Die Sprachwahl übersetzt Bedienelemente. Redaktionell eingegebene Texte werden in der gespeicherten Sprache angezeigt.

## 7. Alltag im Portal

- **Übersicht** zeigt Bestand, Entwürfe und die Einteilung nach Berliner Zeit. **Veranstaltungen** erlaubt Suche, Statusfilter, Sortierung und Ansichtswechsel.
- **Veranstaltung erstellen** öffnen. Titel und Startdatum eingeben. **Vorschau** zeigt den aktuellen Inhalt. Als Entwurf speichern, Medien hinzufügen und anschließend den Status auf **Veröffentlicht** setzen. Archivierte Termine werden im Archiv angezeigt. Ein gleichzeitiger Bearbeitungskonflikt erfordert erneutes Öffnen des Datensatzes.
- Das **Titelbild für die Startseitenkarte** steht oben im Veranstaltungsformular. Verwende möglichst ein Querformat mit mindestens 1280 × 720 Pixeln. Die Vorschau zeigt den Ausschnitt im Verhältnis 16:9. Mit den Reglern lässt sich der Ausschnitt verschieben. Gib beim Upload einen Titel und eine Beschreibung ein. Ein neues Titelbild ersetzt das bisherige. Einen vollständigen Flyer kannst du zusätzlich in die Galerie laden.
- In der **Medienbibliothek** den Termin auswählen, den Verwendungszweck einstellen und Dateien auswählen oder auf das Dateifeld ziehen. Bilder werden zu WebP verkleinert. Die Fortschrittsanzeige zählt abgeschlossene Dateien. Unter jedem Bild lassen sich Titel, Beschreibung, Alternativtext für Screenreader und Reihenfolge pflegen. Öffentliche Leser erhalten kurzlebige Medien-URLs. Bereits ausgestellte Links können bis zu 60 Sekunden gültig bleiben.
- **Benutzerverwaltung** erlaubt Administratoren Einladungen, Rollenwechsel, Deaktivierung und Passwort-Reset. **Änderungsverlauf** zeigt die letzten 150 protokollierten Änderungen. Die Datenbank bewahrt auch ältere Einträge auf. Ein Papierkorbeintrag lässt sich als Administrator wiederherstellen.
- Unter **Einstellungen** kann die angemeldete Person ihr Passwort ändern. Bei vergessenem Passwort auf der Anmeldeseite die Adresse eingeben und **Passwort vergessen** wählen. Über **Abmelden** die Sitzung beenden.
- Das App-Manifest verwendet die vorhandenen KALEM-Icons. Der Service Worker hält Start- und Kontaktseiten als Offline-Leseansicht vor. Ereignisse, Konten, Sitzungstoken, signierte Dateien und das Portal werden nicht im Service-Worker-Cache gespeichert.

## 8. Sichern und wiederherstellen

Git enthält den statischen Altbestand. Seit dem Umstieg neu eingegebene Daten liegen in Supabase. Exportiere regelmäßig die Daten des Schemas `public` mit `npx supabase db dump --linked --data-only --schema public -f kalem-data.sql` und zusätzlich den Inhalt des privaten Storage-Buckets mit einem autorisierten Storage-Client unter Beibehaltung der Objektpfade. Sichere Exporte außerhalb des öffentlichen Repositorys. Der Datenbankexport enthält keine Bilddateien. Er enthält Benutzer-IDs und Protokolle und gehört in einen geschützten Ablageort.

Für einen Wiederherstellungstest ein getrenntes Projekt verwenden. Migrationen anwenden, Auth-Konten mit denselben UUIDs aus einer geeigneten gesonderten Auth-Sicherung wiederherstellen oder Referenzen kontrolliert zuordnen. Öffentliche Daten und Medienpfade zurückspielen. Erst nach Rollenprüfung, Bildvergleich, Anmeldung und Prüfung der Veranstaltungszahlen über einen produktiven Wechsel entscheiden. Die Wiederherstellung eines einzelnen gelöschten Termins erfolgt im Portal direkt über den Papierkorb. [Supabase-Backups](https://supabase.com/docs/guides/platform/backups)
