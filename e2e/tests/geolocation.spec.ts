import { expect, test, type Page } from "@playwright/test";

// 1x1 transparent PNG so basemap/overlay mocks stay deterministic in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

// 1x1 RGB(128, 0, 0) PNG decoded as 0 m sea-level elevation in Terrarium DEM format
const TERRARIUM_ZERO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoYGAAAAGEAIH5/mWIAAAAAElFTkSuQmCC",
  "base64",
);

interface GeoMockFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading?: number | null;
  speed?: number | null;
  timestamp?: number;
}

declare global {
  interface Window {
    __geoMock?: {
      watchCalls: number;
      clearCalls: number;
      lastOptions: PositionOptions | null;
      emitPosition: (fix: GeoMockFix) => void;
      emitError: (code: number, message?: string) => void;
    };
  }
}

async function installGeolocationMock(
  page: Page,
  options: { supported?: boolean } = {},
) {
  const supported = options.supported ?? true;
  await page.addInitScript(
    ({ isSupported }) => {
      if (!isSupported) {
        Object.defineProperty(navigator, "geolocation", {
          value: undefined,
          configurable: true,
        });
        return;
      }

      let nextId = 1;
      const watchers = new Map<
        number,
        {
          success: PositionCallback;
          error: PositionErrorCallback | null | undefined;
        }
      >();

      const controller = {
        watchCalls: 0,
        clearCalls: 0,
        lastOptions: null as PositionOptions | null,
        emitPosition(fix: {
          latitude: number;
          longitude: number;
          accuracy: number;
          heading?: number | null;
          speed?: number | null;
          timestamp?: number;
        }) {
          const position = {
            coords: {
              latitude: fix.latitude,
              longitude: fix.longitude,
              accuracy: fix.accuracy,
              altitude: null,
              altitudeAccuracy: null,
              heading: fix.heading ?? null,
              speed: fix.speed ?? null,
            },
            timestamp: fix.timestamp ?? Date.now(),
          } as GeolocationPosition;
          for (const watcher of watchers.values()) {
            watcher.success(position);
          }
        },
        emitError(code: number, message = "mock error") {
          const error = {
            code,
            message,
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          } as GeolocationPositionError;
          for (const watcher of watchers.values()) {
            watcher.error?.(error);
          }
        },
      };

      window.__geoMock = controller;

      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: () => {
            throw new Error("Should use watchPosition after user click");
          },
          watchPosition: (
            success: PositionCallback,
            error?: PositionErrorCallback | null,
            opts?: PositionOptions,
          ) => {
            controller.watchCalls += 1;
            controller.lastOptions = opts ?? null;
            const id = nextId++;
            watchers.set(id, { success, error });
            return id;
          },
          clearWatch: (id: number) => {
            if (watchers.delete(id)) {
              controller.clearCalls += 1;
            }
          },
        },
      });
    },
    { isSupported: supported },
  );
}

async function mockRoutes(page: Page) {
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
  await page.route("**/api/weather**", (route) => {
    const url = new URL(route.request().url());
    const lat = Number(url.searchParams.get("lat") ?? "61.24");
    const lon = Number(url.searchParams.get("lon") ?? "7.08");
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        location: {
          lat,
          lon,
          elevationM: 420,
          elevationSource: "kartverket",
          label: null,
        },
        current: {
          time: "2026-12-25T10:00:00Z",
          temperatureC: -2.4,
          windSpeedMs: 4.0,
          windDirectionDeg: 180,
          windGustMs: 6.2,
          precipitation1hMm: 0.1,
          precipitation6hMm: 0.4,
          symbolCode: "cloudy",
        },
        hourly: [
          {
            time: "2026-12-25T10:00:00Z",
            temperatureC: -2.4,
            windSpeedMs: 4.0,
            windDirectionDeg: 180,
            windGustMs: 6.2,
            precipitation1hMm: 0.1,
            precipitation6hMm: 0.4,
            symbolCode: "cloudy",
          },
        ],
        updatedAt: "2026-12-25T09:30:00Z",
        fetchedAt: "2026-12-25T10:00:00.000Z",
        stale: false,
        attribution: "Data fra MET Norway / Yr · Høyde: © Kartverket",
      }),
    });
  });
  await page.route("**/api/snow/point**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        location: {
          lat: 61.245,
          lon: 7.065,
          utm33X: 74500,
          utm33Y: 6816000,
          gridAltitudeM: 420,
        },
        period: {
          from: "2026-12-20",
          to: "2026-12-26",
          days: 7,
        },
        summary: {
          startSnowDepthCm: null,
          endSnowDepthCm: null,
          snowDepthChangeCm: null,
          totalFreshSnowCm: null,
          forecastFreshSnowCm: null,
          maxSnowDepthCm: null,
        },
        daily: [],
        fetchedAt: "2026-12-25T10:00:00.000Z",
        stale: false,
        attribution: "Data fra NVE / seNorge",
      }),
    }),
  );
}

