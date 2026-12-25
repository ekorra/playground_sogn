import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

function makeForecastFixture(options: {
  lat: number;
  lon: number;
  elevationM: number;
  elevationSource: "provided" | "kartverket";
  label: string | null;
}) {
  // Utelater med vilje `days[]` for å verifisere bakoverkompatibilitet i PointWeather.
  return {
    location: {
      lat: options.lat,
      lon: options.lon,
      elevationM: options.elevationM,
      elevationSource: options.elevationSource,
      label: options.label,
    },
    current: {
      time: "2026-12-23T12:00:00Z",
      temperatureC: -4.2,
      windSpeedMs: 5.1,
      windDirectionDeg: 225,
      windGustMs: 9.0,
      precipitation1hMm: 0.6,
      precipitation6hMm: 2.1,
      symbolCode: "lightsnow",
    },
    hourly: [
      {
        time: "2026-12-23T12:00:00Z",
        temperatureC: -4.2,
        windSpeedMs: 5.1,
        windDirectionDeg: 225,
        windGustMs: 9.0,
        precipitation1hMm: 0.6,
        precipitation6hMm: 2.1,
        symbolCode: "lightsnow",
      },
      {
        time: "2026-12-23T13:00:00Z",
        temperatureC: -4.8,
        windSpeedMs: 5.5,
        windDirectionDeg: 225,
        windGustMs: 7.5, // diff 2.0 < 3 -> kast skal skjules
        precipitation1hMm: 0.8,
        precipitation6hMm: null,
        symbolCode: "snow",
      },
    ],
    updatedAt: "2026-12-23T11:30:00Z",
    fetchedAt: "2026-12-23T12:00:00.000Z",
    stale: false,
    attribution:
      options.elevationSource === "kartverket"
        ? "Data fra MET Norway / Yr · Høyde: © Kartverket"
        : "Data fra MET Norway / Yr",
  };
}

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

const TODAY_OSLO = getTodayOslo();

const SPOTS_WEATHER_FIXTURE = {
  fetchedAt: "2026-12-23T12:00:00.000Z",
  attribution: "Data fra MET Norway / Yr",
  spots: [
    {
      spotId: "hodlekve",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: -1.8,
          temperatureMaxC: -1.2,
          windMaxMs: 3.5,
          windMaxDirectionDeg: 225,
          gustMaxMs: null,
          precipitationMm: 0.5,
          symbolCode: "lightsnow",
          coverageHours: 24,
        },
      ],
    },
    {
      spotId: "rindabotn",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: -2.0,
          temperatureMaxC: -0.04, // skal rundes til 0°, aldri −0°
          windMaxMs: 4.0,
          windMaxDirectionDeg: 180,
          gustMaxMs: 6.2,
          precipitationMm: 0.2,
          symbolCode: "cloudy",
          coverageHours: 24,
        },
      ],
    },
    {
      spotId: "togga",
      status: "error",
      stale: false,
      days: [],
      error: "Kunne ikke hente værvarsel for dette stedet.",
    },
    {
      spotId: "storehaugfjellet",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: -4.2,
          temperatureMaxC: -2.1,
          windMaxMs: 6.0,
          windMaxDirectionDeg: 270,
          gustMaxMs: 10.1,
          precipitationMm: 1.4,
          symbolCode: "snow",
          coverageHours: 24,
        },
      ],
    },
    {
      spotId: "anestolen",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: 0.2,
          temperatureMaxC: 1.8,
          windMaxMs: 2.4,
          windMaxDirectionDeg: 135,
          gustMaxMs: 4.0,
          precipitationMm: 0,
          symbolCode: "partlycloudy_day",
          coverageHours: 24,
        },
      ],
    },
    {
      spotId: "gunvordalsbreen",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: -6.5,
          temperatureMaxC: -4.8,
          windMaxMs: 9.2,
          windMaxDirectionDeg: 270,
          gustMaxMs: 11.5, // diff 2.3 < 3 -> ingen kasttekst
          precipitationMm: 2.2,
          symbolCode: "heavysnow",
          coverageHours: 24,
        },
      ],
    },
    {
      spotId: "frudalshesten",
      status: "ok",
      stale: false,
      days: [
        {
          date: TODAY_OSLO,
          temperatureMinC: -7.2,
          temperatureMaxC: -5.4,
          windMaxMs: 11.0,
          windMaxDirectionDeg: 270,
          gustMaxMs: 16.2, // diff 5.2 >= 3 -> vis kast
          precipitationMm: 3.1,
          symbolCode: "fog",
          coverageHours: 24,
        },
      ],
    },
  ],
};

