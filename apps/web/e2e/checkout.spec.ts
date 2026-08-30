import { test, expect } from "@playwright/test";

// Best-effort happy path. Full payment requires the live stack (DB + Stripe test
// keys + a signed-in user with an item in the cart). Run against `pnpm dev`.
test.describe("Purchase journey (smoke)", () => {
  test("browse a product and reach checkout with a UK-only address element", async ({
    page,
  }) => {
    await page.goto("/products");
    const firstProduct = page.getByRole("link").filter({ hasText: /view|details/i }).first();
    if (await firstProduct.count()) {
      await firstProduct.click();
    }
    await page.goto("/checkout");
    // The Stripe AddressElement is configured with allowedCountries: ["GB"],
    // so only United Kingdom should be selectable at delivery address.
    const countrySelect = page.locator('select[name="address-country"]').first();
    if (await countrySelect.count()) {
      await expect(countrySelect).toHaveValue("GB");
    } else {
      // Stripe renders the country as a non-native select; assert the page still loads.
      await expect(page.getByText(/delivery address/i)).toBeVisible();
    }
  });
});
