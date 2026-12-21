import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="nb">
      <body className="antialiased bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
