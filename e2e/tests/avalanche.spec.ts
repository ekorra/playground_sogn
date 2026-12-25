import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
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

const TODAY_OSLO = getTodayOslo();
const TOMORROW_OSLO = addDaysIso(TODAY_OSLO, 1);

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
    validFrom: `${TODAY_OSLO}T00:00:00`,
    validTo: `${TODAY_OSLO}T23:59:59`,
    publishTime: "2026-12-22T15:53:18",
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
      validFrom: `${TODAY_OSLO}T00:00:00`,
      validTo: `${TODAY_OSLO}T23:59:59`,
      publishTime: "2026-12-22T15:53:18",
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
      validFrom: `${TOMORROW_OSLO}T00:00:00`,
      validTo: `${TOMORROW_OSLO}T23:59:59`,
      publishTime: `${TODAY_OSLO}T15:30:00`,
      nextWarningTime: `${addDaysIso(TODAY_OSLO, 2)}T16:00:00`,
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
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        location: { lat: 61.29176, lon: 6.9646, utm33X: 82000, utm33Y: 6815000, gridAltitudeM: 644 },
        period: { from: TODAY_OSLO, to: addDaysIso(TODAY_OSLO, 9), days: 10 },
        summary: {
          startSnowDepthCm: 60,
          endSnowDepthCm: 80,
          snowDepthChangeCm: 20,
          totalFreshSnowCm: 20,
          forecastFreshSnowCm: 20,
          maxSnowDepthCm: 80,
        },
        daily: Array.from({ length: 10 }, (_, idx) => ({
          date: addDaysIso(TODAY_OSLO, idx),
          snowDepthCm: 60 + idx * 2,
          freshSnowCm: idx === 1 ? 8 : 0,
          isForecast: idx > 0,
        })),
        fetchedAt: "2026-12-25T12:00:00.000Z",
        stale: false,
        attribution: "Snødata: © NVE / seNorge (NLOD)",
      }),
    }),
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

  // Verify Varsom forecast section renders danger badge, full text, open problems, advice, link and disclaimer without role="tab"
  const forecastCard = page.getByRole("region", { name: "Skredvarsel fra Varsom" });
  await expect(forecastCard).toBeVisible();
  await expect(forecastCard.getByText(/Indre Sogn/)).toBeVisible();
  await expect(forecastCard.getByLabel("Faregrad 3: Betydelig")).toBeVisible();
  await expect(
    forecastCard.getByText(
      "Vedvarende svake lag i høyden. Vis stor forsiktighet i bratt terreng.",
    ),
  ).toBeVisible();
  await expect(forecastCard.getByText("Vedvarende svakt lag (flakskred)")).toBeVisible();
  await expect(forecastCard.getByText(/Over 1100 moh/)).toBeVisible();
  await expect(forecastCard.getByText(/fra nordvest til nordøst/)).toBeVisible();
  await expect(
    forecastCard.getByRole("img", { name: "fra nordvest til nordøst" }),
  ).toBeVisible();
  await expect(
    forecastCard.getByText("Unngå terreng brattere enn 30 grader."),
  ).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Velg dag" })).toBeVisible();
  await expect(forecastCard.getByRole("link", { name: /Se på varsom\.no/ })).toHaveAttribute(
    "href",
    "https://www.varsom.no/snoskred/varsling/varsel/Indre%20Sogn/",
  );
  await expect(page.getByText(DISCLAIMER)).toBeVisible();

  // Expand secondary disclosures ("Mer om problemet" and "Svake lag og snødekke")
  await forecastCard.getByText("Mer om problemet").click();
  await expect(
    forecastCard.getByText("Svakt lag: Kantkornet snø under skarelag", { exact: true }),
  ).toBeVisible();
  await expect(
    forecastCard.getByText("Du kan lett løse ut skred i noen bratte heng."),
  ).toBeVisible();

  await forecastCard.getByText("Svake lag og snødekke").click();
  await expect(forecastCard.getByText("Kantkornet snø under skarelag.")).toBeVisible();
  await expect(forecastCard.getByText("Fersk fokksnø over kantkorn.")).toBeVisible();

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

  // Toggle Regobs ON and verify default 3-day fetch shows inline list directly
  const initialObsResponse = page.waitForResponse("**/api/avalanche/observations?days=3");
  await regobsCheckbox.check();
  await initialObsResponse;
  await expect(regobsControls.getByText("2/2")).toBeVisible();
  const obsList = page.getByRole("list", {
    name: "Liste over filtrerte Regobs-observasjoner",
  });
  await expect(obsList).toBeVisible();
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
  await expect(obsList.getByRole("button", { name: /Hodlekve/ })).toBeHidden();

  // Select Blåfjell directly from the inline list to inspect detail panel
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
  await expect(detailPanel.getByText(DISCLAIMER)).toBeVisible();

  // Navigate back to Skred list and turn Regobs layer back off
  await detailPanel.getByRole("button", { name: "Tilbake" }).click();
  await expect(detailPanel).toBeHidden();
  await regobsCheckbox.uncheck();
  await expect(obsList).toBeHidden();
});

