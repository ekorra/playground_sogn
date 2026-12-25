import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// Variable font (vekter 400–900), selvhostet av Next.js ved bygging.
const schibstedGrotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-schibsted-grotesk",
});

export const metadata: Metadata = {
  title: "Playground Sogn — Ski & Skred i Sogndal",
  description:
    "Kartbasert ski-app for Sogndal med bratthetskart, utløpssoner, værvarsel, live målestasjoner, webkameraer og Varsom-skredvarsel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nb" className={schibstedGrotesk.variable}>
      <body className="antialiased font-sans bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
