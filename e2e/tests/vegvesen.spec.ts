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

const EMPTY_LOCAL_CAMERAS_FIXTURE = {
  bbox: SOGNDAL_BBOX,
  fetchedAt: "2026-12-23T12:00:00.000Z",
  count: 0,
  cameras: [],
};

const LOCAL_CAMERAS_FIXTURE = {
  bbox: SOGNDAL_BBOX,
  fetchedAt: "2026-12-23T12:00:00.000Z",
  count: 3,
  cameras: [
    {
      id: "hodlekve-skisenter",
      name: "Sogndal Skisenter – Hodlekve",
      area: "Sogndalsdalen",
      provider: "local",
      lat: 61.285,
      lon: 6.993,
      elevationM: 475,
      direction: null,
      orientation: null,
      roadNumber: null,
      roadLabel: null,
      imageUrl:
        "https://cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam2utsnitt1.jpg",
      pageUrl: "https://www.sogndalskisenter.no/sno-og-vaer",
      updatedAt: null,
      publicationTime: null,
      status: "available",
      rawAvailability: null,
      freshness: "unknown",
      ageMinutes: null,
      attribution: "Sogndal Skisenter / Norway Live",
      embedAllowed: true,
      rightsStatus: "public-page-attribution",
      rightsNotes: "Offentlig stillbilde via Norway Live.",
    },
    {
      id: "rindabotn-skisenter",
      name: "Sogndal Skisenter – Rindabotn",
      area: "Sogndalsdalen",
      provider: "local",
      lat: 61.3045,
      lon: 6.9685,
      elevationM: 980,
      direction: null,
      orientation: null,
      roadNumber: null,
      roadLabel: null,
      imageUrl:
        "https://cdn.norwaylive.tv/snapshots/6637b019-aeab-4a45-b671-f1f9bae39d09/kam1utsnitt1.jpg",
      pageUrl: "https://www.sogndalskisenter.no/sno-og-vaer",
      updatedAt: null,
      publicationTime: null,
      status: "available",
      rawAvailability: null,
      freshness: "unknown",
      ageMinutes: null,
      attribution: "Sogndal Skisenter / Norway Live",
      embedAllowed: true,
      rightsStatus: "public-page-attribution",
      rightsNotes: "Offentlig stillbilde via Norway Live.",
    },
    {
      id: "link-only-demo",
      name: "Link-only Testkamera",
      area: "Hafslo",
      provider: "local",
      lat: 61.32,
      lon: 7.21,
      elevationM: 325,
      direction: null,
      orientation: null,
      roadNumber: null,
      roadLabel: null,
      imageUrl: null,
      pageUrl: "https://www.sognskisenter.no/webcams",
      updatedAt: null,
      publicationTime: null,
      status: "available",
      rawAvailability: null,
      freshness: "unknown",
      ageMinutes: null,
      attribution: "Sogn Skisenter (Heggmyrane)",
      embedAllowed: false,
      rightsStatus: "link-only",
      rightsNotes: "Test av ren kildelenke.",
    },
  ],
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

test("loads cameras lazily on Kamera theme open with grouped cards, hide-unavailable switch, modal focus trap, Vis i kartet, and inline road weather", async ({
  page,
}) => {
  let cameraFetchCount = 0;
  let localCameraFetchCount = 0;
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
  await page.route("**/api/cameras/local**", (route) => {
    localCameraFetchCount += 1;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(EMPTY_LOCAL_CAMERAS_FIXTURE),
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

  // Verify lazy loading on default Skred view before opening Kamera or toggling layers
  await page.waitForTimeout(150);
  expect(cameraFetchCount).toBe(0);
  expect(localCameraFetchCount).toBe(0);
  expect(weatherFetchCount).toBe(0);

  // Opening Kamera theme fetches cameras once while keeping map layers OFF
  const initialCamerasResponse = page.waitForResponse("**/api/vegvesen/cameras");
  const initialLocalResponse = page.waitForResponse("**/api/cameras/local");
  await page.getByRole("button", { name: "Kamera", exact: true }).click();
  await Promise.all([initialCamerasResponse, initialLocalResponse]);
  await expect(page).toHaveURL(/tema=kamera/);

  const vegvesenControls = page.getByRole("region", {
    name: "Kameraer og vegvær",
  });
  await expect(vegvesenControls).toBeVisible();

  const camerasCheckbox = vegvesenControls.getByRole("checkbox", { name: "Webkameraer" });
  const weatherCheckbox = vegvesenControls.getByRole("checkbox", {
    name: "Vegværstasjoner",
  });
  const hideUnavailableCheckbox = vegvesenControls.getByRole("checkbox", {
    name: "Skjul utilgjengelige",
  });
  await expect(camerasCheckbox).not.toBeChecked();
  await expect(weatherCheckbox).not.toBeChecked();
  await expect(hideUnavailableCheckbox).not.toBeChecked();
  expect(cameraFetchCount).toBe(1);
  expect(localCameraFetchCount).toBe(1);
  expect(weatherFetchCount).toBe(0);

  // Open 2-column card grid is shown immediately without a "Vis kameraer (N)" button
  await expect(
    vegvesenControls.getByText("1 utilgjengelig · 1 gammelt (> 60 min)"),
  ).toBeVisible();
  const cameraList = vegvesenControls.getByRole("list", {
    name: "Liste over kameraer",
  });
  await expect(cameraList).toBeVisible();
  // Sogndalsfjøra's two directions are grouped into one card, Gaularfjellet is separate
  await expect(cameraList.getByRole("listitem")).toHaveCount(2);
  await expect(cameraList.getByText("2 retninger")).toBeVisible();
  const gaularCardBtn = cameraList.getByRole("button", { name: /Gaularfjellet/ });
  await expect(gaularCardBtn).toContainText("Utilgjengelig");

  // Filter out unavailable cameras and restore
  await hideUnavailableCheckbox.check();
  await expect(cameraList.getByRole("listitem")).toHaveCount(1);
  await expect(gaularCardBtn).toBeHidden();

  await hideUnavailableCheckbox.uncheck();
  await expect(cameraList.getByRole("listitem")).toHaveCount(2);
  await expect(gaularCardBtn).toBeVisible();

  // Toggle road weather stations ON -> inline list appears immediately
  const initialWeatherResponse = page.waitForResponse("**/api/vegvesen/weather");
  await weatherCheckbox.check();
  await initialWeatherResponse;
  const weatherList = vegvesenControls.getByRole("list", {
    name: "Liste over vegværstasjoner",
  });
  await expect(weatherList).toBeVisible();

  // Select Sogndalsfjøra card -> modal opens with focus inside and traps Tab/Shift+Tab
  const sogndalBtn = cameraList.getByRole("button", { name: /Sogndalsfjøra.*Kaupanger/ });
  await sogndalBtn.click();

  const modal = page.getByRole("dialog", { name: "Vegkamera" });
  await expect(modal).toBeVisible();
  const closeBtn = modal.getByRole("button", { name: "Lukk kamera" });
  const refreshBtn = modal.getByRole("button", { name: "Oppdater bilde" });
  await expect(closeBtn).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(refreshBtn).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(closeBtn).toBeFocused();

  await expect(modal.getByText("Rv 5", { exact: true })).toBeVisible();
  await expect(modal.getByText(/Oppdatert \d{2}\.\d{2}\.\d{4}/)).toBeVisible();
  await expect(modal.getByText("Nærmeste vegvær: Rv 55 Turtagrø")).toBeVisible();
  await expect(modal.getByText("Retning 1 av 2")).toBeVisible();

  const modalImg = modal.locator("img");
  await expect(modalImg).toBeVisible();
  const initialSrc = await modalImg.getAttribute("src");
  expect(initialSrc).toContain("https://kamera.atlas.vegvesen.no/api/images/1429050_1");
  expect(initialSrc).toContain("cacheBuster=");

  // Manual refresh increments cacheBuster and refetches camera metadata
  const refreshCameraResponse = page.waitForResponse("**/api/vegvesen/cameras");
  await refreshBtn.click();
  await refreshCameraResponse;
  const refreshedSrc = await modalImg.getAttribute("src");
  expect(refreshedSrc).toContain("cacheBuster=");
  expect(refreshedSrc).not.toBe(initialSrc);

  // Switch sibling direction tab to stale Fjærland view
  await modal.getByRole("tab", { name: "Fjærland" }).click();
  await expect(modal.getByText(/Gammelt bilde:/)).toBeVisible();
  await expect(modal.getByText("Retning 2 av 2")).toBeVisible();

  // "Vis i kartet" enables camera layer on map and closes modal without extra fetch
  await modal.getByRole("button", { name: "Vis i kartet" }).click();
  await expect(modal).toBeHidden();
  await expect(camerasCheckbox).toBeChecked();
  expect(cameraFetchCount).toBe(2);

  // Re-open Sogndalsfjøra and confirm closing restores focus to the opener card
  await sogndalBtn.click();
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Lukk kamera" }).click();
  await expect(modal).toBeHidden();
  await expect(sogndalBtn).toBeFocused();

  // Open unavailable camera Gaularfjellet and close with Escape -> focus returns
  await gaularCardBtn.click();
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("alert")).toContainText("Utilgjengelig (kamerafeil)");
  await expect(modal.locator("img")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(gaularCardBtn).toBeFocused();

  // Inspect Turtagrø road weather detail panel
  await weatherList.getByRole("button", { name: /Rv 55 Turtagrø/ }).click();

  const weatherPanel = page.getByRole("region", {
    name: "Detaljer for vegværstasjon",
  });
  await expect(weatherPanel).toBeVisible();
  await expect(weatherPanel.getByText(/[−-]4,2 °C/)).toBeVisible();
  await expect(weatherPanel.getByText(/[−-]0,5 °C/)).toBeVisible();
  await expect(weatherPanel.getByText("Frostfare på vegbane")).toBeVisible();
  await expect(weatherPanel.getByText("7,4 m/s SV")).toBeVisible();
  await expect(weatherPanel.getByText("Snø", { exact: true })).toBeVisible();
  await expect(weatherPanel.getByText("4,5 cm")).toBeVisible();

  const refreshWeatherResponse = page.waitForResponse("**/api/vegvesen/weather");
  await weatherPanel.getByRole("button", { name: "Oppdater målinger" }).click();
  await refreshWeatherResponse;

  await weatherPanel.getByRole("button", { name: "Lukk vegværstasjon" }).click();
  await expect(weatherPanel).toBeHidden();

  // Turn both map layers off -> camera cards stay visible, weather list hides
  await camerasCheckbox.uncheck();
  await weatherCheckbox.uncheck();
  await expect(cameraList).toBeVisible();
  await expect(weatherList).toBeHidden();
});

test("displays Fjell cameras before Veg with type filter, object-contain lazy cards, and link-only fallbacks", async ({
  page,
}) => {
  const singleVegvesenFixture = {
    ...CAMERAS_FIXTURE,
    features: [CAMERAS_FIXTURE.features[0]],
    meta: {
      ...CAMERAS_FIXTURE.meta,
      totalCount: 1,
      availableCount: 1,
      unavailableCount: 0,
      staleCount: 0,
    },
  };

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
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MINIMAL_FORECAST_FIXTURE),
    }),
  );
  await page.route("**/api/vegvesen/cameras**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(singleVegvesenFixture),
    }),
  );
  await page.route("**/api/cameras/local**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(LOCAL_CAMERAS_FIXTURE),
    }),
  );
  await page.route("https://cdn.norwaylive.tv/**", (route) => {
    if (route.request().url().includes("kam1utsnitt1")) {
      return route.fulfill({ status: 500, body: "Upstream image error" });
    }
    return route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const initialResponses = Promise.all([
    page.waitForResponse("**/api/vegvesen/cameras"),
    page.waitForResponse("**/api/cameras/local"),
  ]);
  await page.getByRole("button", { name: "Kamera", exact: true }).click();
  await initialResponses;

  const controls = page.getByRole("region", { name: "Kameraer og vegvær" });
  const cameraList = controls.getByRole("list", { name: "Liste over kameraer" });
  await expect(cameraList.getByRole("listitem")).toHaveCount(4);

  // Fjell (local) cameras appear before Veg (Vegvesen), sorted by name
  const allItemTexts = await cameraList.getByRole("listitem").allTextContents();
  expect(allItemTexts[0]).toContain("Link-only Testkamera");
  expect(allItemTexts[1]).toContain("Hodlekve");
  expect(allItemTexts[2]).toContain("Rindabotn");
  expect(allItemTexts[3]).toContain("Sogndalsfjøra");

  const typeGroup = controls.getByRole("group", { name: "Type" });
  await typeGroup.getByRole("button", { name: "Veg" }).click();
  await expect(cameraList.getByRole("listitem")).toHaveCount(1);

  await typeGroup.getByRole("button", { name: "Fjell" }).click();
  await expect(cameraList.getByRole("listitem")).toHaveCount(3);

  // Verify lazy object-contain image and unknown timestamp label on Hodlekve card
  const hodlekveCard = cameraList.getByRole("listitem").filter({ hasText: "Hodlekve" });
  await expect(hodlekveCard.getByText("Tidspunkt ukjent")).toBeVisible();
  const hodlekveCardImg = hodlekveCard.locator("img");
  await expect(hodlekveCardImg).toHaveClass(/object-contain/);
  await expect(hodlekveCardImg).toHaveAttribute("loading", "lazy");

  // Link-only card renders external link directly without trying to embed an image
  const linkOnlyCard = cameraList
    .getByRole("listitem")
    .filter({ hasText: "Link-only Testkamera" });
  await expect(
    linkOnlyCard.getByRole("link", { name: "Se bildet hos kilden ↗" }),
  ).toHaveAttribute("href", "https://www.sognskisenter.no/webcams");
  await expect(linkOnlyCard.locator("img")).toHaveCount(0);

  // Rindabotn card image fails (HTTP 500) -> neutral card fallback link
  const rindabotnCard = cameraList.getByRole("listitem").filter({ hasText: "Rindabotn" });
  await expect(
    rindabotnCard.getByRole("link", { name: "Se bildet hos kilden ↗" }),
  ).toHaveAttribute("href", "https://www.sogndalskisenter.no/sno-og-vaer");

  // Open Hodlekve: direct embed with object-contain, attribution, source link, and ?t= refresh
  await cameraList.getByRole("button", { name: /Hodlekve/ }).click();
  const localModal = page.getByRole("dialog", { name: "Lokalt webkamera" });
  await expect(localModal).toBeVisible();
  await expect(localModal.getByText("Lokalt kamera", { exact: true })).toBeVisible();
  await expect(localModal.getByText(/Sogndal Skisenter \/ Norway Live/).first()).toBeVisible();
  await expect(localModal.getByRole("link", { name: "Åpne hos kilde ↗" })).toHaveAttribute(
    "href",
    "https://www.sogndalskisenter.no/sno-og-vaer",
  );

  const img = localModal.locator("img");
  await expect(img).toBeVisible();
  await expect(img).toHaveClass(/object-contain/);
  const initialSrc = await img.getAttribute("src");
  expect(initialSrc).toContain("kam2utsnitt1.jpg?t=");

  const refreshLocal = page.waitForResponse("**/api/cameras/local");
  await localModal.getByRole("button", { name: "Oppdater bilde" }).click();
  await refreshLocal;
  const refreshedSrc = await img.getAttribute("src");
  expect(refreshedSrc).toContain("?t=");
  expect(refreshedSrc).not.toBe(initialSrc);

  await localModal.getByRole("button", { name: "Lukk kamera" }).click();

  // Open Rindabotn: image fails (HTTP 500) -> automatic onError fallback to link-only
  await cameraList.getByRole("button", { name: /Rindabotn/ }).click();
  await expect(localModal).toBeVisible();
  await expect(
    localModal.getByRole("link", { name: "Se webkamera hos kilde ↗" }),
  ).toHaveAttribute("href", "https://www.sogndalskisenter.no/sno-og-vaer");
  await expect(localModal.locator("img")).toHaveCount(0);

  await localModal.getByRole("button", { name: "Lukk kamera" }).click();

  // Open link-only camera: embedAllowed: false -> link-only card with source link
  await cameraList.getByRole("button", { name: /Link-only Testkamera/ }).click();
  await expect(localModal).toBeVisible();
  await expect(
    localModal.getByRole("link", { name: "Se webkamera hos kilde ↗" }),
  ).toHaveAttribute("href", "https://www.sognskisenter.no/webcams");
  await expect(localModal.locator("img")).toHaveCount(0);
});

