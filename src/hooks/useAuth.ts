"use client";

import { createContext, useContext } from "react";
import type { User as FirebaseUser } from "firebase/auth";
import type { UserProfile } from "@/types/auth";

export type AuthStatusState = "disabled" | "loading" | "signed_out" | "signed_in";

export type DeleteAccountResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string };

export interface AuthContextValue {
  readonly configured: boolean;
  readonly emulatorEnabled: boolean;
  readonly visible: boolean;
  readonly isBetaBadgeVisible: boolean;
  readonly status: AuthStatusState;
  readonly firebaseUser: FirebaseUser | null;
  readonly profile: UserProfile | null;
  readonly error: string | null;
  readonly getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  readonly signInWithGoogle: () => Promise<void>;
  readonly signInWithEmulator: (email: string, password: string) => Promise<void>;
  readonly signOut: () => Promise<void>;
  readonly deleteAccount: () => Promise<DeleteAccountResult>;
}

const DEFAULT_AUTH_CONTEXT: AuthContextValue = {
  configured: false,
  emulatorEnabled: false,
  visible: false,
  isBetaBadgeVisible: false,
  status: "disabled",
  firebaseUser: null,
  profile: null,
  error: null,
  getIdToken: async () => null,
  signInWithGoogle: async () => {},
  signInWithEmulator: async () => {},
  signOut: async () => {},
  deleteAccount: async () => ({
    ok: false,
    error: "Konto er ikke tilgjengelig akkurat nå.",
  }),
};

export const AuthContext = createContext<AuthContextValue>(DEFAULT_AUTH_CONTEXT);

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
