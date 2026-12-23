import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const VEGVESEN_ATTRIBUTION =
  "Inneholder data under norsk lisens for offentlige data (NLOD) tilgjengeliggjort av Statens vegvesen";

const SOGNDAL_BBOX = {
  minLon: 6.45,
  minLat: 61.05,
  maxLon: 7.85,
  maxLat: 61.55,
};

const MINIMAL_FORECAST_FIXTURE = {
  regionId: 3029,
  regionName: "Indre Sogn",
  fetchedAt: "2026-12-23T12:00:00.000Z",
  stale: false,
  varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  attribution: "Varsler fra Snøskredvarslingen i Norge og www.varsom.no",
  disclaimer:
    "Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.",
  current: {
    regId: 474918,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 2,
    dangerLevelName: "2 Moderat",
    mainText: "Rolige forhold i det meste av regionen.",
    avalancheDanger: null,
    emergencyWarning: null,
    snowSurface: null,
    currentWeakLayers: null,
    latestAvalancheActivity: null,
    latestObservations: null,
    validFrom: "2026-12-23T00:00:00",
    validTo: "2026-12-23T23:59:59",
    publishTime: "2026-12-22T15:53:18",
    nextWarningTime: "2026-12-24T16:00:00",
    isTendency: false,
    isExpired: false,
    isNotAssessed: false,
    problems: [],
    advices: [],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  },
  days: [],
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
        updatedAt: "2026-12-23T11:52:00.000Z",
        publicationTime: "2026-12-23T11:52:00.000Z",
        status: "available",
        rawAvailability: "videoOrImagesAvailable",
        freshness: "fresh",
        ageMinutes: 8,
        attribution: VEGVESEN_ATTRIBUTION,
        embedAllowed: true,
      },
    },
    {
      type: "Feature",
      id: "1429050_2",
      geometry: { type: "Point", coordinates: [7.097, 61.229] },
      properties: {
        id: "1429050_2",
        name: "Sogndalsfjøra",
        provider: "vegvesen",
        lat: 61.229,
        lon: 7.097,
        elevationM: null,
        orientation: "Fjærland",
        roadNumber: "R5",
        roadLabel: "Rv 5",
        imageUrl: "https://kamera.atlas.vegvesen.no/api/images/1429050_2",
        pageUrl: "https://www.vegvesen.no/trafikk/",
        updatedAt: "2026-12-23T10:25:00.000Z",
        publicationTime: "2026-12-23T10:25:00.000Z",
        status: "available",
        rawAvailability: "videoOrImagesAvailable",
        freshness: "stale",
        ageMinutes: 95,
        attribution: VEGVESEN_ATTRIBUTION,
        embedAllowed: true,
      },
    },
    {
      type: "Feature",
      id: "1429051_1",
      geometry: { type: "Point", coordinates: [6.74, 61.34] },
      properties: {
        id: "1429051_1",
        name: "Gaularfjellet",
        provider: "vegvesen",
        lat: 61.34,
        lon: 6.74,
        elevationM: null,
        orientation: "Dragsvik",
        roadNumber: "F613",
        roadLabel: "Fv 613",
        imageUrl: null,
        pageUrl: "https://www.vegvesen.no/trafikk/",
        updatedAt: "2026-12-23T11:50:00.000Z",
        publicationTime: "2026-12-23T11:50:00.000Z",
        status: "unavailable",
        rawAvailability: "videoOrImagesUnavailableDueToCameraFault",
        freshness: "unavailable",
        ageMinutes: 10,
        attribution: VEGVESEN_ATTRIBUTION,
        embedAllowed: true,
      },
    },
  ],
  meta: {
    totalCount: 3,
    availableCount: 2,
    unavailableCount: 1,
    staleCount: 1,
    availableOnly: false,
    fetchedAt: "2026-12-23T12:00:00.000Z",
    stale: false,
    bbox: SOGNDAL_BBOX,
    attribution: VEGVESEN_ATTRIBUTION,
  },
};

