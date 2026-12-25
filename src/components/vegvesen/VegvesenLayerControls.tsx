"use client";

import { useState } from "react";
import {
  LOCAL_CAMERA_BADGE_CLASS,
  LOCAL_CAMERA_MARKER_COLOR,
  VEGVESEN_SOURCE_BADGE_CLASS,
} from "@/config/local-cameras";
import { CAMERA_FRESHNESS_META, formatAgeLabel } from "@/config/vegvesen";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { StatusNote } from "@/components/ui/StatusNote";
import { joinClasses } from "@/lib/ui/primitives";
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
  readonly embedded?: boolean;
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
  embedded = false,
}: VegvesenLayerControlsProps) {
  const [cameraListOpen, setCameraListOpen] = useState(false);
  const [weatherListOpen, setWeatherListOpen] = useState(false);

  const issueCount = staleCameraCount + unavailableCameraCount;

  return (
    <section
      aria-label="Kameraer og vegvær"
      className={joinClasses(
        "space-y-3 rounded-card border border-line bg-surface p-3.5 text-ink",
        embedded ? "w-full" : "w-[min(19rem,calc(100vw-1.5rem))] shadow-map-card",
      )}
    >
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <LayerSwitch
              id="layer-cameras"
              checked={camerasEnabled}
              onChange={() => {
                if (camerasEnabled) {
                  setCameraListOpen(false);
                }
                onToggleCameras();
              }}
              label="Webkameraer"
            />
          </div>
          <span className="shrink-0 rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-muted">
            {camerasLoading ? "…" : `${cameras.length}/${totalCameraCount}`}
          </span>
        </div>

        {camerasEnabled ? (
          <div className="space-y-2.5 border-t border-line pt-2.5">
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-bold uppercase tracking-wider text-muted">
                Kilde
              </legend>
              <div className="grid grid-cols-3 gap-1 rounded-control bg-fill p-1">
                {SOURCE_FILTER_OPTIONS.map((option) => {
                  const active = cameraSourceFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeCameraSourceFilter(option.value)}
                      className={joinClasses(
                        "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                        active
                          ? "bg-ink text-surface"
                          : "bg-transparent text-ink hover:bg-fill-strong",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-bold uppercase tracking-wider text-muted">
                Kamerastatus
              </legend>
              <div className="grid grid-cols-2 gap-1 rounded-control bg-fill p-1">
                <button
                  type="button"
                  aria-pressed={!availableOnly}
                  onClick={() => onChangeAvailableOnly(false)}
                  className={joinClasses(
                    "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                    !availableOnly
                      ? "bg-ink text-surface"
                      : "bg-transparent text-ink hover:bg-fill-strong",
                  )}
                >
                  Alle
                </button>
                <button
                  type="button"
                  aria-pressed={availableOnly}
                  onClick={() => onChangeAvailableOnly(true)}
                  className={joinClasses(
                    "ui-focus-ring min-h-9 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors",
                    availableOnly
                      ? "bg-ink text-surface"
                      : "bg-transparent text-ink hover:bg-fill-strong",
                  )}
                >
                  Tilgjengelige
                </button>
              </div>
            </fieldset>

            {issueCount > 0 ? (
              <p className="text-[13px] text-muted">
                {unavailableCameraCount > 0 ? `${unavailableCameraCount} utilgjengelige` : ""}
                {unavailableCameraCount > 0 && staleCameraCount > 0 ? " · " : ""}
                {staleCameraCount > 0 ? `${staleCameraCount} gamle (> 60 min)` : ""}
              </p>
            ) : null}

            {camerasCacheStale ? (
              <StatusNote tone="stale">
                Viser hurtigbufrede kameraer (Vegvesen svarte ikke).
              </StatusNote>
            ) : null}
            {camerasError ? <StatusNote tone="error">{camerasError}</StatusNote> : null}
            {localCamerasError ? (
              <StatusNote tone="error">{localCamerasError}</StatusNote>
            ) : null}
            {!camerasLoading &&
            !camerasError &&
            !localCamerasError &&
            cameras.length === 0 ? (
              <p className="text-[13px] text-muted">
                Ingen kameraer matcher filteret i Sogndal-området.
              </p>
            ) : null}

            {cameras.length > 0 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={cameraListOpen}
                  onClick={() => setCameraListOpen((prev) => !prev)}
                  className="ui-focus-ring min-h-10 w-full cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
                >
                  {cameraListOpen
                    ? "Skjul kameraer"
                    : `Vis kameraer (${cameras.length})`}
                </button>

                {cameraListOpen ? (
                  <ul
                    aria-label="Liste over kameraer"
                    className="max-h-[30dvh] divide-y divide-line overflow-y-auto rounded-control border border-line bg-surface"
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
                            className={joinClasses(
                              "ui-focus-ring flex w-full cursor-pointer items-start justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors hover:bg-fill",
                              isSelected ? "bg-fill-strong" : "",
                            )}
                          >
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="flex items-center gap-1.5">
                                {isLocal ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/20"
                                    style={{ backgroundColor: LOCAL_CAMERA_MARKER_COLOR }}
                                  />
                                ) : null}
                                <span className="truncate text-sm font-semibold text-ink">
                                  {cam.name}
                                </span>
                              </span>
                              <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                {isLocal ? (
                                  <>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${LOCAL_CAMERA_BADGE_CLASS}`}
                                    >
                                      Lokalt kamera
                                    </span>
                                    {cam.area ? <span>{cam.area}</span> : null}
                                    {cam.elevationM !== null ? (
                                      <span>· {cam.elevationM} moh.</span>
                                    ) : null}
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${VEGVESEN_SOURCE_BADGE_CLASS}`}
                                    >
                                      Vegvesen
                                    </span>
                                    {cam.roadLabel ? (
                                      <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink">
                                        {cam.roadLabel}
                                      </span>
                                    ) : null}
                                    {cam.orientation ? (
                                      <span>mot {cam.orientation}</span>
                                    ) : null}
                                    {ageLabel ? <span>· {ageLabel} siden</span> : null}
                                  </>
                                )}
                              </span>
                            </span>
                            {!isLocal ? (
                              <span
                                className={`mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                              >
                                {meta.shortLabel}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-2.5 border-t border-line pt-3">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <LayerSwitch
              id="layer-roadweather"
              checked={weatherEnabled}
              onChange={() => {
                if (weatherEnabled) {
                  setWeatherListOpen(false);
                }
                onToggleWeather();
              }}
              label="Vegværstasjoner"
            />
          </div>
          <span className="shrink-0 rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-muted">
            {weatherLoading ? "…" : `${weatherStations.length}`}
          </span>
        </div>

        {weatherEnabled ? (
          <div className="space-y-2 border-t border-line pt-2.5">
            {weatherCacheStale ? (
              <StatusNote tone="stale">
                Viser hurtigbufrede målinger (Vegvesen svarte ikke).
              </StatusNote>
            ) : null}
            {weatherError ? <StatusNote tone="error">{weatherError}</StatusNote> : null}
            {!weatherLoading && !weatherError && weatherStations.length === 0 ? (
              <p className="text-[13px] text-muted">
                Ingen vegværstasjoner funnet i Sogndal-området.
              </p>
            ) : null}

            {weatherStations.length > 0 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={weatherListOpen}
                  onClick={() => setWeatherListOpen((prev) => !prev)}
                  className="ui-focus-ring min-h-10 w-full cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-fill-strong"
                >
                  {weatherListOpen
                    ? "Skjul målestasjoner"
                    : `Vis målestasjoner (${weatherStations.length})`}
                </button>

                {weatherListOpen ? (
                  <ul
                    aria-label="Liste over vegværstasjoner"
                    className="max-h-[30dvh] divide-y divide-line overflow-y-auto rounded-control border border-line bg-surface"
                  >
                    {weatherStations.map((feature) => {
                      const station = feature.properties;
                      const isSelected = selectedWeatherStationId === station.id;
                      return (
                        <li key={station.id}>
                          <button
                            type="button"
                            onClick={() => onSelectWeatherStation(feature)}
                            className={joinClasses(
                              "ui-focus-ring flex w-full cursor-pointer items-start justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors hover:bg-fill",
                              isSelected ? "bg-fill-strong" : "",
                            )}
                          >
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-ink">
                                  {station.name}
                                </span>
                                {station.freshness === "stale" ? (
                                  <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-900">
                                    Gammel
                                  </span>
                                ) : null}
                              </span>
                              <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                {station.roadLabel ? (
                                  <span className="rounded bg-fill px-1.5 py-0.5 text-xs font-semibold text-ink">
                                    {station.roadLabel}
                                  </span>
                                ) : null}
                                <span>
                                  Veg: {formatTempCompact(station.roadSurfaceTemperatureC)}
                                </span>
                                {station.windSpeedMs !== null ? (
                                  <span>
                                    · {station.windSpeedMs.toFixed(1).replace(".", ",")} m/s
                                  </span>
                                ) : null}
                              </span>
                            </span>
                            <span className="shrink-0 text-sm font-bold text-ink">
                              {formatTempCompact(station.airTemperatureC)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