const STATIONS_FIXTURE = {
  bbox: { minLon: 6.45, minLat: 61.05, maxLon: 7.85, maxLat: 61.55 },
  configured: true,
  stale: false,
  fetchedAt: "2026-12-23T12:00:00.000Z",
  attribution: "Måledata fra MET Norway Frost API",
  stations: [
    {
      id: "SN55820",
      name: "SOGNDAL LUFTHAVN",
      lat: 61.285,
      lon: 7.01,
      elevationM: 498,
      observedAt: "2026-12-23T11:00:00.000Z",
      temperatureC: -2.4,
      windSpeedMs: 6.2,
      windDirectionDeg: 210,
      windGustMs: 10.5,
      snowDepthCm: 85,
      precipitation1hMm: 0.3,
    },
  ],
};

test("lazy-loads spots comparison, handles partial spot error, selects ski spot, clicks map, and toggles Frost stations list", async ({
  page,
}) => {
  const spotsRequests: string[] = [];
  const stationRequests: string[] = [];

  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/weather**", (route) => {
    const reqUrl = new URL(route.request().url());
    const lat = Number(reqUrl.searchParams.get("lat") ?? "61.285");
    const lon = Number(reqUrl.searchParams.get("lon") ?? "6.993");
    const rawAlt = reqUrl.searchParams.get("altitude");
    const label = reqUrl.searchParams.get("label");

    const payload = makeForecastFixture({
      lat,
      lon,
      elevationM: rawAlt ? Number.parseInt(rawAlt, 10) : 842,
      elevationSource: rawAlt ? "provided" : "kartverket",
      label,
    });

    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });
  // Registreres etter **/api/weather** så Playwright treffer spots-endepunktet først
  await page.route("**/api/weather/spots**", (route) => {
    spotsRequests.push(route.request().url());
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(SPOTS_WEATHER_FIXTURE),
    });
  });
  await page.route("**/api/stations**", (route) => {
    stationRequests.push(route.request().url());
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(STATIONS_FIXTURE),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // Lazy fetch: ingen kall til /api/weather/spots eller /api/stations før Vær-temaet åpnes
  expect(spotsRequests).toHaveLength(0);
  expect(stationRequests).toHaveLength(0);

  // Open Vær theme in desktop shell
  const spotsResponse = page.waitForResponse("**/api/weather/spots");
  await page.getByRole("button", { name: "Vær", exact: true }).click();
  await spotsResponse;
  await expect(page).toHaveURL(/tema=vaer/);
  expect(spotsRequests).toHaveLength(1);

  // Stations and road weather layers start OFF
  const stationsCheckbox = page.getByRole("checkbox", { name: /Værstasjoner \(Frost\)/ });
  await expect(stationsCheckbox).not.toBeChecked();
  const roadWeatherCheckbox = page.getByRole("checkbox", { name: /Vegvær/ });
  await expect(roadWeatherCheckbox).not.toBeChecked();
  expect(stationRequests).toHaveLength(0);

  // Spot list is sorted highest elevation first, clearly labeled "Varsel fra MET",
  // tolerates single-spot error, rounds -0.04 to 0°, and respects 3 m/s gust threshold
  const spotRegion = page.getByRole("region", {
    name: "Hurtigvalg for skisteder og topper",
  });
  await expect(spotRegion).toBeVisible();
  await expect(spotRegion.getByText("Varsel fra MET")).toBeVisible();

  const spotButtons = spotRegion.getByRole("button");
  await expect(spotButtons).toHaveCount(7);
  await expect(spotButtons.nth(0)).toContainText("Frudalshesten");
  await expect(spotButtons.nth(0)).toContainText("kast 16");
  await expect(spotButtons.nth(1)).toContainText("Gunvordalsbreen");
  await expect(spotButtons.nth(1)).not.toContainText("kast");
  await expect(spotButtons.nth(2)).toContainText("Togga");
  await expect(spotButtons.nth(2)).toContainText("Ikke tilgjengelig");
  await expect(spotButtons.nth(3)).toContainText("Storehaugfjellet");
  await expect(spotButtons.nth(4)).toContainText("Rindabotn");
  await expect(spotButtons.nth(4)).toContainText("0°");
  await expect(spotButtons.nth(4)).not.toContainText("−0°");
  await expect(spotButtons.nth(5)).toContainText("Hodlekve");
  await expect(spotButtons.nth(6)).toContainText("Anestølen");

  // Select Hodlekve from comparison list
  const hodlekveResponse = page.waitForResponse(
    (res) => res.url().includes("/api/weather?") && res.url().includes("altitude=475"),
  );
  await spotRegion.getByRole("button", { name: /Hodlekve/ }).click();
  await hodlekveResponse;

  const pointCard = page.getByRole("region", { name: "Valgt punkt" });
  const weatherPanel = pointCard.getByRole("region", { name: "Værdetaljer" });
  await expect(pointCard).toBeVisible();
  await expect(weatherPanel).toBeVisible();
  await expect(pointCard.getByRole("heading", { name: "Hodlekve" })).toBeVisible();
  await expect(weatherPanel.getByText("Varsel fra MET")).toBeVisible();
  await expect(pointCard.locator("header").getByText(/475 moh\./)).toBeVisible();
  await expect(pointCard).toContainText("°Ø");
  await expect(pointCard).not.toContainText("°E");
  await expect(weatherPanel.getByText("−4,2 °C")).toBeVisible();
  await expect(weatherPanel.getByText("5,1 m/s (kast 9,0) SV")).toBeVisible();
  await expect(weatherPanel.getByText("0,6 mm/t")).toBeVisible();
  await expect(weatherPanel.getByText("Lett snø")).toBeVisible();
  await expect(weatherPanel.getByText("kast 7,5")).toHaveCount(0);
  await expect(weatherPanel.getByRole("link", { name: /Se detaljert varsel på Yr/ })).toBeVisible();

  // Close point card
  await pointCard.getByRole("button", { name: "Lukk valgt punkt" }).click();
  await expect(pointCard).toBeHidden();

  // Free click on map canvas fetches point weather without explicit altitude (uses Kartverket)
  const freeClickResponse = page.waitForResponse(
    (res) => res.url().includes("/api/weather?") && !res.url().includes("altitude="),
  );
  await page.getByTestId("map-container").click({ position: { x: 640, y: 360 } });
  await freeClickResponse;
  await expect(pointCard).toBeVisible();
  await expect(pointCard.locator("header").getByText(/842 moh\./)).toBeVisible();
  await expect(pointCard).not.toContainText("842 moh. (Kartverket)");
  await expect(page.getByTestId("selected-weather-point")).toBeVisible();
  await pointCard.getByRole("button", { name: "Lukk valgt punkt" }).click();
  await expect(pointCard).toBeHidden();

  // Enable Frost stations layer -> fetches /api/stations, shows inline list, updates URL
  const stationsResponse = page.waitForResponse("**/api/stations");
  await stationsCheckbox.check();
  await stationsResponse;
  expect(stationRequests).toHaveLength(1);
  await expect(page).toHaveURL(/layers=stations/);

  const stationList = page.getByRole("list", {
    name: "Liste over Frost-målestasjoner",
  });
  await expect(stationList).toBeVisible();
  const stationListButton = stationList.getByRole("button", {
    name: /SOGNDAL LUFTHAVN/,
  });
  await expect(stationListButton).toContainText("Målt kl. 12:00");
  await expect(stationListButton).toContainText("−2,4 °C");
  await expect(stationListButton).toContainText("Snø: 85 cm");

  // Click station from inline list to open measured details (StationDetail, not PointCard)
  const stationDetail = page.getByRole("region", { name: "Værdetaljer" });
  await stationListButton.click();
  await expect(stationDetail).toBeVisible();
  await expect(pointCard).toBeHidden();
  await expect(stationDetail.getByRole("heading", { name: "SOGNDAL LUFTHAVN" })).toBeVisible();
  await expect(stationDetail.getByText(/Målt kl\. 12:00/)).toBeVisible();
  await expect(stationDetail.getByText("−2,4 °C")).toBeVisible();
  await expect(stationDetail.getByText("85 cm")).toBeVisible();
  await expect(stationDetail.getByText("0,3 mm")).toBeVisible();

  // Close and verify map marker click still works
  await stationDetail.getByRole("button", { name: "Lukk værdetaljer" }).click();
  const stationMarker = page.getByTestId("station-marker-SN55820");
  await expect(stationMarker).toBeVisible();
  await stationMarker.click();
  await expect(stationDetail).toBeVisible();

  // Click "Vis Yr-varsel her" to open unified PointCard for station's position and elevation
  const stationForecastResponse = page.waitForResponse(
    (res) => res.url().includes("/api/weather?") && res.url().includes("altitude=498"),
  );
  await stationDetail.getByRole("button", { name: "Vis Yr-varsel her" }).click();
  await stationForecastResponse;

  await expect(pointCard).toBeVisible();
  await expect(pointCard.getByText("Varsel fra MET")).toBeVisible();
  await expect(pointCard.locator("header").getByText(/498 moh\./)).toBeVisible();
  await expect(pointCard.getByRole("link", { name: /Se detaljert varsel på Yr/ })).toBeVisible();

  // Turn stations OFF -> URL clears layers=
  await stationsCheckbox.uncheck();
  await expect(page).not.toHaveURL(/layers=/);
});

