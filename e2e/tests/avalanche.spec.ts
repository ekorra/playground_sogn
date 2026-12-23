import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const DISCLAIMER =
  "Alltid sjekk offisielt varsel på varsom.no og gjør egne vurderinger i fjellet.";

const FORECAST_FIXTURE = {
  regionId: 3029,
  regionName: "Indre Sogn",
  fetchedAt: "2026-12-23T12:00:00.000Z",
  stale: false,
  varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  attribution: "Varsler fra Snøskredvarslingen i Norge og www.varsom.no",
  disclaimer: DISCLAIMER,
  current: {
    regId: 474918,
    regionId: 3029,
    regionName: "Indre Sogn",
    dangerLevel: 3,
    dangerLevelName: "3 Betydelig",
    mainText: "Vedvarende svake lag i høyden. Vis stor forsiktighet i bratt terreng.",
    avalancheDanger: "En skiløper kan løse ut middels store skred.",
    emergencyWarning: null,
    snowSurface: "Fersk fokksnø over kantkorn.",
    currentWeakLayers: "Kantkornet snø under skarelag.",
    latestAvalancheActivity: null,
    latestObservations: null,
    validFrom: "2026-12-23T00:00:00",
    validTo: "2026-12-23T23:59:59",
    publishTime: "2026-12-22T15:53:18",
    nextWarningTime: "2026-12-24T16:00:00",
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
        summaryText: "Du kan lett løse ut skred i noen bratte heng.",
        dangerLevel: 3,
      },
    ],
    advices: [
      {
        id: 0,
        text: "Unngå terreng brattere enn 30 grader.",
      },
    ],
    varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  },
  days: [
    {
      regId: 474918,
      regionId: 3029,
      regionName: "Indre Sogn",
      dangerLevel: 3,
      dangerLevelName: "3 Betydelig",
      mainText: "Vedvarende svake lag i høyden. Vis stor forsiktighet i bratt terreng.",
      avalancheDanger: "En skiløper kan løse ut middels store skred.",
      emergencyWarning: null,
      snowSurface: "Fersk fokksnø over kantkorn.",
      currentWeakLayers: "Kantkornet snø under skarelag.",
      latestAvalancheActivity: null,
      latestObservations: null,
      validFrom: "2026-12-23T00:00:00",
      validTo: "2026-12-23T23:59:59",
      publishTime: "2026-12-22T15:53:18",
      nextWarningTime: "2026-12-24T16:00:00",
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
          summaryText: "Du kan lett løse ut skred i noen bratte heng.",
          dangerLevel: 3,
        },
      ],
      advices: [
        {
          id: 0,
          text: "Unngå terreng brattere enn 30 grader.",
        },
      ],
      varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    },
    {
      regId: 474999,
      regionId: 3029,
      regionName: "Indre Sogn",
      dangerLevel: 2,
      dangerLevelName: "2 Moderat",
      mainText: "Litt roligere forhold i morgen.",
      avalancheDanger: null,
      emergencyWarning: null,
      snowSurface: null,
      currentWeakLayers: null,
      latestAvalancheActivity: null,
      latestObservations: null,
      validFrom: "2026-12-24T00:00:00",
      validTo: "2026-12-24T23:59:59",
      publishTime: "2026-12-23T15:30:00",
      nextWarningTime: "2026-12-25T16:00:00",
      isTendency: true,
      isExpired: false,
      isNotAssessed: false,
      problems: [],
      advices: [],
      varsomUrl: "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
    },
  ],
};

function makeObservationsFixture(days: number) {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: 700001,
        geometry: { type: "Point", coordinates: [7.05, 61.28] },
        properties: {
          regId: 700001,
          observedAt: "2026-12-23T10:15:00+01:00",
          registeredAt: "2026-12-23T10:25:00+01:00",
          locationName: "Blåfjell",
          municipalName: "Sogndal",
          elevationM: 1180,
          forecastRegionName: "Indre Sogn",
          observerNickName: "Fjellgeit",
          observerCompetence: "***",
          observerGroupName: "Sogndal Fjellsport",
          primaryCategory: "danger_sign",
          categories: ["danger_sign", "snow_cover"],
          headline: "Skytende sprekker",
          summary: "Sprekking 10 meter i fersk fokksnø.",
          details: [{ label: "Faretegn", value: "Skytende sprekker" }],
          attachments: [],
          regobsUrl: "https://www.regobs.no/Registration/700001",
        },
      },
      {
        type: "Feature",
        id: 700002,
        geometry: { type: "Point", coordinates: [6.98, 61.27] },
        properties: {
          regId: 700002,
          observedAt: "2026-12-23T08:00:00+01:00",
          registeredAt: "2026-12-23T08:15:00+01:00",
          locationName: "Hodlekve",
          municipalName: "Sogndal",
          elevationM: 650,
          forecastRegionName: "Indre Sogn",
          observerNickName: "Skitur",
          observerCompetence: null,
          observerGroupName: null,
          primaryCategory: "weather",
          categories: ["weather"],
          headline: "-4 °C · Vind 6 m/s S",
          summary: "Lett snøfall og moderat vind fra sør.",
          details: [{ label: "Vær", value: "-4 °C · Vind 6 m/s S" }],
          attachments: [],
          regobsUrl: "https://www.regobs.no/Registration/700002",
        },
      },
    ],
    meta: {
      days,
      category: "all",
      totalCount: 2,
      filteredCount: 2,
      fetchedAt: "2026-12-23T12:00:00.000Z",
      stale: false,
      bbox: { minLon: 6.45, minLat: 61.05, maxLon: 7.85, maxLat: 61.55 },
      attribution: "Observasjoner fra Varsom Regobs (regobs.no, NLOD / CC BY 4.0)",
      disclaimer: DISCLAIMER,
    },
  };
}

