"use client";

import {
  AVALANCHE_DISCLAIMER,
  REGOBS_ATTRIBUTION,
  REGOBS_CATEGORY_META,
} from "@/config/avalanche";
import type { RegobsObservationFeature } from "@/types/avalanche";

interface RegobsDetailPanelProps {
  readonly feature: RegobsObservationFeature | null;
  readonly onClose: () => void;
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

export function RegobsDetailPanel({ feature, onClose }: RegobsDetailPanelProps) {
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
      className="pointer-events-auto max-h-[60dvh] w-[min(23rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {properties.categories.map((catId) => {
                const meta = REGOBS_CATEGORY_META[catId];
                return (
                  <span
                    key={catId}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                );
              })}
            </div>
            <h2 className="text-sm font-semibold text-slate-100">
              {properties.locationName}
            </h2>
            <p className="text-[11px] text-slate-400">
              {[formatNorwegianDateTime(properties.observedAt), ...locationParts].join(
                " · ",
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk observasjonsdetaljer"
            className="shrink-0 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Lukk
          </button>
        </div>

        <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
          <p className="text-xs font-semibold text-slate-100">{properties.headline}</p>
          <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
            {properties.summary}
          </p>
        </div>

        {properties.details.length > 0 && (
          <dl className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
            {properties.details.map((item) => (
              <div key={`${item.label}-${item.value}`} className="flex flex-col gap-0.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.label}
                </dt>
                <dd className="text-slate-200">{item.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {properties.attachments.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                    className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950"
                  >
                    <a
                      href={att.largeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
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
                    {(att.comment || credit) && (
                      <figcaption className="space-y-0.5 p-1.5 text-[10px] leading-tight text-slate-400">
                        {att.comment && <p className="line-clamp-2 text-slate-300">{att.comment}</p>}
                        {credit && <p className="truncate">Foto: {credit}</p>}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1.5 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
          <p>
            Observatør:{" "}
            <span className="font-medium text-slate-200">
              {properties.observerNickName}
            </span>
            {properties.observerCompetence ? ` (${properties.observerCompetence})` : ""}
            {properties.observerGroupName ? ` · ${properties.observerGroupName}` : ""}
          </p>
          <a
            href={properties.regobsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block font-medium text-sky-300 underline decoration-sky-500/60 hover:text-sky-200"
          >
            Åpne på regobs.no ↗
          </a>
          <p className="text-[10px] text-slate-500">{REGOBS_ATTRIBUTION}</p>
          <p className="text-[10px] leading-snug text-slate-400">{AVALANCHE_DISCLAIMER}</p>
        </div>
      </div>
    </aside>
  );
}
