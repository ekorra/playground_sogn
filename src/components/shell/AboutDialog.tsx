"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ABOUT_CONFIG } from "@/config/about";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import { MapAttribution } from "@/components/map/MapAttribution";
import { Icon } from "@/components/ui/Icon";
import type { BuildInfo } from "@/hooks/useBuildInfo";

interface AboutDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly showTerrainAttribution: boolean;
  readonly showHighResAttribution?: boolean;
  readonly buildInfo: BuildInfo | null;
}

/**
 * Felles «Om»-dialog for web og mobil (Spec 19, `task-041`).
 * Samler kilder/kreditering, ansvarsfraskrivelse, veikart, versjon
 * og lenker for tilbakemelding og «Buy me a coffee» (`task-059`).
 */
export function AboutDialog({
  open,
  onClose,
  showTerrainAttribution,
  showHighResAttribution,
  buildInfo,
}: AboutDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasCommunityLinks = Boolean(
    ABOUT_CONFIG.feedbackUrl || ABOUT_CONFIG.supportUrl,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Om Playground Sogn"
      className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[min(85dvh,42rem)] w-full max-w-md space-y-4 overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold leading-tight text-ink">
              {ABOUT_CONFIG.appName}
            </h2>
            <p className="mt-1 text-sm leading-snug text-muted">
              {ABOUT_CONFIG.tagline}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Lukk om"
            onClick={onClose}
            className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-button bg-fill text-ink hover:bg-fill-strong"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <section className="space-y-2" aria-label="Kilder og kreditering">
          <h3 className="text-sm font-bold text-ink">Kilder og kreditering</h3>
          <MapAttribution
            positioning="inline"
            showTerrainAttribution={showTerrainAttribution}
            showHighResAttribution={showHighResAttribution}
          />
        </section>

        <p className="text-[13px] leading-snug text-muted">
          {AVALANCHE_DISCLAIMER}
        </p>

        <section className="space-y-1.5 border-t border-line pt-3" aria-label="Personvern og lagring">
          <h3 className="text-sm font-bold text-ink">Personvern og lagring</h3>
          <p className="text-[13px] leading-snug text-muted">
            Uten innlogging lagres kartpreferanser, favoritter og skiruter kun
            lokalt i nettleseren din. Logger du inn, lagres konto og
            synkroniserte data i databasen, og du kan slette alt når som helst
            fra konto-panelet.
          </p>
        </section>

        {hasCommunityLinks ? (
          <section className="space-y-2 border-t border-line pt-3" aria-label="Bidra og støtte">
            <h3 className="text-sm font-bold text-ink">
              {ABOUT_CONFIG.feedbackUrl ? "Tilbakemelding og støtte" : "Støtt prosjektet"}
            </h3>
            {ABOUT_CONFIG.supportUrl ? (
              <p className="text-[13px] leading-snug text-muted">
                Appen er et gratis hobbyprosjekt. Liker du den, kan du gi et
                frivillig tips.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {ABOUT_CONFIG.feedbackUrl ? (
                <a
                  href={ABOUT_CONFIG.feedbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ui-focus-ring inline-flex min-h-11 items-center justify-center rounded-button border border-outline bg-fill px-3.5 text-sm font-semibold text-ink hover:bg-fill-strong"
                >
                  Gi tilbakemelding
                </a>
              ) : null}
              {ABOUT_CONFIG.supportUrl ? (
                <a
                  href={ABOUT_CONFIG.supportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ui-focus-ring inline-flex min-h-11 items-center justify-center rounded-button bg-ink px-3.5 text-sm font-semibold text-surface hover:opacity-90"
                >
                  Buy me a coffee
                </a>
              ) : null}
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
          <Link
            href="/roadmap"
            onClick={onClose}
            className="ui-focus-ring rounded-control-sm font-semibold text-ink underline-offset-2 hover:underline"
          >
            Veikart
          </Link>
          {buildInfo ? (
            <span
              data-testid="about-app-version"
              title={[
                `v${buildInfo.version}`,
                buildInfo.commitSha ? `commit ${buildInfo.commitSha}` : null,
                buildInfo.revision ? `rev ${buildInfo.revision}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              v{buildInfo.version}
              {buildInfo.shortSha ? ` · ${buildInfo.shortSha}` : ""}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
