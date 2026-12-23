import { describe, expect, it, vi } from "vitest";
import { createGetMeHandler } from "@/app/api/auth/me/route";
import type { Database } from "@/db";

describe("GET /api/auth/me", () => {
  it("returns 401 when token verification fails", async () => {
    const handler = createGetMeHandler({
      verifyToken: async () => ({ ok: false, status: 401, error: "unauthorized" }),
      getDatabase: () => null,
      upsertUser: vi.fn(),
    });

    const response = await handler(new Request("http://localhost:3000/api/auth/me"));
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("returns 503 when database is not configured", async () => {
    const handler = createGetMeHandler({
      verifyToken: async () => ({
        ok: true,
        user: { uid: "uid-1", email: "skier@example.test", name: "Skier", picture: null },
      }),
      getDatabase: () => null,
      upsertUser: vi.fn(),
    });

    const response = await handler(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { Authorization: "Bearer valid" },
      }),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "database_not_configured" });
  });

  it("upserts user and returns 200 with profile when token and DB are valid", async () => {
    const fakeDb = {} as Database;
    const now = new Date("2026-12-23T12:00:00Z");
    const upsertUser = vi.fn().mockResolvedValue({
      id: "11111111-1111-1111-1111-111111111111",
      firebaseUid: "uid-1",
      email: "skier@example.test",
      displayName: "Test Skikjører",
      avatarUrl: "https://example.test/avatar.png",
      createdAt: now,
      updatedAt: now,
    });

    const handler = createGetMeHandler({
      verifyToken: async () => ({
        ok: true,
        user: {
          uid: "uid-1",
          email: "skier@example.test",
          name: "Test Skikjører",
          picture: "https://example.test/avatar.png",
        },
      }),
      getDatabase: () => fakeDb,
      upsertUser,
    });

    const response = await handler(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { Authorization: "Bearer valid" },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(upsertUser).toHaveBeenCalledWith(fakeDb, {
      firebaseUid: "uid-1",
      email: "skier@example.test",
      displayName: "Test Skikjører",
      avatarUrl: "https://example.test/avatar.png",
    });

    expect(await response.json()).toEqual({
      user: {
        id: "11111111-1111-1111-1111-111111111111",
        firebaseUid: "uid-1",
        email: "skier@example.test",
        displayName: "Test Skikjører",
        avatarUrl: "https://example.test/avatar.png",
      },
    });
  });
});
