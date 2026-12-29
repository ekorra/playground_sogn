"use client";

import { useState } from "react";
import {
  TERRAIN_EXAGGERATION_OPTIONS,
  TERRAIN_MAX_PITCH,
  TERRAIN_MIN_PITCH,
  TERRAIN_PITCH_PRESETS,
  type NavigationDragMode,
  type TerrainExaggeration,
} from "@/config/terrain";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import { KEYBOARD_SHORTCUT_ITEMS } from "@/lib/map/keyboard-3d";
import { bearingToCompassLabel } from "@/lib/map/terrain-3d";
import { joinClasses } from "@/lib/ui/primitives";

interface Terrain3DControlsProps {
  readonly terrain3d: boolean;
  readonly onToggleTerrain3D: () => void;
  readonly hillshadeEnabled: boolean;
  readonly onToggleHillshade: () => void;
  readonly dragMode: NavigationDragMode;
  readonly onChangeDragMode: (mode: NavigationDragMode) => void;
  readonly pitch: number;
  readonly onChangePitch: (pitch: number) => void;
  readonly onSelectPitchPreset: (pitch: number) => void;
  readonly bearing: number;
  readonly onRotateBy: (deltaDeg: number) => void;
  readonly onResetNorth: () => void;
  readonly exaggeration: TerrainExaggeration;
  readonly onChangeExaggeration: (value: TerrainExaggeration) => void;
  readonly orbitPlaying: boolean;
  readonly onToggleOrbitPlaying: () => void;
  readonly helpOpen: boolean;
  readonly onToggleHelp: () => void;
  readonly onCloseHelp: () => void;
  /** Skjuler den eksterne 2D/3D-bryteren når `MapControls` viser egen 48 px-knapp. */
  readonly hideToggle?: boolean;
  readonly embedded?: boolean;
  /** Valgfri overstyring for tester; bruker `(pointer: coarse)` som standard. */
  readonly coarsePointer?: boolean;
}

const MOUSE_SHORTCUTS = KEYBOARD_SHORTCUT_ITEMS.filter((item) => item.group === "mouse");
const KEYBOARD_SHORTCUTS = KEYBOARD_SHORTCUT_ITEMS.filter(
  (item) => item.group === "keyboard",
);

export const TOUCH_HELP_TEXT =
  "Vri med to fingre for å rotere. Dra to fingre opp eller ned for å vippe.";

