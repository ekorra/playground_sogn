import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so overlay/basemap E2E mocks stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

// 1x1 RGB(128, 0, 0) PNG decoded as 0 m sea-level elevation in Terrarium DEM format
const TERRARIUM_ZERO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoYGAAAAGEAIH5/mWIAAAAAElFTkSuQmCC",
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
  ],
  meta: {
    totalCount: 1,
    availableCount: 1,
    unavailableCount: 0,
    staleCount: 0,
    fetchedAt: "2026-12-23T12:00:00.000Z",
    stale: false,
    bbox: SOGNDAL_BBOX,
    attribution: VEGVESEN_ATTRIBUTION,
  },
};

const EMPTY_LOCAL_CAMERAS_FIXTURE = {
  count: 0,
  cameras: [],
};

async function mockMobileRoutes(page: Page) {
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
  await page.route("https://kamera.atlas.vegvesen.no/api/images/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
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
      body: JSON.stringify(EMPTY_LOCAL_CAMERAS_FIXTURE),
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
          fetchedAt: "2026-12-23T12:00:00.000Z",
          stale: false,
          bbox: SOGNDAL_BBOX,
          attribution: VEGVESEN_ATTRIBUTION,
        },
      }),
    }),
  );
}

test("mobile shell at 390x844 supports bottom nav, keyboard snap states, Kartvalg, Kilder, and padding without URL drift", async ({
  page,
}) => {
  await mockMobileRoutes(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Playground Sogn" })).toBeVisible();
  await expect(page.getByTestId("map-container")).toBeVisible();

  const sheet = page.getByTestId("mobile-sheet");
  const handle = page.getByTestId("sheet-handle");
  const nav = page.getByRole("navigation", { name: "Temaer" });
  const kartvalgBtn = page.getByRole("button", { name: "Kartvalg" });
  const terrainBtn = page.getByTestId("terrain-3d-toggle");
  const omBtn = nav.getByRole("button", { name: "Om", exact: true });

  await expect(nav).toBeVisible();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");
  await expect(sheet).toHaveAttribute("data-layout-mode", "phone");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(kartvalgBtn).toBeVisible();
  await expect(terrainBtn).toBeVisible();

  // Touch target size check (>= 44x44px) for core mobile shell controls
  for (const locator of [
    handle,
    kartvalgBtn,
    terrainBtn,
    omBtn,
    nav.getByRole("button", { name: "Skred", exact: true }),
    nav.getByRole("button", { name: "Snø", exact: true }),
    nav.getByRole("button", { name: "Vær", exact: true }),
    nav.getByRole("button", { name: "Kamera", exact: true }),
  ]) {
    const box = await locator.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // Zero horizontal overflow in default low state
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  // Keyboard snap transitions: low -> half -> full -> Escape to low
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  await page.keyboard.press("ArrowUp");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "full");
  await expect(handle).toHaveAttribute("aria-label", "Gjør panelet mindre");
  // Map buttons are hidden in full height on phone
  await expect(kartvalgBtn).toBeHidden();
  await expect(terrainBtn).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  // Attribution remains reachable even in full height via Om tab in BottomNav
  await omBtn.click();
  const aboutDialog = page.getByRole("dialog", { name: "Om Playground Sogn" });
  await expect(aboutDialog).toBeVisible();
  await expect(aboutDialog.getByLabel("Kartkilder")).toBeVisible();
  await expect(aboutDialog.getByText("Kartverket", { exact: true })).toBeVisible();
  await expect(aboutDialog.getByText("Stedsnavn: © Kartverket")).toBeVisible();
  await expect(aboutDialog.getByText("NVE / Varsom")).toBeVisible();

  // First Escape closes Om dialog without collapsing the sheet
  await page.keyboard.press("Escape");
  await expect(aboutDialog).toBeHidden();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "full");

  // Next Escape collapses sheet to low
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveAttribute("data-sheet-snap", "low");
  await expect(kartvalgBtn).toBeVisible();

  // Padding changes from snapping must NOT pollute URL with lat/lng
  await page.waitForTimeout(250);
  expect(page.url()).not.toMatch(/[?&](lat|lng)=/);

  // Bottom nav theme-tap rules (Spec 12 / Spec 18)
  await nav.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(page).toHaveURL(/tema=sno/);
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  await nav.getByRole("button", { name: "Vær", exact: true }).click();
  await expect(page).toHaveURL(/tema=vaer/);
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");

  await nav.getByRole("button", { name: "Vær", exact: true }).click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "collapsed");

  // Kartvalg opens inside sheet at half height, switches basemap, Escape restores collapsed + focus
  await kartvalgBtn.click();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "half");
  const kartvalgRegion = page.getByRole("region", { name: "Kartlag og bakgrunnskart" });
  await expect(kartvalgRegion).toBeVisible();
  await expect(kartvalgRegion.getByTestId("app-version")).toBeVisible();
  await kartvalgRegion.locator("label", { hasText: "Gråtone" }).click();
  await expect(kartvalgRegion.getByRole("radio", { name: "Gråtone" })).toBeChecked();
  await expect(page).toHaveURL(/base=graatone/);

  await page.keyboard.press("Escape");
  await expect(kartvalgRegion).toBeHidden();
  await expect(sheet).toHaveAttribute("data-sheet-snap", "collapsed");
  await expect(kartvalgBtn).toBeFocused();
});

