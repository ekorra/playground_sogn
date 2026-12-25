"use client";

import {
  BASEMAP_LAYERS,
  BASEMAP_ORDER,
  OVERLAY_LAYERS,
  OVERLAY_ORDER,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";

interface LayerControlPanelProps {
  readonly isOpen: boolean;
  readonly onToggleOpen: () => void;
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
  readonly activeLayers: readonly OverlayLayerId[];
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly stationsEnabled: boolean;
  readonly onToggleStations: () => void;
  readonly stationsCount?: number;
  readonly stationsLoading?: boolean;
  readonly stationsConfigured?: boolean | null;
  readonly stationsStale?: boolean;
  readonly stationsError?: string | null;
  readonly onResetView: () => void;
}

export function LayerControlPanel({
  isOpen,
  onToggleOpen,
  basemap,
  onChangeBasemap,
  activeLayers,
  onToggleLayer,
  steepnessOpacity,
  runoutOpacity,
  onChangeOpacity,
  stationsEnabled,
  onToggleStations,
  stationsCount = 0,
  stationsLoading = false,
  stationsConfigured = null,
  stationsStale = false,
  stationsError = null,
  onResetView,
}: LayerControlPanelProps) {
  const activeCount = activeLayers.length + (stationsEnabled ? 1 : 0);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls="map-layer-panel"
        className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-sm font-medium text-slate-100 shadow-lg backdrop-blur transition hover:bg-slate-800/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 text-sky-400"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2 2 7l10 5 10-5-10-5Z" />
          <path d="m2 12 10 5 10-5" />
          <path d="m2 17 10 5 10-5" />
        </svg>
        <span>Kartlag</span>
        {activeCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500/20 px-1.5 text-xs font-semibold text-sky-300">
            {activeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id="map-layer-panel"
          role="region"
          aria-label="Kartlag og bakgrunnskart"
          className="w-[min(19rem,calc(100vw-1.5rem))] rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
        >
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Skredlag (NVE)
              </legend>

              {OVERLAY_ORDER.map((layerId) => {
                const layer = OVERLAY_LAYERS[layerId];
                const isActive = activeLayers.includes(layerId);
                const opacity =
                  layerId === "steepness" ? steepnessOpacity : runoutOpacity;

                return (
                  <div
                    key={layerId}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5"
                  >
                    <label
                      htmlFor={`layer-${layerId}`}
                      className="flex cursor-pointer items-start gap-2.5"
                    >
                      <input
                        id={`layer-${layerId}`}
                        type="checkbox"
                        checked={isActive}
                        onChange={() => onToggleLayer(layerId)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-400"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-100">
                          {layer.label}
                        </span>
                        <span className="block text-xs text-slate-400">
                          {layer.description}
                        </span>
                      </span>
                    </label>

                    {isActive && (
                      <div className="mt-2.5 pl-6">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                          <label htmlFor={`opacity-${layerId}`}>Opasitet</label>
                          <span className="font-mono text-slate-200">{opacity} %</span>
                        </div>
                        <input
                          id={`opacity-${layerId}`}
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={opacity}
                          aria-label={`Opasitet for ${layer.label}`}
                          onChange={(e) =>
                            onChangeOpacity(layerId, Number.parseInt(e.target.value, 10))
                          }
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-sky-400"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </fieldset>

            <fieldset className="space-y-2 border-t border-slate-800 pt-3">
              <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Vær & målestasjoner
              </legend>

              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                <label
                  htmlFor="layer-stations"
                  className="flex cursor-pointer items-start gap-2.5"
                >
                  <input
                    id="layer-stations"
                    type="checkbox"
                    checked={stationsEnabled}
                    onChange={onToggleStations}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-400"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-medium text-slate-100">
                      <span>Værstasjoner (Frost)</span>
                      {stationsEnabled && !stationsLoading && stationsConfigured === true && (
                        <span className="font-mono text-[11px] text-sky-300">
                          {stationsCount}
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-slate-400">
                      Live temperatur, vind og snødybde fra MET Frost
                    </span>
                  </span>
                </label>

                {stationsEnabled && stationsLoading && (
                  <p className="mt-2 pl-6 text-[11px] text-slate-400">
                    Henter målestasjoner…
                  </p>
                )}

                {stationsEnabled && !stationsLoading && stationsConfigured === false && (
                  <p className="mt-2 pl-6 text-[11px] text-slate-400">
                    Frost API er ikke konfigurert i dette miljøet (mangler FROST_CLIENT_ID).
                  </p>
                )}

                {stationsEnabled && !stationsLoading && stationsStale && (
                  <p className="mt-2 pl-6 text-[11px] text-amber-300">
                    Viser bufrede stasjonsdata.
                  </p>
                )}

                {stationsEnabled && !stationsLoading && stationsError && (
                  <p className="mt-2 pl-6 text-[11px] text-amber-300">{stationsError}</p>
                )}
              </div>
            </fieldset>

            <fieldset className="space-y-2 border-t border-slate-800 pt-3">
              <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Bakgrunnskart
              </legend>
              <div className="grid grid-cols-3 gap-1.5">
                {BASEMAP_ORDER.map((id) => {
                  const cfg = BASEMAP_LAYERS[id];
                  const selected = basemap === id;
                  return (
                    <label
                      key={id}
                      className={`cursor-pointer rounded-md border px-2 py-1.5 text-center text-xs font-medium transition ${
                        selected
                          ? "border-sky-400 bg-sky-500/20 text-sky-200"
                          : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <input
                        type="radio"
                        name="basemap"
                        value={id}
                        checked={selected}
                        onChange={() => onChangeBasemap(id)}
                        className="sr-only"
                      />
                      {cfg.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={onResetView}
                className="w-full rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                Tilbake til Sogndal
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