export function ExaggerationControl({
  exaggeration,
  onChangeExaggeration,
  touchSizing,
}: {
  readonly exaggeration: TerrainExaggeration;
  readonly onChangeExaggeration: (value: TerrainExaggeration) => void;
  readonly touchSizing: boolean;
}) {
  const selectedOption = TERRAIN_EXAGGERATION_OPTIONS.find(
    (option) => option.value === exaggeration,
  );

  return (
    <div className="space-y-1.5">
      <div
        role="group"
        aria-label="Høydeoverdrivelse"
        className="grid grid-cols-2 gap-1 rounded-control bg-fill p-1"
      >
        {TERRAIN_EXAGGERATION_OPTIONS.map((option) => {
          const isSelected = exaggeration === option.value;
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={isSelected}
              title={option.description}
              onClick={() => onChangeExaggeration(option.value)}
              className={joinClasses(
                "ui-focus-ring cursor-pointer rounded-control-sm px-2.5 text-xs font-semibold transition-colors",
                touchSizing ? "min-h-11" : "min-h-9",
                isSelected
                  ? "bg-ink text-surface"
                  : "bg-transparent text-ink hover:bg-fill-strong",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {selectedOption ? (
        <p className="text-xs leading-snug text-muted">{selectedOption.description}</p>
      ) : null}
    </div>
  );
}

export function Terrain3DControls({
  terrain3d,
  onToggleTerrain3D,
  hillshadeEnabled,
  onToggleHillshade,
  dragMode,
  onChangeDragMode,
  pitch,
  onChangePitch,
  onSelectPitchPreset,
  bearing,
  onRotateBy,
  onResetNorth,
  exaggeration,
  onChangeExaggeration,
  orbitPlaying,
  onToggleOrbitPlaying,
  helpOpen,
  onToggleHelp,
  onCloseHelp,
  hideToggle = false,
  embedded = false,
  coarsePointer,
}: Terrain3DControlsProps) {
  const detectedCoarse = useIsCoarsePointer();
  const isCoarsePointer = coarsePointer ?? detectedCoarse;
  const [moreOpen, setMoreOpen] = useState(false);

  const roundedPitch = Math.round(pitch);
  const cardWidthClass = embedded
    ? "w-[min(18rem,calc(100vw-5.5rem))] lg:w-[min(18rem,calc(100vw-460px-5.5rem))]"
    : "w-[min(18rem,calc(100vw-4.5rem))]";

  if (!terrain3d) {
    if (hideToggle) {
      return null;
    }
    return (
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          aria-pressed={hillshadeEnabled}
          aria-label="Terrengskygge (relieff)"
          title="Vis/skjul terrengskygge for rygger og renner"
          onClick={onToggleHillshade}
          className={joinClasses(
            "ui-focus-ring min-h-11 cursor-pointer rounded-button border px-3 py-1.5 text-sm font-semibold shadow-map-control transition-colors lg:min-h-10",
            hillshadeEnabled
              ? "border-ink bg-ink text-surface"
              : "border-line bg-surface text-ink hover:bg-fill",
          )}
        >
          Skygge
        </button>

        <button
          type="button"
          data-testid="terrain-3d-toggle"
          aria-pressed={false}
          aria-label="Aktiver 3D-terreng"
          title="Bytt til 3D-terreng (hurtigtast 3)"
          onClick={onToggleTerrain3D}
          className="ui-focus-ring min-h-11 cursor-pointer rounded-button border border-line bg-surface px-3 py-1.5 text-sm font-extrabold tracking-tight text-ink shadow-map-control transition-colors hover:bg-fill lg:min-h-10"
        >
          3D
        </button>
      </div>
    );
  }

  return (
    <div
      className={joinClasses(
        "pointer-events-auto flex flex-col gap-2",
        embedded ? "items-end" : "items-start",
      )}
    >
      <section
        role="region"
        aria-label="3D-terreng og navigasjon"
        className={joinClasses(
          cardWidthClass,
          "space-y-3 rounded-card border border-line bg-surface p-3.5 text-xs text-ink shadow-map-card",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex rounded-control-sm bg-fill px-2 py-0.5 text-xs font-bold text-ink">
              3D-terreng
            </span>
            <p className="mt-1 truncate text-xs font-semibold text-muted">
              {bearingToCompassLabel(bearing)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-expanded={helpOpen}
              aria-label={
                isCoarsePointer
                  ? "Vis hjelp for 3D-navigasjon"
                  : "Vis hurtigtaster for 3D-navigasjon"
              }
              title={isCoarsePointer ? "Vis hjelp" : "Vis hurtigtaster (?)"}
              onClick={onToggleHelp}
              className={joinClasses(
                "ui-focus-ring flex cursor-pointer items-center justify-center rounded-control-sm border text-sm font-bold transition-colors",
                isCoarsePointer ? "h-11 w-11" : "h-11 w-11 lg:h-9 lg:w-9",
                helpOpen
                  ? "border-ink bg-ink text-surface"
                  : "border-outline bg-surface text-ink hover:bg-fill",
              )}
            >
              ?
            </button>
            {!hideToggle ? (
              <button
                type="button"
                data-testid="terrain-3d-toggle"
                aria-pressed={true}
                aria-label="Bytt til 2D-kart"
                title="Tilbake til 2D-kart (hurtigtast 3)"
                onClick={onToggleTerrain3D}
                className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border border-ink bg-ink px-2.5 text-xs font-bold text-surface transition-opacity hover:opacity-90 lg:min-h-9"
              >
                2D
              </button>
            ) : null}
          </div>
        </div>

        {/* Venstreklikk-modus kun på enheter med mus / trackpad */}
        {!isCoarsePointer ? (
          <div className="space-y-1">
            <div
              role="group"
              aria-label="Venstreklikk-modus"
              className="grid grid-cols-2 gap-1 rounded-control bg-fill p-1"
            >
              <button
                type="button"
                aria-pressed={dragMode === "pan"}
                onClick={() => onChangeDragMode("pan")}
                className={joinClasses(
                  "ui-focus-ring min-h-11 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors lg:min-h-9",
                  dragMode === "pan"
                    ? "bg-ink text-surface"
                    : "bg-transparent text-ink hover:bg-fill-strong",
                )}
              >
                Panorer
              </button>
              <button
                type="button"
                aria-pressed={dragMode === "orbit"}
                onClick={() => onChangeDragMode("orbit")}
                className={joinClasses(
                  "ui-focus-ring min-h-11 cursor-pointer rounded-control-sm px-2 text-xs font-semibold transition-colors lg:min-h-9",
                  dragMode === "orbit"
                    ? "bg-ink text-surface"
                    : "bg-transparent text-ink hover:bg-fill-strong",
                )}
              >
                Roter & vipp
              </button>
            </div>
            {dragMode === "orbit" ? (
              <p className="text-xs text-muted">
                Dra for å rotere og vippe · Esc for Panorer
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Rotasjonsknapper og 360° sveip */}
        {isCoarsePointer ? (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-label="Pek nord opp"
              onClick={onResetNorth}
              className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border border-line bg-fill px-2 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong"
            >
              Nord opp
            </button>
            <button
              type="button"
              aria-pressed={orbitPlaying}
              aria-label={
                orbitPlaying ? "Stopp 360-graders sveip" : "Start 360-graders sveip"
              }
              onClick={onToggleOrbitPlaying}
              className={joinClasses(
                "ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border px-2 text-xs font-semibold transition-colors",
                orbitPlaying
                  ? "border-ink bg-ink text-surface"
                  : "border-line bg-fill text-ink hover:bg-fill-strong",
              )}
            >
              {orbitPlaying ? "Stopp" : "360°"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              aria-label="Roter 45 grader mot venstre"
              title="Roter -45°"
              onClick={() => onRotateBy(-45)}
              className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border border-line bg-fill px-1 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
            >
              ⟲ -45°
            </button>
            <button
              type="button"
              aria-label="Pek nord opp"
              title="Nord opp (N)"
              onClick={onResetNorth}
              className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border border-line bg-fill px-1 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
            >
              Nord opp
            </button>
            <button
              type="button"
              aria-label="Roter 45 grader mot høyre"
              title="Roter +45°"
              onClick={() => onRotateBy(45)}
              className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border border-line bg-fill px-1 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong lg:min-h-9"
            >
              ⟳ +45°
            </button>
            <button
              type="button"
              aria-pressed={orbitPlaying}
              aria-label={
                orbitPlaying ? "Stopp 360-graders sveip" : "Start 360-graders sveip"
              }
              title="Roter sakte rundt senteret"
              onClick={onToggleOrbitPlaying}
              className={joinClasses(
                "ui-focus-ring min-h-11 cursor-pointer rounded-control-sm border px-1 text-xs font-semibold transition-colors lg:min-h-9",
                orbitPlaying
                  ? "border-ink bg-ink text-surface"
                  : "border-line bg-fill text-ink hover:bg-fill-strong",
              )}
            >
              {orbitPlaying ? "Stopp" : "360°"}
            </button>
          </div>
        )}

        {/* Kameravinkel (pitch) */}
        <div className="space-y-1.5 border-t border-line pt-2.5">
          <div className="flex items-center justify-between text-[13px]">
            {isCoarsePointer ? (
              <span className="text-muted">Vinkel</span>
            ) : (
              <label htmlFor="terrain-pitch-slider" className="text-muted">
                Vinkel
              </label>
            )}
            <span className="font-semibold text-ink">{roundedPitch}°</span>
          </div>
          {!isCoarsePointer ? (
            <input
              id="terrain-pitch-slider"
              type="range"
              min={TERRAIN_MIN_PITCH}
              max={TERRAIN_MAX_PITCH}
              step={1}
              value={roundedPitch}
              aria-label="Kameravinkel (pitch)"
              onChange={(event) => onChangePitch(Number.parseInt(event.target.value, 10))}
              className="ui-focus-ring h-2 w-full cursor-pointer appearance-none rounded-full bg-fill-strong accent-ink text-base lg:text-xs"
            />
          ) : null}
          <div className="grid grid-cols-3 gap-1">
            {TERRAIN_PITCH_PRESETS.map((preset) => {
              const isActive = Math.abs(roundedPitch - preset.pitch) <= 2;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectPitchPreset(preset.pitch)}
                  className={joinClasses(
                    "ui-focus-ring cursor-pointer rounded-control-sm border px-1.5 text-xs font-semibold transition-colors",
                    isCoarsePointer ? "min-h-11" : "min-h-11 lg:min-h-9",
                    isActive
                      ? "border-ink bg-ink text-surface"
                      : "border-line bg-fill text-ink hover:bg-fill-strong",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Høydeoverdrivelse: åpen på web, under «Mer» på berøringsskjerm */}
        {isCoarsePointer ? (
          <div className="space-y-2 border-t border-line pt-2.5">
            <p className="text-xs leading-snug text-muted">{TOUCH_HELP_TEXT}</p>
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((prev) => !prev)}
              className="ui-focus-ring inline-flex min-h-11 w-full cursor-pointer items-center justify-between rounded-control-sm border border-line bg-fill px-3 text-xs font-semibold text-ink transition-colors hover:bg-fill-strong"
            >
              <span>Mer</span>
              <span aria-hidden="true">{moreOpen ? "−" : "+"}</span>
            </button>
            {moreOpen ? (
              <ExaggerationControl
                exaggeration={exaggeration}
                onChangeExaggeration={onChangeExaggeration}
                touchSizing
              />
            ) : null}
          </div>
        ) : (
          <div className="border-t border-line pt-2.5">
            <ExaggerationControl
              exaggeration={exaggeration}
              onChangeExaggeration={onChangeExaggeration}
              touchSizing={false}
            />
          </div>
        )}
      </section>

      {helpOpen ? (
        <section
          role="region"
          aria-label={
            isCoarsePointer
              ? "Hjelp for 3D-navigasjon"
              : "Hurtigtaster for 3D-navigasjon"
          }
          className={joinClasses(
            cardWidthClass,
            "space-y-2.5 rounded-card border border-line bg-surface p-3.5 text-xs text-ink shadow-map-card",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">
              {isCoarsePointer ? "3D med fingre" : "3D-navigasjon & snarveier"}
            </h2>
            <button
              type="button"
              onClick={onCloseHelp}
              aria-label={isCoarsePointer ? "Lukk hjelp" : "Lukk hurtigtaster"}
              className="ui-focus-ring min-h-11 cursor-pointer rounded-control-sm px-2 text-xs font-semibold text-muted transition-colors hover:bg-fill hover:text-ink lg:min-h-8"
            >
              Lukk
            </button>
          </div>

          {isCoarsePointer ? (
            <p className="text-xs leading-relaxed text-ink">{TOUCH_HELP_TEXT}</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Mus / trackpad
                </p>
                <ul className="space-y-1 text-xs text-ink">
                  {MOUSE_SHORTCUTS.map((item) => (
                    <li key={item.keys} className="flex items-start justify-between gap-2">
                      <span className="shrink-0 font-semibold text-ink">{item.keys}</span>
                      <span className="text-right text-muted">{item.description}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 border-t border-line pt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Tastatur
                </p>
                <ul className="space-y-1 text-xs text-ink">
                  {KEYBOARD_SHORTCUTS.map((item) => (
                    <li key={item.keys} className="flex items-start justify-between gap-2">
                      <span className="shrink-0 font-semibold text-ink">{item.keys}</span>
                      <span className="text-right text-muted">{item.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
