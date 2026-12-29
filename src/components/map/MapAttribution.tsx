"use client";

import { SENORGE_PORTAL_URL } from "@/config/snow-layers";
import { TERRAIN_DEM_CONFIG, TERRAIN_HIGH_RES_CONFIG } from "@/config/terrain";
import { VEGVESEN_TRAFIKK_URL } from "@/config/vegvesen";
import { joinClasses } from "@/lib/ui/primitives";

interface MapAttributionProps {
  readonly showTerrainAttribution: boolean;
  readonly showHighResAttribution?: boolean;
  readonly positioning?: "fixed" | "absolute" | "inline";
}

export function MapAttributionLinks({
  showTerrainAttribution,
  showHighResAttribution = false,
}: {
  readonly showTerrainAttribution: boolean;
  readonly showHighResAttribution?: boolean;
}) {
  return (
    <>
      Kart: ©{" "}
      <a
        href="https://www.kartverket.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        Kartverket
      </a>
      {" · "}
      <span>Stedsnavn: © Kartverket</span>
      {" · "}
      <a
        href="https://www.varsom.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        NVE / Varsom
      </a>
      {" · "}
      <a
        href={SENORGE_PORTAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        seNorge
      </a>
      {" · "}
      <a
        href="https://www.regobs.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        Regobs
      </a>
      {" · "}
      <a
        href="https://www.met.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        MET Norway
      </a>
      {" · "}
      <a
        href={VEGVESEN_TRAFIKK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-outline underline-offset-2 hover:text-ink"
      >
        Statens vegvesen
      </a>
      {showHighResAttribution ? (
        <>
          {" · "}
          <a
            href={TERRAIN_HIGH_RES_CONFIG.attributionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-outline underline-offset-2 hover:text-ink"
          >
            {TERRAIN_HIGH_RES_CONFIG.attribution}
          </a>
        </>
      ) : null}
      {showTerrainAttribution ? (
        <>
          {" · "}
          <a
            href={TERRAIN_DEM_CONFIG.attributionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-outline underline-offset-2 hover:text-ink"
          >
            {TERRAIN_DEM_CONFIG.attribution}
          </a>
        </>
      ) : null}
    </>
  );
}

export function MapAttribution({
  showTerrainAttribution,
  showHighResAttribution,
  positioning = "fixed",
}: MapAttributionProps) {
  return (
    <div
      aria-label="Kartkilder"
      className={joinClasses(
        "pointer-events-auto z-10 text-xs leading-relaxed text-muted",
        positioning === "inline"
          ? "w-full rounded-control border border-line bg-fill p-3"
          : "rounded-control-sm border border-line bg-surface/90 px-2.5 py-1 backdrop-blur-sm",
        positioning === "absolute" ? "absolute bottom-2 right-4" : null,
        positioning === "fixed" ? "fixed bottom-1 right-3" : null,
      )}
    >
      <MapAttributionLinks
        showTerrainAttribution={showTerrainAttribution}
        showHighResAttribution={showHighResAttribution}
      />
    </div>
  );
}
