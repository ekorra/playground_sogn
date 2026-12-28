"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";

export function AuthStatus() {
  const {
    configured,
    emulatorEnabled,
    isBetaBadgeVisible,
    status,
    firebaseUser,
    profile,
    error,
    signInWithGoogle,
    signInWithEmulator,
    signOut,
    deleteAccount,
  } = useAuth();

  const [testEmail, setTestEmail] = useState("test-skier@example.test");
  const [testPassword, setTestPassword] = useState("test-skier-password-123");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleEmulatorSignIn(event: FormEvent) {
    event.preventDefault();
    await signInWithEmulator(testEmail, testPassword);
  }

  async function handleSignOut() {
    setConfirmDeleteOpen(false);
    setDeleteError(null);
    await signOut();
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    const result = await deleteAccount();
    setDeleting(false);
    if (result.ok) {
      setConfirmDeleteOpen(false);
    } else {
      setDeleteError(result.error);
    }
  }

  if (!configured || status === "disabled") {
    return (
      <div
        className="rounded-control border border-line bg-fill px-3.5 py-2.5 text-xs text-muted"
        data-testid="auth-status-unconfigured"
      >
        Innlogging (Firebase Auth) er ikke konfigurert i dette miljøet.
      </div>
    );
  }

  if (status === "loading") {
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
        className="space-y-3 rounded-control border border-line bg-surface px-4 py-3 text-sm text-ink"
        data-testid="auth-status-signed-in"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold text-ink">{label}</p>
              {isBetaBadgeVisible ? (
                <span className="inline-flex items-center rounded-full bg-fill-strong px-2 py-0.5 text-xs font-semibold text-ink">
                  Under testing
                </span>
              ) : null}
            </div>
            <p className="text-xs text-muted">
              {profile ? "Synkronisert med database" : "Innlogget via Firebase"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={deleting}
            className="ui-focus-ring min-h-11 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-9"
          >
            Logg ut
          </button>
        </div>

        {profile ? (
          <div className="border-t border-line pt-2.5">
            {confirmDeleteOpen ? (
              <div className="space-y-2 rounded-control-sm border border-outline bg-fill p-2.5">
                <p className="text-xs leading-snug text-ink">
                  Dette sletter kontoen din og alle lagrede data fra databasen.
                  Handlingen kan ikke angres.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    className="ui-focus-ring min-h-11 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-xs font-semibold text-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-9"
                  >
                    {deleting ? "Sletter…" : "Bekreft sletting"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteOpen(false);
                      setDeleteError(null);
                    }}
                    disabled={deleting}
                    className="ui-focus-ring min-h-11 cursor-pointer rounded-button border border-outline bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-9"
                  >
                    Avbryt
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(true);
                  setDeleteError(null);
                }}
                className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm px-1 text-xs font-medium text-muted underline underline-offset-2 transition-colors hover:text-ink lg:min-h-9"
              >
                Slett lagrede data
              </button>
            )}
          </div>
        ) : null}

        {deleteError || error ? (
          <p
            role="alert"
            className="rounded-control-sm bg-fill px-2.5 py-1.5 text-xs font-medium text-ink"
          >
            {deleteError ?? error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="space-y-3 rounded-control border border-line bg-surface px-4 py-3 text-ink"
      data-testid="auth-status-signed-out"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-muted">Logg inn for å synkronisere profil</span>
          {isBetaBadgeVisible ? (
            <span className="inline-flex items-center rounded-full bg-fill-strong px-2 py-0.5 text-xs font-semibold text-ink">
              Under testing
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="ui-focus-ring min-h-11 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-xs font-semibold text-surface transition-opacity hover:opacity-90 lg:min-h-9"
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
            className="ui-focus-ring min-h-11 cursor-pointer rounded-button border border-ink bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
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
