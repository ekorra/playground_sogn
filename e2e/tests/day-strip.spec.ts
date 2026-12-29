import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

// 1x1 RGB(128, 0, 0) PNG decoded as 0 m sea-level elevation in Terrarium DEM format
const TERRARIUM_ZERO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoYGAAAAGEAIH5/mWIAAAAAElFTkSuQmCC",
  "base64",
);

const DISCLAIMER =
  "Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.";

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

function makeForecastFixture(today: string) {
  const day0 = {
    regId: 1001,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 2,
    dangerLevelName: "2 Moderat",
    mainText: "Dagens hovedtekst for Indre Sogn.",
    avalancheDanger: null,
    emergencyWarning: null,
    snowSurface: null,
    currentWeakLayers: null,
    latestAvalancheActivity: null,
    latestObservations: null,
    validFrom: `${today}T00:00:00`,
    validTo: `${today}T23:59:59`,
    publishTime: `${today}T06:00:00`,
    nextWarningTime: `${addDaysIso(today, 1)}T16:00:00`,
    isTendency: false,
    isExpired: false,
    isNotAssessed: false,
    problems: [],
    advices: [],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  };
  const day1 = {
    ...day0,
    regId: 1002,
    dangerLevel: 1,
    dangerLevelName: "1 Liten",
    mainText: "I morgen blir det roligere.",
    validFrom: `${addDaysIso(today, 1)}T00:00:00`,
    validTo: `${addDaysIso(today, 1)}T23:59:59`,
  };
  const day2 = {
    ...day0,
    regId: 1003,
    dangerLevel: 3,
    dangerLevelName: "3 Betydelig",
    mainText: "Betydelig snøskredfare om to dager.",
    validFrom: `${addDaysIso(today, 2)}T00:00:00`,
    validTo: `${addDaysIso(today, 2)}T23:59:59`,
    isTendency: true,
  };
  return {
    regionId: 3029,
    regionName: "Indre Sogn",
    fetchedAt: "2026-12-25T10:00:00.000Z",
    stale: false,
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    attribution: "Varsler fra Snøskredvarslingen i Norge og www.varsom.no",
    disclaimer: DISCLAIMER,
    current: day0,
    days: [day0, day1, day2],
  };
}

