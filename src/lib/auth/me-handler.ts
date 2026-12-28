import { NextResponse } from "next/server";
import { getDb, type Database } from "@/db";
import type { User } from "@/db/schema";
import { upsertUserByFirebaseUid, type UpsertUserInput } from "@/db/users";
import { verifyFirebaseToken, type VerifyTokenResult } from "@/lib/auth/verify-token";
import { logUpstreamError } from "@/lib/log";

export interface GetMeDeps {
  verifyToken: (authHeader: string | null) => Promise<VerifyTokenResult>;
  getDatabase: () => Database | null;
  upsertUser: (db: Database, input: UpsertUserInput) => Promise<User>;
}

const defaultDeps: GetMeDeps = {
  verifyToken: (authHeader) => verifyFirebaseToken(authHeader),
  getDatabase: () => getDb(),
  upsertUser: (db, input) => upsertUserByFirebaseUid(db, input),
};

export function createGetMeHandler(deps: GetMeDeps = defaultDeps) {
  return async function handleGetMe(request: Request) {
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
    let user: User;
    try {
      user = await deps.upsertUser(db, {
        firebaseUid: authResult.user.uid,
        email: authResult.user.email,
        displayName: authResult.user.name,
        avatarUrl: authResult.user.picture,
      });
    } catch (error) {
      logUpstreamError({
        route: "/api/auth/me",
        upstream: "postgres",
        error,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: "database_unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        user: {
          id: user.id,
          firebaseUid: user.firebaseUid,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  };
}
