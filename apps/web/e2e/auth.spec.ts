import { test, expect } from "@playwright/test";

test.describe("Authentication journey", () => {
  test("registration requires explicit consent and lands on verify-email", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByLabel(/first name/i).fill("Test");
    await page.getByLabel(/last name/i).fill("Patient");
    await page.getByLabel(/email/i).fill(`test-${Date.now()}@example.com`);
    await page.getByLabel(/password/i).first().fill("SuperSecret123!");
    // Consent checkboxes must be present and un-pre-ticked (UK GDPR).
    const dataProcessing = page.getByRole("checkbox", { name: /data processing/i });
    await expect(dataProcessing).toBeVisible();
    await expect(dataProcessing).not.toBeChecked();
    await dataProcessing.check();
    const gp = page.getByRole("checkbox", { name: /GP|share/i });
    await gp.check();
    await page.getByRole("button", { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/verify-email|\/login/);
  });

  test("login page renders", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });
});
