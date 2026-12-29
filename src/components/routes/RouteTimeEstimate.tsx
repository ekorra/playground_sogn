"use client";

import { useId, useState } from "react";
import { useTourSettings } from "@/hooks/useTourSettings";
import {
  TOUR_SPEED_LIMITS,
  isValidSpeed,
  type TourSettings,
} from "@/lib/preferences/tour-settings";
import type { ElevationProfile } from "@/lib/routes/elevation";
import { estimateTime, formatDuration } from "@/lib/routes/time-estimate";

function SpeedField({
  speedKey,
  label,
  hint,
  value,
  onChange,
}: {
  readonly speedKey: keyof TourSettings;
  readonly label: string;
  readonly hint: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
}) {
  const id = useId();
  // Teksten holdes for seg, så feltet kan tømmes og skrives på nytt uten å hoppe.
  const [text, setText] = useState<string | null>(null);
  const { min, max } = TOUR_SPEED_LIMITS[speedKey];
  const invalid = text !== null && !isValidSpeed(speedKey, Number(text));
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={0.5}
          value={text ?? value}
          aria-invalid={invalid}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            setText(event.target.value);
            const next = Number(event.target.value);
            if (isValidSpeed(speedKey, next)) onChange(next);
          }}
          onBlur={() => setText(null)}
          className="ui-focus-ring min-h-11 w-20 rounded-control border border-outline bg-surface px-3 text-base text-ink lg:min-h-10 lg:text-sm"
        />
        <span className="text-sm text-ink">km/t</span>
      </div>
      <p id={`${id}-hint`} className="mt-1 text-[13px] leading-snug text-muted">
        {invalid ? `Skriv et tall fra ${min} til ${max}.` : hint}
      </p>
    </div>
  );
}

/** Anslått tid for ruta med brukerens egen fart. Vises bare når høydene er kjent. */
export function RouteTimeEstimate({
  profile,
}: {
  readonly profile: ElevationProfile | null;
}) {
  const headingId = useId();
  const { settings, updateSettings } = useTourSettings();
  if (!profile) return null;
  const time = estimateTime(profile, settings);

  return (
    <section
      data-testid="route-time"
      aria-labelledby={headingId}
      className="border-t border-line pt-3"
    >
      <h3 id={headingId} className="text-xs text-muted">
        Tid uten pauser
      </h3>
      <p className="text-base font-bold text-ink">{formatDuration(time.totalHours)}</p>
      <p className="text-sm text-ink">
        Opp og flatt {formatDuration(time.upHours)} · Ned {formatDuration(time.downHours)}
      </p>
      <details className="mt-1">
        <summary className="ui-focus-ring flex min-h-11 w-fit cursor-pointer items-center rounded-control-sm text-sm font-semibold text-ink underline underline-offset-2 lg:min-h-9">
          Endre farten din
        </summary>
        <div className="space-y-3 pt-1">
          <SpeedField
            speedKey="upKmh"
            label="Fart på flatt og oppover"
            hint="Bruk farten du holder på flatmark. Tid for stigningen legges til av seg selv."
            value={settings.upKmh}
            onChange={(upKmh) => updateSettings({ upKmh })}
          />
          <SpeedField
            speedKey="downKmh"
            label="Fart ned"
            hint="10 km/t gjelder ski. Sett den lavere for gåtur."
            value={settings.downKmh}
            onChange={(downKmh) => updateSettings({ downKmh })}
          />
          <p className="text-[13px] leading-snug text-muted">
            Farten gjelder alle ruter og huskes i denne nettleseren. Føre, sporing og vær er
            ikke med i anslaget.
          </p>
        </div>
      </details>
    </section>
  );
}