test("renders error retry, emergency warning order, stale, expired, level 0, tendency, and empty Regobs states", async ({
  page,
}) => {
  let failForecast = true;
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
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/avalanche/forecast**", (route) => {
    if (failForecast) {
      route.fulfill({ status: 502, contentType: "application/json", body: "{}" });
      return;
    }
    const day0 = {
      ...FORECAST_FIXTURE.current,
      regId: 500001,
      dangerLevel: 0,
      dangerLevelName: "0 Ikke vurdert",
      mainText: "Ingen vurdering tilgjengelig for denne dagen.",
      emergencyWarning: "Ekstraordinært nødvarsel for Indre Sogn.",
      validFrom: `${TODAY_OSLO}T00:00:00`,
      validTo: "2020-01-01T23:59:59",
      isExpired: true,
      isNotAssessed: true,
      isTendency: false,
      problems: [],
      advices: [],
    };
    const day1 = {
      ...FORECAST_FIXTURE.days[1],
      regId: 500002,
      validFrom: `${TOMORROW_OSLO}T00:00:00`,
      validTo: `${TOMORROW_OSLO}T23:59:59`,
      isTendency: true,
      problems: [],
      advices: [],
    };
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...FORECAST_FIXTURE,
        stale: true,
        fetchedAt: "2026-12-23T07:34:00.000Z",
        current: day0,
        days: [day0, day1],
      }),
    });
  });
  await page.route("**/api/avalanche/observations**", (route) => {
    const reqUrl = new URL(route.request().url());
    const daysParam = reqUrl.searchParams.get("days") ?? "3";
    observationDaysRequested.push(daysParam);
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...makeObservationsFixture(Number.parseInt(daysParam, 10) || 3),
        features: [],
        meta: {
          ...makeObservationsFixture(Number.parseInt(daysParam, 10) || 3).meta,
          totalCount: 0,
          filteredCount: 0,
        },
      }),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // Error state with Retry button and varsom.no link
  const forecastCard = page.getByRole("region", { name: "Skredvarsel fra Varsom" });
  await expect(
    forecastCard.getByText("Kunne ikke hente skredvarsel fra Varsom akkurat nå."),
  ).toBeVisible();
  await expect(
    forecastCard.getByRole("link", { name: /Se på varsom\.no/ }),
  ).toBeVisible();

  // Retry succeeds and shows emergencyWarning above level 0 badge, stale timestamp, and expired label
  failForecast = false;
  await forecastCard.getByRole("button", { name: "Prøv igjen" }).click();

  const emergency = forecastCard.getByText("Ekstraordinært nødvarsel for Indre Sogn.");
  const level0Badge = forecastCard.getByRole("img", {
    name: "Faregrad 0: Ikke vurdert",
  });
  await expect(emergency).toBeVisible();
  await expect(level0Badge).toBeVisible();
  await expect(level0Badge).toHaveText("?");
  await expect(forecastCard.getByRole("heading", { name: "Ikke vurdert" })).toBeVisible();
  await expect(
    forecastCard.getByText("Varselet kan være utdatert. Hentet kl. 08:34."),
  ).toBeVisible();
  await expect(forecastCard.getByText("Utløpt")).toBeVisible();

  const emergencyBox = await emergency.boundingBox();
  const badgeBox = await level0Badge.boundingBox();
  expect(emergencyBox && badgeBox && emergencyBox.y < badgeBox.y).toBe(true);

  // Switch to tendency day via shared DayStrip and verify empty problems note
  await page.getByTestId("day-strip").locator(`button[data-date="${TOMORROW_OSLO}"]`).click();
  await expect(
    forecastCard.getByText(
      "Tendens. Varsom gir ikke skredproblemer for denne dagen ennå.",
    ),
  ).toBeVisible();

  // Empty Regobs state offers "Prøv 7 dager" action
  const regobsControls = page.getByRole("region", {
    name: "Filter for Regobs-observasjoner",
  });
  const obs3Response = page.waitForResponse("**/api/avalanche/observations?days=3");
  await regobsControls.getByRole("checkbox", { name: "Regobs-observasjoner" }).check();
  await obs3Response;
  await expect(
    regobsControls.getByText("Ingen observasjoner siste 3 dager. Prøv 7 dager."),
  ).toBeVisible();

  const obs7Response = page.waitForResponse("**/api/avalanche/observations?days=7");
  await regobsControls.getByRole("button", { name: "Prøv 7 dager" }).click();
  await obs7Response;
  expect(observationDaysRequested).toEqual(["3", "7"]);
});

test("validates query parameters on avalanche API routes", async ({ request }) => {
  const badRegion = await request.get("/api/avalanche/forecast?regionId=9999");
  expect(badRegion.status()).toBe(400);

  const badDays = await request.get("/api/avalanche/observations?days=99");
  expect(badDays.status()).toBe(400);

  const badCategory = await request.get("/api/avalanche/observations?category=invalid");
  expect(badCategory.status()).toBe(400);
});
