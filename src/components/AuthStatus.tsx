"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  getFirebaseClientAuth,
  isAuthEmulatorEnabled,
  isFirebaseClientConfigured,
  signInWithEmulatorTestUser,
  signInWithGoogle,
  signOutUser,
} from "@/lib/firebase/client";
import type { AuthMeResponse, UserProfile } from "@/types/auth";

export function AuthStatus() {
  const configured = isFirebaseClientConfigured();
  const emulatorEnabled = isAuthEmulatorEnabled();

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState("test-skier@example.test");
  const [testPassword, setTestPassword] = useState("test-skier-password-123");

  useEffect(() => {
    if (!configured) {
      return;
    }

    const auth = getFirebaseClientAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      setError(null);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const idToken = await nextUser.getIdToken();
        const res = await fetch("/api/auth/me", {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });

        if (res.ok) {
          const data = (await res.json()) as AuthMeResponse;
          setProfile(data.user);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [configured]);

  async function handleGoogleSignIn() {
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError("Kunne ikke logge inn med Google.");
    }
  }

  async function handleEmulatorSignIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await signInWithEmulatorTestUser(testEmail, testPassword);
    } catch {
      setError("Innlogging mot Auth Emulator feilet.");
    }
  }

  async function handleSignOut() {
    setError(null);
    await signOutUser();
  }

  if (!configured) {
    return (
      <div
        className="rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-xs text-slate-400"
        data-testid="auth-status-unconfigured"
      >
        Innlogging (Firebase Auth) er ikke konfigurert i dette miljøet.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-xs text-slate-400">
        Sjekker innloggingsstatus…
      </div>
    );
  }

  if (firebaseUser) {
    const label = profile?.displayName ?? firebaseUser.displayName ?? profile?.email ?? firebaseUser.email ?? "Innlogget bruker";
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm"
        data-testid="auth-status-signed-in"
      >
        <div className="space-y-0.5">
          <p className="font-medium text-slate-100">{label}</p>
          <p className="text-xs text-slate-400">
            {profile ? "Synkronisert med database" : "Innlogget via Firebase"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Logg ut
        </button>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3"
      data-testid="auth-status-signed-out"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-400">Logg inn for å synkronisere profil</span>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
        >
          Logg inn med Google
        </button>
      </div>

      {emulatorEnabled && (
        <form
          onSubmit={handleEmulatorSignIn}
          className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5"
        >
          <input
            type="email"
            aria-label="Testbruker e-post"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
          />
          <input
            type="password"
            aria-label="Testbruker passord"
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
          />
          <button
            type="submit"
            className="rounded border border-sky-700 bg-sky-950 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-900"
          >
            Testinnlogging (Emulator)
          </button>
        </form>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
