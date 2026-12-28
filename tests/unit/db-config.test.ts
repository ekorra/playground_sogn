import { describe, expect, it } from "vitest";
import {
  DB_CONNECTION_TIMEOUT_MS,
  DB_IDLE_TIMEOUT_MS,
  DB_POOL_MAX,
  buildPoolConfig,
  getDatabaseConnectionString,
} from "@/db/config";

describe("database config", () => {
  it("returns null when neither pooled nor direct connection string is set", () => {
    expect(getDatabaseConnectionString({}, {})).toBeNull();
    expect(getDatabaseConnectionString({ preferDirect: true }, { DATABASE_URL: "   " })).toBeNull();
  });

  it("uses DATABASE_URL for runtime and trims whitespace", () => {
    expect(
      getDatabaseConnectionString(
        {},
        {
          DATABASE_URL: "  postgresql://user:pass@ep-pooler.example/db?sslmode=require  ",
          DATABASE_URL_DIRECT: "postgresql://user:pass@ep-direct.example/db?sslmode=require",
        },
      ),
    ).toBe("postgresql://user:pass@ep-pooler.example/db?sslmode=require");
  });

  it("prefers DATABASE_URL_DIRECT for migrations and falls back to DATABASE_URL", () => {
    expect(
      getDatabaseConnectionString(
        { preferDirect: true },
        {
          DATABASE_URL: "postgresql://user:pass@ep-pooler.example/db?sslmode=require",
          DATABASE_URL_DIRECT: "  postgresql://user:pass@ep-direct.example/db?sslmode=require  ",
        },
      ),
    ).toBe("postgresql://user:pass@ep-direct.example/db?sslmode=require");

    expect(
      getDatabaseConnectionString(
        { preferDirect: true },
        {
          DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/playground_sogn_test",
          DATABASE_URL_DIRECT: "   ",
        },
      ),
    ).toBe("postgresql://postgres:postgres@127.0.0.1:5432/playground_sogn_test");
  });

  it("builds pool config with safe Neon/Cloud Run defaults and optional max override", () => {
    const url = "postgresql://user:pass@ep-pooler.example/db?sslmode=require";
    expect(buildPoolConfig(url)).toEqual({
      connectionString: url,
      max: DB_POOL_MAX,
      connectionTimeoutMillis: DB_CONNECTION_TIMEOUT_MS,
      idleTimeoutMillis: DB_IDLE_TIMEOUT_MS,
      allowExitOnIdle: true,
    });

    expect(buildPoolConfig(url, { max: 1 }).max).toBe(1);
    expect("ssl" in buildPoolConfig(url)).toBe(false);
  });
});