test("requests location only after click, pauses URL updates while following, opens PointCard, and stops following on drag", async ({
  page,
}) => {
  await installGeolocationMock(page);
  await mockRoutes(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const btn = page.getByTestId("my-location-toggle");
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("aria-label", "Vis min posisjon");
  await expect(btn).toHaveAttribute("data-location-state", "off");
  await expect(btn).toHaveAttribute("aria-pressed", "false");

  // Aldri spør om tilgang ved sidelasting
  expect(await page.evaluate(() => window.__geoMock?.watchCalls ?? 0)).toBe(0);

  await btn.click();
  await expect(btn).toHaveAttribute("data-location-state", "requesting");
  await expect(page.getByTestId("my-location-status")).toContainText(
    "Finner posisjonen din",
  );

  const watchInfo = await page.evaluate(() => ({
    calls: window.__geoMock?.watchCalls ?? 0,
    options: window.__geoMock?.lastOptions ?? null,
  }));
  expect(watchInfo.calls).toBe(1);
  expect(watchInfo.options).toEqual({
    enableHighAccuracy: true,
    maximumAge: 5_000,
    timeout: 15_000,
  });

  // Emuler fersk, unøyaktig posisjon med lav fart (retning skjult)
  await page.evaluate(() => {
    window.__geoMock?.emitPosition({
      latitude: 61.245,
      longitude: 7.065,
      accuracy: 120,
      heading: 90,
      speed: 0.3,
    });
  });

  const marker = page.getByTestId("my-location-marker");
  await expect(marker).toBeVisible();
  await expect(marker).toHaveAttribute("data-location-stale", "false");
  await expect(btn).toHaveAttribute("data-location-state", "following");
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("my-location-status")).toContainText(
    "Nøyaktighet ca. 120 m",
  );
  await expect(page.getByTestId("my-location-heading")).toBeHidden();

  // Posisjon skal ikke legges i URL mens kartet følger brukeren
  await page.waitForTimeout(600);
  expect(page.url()).not.toMatch(/[?&](lat|lng)=/);

  // Økt fart skal vise retningspil
  await page.evaluate(() => {
    window.__geoMock?.emitPosition({
      latitude: 61.245,
      longitude: 7.065,
      accuracy: 20,
      heading: 90,
      speed: 2.0,
    });
  });
  await expect(page.getByTestId("my-location-heading")).toBeVisible();
  await expect(page.getByTestId("my-location-status")).toBeHidden();

  // Klikk på posisjonsmarkøren åpner samlet punktkort med «Min posisjon»
  await marker.click();
  const pointCard = page.getByTestId("point-card");
  await expect(pointCard).toBeVisible();
  await expect(pointCard.locator("header")).toContainText("Min posisjon");
  await pointCard.getByRole("button", { name: "Lukk valgt punkt" }).click();
  await expect(pointCard).toBeHidden();

  // Draing av kartet stopper følging
  await page.mouse.move(820, 380);
  await page.mouse.down();
  await page.mouse.move(680, 320, { steps: 4 });
  await page.mouse.up();
  await expect(btn).toHaveAttribute("data-location-state", "visible");
  await expect(btn).toHaveAttribute("aria-pressed", "false");

  // Foreldet posisjon (> 30 s) dempes og merkes med klokkeslett
  await page.evaluate(() => {
    window.__geoMock?.emitPosition({
      latitude: 61.245,
      longitude: 7.065,
      accuracy: 20,
      heading: 90,
      speed: 2.0,
      timestamp: Date.now() - 45_000,
    });
  });
  await expect(btn).toHaveAttribute("data-location-state", "stale");
  await expect(marker).toHaveAttribute("data-location-stale", "true");
  await expect(page.getByTestId("my-location-status")).toContainText(
    /Sist oppdatert \d{2}:\d{2}/,
  );
  await expect(page.getByTestId("my-location-heading")).toBeHidden();

  // Skjult fane stopper watchPosition, synlig fane gjenopptar
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      value: "hidden",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await page.evaluate(() => window.__geoMock?.clearCalls ?? 0)).toBe(1);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await page.evaluate(() => window.__geoMock?.watchCalls ?? 0)).toBe(2);
});

