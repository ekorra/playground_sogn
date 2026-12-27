export interface UpstreamErrorLogParams {
  readonly route: string;
  readonly upstream: string;
  readonly error: unknown;
  readonly durationMs?: number;
  readonly context?: Readonly<Record<string, string | number | boolean | null | undefined>>;
}

interface UpstreamErrorPayload {
  readonly severity: "ERROR";
  readonly event: "upstream_error";
  readonly message: string;
  readonly route: string;
  readonly upstream: string;
  readonly errorName: string;
  readonly errorMessage: string;
  readonly durationMs?: number;
  readonly context?: Readonly<Record<string, string | number | boolean>>;
}

/**
 * Skriver strukturert én-linjers JSON til stderr slik at Cloud Run indekserer
 * feltene i `jsonPayload` med `severity: "ERROR"`.
 */
export function logUpstreamError(params: UpstreamErrorLogParams): void {
  const errorName =
    params.error instanceof Error ? params.error.name : "UnknownError";
  const errorMessage =
    params.error instanceof Error
      ? params.error.message
      : typeof params.error === "string"
        ? params.error
        : String(params.error);

  const sanitizedContext: Record<string, string | number | boolean> = {};
  if (params.context) {
    for (const [key, value] of Object.entries(params.context)) {
      if (value !== null && value !== undefined) {
        sanitizedContext[key] = value;
      }
    }
  }

  const payload: UpstreamErrorPayload = {
    severity: "ERROR",
    event: "upstream_error",
    message: `Upstream request failed for ${params.route} (${params.upstream}): ${errorName}: ${errorMessage}`,
    route: params.route,
    upstream: params.upstream,
    errorName,
    errorMessage,
    ...(params.durationMs !== undefined ? { durationMs: Math.round(params.durationMs) } : {}),
    ...(Object.keys(sanitizedContext).length > 0 ? { context: sanitizedContext } : {}),
  };

  console.error(JSON.stringify(payload));
}
