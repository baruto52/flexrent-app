This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Fahrtenbuch (`/fahrtenbuch`)

Digitales Tageskontrollblatt für Fahrer von Fahrzeugen bis 3,5 t. Eigene, installierbare
App neben dem Marktplatz; funktioniert auch ohne Netz.

**Einrichten**

Die App nutzt ein eigenes Supabase-Projekt `fahrtenbuch` (`gcmpmqaweknfgstshshy`), getrennt vom
Marktplatz. Die Migration in `supabase/migrations/` ist dort bereits ausgeführt. Ein anderes Projekt
lässt sich über `NEXT_PUBLIC_FAHRTENBUCH_SUPABASE_URL` und `NEXT_PUBLIC_FAHRTENBUCH_SUPABASE_KEY` setzen.

1. In Supabase unter Authentication → Sign In / Providers → Email „Confirm email“ ausschalten, oder
   einen eigenen SMTP-Versand einrichten. Der eingebaute Versand erreicht nur Mitglieder des Supabase-Teams.
2. Mit E-Mail-Bestätigung: unter URL Configuration `https://<domain>/fahrtenbuch` als Redirect-URL eintragen.
3. `/fahrtenbuch` öffnen, Konto anlegen, „Firma anlegen“ wählen, unter „Verwaltung“ Fahrzeuge
   eintragen und den Firmencode an die Fahrer geben.

**Aufbau**

- `lib/fahrtenbuch/logic.ts` – Zeiten, Pausenregeln, Prüfungen (Tests: `npm test`)
- `lib/fahrtenbuch/store.ts` – Gerätespeicher und Abgleich mit Supabase
- `components/fahrtenbuch/` – Oberfläche für Fahrer und Büro
- `public/fahrtenbuch-sw.js` – Offline-Betrieb, nur für `/fahrtenbuch`

Geschrieben wird nur über die `fb_*`-Datenbankfunktionen. Abgegebene Tage sind gesperrt; jede
abgegebene Fassung bleibt in `fb_day_versions` erhalten.