test("shows Norwegian error messages and outside-coverage notice", async ({
  page,
}) => {
  await installGeolocationMock(page);
  await mockRoutes(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const btn = page.getByTestId("my-location-toggle");
  await btn.click();

  // Tidsavbrudd beholder aktiv sporing og viser norsk melding
  await page.evaluate(() => {
    window.__geoMock?.emitError(3);
  });
  await expect(page.getByTestId("my-location-status")).toContainText(
    "Det tar lang tid å finne posisjonen. Prøver fortsatt.",
  );
  expect(await page.evaluate(() => window.__geoMock?.clearCalls ?? 0)).toBe(0);

  // Utenfor SOGNDAL_BBOX viser fortsatt markør og varsel
  await page.evaluate(() => {
    window.__geoMock?.emitPosition({
      latitude: 59.9139,
      longitude: 10.7522,
      accuracy: 15,
    });
  });
  await expect(page.getByTestId("my-location-marker")).toBeVisible();
  await expect(page.getByTestId("my-location-status")).toContainText(
    "Du er utenfor området appen dekker best.",
  );

  // Tilgang avslått stopper sporing og viser alert med Lukk-knapp
  await page.evaluate(() => {
    window.__geoMock?.emitError(1);
  });
  const alert = page.getByTestId("my-location-status");
  await expect(alert).toHaveAttribute("role", "alert");
  await expect(alert).toContainText(
    "Appen har ikke tilgang til posisjonen din. Du kan endre det i nettleserens innstillinger.",
  );
  expect(await page.evaluate(() => window.__geoMock?.clearCalls ?? 0)).toBe(1);
  await alert.getByRole("button", { name: "Lukk posisjonsvarsel" }).click();
  await expect(btn).toHaveAttribute("data-location-state", "off");
});

test("renders 48px button on mobile below 3D without horizontal overflow", async ({
  page,
}) => {
  await installGeolocationMock(page);
  await mockRoutes(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const terrainBtn = page.getByTestId("terrain-3d-toggle");
  const locationBtn = page.getByTestId("my-location-toggle");
  await expect(locationBtn).toBeVisible();

  const terrainBox = await terrainBtn.boundingBox();
  const locationBox = await locationBtn.boundingBox();
  expect(terrainBox).not.toBeNull();
  expect(locationBox).not.toBeNull();
  expect(locationBox!.width).toBeGreaterThanOrEqual(48);
  expect(locationBox!.height).toBeGreaterThanOrEqual(48);
  expect(locationBox!.y).toBeGreaterThan(terrainBox!.y + terrainBox!.height - 1);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);
});

test("hides location button when geolocation is unavailable", async ({ page }) => {
  await installGeolocationMock(page, { supported: false });
  await mockRoutes(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Kartvalg" })).toBeVisible();
  await expect(page.getByTestId("my-location-toggle")).toBeHidden();
});