test("keeps local cameras available when Vegvesen cameras API fails", async ({ page }) => {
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
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MINIMAL_FORECAST_FIXTURE),
    }),
  );
  await page.route("**/api/vegvesen/cameras**", (route) =>
    route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ error: "Upstream unavailable" }),
    }),
  );
  await page.route("**/api/cameras/local**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(LOCAL_CAMERAS_FIXTURE),
    }),
  );
  await page.route("https://cdn.norwaylive.tv/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const responses = Promise.all([
    page.waitForResponse("**/api/vegvesen/cameras"),
    page.waitForResponse("**/api/cameras/local"),
  ]);
  await page.getByRole("button", { name: "Kamera", exact: true }).click();
  await responses;

  const controls = page.getByRole("region", { name: "Kameraer og vegvær" });
  await expect(controls.getByRole("alert")).toContainText(
    "Kunne ikke hente vegkameraer fra Statens vegvesen akkurat nå.",
  );
  const cameraList = controls.getByRole("list", { name: "Liste over kameraer" });
  await expect(cameraList.getByRole("listitem")).toHaveCount(3);

  await cameraList.getByRole("button", { name: /Hodlekve/ }).click();

  const localModal = page.getByRole("dialog", { name: "Lokalt webkamera" });
  await expect(localModal).toBeVisible();
  await expect(localModal.locator("img")).toBeVisible();
});

test("validates query parameters on Vegvesen and local camera API routes", async ({
  request,
}) => {
  const response = await request.get("/api/vegvesen/cameras?availableOnly=invalid");
  expect(response.status()).toBe(400);

  const localOk = await request.get("/api/cameras/local");
  expect(localOk.status()).toBe(200);
  const localBody = await localOk.json();
  expect(localBody.count).toBe(5);

  const localBad = await request.get("/api/cameras/local?bbox=invalid");
  expect(localBad.status()).toBe(400);
});
