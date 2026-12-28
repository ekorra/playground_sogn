import { describe, expect, it } from "vitest";
import {
  isFirebaseConfigEmulatorEnabled,
  isFirebaseConfigReady,
  normalizeEmulatorUrl,
  readServerFirebaseClientConfig,
  shouldShowAccountUi,
} from "@/lib/firebase/config";

describe("firebase runtime config", () => {
  it("normalizes emulator hosts cleanly", () => {
    expect(normalizeEmulatorUrl(null)).toBeNull();
    expect(normalizeEmulatorUrl("   ")).toBeNull();
    expect(normalizeEmulatorUrl("127.0.0.1:9099")).toBe("http://127.0.0.1:9099");
    expect(normalizeEmulatorUrl("http://localhost:9099")).toBe("http://localhost:9099");
    expect(normalizeEmulatorUrl("https://emulator.local:9099")).toBe("https://emulator.local:9099");
  });

  it("prefers FIREBASE_WEB_* over NEXT_PUBLIC_FIREBASE_* and blocks emulator in production", () => {
    const config = readServerFirebaseClientConfig({
      APP_ENV: "production",
      FIREBASE_WEB_API_KEY: "  web-api-key  ",
      NEXT_PUBLIC_FIREBASE_API_KEY: "public-api-key",
      FIREBASE_WEB_AUTH_DOMAIN: "elliptical-habitat-t3zd3.firebaseapp.com",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "old.firebaseapp.com",
      FIREBASE_WEB_PROJECT_ID: "elliptical-habitat-t3zd3",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "old-project",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    });

    expect(config).toEqual({
      apiKey: "web-api-key",
      authDomain: "elliptical-habitat-t3zd3.firebaseapp.com",
      projectId: "elliptical-habitat-t3zd3",
      emulatorHost: null,
    });
    expect(isFirebaseConfigEmulatorEnabled(config)).toBe(false);
    expect(isFirebaseConfigReady(config)).toBe(true);
  });

  it("allows emulator config outside production and requires apiKey+projectId otherwise", () => {
    const projectOnly = readServerFirebaseClientConfig({
      FIREBASE_PROJECT_ID: "elliptical-habitat-t3zd3",
    });
    expect(isFirebaseConfigReady(projectOnly)).toBe(false);

    const emulatorOnly = readServerFirebaseClientConfig({
      APP_ENV: "test",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      FIREBASE_PROJECT_ID: "playground-sogn-local",
    });
    expect(isFirebaseConfigEmulatorEnabled(emulatorOnly)).toBe(true);
    expect(isFirebaseConfigReady(emulatorOnly)).toBe(true);
  });

  it("controls account UI visibility across prod feature flag and emulator", () => {
    expect(
      shouldShowAccountUi({ configured: false, emulatorEnabled: false, featureEnabled: true }),
    ).toBe(false);
    expect(
      shouldShowAccountUi({ configured: false, emulatorEnabled: true, featureEnabled: true }),
    ).toBe(false);
    expect(
      shouldShowAccountUi({ configured: true, emulatorEnabled: false, featureEnabled: false }),
    ).toBe(false);
    expect(
      shouldShowAccountUi({ configured: true, emulatorEnabled: false, featureEnabled: true }),
    ).toBe(true);
    expect(
      shouldShowAccountUi({ configured: true, emulatorEnabled: true, featureEnabled: false }),
    ).toBe(true);
  });
});
