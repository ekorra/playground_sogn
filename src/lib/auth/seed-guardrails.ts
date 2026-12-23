export interface SeedEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  FIREBASE_AUTH_EMULATOR_HOST?: string;
  DATABASE_URL?: string;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "postgres"]);

function parseHostname(rawHostOrUrl: string): string | null {
  const trimmed = rawHostOrUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const withScheme = trimmed.includes("://") ? trimmed : `http://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function assertSafeSeedEnvironment(env: SeedEnv): void {
  if (env.APP_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("SIKKERHETSSPERRE: Testbrukere kan aldri seedes i production.");
  }

  const emulatorHost = env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
  if (!emulatorHost) {
    throw new Error(
      "SIKKERHETSSPERRE: FIREBASE_AUTH_EMULATOR_HOST må være satt for seeding av testbrukere.",
    );
  }

  const emulatorHostname = parseHostname(emulatorHost);
  if (!emulatorHostname || !LOCAL_HOSTS.has(emulatorHostname)) {
    throw new Error(
      `SIKKERHETSSPERRE: FIREBASE_AUTH_EMULATOR_HOST må peke på localhost/127.0.0.1 (fikk "${emulatorHost}").`,
    );
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("SIKKERHETSSPERRE: DATABASE_URL må være satt for seeding av testbrukere.");
  }

  const dbHostname = parseHostname(databaseUrl);
  if (!dbHostname || !LOCAL_HOSTS.has(dbHostname)) {
    throw new Error(
      `SIKKERHETSSPERRE: Seed-script tillater kun lokal/CI testdatabase (fikk host "${dbHostname ?? "ugyldig"}").`,
    );
  }
}