const WEATHER_FIXTURE = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "1429901",
      geometry: { type: "Point", coordinates: [7.098, 61.23] },
      properties: {
        id: "1429901",
        name: "Rv 55 Turtagrø",
        roadNumber: "R55",
        roadLabel: "Rv 55",
        county: "Vestland",
        lat: 61.23,
        lon: 7.098,
        measuredAt: "2026-12-23T11:48:00.000Z",
        freshness: "fresh",
        ageMinutes: 12,
        airTemperatureC: -4.2,
        roadSurfaceTemperatureC: -0.5,
        windSpeedMs: 7.4,
        maxWindSpeedMs: 11.2,
        windDirectionDeg: 225,
        windDirectionLabel: "SV",
        precipitationIntensityMmH: 1.2,
        precipitationType: "Snø",
        relativeHumidityPct: 88,
        dewPointC: -5.5,
        snowDepthMm: 45,
        visibilityM: 800,
        attribution: VEGVESEN_ATTRIBUTION,
      },
    },
    {
      type: "Feature",
      id: "1429902",
      geometry: { type: "Point", coordinates: [6.74, 61.4] },
      properties: {
        id: "1429902",
        name: "Fjærland",
        roadNumber: "R5",
        roadLabel: "Rv 5",
        county: "Vestland",
        lat: 61.4,
        lon: 6.74,
        measuredAt: "2026-12-23T10:35:00.000Z",
        freshness: "stale",
        ageMinutes: 85,
        airTemperatureC: 1.5,
        roadSurfaceTemperatureC: 2.0,
        windSpeedMs: 2.0,
        maxWindSpeedMs: null,
        windDirectionDeg: 180,
        windDirectionLabel: "S",
        precipitationIntensityMmH: 0,
        precipitationType: "Ingen nedbør",
        relativeHumidityPct: null,
        dewPointC: null,
        snowDepthMm: null,
        visibilityM: null,
        attribution: VEGVESEN_ATTRIBUTION,
      },
    },
  ],
  meta: {
    totalCount: 2,
    freshCount: 1,
    staleCount: 1,
    fetchedAt: "2026-12-23T12:00:00.000Z",
    stale: false,
    bbox: SOGNDAL_BBOX,
    attribution: VEGVESEN_ATTRIBUTION,
  },
};

