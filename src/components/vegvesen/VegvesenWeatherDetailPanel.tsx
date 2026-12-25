"use client";

import { VEGVESEN_SHORT_ATTRIBUTION, formatAgeLabel } from "@/config/vegvesen";
import { joinClasses } from "@/lib/ui/primitives";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";

interface VegvesenWeatherDetailPanelProps {
  readonly station: VegvesenWeatherFeature | null;
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
  readonly onClose: () => void;
  readonly embedded?: boolean;
}

function formatNorwegianDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatNumber(value: number | null, decimals: number, unit: string): string {
  if (value === null) return "—";
  return `${value.toFixed(decimals).replace(".", ",")} ${unit}`;
}

export function VegvesenWeatherDetailPanel({
  station,
  refreshing,
  onRefresh,
  onClose,
  embedded = false,
}: VegvesenWeatherDetailPanelProps) {
  if (!station) {
    return null;
  }

  const s = station.properties;
  const formattedTime = formatNorwegianDateTime(s.measuredAt);
  const ageLabel = formatAgeLabel(s.ageMinutes);
  const frostRisk =
    s.roadSurfaceTemperatureC !== null && s.roadSurfaceTemperatureC <= 0.5;

  const secondaryItems = [
    s.relativeHumidityPct !== null
      ? { label: "Luftfuktighet", value: formatNumber(s.relativeHumidityPct, 0, "%") }
      : null,
    s.dewPointC !== null
      ? { label: "Duggpunkt", value: formatNumber(s.dewPointC, 1, "°C") }
      : null,
    s.visibilityM !== null
      ? {
          label: "Sikt",
          value:
            s.visibilityM >= 1000
              ? `${(s.visibilityM / 1000).toFixed(1).replace(".", ",")} km`
              : `${Math.round(s.visibilityM)} m`,
        }
      : null,
    s.snowDepthMm !== null
      ? {
          label: "Snødybde på veg",
          value:
            s.snowDepthMm >= 10
              ? `${(s.snowDepthMm / 10).toFixed(1).replace(".", ",")} cm`
              : `${Math.round(s.snowDepthMm)} mm`,
        }
      : null,
  ].filter((item): item is { label: string; value: string } => item !== null);

  return (
    <aside
      role="region"
      aria-label="Detaljer for vegværstasjon"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[55dvh] [@media(max-height:799px)]:max-h-[45dvh] w-[min(25rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {s.roadLabel ? (
                <span className="rounded bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
                  {s.roadLabel}
                </span>
              ) : null}
              {s.freshness === "stale" ? (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  Gammel måling (&gt; 60 min)
                </span>
              ) : null}
              {frostRisk ? (
                <span className="rounded-full border border-outline bg-fill px-2.5 py-0.5 text-xs font-semibold text-ink">
                  Frostfare på vegbane
                </span>
              ) : null}
            </div>
            <h2 className="text-base font-bold text-ink">{s.name}</h2>
            <p className="text-[13px] text-muted">
              {[
                s.county,
                formattedTime ? `Målt ${formattedTime}` : "Måletidspunkt ukjent",
                ageLabel ? `${ageLabel} siden` : null,
              ]
                .filter((part): part is string => Boolean(part))
                .join(" · ")}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk vegværstasjon"
            className="ui-focus-ring min-h-11 min-w-11 shrink-0 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-0 lg:px-2.5 lg:py-1"
          >
            Lukk
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-control border border-line bg-fill p-2.5">
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Lufttemp
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-ink">
              {formatNumber(s.airTemperatureC, 1, "°C")}
            </dd>
          </div>

          <div
            className={joinClasses(
              "rounded-control border p-2.5",
              frostRisk ? "border-ink bg-fill-strong" : "border-line bg-fill",
            )}
          >
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Vegbanetemp
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-ink">
              {formatNumber(s.roadSurfaceTemperatureC, 1, "°C")}
            </dd>
          </div>

          <div className="rounded-control border border-line bg-fill p-2.5">
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Vind
            </dt>
            <dd className="mt-0.5 text-sm font-bold text-ink">
              {formatNumber(s.windSpeedMs, 1, "m/s")}
              {s.windDirectionLabel ? ` ${s.windDirectionLabel}` : ""}
            </dd>
            {s.maxWindSpeedMs !== null ? (
              <p className="mt-0.5 text-xs text-muted">
                Kast: {formatNumber(s.maxWindSpeedMs, 1, "m/s")}
              </p>
            ) : null}
          </div>

          <div className="rounded-control border border-line bg-fill p-2.5">
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Nedbør
            </dt>
            <dd className="mt-0.5 text-sm font-bold text-ink">
              {formatNumber(s.precipitationIntensityMmH, 1, "mm/t")}
            </dd>
            {s.precipitationType ? (
              <p className="mt-0.5 text-xs text-muted">{s.precipitationType}</p>
            ) : null}
          </div>
        </dl>

        {secondaryItems.length > 0 ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-control border border-line bg-fill px-3 py-2 text-xs">
            {secondaryItems.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-2">
                <dt className="text-muted">{item.label}</dt>
                <dd className="font-semibold text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
          <p className="text-xs text-muted">{VEGVESEN_SHORT_ATTRIBUTION}</p>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="ui-focus-ring min-h-9 cursor-pointer rounded-button bg-ink px-3 py-1.5 text-xs font-semibold text-surface transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {refreshing ? "Oppdaterer…" : "Oppdater målinger"}
          </button>
        </div>
      </div>
    </aside>
  );
}
