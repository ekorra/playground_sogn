import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

function getTodayOslo(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "12";
  const d = parts.find((p) => p.type === "day")?.value ?? "25";
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map((part) => Number.parseInt(part, 10));
  const next = new Date(Date.UTC(y, m - 1, d + delta));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(
    next.getUTCDate(),
  ).padStart(2, "0")}`;
}

function listDates(from: string, to: string): string[] {
  const out: string[] = [];
  let current = from;
  while (current <= to && out.length < 400) {
    out.push(current);
    current = addDaysIso(current, 1);
  }
  return out;
}

function buildSnowPointPayload(params: {
  lat: number;
  lon: number;
  from: string;
  to: string;
  todayOslo: string;
  allZero?: boolean;
}) {
  const dates = listDates(params.from, params.to);
  const daily = dates.map((date, idx) => {
    const isForecast = date > params.todayOslo;
    if (params.allZero) {
      return { date, snowDepthCm: 0, freshSnowCm: 0, isForecast };
    }
    if (date === addDaysIso(params.todayOslo, -2)) {
      return { date, snowDepthCm: null, freshSnowCm: null, isForecast };
    }
    if (date === params.todayOslo) {
      return { date, snowDepthCm: 88, freshSnowCm: 12, isForecast };
    }
    if (date === addDaysIso(params.todayOslo, 1)) {
      return { date, snowDepthCm: 102, freshSnowCm: 14, isForecast: true };
    }
    return {
      date,
      snowDepthCm: 65 + (idx % 6) * 5,
      freshSnowCm: isForecast ? 8 : idx % 3 === 0 ? 4 : 0,
      isForecast,
    };
  });

  const nonNullDepths = daily
    .map((d) => d.snowDepthCm)
    .filter((v): v is number => v !== null);
  const totalFresh = daily.reduce((sum, d) => sum + (d.freshSnowCm ?? 0), 0);
  const forecastFresh = daily
    .filter((d) => d.isForecast)
    .reduce((sum, d) => sum + (d.freshSnowCm ?? 0), 0);

  return {
    location: {
      lat: params.lat,
      lon: params.lon,
      utm33X: 82000,
      utm33Y: 6815000,
      gridAltitudeM: 1120,
    },
    period: { from: params.from, to: params.to, days: daily.length },
    summary: {
      startSnowDepthCm: nonNullDepths[0] ?? null,
      endSnowDepthCm: nonNullDepths[nonNullDepths.length - 1] ?? null,
      snowDepthChangeCm:
        nonNullDepths.length >= 2
          ? nonNullDepths[nonNullDepths.length - 1] - nonNullDepths[0]
          : null,
      totalFreshSnowCm: totalFresh,
      forecastFreshSnowCm: daily.some((d) => d.isForecast) ? forecastFresh : null,
      maxSnowDepthCm: nonNullDepths.length > 0 ? Math.max(...nonNullDepths) : null,
    },
    daily,
    fetchedAt: "2026-12-25T12:00:00.000Z",
    stale: false,
    attribution: "Snødata: © NVE / seNorge (NLOD)",
  };
}

async function mockBaseRoutes(page: Page) {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/weather**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
}

test("lazy loads snow calls, auto-enables on first UI visit, respects user toggle-off and tema=sno URL without snow", async ({
  page,
}) => {
  const tileRequests: string[] = [];
  const pointRequests: string[] = [];

  await mockBaseRoutes(page);
  await page.route("**/api/tiles/senorge/**", (route) => {
    tileRequests.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG });
  });
  await page.route("**/api/snow/point**", (route) => {
    pointRequests.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByTestId("map-container")).toBeVisible();
  await page.waitForTimeout(250);

  // Zero snow raster tile requests before theme or layer is opened.
  // Only the single DayStrip reference fetch for Rindabotn runs after map load.
  expect(tileRequests).toHaveLength(0);
  expect(pointRequests.length).toBeLessThanOrEqual(1);
  if (pointRequests.length === 1) {
    expect(pointRequests[0]).toContain("lat=61.29176");
    expect(pointRequests[0]).toContain("lon=6.96460");
  }

  // First UI visit to Snø auto-enables snow layer
  await page.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(page).toHaveURL(/tema=sno/);
  await expect(page).toHaveURL(/layers=snow/);

  const snowCheckbox = page.getByRole("checkbox", { name: "Snøkart fra seNorge" });
  await expect(snowCheckbox).toBeChecked();
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeVisible();
  await expect.poll(() => tileRequests.length).toBeGreaterThan(0);

  // Switching theme switches raster tile path to sdfsw
  await page.getByRole("button", { name: "Nysnø per døgn" }).click();
  await expect
    .poll(() => tileRequests.some((url) => url.includes("/api/tiles/senorge/sdfsw/")))
    .toBe(true);

  // Turning snow OFF persists across theme switches (never re-enabled)
  await snowCheckbox.uncheck();
  await expect(page).not.toHaveURL(/layers=snow/);
  await page.getByRole("button", { name: "Skred", exact: true }).click();
  await page.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(snowCheckbox).not.toBeChecked();

  // Direct URL with tema=sno omitting snow respects URL with zero snow raster tile calls
  tileRequests.length = 0;
  pointRequests.length = 0;
  await page.goto("/?tema=sno");
  await expect(snowCheckbox).not.toBeChecked();
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeHidden();
  await page.waitForTimeout(250);
  expect(tileRequests).toHaveLength(0);
  expect(pointRequests.length).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "Skred", exact: true }).click();
  await page.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(snowCheckbox).not.toBeChecked();
  expect(tileRequests).toHaveLength(0);
});

test("renders mixed -9..+6 snow depth, SnowBars keyboard nav without panning map, missing dot, validation alert, playback and table", async ({
  page,
}) => {
  const todayOslo = getTodayOslo();
  const clickedPointPeriods: Array<{ readonly from: string; readonly to: string }> = [];

  await mockBaseRoutes(page);
  await page.route("**/api/tiles/senorge/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    const lat = Number.parseFloat(url.searchParams.get("lat") ?? "61.23");
    const lon = Number.parseFloat(url.searchParams.get("lon") ?? "7.09");
    if (url.searchParams.get("lat") !== "61.29176") {
      clickedPointPeriods.push({ from, to });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        buildSnowPointPayload({ lat, lon, from, to, todayOslo }),
      ),
    });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Snø", exact: true }).click();

  const mapContainer = page.getByTestId("map-container");
  await expect(mapContainer).toBeVisible();
  const box = await mapContainer.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width * 0.55, box!.y + box!.height * 0.45);

  // Unified PointCard snow period: selectedDay-9 .. today+9 (covers DayStrip and default 10d with 1 call)
  const expectedFrom = addDaysIso(todayOslo, -9);
  const expectedTo = addDaysIso(todayOslo, 9);
  await expect
    .poll(() =>
      clickedPointPeriods.some(
        (period) => period.from === expectedFrom && period.to === expectedTo,
      ),
    )
    .toBe(true);
  expect(clickedPointPeriods).toHaveLength(1);

  const snowTheme = page.getByTestId("snow-theme");
  await expect(snowTheme.getByTestId("snow-headline-depth")).toHaveText("88 cm");
  await expect(snowTheme.getByText(/beregnet nysnø/i)).toBeVisible();
  await expect(snowTheme.getByText("Beregnet for ruter på 1 × 1 km.")).toBeVisible();

  const themeText = await snowTheme.innerText();
  expect(themeText).not.toMatch(/\bmålt\b/i);

  // Missing day renders baseline dot (not zero bar)
  const snowBars = snowTheme.getByTestId("snow-bars");
  const missingDate = addDaysIso(todayOslo, -2);
  const missingBar = snowBars.locator(`button[data-date="${missingDate}"]`);
  await expect(missingBar).toHaveAttribute("data-missing", "true");
  await expect(missingBar.getByTestId("snow-bar-missing-dot")).toBeVisible();
  await expect(missingBar).toHaveAttribute("aria-label", /snødybde mangler/);

  // Roving tabindex + ArrowRight updates shared selectedDay/dag= WITHOUT panning map (no lat/lng)
  const todayBar = snowBars.locator(`button[data-date="${todayOslo}"]`);
  await expect(todayBar).toHaveAttribute("tabindex", "0");
  await todayBar.focus();
  await page.keyboard.press("ArrowRight");

  const tomorrowDate = addDaysIso(todayOslo, 1);
  const tomorrowBar = snowBars.locator(`button[data-date="${tomorrowDate}"]`);
  await expect(tomorrowBar).toBeFocused();
  await expect(tomorrowBar).toHaveAttribute("aria-pressed", "true");
  await expect(snowTheme.getByTestId("snow-headline-depth")).toHaveText("102 cm");
  await expect(page).toHaveURL(new RegExp(`dag=${tomorrowDate}`));
  expect(page.url()).not.toMatch(/[?&](lat|lng)=/);

  // Table starts collapsed and expands on click
  const tableToggle = snowTheme.getByRole("button", { name: /Vis dag-for-dag tabell/ });
  await expect(tableToggle).toHaveAttribute("aria-expanded", "false");
  await tableToggle.click();
  await expect(
    snowTheme.getByRole("button", { name: "Skjul dag-for-dag tabell" }),
  ).toHaveAttribute("aria-expanded", "true");

  // Playback toggles aria-pressed and stops on user action
  const playBtn = snowTheme.getByRole("button", { name: "Spill av i kartet" });
  await playBtn.click();
  await expect(snowTheme.getByRole("button", { name: "Pause avspilling i kartet" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await todayBar.click();
  await expect(snowTheme.getByRole("button", { name: "Spill av i kartet" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // Custom dates show fields and surface validateSnowPeriod errors with role="alert"
  await snowTheme.getByRole("button", { name: "Egne datoer" }).click();
  const fromInput = snowTheme.getByLabel("Fra dato");
  const toInput = snowTheme.getByLabel("Til dato");
  await fromInput.fill(addDaysIso(todayOslo, 2));
  await toInput.fill(addDaysIso(todayOslo, -2));
  await expect(snowTheme.getByRole("alert")).toContainText("Fra-dato");
});

test("handles 404 water state without retry and 502 retry recovery", async ({ page }) => {
  const todayOslo = getTodayOslo();
  let mode: "404" | "502-then-ok" = "404";
  let attempts = 0;

  await mockBaseRoutes(page);
  await page.route("**/api/tiles/senorge/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("lat") !== "61.29176") {
      attempts += 1;
    }
    if (mode === "404") {
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          error: "Ingen snødata her. Prøv et punkt på land.",
        }),
      });
    }
    if (attempts === 1) {
      return route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ error: "Feil fra NVE" }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        buildSnowPointPayload({
          lat: 61.23,
          lon: 7.09,
          from: url.searchParams.get("from") ?? addDaysIso(todayOslo, -9),
          to: url.searchParams.get("to") ?? addDaysIso(todayOslo, 6),
          todayOslo,
        }),
      ),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Snø", exact: true }).click();
  const box = await page.getByTestId("map-container").boundingBox();
  await page.mouse.click(box!.x + box!.width * 0.55, box!.y + box!.height * 0.45);

  const snowTheme = page.getByTestId("snow-theme");
  await expect(snowTheme.getByText("Ingen snødata her", { exact: true })).toBeVisible();
  await expect(snowTheme.getByRole("button", { name: "Prøv igjen" })).toBeHidden();

  mode = "502-then-ok";
  attempts = 0;
  await page.mouse.click(box!.x + box!.width * 0.6, box!.y + box!.height * 0.35);
  await expect(snowTheme.getByRole("alert")).toBeVisible();
  await snowTheme.getByRole("button", { name: "Prøv igjen" }).click();
  await expect(snowTheme.getByTestId("snow-headline-depth")).toHaveText("88 cm");
});

test("fits 390x844 mobile half-height sheet with 16px date inputs, >=44px targets and all-zero display", async ({
  page,
}) => {
  const todayOslo = getTodayOslo();

  await mockBaseRoutes(page);
  await page.route("**/api/tiles/senorge/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        buildSnowPointPayload({
          lat: 61.23,
          lon: 7.09,
          from: url.searchParams.get("from") ?? addDaysIso(todayOslo, -9),
          to: url.searchParams.get("to") ?? addDaysIso(todayOslo, 6),
          todayOslo,
          allZero: true,
        }),
      ),
    });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Temaer" }).getByRole("button", { name: "Snø", exact: true }).click();

  const sheet = page.getByTestId("mobile-sheet");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  // No horizontal overflow
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  // Touch target >= 44px on mobile theme selector and play button
  const snowTheme = page.getByTestId("snow-theme");
  for (const btn of [
    snowTheme.getByRole("button", { name: "Snødybde" }),
    snowTheme.getByRole("button", { name: "Nysnø per døgn" }),
    snowTheme.getByRole("button", { name: "Spill av i kartet" }),
    snowTheme.getByRole("button", { name: "Egne datoer" }),
  ]) {
    const btnBox = await btn.boundingBox();
    expect(btnBox).not.toBeNull();
    expect(btnBox!.height).toBeGreaterThanOrEqual(44);
  }

  // Date inputs must be >= 16px on mobile to prevent iOS auto-zoom
  await snowTheme.getByRole("button", { name: "Egne datoer" }).click();
  const fromInputFontSize = await snowTheme
    .getByLabel("Fra dato")
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  expect(fromInputFontSize).toBeGreaterThanOrEqual(16);

  // Pick an unobstructed map canvas point clear of MapLegend, top bar, Kartvalg, 3D and BottomSheet
  const snowCheckbox = snowTheme.getByRole("checkbox", { name: "Snøkart fra seNorge" });
  await expect(snowCheckbox).toBeChecked();
  const canvasPoint = await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="map-container"] canvas');
    const candidates: Array<[number, number]> = [
      [320, 160],
      [340, 140],
      [300, 120],
      [350, 200],
      [195, 340],
      [195, 160],
      [195, 220],
      [300, 220],
      [80, 340],
    ];
    for (const [x, y] of candidates) {
      if (document.elementFromPoint(x, y) === canvas) {
        return { x, y, found: true as const };
      }
    }
    const sample = document.elementFromPoint(320, 160);
    return {
      x: 320,
      y: 160,
      found: false as const,
      tag: sample?.tagName ?? null,
      aria: sample?.getAttribute("aria-label") ?? null,
      cls: sample instanceof HTMLElement ? sample.className : null,
      legendRect: document.querySelector('[aria-label="Tegnforklaring"]')?.getBoundingClientRect().toJSON() ?? null,
      sheetRect: document.querySelector('[data-testid="mobile-sheet"]')?.getBoundingClientRect().toJSON() ?? null,
      canvasRect: canvas?.getBoundingClientRect().toJSON() ?? null,
    };
  });
  expect(canvasPoint.found, JSON.stringify(canvasPoint)).toBe(true);
  await page.mouse.click(canvasPoint.x, canvasPoint.y);

  const pointPanel = page.getByRole("region", { name: "Valgt punkt" });
  await expect(pointPanel).toBeVisible();
  const snowSection = pointPanel.getByRole("region", { name: "Snødybde" });
  const weatherSection = pointPanel.getByRole("region", { name: "Værdetaljer" });
  const avalancheSection = pointPanel.getByRole("region", {
    name: "Skredvarsel for punktet",
  });
  await expect(snowSection.getByText("0 cm").first()).toBeVisible();
  await expect(snowSection.getByText("Ingen beregnet snø i valgt periode.")).toBeVisible();
  await expect(snowSection.getByTestId("snow-bar-missing-dot")).toHaveCount(0);

  // Mobile order per Spec 14: Weather -> Avalanche -> Snow
  const weatherBox = await weatherSection.boundingBox();
  const avalancheBox = await avalancheSection.boundingBox();
  const snowBox = await snowSection.boundingBox();
  expect(weatherBox).not.toBeNull();
  expect(avalancheBox).not.toBeNull();
  expect(snowBox).not.toBeNull();
  expect(weatherBox!.y).toBeLessThan(avalancheBox!.y);
  expect(avalancheBox!.y).toBeLessThan(snowBox!.y);

  // Selected marker remains visible above the half-height sheet on 390x844
  const marker = page.getByTestId("selected-weather-point");
  await expect(marker).toBeVisible();
  const markerBox = await marker.boundingBox();
  const sheetBox = await sheet.boundingBox();
  expect(markerBox).not.toBeNull();
  expect(sheetBox).not.toBeNull();
  expect(markerBox!.y + markerBox!.height).toBeLessThanOrEqual(sheetBox!.y + 2);

  // Verify headline depth + chart stay reachable without horizontal overflow
  const barsBox = await snowSection.getByTestId("snow-bars").boundingBox();
  expect(barsBox).not.toBeNull();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);
});
