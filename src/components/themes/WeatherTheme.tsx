"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { useTodayOslo } from "@/hooks/useTodayOslo";
import { Icon } from "@/components/ui/Icon";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { StatusNote } from "@/components/ui/StatusNote";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  EMPTY_VALUE,
  formatMeasuredTimeLabel,
  formatNumber,
  formatShortTemperature,
  formatSnowDepthCm,
  formatSpotRowAriaLabel,
  formatTemperature,
  formatWind,
  shouldShowWindGust,
} from "@/lib/format";
import {
  type FavoritePlace,
  type FavoriteSpot,
  favoriteToSpot,
  isDefaultSpotId,
  sortFavorites,
} from "@/lib/preferences/favorites";
import { formatNorwegianWeekdayDate } from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import { degreesToCompass, describeWeatherSymbol } from "@/lib/weather/symbols";
import type {
  PointWeatherForecast,
  SpotWeather,
  SpotWeatherResponse,
  WeatherDaySummary,
  WeatherStationObservation,
} from "@/types/weather";

export interface WeatherThemeProps {
  readonly selectedDay?: string;
  readonly todayOslo?: string;
  readonly selectedSpotId: string | null;
  readonly onSelectSpot: (spot: FavoriteSpot) => void;
  readonly stationsEnabled: boolean;
  readonly onToggleStations: () => void;
  readonly stations: readonly WeatherStationObservation[];
  readonly stationsCount: number;
  readonly stationsLoading: boolean;
  readonly stationsConfigured: boolean | null;
  readonly stationsStale: boolean;
  readonly stationsError: string | null;
  readonly selectedStationId: string | null;
  readonly onSelectStation: (station: WeatherStationObservation) => void;
  readonly roadWeatherEnabled: boolean;
  readonly onToggleRoadWeather: () => void;
  readonly roadWeatherCount: number;
  readonly roadWeatherLoading: boolean;
  readonly roadWeatherStale: boolean;
  readonly roadWeatherError: string | null;
}

const CUSTOM_WEATHER_CACHE = new Map<string, SpotWeather>();

function buildCustomWeatherKey(fav: FavoritePlace): string {
  return `${fav.id}:${fav.lat.toFixed(4)}:${fav.lng.toFixed(4)}`;
}

function pickSpotSummary(
  spotWeather: SpotWeather | undefined,
  targetDay: string,
): WeatherDaySummary | null {
  if (!spotWeather || spotWeather.status !== "ok" || spotWeather.days.length === 0) {
    return null;
  }
  return spotWeather.days.find((day) => day.date === targetDay) ?? null;
}

/**
 * Vær-tema (Spec 12, Spec 13 & Spec 21): viser brukerens favorittsteder
 * (høyest først) for valgt dag med vær fra `/api/weather/spots` (standardsteder)
 * og `/api/weather` (egne favoritter), samt lagbrytere for Frost og Vegvær.
 */
