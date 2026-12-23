import { getFirebaseAdminAuth } from "@/lib/firebase/admin";
import type { AuthenticatedToken } from "@/types/auth";

export type VerifyTokenResult =
  | { ok: true; user: AuthenticatedToken }
  | { ok: false; status: 401 | 503; error: string };

export type TokenVerifier = (token: string) => Promise<{
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}>;

export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const trimmed = authorizationHeader.trim();
  const match = /^Bearer\s+(.+)$/i.exec(trimmed);
  if (!match) {
    return null;
  }

  const token = match[1]?.trim();
  return token && token.length > 0 ? token : null;
}

export async function verifyFirebaseToken(
  authorizationHeader: string | null,
  customVerifier?: TokenVerifier,
): Promise<VerifyTokenResult> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    return { ok: false, status: 401, error: "unauthorized" };
  }

  let verifyFn = customVerifier;
  if (!verifyFn) {
    const adminAuth = getFirebaseAdminAuth();
    if (!adminAuth) {
      return { ok: false, status: 503, error: "auth_not_configured" };
    }
    verifyFn = (idToken: string) => adminAuth.verifyIdToken(idToken);
  }

  try {
    const decoded = await verifyFn(token);
    if (!decoded.uid) {
      return { ok: false, status: 401, error: "unauthorized" };
    }

    return {
      ok: true,
      user: {
        uid: decoded.uid,
        email: decoded.email ?? null,
        name: decoded.name ?? null,
        picture: decoded.picture ?? null,
      },
    };
  } catch {
    return { ok: false, status: 401, error: "unauthorized" };
  }
}
