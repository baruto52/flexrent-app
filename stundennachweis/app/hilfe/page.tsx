import type { Metadata } from "next";
import { BadgeCheck, Building2, CloudOff, Coffee, Play, Smartphone } from "lucide-react";
import { InfoPage, Section } from "@/components/InfoPage";

export const metadata: Metadata = { title: "Hilfe – Stundennachweis" };

export default function Page() {
  return (
    <InfoPage title="Hilfe">
      <Section icon={Smartphone} title="Als App aufs Handy">
        <ul>
          <li><strong>iPhone:</strong> In Safari auf „Teilen“ und dann „Zum Home-Bildschirm“ tippen. Danach die App von dort öffnen und anmelden.</li>
          <li><strong>Android:</strong> In Chrome im Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.</li>
        </ul>
      </Section>
      <Section icon={Play} title="Stempeln">
        <ol>
          <li>Bei Arbeitsbeginn auf „Arbeit beginnen“ tippen.</li>
          <li>Am Ende auf „Feierabend“ tippen.</li>
          <li>Pause angeben, Zeiten prüfen und bestätigen.</li>
        </ol>
        <p>Vergessen? Über „Vergessene Schicht nachtragen“ oder „Zeiten korrigieren“ trägst du die richtigen Zeiten ein. Das Büro sieht, dass sie nachgetragen sind.</p>
      </Section>
      <Section icon={BadgeCheck} title="Bestätigen">
        <p>Erst bestätigte Schichten zählen. Danach kannst du sie nicht mehr ändern. Stimmt doch etwas nicht, kann das Büro sie dir zur Korrektur zurückgeben.</p>
        <p>Eine Nachtschicht zählt zu dem Tag, an dem sie begonnen hat.</p>
      </Section>
      <Section icon={CloudOff} title="Ohne Netz">
        <p>Stempeln geht auch ohne Netz. Die Zeiten bleiben auf dem Handy und werden gesendet, sobald du die App mit Netz öffnest. Im Büro steht dann „nachgetragen“ dabei.</p>
      </Section>
      <Section icon={Coffee} title="Pausen und Ruhezeit">
        <ul>
          <li>Über 6 Stunden Arbeit: mindestens 30 Minuten Pause. Über 9 Stunden: mindestens 45 Minuten.</li>
          <li>Höchstens 10 Stunden Arbeitszeit am Tag, im Durchschnitt 8.</li>
          <li>Zwischen zwei Arbeitstagen mindestens 11 Stunden Ruhezeit.</li>
        </ul>
        <p>Die App weist darauf hin, ändert aber nie deine Zeiten. Ausnahmen, zum Beispiel für Jugendliche oder durch Tarifvertrag, kennt sie nicht.</p>
      </Section>
      <Section icon={Building2} title="Für das Büro">
        <ul>
          <li>Unter „Team“ steht der Firmencode zum Einladen.</li>
          <li>Unter „Büro“ siehst du, wer gerade arbeitet, und alle Stunden im Monat, als PDF oder für Excel.</li>
          <li>Falsche Schichten zurückgeben oder stornieren. Bestätigte Fassungen bleiben gespeichert.</li>
          <li>Arbeitszeitnachweise mindestens zwei Jahre aufbewahren und regelmäßig als PDF sichern.</li>
        </ul>
      </Section>
      <p className="text-sm text-slate-600">Allgemeine Informationen, keine Rechtsberatung.</p>
    </InfoPage>
  );
}
