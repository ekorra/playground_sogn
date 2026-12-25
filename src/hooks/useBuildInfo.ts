"use client";

import { useEffect, useState } from "react";

export interface BuildInfo {
  readonly version: string;
  readonly commitSha: string | null;
  readonly shortSha: string | null;
  readonly revision: string | null;
}

/**
 * Henter versjons- og byggmetadata diskret fra `/api/health`.
 */
export function useBuildInfo(): BuildInfo | null {
  const [buildInfo, setBuildInfo] = useState<BuildInfo | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const json = (await response.json()) as Partial<Record<keyof BuildInfo, unknown>>;
        if (typeof json.version === "string") {
          setBuildInfo({
            version: json.version,
            commitSha: typeof json.commitSha === "string" ? json.commitSha : null,
            shortSha: typeof json.shortSha === "string" ? json.shortSha : null,
            revision: typeof json.revision === "string" ? json.revision : null,
          });
        }
      })
      .catch(() => {
        // Diskret: ignorer feil ved henting av versjonsmetadata
      });
    return () => controller.abort();
  }, []);

  return buildInfo;
}
