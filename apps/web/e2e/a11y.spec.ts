import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Accessibility (axe-core)", () => {
  test("home page has no detectable WCAG violations", async ({ page }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(results.violations).toEqual([]);
  });

  test("blog post page has no detectable WCAG violations", async ({ page }) => {
    await page.goto("/blog");
    const firstPost = page.getByRole("link").filter({ hasText: /read|view/i }).first();
    if (await firstPost.count()) await firstPost.click();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
});
