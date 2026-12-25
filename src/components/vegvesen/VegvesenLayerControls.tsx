"use client";

import { useState } from "react";
import {
  LOCAL_CAMERA_BADGE_CLASS,
  LOCAL_CAMERA_MARKER_COLOR,
  VEGVESEN_SOURCE_BADGE_CLASS,
} from "@/config/local-cameras";
import { CAMERA_FRESHNESS_META, formatAgeLabel } from "@/config/vegvesen";
import type { CameraFeature, CameraSourceFilter } from "@/types/cameras";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";

const SOURCE_FILTER_OPTIONS: readonly {
  readonly value: CameraSourceFilter;
  readonly label: string;
}[] = [
  { value: "all", label: "Alle" },
  { value: "vegvesen", label: "Vegvesen" },
  { value: "local", label: "Lokale" },
];

interface VegvesenLayerControlsProps {
  readonly camerasEnabled: boolean;
  readonly onToggleCameras: () => void;
  readonly cameraSourceFilter: CameraSourceFilter;
  readonly onChangeCameraSourceFilter: (filter: CameraSourceFilter) => void;
  readonly availableOnly: boolean;
  readonly onChangeAvailableOnly: (value: boolean) => void;
  readonly cameras: readonly CameraFeature[];
  readonly totalCameraCount: number;
  readonly staleCameraCount: number;
  readonly unavailableCameraCount: number;
  readonly camerasLoading: boolean;
  readonly camerasCacheStale: boolean;
  readonly camerasError: string | null;
  readonly localCamerasError?: string | null;
  readonly selectedCameraId: string | null;
  readonly onSelectCamera: (feature: CameraFeature) => void;
  readonly weatherEnabled: boolean;
  readonly onToggleWeather: () => void;
  readonly weatherStations: readonly VegvesenWeatherFeature[];
  readonly weatherLoading: boolean;
  readonly weatherCacheStale: boolean;
  readonly weatherError: string | null;
  readonly selectedWeatherStationId: string | null;
  readonly onSelectWeatherStation: (feature: VegvesenWeatherFeature) => void;
}

function formatTempCompact(value: number | null): string {
  if (value === null) return "—";
  return `${value.toFixed(1).replace(".", ",")} °C`;
}

