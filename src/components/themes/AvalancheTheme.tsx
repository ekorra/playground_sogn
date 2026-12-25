"use client";

import {
  AVALANCHE_DISCLAIMER,
  DANGER_LEVEL_META,
  INDRE_SOGN_REGION_ID,
  REGOBS_CATEGORY_META,
  REGOBS_CATEGORY_ORDER,
  REGOBS_TIME_WINDOW_OPTIONS,
} from "@/config/avalanche";
import { OVERLAY_LAYERS, OVERLAY_ORDER, type OverlayLayerId } from "@/config/map-layers";
import { AspectCompass } from "@/components/avalanche/AspectCompass";
import { RegobsDetailPanel } from "@/components/avalanche/RegobsDetailPanel";
import { DangerBadge } from "@/components/ui/DangerBadge";
import { Icon } from "@/components/ui/Icon";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusNote } from "@/components/ui/StatusNote";
import { useAvalancheForecast } from "@/hooks/useAvalancheForecast";
import {
  describeExpositions,
  formatForecastDate,
  formatOsloClockTime,
} from "@/lib/avalanche/expositions";
import { formatDayLabel } from "@/lib/avalanche/validity";
import { joinClasses } from "@/lib/ui/primitives";
import type {
  RegobsCategoryFilter,
  RegobsObservationFeature,
  RegobsObservationsResponse,
} from "@/types/avalanche";

export interface AvalancheThemeRegobsControlsProps {
  readonly onToggleEnabled: () => void;
  readonly days: number;
  readonly onChangeDays: (days: number) => void;
  readonly category: RegobsCategoryFilter;
  readonly onChangeCategory: (category: RegobsCategoryFilter) => void;
  readonly filteredCount: number;
  readonly totalCount: number;
  readonly loading: boolean;
  readonly stale: boolean;
  readonly error: string | null;
}

export interface AvalancheThemeRegobsListProps {
  readonly data: RegobsObservationsResponse | null;
  readonly selectedObservation: RegobsObservationFeature | null;
  readonly onSelectObservation: (feature: RegobsObservationFeature) => void;
}

export interface AvalancheThemeProps {
  readonly regionId?: number;
  readonly activeLayers: readonly OverlayLayerId[];
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly regobsEnabled: boolean;
  readonly regobsControlsProps: AvalancheThemeRegobsControlsProps;
  readonly regobsListProps: AvalancheThemeRegobsListProps;
  readonly selectedObservation: RegobsObservationFeature | null;
  readonly onCloseObservation: () => void;
}

const REGOBS_TIME_WINDOW_SEGMENTS = REGOBS_TIME_WINDOW_OPTIONS.map((option) => ({
  value: String(option.days),
  label: option.label,
}));

function formatShortObsTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getRegobsSummaryDescription(
  enabled: boolean,
  days: number,
  category: RegobsCategoryFilter,
): string {
  if (!enabled) {
    return "Observasjoner fra folk i fjellet";
  }
  const timePart = days === 1 ? "Siste 24t" : `Siste ${days} dager`;
  const catPart =
    category === "all"
      ? "alle typer"
      : REGOBS_CATEGORY_META[category].label.toLowerCase();
  return `${timePart}, ${catPart}`;
}

function ForecastSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Laster skredvarsel"
      className="min-h-[340px] space-y-4 motion-safe:animate-pulse"
    >
      <div className="h-11 rounded-control bg-fill lg:h-9" />
      <div className="flex items-start gap-3.5">
        <div className="h-16 w-16 shrink-0 rounded-button bg-fill-strong" />
        <div className="min-w-0 flex-1 space-y-2 pt-1">
          <div className="h-7 w-36 rounded bg-fill-strong" />
          <div className="h-4 w-48 rounded bg-fill" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-4 w-full rounded bg-fill" />
        <div className="h-4 w-11/12 rounded bg-fill" />
        <div className="h-4 w-3/4 rounded bg-fill" />
      </div>
      <div className="space-y-2.5 pt-2">
        <div className="h-5 w-32 rounded bg-fill-strong" />
        <div className="flex items-start gap-3">
          <div className="h-[60px] w-[60px] shrink-0 rounded-full bg-fill-strong" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-4 w-44 rounded bg-fill-strong" />
            <div className="h-4 w-36 rounded bg-fill" />
            <div className="h-4 w-52 rounded bg-fill" />
          </div>
        </div>
      </div>
      <div className="space-y-2 pt-2">
        <div className="h-5 w-24 rounded bg-fill-strong" />
        <div className="h-4 w-4/5 rounded bg-fill" />
      </div>
    </div>
  );
}

