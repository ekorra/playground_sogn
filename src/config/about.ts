/**
 * Konfigurasjon for «Om Playground Sogn»-dialogen (Spec 19, `task-041`).
 * Eksterne lenker for tilbakemelding og støtte vises kun når gyldig
 * `https://`-URL er satt via miljøvariabler.
 */

export function sanitizeExternalHttpsUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export interface AboutConfig {
  readonly appName: string;
  readonly tagline: string;
  readonly feedbackUrl: string | null;
  readonly supportUrl: string | null;
}

export function buildAboutConfig(env: {
  readonly NEXT_PUBLIC_FEEDBACK_URL?: string;
  readonly NEXT_PUBLIC_SUPPORT_URL?: string;
}): AboutConfig {
  return {
    appName: "Playground Sogn",
    tagline: "Kart, skredvarsel, snø, vær og webkameraer for Sogn.",
    feedbackUrl: sanitizeExternalHttpsUrl(env.NEXT_PUBLIC_FEEDBACK_URL),
    supportUrl: sanitizeExternalHttpsUrl(env.NEXT_PUBLIC_SUPPORT_URL),
  };
}

export const ABOUT_CONFIG: AboutConfig = buildAboutConfig({
  NEXT_PUBLIC_FEEDBACK_URL: process.env.NEXT_PUBLIC_FEEDBACK_URL,
  NEXT_PUBLIC_SUPPORT_URL: process.env.NEXT_PUBLIC_SUPPORT_URL,
});
