import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so map tile mocks stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

// 1x1 RGB(128, 0, 0) PNG decoded as 0 m sea-level elevation in Terrarium DEM format
const TERRARIUM_ZERO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoYGAAAAGEAIH5/mWIAAAAAElFTkSuQmCC",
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

const TODAY_OSLO = getTodayOslo();

function makeWeatherResponse(url: URL) {
  const lat = Number(url.searchParams.get("lat") ?? "61.33508");
  const lon = Number(url.searchParams.get("lon") ?? "6.89296");
  const rawAlt = url.searchParams.get("altitude");
  const hasAlt = rawAlt !== null && rawAlt.trim() !== "";
  const elevationM = hasAlt ? Number(rawAlt) : 1140;
  const label = url.searchParams.get("label");

  return {
    location: {
      lat,
      lon,
      elevationM,
      elevationSource: hasAlt ? "provided" : "kartverket",
      label,
    },
    current: {
      time: "2026-12-23T12:00:00Z",
      temperatureC: -5.4,
      windSpeedMs: 6.2,
      windDirectionDeg: 270,
      windGustMs: 9.8,
      precipitation1hMm: 0.4,
      precipitation6hMm: 1.5,
      symbolCode: "lightsnow",
    },
    hourly: [
      {
        time: "2026-12-23T12:00:00Z",
        temperatureC: -5.4,
        windSpeedMs: 6.2,
        windDirectionDeg: 270,
        windGustMs: 9.8,
        precipitation1hMm: 0.4,
        precipitation6hMm: 1.5,
        symbolCode: "lightsnow",
      },
    ],
    updatedAt: "2026-12-23T11:30:00Z",
    fetchedAt: "2026-12-23T12:00:00.000Z",
    stale: false,
    attribution: hasAlt
      ? "Data fra MET Norway / Yr"
      : "Data fra MET Norway / Yr · Høyde: © Kartverket",
  };
}

function makeSnowResponse(url: URL) {
  const lat = Number(url.searchParams.get("lat") ?? "61.33508");
  const lon = Number(url.searchParams.get("lon") ?? "6.89296");
  const from = url.searchParams.get("from") ?? TODAY_OSLO;
  const to = url.searchParams.get("to") ?? TODAY_OSLO;

  return {
    location: { lat, lon, utm33X: 65000, utm33Y: 6822000, altitudeM: 1200 },
    period: { from, to },
    updatedAt: `${TODAY_OSLO}T07:00:00+01:00`,
    daily: [
      {
        date: TODAY_OSLO,
        snowDepthCm: 92,
        freshSnowCm: 8,
        isForecast: false,
      },
    ],
    summary: {
      latestDate: TODAY_OSLO,
      latestDepthCm: 92,
      latestFreshSnowCm: 8,
      depthChangeCm: 8,
      totalFreshSnowCm: 8,
      maxDepthCm: 92,
      maxDepthDate: TODAY_OSLO,
    },
    stale: false,
    attribution: "NVE seNorge (GTS)",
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
  await page.route("https://tiles.mapterhorn.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TERRARIUM_ZERO_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/weather?**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeWeatherResponse(new URL(route.request().url()))),
    }),
  );
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeSnowResponse(new URL(route.request().url()))),
    }),
  );
}

