import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  title: "Stundennachweis",
  description: "Arbeitszeiten im Lager per Knopfdruck erfassen",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Stunden" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="bg-slate-100 text-slate-900 antialiased">
        <Toaster position="top-center" />
        {children}
      </body>
    </html>
  );
}
