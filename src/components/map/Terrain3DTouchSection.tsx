import type { ComponentProps } from "react";
import {
  ExaggerationControl,
  TOUCH_HELP_TEXT,
  type Terrain3DControls,
} from "@/components/map/Terrain3DControls";
import { TERRAIN_PITCH_PRESETS } from "@/config/terrain";
import { bearingToCompassLabel } from "@/lib/map/terrain-3d";
import { joinClasses } from "@/lib/ui/primitives";

type Terrain3DTouchSectionProps = Pick<
  ComponentProps<typeof Terrain3DControls>,
  | "pitch"
  | "onSelectPitchPreset"
  | "bearing"
  | "onRotateBy"
  | "exaggeration"
  | "onChangeExaggeration"
  | "orbitPlaying"
  | "onToggleOrbitPlaying"
>;

const buttonClass = (active: boolean) =>
  joinClasses(
    "ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border px-1.5 text-xs font-semibold transition-colors",
    active
      ? "border-ink bg-ink text-surface"
      : "border-line bg-fill text-ink hover:bg-fill-strong",
  );

/**
 * 3D-valg i Kartvalg på berøringsskjerm. Knappene er også alternativet for dem som
 * ikke kan vri og vippe kartet med to fingre.
 */
export function Terrain3DTouchSection({
  pitch,
  onSelectPitchPreset,
  bearing,
  onRotateBy,
  exaggeration,
  onChangeExaggeration,
  orbitPlaying,
  onToggleOrbitPlaying,
}: Terrain3DTouchSectionProps) {
  return (
    <section aria-label="3D-visning" className="space-y-3 border-t border-line pt-3">
      <div>
        <h3 className="text-sm font-bold text-ink">3D-visning</h3>
        <p className="mt-1 text-[13px] leading-snug text-muted">{TOUCH_HELP_TEXT}</p>
      </div>

      <div className="space-y-1.5">
        <p className="flex justify-between text-[13px] text-muted">
          <span>Vinkel</span>
          <span className="font-semibold text-ink">{Math.round(pitch)}°</span>
        </p>
        <div role="group" aria-label="Vinkel" className="grid grid-cols-3 gap-1.5">
          {TERRAIN_PITCH_PRESETS.map((preset) => {
            const isActive = Math.abs(Math.round(pitch) - preset.pitch) <= 2;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectPitchPreset(preset.pitch)}
                className={buttonClass(isActive)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="flex justify-between text-[13px] text-muted">
          <span>Retning</span>
          <span className="font-semibold text-ink">{bearingToCompassLabel(bearing)}</span>
        </p>
        <div role="group" aria-label="Retning" className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            aria-label="Roter 45 grader mot venstre"
            onClick={() => onRotateBy(-45)}
            className={buttonClass(false)}
          >
            ⟲ 45°
          </button>
          <button
            type="button"
            aria-label="Roter 45 grader mot høyre"
            onClick={() => onRotateBy(45)}
            className={buttonClass(false)}
          >
            ⟳ 45°
          </button>
          <button
            type="button"
            aria-pressed={orbitPlaying}
            aria-label={
              orbitPlaying ? "Stopp 360-graders sveip" : "Start 360-graders sveip"
            }
            onClick={onToggleOrbitPlaying}
            className={buttonClass(orbitPlaying)}
          >
            {orbitPlaying ? "Stopp" : "360° sveip"}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-[13px] text-muted">Høyder</p>
        <ExaggerationControl
          exaggeration={exaggeration}
          onChangeExaggeration={onChangeExaggeration}
          touchSizing
        />
      </div>
    </section>
  );
}
