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
        className="rounded-control border border-line bg-fill px-3.5 py-2.5 text-xs text-muted"
        data-testid="auth-status-unconfigured"
      >
        Innlogging (Firebase Auth) er ikke konfigurert i dette miljøet.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-control border border-line bg-fill px-3.5 py-2.5 text-xs text-muted">
        Sjekker innloggingsstatus…
      </div>
    );
  }

  if (firebaseUser) {
    const label =
      profile?.displayName ??
      firebaseUser.displayName ??
      profile?.email ??
      firebaseUser.email ??
      "Innlogget bruker";
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface px-4 py-3 text-sm text-ink"
        data-testid="auth-status-signed-in"
      >
        <div className="space-y-0.5">
          <p className="font-semibold text-ink">{label}</p>
          <p className="text-xs text-muted">
            {profile ? "Synkronisert med database" : "Innlogget via Firebase"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="ui-focus-ring min-h-9 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong"
        >
          Logg ut
        </button>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 rounded-control border border-line bg-surface px-4 py-3 text-ink"
      data-testid="auth-status-signed-out"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-muted">Logg inn for å synkronisere profil</span>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="ui-focus-ring min-h-9 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-xs font-semibold text-surface transition-opacity hover:opacity-90"
        >
          Logg inn med Google
        </button>
      </div>

      {emulatorEnabled ? (
        <form
          onSubmit={handleEmulatorSignIn}
          className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5"
        >
          <input
            type="email"
            aria-label="Testbruker e-post"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="ui-focus-ring min-h-11 min-w-0 flex-1 rounded-control-sm border border-outline bg-surface px-2.5 py-1 text-base text-ink lg:min-h-9 lg:text-xs"
          />
          <input
            type="password"
            aria-label="Testbruker passord"
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            className="ui-focus-ring min-h-11 min-w-0 flex-1 rounded-control-sm border border-outline bg-surface px-2.5 py-1 text-base text-ink lg:min-h-9 lg:text-xs"
          />
          <button
            type="submit"
            className="ui-focus-ring min-h-9 cursor-pointer rounded-button border border-ink bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong"
          >
            Testinnlogging (Emulator)
          </button>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-control-sm bg-fill px-2.5 py-1.5 text-xs font-medium text-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
