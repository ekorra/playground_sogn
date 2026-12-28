import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
} from "firebase/auth";
import {
  isFirebaseConfigEmulatorEnabled,
  isFirebaseConfigReady,
  normalizeEmulatorUrl,
  type FirebaseClientConfig,
} from "./config";

let emulatorConnected = false;
let runtimeConfig: FirebaseClientConfig | null = null;

function readBuildTimeFirebaseClientConfig(): FirebaseClientConfig {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || null,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || null,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || null,
    emulatorHost: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?.trim() || null,
  };
}

export function setFirebaseClientConfig(config: FirebaseClientConfig): void {
  runtimeConfig = config;
}

function resolveClientConfig(config?: FirebaseClientConfig): FirebaseClientConfig {
  return config ?? runtimeConfig ?? readBuildTimeFirebaseClientConfig();
}

export function isAuthEmulatorEnabled(config?: FirebaseClientConfig): boolean {
  return isFirebaseConfigEmulatorEnabled(resolveClientConfig(config));
}

export function isFirebaseClientConfigured(config?: FirebaseClientConfig): boolean {
  return isFirebaseConfigReady(resolveClientConfig(config));
}

function getOrInitClientApp(config: FirebaseClientConfig): FirebaseApp | null {
  if (!isFirebaseConfigReady(config)) {
    return null;
  }

  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = config.projectId?.trim() || "playground-sogn-local";

  return initializeApp({
    apiKey: config.apiKey?.trim() || "demo-api-key",
    authDomain: config.authDomain?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
  });
}

export function getFirebaseClientAuth(config?: FirebaseClientConfig): Auth | null {
  const resolved = resolveClientConfig(config);
  const app = getOrInitClientApp(resolved);
  if (!app) {
    return null;
  }

  const auth = getAuth(app);
  const emulatorUrl = normalizeEmulatorUrl(resolved.emulatorHost);
  if (emulatorUrl && !emulatorConnected) {
    try {
      connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    } catch {
      // Kan allerede være koblet til ved hot reload / React Strict Mode.
    }
    emulatorConnected = true;
  }

  return auth;
}

function shouldFallbackToRedirect(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  return (
    code === "auth/popup-blocked" ||
    code === "auth/operation-not-supported-in-this-environment"
  );
}

export async function signInWithGoogle(config?: FirebaseClientConfig) {
  const auth = getFirebaseClientAuth(config);
  if (!auth) {
    throw new Error("Firebase Auth er ikke konfigurert.");
  }
  const provider = new GoogleAuthProvider();
  try {
    return await signInWithPopup(auth, provider);
  } catch (error) {
    if (shouldFallbackToRedirect(error)) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw error;
  }
}

export async function consumePendingRedirectSignIn(config?: FirebaseClientConfig) {
  const auth = getFirebaseClientAuth(config);
  if (!auth) {
    return null;
  }
  try {
    return await getRedirectResult(auth);
  } catch {
    return null;
  }
}

export async function signInWithEmulatorTestUser(
  email: string,
  password: string,
  config?: FirebaseClientConfig,
) {
  if (!isAuthEmulatorEnabled(config)) {
    throw new Error("E-post/passord-innlogging er kun aktivert i Auth Emulator.");
  }
  const auth = getFirebaseClientAuth(config);
  if (!auth) {
    throw new Error("Firebase Auth Emulator er ikke konfigurert.");
  }
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutUser(config?: FirebaseClientConfig) {
  const auth = getFirebaseClientAuth(config);
  if (!auth) {
    return;
  }
  await signOut(auth);
}