function makeSnowPointFixture(params: {
  lat: number;
  lon: number;
  from: string;
  to: string;
  today: string;
}) {
  const dates = listDates(params.from, params.to);
  const daily = dates.map((date) => {
    const offset = Math.round(
      (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${params.today}T00:00:00Z`)) /
        (24 * 60 * 60 * 1000),
    );
    return {
      date,
      snowDepthCm: 60 + offset * 6,
      freshSnowCm: offset === 2 ? 22 : offset === 1 ? 8 : Math.max(0, offset),
      isForecast: date > params.today,
    };
  });

  return {
    location: {
      lat: params.lat,
      lon: params.lon,
      utm33X: 82000,
      utm33Y: 6815000,
      gridAltitudeM: 644,
    },
    period: { from: params.from, to: params.to, days: daily.length },
    summary: {
      startSnowDepthCm: daily[0]?.snowDepthCm ?? null,
      endSnowDepthCm: daily[daily.length - 1]?.snowDepthCm ?? null,
      snowDepthChangeCm: 30,
      totalFreshSnowCm: 42,
      forecastFreshSnowCm: 30,
      maxSnowDepthCm: 114,
    },
    daily,
    fetchedAt: "2026-12-25T10:00:00.000Z",
    stale: false,
    attribution: "Snødata: © NVE / seNorge (NLOD)",
  };
}

function makeSpotsWeatherFixture(today: string) {
  const makeDays = (baseTemp: number, baseWind: number) => [
    {
      date: today,
      temperatureMinC: baseTemp - 1,
      temperatureMaxC: baseTemp,
      windMaxMs: baseWind,
      windMaxDirectionDeg: 180,
      gustMaxMs: null,
      precipitationMm: 0.4,
      symbolCode: "cloudy",
      coverageHours: 24,
    },
    {
      date: addDaysIso(today, 1),
      temperatureMinC: baseTemp - 3,
      temperatureMaxC: baseTemp - 2,
      windMaxMs: baseWind + 2,
      windMaxDirectionDeg: 225,
      gustMaxMs: null,
      precipitationMm: 1.2,
      symbolCode: "lightsnow",
      coverageHours: 24,
    },
    {
      date: addDaysIso(today, 2),
      temperatureMinC: baseTemp - 6,
      temperatureMaxC: baseTemp - 5,
      windMaxMs: baseWind + 5,
      windMaxDirectionDeg: 270,
      gustMaxMs: baseWind + 9,
      precipitationMm: 6.8,
      symbolCode: "heavysnow",
      coverageHours: 24,
    },
  ];

  const spotIds = [
    "hodlekve",
    "rindabotn",
    "togga",
    "storehaugfjellet",
    "anestolen",
    "gunvordalsbreen",
    "frudalshesten",
  ];

  return {
    fetchedAt: "2026-12-25T10:00:00.000Z",
    attribution: "Data fra MET Norway / Yr",
    spots: spotIds.map((spotId, idx) => ({
      spotId,
      status: "ok",
      stale: false,
      days: makeDays(-1 - idx, 3 + idx),
    })),
  };
}

async function mockCommonRoutes(page: Page) {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://tiles.mapterhorn.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/vegvesen/cameras**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        type: "FeatureCollection",
        features: [],
        meta: {
          totalCount: 0,
          availableCount: 0,
          unavailableCount: 0,
          staleCount: 0,
          fetchedAt: "2026-12-25T10:00:00.000Z",
          stale: false,
          bbox: { minLon: 6.45, minLat: 61.05, maxLon: 7.85, maxLat: 61.55 },
          attribution: "Statens vegvesen",
        },
      }),
    }),
  );
  await page.route("**/api/cameras/local**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ count: 0, cameras: [] }),
    }),
  );
}

test("switching day syncs avalanche, snow tile URL date, weather spots, camera banner, and dag= URL", async ({
  page,
}) => {
  const today = getTodayOslo();
  const day2 = addDaysIso(today, 2);
  const day3 = addDaysIso(today, 3);
  const snowTileUrls: string[] = [];

  await mockCommonRoutes(page);
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeForecastFixture(today)),
    }),
  );
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        makeSnowPointFixture({
          lat: Number.parseFloat(url.searchParams.get("lat") ?? "61.29176"),
          lon: Number.parseFloat(url.searchParams.get("lon") ?? "6.9646"),
          from: url.searchParams.get("from") ?? today,
          to: url.searchParams.get("to") ?? addDaysIso(today, 9),
          today,
        }),
      ),
    });
  });
  await page.route("**/api/tiles/senorge/**", (route) => {
    snowTileUrls.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG });
  });
  await page.route("**/api/weather/spots**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeSpotsWeatherFixture(today)),
    }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // No role="tab" exists anywhere in day selector; DayStrip renders caption with Rindabotn + 07-to-07 note
  const strip = page.getByTestId("day-strip");
  await expect(strip).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(strip.getByTestId("day-strip-caption")).toContainText(
    "Faregrad for Indre Sogn. Nysnø ved Rindabotn (cm).",
  );
  await expect(strip.getByTestId("day-strip-caption")).toContainText(
    "kl. 07 denne dagen til kl. 07 neste dag",
  );
  await expect(strip.locator("button")).toHaveCount(10);

  // Initial avalanche day = today (level 2)
  const forecastRegion = page.getByRole("region", { name: "Skredvarsel fra Varsom" });
  await expect(forecastRegion.getByLabel("Faregrad 2: Moderat")).toBeVisible();
  await expect(page.url()).not.toContain("dag=");

  // Switch to day +2 (tendency, danger 3, 22 cm fresh snow)
  const day2Btn = strip.locator(`button[data-date="${day2}"]`);
  await expect(day2Btn.getByTestId("day-strip-fresh-snow")).toHaveText("22");
  await expect(day2Btn).toContainText("22 cm");
  await expect(day2Btn).toHaveAccessibleName(/tendens/);
  await expect(day2Btn).toHaveAccessibleName(/22 cm nysnø/);
  await day2Btn.click();

  await expect(day2Btn).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(new RegExp(`dag=${day2}`));
  await expect(forecastRegion.getByLabel("Faregrad 3: Betydelig")).toBeVisible();
  await expect(forecastRegion.getByText("Betydelig snøskredfare om to dager.")).toBeVisible();

  // Switch to Snø -> no mode buttons or +10 d, tiles use selected day date
  await page.getByRole("button", { name: "Snø", exact: true }).click();
  const snowTheme = page.getByTestId("snow-theme");
  await expect(snowTheme.getByRole("button", { name: "Aggregert snø" })).toHaveCount(0);
  await expect(snowTheme.getByRole("button", { name: "Snø fremover" })).toHaveCount(0);
  await expect(snowTheme.getByRole("button", { name: "+10 d" })).toHaveCount(0);
  await expect
    .poll(() => snowTileUrls.some((url) => url.includes(`/api/tiles/senorge/sd/${day2}/`)))
    .toBe(true);

  // Switch to Vær -> displays forecast for day +2 (Frudalshesten: -12° for day +2)
  await page.getByRole("button", { name: "Vær", exact: true }).click();
  const spotRegion = page.getByRole("region", { name: "Hurtigvalg for skisteder og topper" });
  await expect(spotRegion.getByRole("button").nth(0)).toContainText("Frudalshesten");
  await expect(spotRegion.getByRole("button").nth(0)).toContainText("−12°");

  // Switch to Kamera -> shows live-now banner when non-today is selected
  await page.getByRole("button", { name: "Kamera", exact: true }).click();
  await expect(page.getByText("Kameraene viser nå, ikke valgt dag.")).toBeVisible();

  // Return to Skred and click day +3 -> "Ikke varslet ennå"
  await page.getByRole("button", { name: "Skred", exact: true }).click();
  await strip.locator(`button[data-date="${day3}"]`).click();
  await expect(forecastRegion.getByText("Ikke varslet ennå")).toBeVisible();
  await expect(
    forecastRegion.getByText("Varsom varsler for i dag og to dager frem."),
  ).toBeVisible();

  // Shared link with dag= opens directly on that day; dag=today omits param
  await page.goto(`/?dag=${day2}`);
  await expect(page.getByLabel("Faregrad 3: Betydelig")).toBeVisible();
  await expect(strip.locator(`button[data-date="${day2}"]`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("handles Varsom error, seNorge error, historic banner + Go to today, and 360px 7-day fit", async ({
  page,
}) => {
  const today = getTodayOslo();
  const historicDay = addDaysIso(today, -3);
  let failVarsom = true;
  let failSnow = false;

  await mockCommonRoutes(page);
  await page.route("**/api/avalanche/forecast**", (route) => {
    if (failVarsom) {
      return route.fulfill({ status: 502, contentType: "application/json", body: "{}" });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeForecastFixture(today)),
    });
  });
  await page.route("**/api/snow/point**", (route) => {
    if (failSnow) {
      return route.fulfill({ status: 502, contentType: "application/json", body: "{}" });
    }
    const url = new URL(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        makeSnowPointFixture({
          lat: Number.parseFloat(url.searchParams.get("lat") ?? "61.29176"),
          lon: Number.parseFloat(url.searchParams.get("lon") ?? "6.9646"),
          from: url.searchParams.get("from") ?? today,
          to: url.searchParams.get("to") ?? addDaysIso(today, 9),
          today,
        }),
      ),
    });
  });

  // Varsom down -> "!" on first 3 days while snow still renders
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const strip = page.getByTestId("day-strip");
  await expect(strip.locator("button").nth(0)).toHaveAttribute("data-danger-status", "error");
  await expect(strip.locator("button").nth(1)).toHaveAttribute("data-danger-status", "error");
  await expect(strip.locator("button").nth(2)).toHaveAttribute("data-danger-status", "error");
  await expect(strip.locator("button").nth(3)).toHaveAttribute("data-danger-status", "none");
  await expect(strip.locator(`button[data-date="${addDaysIso(today, 2)}"]`)).toContainText(
    "22 cm",
  );

  // seNorge down -> "–" for snow while Varsom danger renders
  failVarsom = false;
  failSnow = true;
  await page.goto("/");
  await expect(strip.locator("button").nth(0)).toHaveAttribute(
    "data-danger-status",
    "forecast",
  );
  await expect(strip.locator(`button[data-date="${addDaysIso(today, 2)}"]`)).toContainText("–");

  // Historic day via URL -> banner "Viser …" + "Gå til i dag", no strip button pressed
  await page.goto(`/?dag=${historicDay}`);
  const banner = page.getByTestId("historic-day-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Viser ");
  await expect(strip.locator('button[aria-pressed="true"]')).toHaveCount(0);
  await banner.getByRole("button", { name: "Gå til i dag" }).click();
  await expect(banner).toBeHidden();
  await expect(strip.locator(`button[data-date="${today}"]`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(page.url()).not.toContain("dag=");

  // 360px mobile viewport: all 7 first days visible inside viewport with >= 44px height & width
  failSnow = false;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  const mobileStrip = page.getByTestId("day-strip");
  await expect(mobileStrip).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  const buttons = mobileStrip.locator("button");
  await expect(buttons.nth(0)).toContainText("I dag");
  for (let i = 0; i < 7; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    expect(box, `Day ${i} missing bounding box`).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360.5);
  }
});

test("keeps adjacent two-digit snowfall labels separated on desktop and 360-390px mobile", async ({
  page,
}) => {
  const today = getTodayOslo();
  const sampleFreshSnow = [12.5, 19.2, 11.9, 16.2, 8.6, 5.6, 0.7, 14.3, 18.8, 3.2];

  await mockCommonRoutes(page);
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeForecastFixture(today)),
    }),
  );
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    const from = url.searchParams.get("from") ?? today;
    const to = url.searchParams.get("to") ?? addDaysIso(today, 9);
    const dates = listDates(from, to);
    const daily = dates.map((date, idx) => ({
      date,
      snowDepthCm: 60 + idx * 10,
      freshSnowCm: sampleFreshSnow[idx] ?? 0,
      isForecast: date > today,
    }));
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        location: {
          lat: Number.parseFloat(url.searchParams.get("lat") ?? "61.29176"),
          lon: Number.parseFloat(url.searchParams.get("lon") ?? "6.9646"),
          utm33X: 82000,
          utm33Y: 6815000,
          gridAltitudeM: 644,
        },
        period: { from, to, days: daily.length },
        summary: {
          startSnowDepthCm: daily[0]?.snowDepthCm ?? null,
          endSnowDepthCm: daily[daily.length - 1]?.snowDepthCm ?? null,
          snowDepthChangeCm: 90,
          totalFreshSnowCm: 111,
          forecastFreshSnowCm: 98.5,
          maxSnowDepthCm: 150,
        },
        daily,
        fetchedAt: "2026-12-25T10:00:00.000Z",
        stale: false,
        attribution: "Snødata: © NVE / seNorge (NLOD)",
      }),
    });
  });

  const viewports = [
    { width: 1280, height: 800, label: "desktop 1280x800" },
    { width: 390, height: 844, label: "mobile 390x844" },
    { width: 360, height: 640, label: "mobile 360x640" },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/");
    const strip = page.getByTestId("day-strip");
    await expect(strip).toBeVisible();
    await expect(strip.getByTestId("day-strip-caption")).toContainText("(cm)");

    const labels = strip.getByTestId("day-strip-fresh-snow");
    await expect(labels.nth(0)).toHaveText("12,5");
    await expect(labels.nth(1)).toHaveText("19,2");

    const boxes: Array<{ x: number; y: number; width: number; height: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const box = await labels.nth(i).boundingBox();
      expect(box, `${vp.label} day ${i} label missing bounding box`).not.toBeNull();
      boxes.push(box!);
    }

    for (let i = 0; i < 6; i += 1) {
      const gapPx = boxes[i + 1].x - (boxes[i].x + boxes[i].width);
      expect(
        gapPx,
        `${vp.label}: snowfall labels ${i} and ${i + 1} must be separated (gap=${gapPx.toFixed(1)}px)`,
      ).toBeGreaterThanOrEqual(6);
    }
  }
});
