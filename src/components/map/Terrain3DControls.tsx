"use client";

import {
  TERRAIN_EXAGGERATION_OPTIONS,
  TERRAIN_MAX_PITCH,
  TERRAIN_MIN_PITCH,
  TERRAIN_PITCH_PRESETS,
  type NavigationDragMode,
  type TerrainExaggeration,
} from "@/config/terrain";
import { KEYBOARD_SHORTCUT_ITEMS } from "@/lib/map/keyboard-3d";
import { bearingToCompassLabel } from "@/lib/map/terrain-3d";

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
}

const MOUSE_SHORTCUTS = KEYBOARD_SHORTCUT_ITEMS.filter((item) => item.group === "mouse");
const KEYBOARD_SHORTCUTS = KEYBOARD_SHORTCUT_ITEMS.filter(
  (item) => item.group === "keyboard",
);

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
}: Terrain3DControlsProps) {
  const roundedPitch = Math.round(pitch);

  if (!terrain3d) {
    return (
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          aria-pressed={hillshadeEnabled}
          aria-label="Terrengskygge (relieff)"
          title="Vis/skjul terrengskygge for rygger og renner"
          onClick={onToggleHillshade}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            hillshadeEnabled
              ? "border-sky-400 bg-sky-500/25 text-sky-100"
              : "border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800/95"
          }`}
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
          className="rounded-lg border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-xs font-bold tracking-wide text-slate-100 shadow-lg backdrop-blur transition hover:border-sky-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          3D
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex flex-col items-start gap-2">
      {helpOpen && (
        <section
          role="region"
          aria-label="Hurtigtaster for 3D-navigasjon"
          className="w-[min(17.5rem,calc(100vw-4.5rem))] space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-100">
              3D-navigasjon & snarveier
            </h2>
            <button
              type="button"
              onClick={onCloseHelp}
              aria-label="Lukk hurtigtaster"
              className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              Lukk
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Mus / trackpad
            </p>
            <ul className="space-y-1 text-[11px] text-slate-300">
              {MOUSE_SHORTCUTS.map((item) => (
                <li key={item.keys} className="flex items-start justify-between gap-2">
                  <span className="shrink-0 font-mono text-[10px] text-sky-300">
                    {item.keys}
                  </span>
                  <span className="text-right text-slate-300">{item.description}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1 border-t border-slate-800 pt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tastatur
            </p>
            <ul className="space-y-1 text-[11px] text-slate-300">
              {KEYBOARD_SHORTCUTS.map((item) => (
                <li key={item.keys} className="flex items-start justify-between gap-2">
                  <span className="shrink-0 font-mono text-[10px] text-sky-300">
                    {item.keys}
                  </span>
                  <span className="text-right text-slate-300">{item.description}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section
        role="region"
        aria-label="3D-terreng og navigasjon"
        className="w-[min(17.5rem,calc(100vw-4.5rem))] space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3 text-slate-100 shadow-2xl backdrop-blur"
      >
        {/* Topprad: status, kompassretning, ?-hjelp og 2D-knapp */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex rounded border border-sky-400/50 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                3D-terreng
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-300">
              {bearingToCompassLabel(bearing)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-expanded={helpOpen}
              aria-label="Vis hurtigtaster for 3D-navigasjon"
              title="Vis hurtigtaster (?)"
              onClick={onToggleHelp}
              className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                helpOpen
                  ? "border-sky-400 bg-sky-500/25 text-sky-100"
                  : "border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700"
              }`}
            >
              ?
            </button>
            <button
              type="button"
              data-testid="terrain-3d-toggle"
              aria-pressed={true}
              aria-label="Bytt til 2D-kart"
              title="Tilbake til 2D-kart (hurtigtast 3)"
              onClick={onToggleTerrain3D}
              className="rounded-md border border-sky-400/70 bg-sky-500/25 px-2.5 py-1 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              2D
            </button>
          </div>
        </div>

        {/* Venstreklikk-modus for mus / trackpad */}
        <div className="space-y-1">
          <div
            role="group"
            aria-label="Venstreklikk-modus"
            className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-0.5"
          >
            <button
              type="button"
              aria-pressed={dragMode === "pan"}
              onClick={() => onChangeDragMode("pan")}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
                dragMode === "pan"
                  ? "bg-sky-500/25 text-sky-100 shadow-sm"
                  : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200"
              }`}
            >
              Panorer
            </button>
            <button
              type="button"
              aria-pressed={dragMode === "orbit"}
              onClick={() => onChangeDragMode("orbit")}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
                dragMode === "orbit"
                  ? "bg-sky-500/25 text-sky-100 shadow-sm"
                  : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200"
              }`}
            >
              Roter & vipp
            </button>
          </div>
          {dragMode === "orbit" && (
            <p className="text-[10px] text-sky-300/90">
              Dra for å rotere og vippe · Esc for Panorer
            </p>
          )}
        </div>

        {/* Rotasjonsknapper og 360° sveip */}
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            aria-label="Roter 45 grader mot venstre"
            title="Roter -45°"
            onClick={() => onRotateBy(-45)}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-1 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            ⟲ -45°
          </button>
          <button
            type="button"
            aria-label="Pek nord opp"
            title="Nord opp (N)"
            onClick={onResetNorth}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-1 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Nord opp
          </button>
          <button
            type="button"
            aria-label="Roter 45 grader mot høyre"
            title="Roter +45°"
            onClick={() => onRotateBy(45)}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-1 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            ⟳ +45°
          </button>
          <button
            type="button"
            aria-pressed={orbitPlaying}
            aria-label={orbitPlaying ? "Stopp 360-graders sveip" : "Start 360-graders sveip"}
            title="Roter sakte rundt senteret"
            onClick={onToggleOrbitPlaying}
            className={`rounded-md border px-1 py-1 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              orbitPlaying
                ? "border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
                : "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
            }`}
          >
            {orbitPlaying ? "Stopp" : "360°"}
          </button>
        </div>

        {/* Kameravinkel (pitch) */}
        <div className="space-y-1.5 border-t border-slate-800 pt-2">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="terrain-pitch-slider" className="text-slate-400">
              Vinkel
            </label>
            <span className="font-mono text-slate-200">{roundedPitch}°</span>
          </div>
          <input
            id="terrain-pitch-slider"
            type="range"
            min={TERRAIN_MIN_PITCH}
            max={TERRAIN_MAX_PITCH}
            step={1}
            value={roundedPitch}
            aria-label="Kameravinkel (pitch)"
            onChange={(event) => onChangePitch(Number.parseInt(event.target.value, 10))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-sky-400"
          />
          <div className="grid grid-cols-3 gap-1">
            {TERRAIN_PITCH_PRESETS.map((preset) => {
              const isActive = Math.abs(roundedPitch - preset.pitch) <= 2;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectPitchPreset(preset.pitch)}
                  className={`rounded-md border px-1.5 py-1 text-[10px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    isActive
                      ? "border-sky-400 bg-sky-500/20 text-sky-100"
                      : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Høydeoverdrivelse og terrengskygge */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
          <div
            role="group"
            aria-label="Høydeoverdrivelse"
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-950/70 p-0.5"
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
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
                    isSelected
                      ? "bg-sky-500/25 text-sky-100"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={hillshadeEnabled}
            aria-label="Terrengskygge (relieff)"
            title="Vis/skjul terrengskygge for rygger og renner"
            onClick={onToggleHillshade}
            className={`rounded-md border px-2 py-1 text-[10px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              hillshadeEnabled
                ? "border-sky-400 bg-sky-500/20 text-sky-100"
                : "border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Skygge
          </button>
        </div>
      </section>
    </div>
  );
}
