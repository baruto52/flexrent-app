import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: { absolute: "Fahrtenbuch" },
  description: "Digitales Fahrtenbuch für Fahrzeuge bis 3,5 t",
  manifest: "/fahrtenbuch.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Fahrtenbuch" },
};

export const viewport: Viewport = { themeColor: "#0f172a" };

export default function FahrtenbuchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
