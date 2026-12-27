import type { Metadata } from "next";
import { Building2, Mail } from "lucide-react";
import { InfoPage, Section } from "@/components/InfoPage";
import { operator, operatorComplete } from "@/lib/operator";

export const metadata: Metadata = { title: "Impressum – Stundennachweis" };

export default function Page() {
  return (
    <InfoPage title="Impressum">
      {!operatorComplete ? (
        <Section icon={Building2} title="Angaben folgen">
          <p>Diese App ist noch im Testbetrieb. Die Angaben zum Betreiber werden vor dem Start ergänzt.</p>
        </Section>
      ) : (
        <>
          <Section icon={Building2} title="Betreiber">
            <p>{[operator.name, ...operator.address].map((l) => <span key={l} className="block">{l}</span>)}</p>
            {operator.vatId && <p>Umsatzsteuer-ID: {operator.vatId}</p>}
          </Section>
          <Section icon={Mail} title="Kontakt">
            <p>E-Mail: <a href={`mailto:${operator.email}`}>{operator.email}</a></p>
            {operator.phone && <p>Telefon: {operator.phone}</p>}
          </Section>
        </>
      )}
    </InfoPage>
  );
}
