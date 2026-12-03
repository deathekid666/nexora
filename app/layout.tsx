import type { Metadata } from "next";
import "./globals.css";
import "./source-redesign.css";
import "./lhawta.css";
import "./lhawta-reference.css";
import "./phase5.css";
import "./mobile-rebuild.css";
import "./customer-polish.css";

// Absolute base for share images and links (WhatsApp needs full URLs). Set NEXT_PUBLIC_SITE_URL if the shop gets its own domain.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "https://nexora-mocha-xi.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "LHAWTA — New tech. Clear choices.",
  description: "Smartphones, tablettes, consoles et électronique au Maroc. Commandez chez LHAWTA sur WhatsApp, avec livraison et paiement à la réception.",
  openGraph: { title: "LHAWTA | High-tech au Maroc", description: "Découvrez les nouveautés high-tech et commandez sur WhatsApp.", type: "website", locale: "fr_MA", siteName: "LHAWTA" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
