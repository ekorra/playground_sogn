import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";

let emulatorConnected = false;

function getEmulatorUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?.trim();
  if (!raw) {
    return null;
  }
  return raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
}

export function isAuthEmulatorEnabled(): boolean {
  return getEmulatorUrl() !== null;
}

export function isFirebaseClientConfigured(): boolean {
  const hasApiKey = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim());
  const hasProjectId = Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim());
  return (hasApiKey && hasProjectId) || isAuthEmulatorEnabled();
}

function getOrInitClientApp(): FirebaseApp | null {
  if (!isFirebaseClientConfigured()) {
    return null;
  }

  if (getApps().length > 0) {
    return getApp();
  }

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "playground-sogn-local";

  return initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "demo-api-key",
    authDomain:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
      `${projectId}.firebaseapp.com`,
    projectId,
  });
}

export function getFirebaseClientAuth(): Auth | null {
  const app = getOrInitClientApp();
  if (!app) {
    return null;
  }

  const auth = getAuth(app);
  const emulatorUrl = getEmulatorUrl();
  if (emulatorUrl && !emulatorConnected) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    emulatorConnected = true;
  }

  return auth;
}

export async function signInWithGoogle() {
  const auth = getFirebaseClientAuth();
  if (!auth) {
    throw new Error("Firebase Auth er ikke konfigurert.");
  }
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function signInWithEmulatorTestUser(email: string, password: string) {
  if (!isAuthEmulatorEnabled()) {
    throw new Error("E-post/passord-innlogging er kun aktivert i Auth Emulator.");
  }
  const auth = getFirebaseClientAuth();
  if (!auth) {
    throw new Error("Firebase Auth Emulator er ikke konfigurert.");
  }
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutUser() {
  const auth = getFirebaseClientAuth();
  if (!auth) {
    return;
  }
  await signOut(auth);
}
