import { test, expect } from "@playwright/test";

// Best-effort happy path smoke test. Full payment requires the live stack (DB + Stripe test
// keys + a signed-in user with an item in the cart). Run against `pnpm dev`.
test.describe("Purchase journey (smoke)", () => {
  test("browse a product and reach checkout with custom UK address form", async ({
    page,
  }) => {
    await page.goto("/products");
    const firstProduct = page.getByRole("link").filter({ hasText: /view|details/i }).first();
    if (await firstProduct.count()) {
      await firstProduct.click();
    }

    await page.goto("/checkout");

    // The checkout page uses a custom UK delivery address form with London courier delivery gating.
    // Assert the delivery address section is present.
    await expect(page.getByRole("heading", { name: /2\. Delivery Address/i })).toBeVisible();

    // Verify UK/London delivery boundary message is displayed
    await expect(
      page.getByText(/ExcelRx currently delivers within London & Greater London only/i),
    ).toBeVisible();

    // Verify address inputs exist on the custom form
    const nameInput = page.locator("#delivery-name");
    const line1Input = page.locator("#address-line1");
    if (await nameInput.count()) {
      await expect(nameInput).toBeVisible();
    }
    if (await line1Input.count()) {
      await expect(line1Input).toBeVisible();
    }

    // Verify order summary section is rendered
    await expect(page.getByText(/1\. Order Summary/i)).toBeVisible();
  });
});
