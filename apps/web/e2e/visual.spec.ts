import { test, expect } from "@playwright/test";

// Visual regression baseline. Run `npx playwright test e2e/visual.spec.ts
// --update-snapshots` once to establish the baseline, then commit the images.
test.describe("Visual regression", () => {
  test("home page matches snapshot", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveScreenshot("home.png", { fullPage: true, maxDiffPixelRatio: 0.02 });
  });

  test("blog listing matches snapshot", async ({ page }) => {
    await page.goto("/blog");
    await expect(page).toHaveScreenshot("blog-listing.png", { fullPage: true, maxDiffPixelRatio: 0.02 });
  });
});
