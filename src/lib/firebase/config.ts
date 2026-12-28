export interface FirebaseClientConfig {
  readonly apiKey: string | null;
  readonly authDomain: string | null;
  readonly projectId: string | null;
  readonly emulatorHost: string | null;
}

export interface AccountUiVisibilityOptions {
  readonly configured: boolean;
  readonly emulatorEnabled: boolean;
  readonly featureEnabled: boolean;
}

function nonEmpty(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function normalizeEmulatorUrl(raw: string | null | undefined): string | null {
  const host = nonEmpty(raw);
  if (!host) {
    return null;
  }
  return host.startsWith("http://") || host.startsWith("https://") ? host : `http://${host}`;
}

export interface FirebaseServerEnv {
  readonly APP_ENV?: string;
  readonly FIREBASE_WEB_API_KEY?: string;
  readonly NEXT_PUBLIC_FIREBASE_API_KEY?: string;
  readonly FIREBASE_WEB_AUTH_DOMAIN?: string;
  readonly NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  readonly FIREBASE_WEB_PROJECT_ID?: string;
  readonly NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  readonly FIREBASE_PROJECT_ID?: string;
  readonly NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?: string;
  readonly FIREBASE_AUTH_EMULATOR_HOST?: string;
}

/**
 * Leser offentlig Firebase web-konfigurasjon på serveren i runtime slik at samme
 * Docker-image fungerer på tvers av miljøer uten build-time `NEXT_PUBLIC_*`-baking.
 * Emulator-host sperres alltid når `APP_ENV=production`.
 */
export function readServerFirebaseClientConfig(
  env?: FirebaseServerEnv,
): FirebaseClientConfig {
  const read = (key: keyof FirebaseServerEnv): string | undefined =>
    env ? env[key] : process.env[key];
  const isProduction = read("APP_ENV")?.trim() === "production";
  const apiKey =
    nonEmpty(read("FIREBASE_WEB_API_KEY")) ?? nonEmpty(read("NEXT_PUBLIC_FIREBASE_API_KEY"));
  const authDomain =
    nonEmpty(read("FIREBASE_WEB_AUTH_DOMAIN")) ??
    nonEmpty(read("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"));
  const projectId =
    nonEmpty(read("FIREBASE_WEB_PROJECT_ID")) ??
    nonEmpty(read("NEXT_PUBLIC_FIREBASE_PROJECT_ID")) ??
    nonEmpty(read("FIREBASE_PROJECT_ID"));
  const emulatorHost = isProduction
    ? null
    : (nonEmpty(read("NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST")) ??
      nonEmpty(read("FIREBASE_AUTH_EMULATOR_HOST")));

  return {
    apiKey,
    authDomain,
    projectId,
    emulatorHost,
  };
}

export function isFirebaseConfigEmulatorEnabled(config: FirebaseClientConfig): boolean {
  return normalizeEmulatorUrl(config.emulatorHost) !== null;
}

export function isFirebaseConfigReady(config: FirebaseClientConfig): boolean {
  return (
    (Boolean(nonEmpty(config.apiKey)) && Boolean(nonEmpty(config.projectId))) ||
    isFirebaseConfigEmulatorEnabled(config)
  );
}

/**
 * Skjuler konto-UI bak `?labs=konto` i produksjon, men viser det alltid når
 * Auth Emulator er aktiv (slik at lokal dev og `e2e/tests/auth.spec.ts` fungerer på `/`).
 */
export function shouldShowAccountUi(options: AccountUiVisibilityOptions): boolean {
  if (!options.configured) {
    return false;
  }
  return options.emulatorEnabled || options.featureEnabled;
}