test("toggles Vegvesen cameras and road weather with modal, direction tabs, stale/unavailable warnings, and refresh", async ({
  page,
}) => {
  let cameraFetchCount = 0;
  let weatherFetchCount = 0;

  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://kamera.atlas.vegvesen.no/api/images/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MINIMAL_FORECAST_FIXTURE),
    }),
  );
  await page.route("**/api/vegvesen/cameras**", (route) => {
    cameraFetchCount += 1;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(CAMERAS_FIXTURE),
    });
  });
  await page.route("**/api/vegvesen/weather**", (route) => {
    weatherFetchCount += 1;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(WEATHER_FIXTURE),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // Verify lazy loading before toggling either layer
  const vegvesenControls = page.getByRole("region", {
    name: "Lag fra Statens vegvesen",
  });
  await expect(vegvesenControls).toBeVisible();

  const camerasCheckbox = vegvesenControls.getByRole("checkbox", { name: "Vegkameraer" });
  const weatherCheckbox = vegvesenControls.getByRole("checkbox", {
    name: "Vegværstasjoner",
  });
  await expect(camerasCheckbox).not.toBeChecked();
  await expect(weatherCheckbox).not.toBeChecked();
  expect(cameraFetchCount).toBe(0);
  expect(weatherFetchCount).toBe(0);

  // Toggle cameras ON
  const initialCamerasResponse = page.waitForResponse("**/api/vegvesen/cameras");
  await camerasCheckbox.check();
  await initialCamerasResponse;
  await expect(vegvesenControls.getByText("3/3")).toBeVisible();
  await expect(
    vegvesenControls.getByText("1 utilgjengelige · 1 gamle (> 60 min)"),
  ).toBeVisible();
  await expect(
    vegvesenControls.getByRole("button", { name: "Vis kameraer (3)" }),
  ).toBeVisible();

  // Filter to available cameras only and back to all
  await vegvesenControls.getByRole("button", { name: "Tilgjengelige" }).click();
  await expect(vegvesenControls.getByText("2/3")).toBeVisible();
  await expect(
    vegvesenControls.getByRole("button", { name: "Vis kameraer (2)" }),
  ).toBeVisible();

  await vegvesenControls.getByRole("button", { name: "Alle" }).click();
  await expect(vegvesenControls.getByText("3/3")).toBeVisible();

  // Toggle road weather stations ON
  const initialWeatherResponse = page.waitForResponse("**/api/vegvesen/weather");
  await weatherCheckbox.check();
  await initialWeatherResponse;
  await expect(
    vegvesenControls.getByRole("button", { name: "Vis målestasjoner (2)" }),
  ).toBeVisible();

  // Open camera list and select Sogndalsfjøra (Kaupanger)
  await vegvesenControls.getByRole("button", { name: "Vis kameraer (3)" }).click();
  const cameraList = vegvesenControls.getByRole("list", {
    name: "Liste over vegkameraer",
  });
  await cameraList.getByRole("button", { name: /Sogndalsfjøra.*Kaupanger/ }).click();

  // Verify camera modal with nearby weather and cacheBuster image
  const modal = page.getByRole("dialog", { name: "Vegkamera" });
  await expect(modal).toBeVisible();
  await expect(modal.getByText("Rv 5", { exact: true })).toBeVisible();
  await expect(modal.getByText(/Oppdatert \d{2}\.\d{2}\.\d{4}/)).toBeVisible();
  await expect(modal.getByText("Nærmeste vegvær: Rv 55 Turtagrø")).toBeVisible();

  const modalImg = modal.locator("img");
  await expect(modalImg).toBeVisible();
  const initialSrc = await modalImg.getAttribute("src");
  expect(initialSrc).toContain("https://kamera.atlas.vegvesen.no/api/images/1429050_1");
  expect(initialSrc).toContain("cacheBuster=");

  // Manual refresh increments cacheBuster and refetches camera metadata
  const refreshCameraResponse = page.waitForResponse("**/api/vegvesen/cameras");
  await modal.getByRole("button", { name: "Oppdater bilde" }).click();
  await refreshCameraResponse;
  const refreshedSrc = await modalImg.getAttribute("src");
  expect(refreshedSrc).toContain("cacheBuster=");
  expect(refreshedSrc).not.toBe(initialSrc);

  // Switch sibling direction tab to stale Fjærland view
  await modal.getByRole("tab", { name: "Fjærland" }).click();
  await expect(modal.getByText(/Gammelt bilde:/)).toBeVisible();

  // Close modal and open unavailable camera Gaularfjellet
  await modal.getByRole("button", { name: "Lukk kamera" }).click();
  await expect(modal).toBeHidden();

  await cameraList.getByRole("button", { name: /Gaularfjellet/ }).click();
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("alert")).toContainText("Utilgjengelig (kamerafeil)");
  await expect(modal.locator("img")).toHaveCount(0);

  // Escape closes modal
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();

  // Open weather station list and inspect Turtagrø detail panel
  await vegvesenControls.getByRole("button", { name: "Vis målestasjoner (2)" }).click();
  const weatherList = vegvesenControls.getByRole("list", {
    name: "Liste over vegværstasjoner",
  });
  await weatherList.getByRole("button", { name: /Rv 55 Turtagrø/ }).click();

  const weatherPanel = page.getByRole("region", {
    name: "Detaljer for vegværstasjon",
  });
  await expect(weatherPanel).toBeVisible();
  await expect(weatherPanel.getByText("-4,2 °C")).toBeVisible();
  await expect(weatherPanel.getByText("-0,5 °C")).toBeVisible();
  await expect(weatherPanel.getByText("Frostfare på vegbane")).toBeVisible();
  await expect(weatherPanel.getByText("7,4 m/s SV")).toBeVisible();
  await expect(weatherPanel.getByText("Snø", { exact: true })).toBeVisible();
  await expect(weatherPanel.getByText("4,5 cm")).toBeVisible();

  const refreshWeatherResponse = page.waitForResponse("**/api/vegvesen/weather");
  await weatherPanel.getByRole("button", { name: "Oppdater målinger" }).click();
  await refreshWeatherResponse;

  await weatherPanel.getByRole("button", { name: "Lukk vegværstasjon" }).click();
  await expect(weatherPanel).toBeHidden();

  // Turn both layers off
  await camerasCheckbox.uncheck();
  await weatherCheckbox.uncheck();
  await expect(
    vegvesenControls.getByRole("button", { name: /Vis kameraer/ }),
  ).toBeHidden();
  await expect(
    vegvesenControls.getByRole("button", { name: /Vis målestasjoner/ }),
  ).toBeHidden();
});

test("validates availableOnly query parameter on Vegvesen cameras API route", async ({
  request,
}) => {
  const response = await request.get("/api/vegvesen/cameras?availableOnly=invalid");
  expect(response.status()).toBe(400);
});