test("supports 360x640, tablet 768x1024, landscape 844x390, and preserves single MapLibre mount across 1024px", async ({
  page,
}) => {
  await mockMobileRoutes(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");

  const canvasLocator = page.locator('[data-testid="map-container"] canvas');
  await expect(canvasLocator).toBeVisible();
  await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="map-container"] canvas');
    if (canvas) {
      canvas.setAttribute("data-mount-sentinel", "mobile-initial-mount");
    }
  });

  const sheet = page.getByTestId("mobile-sheet");
  const handle = page.getByTestId("sheet-handle");

  // 360x640: zero horizontal overflow in all three heights
  for (const snap of ["low", "half", "full"] as const) {
    if (snap !== "low") {
      await handle.click();
    }
    await expect(sheet).toHaveAttribute("data-sheet-snap", snap);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at 360x640 (${snap})`).toBe(false);
  }

  // Tablet 768x1024: sheet anchored left <= 480px, map buttons stay visible in full height
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(sheet).toHaveAttribute("data-layout-mode", "tablet");
  const tabletBox = await sheet.boundingBox();
  expect(tabletBox).not.toBeNull();
  expect(tabletBox!.x).toBe(0);
  expect(tabletBox!.width).toBeLessThanOrEqual(480);
  await expect(page.getByRole("button", { name: "Kartvalg" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  // Landscape 844x390: left rail + 360px side panel, collapsible
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(sheet).toHaveAttribute("data-layout-mode", "landscape");
  const landscapeBox = await sheet.boundingBox();
  expect(landscapeBox).not.toBeNull();
  expect(landscapeBox!.x).toBeGreaterThanOrEqual(68);
  expect(landscapeBox!.width).toBeLessThanOrEqual(360);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);

  await page.getByRole("button", { name: "Skjul panel" }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: "Vis panel" }).click();
  await expect(sheet).toBeVisible();

  // Enable steepness layer on mobile, resize to desktop >= 1024px and back: same mount & layer preserved
  await page.setViewportSize({ width: 390, height: 844 });
  const steepnessCheckbox = page.getByRole("checkbox", { name: /Bratthetskart/ });
  await steepnessCheckbox.check();
  await expect(page).toHaveURL(/layers=steepness/);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("checkbox", { name: /Bratthetskart/ })).toBeChecked();
  await expect(canvasLocator).toHaveAttribute(
    "data-mount-sentinel",
    "mobile-initial-mount",
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Bratthetskart/ })).toBeChecked();
  await expect(canvasLocator).toHaveAttribute(
    "data-mount-sentinel",
    "mobile-initial-mount",
  );
});

test("opens fullscreen CameraModal with >=48px close button and fits 3D controls inside 390px viewport", async ({
  page,
}) => {
  await mockMobileRoutes(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Activate 3D terrain on mobile and confirm controls stay inside viewport width
  await page.getByTestId("terrain-3d-toggle").click();
  const terrainToolbar = page.getByRole("region", { name: "3D-terreng og navigasjon" });
  await expect(terrainToolbar).toBeVisible();
  const terrainBox = await terrainToolbar.boundingBox();
  expect(terrainBox).not.toBeNull();
  expect(terrainBox!.x).toBeGreaterThanOrEqual(0);
  expect(terrainBox!.x + terrainBox!.width).toBeLessThanOrEqual(390);
  await page.getByTestId("terrain-3d-toggle").click();
  await expect(terrainToolbar).toBeHidden();

  // Open Kamera theme, enable Webkameraer, and open fullscreen CameraModal
  const nav = page.getByRole("navigation", { name: "Temaer" });
  await nav.getByRole("button", { name: "Kamera", exact: true }).click();
  await page.getByRole("checkbox", { name: "Webkameraer" }).check();
  await page.getByRole("button", { name: /Sogndalsfjøra.*Kaupanger/ }).click();

  const modal = page.getByRole("dialog", { name: "Vegkamera" });
  await expect(modal).toBeVisible();
  const modalBox = await modal.boundingBox();
  expect(modalBox).not.toBeNull();
  expect(modalBox!.width).toBeGreaterThanOrEqual(389);
  expect(modalBox!.height).toBeGreaterThanOrEqual(843);

  const closeBtn = modal.getByRole("button", { name: "Lukk kamera" });
  const closeBox = await closeBtn.boundingBox();
  expect(closeBox).not.toBeNull();
  expect(closeBox!.width).toBeGreaterThanOrEqual(48);
  expect(closeBox!.height).toBeGreaterThanOrEqual(48);

  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
});
