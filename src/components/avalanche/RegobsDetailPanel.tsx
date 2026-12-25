"use client";

import { Icon } from "@/components/ui/Icon";
import {
  AVALANCHE_DISCLAIMER,
  REGOBS_ATTRIBUTION,
  REGOBS_CATEGORY_META,
} from "@/config/avalanche";
import type { RegobsObservationFeature } from "@/types/avalanche";

interface RegobsDetailPanelProps {
  readonly feature: RegobsObservationFeature | null;
  readonly onClose: () => void;
  readonly embedded?: boolean;
  readonly closeLabel?: string;
}

function formatNorwegianDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function RegobsDetailPanel({
  feature,
  onClose,
  embedded = false,
  closeLabel,
}: RegobsDetailPanelProps) {
  if (!feature) {
    return null;
  }

  const { properties } = feature;
  const locationParts = [
    properties.municipalName,
    properties.elevationM !== null ? `${properties.elevationM} moh` : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <aside
      role="region"
      aria-label="Observasjonsdetaljer"
      className={
        embedded
          ? "w-full min-w-0 text-ink"
          : "pointer-events-auto max-h-[55dvh] [@media(max-height:799px)]:max-h-[45dvh] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-line bg-surface p-4 text-ink shadow-map-card"
      }
    >
      <div className="space-y-3">
        {embedded ? (
          <div>
            <button
              type="button"
              onClick={onClose}
              className="ui-focus-ring inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-button border border-outline bg-fill px-3 py-1.5 text-[14px] font-semibold text-ink transition-colors hover:bg-fill-strong motion-reduce:transition-none lg:min-h-9"
            >
              <Icon name="chevron-left" size={18} />
              <span>{closeLabel ?? "Tilbake"}</span>
            </button>
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {properties.categories.map((catId) => {
                const meta = REGOBS_CATEGORY_META[catId];
                return (
                  <span
                    key={catId}
                    className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                );
              })}
            </div>
            <h2 className="text-base font-bold text-ink">{properties.locationName}</h2>
            <p className="text-[13px] text-muted">
              {[formatNorwegianDateTime(properties.observedAt), ...locationParts].join(
                " · ",
              )}
            </p>
          </div>

          {!embedded ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Lukk observasjonsdetaljer"
              className="ui-focus-ring min-h-11 min-w-11 shrink-0 cursor-pointer rounded-button border border-outline bg-fill px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9 lg:min-w-0 lg:px-2.5 lg:py-1"
            >
              Lukk
            </button>
          ) : null}
        </div>

        <div className="space-y-1.5 border-t border-line pt-2.5">
          <p className="text-sm font-semibold text-ink">{properties.headline}</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
            {properties.summary}
          </p>
        </div>

        {properties.details.length > 0 ? (
          <dl className="space-y-2 rounded-control border border-line bg-fill p-3 text-sm">
            {properties.details.map((item) => (
              <div key={`${item.label}-${item.value}`} className="flex flex-col gap-0.5">
                <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                  {item.label}
                </dt>
                <dd className="text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {properties.attachments.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Bilder ({properties.attachments.length})
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {properties.attachments.map((att) => {
                const credit = [att.photographer, att.copyright]
                  .filter((part): part is string => Boolean(part))
                  .join(" · ");
                return (
                  <figure
                    key={att.id}
                    className="overflow-hidden rounded-control border border-line bg-fill"
                  >
                    <a
                      href={att.largeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ui-focus-ring block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={att.thumbnailUrl}
                        alt={att.comment ?? `Observasjonsbilde fra ${properties.locationName}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-24 w-full object-cover transition hover:opacity-90"
                      />
                    </a>
                    {(att.comment || credit) ? (
                      <figcaption className="space-y-0.5 p-2 text-xs leading-snug text-muted">
                        {att.comment ? (
                          <p className="line-clamp-2 text-ink">{att.comment}</p>
                        ) : null}
                        {credit ? <p className="truncate">Foto: {credit}</p> : null}
                      </figcaption>
                    ) : null}
                  </figure>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5 border-t border-line pt-2.5 text-[13px] text-muted">
          <p>
            Observatør:{" "}
            <span className="font-semibold text-ink">{properties.observerNickName}</span>
            {properties.observerCompetence ? ` (${properties.observerCompetence})` : ""}
            {properties.observerGroupName ? ` · ${properties.observerGroupName}` : ""}
          </p>
          <a
            href={properties.regobsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-focus-ring inline-block font-semibold text-ink underline decoration-outline underline-offset-2 hover:text-muted"
          >
            Åpne på regobs.no ↗
          </a>
          <p className="text-xs text-muted">{REGOBS_ATTRIBUTION}</p>
          <p className="text-xs leading-snug text-muted">{AVALANCHE_DISCLAIMER}</p>
        </div>
      </div>
    </aside>
  );
}
