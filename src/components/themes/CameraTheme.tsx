"use client";

import { useState } from "react";
import { VEGVESEN_SHORT_ATTRIBUTION } from "@/config/vegvesen";
import { Icon } from "@/components/ui/Icon";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/SegmentedControl";
import { StatusNote } from "@/components/ui/StatusNote";
import {
  buildRefreshableImageUrl,
  resolveCameraDisplayMode,
} from "@/lib/cameras/local-cameras";
import {
  formatCameraAgeText,
  formatCameraIssueSummary,
  formatRoadWeatherTempCompact,
  formatRoadWeatherWindCompact,
  getCameraStatusLabel,
  type CameraCardGroup,
} from "@/lib/cameras/view-model";
import { joinClasses } from "@/lib/ui/primitives";
import type { CameraFeature, CameraSourceFilter } from "@/types/cameras";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";

const CAMERA_TYPE_OPTIONS: readonly SegmentedOption<CameraSourceFilter>[] = [
  { value: "all", label: "Alle" },
  { value: "local", label: "Fjell" },
  { value: "vegvesen", label: "Veg" },
];

export interface CameraThemeProps {
  readonly isToday?: boolean;
  readonly camerasEnabled: boolean;
  readonly onToggleCameras: () => void;
  readonly cameraSourceFilter: CameraSourceFilter;
  readonly onChangeCameraSourceFilter: (filter: CameraSourceFilter) => void;
  readonly availableOnly: boolean;
  readonly onChangeAvailableOnly: (value: boolean) => void;
  readonly cameraGroups: readonly CameraCardGroup[];
  readonly totalCameraCount: number;
  readonly staleCameraCount: number;
  readonly unavailableCameraCount: number;
  readonly camerasLoading: boolean;
  readonly camerasCacheStale: boolean;
  readonly camerasError: string | null;
  readonly localCamerasError: string | null;
  readonly camerasImageVersion: number | null;
  readonly onRefreshCameras: () => void;
  readonly selectedCameraId: string | null;
  readonly onSelectCamera: (feature: CameraFeature) => void;
  readonly weatherEnabled: boolean;
  readonly onToggleWeather: () => void;
  readonly weatherStations: readonly VegvesenWeatherFeature[];
  readonly weatherLoading: boolean;
  readonly weatherCacheStale: boolean;
  readonly weatherError: string | null;
  readonly onRefreshWeather: () => void;
  readonly selectedWeatherStationId: string | null;
  readonly onSelectWeatherStation: (feature: VegvesenWeatherFeature) => void;
}

/**
 * Kamera-tema (Spec 12, `task-025`): åpent bildekort-rutenett i to kolonner
 * med filter (`Alle` / `Fjell` / `Veg`), «Skjul utilgjengelige», gruppering av
 * flere retninger og separat «Vis i kartet»-seksjon med vegværstasjoner.
 */
