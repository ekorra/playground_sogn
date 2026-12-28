"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { FEATURES } from "@/config/features";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatusState,
  type DeleteAccountResult,
} from "@/hooks/useAuth";
import { useFeature } from "@/hooks/useFeature";
import {
  consumePendingRedirectSignIn,
  getFirebaseClientAuth,
  setFirebaseClientConfig,
  signInWithEmulatorTestUser,
  signInWithGoogle as firebaseSignInWithGoogle,
  signOutUser,
} from "@/lib/firebase/client";
import {
  isFirebaseConfigEmulatorEnabled,
  isFirebaseConfigReady,
  shouldShowAccountUi,
  type FirebaseClientConfig,
} from "@/lib/firebase/config";
import type { AuthMeResponse, UserProfile } from "@/types/auth";

interface AuthProviderProps {
  readonly config: FirebaseClientConfig;
  readonly children: ReactNode;
}

interface AuthSessionState {
  readonly status: Exclude<AuthStatusState, "disabled">;
  readonly firebaseUser: FirebaseUser | null;
  readonly profile: UserProfile | null;
  readonly error: string | null;
}

const INITIAL_SESSION: AuthSessionState = {
  status: "loading",
  firebaseUser: null,
  profile: null,
  error: null,
};

/**
 * Felles autentiseringskontekst (Spec 26, `task-062`).
 * Lytter kun til Firebase Auth når konto-UI er synlig (`?labs=konto` i prod eller
 * Auth Emulator i dev/CI), slik at vanlige besøkende ikke vekker Neon eller Firebase.
 */
export function AuthProvider({ config, children }: AuthProviderProps) {
  const kontoFeatureEnabled = useFeature("konto");
  const configured = isFirebaseConfigReady(config);
  const emulatorEnabled = isFirebaseConfigEmulatorEnabled(config);
  const visible = shouldShowAccountUi({
    configured,
    emulatorEnabled,
    featureEnabled: kontoFeatureEnabled,
  });
  const isBetaBadgeVisible = visible && !FEATURES.konto.released && !emulatorEnabled;

  const [session, setSession] = useState<AuthSessionState>(INITIAL_SESSION);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const authRequestSeqRef = useRef(0);

  useEffect(() => {
    setFirebaseClientConfig(config);
  }, [config]);

  useEffect(() => {
    if (!visible) {
      firebaseUserRef.current = null;
      return;
    }

    const auth = getFirebaseClientAuth(config);
    if (!auth) {
      firebaseUserRef.current = null;
      queueMicrotask(() => {
        setSession({
          status: "signed_out",
          firebaseUser: null,
          profile: null,
          error: null,
        });
      });
      return;
    }

    let cancelled = false;
    void consumePendingRedirectSignIn(config);

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const requestId = ++authRequestSeqRef.current;
      firebaseUserRef.current = nextUser;

      if (!nextUser) {
        if (!cancelled) {
          setSession({
            status: "signed_out",
            firebaseUser: null,
            profile: null,
            error: null,
          });
        }
        return;
      }

      if (!cancelled) {
        setSession((prev) => ({
          status: "signed_in",
          firebaseUser: nextUser,
          profile: prev.firebaseUser?.uid === nextUser.uid ? prev.profile : null,
          error: null,
        }));
      }

      let syncedProfile: UserProfile | null = null;
      try {
        const idToken = await nextUser.getIdToken();
        const res = await fetch("/api/auth/me", {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (res.ok) {
          const data = (await res.json()) as AuthMeResponse;
          syncedProfile = data.user;
        }
      } catch {
        syncedProfile = null;
      }

      if (!cancelled && authRequestSeqRef.current === requestId) {
        setSession({
          status: "signed_in",
          firebaseUser: nextUser,
          profile: syncedProfile,
          error: null,
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [config, visible]);

  const getIdToken = useCallback(async (forceRefresh = false): Promise<string | null> => {
    const currentUser = firebaseUserRef.current;
    if (!currentUser) {
      return null;
    }
    try {
      return await currentUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSession((prev) => ({ ...prev, error: null }));
    try {
      await firebaseSignInWithGoogle(config);
    } catch {
      setSession((prev) => ({
        ...prev,
        error: "Kunne ikke logge inn med Google.",
      }));
    }
  }, [config]);

  const signInWithEmulator = useCallback(
    async (email: string, password: string) => {
      setSession((prev) => ({ ...prev, error: null }));
      try {
        await signInWithEmulatorTestUser(email, password, config);
      } catch {
        setSession((prev) => ({
          ...prev,
          error: "Innlogging mot Auth Emulator feilet.",
        }));
      }
    },
    [config],
  );

  const signOut = useCallback(async () => {
    setSession((prev) => ({ ...prev, error: null }));
    try {
      await signOutUser(config);
    } catch {
      setSession((prev) => ({
        ...prev,
        error: "Kunne ikke logge ut akkurat nå.",
      }));
    }
  }, [config]);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    const currentUser = firebaseUserRef.current;
    if (!currentUser) {
      return {
        ok: false,
        error: "Du må være innlogget for å slette lagrede data.",
      };
    }

    try {
      const idToken = await currentUser.getIdToken(true);
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      if (!res.ok) {
        return {
          ok: false,
          error: "Kunne ikke slette konto og lagrede data akkurat nå.",
        };
      }

      // Hvis Firebase krever nylig innlogging for konto-sletting, logg i det minste ut.
      await currentUser.delete().catch(() => signOutUser(config));
      firebaseUserRef.current = null;
      setSession({
        status: "signed_out",
        firebaseUser: null,
        profile: null,
        error: null,
      });
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Kunne ikke slette konto og lagrede data akkurat nå.",
      };
    }
  }, [config]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured,
      emulatorEnabled,
      visible,
      isBetaBadgeVisible,
      status: visible ? session.status : "disabled",
      firebaseUser: visible ? session.firebaseUser : null,
      profile: visible ? session.profile : null,
      error: visible ? session.error : null,
      getIdToken,
      signInWithGoogle,
      signInWithEmulator,
      signOut,
      deleteAccount,
    }),
    [
      configured,
      emulatorEnabled,
      visible,
      isBetaBadgeVisible,
      session,
      getIdToken,
      signInWithGoogle,
      signInWithEmulator,
      signOut,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
