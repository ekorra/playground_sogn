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
    <header className="pointer-events-auto w-fit rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 shadow-lg backdrop-blur">
      <div className="flex items-baseline gap-2">
        <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
          Playground Sogn
        </h1>
        {buildInfo && (
          <span
            data-testid="app-version"
            title={[
              `v${buildInfo.version}`,
              buildInfo.commitSha ? `commit ${buildInfo.commitSha}` : null,
              buildInfo.revision ? `rev ${buildInfo.revision}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            className="font-mono text-[10px] text-slate-500"
          >
            v{buildInfo.version}
            {buildInfo.shortSha ? ` · ${buildInfo.shortSha}` : ""}
          </span>
        )}
      </div>
      <p className="font-mono text-[11px] text-slate-400">
        Sogndal · {lat.toFixed(3)}°N, {lng.toFixed(3)}°E · z{zoom.toFixed(1)}
      </p>
    </header>
  );
}
