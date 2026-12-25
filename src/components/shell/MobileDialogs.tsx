"use client";

import type { ReactNode } from "react";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import { MapAttribution } from "@/components/map/MapAttribution";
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

interface MobileSourcesDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly showTerrainAttribution: boolean;
}

export function MobileSourcesDialog({
  open,
  onClose,
  showTerrainAttribution,
}: MobileSourcesDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kildekreditering"
      className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md space-y-3 rounded-card border border-line bg-surface p-4 text-ink shadow-map-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Kilder og kreditering</h2>
          <button
            type="button"
            aria-label="Lukk kilder"
            onClick={onClose}
            className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-button bg-fill text-ink hover:bg-fill-strong"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <MapAttribution
          positioning="inline"
          showTerrainAttribution={showTerrainAttribution}
        />
        <p className="text-[13px] leading-snug text-muted">{AVALANCHE_DISCLAIMER}</p>
      </div>
    </div>
  );
}
