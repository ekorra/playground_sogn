"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import type { BasemapId } from "@/config/map-layers";
import {
  AllLayersSection,
  BasemapSection,
  type KartvalgLayersProps,
} from "@/components/map/LayerControlsSections";
import { Icon } from "@/components/ui/Icon";
import type { BuildInfo } from "@/hooks/useBuildInfo";

interface MobileKartvalgPanelProps {
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly layersProps: KartvalgLayersProps;
  readonly hillshadeEnabled: boolean;
  readonly onToggleHillshade: () => void;
  /** 3D-valg på berøringsskjerm, når 3D er på. */
  readonly terrainSlot?: ReactNode;
  readonly onResetView: () => void;
  readonly onClose: () => void;
  readonly sourcesTrigger?: ReactNode;
  readonly buildInfo: BuildInfo | null;
}

/**
 * Mobil Kartvalg-visning inne i bunnarket (Spec 12, `mobil-kartvalg.jpg`).
 */
export function MobileKartvalgPanel({
  basemap,
  onChangeBasemap,
  layersProps,
  hillshadeEnabled,
  onToggleHillshade,
  terrainSlot,
  onResetView,
  onClose,
  sourcesTrigger,
  buildInfo,
}: MobileKartvalgPanelProps) {
  return (
    <section
      id="mobile-kartvalg-panel"
      role="region"
      aria-label="Kartlag og bakgrunnskart"
      className="space-y-4 pb-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[22px] font-extrabold leading-tight text-ink">
          Kartvalg
        </h2>
        <button
          type="button"
          aria-label="Lukk kartvalg"
          onClick={onClose}
          className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-button bg-fill text-ink hover:bg-fill-strong"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {terrainSlot}

      <BasemapSection basemap={basemap} onChangeBasemap={onChangeBasemap} />

      <AllLayersSection
        idPrefix="mobile-kartvalg"
        {...layersProps}
        hillshadeEnabled={hillshadeEnabled}
        onToggleHillshade={onToggleHillshade}
      />

      <div className="border-t border-line pt-3">
        <button
          type="button"
          onClick={onResetView}
          className="ui-focus-ring inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-button border border-outline bg-fill px-3 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
        >
          Tilbake til Sogndal
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-3">
          {sourcesTrigger}
          <Link
            href="/roadmap"
            data-testid="roadmap-link"
            className="ui-focus-ring rounded-control-sm font-semibold text-ink underline-offset-2 hover:underline"
          >
            Veikart
          </Link>
        </div>
        {buildInfo ? (
          <span
            data-testid="app-version"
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

      <p className="text-[13px] leading-snug text-muted">{AVALANCHE_DISCLAIMER}</p>
    </section>
  );
}
