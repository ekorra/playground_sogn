import { afterEach, describe, expect, it, vi } from "vitest";
import { logUpstreamError } from "@/lib/log";

describe("logUpstreamError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("writes single-line structured JSON with ERROR severity to console.error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("Varsom API svarte HTTP 503");
    err.name = "UpstreamHttpError";

    logUpstreamError({
      route: "/api/avalanche/forecast",
      upstream: "varsom",
      error: err,
      durationMs: 10012.7,
      context: { regionId: 3029, skipped: undefined, empty: null },
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const raw = spy.mock.calls[0]?.[0];
    expect(typeof raw).toBe("string");

    const parsed = JSON.parse(raw as string);
    expect(parsed).toEqual({
      severity: "ERROR",
      event: "upstream_error",
      message:
        "Upstream request failed for /api/avalanche/forecast (varsom): UpstreamHttpError: Varsom API svarte HTTP 503",
      route: "/api/avalanche/forecast",
      upstream: "varsom",
      errorName: "UpstreamHttpError",
      errorMessage: "Varsom API svarte HTTP 503",
      durationMs: 10013,
      context: { regionId: 3029 },
    });
  });

  it("handles non-Error values safely and omits empty context", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    logUpstreamError({
      route: "/api/weather",
      upstream: "met_locationforecast",
      error: "timeout",
      context: { empty: null },
    });

    const parsed = JSON.parse(spy.mock.calls[0]?.[0] as string);
    expect(parsed.errorName).toBe("UnknownError");
    expect(parsed.errorMessage).toBe("timeout");
    expect(parsed.context).toBeUndefined();
    expect(parsed.durationMs).toBeUndefined();
  });
});
