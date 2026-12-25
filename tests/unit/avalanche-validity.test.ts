import { describe, expect, it } from "vitest";
import {
  buildForecastCacheControl,
  formatDayLabel,
  formatOsloDateTimeLocal,
  getForecastFreshness,
  isWarningExpired,
} from "@/lib/avalanche/validity";

describe("avalanche validity helpers", () => {
  it("formats local date-time strings in Europe/Oslo for CET and CEST", () => {
    expect(formatOsloDateTimeLocal(new Date("2026-12-23T22:59:59Z"))).toBe(
      "2026-12-23T23:59:59",
    );
    expect(formatOsloDateTimeLocal(new Date("2026-07-01T12:30:15Z"))).toBe(
      "2026-07-01T14:30:15",
    );
  });

  it("evaluates warning expiry for naive Oslo timestamps, date-only values, and explicit offsets", () => {
    expect(
      isWarningExpired("2026-12-23T23:59:59", new Date("2026-12-23T22:59:59Z")),
    ).toBe(false);
    expect(
      isWarningExpired("2026-12-23T23:59:59", new Date("2026-12-23T23:00:00Z")),
    ).toBe(true);
    expect(isWarningExpired("2026-12-23", new Date("2026-12-23T22:59:59Z"))).toBe(false);
    expect(isWarningExpired("2026-12-23", new Date("2026-12-23T23:00:00Z"))).toBe(true);
    expect(isWarningExpired("", new Date("2026-12-23T12:00:00Z"))).toBe(true);
    expect(
      isWarningExpired("2026-12-23T23:59:59+01:00", new Date("2026-12-23T23:00:00Z")),
    ).toBe(true);
  });

  it("classifies forecast freshness as future, current, or expired in Europe/Oslo", () => {
    const day = {
      validFrom: "2026-12-25T00:00:00",
      validTo: "2026-12-25T23:59:59",
    };

    // 2026-12-24T23:59:59 CET
    expect(getForecastFreshness(day, new Date("2026-12-24T22:59:59Z"))).toBe("future");
    // 2026-12-25T00:00:00 CET
    expect(getForecastFreshness(day, new Date("2026-12-24T23:00:00Z"))).toBe("current");
    // 2026-12-25T23:59:59 CET
    expect(getForecastFreshness(day, new Date("2026-12-25T22:59:59Z"))).toBe("current");
    // 2026-12-26T00:00:00 CET
    expect(getForecastFreshness(day, new Date("2026-12-25T23:00:00Z"))).toBe("expired");

    // Summer CEST (UTC+2)
    const summerDay = {
      validFrom: "2026-07-01T00:00:00",
      validTo: "2026-07-01T23:59:59",
    };
    expect(getForecastFreshness(summerDay, new Date("2026-06-30T21:59:59Z"))).toBe(
      "future",
    );
    expect(getForecastFreshness(summerDay, new Date("2026-06-30T22:00:00Z"))).toBe(
      "current",
    );
    expect(getForecastFreshness(summerDay, new Date("2026-07-01T22:00:00Z"))).toBe(
      "expired",
    );
  });

  it("formats day labels by calendar date whether the list starts yesterday, today, or tomorrow", () => {
    const today = "2026-12-25";

    // List starting yesterday
    expect(formatDayLabel("2026-12-24T00:00:00", today)).not.toContain("I dag");
    expect(formatDayLabel("2026-12-24T00:00:00", today)).toContain("24.12");
    expect(formatDayLabel("2026-12-25T00:00:00", today)).toBe("I dag (25.12)");
    expect(formatDayLabel("2026-12-26T00:00:00", today)).toBe("I morgen (26.12)");

    // List starting today
    expect(formatDayLabel("2026-12-25T00:00:00", today)).toBe("I dag (25.12)");
    expect(formatDayLabel("2026-12-26T00:00:00", today)).toBe("I morgen (26.12)");
    expect(formatDayLabel("2026-12-27T00:00:00", today)).not.toContain("I morgen");
    expect(formatDayLabel("2026-12-27T00:00:00", today)).toContain("27.12");

    // List starting tomorrow
    expect(formatDayLabel("2026-12-26T00:00:00", today)).toBe("I morgen (26.12)");
    expect(formatDayLabel("2026-12-27T00:00:00", today)).not.toContain("I dag");
    expect(formatDayLabel("2026-12-27T00:00:00", today)).not.toContain("I morgen");
  });

  it("shortens Cache-Control headers near Oslo midnight so responses expire before rollover", () => {
    // 12:00 CET -> full cache lifetime
    expect(buildForecastCacheControl(new Date("2026-12-23T11:00:00Z"))).toBe(
      "public, max-age=900, s-maxage=1200, stale-while-revalidate=3600",
    );
    // 22:40 CET -> exactly 4800 s left -> full cache lifetime
    expect(buildForecastCacheControl(new Date("2026-12-23T21:40:00Z"))).toBe(
      "public, max-age=900, s-maxage=1200, stale-while-revalidate=3600",
    );
    // 23:30 CET -> 1800 s left -> swr capped at 600 s
    expect(buildForecastCacheControl(new Date("2026-12-23T22:30:00Z"))).toBe(
      "public, max-age=900, s-maxage=1200, stale-while-revalidate=600",
    );
    // 23:55 CET -> 300 s left -> max-age and s-maxage capped at 300 s, swr = 0
    expect(buildForecastCacheControl(new Date("2026-12-23T22:55:00Z"))).toBe(
      "public, max-age=300, s-maxage=300, stale-while-revalidate=0",
    );
    // 0.5 s before midnight -> 0 whole seconds left -> no-store
    expect(buildForecastCacheControl(new Date("2026-12-23T22:59:59.500Z"))).toBe(
      "no-store",
    );
    // Just after midnight -> 00:00:05 CET -> full cache lifetime again
    expect(buildForecastCacheControl(new Date("2026-12-23T23:00:05Z"))).toBe(
      "public, max-age=900, s-maxage=1200, stale-while-revalidate=3600",
    );
  });
});
