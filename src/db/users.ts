import { eq } from "drizzle-orm";
import type { Database } from "./index";
import { users, type User } from "./schema";

export interface UpsertUserInput {
  firebaseUid: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export async function upsertUserByFirebaseUid(
  db: Database,
  input: UpsertUserInput,
): Promise<User> {
  const now = new Date();
  const [user] = await db
    .insert(users)
    .values({
      firebaseUid: input.firebaseUid,
      email: input.email,
      displayName: input.displayName,
      avatarUrl: input.avatarUrl,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: users.firebaseUid,
      set: {
        email: input.email,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl,
        updatedAt: now,
      },
    })
    .returning();

  return user;
}

export async function findUserByFirebaseUid(
  db: Database,
  firebaseUid: string,
): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.firebaseUid, firebaseUid))
    .limit(1);

  return user ?? null;
}

export async function deleteUserByFirebaseUid(
  db: Database,
  firebaseUid: string,
): Promise<boolean> {
  const deleted = await db
    .delete(users)
    .where(eq(users.firebaseUid, firebaseUid))
    .returning({ id: users.id });

  return deleted.length > 0;
}
