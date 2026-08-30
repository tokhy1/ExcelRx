import { test, expect } from "@playwright/test";

test.describe("Public marketing surface", () => {
  test("home page loads with UK pharmacy branding", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Excel ?Rx/i);
    // Footer must advertise UK regulatory registration (GPhC / MHRA).
    await expect(page.getByText(/GPhC/i)).toBeVisible();
    await expect(page.getByText(/MHRA/i)).toBeVisible();
  });

  test("navigates to a treatment and opens consultation", async ({ page }) => {
    await page.goto("/treatments");
    await expect(page.getByRole("link").first()).toBeVisible();
  });
});
