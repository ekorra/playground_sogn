import { expect, test } from "@playwright/test";

// 1x1 transparent PNG so E2E tests stay deterministic offline and in CI
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test("map renders Sogndal layers, toggles overlays, updates legend and syncs URL", async ({
  page,
}) => {
  await page.route("https://cache.kartverket.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://gis3.nve.no/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("**/api/tiles/nve-runout/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Playground Sogn" })).toBeVisible();
  await expect(page.getByTestId("map-container")).toBeVisible();

  const panel = page.getByRole("region", { name: "Kartlag og bakgrunnskart" });
  await expect(panel).toBeVisible();

  // Legend is hidden before any overlay is enabled
  const legend = page.getByRole("region", { name: "Tegnforklaring" });
  await expect(legend).toBeHidden();

  // Toggle steepness layer ON
  const steepnessCheckbox = page.getByLabel("Bratthetskart");
  await steepnessCheckbox.check();
  await expect(legend).toBeVisible();
  await expect(legend.getByText("27–30°")).toBeVisible();
  await expect(page).toHaveURL(/layers=steepness/);

  // Adjust steepness opacity
  const steepnessSlider = page.getByLabel("Opasitet for Bratthetskart");
  await steepnessSlider.fill("85");
  await expect(page).toHaveURL(/so=85/);

  // Toggle runout layer ON independently
  const runoutCheckbox = page.getByLabel("Utløpssoner (KAST)");
  await runoutCheckbox.check();
  await expect(legend.getByText("Kort utløp")).toBeVisible();
  await expect(page).toHaveURL(/layers=steepness(%2C|,)runout/);

  // Switch basemap to Gråtone
  await page.getByRole("radio", { name: "Gråtone" }).check({ force: true });
  await expect(page).toHaveURL(/base=graatone/);

  // Reload and verify state is restored from URL
  await page.reload();
  await expect(page.getByLabel("Bratthetskart")).toBeChecked();
  await expect(page.getByLabel("Utløpssoner (KAST)")).toBeChecked();
  await expect(page.getByRole("radio", { name: "Gråtone" })).toBeChecked();
  await expect(legend).toBeVisible();

  // Turn both overlays OFF
  await page.getByLabel("Bratthetskart").uncheck();
  await page.getByLabel("Utløpssoner (KAST)").uncheck();
  await expect(legend).toBeHidden();
  await expect(page).not.toHaveURL(/layers=/);
});
