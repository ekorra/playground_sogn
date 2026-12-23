"use client";

import { VEGVESEN_SHORT_ATTRIBUTION, formatAgeLabel } from "@/config/vegvesen";
import type { VegvesenWeatherFeature } from "@/types/vegvesen";

interface VegvesenWeatherDetailPanelProps {
  readonly station: VegvesenWeatherFeature | null;
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
  readonly onClose: () => void;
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
      className="pointer-events-auto max-h-[55dvh] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {s.roadLabel && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {s.roadLabel}
                </span>
              )}
              {s.freshness === "stale" && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  Gammel måling (&gt; 60 min)
                </span>
              )}
              {frostRisk && (
                <span className="rounded-full border border-sky-400/50 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                  Frostfare på vegbane
                </span>
              )}
            </div>
            <h2 className="text-sm font-semibold text-slate-100">{s.name}</h2>
            <p className="text-[11px] text-slate-400">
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
            className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Lukk
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Lufttemp
            </dt>
            <dd className="mt-0.5 font-mono text-base font-semibold text-slate-100">
              {formatNumber(s.airTemperatureC, 1, "°C")}
            </dd>
          </div>

          <div
            className={`rounded-lg border p-2.5 ${
              frostRisk
                ? "border-sky-500/50 bg-sky-950/40"
                : "border-slate-800 bg-slate-950/70"
            }`}
          >
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Vegbanetemp
            </dt>
            <dd
              className={`mt-0.5 font-mono text-base font-semibold ${
                frostRisk ? "text-sky-200" : "text-slate-100"
              }`}
            >
              {formatNumber(s.roadSurfaceTemperatureC, 1, "°C")}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Vind
            </dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
              {formatNumber(s.windSpeedMs, 1, "m/s")}
              {s.windDirectionLabel ? ` ${s.windDirectionLabel}` : ""}
            </dd>
            {s.maxWindSpeedMs !== null && (
              <p className="mt-0.5 text-[10px] text-slate-400">
                Kast: {formatNumber(s.maxWindSpeedMs, 1, "m/s")}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Nedbør
            </dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
              {formatNumber(s.precipitationIntensityMmH, 1, "mm/t")}
            </dd>
            {s.precipitationType && (
              <p className="mt-0.5 text-[10px] text-slate-400">{s.precipitationType}</p>
            )}
          </div>
        </dl>

        {secondaryItems.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs">
            {secondaryItems.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-2">
                <dt className="text-[11px] text-slate-400">{item.label}</dt>
                <dd className="font-mono text-[11px] font-medium text-slate-200">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-2.5">
          <p className="text-[10px] text-slate-400">{VEGVESEN_SHORT_ATTRIBUTION}</p>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="rounded-md border border-sky-500/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {refreshing ? "Oppdaterer…" : "Oppdater målinger"}
          </button>
        </div>
      </div>
    </aside>
  );
}