export function VegvesenLayerControls({
  camerasEnabled,
  onToggleCameras,
  cameraSourceFilter,
  onChangeCameraSourceFilter,
  availableOnly,
  onChangeAvailableOnly,
  cameras,
  totalCameraCount,
  staleCameraCount,
  unavailableCameraCount,
  camerasLoading,
  camerasCacheStale,
  camerasError,
  localCamerasError = null,
  selectedCameraId,
  onSelectCamera,
  weatherEnabled,
  onToggleWeather,
  weatherStations,
  weatherLoading,
  weatherCacheStale,
  weatherError,
  selectedWeatherStationId,
  onSelectWeatherStation,
}: VegvesenLayerControlsProps) {
  const [cameraListOpen, setCameraListOpen] = useState(false);
  const [weatherListOpen, setWeatherListOpen] = useState(false);

  const issueCount = staleCameraCount + unavailableCameraCount;

  return (
    <section
      aria-label="Kameraer og vegvær"
      className="w-[min(19rem,calc(100vw-1.5rem))] space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="space-y-2.5">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={camerasEnabled}
              onChange={() => {
                if (camerasEnabled) {
                  setCameraListOpen(false);
                }
                onToggleCameras();
              }}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-emerald-400"
            />
            <span className="text-sm font-semibold text-slate-100">Webkameraer</span>
          </span>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {camerasLoading ? "…" : `${cameras.length}/${totalCameraCount}`}
          </span>
        </label>

        {camerasEnabled && (
          <div className="space-y-2.5 border-t border-slate-800 pt-2.5">
            <fieldset className="space-y-1.5">
              <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kilde
              </legend>
              <div className="grid grid-cols-3 gap-1.5">
                {SOURCE_FILTER_OPTIONS.map((option) => {
                  const active = cameraSourceFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeCameraSourceFilter(option.value)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? option.value === "local"
                            ? "border-violet-400 bg-violet-500/20 text-violet-100"
                            : "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                          : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-1.5">
              <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kamerastatus
              </legend>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={!availableOnly}
                  onClick={() => onChangeAvailableOnly(false)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    !availableOnly
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                      : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  Alle
                </button>
                <button
                  type="button"
                  aria-pressed={availableOnly}
                  onClick={() => onChangeAvailableOnly(true)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    availableOnly
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                      : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  Tilgjengelige
                </button>
              </div>
            </fieldset>

            {issueCount > 0 && (
              <p className="text-[11px] text-amber-300">
                {unavailableCameraCount > 0 && `${unavailableCameraCount} utilgjengelige`}
                {unavailableCameraCount > 0 && staleCameraCount > 0 && " · "}
                {staleCameraCount > 0 && `${staleCameraCount} gamle (> 60 min)`}
              </p>
            )}

            {camerasCacheStale && (
              <p className="text-[11px] text-amber-300">
                Viser hurtigbufrede kameraer (Vegvesen svarte ikke).
              </p>
            )}
            {camerasError && (
              <p role="alert" className="text-[11px] text-rose-300">
                {camerasError}
              </p>
            )}
            {localCamerasError && (
              <p role="alert" className="text-[11px] text-rose-300">
                {localCamerasError}
              </p>
            )}
            {!camerasLoading &&
              !camerasError &&
              !localCamerasError &&
              cameras.length === 0 && (
                <p className="text-[11px] text-slate-400">
                  Ingen kameraer matcher filteret i Sogndal-området.
                </p>
              )}

            {cameras.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={cameraListOpen}
                  onClick={() => setCameraListOpen((prev) => !prev)}
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                >
                  {cameraListOpen
                    ? "Skjul kameraer"
                    : `Vis kameraer (${cameras.length})`}
                </button>

                {cameraListOpen && (
                  <ul
                    aria-label="Liste over kameraer"
                    className="max-h-[30dvh] divide-y divide-slate-800 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70"
                  >
                    {cameras.map((feature) => {
                      const cam = feature.properties;
                      const isLocal = cam.provider === "local";
                      const meta = CAMERA_FRESHNESS_META[cam.freshness];
                      const ageLabel = formatAgeLabel(cam.ageMinutes);
                      const isSelected = selectedCameraId === cam.id;
                      return (
                        <li key={cam.id}>
                          <button
                            type="button"
                            onClick={() => onSelectCamera(feature)}
                            className={`flex w-full items-start justify-between gap-2 px-2.5 py-2 text-left text-xs transition hover:bg-slate-800/80 ${
                              isSelected
                                ? isLocal
                                  ? "bg-violet-500/15"
                                  : "bg-emerald-500/15"
                                : ""
                            }`}
                          >
                            <span className="min-w-0 flex-1 space-y-0.5">
                              <span className="flex items-center gap-1.5">
                                {isLocal && (
                                  <span
                                    aria-hidden="true"
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: LOCAL_CAMERA_MARKER_COLOR }}
                                  />
                                )}
                                <span className="truncate font-medium text-slate-100">
                                  {cam.name}
                                </span>
                              </span>
                              <span className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                                {isLocal ? (
                                  <>
                                    <span
                                      className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${LOCAL_CAMERA_BADGE_CLASS}`}
                                    >
                                      Lokalt kamera
                                    </span>
                                    {cam.area && <span>{cam.area}</span>}
                                    {cam.elevationM !== null && (
                                      <span>· {cam.elevationM} moh.</span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${VEGVESEN_SOURCE_BADGE_CLASS}`}
                                    >
                                      Vegvesen
                                    </span>
                                    {cam.roadLabel && (
                                      <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-slate-200">
                                        {cam.roadLabel}
                                      </span>
                                    )}
                                    {cam.orientation && <span>mot {cam.orientation}</span>}
                                    {ageLabel && <span>· {ageLabel} siden</span>}
                                  </>
                                )}
                              </span>
                            </span>
                            {!isLocal && (
                              <span
                                className={`mt-0.5 shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                              >
                                {meta.shortLabel}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t border-slate-800 pt-3">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={weatherEnabled}
              onChange={() => {
                if (weatherEnabled) {
                  setWeatherListOpen(false);
                }
                onToggleWeather();
              }}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-400"
            />
            <span className="text-sm font-semibold text-slate-100">
              Vegværstasjoner
            </span>
          </span>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {weatherLoading ? "…" : `${weatherStations.length}`}
          </span>
        </label>

        {weatherEnabled && (
          <div className="space-y-2 border-t border-slate-800 pt-2.5">
            {weatherCacheStale && (
              <p className="text-[11px] text-amber-300">
                Viser hurtigbufrede målinger (Vegvesen svarte ikke).
              </p>
            )}
            {weatherError && <p className="text-[11px] text-rose-300">{weatherError}</p>}
            {!weatherLoading && !weatherError && weatherStations.length === 0 && (
              <p className="text-[11px] text-slate-400">
                Ingen vegværstasjoner funnet i Sogndal-området.
              </p>
            )}

            {weatherStations.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={weatherListOpen}
                  onClick={() => setWeatherListOpen((prev) => !prev)}
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                >
                  {weatherListOpen
                    ? "Skjul målestasjoner"
                    : `Vis målestasjoner (${weatherStations.length})`}
                </button>

                {weatherListOpen && (
                  <ul
                    aria-label="Liste over vegværstasjoner"
                    className="max-h-[30dvh] divide-y divide-slate-800 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70"
                  >
                    {weatherStations.map((feature) => {
                      const station = feature.properties;
                      const isSelected = selectedWeatherStationId === station.id;
                      return (
                        <li key={station.id}>
                          <button
                            type="button"
                            onClick={() => onSelectWeatherStation(feature)}
                            className={`flex w-full items-start justify-between gap-2 px-2.5 py-2 text-left text-xs transition hover:bg-slate-800/80 ${
                              isSelected ? "bg-sky-500/15" : ""
                            }`}
                          >
                            <span className="min-w-0 flex-1 space-y-0.5">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate font-medium text-slate-100">
                                  {station.name}
                                </span>
                                {station.freshness === "stale" && (
                                  <span className="shrink-0 rounded border border-amber-500/40 bg-amber-500/20 px-1 py-0.5 text-[9px] font-semibold text-amber-200">
                                    Gammel
                                  </span>
                                )}
                              </span>
                              <span className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                                {station.roadLabel && (
                                  <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-slate-200">
                                    {station.roadLabel}
                                  </span>
                                )}
                                <span>
                                  Veg: {formatTempCompact(station.roadSurfaceTemperatureC)}
                                </span>
                                {station.windSpeedMs !== null && (
                                  <span>
                                    · {station.windSpeedMs.toFixed(1).replace(".", ",")} m/s
                                  </span>
                                )}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-xs font-semibold text-sky-300">
                              {formatTempCompact(station.airTemperatureC)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
