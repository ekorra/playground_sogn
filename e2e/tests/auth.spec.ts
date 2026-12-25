import { expect, test } from "@playwright/test";

test("GET /api/auth/me rejects unauthenticated requests with 401", async ({ request }) => {
  const res = await request.get("/api/auth/me");
  expect(res.status()).toBe(401);
  const body = await res.json();
  expect(body.error).toBe("unauthorized");
});

test("seeded test user can sign in via Firebase Auth Emulator and sync with PostGIS DB", async ({
  page,
}) => {
  test.skip(
    !process.env.FIREBASE_AUTH_EMULATOR_HOST,
    "Krever kjørende Firebase Auth Emulator",
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Logg inn", exact: true }).click();
  await expect(page.getByTestId("auth-status-signed-out")).toBeVisible();

  await page.getByRole("button", { name: "Testinnlogging (Emulator)" }).click();

  await expect(page.getByTestId("auth-status-signed-in")).toBeVisible();
  await expect(page.getByText("Synkronisert med database")).toBeVisible();

  await page.getByRole("button", { name: "Logg ut" }).click();
  await expect(page.getByTestId("auth-status-signed-out")).toBeVisible();
});
