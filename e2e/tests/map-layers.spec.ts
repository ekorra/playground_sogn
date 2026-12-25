import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

async function mockBaseMapRoutes(page: import("@playwright/test").Page) {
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
    route.fulfill({ status: 502, contentType: "application/json", body: "{}" }),
  );
}

test("map renders Sogndal layers, toggles overlays, updates legend and syncs URL", async ({
  page,
}) => {
  await mockBaseMapRoutes(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Playground Sogn" })).toBeVisible();
  await expect(page.getByTestId("map-container")).toBeVisible();

  // Kartvalg starts closed on desktop; open it to inspect basemaps & app version
  const kartvalgButton = page.getByRole("button", { name: "Kartvalg" });
  const panel = page.getByRole("region", { name: "Kartlag og bakgrunnskart" });
  await expect(panel).toBeHidden();
  await kartvalgButton.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("app-version")).toBeVisible();

  // Escape closes Kartvalg and returns focus to the button
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(kartvalgButton).toBeFocused();

  // Legend is hidden before any overlay is enabled
  const legend = page.getByRole("region", { name: "Tegnforklaring" });
  await expect(legend).toBeHidden();

  // Toggle steepness layer ON (in Skred theme, open by default)
  const steepnessCheckbox = page.getByRole("checkbox", { name: /Bratthetskart/ });
  await steepnessCheckbox.check();
  await expect(legend).toBeVisible();
  await expect(legend.getByText("27–30°")).toBeVisible();
  await expect(page).toHaveURL(/layers=steepness/);

  // Adjust steepness opacity
  const steepnessSlider = page.getByRole("slider", {
    name: "Opasitet for Bratthetskart",
  });
  await steepnessSlider.fill("85");
  await expect(page).toHaveURL(/so=85/);

  // Toggle runout layer ON independently
  const runoutCheckbox = page.getByRole("checkbox", { name: /Utløpssoner \(KAST\)/ });
  await runoutCheckbox.check();
  await expect(legend.getByText("Kort utløp")).toBeVisible();
  await expect(page).toHaveURL(/layers=steepness(%2C|,)runout/);

  // Switch basemap to Gråtone inside Kartvalg
  await kartvalgButton.click();
  await expect(panel).toBeVisible();
  await panel.getByRole("radio", { name: "Gråtone" }).check({ force: true });
  await expect(page).toHaveURL(/base=graatone/);

  // Reload and verify state is restored from URL
  await page.reload();
  await expect(steepnessCheckbox).toBeChecked();
  await expect(runoutCheckbox).toBeChecked();
  await expect(legend).toBeVisible();

  await kartvalgButton.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("radio", { name: "Gråtone" })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  // Turn both overlays OFF
  await steepnessCheckbox.uncheck();
  await runoutCheckbox.uncheck();
  await expect(legend).toBeHidden();
  await expect(page).not.toHaveURL(/layers=/);
});

test("desktop shell switches themes via replaceState, preserves layers and map mount, and has no overflow", async ({
  page,
}) => {
  await mockBaseMapRoutes(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  // Default URL is empty on Skred
  expect(new URL(page.url()).search).toBe("");

  // Tag the MapLibre canvas node to verify it never remounts
  const canvasLocator = page.locator('[data-testid="map-container"] canvas');
  await expect(canvasLocator).toBeVisible();
  await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="map-container"] canvas');
    if (canvas) {
      canvas.setAttribute("data-mount-sentinel", "initial-mount");
    }
  });

  // Enable steepness layer and switch themes; active layer and canvas mount persist
  await page.getByRole("checkbox", { name: /Bratthetskart/ }).check();
  const historyLengthBefore = await page.evaluate(() => window.history.length);

  await page.getByRole("button", { name: "Snø", exact: true }).click();
  await expect(page).toHaveURL(/tema=sno/);
  await expect(page).toHaveURL(/layers=steepness/);
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeVisible();

  await page.getByRole("button", { name: "Vær", exact: true }).click();
  await expect(page).toHaveURL(/tema=vaer/);
  await expect(page.getByRole("region", { name: "Tegnforklaring" })).toBeVisible();

  // Switching themes uses replaceState (no extra browser history entries)
  const historyLengthAfter = await page.evaluate(() => window.history.length);
  expect(historyLengthAfter).toBe(historyLengthBefore);

  // Check zero horizontal overflow on 1024x768, 1280x720 and 1440x900
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(size);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${size.width}x${size.height}`).toBe(false);
  }

  // Resize below 1024px (mobile/tablet shell) and back without remounting MapLibre canvas
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(page.getByRole("button", { name: "Kartvalg" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("navigation", { name: "Temaer" })).toBeVisible();
  await expect(canvasLocator).toHaveAttribute("data-mount-sentinel", "initial-mount");

  // Reload restores tema=vaer; returning to Skred clears tema from URL
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Hurtigvalg for skisteder og topper" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Skred", exact: true }).click();
  await expect(page).not.toHaveURL(/tema=/);
});