test("renders Varsom forecast card and toggles Regobs observations with filters and detail panel", async ({
  page,
}) => {
  const observationDaysRequested: string[] = [];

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
      body: JSON.stringify(FORECAST_FIXTURE),
    }),
  );
  await page.route("**/api/avalanche/observations**", (route) => {
    const reqUrl = new URL(route.request().url());
    const daysParam = reqUrl.searchParams.get("days") ?? "3";
    observationDaysRequested.push(daysParam);
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeObservationsFixture(Number.parseInt(daysParam, 10) || 3)),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // Verify Varsom forecast card renders with danger badge, disclaimer and link
  const forecastCard = page.getByRole("region", { name: "Skredvarsel fra Varsom" });
  await expect(forecastCard).toBeVisible();
  await expect(forecastCard.getByText("Indre Sogn")).toBeVisible();
  await expect(forecastCard.getByLabel("Faregrad 3: Betydelig")).toBeVisible();
  await expect(forecastCard.getByText(DISCLAIMER)).toBeVisible();
  await expect(forecastCard.getByRole("link", { name: /Se på varsom\.no/ })).toHaveAttribute(
    "href",
    "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  );

  // Expand forecast details and verify problems, advice and day tabs
  await forecastCard.getByRole("button", { name: "Vis skredproblemer & råd" }).click();
  await expect(forecastCard.getByText("Vedvarende svakt lag (flakskred)")).toBeVisible();
  await expect(forecastCard.getByText(/Over 1100 moh/)).toBeVisible();
  await expect(
    forecastCard.getByText("Unngå terreng brattere enn 30 grader."),
  ).toBeVisible();
  await expect(forecastCard.getByRole("tab")).toHaveCount(2);
  await forecastCard.getByRole("button", { name: "Skjul detaljer" }).click();

  // Verify Regobs layer starts disabled with lazy loading (no request before toggle)
  const regobsControls = page.getByRole("region", {
    name: "Filter for Regobs-observasjoner",
  });
  await expect(regobsControls).toBeVisible();
  const regobsCheckbox = regobsControls.getByRole("checkbox", {
    name: "Regobs-observasjoner",
  });
  await expect(regobsCheckbox).not.toBeChecked();
  expect(observationDaysRequested).toHaveLength(0);

  // Toggle Regobs ON and verify default 3-day fetch
  const initialObsResponse = page.waitForResponse("**/api/avalanche/observations?days=3");
  await regobsCheckbox.check();
  await initialObsResponse;
  await expect(regobsControls.getByText("2/2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Vis liste (2)" })).toBeVisible();
  expect(observationDaysRequested).toEqual(["3"]);

  // Switch time window to 7 days
  const sevenDaysResponse = page.waitForResponse("**/api/avalanche/observations?days=7");
  const sevenDaysButton = regobsControls.getByRole("button", { name: "7 dager" });
  await sevenDaysButton.click();
  await sevenDaysResponse;
  await expect(sevenDaysButton).toHaveAttribute("aria-pressed", "true");
  expect(observationDaysRequested).toEqual(["3", "7"]);

  // Filter by category "Faretegn"
  await regobsControls.getByRole("button", { name: "Faretegn" }).click();
  await expect(regobsControls.getByText("1/2")).toBeVisible();
  const listToggle = page.getByRole("button", { name: "Vis liste (1)" });
  await expect(listToggle).toBeVisible();

  // Open list and select Blåfjell observation to inspect detail panel
  await listToggle.click();
  const obsList = page.getByRole("list", {
    name: "Liste over filtrerte Regobs-observasjoner",
  });
  await obsList.getByRole("button", { name: /Blåfjell/ }).click();

  const detailPanel = page.getByRole("region", { name: "Observasjonsdetaljer" });
  await expect(detailPanel).toBeVisible();
  await expect(detailPanel.getByText("Blåfjell")).toBeVisible();
  await expect(detailPanel.getByText("Skytende sprekker").first()).toBeVisible();
  await expect(detailPanel.getByText("Fjellgeit")).toBeVisible();
  await expect(detailPanel.getByRole("link", { name: /Åpne på regobs\.no/ })).toHaveAttribute(
    "href",
    "https://www.regobs.no/Registration/700001",
  );

  // Close detail panel and turn Regobs layer back off
  await detailPanel.getByRole("button", { name: "Lukk observasjonsdetaljer" }).click();
  await expect(detailPanel).toBeHidden();
  await regobsCheckbox.uncheck();
  await expect(page.getByRole("button", { name: /Vis liste/ })).toBeHidden();
});

test("validates query parameters on avalanche API routes", async ({ request }) => {
  const badRegion = await request.get("/api/avalanche/forecast?regionId=9999");
  expect(badRegion.status()).toBe(400);

  const badDays = await request.get("/api/avalanche/observations?days=99");
  expect(badDays.status()).toBe(400);

  const badCategory = await request.get("/api/avalanche/observations?category=invalid");
  expect(badCategory.status()).toBe(400);
});