/**
 * Skred-tema (Spec 12, `task-022`):
 * nødvarsel -> dagfaner -> faregrad (64 px) -> full hovedtekst -> åpne skredproblemer
 * med himmelretninger i ord -> ferdselsråd -> sammenfoldede svake lag og snødekke
 * -> varsom.no-lenke -> kartlagbrytere (Bratthet, Utløpssoner, Regobs) -> direkte
 * Regobs-liste -> detaljvisning med «Tilbake» -> sikkerhetstekst.
 */
export function AvalancheTheme({
  regionId = INDRE_SOGN_REGION_ID,
  activeLayers,
  onToggleLayer,
  steepnessOpacity,
  runoutOpacity,
  onChangeOpacity,
  regobsEnabled,
  regobsControlsProps,
  regobsListProps,
  selectedObservation,
  onCloseObservation,
}: AvalancheThemeProps) {
  // Hent skredvarsel ubetinget slik at tilstand bevares når brukeren åpner/lukker Regobs-detaljer.
  const forecast = useAvalancheForecast(regionId);
  const {
    data,
    loading,
    refreshing,
    error,
    refreshError,
    todayOslo,
    selectedDayIndex,
    selectDay,
    activeDay,
    activeFreshness,
    hasTodayForecast,
    varsomUrl,
    retry,
  } = forecast;

  if (selectedObservation) {
    return (
      <RegobsDetailPanel
        feature={selectedObservation}
        onClose={onCloseObservation}
        embedded
        closeLabel="Tilbake"
      />
    );
  }

  const currentMeta = activeDay ? DANGER_LEVEL_META[activeDay.dangerLevel] : null;
  const fetchedClock = data?.fetchedAt ? formatOsloClockTime(data.fetchedAt) : null;
  const disclaimerText = data?.disclaimer ?? AVALANCHE_DISCLAIMER;

  const {
    onToggleEnabled: onToggleRegobs,
    days: regobsDays,
    onChangeDays: onChangeRegobsDays,
    category: regobsCategory,
    onChangeCategory: onChangeRegobsCategory,
    filteredCount: regobsFilteredCount,
    totalCount: regobsTotalCount,
    loading: regobsLoading,
    stale: regobsStale,
    error: regobsError,
  } = regobsControlsProps;

  return (
    <div className="space-y-5 text-ink">
      <section aria-label="Skredvarsel fra Varsom" className="space-y-4">
        {loading ? <ForecastSkeleton /> : null}

        {!loading && (error || !activeDay || !currentMeta) ? (
          <div className="space-y-3">
            <StatusNote tone="error" actionLabel="Prøv igjen" onAction={retry}>
              {error ?? "Kunne ikke hente skredvarsel fra Varsom akkurat nå."}
            </StatusNote>
            <a
              href={varsomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ui-focus-ring inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted lg:min-h-9"
            >
              Se på varsom.no ↗
            </a>
          </div>
        ) : null}

        {!loading && activeDay && currentMeta ? (
          <>
            {activeDay.emergencyWarning ? (
              <StatusNote tone="error" title="Nødvarsel">
                {activeDay.emergencyWarning}
              </StatusNote>
            ) : null}

            {!hasTodayForecast ? (
              <StatusNote tone="stale">
                Varselet for i dag er ikke hentet ennå. Sjekk{" "}
                <a
                  href={varsomUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ui-focus-ring font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
                >
                  varsom.no
                </a>
                .
              </StatusNote>
            ) : null}

            {data?.stale ? (
              <StatusNote tone="stale">
                {fetchedClock
                  ? `Varselet kan være utdatert. Hentet kl. ${fetchedClock}.`
                  : "Varselet kan være utdatert."}
              </StatusNote>
            ) : null}

            {refreshError ? (
              <StatusNote tone="stale">{refreshError}</StatusNote>
            ) : null}

            {data && data.days.length > 1 ? (
              <div
                role="tablist"
                aria-label="Velg varslingsdag"
                className="flex flex-wrap gap-1 rounded-control bg-fill p-1"
              >
                {data.days.map((day, index) => {
                  const isSelected = index === selectedDayIndex;
                  const dayMeta = DANGER_LEVEL_META[day.dangerLevel];
                  return (
                    <button
                      key={day.regId || day.validFrom}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => selectDay(index)}
                      className={joinClasses(
                        "ui-focus-ring inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control-sm px-2.5 text-[13px] font-semibold leading-none whitespace-nowrap transition-colors motion-reduce:transition-none lg:min-h-9",
                        isSelected
                          ? "bg-ink text-surface"
                          : "bg-transparent text-ink hover:bg-fill-strong active:bg-fill-strong",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/20"
                        style={{ backgroundColor: dayMeta.bgHex }}
                      />
                      <span>{formatDayLabel(day.validFrom, todayOslo)}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex items-start gap-3.5">
              {activeDay.dangerLevel === 0 ? (
                <span
                  role="img"
                  aria-label={`Faregrad 0: ${currentMeta.label}`}
                  className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-button bg-fill-strong text-[32px] font-extrabold leading-none text-ink select-none"
                >
                  <span aria-hidden="true">?</span>
                </span>
              ) : (
                <DangerBadge level={activeDay.dangerLevel} size={64} />
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[26px] font-extrabold leading-tight text-ink">
                  {currentMeta.label}
                </h3>
                <p className="text-[14px] leading-snug text-muted">
                  {activeDay.regionName}, {formatForecastDate(activeDay.validFrom)}
                </p>
                {activeFreshness === "expired" || activeDay.isTendency || refreshing ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {activeFreshness === "expired" ? (
                      <span className="rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-ink ring-1 ring-outline">
                        Utløpt
                      </span>
                    ) : null}
                    {activeDay.isTendency ? (
                      <span className="rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-ink">
                        Tendens
                      </span>
                    ) : null}
                    {refreshing ? (
                      <span className="rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-muted">
                        Oppdaterer…
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            <p className="text-[15px] leading-relaxed text-ink">{activeDay.mainText}</p>

            {activeDay.isTendency && activeDay.problems.length === 0 ? (
              <div className="space-y-2.5">
                <h3 className="text-base font-bold text-ink">Skredproblemer</h3>
                <StatusNote tone="empty">
                  Tendens. Varsom gir ikke skredproblemer for denne dagen ennå.
                </StatusNote>
              </div>
            ) : activeDay.problems.length > 0 ? (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-ink">Skredproblemer</h3>
                <ul className="space-y-3.5">
                  {activeDay.problems.map((problem) => {
                    const expositionText =
                      problem.validExpositions.length > 0
                        ? describeExpositions(problem.validExpositions)
                        : null;
                    const locationLine = [problem.exposedHeight.label, expositionText]
                      .filter(Boolean)
                      .join(", ");
                    const detailsLine = [
                      problem.triggerSensitivityName,
                      problem.destructiveSizeName,
                      problem.propagationName,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    const hasMoreDetails = Boolean(
                      problem.causeName || problem.summaryText,
                    );

                    return (
                      <li key={problem.id} className="flex items-start gap-3">
                        <AspectCompass exposed={problem.validExpositions} size={60} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[15px] font-bold leading-snug text-ink">
                            {problem.problemTypeName}
                          </p>
                          {locationLine ? (
                            <p className="text-[13px] leading-snug text-muted">
                              {locationLine}
                            </p>
                          ) : null}
                          {detailsLine ? (
                            <p className="text-[13px] leading-snug text-ink">
                              {detailsLine}
                            </p>
                          ) : null}
                          {hasMoreDetails ? (
                            <details className="group pt-0.5">
                              <summary className="ui-focus-ring inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-control-sm text-[13px] font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted lg:min-h-9 [&::-webkit-details-marker]:hidden">
                                <span>Mer om problemet</span>
                                <Icon
                                  name="chevron-down"
                                  size={16}
                                  className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
                                />
                              </summary>
                              <div className="mt-1 space-y-1.5 rounded-control border border-line bg-fill p-3 text-[13px] leading-relaxed text-ink">
                                {problem.causeName ? (
                                  <p>
                                    <span className="font-semibold">Svakt lag: </span>
                                    {problem.causeName}
                                  </p>
                                ) : null}
                                {problem.summaryText ? (
                                  <p>{problem.summaryText}</p>
                                ) : null}
                              </div>
                            </details>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {activeDay.advices.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-base font-bold text-ink">Ferdselsråd</h3>
                <ul className="space-y-1.5 text-[15px] leading-relaxed text-ink">
                  {activeDay.advices.map((advice) => (
                    <li key={advice.id}>{advice.text}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {activeDay.currentWeakLayers || activeDay.snowSurface ? (
              <details className="group rounded-control border border-line bg-fill/50">
                <summary className="ui-focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-control px-3 py-2 text-[14px] font-semibold text-ink hover:bg-fill lg:min-h-9 [&::-webkit-details-marker]:hidden">
                  <span>Svake lag og snødekke</span>
                  <Icon
                    name="chevron-down"
                    size={18}
                    className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <div className="space-y-2 border-t border-line px-3 py-3 text-[14px] leading-relaxed text-ink">
                  {activeDay.currentWeakLayers ? (
                    <p>
                      <span className="font-semibold">Svake lag: </span>
                      {activeDay.currentWeakLayers}
                    </p>
                  ) : null}
                  {activeDay.snowSurface ? (
                    <p>
                      <span className="font-semibold">Snødekke: </span>
                      {activeDay.snowSurface}
                    </p>
                  ) : null}
                </div>
              </details>
            ) : null}

            <div className="space-y-1">
              <a
                href={varsomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-focus-ring inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted lg:min-h-9"
              >
                Se på varsom.no ↗
              </a>
              {data?.attribution ? (
                <p className="text-xs leading-snug text-muted">{data.attribution}</p>
              ) : null}
            </div>
          </>
        ) : null}
      </section>

      <fieldset className="space-y-2.5 border-t border-line pt-4">
        <legend className="text-base font-bold text-ink">Vis i kartet</legend>

        {OVERLAY_ORDER.map((layerId) => {
          const layer = OVERLAY_LAYERS[layerId];
          const isActive = activeLayers.includes(layerId);
          const opacity = layerId === "steepness" ? steepnessOpacity : runoutOpacity;
          const shortDescription =
            layerId === "steepness"
              ? "Løsneområder over 27°"
              : "Korte, middels og lange skred";

          return (
            <div key={layerId} className="space-y-1">
              <LayerSwitch
                id={`layer-${layerId}`}
                checked={isActive}
                onChange={() => onToggleLayer(layerId)}
                label={layer.shortLabel === "Utløp" ? "Utløpssoner" : layer.shortLabel}
                accessibleName={layer.label}
                description={shortDescription}
              />

              {isActive ? (
                <div className="px-1.5 pb-1">
                  <div className="flex items-center justify-between text-[13px] text-muted">
                    <label htmlFor={`opacity-${layerId}`}>Opasitet</label>
                    <span className="font-semibold text-ink">{opacity} %</span>
                  </div>
                  <input
                    id={`opacity-${layerId}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={opacity}
                    aria-label={`Opasitet for ${layer.label}`}
                    onChange={(event) =>
                      onChangeOpacity(layerId, Number.parseInt(event.target.value, 10))
                    }
                    className="ui-focus-ring min-h-11 w-full cursor-pointer text-base accent-ink lg:min-h-9 lg:text-xs"
                  />
                </div>
              ) : null}
            </div>
          );
        })}

        <section
          aria-label="Filter for Regobs-observasjoner"
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <LayerSwitch
                id="layer-regobs"
                checked={regobsEnabled}
                onChange={() => onToggleRegobs()}
                label="Regobs-observasjoner"
                description={getRegobsSummaryDescription(
                  regobsEnabled,
                  regobsDays,
                  regobsCategory,
                )}
              />
            </div>
            {regobsEnabled ? (
              <span className="shrink-0 rounded-full bg-fill px-2.5 py-0.5 text-xs font-semibold text-muted">
                {regobsLoading ? "…" : `${regobsFilteredCount}/${regobsTotalCount}`}
              </span>
            ) : null}
          </div>

          {regobsEnabled ? (
            <div className="space-y-3 px-1.5">
              <div className="space-y-1.5">
                <p className="text-[13px] font-semibold text-muted">Tidsrom</p>
                <SegmentedControl
                  label="Tidsrom"
                  options={REGOBS_TIME_WINDOW_SEGMENTS}
                  value={String(regobsDays)}
                  onChange={(value) =>
                    onChangeRegobsDays(Number.parseInt(value, 10))
                  }
                  fullWidth
                />
              </div>

              <fieldset className="space-y-1.5">
                <legend className="text-[13px] font-semibold text-muted">
                  Observasjonstype
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={regobsCategory === "all"}
                    onClick={() => onChangeRegobsCategory("all")}
                    className={joinClasses(
                      "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-full border px-3 text-[13px] font-semibold transition-colors motion-reduce:transition-none lg:min-h-9",
                      regobsCategory === "all"
                        ? "border-ink bg-ink text-surface"
                        : "border-line bg-fill text-ink hover:bg-fill-strong",
                    )}
                  >
                    Alle
                  </button>

                  {REGOBS_CATEGORY_ORDER.map((catId) => {
                    const meta = REGOBS_CATEGORY_META[catId];
                    const selected = regobsCategory === catId;
                    return (
                      <button
                        key={catId}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChangeRegobsCategory(catId)}
                        className={joinClasses(
                          "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors motion-reduce:transition-none lg:min-h-9",
                          selected
                            ? "border-ink bg-ink text-surface"
                            : "border-line bg-fill text-ink hover:bg-fill-strong",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/20"
                          style={{ backgroundColor: meta.colorHex }}
                        />
                        <span>{meta.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {regobsStale ? (
                <StatusNote tone="stale">
                  Viser hurtigbufrede observasjoner (Regobs svarte ikke).
                </StatusNote>
              ) : null}

              {regobsError ? (
                <StatusNote tone="error">{regobsError}</StatusNote>
              ) : null}

              {!regobsLoading && !regobsError && regobsTotalCount === 0 ? (
                regobsDays < 7 ? (
                  <StatusNote
                    tone="empty"
                    actionLabel="Prøv 7 dager"
                    onAction={() => onChangeRegobsDays(7)}
                  >
                    {regobsDays === 1
                      ? "Ingen observasjoner siste 24 timer. Prøv 7 dager."
                      : `Ingen observasjoner siste ${regobsDays} dager. Prøv 7 dager.`}
                  </StatusNote>
                ) : (
                  <StatusNote tone="empty">
                    Ingen observasjoner siste {regobsDays} dager rundt Sogndal.
                  </StatusNote>
                )
              ) : null}

              {!regobsLoading &&
              !regobsError &&
              regobsTotalCount > 0 &&
              regobsFilteredCount === 0 ? (
                <StatusNote
                  tone="empty"
                  actionLabel="Vis alle"
                  onAction={() => onChangeRegobsCategory("all")}
                >
                  Ingen observasjoner i valgt kategori.
                </StatusNote>
              ) : null}

              {regobsListProps.data && regobsListProps.data.features.length > 0 ? (
                <ul
                  aria-label="Liste over filtrerte Regobs-observasjoner"
                  className="divide-y divide-line overflow-hidden rounded-control border border-line bg-surface"
                >
                  {regobsListProps.data.features.map((feature) => {
                    const meta = REGOBS_CATEGORY_META[feature.properties.primaryCategory];
                    const isSelected =
                      regobsListProps.selectedObservation?.properties.regId ===
                      feature.properties.regId;
                    return (
                      <li key={feature.properties.regId}>
                        <button
                          type="button"
                          onClick={() => regobsListProps.onSelectObservation(feature)}
                          className={joinClasses(
                            "ui-focus-ring flex min-h-11 w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-fill motion-reduce:transition-none",
                            isSelected ? "bg-fill-strong" : "",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border border-ink/20"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          <span className="min-w-0 flex-1 space-y-0.5">
                            <span className="block truncate text-[14px] font-semibold text-ink">
                              {feature.properties.locationName}
                            </span>
                            <span className="block truncate text-[13px] text-ink">
                              {feature.properties.headline}
                            </span>
                            <span className="block text-xs text-muted">
                              {formatShortObsTime(feature.properties.observedAt)} ·{" "}
                              {feature.properties.observerNickName}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      </fieldset>

      <p className="border-t border-line pt-3 text-[13px] leading-snug text-muted">
        {disclaimerText}
      </p>
    </div>
  );
}
