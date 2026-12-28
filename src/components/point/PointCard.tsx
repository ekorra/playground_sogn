"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { AVALANCHE_DISCLAIMER, DANGER_LEVEL_META } from "@/config/avalanche";
import { PointAvalanche } from "@/components/point/PointAvalanche";
import { PointSnow } from "@/components/point/PointSnow";
import { PointWeather } from "@/components/point/PointWeather";
import { Icon } from "@/components/ui/Icon";
import type { UseAvalancheForecastResult } from "@/hooks/useAvalancheForecast";
import { useFavorites } from "@/hooks/useFavorites";
import { formatTemperature } from "@/lib/format";
import {
  formatPointCoordinates,
  formatPointElevation,
} from "@/lib/point-card";
import { FAVORITE_NAME_MAX_LENGTH } from "@/lib/preferences/favorites";
import { formatSnowCm } from "@/lib/snow/snow-ui";
import { joinClasses } from "@/lib/ui/primitives";
import type { PointSelection } from "@/types/selection";
import type { SnowPointResponse } from "@/types/snow";
import type { PointWeatherForecast } from "@/types/weather";

export interface PointCardProps {
  readonly point: PointSelection;
  readonly weatherForecast: PointWeatherForecast | null;
  readonly weatherLoading: boolean;
  readonly weatherError: string | null;
  readonly onRetryWeather: () => void;
  readonly snowData: SnowPointResponse | null;
  readonly snowLoading: boolean;
  readonly snowError: string | null;
  readonly snowRetryable: boolean;
  readonly onRetrySnow: () => void;
  readonly avalancheForecast: UseAvalancheForecastResult;
  readonly selectedDay: string;
  readonly todayOslo: string;
  readonly onSelectDay: (day: string) => void;
  readonly onOpenAvalancheTheme: () => void;
  readonly onClose: () => void;
  readonly registerCardElement?: (el: HTMLElement | null) => void;
  readonly embedded?: boolean;
}

/**
 * Samlet punktkort (Spec 14, `task-029`):
 * viser vær, snødybde og skredvarsel for ett sted uansett tema og aktive kartlag.
 * - Web: 3 kolonner (vær 3 : snø 2 : skred 2), maks 45 % høyde, lukkes med `Escape`.
 * - Mobil (`embedded`): inni bunnarket, rekkefølge vær → skred → snø.
 */
