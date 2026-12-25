"use client";

import { SENORGE_PORTAL_URL } from "@/config/snow-layers";
import { TERRAIN_DEM_CONFIG } from "@/config/terrain";
import { VEGVESEN_TRAFIKK_URL } from "@/config/vegvesen";

interface MapAttributionProps {
  readonly showTerrainAttribution: boolean;
}

export function MapAttribution({ showTerrainAttribution }: MapAttributionProps) {
  return (
    <div
      aria-label="Kartkilder"
      className="pointer-events-auto fixed bottom-1 right-14 z-10 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] text-slate-300 backdrop-blur"
    >
      Kart: ©{" "}
      <a
        href="https://www.kartverket.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        Kartverket
      </a>
      {" · "}
      <a
        href="https://www.varsom.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        NVE / Varsom
      </a>
      {" · "}
      <a
        href={SENORGE_PORTAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        seNorge
      </a>
      {" · "}
      <a
        href="https://www.regobs.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        Regobs
      </a>
      {" · "}
      <a
        href="https://www.met.no"
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        MET Norway
      </a>
      {" · "}
      <a
        href={VEGVESEN_TRAFIKK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-slate-500 hover:text-sky-300"
      >
        Statens vegvesen
      </a>
      {showTerrainAttribution && (
        <>
          {" · "}
          <a
            href={TERRAIN_DEM_CONFIG.attributionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-slate-500 hover:text-sky-300"
          >
            {TERRAIN_DEM_CONFIG.attribution}
          </a>
        </>
      )}
    </div>
  );
}
