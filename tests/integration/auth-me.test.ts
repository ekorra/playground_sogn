import { describe, expect, it, vi } from "vitest";
import { createGetMeHandler } from "@/lib/auth/me-handler";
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

  it("returns 503 database_unavailable and logs without PII when upsertUser throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const fakeDb = {} as Database;
      const handler = createGetMeHandler({
        verifyToken: async () => ({
          ok: true,
          user: {
            uid: "uid-secret",
            email: "private@example.test",
            name: "Private Skier",
            picture: null,
          },
        }),
        getDatabase: () => fakeDb,
        upsertUser: vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED")),
      });

      const response = await handler(
        new Request("http://localhost:3000/api/auth/me", {
          headers: { Authorization: "Bearer bearer-secret" },
        }),
      );

      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({ error: "database_unavailable" });
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = String(errorSpy.mock.calls[0]?.[0] ?? "");
      expect(logged).toContain('"event":"upstream_error"');
      expect(logged).toContain('"route":"/api/auth/me"');
      expect(logged).not.toContain("uid-secret");
      expect(logged).not.toContain("private@example.test");
      expect(logged).not.toContain("bearer-secret");
    } finally {
      errorSpy.mockRestore();
    }
  });
});
