"use client";

import { useEffect, useState } from "react";
import { formatNorwegianDateShort } from "@/lib/snow/dates";
import { fetchSnowMapEstimate, type SnowMapEstimate } from "@/lib/snow/map-estimate";

export interface SnowMapEstimateNoteProps {
  readonly lat: number;
  readonly lng: number;
  readonly date: string;
}

/**
 * Viser snøintervaller lest fra snøkartet når eksakte punktverdier mangler (Spec 25).
 */
export function SnowMapEstimateNote({ lat, lng, date }: SnowMapEstimateNoteProps) {
  const key = `${lat}:${lng}:${date}`;
  const [result, setResult] = useState<{
    readonly key: string;
    readonly estimate: SnowMapEstimate;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchSnowMapEstimate(lat, lng, date, controller.signal).then((estimate) => {
      if (!controller.signal.aborted) setResult({ key, estimate });
    });
    return () => controller.abort();
  }, [lat, lng, date, key]);

  const estimate = result?.key === key ? result.estimate : null;
  if (!estimate || (!estimate.snowDepth && !estimate.freshSnow)) return null;

  return (
    <div role="status" className="space-y-0.5 text-[13px] leading-snug text-ink">
      <p className="font-semibold">Fra snøkartet, {formatNorwegianDateShort(date)}</p>
      {estimate.snowDepth ? <p>Beregnet snødybde: {estimate.snowDepth}</p> : null}
      {estimate.freshSnow ? <p>Beregnet nysnø: {estimate.freshSnow}</p> : null}
      <p className="text-xs text-muted">
        Intervaller fra NVE seNorge, siden eksakte tall ikke kan hentes nå.
      </p>
    </div>
  );
}
