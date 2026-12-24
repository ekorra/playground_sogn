import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test("toggles 3D terrain on/off, navigates with controls/drag/keyboard, and restores URL state", async ({
  page,
}) => {
  const demRequests: string[] = [];

  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", (route) => {
    demRequests.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG,
    });
  });
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Playground Sogn" })).toBeVisible();
  await expect(page.getByTestId("map-container")).toBeVisible();

  // Starts in 2D mode with empty URL and no DEM tile requests (lazy loading)
  const toggleButton = page.getByTestId("terrain-3d-toggle");
  await expect(toggleButton).toBeVisible();
  await expect(toggleButton).toHaveAttribute("aria-pressed", "false");
  await expect(page).not.toHaveURL(/3d=/);
  await expect(page).not.toHaveURL(/[?&]p=/);
  await expect(page).not.toHaveURL(/[?&]b=/);
  expect(demRequests).toHaveLength(0);

  const attribution = page.getByLabel("Kartkilder");
  await expect(attribution.getByText(/Mapzen \/ AWS Open Data/)).toBeHidden();

  // Activate 3D terrain
  await toggleButton.click();

  const toolbar = page.getByRole("region", { name: "3D-terreng og navigasjon" });
  await expect(toolbar).toBeVisible();
  await expect(toggleButton).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/3d=1/);
  await expect(page).toHaveURL(/[?&]p=58\b/);
  await expect(toolbar.getByText("Ser mot N · 0°")).toBeVisible();
  await expect(attribution.getByText(/Mapzen \/ AWS Open Data/)).toBeVisible();

  // Rotate with +45° button and reset with Nord opp
  await toolbar.getByRole("button", { name: "Roter 45 grader mot høyre" }).click();
  await expect(page).toHaveURL(/[?&]b=45\b/);
  await expect(toolbar.getByText("Ser mot NØ · 45°")).toBeVisible();

  await toolbar.getByRole("button", { name: "Pek nord opp" }).click();
  await expect(page).not.toHaveURL(/[?&]b=/);
  await expect(toolbar.getByText("Ser mot N · 0°")).toBeVisible();

  // Change pitch via preset buttons
  const pitchSlider = toolbar.getByRole("slider", { name: "Kameravinkel (pitch)" });
  await toolbar.getByRole("button", { name: "Horisont 75°" }).click();
  await expect(page).toHaveURL(/[?&]p=75\b/);
  await expect(pitchSlider).toHaveValue("75");

  await toolbar.getByRole("button", { name: "Skrå 55°" }).click();
  await expect(page).toHaveURL(/[?&]p=55\b/);
  await expect(pitchSlider).toHaveValue("55");

  // Toggle exaggeration (1.0x -> 1.3x -> 1.0x)
  const exagGroup = toolbar.getByRole("group", { name: "Høydeoverdrivelse" });
  const exag13 = exagGroup.getByRole("button", { name: "1.3x" });
  await exag13.click();
  await expect(exag13).toHaveAttribute("aria-pressed", "true");

  // Open and close keyboard/mouse shortcut help popover
  await toolbar.getByRole("button", { name: "Vis hurtigtaster for 3D-navigasjon" }).click();
  const helpPopover = page.getByRole("region", {
    name: "Hurtigtaster for 3D-navigasjon",
  });
  await expect(helpPopover).toBeVisible();
  await helpPopover.getByRole("button", { name: "Lukk hurtigtaster" }).click();
  await expect(helpPopover).toBeHidden();

  // Switch left-click drag mode to Orbit and drag across open map canvas
  const dragModeGroup = toolbar.getByRole("group", { name: "Venstreklikk-modus" });
  await dragModeGroup.getByRole("button", { name: "Roter & vipp" }).click();
  await expect(toolbar.getByText(/Dra for å rotere og vippe/)).toBeVisible();

  await page.mouse.move(620, 360);
  await page.mouse.down();
  await page.mouse.move(520, 320, { steps: 8 });
  await page.mouse.up();

  await expect(page).toHaveURL(/[?&]b=-?\d+/);

  // Escape switches Orbit drag mode back to Panorer
  await page.keyboard.press("Escape");
  await expect(dragModeGroup.getByRole("button", { name: "Panorer" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Pan map in Panorer mode with mouse drag and verify coordinates update in URL
  const urlBeforePan = page.url();
  await page.mouse.move(620, 360);
  await page.mouse.down();
  await page.mouse.move(500, 300, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.url()).not.toBe(urlBeforePan);

  // Keyboard navigation: N resets north, E rotates right
  await page.keyboard.press("n");
  await expect(page).not.toHaveURL(/[?&]b=/);
  await page.keyboard.press("e");
  await expect(page).toHaveURL(/[?&]b=15\b/);

  // 360° sweep start & stop
  const sweepButton = toolbar.getByRole("button", { name: "Start 360-graders sveip" });
  await sweepButton.click();
  const stopSweepButton = toolbar.getByRole("button", { name: "Stopp 360-graders sveip" });
  await expect(stopSweepButton).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(300);
  await stopSweepButton.click();
  await expect(
    toolbar.getByRole("button", { name: "Start 360-graders sveip" }),
  ).toHaveAttribute("aria-pressed", "false");

  // Switch back to 2D via button
  await toggleButton.click();
  await expect(toolbar).toBeHidden();
  await expect(page).not.toHaveURL(/3d=/);
  await expect(page).not.toHaveURL(/[?&]p=/);
  await expect(page).not.toHaveURL(/[?&]b=/);
  await expect(attribution.getByText(/Mapzen \/ AWS Open Data/)).toBeHidden();
});

test("restores 3D terrain state directly from URL parameters", async ({ page }) => {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/avalanche/forecast**", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?3d=1&p=60&b=-45");

  const toolbar = page.getByRole("region", { name: "3D-terreng og navigasjon" });
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByText("Ser mot NV · 315°")).toBeVisible();
  await expect(
    toolbar.getByRole("slider", { name: "Kameravinkel (pitch)" }),
  ).toHaveValue("60");
});
