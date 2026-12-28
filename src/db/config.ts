import type { PoolConfig } from "pg";

export const DB_POOL_MAX = 5;
export const DB_CONNECTION_TIMEOUT_MS = 10_000;
export const DB_IDLE_TIMEOUT_MS = 30_000;

export interface DatabaseConnectionOptions {
  readonly preferDirect?: boolean;
}

export interface BuildPoolConfigOptions {
  readonly max?: number;
}

export interface DatabaseEnv {
  readonly DATABASE_URL?: string;
  readonly DATABASE_URL_DIRECT?: string;
}

/**
 * Velger Neon pooled `DATABASE_URL` for app-runtime, eller direkte
 * `DATABASE_URL_DIRECT` ved migreringer (med fallback til `DATABASE_URL` i CI/lokalt).
 */
export function getDatabaseConnectionString(
  options: DatabaseConnectionOptions = {},
  env?: DatabaseEnv,
): string | null {
  if (options.preferDirect) {
    const direct = (env ? env.DATABASE_URL_DIRECT : process.env.DATABASE_URL_DIRECT)?.trim();
    if (direct) return direct;
  }

  const pooled = (env ? env.DATABASE_URL : process.env.DATABASE_URL)?.trim();
  return pooled && pooled.length > 0 ? pooled : null;
}

/**
 * Bygger pool-konfigurasjon med timeouts tilpasset Neon scale-to-zero og Cloud Run.
 * `ssl` overstyres ikke hardkodet slik at `?sslmode=require` (Neon) og lokal TCP (CI)
 * begge fungerer sømløst.
 */
export function buildPoolConfig(
  connectionString: string,
  options: BuildPoolConfigOptions = {},
): PoolConfig {
  return {
    connectionString,
    max: options.max ?? DB_POOL_MAX,
    connectionTimeoutMillis: DB_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: DB_IDLE_TIMEOUT_MS,
    allowExitOnIdle: true,
  };
}
