# Stundennachweis

Stempeluhr fürs Lager: Mitarbeiter tippen am Handy auf „Arbeit beginnen“ und „Feierabend“, geben die
Pause an und bestätigen die Zeiten. Das Büro sieht, wer gerade arbeitet, und bekommt die Stunden pro
Monat als PDF oder für Excel. Installierbar, Stempeln geht auch ohne Netz.

Eigenständige Next.js-App. Sie liegt nur vorläufig in diesem Repository und hat mit dem Marktplatz nichts zu tun.

## Einrichten

1. **Datenbank:** Supabase-Projekt `stundennachweis` (`zymluornmeknfmjibqhr`, Frankfurt); die Migration ist dort
   ausgeführt. Ein anderes Projekt lässt sich über `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_KEY` setzen.
2. **Vercel:** neues Projekt mit Root Directory `stundennachweis`, sonst keine Einstellungen.
3. **Anmeldung:** In Supabase unter Authentication → URL Configuration die Adresse der App als Site URL
   und Redirect URL eintragen.
4. **Mailversand:** Der eingebaute Versand erreicht nur Mitglieder des Supabase-Teams. Entweder „Confirm email“
   ausschalten („Passwort vergessen“ geht dann nicht) oder unter Authentication → Emails → SMTP Settings einen
   eigenen Versand eintragen. In die Vorlage „Reset Password“ gehört `{{ .Token }}`, die App fragt nach diesem Code.
5. **Betreiber:** `lib/operator.ts` ausfüllen (Impressum, Datenschutz).
6. In der App ein Konto anlegen, „Firma anlegen“ wählen und unter „Team“ die Einladung teilen.

**Logo:** `public/icon.svg`, `icon-192.png`, `icon-512.png` ersetzen; Firmenfarbe in `tailwind.config.ts`.

## Aufbau

- `lib/logic.ts` – Zeiten, Summen, Hinweise (Tests: `npm test`)
- `lib/store.ts` – Gerätespeicher und Abgleich mit Supabase
- `components/Stamp.tsx`, `Review.tsx` – Stempeln und Bestätigen; `Office.tsx` – Büro
- `public/sw.js` – Offline-Betrieb

Geschrieben wird nur über die `st_*`-Datenbankfunktionen. Bestätigte Schichten sind gesperrt; jede bestätigte
Fassung bleibt in `st_shift_versions` erhalten. Statt zu löschen wird storniert. Weicht eine Uhrzeit mehr als
10 Minuten vom Eintreffen beim Server ab, steht „nachgetragen“ dabei.