export function WeatherTheme({
  selectedDay,
  todayOslo,
  selectedSpotId,
  onSelectSpot,
  stationsEnabled,
  onToggleStations,
  stations,
  stationsCount,
  stationsLoading,
  stationsConfigured,
  stationsStale,
  stationsError,
  selectedStationId,
  onSelectStation,
  roadWeatherEnabled,
  onToggleRoadWeather,
  roadWeatherCount,
  roadWeatherLoading,
  roadWeatherStale,
  roadWeatherError,
}: WeatherThemeProps) {
  const {
    favorites,
    canRestoreDefaults,
    removeFavorite,
    resetDefaultFavorites,
  } = useFavorites();
  const sortedFavorites = useMemo(() => sortFavorites(favorites), [favorites]);
  const hasDefaultFavorites = useMemo(
    () => sortedFavorites.some((fav) => isDefaultSpotId(fav.id)),
    [sortedFavorites],
  );
  const customFavorites = useMemo(
    () => sortedFavorites.filter((fav) => !isDefaultSpotId(fav.id)),
    [sortedFavorites],
  );

  const fallbackTodayOslo = useTodayOslo();
  const effectiveTodayOslo = todayOslo ?? fallbackTodayOslo;
  const effectiveSelectedDay = selectedDay ?? effectiveTodayOslo;
  const isHistoric = effectiveSelectedDay < effectiveTodayOslo;
  const isToday = effectiveSelectedDay === effectiveTodayOslo;
  const [spotsData, setSpotsData] = useState<SpotWeatherResponse | null>(null);
  const [spotsLoading, setSpotsLoading] = useState(hasDefaultFavorites);
  const [spotsError, setSpotsError] = useState<string | null>(null);
  const [customWeatherById, setCustomWeatherById] = useState<
    Readonly<Record<string, SpotWeather>>
  >({});
  const [retryTick, setRetryTick] = useState(0);

  // Lazy henting: WeatherTheme monteres først når Vær-temaet åpnes.
  useEffect(() => {
    if (!hasDefaultFavorites) {
      setSpotsLoading(false);
      return;
    }
    const controller = new AbortController();
    setSpotsLoading(true);
    setSpotsError(null);

    fetch("/api/weather/spots", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as SpotWeatherResponse;
        if (controller.signal.aborted) {
          return;
        }
        setSpotsData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSpotsError("Kunne ikke hente væroversikt for toppene akkurat nå.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSpotsLoading(false);
        }
      });

    return () => controller.abort();
  }, [hasDefaultFavorites, retryTick]);

  // Hent vær for egne favoritter via /api/weather (med enkel cache per økt).
  useEffect(() => {
    if (customFavorites.length === 0) return;
    const controller = new AbortController();

    const cachedUpdates: Record<string, SpotWeather> = {};
    const toFetch: FavoritePlace[] = [];
    for (const fav of customFavorites) {
      const key = buildCustomWeatherKey(fav);
      const cached = CUSTOM_WEATHER_CACHE.get(key);
      if (cached) {
        cachedUpdates[fav.id] = cached;
      } else {
        toFetch.push(fav);
      }
    }
    if (Object.keys(cachedUpdates).length > 0) {
      setCustomWeatherById((prev) => ({ ...prev, ...cachedUpdates }));
    }

    for (const fav of toFetch) {
      const key = buildCustomWeatherKey(fav);
      const params = new URLSearchParams({
        lat: fav.lat.toFixed(4),
        lon: fav.lng.toFixed(4),
      });
      if (fav.elevationM !== null) {
        params.set("altitude", String(Math.round(fav.elevationM)));
      }
      fetch(`/api/weather?${params.toString()}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const json = (await response.json()) as PointWeatherForecast;
          if (controller.signal.aborted) return;
          const entry: SpotWeather = {
            spotId: fav.id,
            status: "ok",
            stale: json.stale,
            days: json.days.map((day) => day.summary),
          };
          CUSTOM_WEATHER_CACHE.set(key, entry);
          setCustomWeatherById((prev) => ({ ...prev, [fav.id]: entry }));
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          const entry: SpotWeather = {
            spotId: fav.id,
            status: "error",
            stale: false,
            days: [],
            error: "Ikke tilgjengelig",
          };
          setCustomWeatherById((prev) => ({ ...prev, [fav.id]: entry }));
        });
    }

    return () => controller.abort();
  }, [customFavorites]);

  const handleRetrySpots = useCallback(() => {
    setRetryTick((prev) => prev + 1);
  }, []);

  const spotWeatherById = useMemo(() => {
    const map = new Map<string, SpotWeather>();
    for (const entry of spotsData?.spots ?? []) {
      map.set(entry.spotId, entry);
    }
    for (const [id, entry] of Object.entries(customWeatherById)) {
      if (!map.has(id)) {
        map.set(id, entry);
      }
    }
    return map;
  }, [spotsData, customWeatherById]);

  const hasAnyStaleSpot = useMemo(
    () =>
      Array.from(spotWeatherById.values()).some(
        (spot) => spot.status === "ok" && spot.stale,
      ),
    [spotWeatherById],
  );

  return (
    <div className="space-y-5 text-ink">
      <section
        role="region"
        aria-label="Hurtigvalg for skisteder og topper"
        className="space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">Favoritter</h3>
          <span className="rounded-full border border-line bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
            Varsel fra MET
          </span>
        </div>

        <p className="text-[13px] leading-snug text-muted">
          {isHistoric
            ? "Historisk værvarsel er ikke tilgjengelig fra MET."
            : isToday
              ? "Sortert høyest først. Velg et sted for å fly kartet dit og se timesvarsel."
              : `Sortert høyest først. Varsel for ${formatNorwegianWeekdayDate(effectiveSelectedDay)}.`}
        </p>

        {spotsLoading ? (
          <StatusNote tone="loading">Henter værvarsel for topper…</StatusNote>
        ) : null}

        {!spotsLoading && spotsError ? (
          <StatusNote tone="error" onAction={handleRetrySpots}>
            {spotsError}
          </StatusNote>
        ) : null}

        {!spotsLoading && hasAnyStaleSpot ? (
          <StatusNote tone="stale">Viser bufret værvarsel fra MET.</StatusNote>
        ) : null}

        {sortedFavorites.length === 0 ? (
          <StatusNote tone="empty">
            Ingen favoritter ennå. Bruk stjernen i søket eller på et punkt i kartet for å legge til.
          </StatusNote>
        ) : (
          <ul
            aria-label="Væroversikt for skisteder og topper"
            className="divide-y divide-line overflow-hidden rounded-control border border-line bg-surface"
          >
            {sortedFavorites.map((fav) => {
              const spot = favoriteToSpot(fav);
              const isSelected = selectedSpotId === spot.id;
              const spotWeather = spotWeatherById.get(spot.id);
              const isSpotError = spotWeather?.status === "error";
              const summary = pickSpotSummary(spotWeather, effectiveSelectedDay);
              const isMissingDay = spotWeather?.status === "ok" && summary === null;
              const symbolMeta = summary ? describeWeatherSymbol(summary.symbolCode) : null;
              const tempValue = summary
                ? (summary.temperatureMaxC ?? summary.temperatureMinC)
                : null;
              const compass = summary ? degreesToCompass(summary.windMaxDirectionDeg) : null;
              const showGust = summary
                ? shouldShowWindGust(summary.windMaxMs, summary.gustMaxMs)
                : false;

              const elevText = spot.elevationM !== null ? `${spot.elevationM} moh.` : null;
              const headerPrefix = elevText ? `${spot.name}, ${elevText}, ` : `${spot.name}, `;
              const ariaLabel =
                spot.elevationM !== null && isSpotError
                  ? formatSpotRowAriaLabel({
                      name: spot.name,
                      elevationM: spot.elevationM,
                      unavailable: true,
                    })
                  : spot.elevationM !== null && summary
                    ? formatSpotRowAriaLabel({
                        name: spot.name,
                        elevationM: spot.elevationM,
                        weatherLabel: symbolMeta?.label,
                        temperatureC: tempValue,
                        windSpeedMs: summary.windMaxMs,
                        windGustMs: summary.gustMaxMs,
                        windDirection: compass,
                      })
                    : `${headerPrefix}${isSpotError ? "ikke tilgjengelig" : spotsLoading ? "laster værvarsel" : "ingen varseldata for valgt dag"}`;

              return (
                <li
                  key={spot.id}
                  className={joinClasses(
                    "flex items-stretch transition-colors motion-reduce:transition-none",
                    isSelected ? "bg-ink text-surface" : "bg-surface text-ink",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSpot(spot)}
                    aria-pressed={isSelected}
                    title={
                      isSpotError && spotWeather?.error
                        ? `${spot.name}: ${spotWeather.error}`
                        : elevText
                          ? `${spot.name} (${spot.area}, ${elevText})`
                          : `${spot.name} (${spot.area})`
                    }
                    className={joinClasses(
                      "ui-focus-ring flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors motion-reduce:transition-none",
                      isSelected
                        ? "bg-ink text-surface"
                        : "bg-surface text-ink hover:bg-fill",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold leading-tight">
                        {spot.name}
                      </span>
                      {elevText ? (
                        <span
                          className={joinClasses(
                            "block text-[13px] leading-snug",
                            isSelected ? "text-on-ink-muted" : "text-muted",
                          )}
                        >
                          {elevText}
                        </span>
                      ) : null}
                    </span>

                    {isSpotError ? (
                      <span
                        className={joinClasses(
                          "shrink-0 text-[13px] font-medium",
                          isSelected ? "text-on-ink-muted" : "text-muted",
                        )}
                      >
                        Ikke tilgjengelig
                      </span>
                    ) : isMissingDay ? (
                      <span
                        className={joinClasses(
                          "shrink-0 text-[13px] font-medium",
                          isSelected ? "text-on-ink-muted" : "text-muted",
                        )}
                      >
                        Ingen data
                      </span>
                    ) : (
                      <>
                        <span
                          aria-hidden="true"
                          className={joinClasses(
                            "flex w-6 shrink-0 items-center justify-center",
                            isSelected ? "text-surface" : "text-ink",
                          )}
                        >
                          {summary ? (
                            <WeatherIcon
                              symbolCode={summary.symbolCode}
                              size={22}
                              decorative
                            />
                          ) : (
                            <span
                              className={joinClasses(
                                "text-[13px]",
                                isSelected ? "text-on-ink-muted" : "text-muted",
                              )}
                            >
                              {EMPTY_VALUE}
                            </span>
                          )}
                        </span>

                        <span
                          aria-hidden="true"
                          className="w-10 shrink-0 text-right text-base font-extrabold leading-none"
                        >
                          {summary ? formatShortTemperature(tempValue) : EMPTY_VALUE}
                        </span>

                        <span aria-hidden="true" className="w-[4.75rem] shrink-0 text-right">
                          <span
                            className={joinClasses(
                              "block text-[13px] font-semibold leading-tight",
                              isSelected ? "text-surface" : "text-ink",
                            )}
                          >
                            {summary && summary.windMaxMs !== null
                              ? `${formatNumber(summary.windMaxMs, 0, "m/s")}${compass ? ` ${compass}` : ""}`
                              : EMPTY_VALUE}
                          </span>
                          {showGust && summary ? (
                            <span
                              className={joinClasses(
                                "block text-xs leading-tight",
                                isSelected ? "text-on-ink-muted" : "text-muted",
                              )}
                            >
                              kast {formatNumber(summary.gustMaxMs, 0)}
                            </span>
                          ) : null}
                        </span>
                        <span className="sr-only">
                          , {ariaLabel.replace(headerPrefix, "")}
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFavorite(spot.id)}
                    aria-label={`Fjern ${spot.name} fra favoritter`}
                    title={`Fjern ${spot.name} fra favoritter`}
                    className={joinClasses(
                      "ui-focus-ring inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center border-l transition-colors motion-reduce:transition-none lg:min-w-9",
                      isSelected
                        ? "border-surface/20 text-on-ink-muted hover:text-surface"
                        : "border-line text-muted hover:bg-fill hover:text-ink",
                    )}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">
            {spotsData?.attribution ?? "Data fra MET Norway / Yr"}
          </p>
          {canRestoreDefaults ? (
            <button
              type="button"
              onClick={resetDefaultFavorites}
              className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-control-sm border border-outline bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-fill lg:min-h-8"
            >
              Tilbakestill standardsteder
            </button>
          ) : null}
        </div>
      </section>

      <div className="border-t border-line pt-4">
        <fieldset className="space-y-3">
          <legend className="text-base font-bold text-ink">Vis i kartet</legend>

          <div className="rounded-control border border-line bg-surface p-2">
            <LayerSwitch
              id="layer-stations"
              checked={stationsEnabled}
              onChange={() => onToggleStations()}
              label="Værstasjoner (Frost)"
              description="Målt temperatur, vind og snødybde"
            />

            {stationsEnabled && stationsLoading ? (
              <div className="mt-2 px-1">
                <StatusNote tone="loading">Henter målestasjoner…</StatusNote>
              </div>
            ) : null}

            {stationsEnabled && !stationsLoading && stationsConfigured === false ? (
              <div className="mt-2 px-1">
                <StatusNote tone="unconfigured">
                  Frost API er ikke konfigurert i dette miljøet (mangler FROST_CLIENT_ID).
                </StatusNote>
              </div>
            ) : null}

            {stationsEnabled && !stationsLoading && stationsStale ? (
              <div className="mt-2 px-1">
                <StatusNote tone="stale">Viser bufrede stasjonsdata.</StatusNote>
              </div>
            ) : null}

            {stationsEnabled && !stationsLoading && stationsError ? (
              <div className="mt-2 px-1">
                <StatusNote tone="error">{stationsError}</StatusNote>
              </div>
            ) : null}

            {stationsEnabled && !stationsLoading && stationsConfigured === true ? (
              <div className="mt-2 space-y-2 border-t border-line px-1 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-muted">
                    {stationsCount} stasjoner funnet i området.
                  </p>
                  <span className="rounded-full border border-line bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
                    Målte data (Frost)
                  </span>
                </div>

                {stations.length === 0 ? (
                  <StatusNote tone="empty">
                    Ingen målestasjoner funnet i området.
                  </StatusNote>
                ) : (
                  <ul
                    aria-label="Liste over Frost-målestasjoner"
                    className="max-h-[36dvh] divide-y divide-line overflow-y-auto rounded-control border border-line bg-surface"
                  >
                    {stations.map((station) => {
                      const isSelected = selectedStationId === station.id;
                      const compass = degreesToCompass(station.windDirectionDeg);
                      const measuredLabel = formatMeasuredTimeLabel(station.observedAt);
                      const windText = formatWind(
                        station.windSpeedMs,
                        station.windGustMs,
                        compass,
                        { compact: true },
                      );
                      return (
                        <li key={station.id}>
                          <button
                            type="button"
                            onClick={() => onSelectStation(station)}
                            aria-pressed={isSelected}
                            className={joinClasses(
                              "ui-focus-ring flex min-h-11 w-full cursor-pointer flex-col gap-1 px-3 py-2.5 text-left transition-colors motion-reduce:transition-none",
                              isSelected
                                ? "bg-ink text-surface"
                                : "bg-surface text-ink hover:bg-fill",
                            )}
                          >
                            <div className="flex w-full items-baseline justify-between gap-2">
                              <span className="min-w-0 truncate text-[14px] font-bold">
                                {station.name}
                              </span>
                              <span className="shrink-0 text-[15px] font-extrabold">
                                {formatTemperature(station.temperatureC)}
                              </span>
                            </div>
                            <div
                              className={joinClasses(
                                "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px]",
                                isSelected ? "text-on-ink-muted" : "text-muted",
                              )}
                            >
                              <span>{measuredLabel}</span>
                              {station.elevationM !== null ? (
                                <span>· {station.elevationM} moh.</span>
                              ) : null}
                            </div>
                            <div
                              className={joinClasses(
                                "flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]",
                                isSelected ? "text-on-ink-muted" : "text-muted",
                              )}
                            >
                              <span>Vind: {windText}</span>
                              <span>Snø: {formatSnowDepthCm(station.snowDepthCm)}</span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <div className="rounded-control border border-line bg-surface p-2">
            <LayerSwitch
              id="layer-roadweather-weather-theme"
              checked={roadWeatherEnabled}
              onChange={() => onToggleRoadWeather()}
              label="Vegvær"
              description="Vegbane, vind og nedbør (Statens vegvesen)"
            />

            {roadWeatherEnabled && roadWeatherLoading ? (
              <div className="mt-2 px-1">
                <StatusNote tone="loading">Henter vegværstasjoner…</StatusNote>
              </div>
            ) : null}

            {roadWeatherEnabled && !roadWeatherLoading && roadWeatherStale ? (
              <div className="mt-2 px-1">
                <StatusNote tone="stale">
                  Viser hurtigbufrede målinger (Vegvesen svarte ikke).
                </StatusNote>
              </div>
            ) : null}

            {roadWeatherEnabled && !roadWeatherLoading && roadWeatherError ? (
              <div className="mt-2 px-1">
                <StatusNote tone="error">{roadWeatherError}</StatusNote>
              </div>
            ) : null}

            {roadWeatherEnabled && !roadWeatherLoading && !roadWeatherError ? (
              <p className="mt-1 px-1.5 text-[13px] text-muted">
                {roadWeatherCount} vegværstasjoner vises i kartet. Se full liste under Kamera.
              </p>
            ) : null}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
