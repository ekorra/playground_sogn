import { describe, expect, it } from "vitest";
import { extractBearerToken, verifyFirebaseToken } from "@/lib/auth/verify-token";

describe("extractBearerToken", () => {
  it("extracts token from valid Bearer header", () => {
    expect(extractBearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(extractBearerToken("bearer   my-token  ")).toBe("my-token");
  });

  it("returns null for missing or malformed headers", () => {
    expect(extractBearerToken(null)).toBeNull();
    expect(extractBearerToken("")).toBeNull();
    expect(extractBearerToken("Basic abc123")).toBeNull();
    expect(extractBearerToken("Bearer   ")).toBeNull();
  });
});

describe("verifyFirebaseToken", () => {
  it("returns 401 when Authorization header is missing", async () => {
    const result = await verifyFirebaseToken(null);
    expect(result).toEqual({ ok: false, status: 401, error: "unauthorized" });
  });

  it("returns decoded user when verifier succeeds", async () => {
    const result = await verifyFirebaseToken("Bearer valid-token", async (token) => {
      expect(token).toBe("valid-token");
      return {
        uid: "uid-123",
        email: "skier@example.test",
        name: "Sogn Skier",
        picture: "https://example.test/avatar.png",
      };
    });

    expect(result).toEqual({
      ok: true,
      user: {
        uid: "uid-123",
        email: "skier@example.test",
        name: "Sogn Skier",
        picture: "https://example.test/avatar.png",
      },
    });
  });

  it("returns 401 when verifier throws", async () => {
    const result = await verifyFirebaseToken("Bearer expired-token", async () => {
      throw new Error("Token expired");
    });

    expect(result).toEqual({ ok: false, status: 401, error: "unauthorized" });
  });

  it("returns 401 when decoded token lacks uid", async () => {
    const result = await verifyFirebaseToken("Bearer bad-token", async () => ({
      uid: "",
    }));

    expect(result).toEqual({ ok: false, status: 401, error: "unauthorized" });
  });
});
