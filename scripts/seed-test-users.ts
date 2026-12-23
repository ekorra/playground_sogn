import { closeDb, getDb } from "../src/db";
import { upsertUserByFirebaseUid } from "../src/db/users";
import { assertSafeSeedEnvironment } from "../src/lib/auth/seed-guardrails";
import { getFirebaseAdminAuth } from "../src/lib/firebase/admin";

interface SeedUserDef {
  email: string;
  password: string;
  displayName: string;
}

function getTestUsers(): SeedUserDef[] {
  return [
    {
      email: process.env.TEST_USER_EMAIL?.trim() || "test-skier@example.test",
      password: process.env.TEST_USER_PASSWORD?.trim() || "test-skier-password-123",
      displayName: "Test Skikjører",
    },
  ];
}

async function seedTestUsers() {
  assertSafeSeedEnvironment(process.env);

  const auth = getFirebaseAdminAuth();
  if (!auth) {
    throw new Error("Firebase Admin Auth er ikke tilgjengelig.");
  }

  const db = getDb();
  if (!db) {
    throw new Error("Database er ikke tilgjengelig.");
  }

  for (const testUser of getTestUsers()) {
    let uid: string;
    try {
      const existing = await auth.getUserByEmail(testUser.email);
      await auth.updateUser(existing.uid, {
        password: testUser.password,
        displayName: testUser.displayName,
        emailVerified: true,
      });
      uid = existing.uid;
    } catch {
      const created = await auth.createUser({
        email: testUser.email,
        password: testUser.password,
        displayName: testUser.displayName,
        emailVerified: true,
      });
      uid = created.uid;
    }

    await upsertUserByFirebaseUid(db, {
      firebaseUid: uid,
      email: testUser.email,
      displayName: testUser.displayName,
      avatarUrl: null,
    });

    console.log(`Seedet testbruker: ${testUser.email} (uid=${uid})`);
  }
}

seedTestUsers()
  .catch((error) => {
    console.error("Seeding feilet:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