test("opens unified PointCard identically with snow layer on and off, survives snow failure, and keeps marker visible", async ({
  page,
}) => {
  const snowPointCalls: string[] = [];
  let snowMode: "500" | "404" | "ok" = "500";
  const tomorrow = (() => {
    const [y, m, d] = TODAY_OSLO.split("-").map((part) => Number.parseInt(part, 10));
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(
      next.getUTCDate(),
    ).padStart(2, "0")}`;
  })();

  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/senorge/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        regionId: 3029,
        regionName: "Indre Sogn",
        fetchedAt: "2026-12-25T10:00:00.000Z",
        stale: false,
        varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
        attribution: "Varsler fra Snøskredvarslingen i Norge og www.varsom.no",
        disclaimer:
          "Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.",
        current: null,
        days: [
          {
            regId: 2001,
            regionId: 3029,
            regionName: "Indre Sogn",
            dangerLevel: 2,
            dangerLevelName: "2 Moderat",
            mainText: "Vedvarende svake lag i høyden.",
            avalancheDanger: null,
            emergencyWarning: null,
            snowSurface: null,
            currentWeakLayers: null,
            latestAvalancheActivity: null,
            latestObservations: null,
            validFrom: `${TODAY_OSLO}T00:00:00`,
            validTo: `${TODAY_OSLO}T23:59:59`,
            publishTime: `${TODAY_OSLO}T06:00:00`,
            nextWarningTime: `${tomorrow}T16:00:00`,
            isTendency: false,
            isExpired: false,
            isNotAssessed: false,
            problems: [
              {
                id: 1,
                problemTypeId: 30,
                problemTypeName: "Vedvarende svakt lag",
                avalancheExtName: "Flakskred",
                causeName: "Kantkorn",
                probabilityName: null,
                triggerSensitivityName: "Lett å løse ut",
                destructiveSizeId: 3,
                destructiveSizeName: "3 - Stort",
                propagationName: "Noen bratte heng",
                validExpositions: ["NV", "N", "NØ"],
                exposedHeight: {
                  fill: 1,
                  height1M: 1100,
                  height2M: null,
                  label: "Over 1100 moh",
                },
                summaryText: null,
                dangerLevel: 2,
              },
            ],
            advices: [],
            varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
          },
          {
            regId: 2002,
            regionId: 3029,
            regionName: "Indre Sogn",
            dangerLevel: 3,
            dangerLevelName: "3 Betydelig",
            mainText: "Tendens for i morgen.",
            avalancheDanger: null,
            emergencyWarning: null,
            snowSurface: null,
            currentWeakLayers: null,
            latestAvalancheActivity: null,
            latestObservations: null,
            validFrom: `${tomorrow}T00:00:00`,
            validTo: `${tomorrow}T23:59:59`,
            publishTime: `${TODAY_OSLO}T06:00:00`,
            nextWarningTime: null,
            isTendency: true,
            isExpired: false,
            isNotAssessed: false,
            problems: [],
            advices: [],
            varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
          },
        ],
      }),
    }),
  );
  await page.route("**/api/weather**", (route) => {
    const reqUrl = new URL(route.request().url());
    const lat = Number(reqUrl.searchParams.get("lat") ?? "61.285");
    const lon = Number(reqUrl.searchParams.get("lon") ?? "6.993");
    const payload = makeForecastFixture({
      lat,
      lon,
      elevationM: 842,
      elevationSource: "kartverket",
      label: null,
    });
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });
  await page.route("**/api/snow/point**", (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("lat") !== "61.29176") {
      snowPointCalls.push(route.request().url());
    }
    if (snowMode === "500") {
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Server error" }),
      });
    }
    if (snowMode === "404") {
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: "Ingen snødata" }),
      });
    }
    const from = url.searchParams.get("from") ?? TODAY_OSLO;
    const to = url.searchParams.get("to") ?? tomorrow;
    const dates: string[] = [];
    let cursor = from;
    while (cursor <= to && dates.length < 40) {
      dates.push(cursor);
      const [y, m, d] = cursor.split("-").map((part) => Number.parseInt(part, 10));
      const next = new Date(Date.UTC(y, m - 1, d + 1));
      cursor = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(
        next.getUTCDate(),
      ).padStart(2, "0")}`;
    }
    const reqLat = Number.parseFloat(url.searchParams.get("lat") ?? "61.28");
    const reqLon = Number.parseFloat(url.searchParams.get("lon") ?? "7.05");
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        location: {
          lat: reqLat,
          lon: reqLon,
          utm33X: 82000,
          utm33Y: 6815000,
          gridAltitudeM: 1200, // diff 358m > 150m -> skal vise modellhøyde-merknad
        },
        period: { from, to, days: dates.length },
        summary: {
          startSnowDepthCm: 60,
          endSnowDepthCm: 80,
          snowDepthChangeCm: 20,
          totalFreshSnowCm: 15,
          forecastFreshSnowCm: 10,
          maxSnowDepthCm: 80,
        },
        daily: dates.map((date) => ({
          date,
          snowDepthCm: date === tomorrow ? 74 : 62,
          freshSnowCm: date === tomorrow ? 12 : 4,
          isForecast: date > TODAY_OSLO,
        })),
        fetchedAt: "2026-12-25T12:00:00.000Z",
        stale: false,
        attribution: "Snødata: © NVE / seNorge (NLOD)",
      }),
    });
  });

  // 1) Snow layer OFF + snow API 500 -> PointCard still renders weather + avalanche + retryable snow alert
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByTestId("map-container").click({ position: { x: 400, y: 260 } });

  const pointCard = page.getByRole("region", { name: "Valgt punkt" });
  await expect(pointCard).toBeVisible();
  await expect(pointCard.getByRole("region", { name: "Værdetaljer" })).toContainText("−4,2 °C");
  const avalancheSection = pointCard.getByRole("region", { name: "Skredvarsel for punktet" });
  await expect(avalancheSection).toContainText(
    "Skredproblemene i varselet er oppgitt for andre høyder. Skred kan likevel løsne ovenfor deg.",
  );
  const snowSection = pointCard.getByRole("region", { name: "Snødybde" });
  await expect(snowSection.getByRole("alert")).toBeVisible();
  await expect(snowSection.getByRole("button", { name: "Prøv igjen" })).toBeVisible();

  // Safety guard: forbidden reassuring words never appear in PointCard
  expect(await pointCard.innerText()).not.toMatch(/\b(trygt|lav risiko|greit)\b/i);

  // Selected marker sits strictly above PointCard on 1280x720
  const marker = page.getByTestId("selected-weather-point");
  await expect(marker).toBeVisible();
  const markerBox1280 = await marker.boundingBox();
  const cardBox1280 = await pointCard.boundingBox();
  expect(markerBox1280).not.toBeNull();
  expect(cardBox1280).not.toBeNull();
  expect(markerBox1280!.y + markerBox1280!.height).toBeLessThanOrEqual(cardBox1280!.y + 2);

  // Escape closes PointCard on desktop
  await page.keyboard.press("Escape");
  await expect(pointCard).toBeHidden();

  // 1b) 1440x900 click near bottom edge -> easeTo reveals marker above PointCard
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByTestId("map-container").click({ position: { x: 420, y: 740 } });
  await expect(pointCard).toBeVisible();
  await expect
    .poll(async () => {
      const m = await marker.boundingBox();
      const c = await pointCard.boundingBox();
      if (!m || !c) return false;
      return m.y + m.height <= c.y + 2;
    })
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(pointCard).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });

  // 2) Snow layer ON + 404 water -> same PointCard, verbatim water message without retry, weather intact
  snowMode = "404";
  await page.goto("/?tema=sno&layers=snow");
  await page.getByTestId("map-container").click({ position: { x: 400, y: 260 } });
  await expect(pointCard).toBeVisible();
  await expect(pointCard.getByRole("region", { name: "Værdetaljer" })).toContainText("−4,2 °C");
  await expect(snowSection).toContainText("Ingen snødata her. Prøv et punkt på land.");
  await expect(snowSection.getByRole("button", { name: "Prøv igjen" })).toBeHidden();

  // 3) Snow OK with >150m grid altitude diff + day switch inside fetched period makes zero extra snow call
  snowMode = "ok";
  snowPointCalls.length = 0;
  await page.getByTestId("map-container").click({ position: { x: 450, y: 220 } });
  await expect(snowSection).toContainText("62 cm");
  await expect(snowSection).toContainText(
    "Snømodellen regner for 1200 moh. i denne ruten (1 × 1 km).",
  );
  const callsAfterClick = snowPointCalls.length;
  expect(callsAfterClick).toBe(1);

  await page.getByTestId("day-strip").locator(`button[data-date="${tomorrow}"]`).click();
  await expect(snowSection).toContainText("74 cm");
  await expect(avalancheSection).toContainText("Tendens, uten detaljer om skredproblemer.");
  expect(snowPointCalls.length).toBe(callsAfterClick);
});

