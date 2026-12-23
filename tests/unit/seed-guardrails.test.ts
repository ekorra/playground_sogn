import { describe, expect, it } from "vitest";
import { assertSafeSeedEnvironment } from "@/lib/auth/seed-guardrails";

describe("assertSafeSeedEnvironment", () => {
  const validEnv = {
    APP_ENV: "development",
    NODE_ENV: "test",
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/playground_sogn_test",
  };

  it("allows local emulator and local test database", () => {
    expect(() => assertSafeSeedEnvironment(validEnv)).not.toThrow();
  });

  it("rejects production APP_ENV or NODE_ENV", () => {
    expect(() =>
      assertSafeSeedEnvironment({ ...validEnv, APP_ENV: "production" }),
    ).toThrow(/production/i);

    expect(() =>
      assertSafeSeedEnvironment({ ...validEnv, NODE_ENV: "production" }),
    ).toThrow(/production/i);
  });

  it("rejects missing or non-local FIREBASE_AUTH_EMULATOR_HOST", () => {
    expect(() =>
      assertSafeSeedEnvironment({ ...validEnv, FIREBASE_AUTH_EMULATOR_HOST: undefined }),
    ).toThrow(/FIREBASE_AUTH_EMULATOR_HOST/);

    expect(() =>
      assertSafeSeedEnvironment({
        ...validEnv,
        FIREBASE_AUTH_EMULATOR_HOST: "identitytoolkit.googleapis.com",
      }),
    ).toThrow(/localhost\/127\.0\.0\.1/);
  });

  it("rejects missing or non-local DATABASE_URL", () => {
    expect(() =>
      assertSafeSeedEnvironment({ ...validEnv, DATABASE_URL: undefined }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      assertSafeSeedEnvironment({
        ...validEnv,
        DATABASE_URL: "postgresql://user:pass@ep-prod-123.eu-central-1.aws.neon.tech/neondb",
      }),
    ).toThrow(/lokal\/CI testdatabase/i);
  });
});