test("desktop place search supports default ski spots, debounce, keyboard APG navigation, PointCard opening, empty state, and fallback", async ({
  page,
}) => {
  await mockBaseRoutes(page);
  const placeCalls: string[] = [];
  const weatherCalls: URL[] = [];
  let mode: "normal" | "empty" | "degraded" | "error" = "normal";

  await page.route("**/api/weather?**", (route) => {
    const url = new URL(route.request().url());
    weatherCalls.push(url);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(makeWeatherResponse(url)),
    });
  });

  await page.route("**/api/places**", (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams.get("q") ?? "";
    placeCalls.push(q);

    if (mode === "error") {
      return route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({
          error: "Kunne ikke søke i Kartverkets stedsnavn akkurat nå.",
          query: q,
          results: [],
          stale: false,
          degraded: true,
          attribution: "Stedsnavn: © Kartverket",
        }),
      });
    }

    if (mode === "empty") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: q,
          results: [],
          stale: false,
          attribution: "Stedsnavn: © Kartverket",
        }),
      });
    }

    if (mode === "degraded") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: q,
          results: [
            {
              id: "spot:rindabotn",
              name: "Rindabotn",
              type: "Turmål",
              municipality: "Sogndalsdalen",
              lat: 61.29176,
              lon: 6.9646,
              elevationM: 644,
            },
          ],
          stale: true,
          degraded: true,
          attribution: "Stedsnavn: © Kartverket",
        }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        query: q,
        results: [
          {
            id: "spot:togga",
            name: "Togga",
            type: "Turmål",
            municipality: "Anestølsvatnet / Sogndalsdalen",
            lat: 61.33508,
            lon: 6.89296,
            elevationM: 1203,
          },
          {
            id: "ssr:320001",
            name: "Skjerdingane",
            type: "Fjell",
            municipality: "Luster",
            lat: 61.425,
            lon: 7.215,
            elevationM: null,
          },
        ],
        stale: false,
        attribution: "Stedsnavn: © Kartverket",
      }),
    });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // Attribution includes Stedsnavn: © Kartverket inside the Om dialog (Spec 19)
  await page.getByRole("navigation", { name: "Temaer" }).getByRole("button", { name: "Om", exact: true }).click();
  const aboutDialog = page.getByRole("dialog", { name: "Om Playground Sogn" });
  await expect(aboutDialog.getByLabel("Kartkilder")).toContainText("Stedsnavn: © Kartverket");
  await page.keyboard.press("Escape");
  await expect(aboutDialog).toBeHidden();

  const combobox = page.getByRole("combobox", { name: "Søk etter topp eller sted" });
  await combobox.click();

  // Focus on empty input displays all 7 local ski spots with zero API calls
  const listbox = page.getByRole("listbox", { name: "Søketreff" });
  await expect(listbox).toBeVisible();
  await expect(listbox.getByRole("option")).toHaveCount(7);
  expect(placeCalls).toHaveLength(0);

  const searchRegion = page.getByRole("search", { name: "Søk etter sted" });

  // Single character triggers no fetch
  await combobox.fill("t");
  await expect(
    searchRegion.locator("p", { hasText: "Skriv minst 2 tegn for å søke." }),
  ).toBeVisible();
  await page.waitForTimeout(320);
  expect(placeCalls).toHaveLength(0);

  // Rapid typing debounces to a single API call
  await combobox.pressSequentially("ogga", { delay: 15 });
  await expect(listbox.getByRole("option").first()).toContainText("Togga");
  expect(placeCalls).toEqual(["togga"]);

  // Matched substring highlighted with <strong> (font weight, not color)
  await expect(listbox.getByRole("option").first().locator("strong")).toHaveText(/togga/i);

  // Typing keyboard-3d shortcut letters while focused does not toggle 3D mode
  await expect(page.getByTestId("terrain-3d-toggle")).toHaveAttribute("aria-pressed", "false");
  await combobox.press("3");
  await expect(page.getByTestId("terrain-3d-toggle")).toHaveAttribute("aria-pressed", "false");
  await combobox.fill("togga");
  await expect(listbox.getByRole("option").first()).toContainText("Togga");

  // ArrowDown + Enter selects Togga and opens PointCard with elevation & coords
  await combobox.press("ArrowDown");
  const firstOptionId = await listbox.getByRole("option").first().getAttribute("id");
  await expect(combobox).toHaveAttribute("aria-activedescendant", firstOptionId ?? "");
  await combobox.press("Enter");

  const pointCard = page.getByTestId("point-card");
  await expect(pointCard).toBeVisible();
  await expect(pointCard.locator("header h2")).toHaveText("Togga");
  await expect(pointCard.locator("header")).toContainText("1203 moh.");
  await expect(pointCard.locator("header")).toContainText("61,335°N");
  await expect(pointCard.locator("header")).toContainText("6,893°Ø");
  await expect
    .poll(() => weatherCalls.at(-1)?.searchParams.get("altitude"))
    .toBe("1203");

  // Empty result state
  mode = "empty";
  await combobox.click();
  await combobox.fill("ingensteds");
  await expect(
    searchRegion.locator("p", { hasText: "Fant ingen steder i Sogndal-området." }),
  ).toBeVisible();

  // Degraded fallback when Kartverket is down returns local ski spots
  mode = "degraded";
  await combobox.fill("rinda");
  await expect(
    page.getByText("Viser lokale skisteder. Kartverket svarte ikke akkurat nå."),
  ).toBeVisible();
  await expect(listbox.getByRole("option").first()).toContainText("Rindabotn");

  // Error state with retry button when no local spot matches
  mode = "error";
  await combobox.fill("ukjenttopp");
  const errorAlert = page.getByRole("alert").filter({
    hasText: "Kunne ikke søke i Kartverkets stedsnavn akkurat nå.",
  });
  await expect(errorAlert).toBeVisible();
  mode = "normal";
  await errorAlert.getByRole("button", { name: "Prøv igjen" }).click();
  await expect(listbox.getByRole("option").first()).toContainText("Togga");
});

