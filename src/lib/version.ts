import packageJson from "../../package.json";

export interface BuildInfo {
  readonly version: string;
  readonly commitSha: string | null;
  readonly shortSha: string | null;
  readonly revision: string | null;
}

function normalizeOptionalEnv(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Returnerer bygg-/deploy-informasjon for enkel verifisering av hvilken versjon
 * som kjører i produksjon (Cloud Run / lokalt / CI).
 */
export function getBuildInfo(
  env: Record<string, string | undefined> = process.env,
): BuildInfo {
  const commitSha =
    normalizeOptionalEnv(env.APP_COMMIT_SHA) ??
    normalizeOptionalEnv(env.NEXT_PUBLIC_APP_COMMIT_SHA) ??
    normalizeOptionalEnv(env.GITHUB_SHA);
  const shortSha = commitSha ? commitSha.slice(0, 7) : null;
  const revision = normalizeOptionalEnv(env.K_REVISION);

  return {
    version: packageJson.version,
    commitSha,
    shortSha,
    revision,
  };
}
