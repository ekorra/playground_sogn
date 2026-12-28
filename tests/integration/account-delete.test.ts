import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/db";
import { createDeleteAccountHandler } from "@/lib/auth/account-handler";

describe("DELETE /api/account", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 when token verification fails", async () => {
    const handler = createDeleteAccountHandler({
      verifyToken: async () => ({ ok: false, status: 401, error: "unauthorized" }),
      getDatabase: () => null,
      deleteUser: vi.fn(),
    });

    const response = await handler(
      new Request("http://localhost:3000/api/account", { method: "DELETE" }),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("returns 503 when auth is not configured", async () => {
    const handler = createDeleteAccountHandler({
      verifyToken: async () => ({ ok: false, status: 503, error: "auth_not_configured" }),
      getDatabase: () => null,
      deleteUser: vi.fn(),
    });

    const response = await handler(
      new Request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer valid" },
      }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "auth_not_configured" });
  });

  it("returns 503 when database is not configured", async () => {
    const handler = createDeleteAccountHandler({
      verifyToken: async () => ({
        ok: true,
        user: { uid: "uid-1", email: "skier@example.test", name: "Skier", picture: null },
      }),
      getDatabase: () => null,
      deleteUser: vi.fn(),
    });

    const response = await handler(
      new Request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer valid" },
      }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "database_not_configured" });
  });

  it("deletes user idempotently and returns existed flag", async () => {
    const fakeDb = {} as Database;
    const deleteUser = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const handler = createDeleteAccountHandler({
      verifyToken: async () => ({
        ok: true,
        user: { uid: "uid-1", email: "skier@example.test", name: "Skier", picture: null },
      }),
      getDatabase: () => fakeDb,
      deleteUser,
    });

    const first = await handler(
      new Request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer valid" },
      }),
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    expect(await first.json()).toEqual({ deleted: true, existed: true });
    expect(deleteUser).toHaveBeenCalledWith(fakeDb, "uid-1");

    const second = await handler(
      new Request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer valid" },
      }),
    );
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ deleted: true, existed: false });
  });

  it("returns 503 database_unavailable and logs without PII when deletion fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fakeDb = {} as Database;
    const handler = createDeleteAccountHandler({
      verifyToken: async () => ({
        ok: true,
        user: {
          uid: "secret-uid-123",
          email: "private-skier@example.test",
          name: "Private Name",
          picture: null,
        },
      }),
      getDatabase: () => fakeDb,
      deleteUser: vi.fn().mockRejectedValue(new Error("connection terminated")),
    });

    const response = await handler(
      new Request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer super-secret-token" },
      }),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "database_unavailable" });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = String(errorSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).toContain('"event":"upstream_error"');
    expect(logged).toContain('"route":"/api/account"');
    expect(logged).not.toContain("secret-uid-123");
    expect(logged).not.toContain("private-skier@example.test");
    expect(logged).not.toContain("super-secret-token");
  });
});
