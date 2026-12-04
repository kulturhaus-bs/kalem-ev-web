# mein Kalem

Der Website-Build veröffentlicht die Besucher-App unter `https://kalem-ev.de/app/` und die Android-Verknüpfung unter `https://kalem-ev.de/.well-known/assetlinks.json`. GitHub Pages verwendet die bestehende Domain und das vorhandene Repository. Die Vereinswebsite und der Verwaltungsbereich behalten ihre Adressen.

## Push im vorhandenen Supabase-Projekt aktivieren

1. Verknüpfe die Supabase CLI mit dem Vereinsprojekt `icvuybjcwixvemlyuvpt`. Prüfe die ausstehenden Migrationen mit `supabase db push --dry-run` und wende sie mit `supabase db push` an.
2. Erzeuge für den Verein ein dauerhaftes VAPID-Schlüsselpaar (zum Beispiel mit `npx web-push generate-vapid-keys`) und ein zufälliges Token mit mindestens 32 Byte. Setze im Supabase-Dashboard die Edge-Function-Secrets `KALEM_PUSH_PUBLIC_KEY`, `KALEM_PUSH_PRIVATE_KEY` und `KALEM_PUSH_CRON_TOKEN`. Bewahre den privaten Schlüssel im Passwortmanager des Vereins auf.
3. Veröffentliche die Funktion mit `supabase functions deploy kalem-push`. Die Konfiguration in `supabase/config.toml` erlaubt anonyme Abos über die Vereinsdomain. Der Versand erfordert das separate Cron-Token. Die Abos und der Versandverlauf sind nur serverseitig zugänglich.
4. Lege in Supabase Cron einen HTTP-Job an. Er soll alle fünf Minuten (`*/5 * * * *`) per POST `https://icvuybjcwixvemlyuvpt.supabase.co/functions/v1/kalem-push/dispatch` aufrufen. Übermittle das Cron-Token im Header `x-kalem-cron`. Speichere das Token außerhalb des öffentlichen Repositorys. Für einen SQL-basierten Job kann Supabase Vault das Token bereitstellen.

Bei vorhandenen veröffentlichten Terminen wird zum Start keine Neuankündigung gesendet. Neue Termine werden erkannt, sobald sie veröffentlicht sind. Erinnerungen sind ab 9 Uhr Berliner Zeit jeweils 7, 3 und 1 Kalendertag vorher fällig.

## Android

Das Release-Bundle für `de.kalemev.meinkalem` muss `https://kalem-ev.de/app/` öffnen. Ergänze nach der Einrichtung von Play App-Signatur in `src/content/assetlinks.json` bei Bedarf den SHA-256-Fingerabdruck des Google-Play-App-Signaturschlüssels. Behalte den vorhandenen Fingerabdruck für Builds mit dem Vereinsschlüssel. Starte mit einem internen Google-Play-Test und prüfe dabei Start, Terminansicht und Push auf einem Android-Gerät.
