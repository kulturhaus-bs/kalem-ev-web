# mein Kalem

Der Website-Build veröffentlicht die Besucher-App unter `https://kalem-ev.de/app/` und die Android-Verknüpfung unter `https://kalem-ev.de/.well-known/assetlinks.json`. GitHub Pages verwendet die bestehende Domain und das vorhandene Repository. Die Vereinswebsite und der Verwaltungsbereich behalten ihre Adressen.

## Push im vorhandenen Supabase-Projekt aktivieren

1. Verknüpfe die Supabase CLI mit dem Vereinsprojekt `icvuybjcwixvemlyuvpt`. Prüfe die ausstehenden Migrationen mit `supabase db push --dry-run` und wende sie mit `supabase db push` an.
2. Beim Einrichten eines neuen Projekts erzeuge ein dauerhaftes VAPID-Schlüsselpaar (zum Beispiel mit `npx web-push generate-vapid-keys`) und ein zufälliges Token mit mindestens 32 Byte. Lege sie in Supabase Vault unter `kalem_push_public_key`, `kalem_push_private_key` und `kalem_push_cron_token` ab. Verwende im bestehenden Vereinsprojekt die vorhandenen Schlüssel. Eine Rotation des VAPID-Schlüssels erfordert neue Browserabonnements.
3. Veröffentliche die Funktion mit `supabase functions deploy kalem-push`. Die Konfiguration in `supabase/config.toml` erlaubt anonyme Abos über die Vereinsdomain. Der Versand erfordert das separate Cron-Token. Die Abos und der Versandverlauf sind nur serverseitig zugänglich.
4. Führe für das bestehende Vereinsprojekt bei Bedarf `supabase/app-push-schedule.sql` aus. Der Job ruft den Versand alle fünf Minuten auf und liest sein Token aus Supabase Vault.

Bei vorhandenen veröffentlichten Terminen wird zum Start keine Neuankündigung gesendet. Neue Termine werden erkannt, sobald sie veröffentlicht sind. Erinnerungen sind ab 9 Uhr Berliner Zeit jeweils 7, 3 und 1 Kalendertag vorher fällig.

## Android

Das Release-Bundle für `de.kalemev.meinkalem` muss `https://kalem-ev.de/app/` öffnen. Ergänze nach der Einrichtung von Play App-Signatur in `src/content/assetlinks.json` bei Bedarf den SHA-256-Fingerabdruck des Google-Play-App-Signaturschlüssels. Behalte den vorhandenen Fingerabdruck für Builds mit dem Vereinsschlüssel. Starte mit einem internen Google-Play-Test und prüfe dabei Start, Terminansicht und Push auf einem Android-Gerät.
