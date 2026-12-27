"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

interface MobileAuthDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly authSlot: ReactNode;
}

export function MobileAuthDialog({
  open,
  onClose,
  authSlot,
}: MobileAuthDialogProps) {
  if (!open) return null;

  return (
    <div
      id="mobile-auth-popover"
      role="dialog"
      aria-modal="true"
      aria-label="Innlogging"
      className="pointer-events-auto fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[calc(16px+env(safe-area-inset-top))]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-card border border-line bg-surface p-3.5 shadow-map-card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Konto</h2>
          <button
            type="button"
            aria-label="Lukk innlogging"
            onClick={onClose}
            className="ui-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-button text-muted hover:bg-fill hover:text-ink"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {authSlot}
      </div>
    </div>
  );
}