test("shows discreet info notice when Frost API is unconfigured", async ({ page }) => {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/weather/spots**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(SPOTS_WEATHER_FIXTURE),
    }),
  );
  await page.route("**/api/stations**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        bbox: { minLon: 6.45, minLat: 61.05, maxLon: 7.85, maxLat: 61.55 },
        configured: false,
        stale: false,
        fetchedAt: "2026-12-23T12:00:00.000Z",
        attribution: "Måledata fra MET Norway Frost API",
        stations: [],
      }),
    }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await page.getByRole("button", { name: "Vær", exact: true }).click();

  const stationsCheckbox = page.getByRole("checkbox", { name: /Værstasjoner \(Frost\)/ });
  await stationsCheckbox.check();

  await expect(
    page.getByText(/Frost API er ikke konfigurert i dette miljøet/),
  ).toBeVisible();
});

test("validates query parameters on weather and stations API routes", async ({ request }) => {
  const badLat = await request.get("/api/weather?lat=999&lon=7.0");
  expect(badLat.status()).toBe(400);

  const badAlt = await request.get("/api/weather?lat=61.28&lon=6.99&altitude=5000");
  expect(badAlt.status()).toBe(400);

  const badBbox = await request.get("/api/stations?bbox=0,0,10,10");
  expect(badBbox.status()).toBe(400);
});
