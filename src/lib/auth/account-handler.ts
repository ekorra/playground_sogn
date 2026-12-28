import { NextResponse } from "next/server";
import { getDb, type Database } from "@/db";
import { deleteUserByFirebaseUid } from "@/db/users";
import { verifyFirebaseToken, type VerifyTokenResult } from "@/lib/auth/verify-token";
import { logUpstreamError } from "@/lib/log";

export interface DeleteAccountDeps {
  verifyToken: (authHeader: string | null) => Promise<VerifyTokenResult>;
  getDatabase: () => Database | null;
  deleteUser: (db: Database, firebaseUid: string) => Promise<boolean>;
}

const defaultDeps: DeleteAccountDeps = {
  verifyToken: (authHeader) => verifyFirebaseToken(authHeader),
  getDatabase: () => getDb(),
  deleteUser: (db, firebaseUid) => deleteUserByFirebaseUid(db, firebaseUid),
};

export function createDeleteAccountHandler(deps: DeleteAccountDeps = defaultDeps) {
  return async function handleDeleteAccount(request: Request) {
    const authResult = await deps.verifyToken(request.headers.get("authorization"));
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    const db = deps.getDatabase();
    if (!db) {
      return NextResponse.json(
        { error: "database_not_configured" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const startedAt = Date.now();
    try {
      const existed = await deps.deleteUser(db, authResult.user.uid);
      return NextResponse.json(
        { deleted: true, existed },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      logUpstreamError({
        route: "/api/account",
        upstream: "postgres",
        error,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: "database_unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
}
