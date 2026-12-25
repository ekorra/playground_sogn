import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UiShowcase } from "./UiShowcase";

// Må evalueres ved hver forespørsel slik at APP_ENV=production alltid gir 404.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "UI-primitiver (internt) — Playground Sogn",
  robots: { index: false, follow: false },
};

export default function DevUiPage() {
  if (process.env.APP_ENV === "production") {
    notFound();
  }

  return <UiShowcase />;
}