test("mobile place search opens fullscreen overlay with >=16px input font, selects place, and handles Escape cleanly", async ({
  page,
}) => {
  await mockBaseRoutes(page);
  await page.route("**/api/places**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        query: "skjerdingane",
        results: [
          {
            id: "ssr:320001",
            name: "Skjerdingane",
            type: "Fjell",
            municipality: "Luster",
            lat: 61.425,
            lon: 7.215,
            elevationM: null,
          },
        ],
        stale: false,
        attribution: "Stedsnavn: © Kartverket",
      }),
    }),
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Accessible h1 stays present on mobile even when searchSlot replaces the title pill
  await expect(page.getByRole("heading", { name: "Playground Sogn" })).toBeVisible();

  const sheet = page.getByTestId("mobile-sheet");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");

  // Expand sheet to half, open search overlay, press Escape -> sheet remains half!
  await page.getByTestId("sheet-handle").focus();
  await page.keyboard.press("ArrowUp");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  const mobileTrigger = page.getByRole("button", { name: "Søk etter topp eller sted" });
  const triggerBox = await mobileTrigger.boundingBox();
  expect(triggerBox).not.toBeNull();
  expect(triggerBox!.height).toBeGreaterThanOrEqual(44);
  await mobileTrigger.click();

  const dialog = page.getByRole("dialog", { name: "Stedssøk" });
  await expect(dialog).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.width).toBeGreaterThanOrEqual(389);
  expect(dialogBox!.height).toBeGreaterThanOrEqual(843);

  const mobileInput = dialog.getByRole("combobox", { name: "Søk etter topp eller sted" });
  await expect(mobileInput).toBeFocused();
  const fontSizePx = await mobileInput.evaluate((el) =>
    Number.parseFloat(window.getComputedStyle(el).fontSize),
  );
  expect(fontSizePx).toBeGreaterThanOrEqual(16);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  // Collapse back to low so selecting a place also exercises the low -> half flyTo snap race
  await page.getByTestId("sheet-handle").focus();
  await page.keyboard.press("ArrowDown");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");

  // Reopen, search Skjerdingane (Luster), select it -> overlay closes, PointCard opens, marker stays visible
  await mobileTrigger.click();
  await mobileInput.fill("skjerdingane");
  const option = dialog.getByRole("option", { name: /Skjerdingane/ });
  await expect(option).toContainText("Luster");
  await option.click();

  await expect(dialog).toBeHidden();
  const pointCard = page.getByTestId("point-card");
  await expect(pointCard).toBeVisible();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");
  await expect(pointCard.locator("header h2")).toHaveText("Skjerdingane");
  await expect(pointCard.locator("header")).toContainText("61,425°N");
  await expect(pointCard.locator("header")).toContainText("7,215°Ø");

  const marker = page.getByTestId("selected-weather-point");
  await expect(marker).toBeVisible();
  await page.evaluate(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    const finite = document.getAnimations({ subtree: true }).filter((anim) => {
      const endTime = anim.effect?.getComputedTiming().endTime;
      return typeof endTime === "number" && Number.isFinite(endTime);
    });
    await Promise.all(finite.map((anim) => anim.finished.catch(() => undefined)));
  });

  await expect
    .poll(
      async () => {
        const markerBox = await marker.boundingBox();
        const sheetBox = await sheet.boundingBox();
        const triggerRect = await mobileTrigger.boundingBox();
        if (!markerBox || !sheetBox || !triggerRect) return false;
        const centerY = markerBox.y + markerBox.height / 2;
        const searchBottom = triggerRect.y + triggerRect.height;
        const visibleMidY = (72 + sheetBox.y) / 2;
        return (
          markerBox.x >= 0 &&
          markerBox.x + markerBox.width <= 390 &&
          markerBox.y >= searchBottom &&
          markerBox.y + markerBox.height <= sheetBox.y &&
          Math.abs(centerY - visibleMidY) < 40
        );
      },
      { timeout: 5000, message: "Selected marker must settle centered above the half BottomSheet" },
    )
    .toBe(true);
});
