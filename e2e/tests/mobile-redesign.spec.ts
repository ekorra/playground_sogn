import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so map/camera mocks stay deterministic offline and in CI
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
const VEGVESEN_ATTRIBUTION =
  "Inneholder data under norsk lisens for offentlige data (NLOD) tilgjengeliggjort av Statens vegvesen";
const SOGNDAL_BBOX = {
  minLon: 6.45,
  minLat: 61.05,
  maxLon: 7.85,
  maxLat: 61.55,
};
const SPOT_IDS = [
  "gunvordalsbreen",
  "frudalshesten",
  "togga",
  "storehaugfjellet",
  "rindabotn",
  "hodlekve",
  "anestolen",
] as const;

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

const TODAY_OSLO = getTodayOslo();
const TOMORROW_OSLO = addDaysIso(TODAY_OSLO, 1);
const DAY2_OSLO = addDaysIso(TODAY_OSLO, 2);

function makeForecastFixture() {
  const day0 = {
    regId: 474918,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 2,
    dangerLevelName: "2 Moderat",
    mainText: "Moderat snøskredfare i Indre Sogn. Følg med på fokksnøflak i leheng.",
    avalancheDanger: "En skiløper kan løse ut middels store skred i bratt terreng.",
    emergencyWarning: null,
    snowSurface: "Fersk fokksnø over kantkorn.",
    currentWeakLayers: "Kantkornet snø under skarelag.",
    latestAvalancheActivity: null,
    latestObservations: null,
    validFrom: `${TODAY_OSLO}T00:00:00`,
    validTo: `${TODAY_OSLO}T23:59:59`,
    publishTime: `${TODAY_OSLO}T06:00:00`,
    nextWarningTime: `${TOMORROW_OSLO}T16:00:00`,
    isTendency: false,
    isExpired: false,
    isNotAssessed: false,
    problems: [
      {
        id: 1,
        problemTypeId: 30,
        problemTypeName: "Vedvarende svakt lag (flakskred)",
        avalancheExtName: "Tørre flakskred",
        causeName: "Kantkornet snø under skarelag",
        probabilityName: "Mulig",
        triggerSensitivityName: "Lett å løse ut",
        destructiveSizeId: 2,
        destructiveSizeName: "2 - Middels",
        propagationName: "Noen bratte heng",
        validExpositions: ["N", "NØ", "NV"],
        exposedHeight: {
          fill: 1,
          height1M: 1100,
          height2M: 1100,
          label: "Over 1100 moh",
        },
        summaryText: "Du kan løse ut skred i noen bratte heng.",
        dangerLevel: 2,
      },
    ],
    advices: [
      {
        id: 0,
        text: "Unngå terreng brattere enn 30 grader.",
      },
    ],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  };

  const day1 = {
    ...day0,
    regId: 474919,
    dangerLevel: 1,
    dangerLevelName: "1 Liten",
    mainText: "I morgen blir det roligere skredforhold.",
    validFrom: `${TOMORROW_OSLO}T00:00:00`,
    validTo: `${TOMORROW_OSLO}T23:59:59`,
    problems: [],
  };

  const day2 = {
    ...day0,
    regId: 474920,
    dangerLevel: 3,
    dangerLevelName: "3 Betydelig",
    mainText: "Tendens til betydelig fare om to dager.",
    validFrom: `${DAY2_OSLO}T00:00:00`,
    validTo: `${DAY2_OSLO}T23:59:59`,
    isTendency: true,
    problems: [],
  };

  return {
    regionId: 3029,
    regionName: "Indre Sogn",
    fetchedAt: `${TODAY_OSLO}T07:00:00.000Z`,
    stale: false,
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    attribution: "Varsler fra Snøskredvarslingen i Norge og www.varsom.no",
    disclaimer: DISCLAIMER,
    current: day0,
    days: [day0, day1, day2],
  };
}

