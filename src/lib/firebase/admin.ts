import { getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

export function getFirebaseProjectId(): string | null {
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim();

  if (projectId) {
    return projectId;
  }

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim()) {
    return "playground-sogn-local";
  }

  return null;
}

export function isFirebaseAdminConfigured(): boolean {
  return getFirebaseProjectId() !== null;
}

function getOrInitAdminApp(): App | null {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return null;
  }

  if (getApps().length > 0) {
    return getApp();
  }

  return initializeApp({ projectId });
}

export function getFirebaseAdminAuth(): Auth | null {
  const app = getOrInitAdminApp();
  if (!app) {
    return null;
  }
  return getAuth(app);
}