export function CameraTheme({
  isToday = true,
  camerasEnabled,
  onToggleCameras,
  cameraSourceFilter,
  onChangeCameraSourceFilter,
  availableOnly,
  onChangeAvailableOnly,
  cameraGroups,
  totalCameraCount,
  staleCameraCount,
  unavailableCameraCount,
  camerasLoading,
  camerasCacheStale,
  camerasError,
  localCamerasError,
  camerasImageVersion,
  onRefreshCameras,
  selectedCameraId,
  onSelectCamera,
  weatherEnabled,
  onToggleWeather,
  weatherStations,
  weatherLoading,
  weatherCacheStale,
  weatherError,
  onRefreshWeather,
  selectedWeatherStationId,
  onSelectWeatherStation,
}: CameraThemeProps) {
  const [failedImageKeys, setFailedImageKeys] = useState<Readonly<Record<string, true>>>(
    {},
  );

  const issueSummary = formatCameraIssueSummary({
    unavailableCount: unavailableCameraCount,
    staleCount: staleCameraCount,
  });

  const handleImageError = (imageKey: string) => {
    setFailedImageKeys((prev) =>
      prev[imageKey] ? prev : { ...prev, [imageKey]: true },
    );
  };

  return (
    <section aria-label="Kameraer og vegvær" className="space-y-4 text-ink">
      {!isToday ? (
        <StatusNote tone="empty">
          Kameraene viser nå, ikke valgt dag.
        </StatusNote>
      ) : null}

      <div className="space-y-2.5">
        <SegmentedControl
          label="Type"
          fullWidth
          options={CAMERA_TYPE_OPTIONS}
          value={cameraSourceFilter}
          onChange={onChangeCameraSourceFilter}
        />

        <div className="space-y-1">
          <LayerSwitch
            id="cameras-hide-unavailable"
            checked={availableOnly}
            onChange={onChangeAvailableOnly}
            label="Skjul utilgjengelige"
          />
          {issueSummary ? (
            <p className="px-1.5 text-[13px] leading-snug text-muted">
              {issueSummary}
            </p>
          ) : null}
        </div>
      </div>

      {camerasLoading && totalCameraCount === 0 ? (
        <StatusNote tone="loading">Henter kameraer…</StatusNote>
      ) : null}

      {camerasCacheStale ? (
        <StatusNote tone="stale">
          Viser hurtigbufrede kameraer (Vegvesen svarte ikke).
        </StatusNote>
      ) : null}

      {camerasError ? (
        <StatusNote tone="error" onAction={onRefreshCameras}>
          {camerasError}
        </StatusNote>
      ) : null}

      {localCamerasError ? (
        <StatusNote tone="error" onAction={onRefreshCameras}>
          {localCamerasError}
        </StatusNote>
      ) : null}

      {!camerasLoading &&
      !camerasError &&
      !localCamerasError &&
      cameraGroups.length === 0 ? (
        <StatusNote tone="empty">
          Ingen kameraer matcher filteret i Sogndal-området.
        </StatusNote>
      ) : null}

      {cameraGroups.length > 0 ? (
        <ul aria-label="Liste over kameraer" className="grid grid-cols-2 gap-3">
          {cameraGroups.map((group) => {
            const feature = group.primary;
            const cam = feature.properties;
            const isLocal = cam.provider === "local";
            const isSelected = group.cameras.some((item) => item.id === selectedCameraId);
            const directionLabel = cam.orientation ?? cam.direction ?? null;
            const ageText = formatCameraAgeText(cam);
            const statusLabel = getCameraStatusLabel(cam);
            const isVegvesenUnavailable = !isLocal && cam.status === "unavailable";

            const cardImageSrc =
              !isVegvesenUnavailable && cam.embedAllowed && cam.imageUrl
                ? camerasImageVersion !== null
                  ? buildRefreshableImageUrl(
                      cam.imageUrl,
                      camerasImageVersion,
                      isLocal ? "t" : "cacheBuster",
                    )
                  : cam.imageUrl
                : null;
            const imageKey = cardImageSrc ? `${cam.id}|${cardImageSrc}` : cam.id;
            const imageLoadFailed = Boolean(cardImageSrc && failedImageKeys[imageKey]);
            const displayMode = resolveCameraDisplayMode(cam, imageLoadFailed);
            const isLinkOnlyCard =
              !isVegvesenUnavailable && (displayMode === "link-only" || !cardImageSrc);

            const metaParts: string[] = [];
            if (isLocal) {
              if (cam.elevationM !== null) {
                metaParts.push(`${cam.elevationM} moh.`);
              }
              if (cam.area) {
                metaParts.push(cam.area);
              }
            } else if (cam.roadLabel) {
              metaParts.push(cam.roadLabel);
            }
            if (directionLabel) {
              metaParts.push(`mot ${directionLabel}`);
            }

            const cardMetaContent = (
              <span className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 text-left">
                <span className="break-words text-sm font-bold leading-snug text-ink">
                  {cam.name}
                </span>

                {metaParts.length > 0 ? (
                  <span className="break-words text-[13px] leading-snug text-muted">
                    {metaParts.join(" · ")}
                  </span>
                ) : null}

                {group.directionCount > 1 ? (
                  <span className="inline-flex w-fit items-center rounded-full border border-line bg-fill px-2 py-0.5 text-[12px] font-semibold text-ink">
                    {group.directionCount} retninger
                  </span>
                ) : null}

                {statusLabel ? (
                  <span className="inline-flex w-fit items-center gap-1 rounded-control-sm border border-outline bg-fill px-2 py-0.5 text-[12px] font-semibold text-ink">
                    <Icon name={statusLabel.icon} size={13} />
                    <span>{statusLabel.label}</span>
                  </span>
                ) : null}

                <span className="text-[13px] leading-snug text-muted">
                  {ageText}
                  {group.staleCount > 0 && statusLabel?.tone !== "stale"
                    ? ` · ${group.staleCount} gammelt`
                    : ""}
                </span>

                <span className="mt-auto break-words pt-0.5 text-xs leading-snug text-muted">
                  {isLocal ? cam.attribution : VEGVESEN_SHORT_ATTRIBUTION}
                </span>
              </span>
            );

            return (
              <li key={group.key} className="min-w-0">
                <div
                  className={joinClasses(
                    "flex h-full flex-col overflow-hidden rounded-control border bg-surface transition-colors",
                    isSelected ? "border-ink ring-1 ring-ink" : "border-line",
                  )}
                >
                  {isLinkOnlyCard ? (
                    <>
                      <a
                        href={cam.pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ui-focus-ring flex aspect-[16/10] w-full flex-col items-center justify-center gap-1 bg-fill-strong px-2 text-center text-[13px] font-semibold leading-snug text-ink underline decoration-outline underline-offset-2 transition-colors hover:bg-fill"
                      >
                        <Icon name="cameras" size={20} className="text-muted" />
                        <span>Se bildet hos kilden ↗</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onSelectCamera(feature)}
                        className="ui-focus-ring flex min-h-11 w-full flex-1 cursor-pointer flex-col text-left transition-colors hover:bg-fill/60"
                      >
                        {cardMetaContent}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectCamera(feature)}
                      className="ui-focus-ring flex h-full w-full cursor-pointer flex-col text-left transition-colors hover:bg-fill/60"
                    >
                      <span className="block aspect-[16/10] w-full overflow-hidden bg-fill-strong">
                        {isVegvesenUnavailable || !cardImageSrc ? (
                          <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-[13px] font-semibold text-muted">
                            <Icon name="alert" size={20} />
                            <span>Utilgjengelig</span>
                          </span>
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            key={imageKey}
                            src={cardImageSrc}
                            alt={`${isLocal ? "Fjellkamera" : "Vegkamera"}: ${cam.name}${directionLabel ? ` mot ${directionLabel}` : ""}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => handleImageError(imageKey)}
                            className="h-full w-full object-contain"
                          />
                        )}
                      </span>
                      {cardMetaContent}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="space-y-3 border-t border-line pt-4">
        <h3 className="text-[16px] font-bold leading-snug text-ink">
          Vis i kartet
        </h3>

        <div className="space-y-1">
          <LayerSwitch
            id="layer-cameras"
            checked={camerasEnabled}
            onChange={() => onToggleCameras()}
            label="Webkameraer"
          />
          <LayerSwitch
            id="layer-roadweather"
            checked={weatherEnabled}
            onChange={() => onToggleWeather()}
            label="Vegværstasjoner"
          />
        </div>

        {weatherEnabled ? (
          <div className="space-y-2.5 pt-1">
            {weatherLoading && weatherStations.length === 0 ? (
              <StatusNote tone="loading">Henter vegværstasjoner…</StatusNote>
            ) : null}

            {weatherCacheStale ? (
              <StatusNote tone="stale">
                Viser hurtigbufrede målinger (Vegvesen svarte ikke).
              </StatusNote>
            ) : null}

            {weatherError ? (
              <StatusNote tone="error" onAction={onRefreshWeather}>
                {weatherError}
              </StatusNote>
            ) : null}

            {!weatherLoading && !weatherError && weatherStations.length === 0 ? (
              <StatusNote tone="empty">
                Ingen vegværstasjoner funnet i Sogndal-området.
              </StatusNote>
            ) : null}

            {weatherStations.length > 0 ? (
              <ul
                aria-label="Liste over vegværstasjoner"
                className="divide-y divide-line overflow-hidden rounded-control border border-line bg-surface"
              >
                {weatherStations.map((feature) => {
                  const station = feature.properties;
                  const isSelected = selectedWeatherStationId === station.id;
                  const windLabel = formatRoadWeatherWindCompact(station.windSpeedMs);
                  return (
                    <li key={station.id}>
                      <button
                        type="button"
                        onClick={() => onSelectWeatherStation(feature)}
                        className={joinClasses(
                          "ui-focus-ring flex min-h-11 w-full cursor-pointer items-start justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-fill",
                          isSelected ? "bg-fill-strong" : "",
                        )}
                      >
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-sm font-semibold text-ink">
                              {station.name}
                            </span>
                            {station.freshness === "stale" ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-control-sm border border-outline bg-fill px-1.5 py-0.5 text-[12px] font-semibold text-ink">
                                <Icon name="clock" size={12} />
                                <span>Gammel</span>
                              </span>
                            ) : null}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                            {station.roadLabel ? (
                              <span className="rounded bg-fill px-1.5 py-0.5 text-[13px] font-semibold text-ink">
                                {station.roadLabel}
                              </span>
                            ) : null}
                            <span>
                              Veg: {formatRoadWeatherTempCompact(station.roadSurfaceTemperatureC)}
                            </span>
                            {windLabel ? <span>· {windLabel}</span> : null}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-bold text-ink">
                          {formatRoadWeatherTempCompact(station.airTemperatureC)}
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
    </section>
  );
}