function makeSnowResponse(url: URL) {
  const lat = Number(url.searchParams.get("lat") ?? "61.29176");
  const lon = Number(url.searchParams.get("lon") ?? "6.9646");
  const from = url.searchParams.get("from") ?? addDaysIso(TODAY_OSLO, -9);
  const to = url.searchParams.get("to") ?? addDaysIso(TODAY_OSLO, 9);
  const daily = listDates(from, to).map((date) => {
    const offset = Math.round(
      (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${TODAY_OSLO}T00:00:00Z`)) /
        (24 * 60 * 60 * 1000),
    );
    return {
      date,
      snowDepthCm: 64 + offset * 4,
      freshSnowCm: offset === 2 ? 22 : offset === 1 ? 8 : Math.max(0, offset),
      isForecast: date > TODAY_OSLO,
    };
  });

  return {
    location: {
      lat,
      lon,
      utm33X: 82000,
      utm33Y: 6815000,
      gridAltitudeM: 644,
    },
    period: { from, to, days: daily.length },
    summary: {
      startSnowDepthCm: daily[0]?.snowDepthCm ?? null,
      endSnowDepthCm: daily[daily.length - 1]?.snowDepthCm ?? null,
      snowDepthChangeCm: 28,
      totalFreshSnowCm: 36,
      forecastFreshSnowCm: 30,
      maxSnowDepthCm: 100,
    },
    daily,
    fetchedAt: `${TODAY_OSLO}T07:00:00.000Z`,
    stale: false,
    attribution: "NVE seNorge (GTS)",
  };
}

function makeWeatherResponse(url: URL) {
  const lat = Number(url.searchParams.get("lat") ?? "61.33508");
  const lon = Number(url.searchParams.get("lon") ?? "6.89296");
  const rawAlt = url.searchParams.get("altitude");
  const hasAlt = rawAlt !== null && rawAlt.trim() !== "";
  const elevationM = hasAlt ? Number(rawAlt) : 1203;
  const label = url.searchParams.get("label");

  const entry = {
    time: `${TODAY_OSLO}T12:00:00Z`,
    temperatureC: -5.4,
    windSpeedMs: 6.2,
    windDirectionDeg: 270,
    windGustMs: 9.8,
    precipitation1hMm: 0.4,
    precipitation6hMm: 1.5,
    symbolCode: "lightsnow",
  };

  return {
    location: {
      lat,
      lon,
      elevationM,
      elevationSource: hasAlt ? "provided" : "kartverket",
      label,
    },
    current: entry,
    hourly: [entry],
    days: [TODAY_OSLO, TOMORROW_OSLO, DAY2_OSLO].map((date, idx) => ({
      date,
      stepHours: idx === 0 ? 1 : 6,
      summary: {
        date,
        temperatureMinC: -7 + idx,
        temperatureMaxC: -3 + idx,
        windMaxMs: 6.2 + idx,
        windMaxDirectionDeg: 270,
        gustMaxMs: idx === 0 ? 9.8 : null,
        precipitationMm: 1.5,
        symbolCode: "lightsnow",
        coverageHours: 24,
      },
      entries: [{ ...entry, time: `${date}T12:00:00Z` }],
    })),
    updatedAt: `${TODAY_OSLO}T11:30:00Z`,
    fetchedAt: `${TODAY_OSLO}T12:00:00.000Z`,
    stale: false,
    attribution: hasAlt
      ? "Data fra MET Norway / Yr"
      : "Data fra MET Norway / Yr · Høyde: © Kartverket",
  };
}

const SPOTS_WEATHER_FIXTURE = {
  fetchedAt: `${TODAY_OSLO}T12:00:00.000Z`,
  attribution: "Data fra MET Norway / Yr",
  spots: SPOT_IDS.map((spotId, index) => ({
    spotId,
    status: "ok",
    stale: false,
    days: [TODAY_OSLO, TOMORROW_OSLO, DAY2_OSLO].map((date) => ({
      date,
      temperatureMinC: -6 + index * 0.5,
      temperatureMaxC: -3 + index * 0.5,
      windMaxMs: 4.5 + index * 0.4,
      windMaxDirectionDeg: 225,
      gustMaxMs: index % 2 === 0 ? 8.2 : null,
      precipitationMm: 0.6,
      symbolCode: index % 2 === 0 ? "lightsnow" : "cloudy",
      coverageHours: 24,
    })),
  })),
};

const CAMERAS_FIXTURE = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "1429050_1",
      geometry: { type: "Point", coordinates: [7.097, 61.229] },
      properties: {
        id: "1429050_1",
        name: "Sogndalsfjøra",
        provider: "vegvesen",
        lat: 61.229,
        lon: 7.097,
        elevationM: null,
        orientation: "Kaupanger",
        roadNumber: "R5",
        roadLabel: "Rv 5",
        imageUrl: "https://kamera.atlas.vegvesen.no/api/images/1429050_1",
        pageUrl: "https://www.vegvesen.no/trafikk/",
        updatedAt: `${TODAY_OSLO}T11:52:00.000Z`,
        publicationTime: `${TODAY_OSLO}T11:52:00.000Z`,
        status: "available",
        rawAvailability: "videoOrImagesAvailable",
        freshness: "fresh",
        ageMinutes: 8,
        attribution: VEGVESEN_ATTRIBUTION,
        embedAllowed: true,
      },
    },
  ],
  meta: {
    totalCount: 1,
    availableCount: 1,
    unavailableCount: 0,
    staleCount: 0,
    fetchedAt: `${TODAY_OSLO}T12:00:00.000Z`,
    stale: false,
    bbox: SOGNDAL_BBOX,
    attribution: VEGVESEN_ATTRIBUTION,
  },
};

async function mockAllRoutes(page: Page) {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/senorge/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://tiles.mapterhorn.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("https://kamera.atlas.vegvesen.no/api/images/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeForecastFixture()),
    }),
  );
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeSnowResponse(new URL(route.request().url()))),
    }),
  );
  await page.route("**/api/weather/spots**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(SPOTS_WEATHER_FIXTURE),
    }),
  );
  await page.route("**/api/weather?**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeWeatherResponse(new URL(route.request().url()))),
    }),
  );
  await page.route("**/api/vegvesen/cameras**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(CAMERAS_FIXTURE),
    }),
  );
  await page.route("**/api/cameras/local**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ count: 0, cameras: [] }),
    }),
  );
  await page.route("**/api/vegvesen/weather**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        type: "FeatureCollection",
        features: [],
        meta: {
          totalCount: 0,
          freshCount: 0,
          staleCount: 0,
          fetchedAt: `${TODAY_OSLO}T12:00:00.000Z`,
          stale: false,
          bbox: SOGNDAL_BBOX,
          attribution: VEGVESEN_ATTRIBUTION,
        },
      }),
    }),
  );
  await page.route("**/api/places**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        query: "Togga",
        results: [
          {
            id: "spot:togga",
            name: "Togga",
            type: "Fjell",
            municipality: "Sogndal",
            lat: 61.33508,
            lon: 6.89296,
            elevationM: 1203,
          },
        ],
        stale: false,
        attribution: "Stedsnavn: © Kartverket",
      }),
    }),
  );
}

async function waitForTransitionsToSettle(page: Page) {
  await page.evaluate(async () => {
    // Allow React commit and style recalc to start any CSS transitions on this frame.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    const finiteAnimations = document.getAnimations({ subtree: true }).filter((anim) => {
      const endTime = anim.effect?.getComputedTiming().endTime;
      return typeof endTime === "number" && Number.isFinite(endTime);
    });
    await Promise.all(finiteAnimations.map((anim) => anim.finished.catch(() => undefined)));
  });
}

async function expectNoWcagViolations(page: Page, contextLabel: string) {
  await waitForTransitionsToSettle(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const formatted = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.slice(0, 5).map((node) => ({
      target: node.target.join(" "),
      summary: node.failureSummary ?? "",
    })),
  }));
  expect(formatted, `WCAG 2.2 AA axe violations (${contextLabel})`).toEqual([]);
}

test("Pixel 7: themes, sheet heights, DayStrip, layer toggles, and WCAG 2.2 AA axe checks", async ({
  page,
}) => {
  await mockAllRoutes(page);
  await page.goto("/");

  const sheet = page.getByTestId("mobile-sheet");
  const handle = page.getByTestId("sheet-handle");
  const nav = page.getByRole("navigation", { name: "Temaer" });
  const dayStrip = page.getByRole("group", { name: "Velg dag" });

  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");
  await expect(dayStrip).toBeVisible();
  await expect(page.getByText(/Nysnø ved Rindabotn/)).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  // Initial Skred view in low sheet height
  await expectNoWcagViolations(page, "Pixel 7 Skred low");

  // DayStrip switches shared day across URL and avalanche forecast
  const dayButtons = dayStrip.getByRole("button");
  await dayButtons.nth(1).click();
  await expect(page).toHaveURL(new RegExp(`dag=${TOMORROW_OSLO}`));

  // Expand bottom sheet: low -> half -> full
  await handle.click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");
  await expect(page.getByText("I morgen blir det roligere skredforhold.")).toBeVisible();
  await expectNoWcagViolations(page, "Pixel 7 Skred half");

  await handle.click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "full");
  await expectNoWcagViolations(page, "Pixel 7 Skred full");

  // Collapse back to half and toggle steepness layer on/off
  await handle.click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");
  await handle.click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  const steepnessCheckbox = page.getByRole("checkbox", { name: /Bratthetskart/ });
  await steepnessCheckbox.check();
  await expect(page).toHaveURL(/layers=steepness/);
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeVisible();
  await steepnessCheckbox.uncheck();
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeHidden();

  // Snø theme
  await nav.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Snø", exact: true })).toBeVisible();
  await expectNoWcagViolations(page, "Pixel 7 Snø");

  // Vær theme
  await nav.getByRole("button", { name: "Vær", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Hurtigvalg for skisteder og topper" }),
  ).toBeVisible();
  await expectNoWcagViolations(page, "Pixel 7 Vær");

  // Kamera theme
  await nav.getByRole("button", { name: "Kamera", exact: true }).click();
  await expect(page.getByRole("region", { name: "Kameraer og vegvær" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Sogndalsfjøra.*Kaupanger/ })).toBeVisible();
  await expectNoWcagViolations(page, "Pixel 7 Kamera");
});

test("Pixel 7: PlaceSearch overlay, MyLocation button, unified PointCard, map tap, and fullscreen CameraModal", async ({
  page,
}) => {
  await mockAllRoutes(page);
  await page.goto("/");

  const sheet = page.getByTestId("mobile-sheet");
  const nav = page.getByRole("navigation", { name: "Temaer" });
  const myLocationBtn = page.getByTestId("my-location-toggle");

  // MyLocation button meets >= 44x44px touch target requirement
  await expect(myLocationBtn).toBeVisible();
  const locBox = await myLocationBtn.boundingBox();
  expect(locBox).not.toBeNull();
  expect(locBox!.width).toBeGreaterThanOrEqual(44);
  expect(locBox!.height).toBeGreaterThanOrEqual(44);

  // PlaceSearch fullscreen mobile overlay -> select Togga -> unified PointCard
  const mobileSearchBtn = page.getByRole("button", { name: "Søk etter topp eller sted" });
  await mobileSearchBtn.click();
  const searchDialog = page.getByRole("dialog", { name: "Stedssøk" });
  await expect(searchDialog).toBeVisible();
  const input = searchDialog.getByRole("combobox");
  await input.fill("Togga");
  const option = searchDialog.getByRole("option", { name: /Togga/ }).first();
  await expect(option).toBeVisible();
  await option.click();
  await expect(searchDialog).toBeHidden();

  const pointCard = page.getByRole("region", { name: "Valgt punkt" });
  await expect(pointCard).toBeVisible();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");
  await expect(pointCard.locator("header")).toContainText("Togga");
  await expect(pointCard.locator("header")).toContainText("1203 moh.");
  await expect(pointCard.getByRole("region", { name: "Værdetaljer" })).toBeVisible();

  const marker = page.getByTestId("selected-weather-point");
  await expect(marker).toBeVisible();
  await waitForTransitionsToSettle(page);
  const viewportWidth = page.viewportSize()?.width ?? 412;
  await expect
    .poll(
      async () => {
        const markerBox = await marker.boundingBox();
        const sheetBox = await sheet.boundingBox();
        const searchBox = await mobileSearchBtn.boundingBox();
        if (!markerBox || !sheetBox || !searchBox) return false;
        const centerY = markerBox.y + markerBox.height / 2;
        const searchBottom = searchBox.y + searchBox.height;
        const visibleMidY = (72 + sheetBox.y) / 2;
        return (
          markerBox.x >= 0 &&
          markerBox.x + markerBox.width <= viewportWidth &&
          markerBox.y >= searchBottom &&
          markerBox.y + markerBox.height <= sheetBox.y &&
          Math.abs(centerY - visibleMidY) < 40
        );
      },
      { timeout: 5000, message: "Togga marker must settle centered above the half BottomSheet" },
    )
    .toBe(true);

  const cardText = (await pointCard.textContent()) ?? "";
  expect(cardText.toLowerCase()).not.toMatch(/trygt|lav risiko|greit/);
  await expectNoWcagViolations(page, "Pixel 7 PointCard");

  // Closing PointCard returns to low height
  await pointCard.getByRole("button", { name: "Lukk valgt punkt" }).click();
  await expect(pointCard).toBeHidden();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");

  // Tapping open map opens unified PointCard
  const mapCanvas = page.locator('[data-testid="map-container"] canvas');
  const mapBox = await mapCanvas.boundingBox();
  expect(mapBox).not.toBeNull();
  await page.mouse.click(mapBox!.x + mapBox!.width * 0.4, mapBox!.y + mapBox!.height * 0.35);
  await expect(pointCard).toBeVisible();
  await pointCard.getByRole("button", { name: "Lukk valgt punkt" }).click();
  await expect(pointCard).toBeHidden();

  // Fullscreen CameraModal + axe scan
  await nav.getByRole("button", { name: "Kamera", exact: true }).click();
  await page.getByRole("button", { name: /Sogndalsfjøra.*Kaupanger/ }).click();
  const modal = page.getByRole("dialog", { name: "Vegkamera" });
  await expect(modal).toBeVisible();
  const closeBtn = modal.getByRole("button", { name: "Lukk kamera" });
  const closeBox = await closeBtn.boundingBox();
  expect(closeBox).not.toBeNull();
  expect(closeBox!.width).toBeGreaterThanOrEqual(48);
  expect(closeBox!.height).toBeGreaterThanOrEqual(48);
  await expectNoWcagViolations(page, "Pixel 7 CameraModal");

  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
});