export function PointCard({
  point,
  weatherForecast,
  weatherLoading,
  weatherError,
  onRetryWeather,
  snowData,
  snowLoading,
  snowError,
  snowRetryable,
  onRetrySnow,
  avalancheForecast,
  selectedDay,
  todayOslo,
  onSelectDay,
  onOpenAvalancheTheme,
  onClose,
  registerCardElement,
  embedded = false,
}: PointCardProps) {
  const { favorites, findFavorite, addFavorite, removeFavorite } = useFavorites();
  const [namingOpen, setNamingOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [favoriteNotice, setFavoriteNotice] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNamingOpen(false);
    setNameDraft("");
    setFavoriteNotice(null);
  }, [point.lat, point.lng, point.spotId]);

  useEffect(() => {
    if (namingOpen) {
      nameInputRef.current?.focus();
    }
  }, [namingOpen]);

  useEffect(() => {
    if (embedded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (namingOpen) {
        event.preventDefault();
        setNamingOpen(false);
        setNameDraft("");
        setFavoriteNotice(null);
        return;
      }
      const activeDialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (activeDialog) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [embedded, namingOpen, onClose]);

  const resolvedLabel =
    point.label?.trim() || weatherForecast?.location.label?.trim() || "";
  const hasResolvedName =
    resolvedLabel.length > 0 && resolvedLabel !== "Valgt punkt";

  // `favorites` in dependency chain keeps React re-rendering on store updates.
  const existingFavorite = favorites.length >= 0
    ? findFavorite({ id: point.spotId ?? null, lat: point.lat, lng: point.lng })
    : null;
  const isFav = existingFavorite !== null;

  const title =
    existingFavorite?.name || (hasResolvedName ? resolvedLabel : "Valgt punkt");

  const elevationM =
    weatherForecast?.location.elevationM ?? point.altitudeM ?? null;
  const elevationSource =
    weatherForecast?.location.elevationSource ??
    (point.altitudeM !== null ? "provided" : null);

  const handleToggleFavorite = () => {
    setFavoriteNotice(null);
    if (existingFavorite) {
      removeFavorite(existingFavorite.id);
      setNamingOpen(false);
      setNameDraft("");
      return;
    }
    if (!hasResolvedName) {
      setNamingOpen(true);
      setNameDraft("");
      return;
    }
    const result = addFavorite({
      id: point.spotId ?? undefined,
      name: resolvedLabel,
      lat: point.lat,
      lng: point.lng,
      elevationM,
      source: point.spotId ? "search" : "map",
    });
    if (!result.ok && result.reason === "limit") {
      setFavoriteNotice("Du har nådd grensen på 20 favoritter.");
    }
  };

  const handleSubmitFavoriteName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    const result = addFavorite({
      name: trimmed,
      lat: point.lat,
      lng: point.lng,
      elevationM,
      source: "map",
    });
    if (result.ok) {
      setNamingOpen(false);
      setNameDraft("");
      setFavoriteNotice(null);
      return;
    }
    if (result.reason === "limit") {
      setFavoriteNotice("Du har nådd grensen på 20 favoritter.");
    } else if (result.reason === "invalid_name") {
      setFavoriteNotice("Navnet må være mellom 1 og 60 tegn.");
    } else {
      setNamingOpen(false);
      setNameDraft("");
      setFavoriteNotice(null);
    }
  };

  const elevationText = formatPointElevation(elevationM, elevationSource);
  const coordText = formatPointCoordinates(point.lat, point.lng);
  const metaText = elevationText ? `${elevationText}, ${coordText}` : coordText;

  const activeSnowDay =
    snowData?.daily.find((day) => day.date === selectedDay) ?? null;
  const activeDangerDay = avalancheForecast.activeDay;

  const liveAnnouncement =
    !weatherLoading && !snowLoading
      ? [
          `${title} lastet`,
          elevationText,
          weatherForecast
            ? formatTemperature(weatherForecast.current.temperatureC)
            : null,
          activeSnowDay
            ? `snødybde ${formatSnowCm(activeSnowDay.snowDepthCm)}`
            : null,
          activeDangerDay
            ? `faregrad ${activeDangerDay.dangerLevel} ${DANGER_LEVEL_META[activeDangerDay.dangerLevel].label}`
            : null,
        ]
          .filter(Boolean)
          .join(", ")
      : "";

  return (
    <aside
      ref={registerCardElement}
      role="region"
      aria-label="Valgt punkt"
      data-testid="point-card"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[45dvh] w-full overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div className="space-y-3">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="text-[20px] font-extrabold leading-tight text-ink">
                {title}
              </h2>
              <p className="text-[13px] text-muted">{metaText}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-pressed={isFav}
              aria-label={isFav ? "Fjern fra favoritter" : "Lagre som favoritt"}
              title={isFav ? "Fjern fra favoritter" : "Lagre som favoritt"}
              data-testid="point-favorite-button"
              className="ui-focus-ring inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-button border border-outline bg-fill text-[18px] leading-none text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-9"
            >
              <span aria-hidden="true">{isFav ? "★" : "☆"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Lukk valgt punkt"
              className="ui-focus-ring inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-button border border-outline bg-fill text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-9"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </header>

        {namingOpen && !isFav ? (
          <form
            onSubmit={handleSubmitFavoriteName}
            className="flex flex-wrap items-center gap-2 rounded-control border border-line bg-fill p-2.5"
          >
            <label htmlFor="point-favorite-name" className="sr-only">
              Navn på favorittsted
            </label>
            <input
              ref={nameInputRef}
              id="point-favorite-name"
              type="text"
              value={nameDraft}
              maxLength={FAVORITE_NAME_MAX_LENGTH}
              onChange={(event) => setNameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  event.preventDefault();
                  setNamingOpen(false);
                  setNameDraft("");
                  setFavoriteNotice(null);
                }
              }}
              placeholder="Gi favoritten et navn (f.eks. Bårdstølen)"
              className="ui-focus-ring min-h-11 min-w-0 flex-1 rounded-control-sm border border-outline bg-surface px-3 text-base text-ink placeholder:text-muted lg:min-h-9 lg:text-sm"
            />
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="submit"
                disabled={nameDraft.trim().length === 0}
                className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-control-sm bg-ink px-3.5 text-sm font-semibold text-surface transition-opacity disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-9"
              >
                Lagre
              </button>
              <button
                type="button"
                onClick={() => {
                  setNamingOpen(false);
                  setNameDraft("");
                  setFavoriteNotice(null);
                }}
                className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-control-sm border border-outline bg-surface px-3 text-sm font-semibold text-ink hover:bg-fill-strong lg:min-h-9"
              >
                Avbryt
              </button>
            </div>
          </form>
        ) : null}

        {favoriteNotice ? (
          <p role="alert" className="text-[13px] text-muted">
            {favoriteNotice}
          </p>
        ) : null}

        <div
          className={joinClasses(
            "grid grid-cols-1 gap-4",
            !embedded &&
              "min-[1200px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)] min-[1200px]:gap-5",
          )}
        >
          {/* Vær: alltid først */}
          <div className="order-1 min-w-0">
            <PointWeather
              lat={point.lat}
              lon={point.lng}
              forecast={weatherForecast}
              loading={weatherLoading}
              error={weatherError}
              selectedDay={selectedDay}
              todayOslo={todayOslo}
              onRetry={onRetryWeather}
            />
          </div>

          {/* Snø: kolonne 2 på web, del 3 på mobil */}
          <div
            className={joinClasses(
              "order-3 min-w-0 border-t border-line pt-3",
              !embedded &&
                "min-[1200px]:order-2 min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-5 min-[1200px]:pt-0",
            )}
          >
            <PointSnow
              data={snowData}
              loading={snowLoading}
              error={snowError}
              retryable={snowRetryable}
              lat={point.lat}
              lng={point.lng}
              selectedDay={selectedDay}
              pointElevationM={elevationM}
              onSelectDay={onSelectDay}
              onRetry={onRetrySnow}
            />
          </div>

          {/* Skred: kolonne 3 på web, del 2 på mobil */}
          <div
            className={joinClasses(
              "order-2 min-w-0 border-t border-line pt-3",
              !embedded &&
                "min-[1200px]:order-3 min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-5 min-[1200px]:pt-0",
            )}
          >
            <PointAvalanche
              forecast={avalancheForecast}
              elevationM={elevationM}
              elevationSource={elevationSource}
              onOpenAvalancheTheme={onOpenAvalancheTheme}
            />
          </div>
        </div>

        <p className="border-t border-line pt-2 text-xs leading-snug text-muted">
          {AVALANCHE_DISCLAIMER}
        </p>
      </div>
    </aside>
  );
}
