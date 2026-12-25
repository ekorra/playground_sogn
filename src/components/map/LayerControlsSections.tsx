"use client";

import {
  BASEMAP_LAYERS,
  BASEMAP_ORDER,
  OVERLAY_LAYERS,
  OVERLAY_ORDER,
  type BasemapId,
  type OverlayLayerId,
} from "@/config/map-layers";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { StatusNote } from "@/components/ui/StatusNote";
import { SNOW_THEME_META } from "@/config/snow-layers";
import { joinClasses } from "@/lib/ui/primitives";
import type { SnowLayerTheme } from "@/types/snow";

interface AvalancheOverlaySectionProps {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly onToggleLayer: (layerId: OverlayLayerId) => void;
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly onChangeOpacity: (layerId: OverlayLayerId, opacity: number) => void;
}

export function AvalancheOverlaySection({
  activeLayers,
  onToggleLayer,
  steepnessOpacity,
  runoutOpacity,
  onChangeOpacity,
}: AvalancheOverlaySectionProps) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="text-base font-bold text-ink">Vis i kartet</legend>

      {OVERLAY_ORDER.map((layerId) => {
        const layer = OVERLAY_LAYERS[layerId];
        const isActive = activeLayers.includes(layerId);
        const opacity = layerId === "steepness" ? steepnessOpacity : runoutOpacity;

        return (
          <div
            key={layerId}
            className="rounded-control border border-line bg-surface p-2"
          >
            <LayerSwitch
              id={`layer-${layerId}`}
              checked={isActive}
              onChange={() => onToggleLayer(layerId)}
              label={layer.label}
              description={layer.description}
            />

            {isActive ? (
              <div className="mt-2 px-1.5 pb-1">
                <div className="mb-1 flex items-center justify-between text-[13px] text-muted">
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
                  onChange={(e) =>
                    onChangeOpacity(layerId, Number.parseInt(e.target.value, 10))
                  }
                  className="ui-focus-ring h-2 w-full cursor-pointer appearance-none rounded-full bg-fill-strong accent-ink"
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </fieldset>
  );
}

interface FrostStationsSectionProps {
  readonly stationsEnabled: boolean;
  readonly onToggleStations: () => void;
  readonly stationsCount?: number;
  readonly stationsLoading?: boolean;
  readonly stationsConfigured?: boolean | null;
  readonly stationsStale?: boolean;
  readonly stationsError?: string | null;
}

export function FrostStationsSection({
  stationsEnabled,
  onToggleStations,
  stationsCount = 0,
  stationsLoading = false,
  stationsConfigured = null,
  stationsStale = false,
  stationsError = null,
}: FrostStationsSectionProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-base font-bold text-ink">Vær & målestasjoner</legend>

      <div className="rounded-control border border-line bg-surface p-2">
        <LayerSwitch
          id="layer-stations"
          checked={stationsEnabled}
          onChange={() => onToggleStations()}
          label="Værstasjoner (Frost)"
          description="Live temperatur, vind og snødybde fra MET Frost"
        />

        {stationsEnabled && !stationsLoading && stationsConfigured === true ? (
          <p className="mt-1 px-1.5 text-[13px] text-muted">
            {stationsCount} stasjoner funnet i området.
          </p>
        ) : null}

        {stationsEnabled && stationsLoading ? (
          <div className="mt-2 px-1">
            <StatusNote tone="loading">Henter målestasjoner…</StatusNote>
          </div>
        ) : null}

        {stationsEnabled && !stationsLoading && stationsConfigured === false ? (
          <div className="mt-2 px-1">
            <StatusNote tone="unconfigured">
              Frost API er ikke konfigurert i dette miljøet (mangler FROST_CLIENT_ID).
            </StatusNote>
          </div>
        ) : null}

        {stationsEnabled && !stationsLoading && stationsStale ? (
          <div className="mt-2 px-1">
            <StatusNote tone="stale">Viser bufrede stasjonsdata.</StatusNote>
          </div>
        ) : null}

        {stationsEnabled && !stationsLoading && stationsError ? (
          <div className="mt-2 px-1">
            <StatusNote tone="error">{stationsError}</StatusNote>
          </div>
        ) : null}
      </div>
    </fieldset>
  );
}

interface BasemapSectionProps {
  readonly basemap: BasemapId;
  readonly onChangeBasemap: (basemap: BasemapId) => void;
}

export function BasemapSection({ basemap, onChangeBasemap }: BasemapSectionProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-bold text-ink">Bakgrunnskart</legend>
      <div className="grid grid-cols-3 gap-1 rounded-control bg-fill p-1">
        {BASEMAP_ORDER.map((id) => {
          const cfg = BASEMAP_LAYERS[id];
          const selected = basemap === id;
          return (
            <label
              key={id}
              className={joinClasses(
                "relative flex min-h-11 cursor-pointer items-center justify-center rounded-control-sm px-2 py-1.5 text-center text-[13px] font-semibold transition-colors motion-reduce:transition-none has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink lg:min-h-9",
                selected
                  ? "bg-ink text-surface"
                  : "bg-transparent text-ink hover:bg-fill-strong",
              )}
            >
              <input
                type="radio"
                name="basemap"
                value={id}
                checked={selected}
                onChange={() => onChangeBasemap(id)}
                className="sr-only"
              />
              {cfg.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export interface KartvalgLayersProps {
  readonly activeLayers: readonly OverlayLayerId[];
  readonly onToggleOverlayLayer: (layerId: OverlayLayerId) => void;
  readonly steepnessOpacity: number;
  readonly runoutOpacity: number;
  readonly onChangeOverlayOpacity: (layerId: OverlayLayerId, opacity: number) => void;
  readonly snowEnabled: boolean;
  readonly onToggleSnow: () => void;
  readonly snowTheme: SnowLayerTheme;
  readonly snowOpacity: number;
  readonly onChangeSnowOpacity: (opacity: number) => void;
  readonly regobsEnabled: boolean;
  readonly onToggleRegobs: () => void;
  readonly stationsEnabled: boolean;
  readonly onToggleStations: () => void;
  readonly camerasEnabled: boolean;
  readonly onToggleCameras: () => void;
  readonly roadWeatherEnabled: boolean;
  readonly onToggleRoadWeather: () => void;
}

interface AllLayersSectionProps extends KartvalgLayersProps {
  readonly idPrefix: string;
  readonly hillshadeEnabled: boolean;
  readonly onToggleHillshade: () => void;
}

function OpacitySliderRow({
  id,
  label,
  value,
  onChange,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
}) {
  return (
    <div className="px-1.5 pb-2">
      <div className="mb-1 flex items-center justify-between text-[13px] text-muted">
        <label htmlFor={id}>Opasitet</label>
        <span className="font-semibold text-ink">{value} %</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number.parseInt(event.target.value, 10))}
        className="ui-focus-ring h-2 w-full cursor-pointer appearance-none rounded-full bg-fill-strong accent-ink text-base lg:text-xs"
      />
    </div>
  );
}

/**
 * Samlet liste med alle kartlag (Spec 12 / task-026) som deles mellom
 * desktop `MapControls` og mobil `MobileKartvalgPanel`.
 */
export function AllLayersSection({
  idPrefix,
  activeLayers,
  onToggleOverlayLayer,
  steepnessOpacity,
  runoutOpacity,
  onChangeOverlayOpacity,
  snowEnabled,
  onToggleSnow,
  snowTheme,
  snowOpacity,
  onChangeSnowOpacity,
  regobsEnabled,
  onToggleRegobs,
  stationsEnabled,
  onToggleStations,
  camerasEnabled,
  onToggleCameras,
  roadWeatherEnabled,
  onToggleRoadWeather,
  hillshadeEnabled,
  onToggleHillshade,
}: AllLayersSectionProps) {
  const steepnessActive = activeLayers.includes("steepness");
  const runoutActive = activeLayers.includes("runout");

  return (
    <fieldset className="border-t border-line pt-3">
      <legend className="mb-1.5 text-sm font-bold text-ink">Vis i kartet</legend>

      <div className="divide-y divide-line">
        <div>
          <LayerSwitch
            id={`${idPrefix}-snow`}
            checked={snowEnabled}
            onChange={() => onToggleSnow()}
            label="Snøkart"
            accessibleName="Snøkart (seNorge)"
            description={SNOW_THEME_META[snowTheme].label}
          />
          {snowEnabled ? (
            <OpacitySliderRow
              id={`${idPrefix}-snow-opacity`}
              label="Opasitet for snøkart"
              value={snowOpacity}
              onChange={onChangeSnowOpacity}
            />
          ) : null}
        </div>

        <div>
          <LayerSwitch
            id={`${idPrefix}-steepness`}
            checked={steepnessActive}
            onChange={() => onToggleOverlayLayer("steepness")}
            label="Bratthet over 27°"
            accessibleName={OVERLAY_LAYERS.steepness.label}
          />
          {steepnessActive ? (
            <OpacitySliderRow
              id={`${idPrefix}-steepness-opacity`}
              label={`Opasitet for ${OVERLAY_LAYERS.steepness.label}`}
              value={steepnessOpacity}
              onChange={(value) => onChangeOverlayOpacity("steepness", value)}
            />
          ) : null}
        </div>

        <div>
          <LayerSwitch
            id={`${idPrefix}-runout`}
            checked={runoutActive}
            onChange={() => onToggleOverlayLayer("runout")}
            label="Utløpssoner"
            accessibleName={OVERLAY_LAYERS.runout.label}
          />
          {runoutActive ? (
            <OpacitySliderRow
              id={`${idPrefix}-runout-opacity`}
              label={`Opasitet for ${OVERLAY_LAYERS.runout.label}`}
              value={runoutOpacity}
              onChange={(value) => onChangeOverlayOpacity("runout", value)}
            />
          ) : null}
        </div>

        <LayerSwitch
          id={`${idPrefix}-regobs`}
          checked={regobsEnabled}
          onChange={() => onToggleRegobs()}
          label="Observasjoner fra Regobs"
          accessibleName="Regobs-observasjoner"
        />

        <LayerSwitch
          id={`${idPrefix}-stations`}
          checked={stationsEnabled}
          onChange={() => onToggleStations()}
          label="Værstasjoner"
          accessibleName="Værstasjoner (Frost)"
        />

        <LayerSwitch
          id={`${idPrefix}-cameras`}
          checked={camerasEnabled}
          onChange={() => onToggleCameras()}
          label="Kameraer"
          accessibleName="Webkameraer"
        />

        <LayerSwitch
          id={`${idPrefix}-roadweather`}
          checked={roadWeatherEnabled}
          onChange={() => onToggleRoadWeather()}
          label="Vegvær"
          accessibleName="Vegværstasjoner"
        />

        <LayerSwitch
          id={`${idPrefix}-hillshade`}
          checked={hillshadeEnabled}
          onChange={() => onToggleHillshade()}
          label="Terrengskygge"
          accessibleName="Terrengskygge (relieff)"
          description="Relieff for rygger og renner"
        />
      </div>
    </fieldset>
  );
}
