import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Database, HardDrive, Scale, Server, Trash2, UserCheck } from "lucide-react";
import { InfoPage, Section } from "@/components/InfoPage";
import { operator, operatorComplete } from "@/lib/operator";

export const metadata: Metadata = { title: "Datenschutz – Stundennachweis" };

export default function Page() {
  return (
    <InfoPage title="Datenschutz">
      <Section icon={Building2} title="Wer ist verantwortlich?">
        <p>
          Für die Stundennachweise ist die Firma verantwortlich, für die du arbeitest. Betreiber der App:{" "}
          {operatorComplete
            ? `${[operator.name, ...operator.address].join(", ")}, ${operator.email}`
            : "Die Angaben folgen vor dem Start, siehe Impressum."}
        </p>
      </Section>
      <Section icon={Database} title="Welche Daten?">
        <ul>
          <li>Konto: Name, E-Mail und verschlüsselt gespeichertes Passwort</li>
          <li>Stundennachweis: Beginn, Ende, Pause, Bemerkung und Zeitpunkt deiner Bestätigung</li>
          <li>Technische Zugriffsdaten wie die IP-Adresse beim Aufruf</li>
        </ul>
        <p>Die App erfasst keinen Standort und nutzt weder Werbung noch Auswertungsdienste.</p>
      </Section>
      <Section icon={Scale} title="Wofür und auf welcher Grundlage?">
        <ul>
          <li>Nachweis der Arbeitszeit: gesetzliche Pflicht der Firma (Art. 6 Abs. 1 c DSGVO)</li>
          <li>Lohnabrechnung und Benutzerkonto: Arbeitsvertrag (Art. 6 Abs. 1 b DSGVO)</li>
          <li>Sicherheit und Fehlersuche: berechtigtes Interesse (Art. 6 Abs. 1 f DSGVO)</li>
        </ul>
      </Section>
      <Section icon={UserCheck} title="Wer sieht die Daten?">
        <p>Du siehst nur deine eigenen Stunden. Das Büro deiner Firma sieht die Stunden aller Mitarbeiter und wer gerade eingestempelt ist.</p>
      </Section>
      <Section icon={Server} title="Dienstleister">
        <ul>
          <li>Supabase: Datenbank und Anmeldung</li>
          <li>Vercel: Auslieferung der Internetseite</li>
        </ul>
        <p>Beide Anbieter haben Sitz oder Konzernteile außerhalb der EU, sodass ein Zugriff von dort nicht ausgeschlossen ist.</p>
      </Section>
      <Section icon={HardDrive} title="Speicher auf deinem Gerät">
        <p>Damit die App ohne Netz funktioniert, speichert sie deine Anmeldung und deine Stunden auf deinem Gerät. Das ist technisch notwendig.</p>
      </Section>
      <Section icon={Trash2} title="Speicherdauer und deine Rechte">
        <p>
          Dein Konto kannst du unter „Konto“ jederzeit löschen. Deine Stunden bleiben bei der Firma, solange diese sie
          aufbewahren muss. Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und
          Datenübertragbarkeit und kannst dich bei einer Datenschutzbehörde beschweren.
        </p>
        <p><Link href="/impressum">Impressum</Link></p>
      </Section>
    </InfoPage>
  );
}
