"use client";

import type { BuildInfo } from "@/hooks/useBuildInfo";

interface MapHeaderProps {
  readonly buildInfo: BuildInfo | null;
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
}

export function MapHeader({ buildInfo, lat, lng, zoom }: MapHeaderProps) {
  return (
    <header className="pointer-events-auto w-fit rounded-card border border-line bg-surface px-3.5 py-2 text-ink shadow-map-control">
      <div className="flex items-baseline gap-2">
        <h1 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
          Playground Sogn
        </h1>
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
            className="text-xs text-muted"
          >
            v{buildInfo.version}
            {buildInfo.shortSha ? ` · ${buildInfo.shortSha}` : ""}
          </span>
        ) : null}
      </div>
      <p className="text-xs text-muted">
        Sogndal · {lat.toFixed(3)}°N, {lng.toFixed(3)}°Ø · z{zoom.toFixed(1)}
      </p>
    </header>
  );
}
