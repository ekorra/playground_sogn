import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  const originalEnv = {
    APP_COMMIT_SHA: process.env.APP_COMMIT_SHA,
    NEXT_PUBLIC_APP_COMMIT_SHA: process.env.NEXT_PUBLIC_APP_COMMIT_SHA,
    GITHUB_SHA: process.env.GITHUB_SHA,
    K_REVISION: process.env.K_REVISION,
    DATABASE_URL: process.env.DATABASE_URL,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
    GCLOUD_PROJECT: process.env.GCLOUD_PROJECT,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it("returns HTTP 200 with ok status, version metadata, config flags, and no-store cache header", async () => {
    delete process.env.APP_COMMIT_SHA;
    delete process.env.NEXT_PUBLIC_APP_COMMIT_SHA;
    delete process.env.GITHUB_SHA;
    delete process.env.K_REVISION;
    delete process.env.DATABASE_URL;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
    delete process.env.GCLOUD_PROJECT;

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("playground-sogn");
    expect(typeof body.version).toBe("string");
    expect(body.commitSha).toBeNull();
    expect(body.shortSha).toBeNull();
    expect(body.revision).toBeNull();
    expect(body.databaseConfigured).toBe(false);
    expect(body.authConfigured).toBe(false);
    expect(typeof body.timestamp).toBe("string");
  });

  it("exposes APP_COMMIT_SHA, K_REVISION, and databaseConfigured/authConfigured when set", async () => {
    delete process.env.NEXT_PUBLIC_APP_COMMIT_SHA;
    delete process.env.GITHUB_SHA;
    process.env.APP_COMMIT_SHA = "8ccf84c45ba1463be6e5ed533a2a11731b7c2a54";
    process.env.K_REVISION = "playground-sogn-00012-abc";
    process.env.DATABASE_URL = "postgresql://user:pass@ep-pooler.example/db?sslmode=require";
    process.env.FIREBASE_PROJECT_ID = "elliptical-habitat-t3zd3";

    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.commitSha).toBe("8ccf84c45ba1463be6e5ed533a2a11731b7c2a54");
    expect(body.shortSha).toBe("8ccf84c");
    expect(body.revision).toBe("playground-sogn-00012-abc");
    expect(body.databaseConfigured).toBe(true);
    expect(body.authConfigured).toBe(true);
  });
});
