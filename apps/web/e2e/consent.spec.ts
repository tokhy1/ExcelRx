import { test, expect } from "@playwright/test";

const CONSENT_STORAGE_KEY = "excelrx_cookie_consent";
const CONSENT_COOKIE_NAME = "excelrx_consent";

/**
 * Helper: clear all consent state so each test starts with a fresh undecided visitor.
 */
async function clearConsent(page: import("@playwright/test").Page) {
  await page.context().clearCookies();
  await page.evaluate((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignored
    }
  }, CONSENT_STORAGE_KEY);
}

test.describe("Cookie Consent Banner", () => {
  test.beforeEach(async ({ page }) => {
    // Navigate first so we have a context to clear storage on
    await page.goto("/");
    await clearConsent(page);
    // Reload so the app sees no stored consent
    await page.reload();
  });

  test("banner is visible for an undecided visitor", async ({ page }) => {
    const banner = page.getByRole("region", { name: /cookie consent/i });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("button", { name: /accept all/i })).toBeVisible();
    await expect(banner.getByRole("button", { name: /reject all/i })).toBeVisible();
    await expect(banner.getByRole("button", { name: /manage preferences/i })).toBeVisible();
  });

  test("Accept all — sets consent, hides banner on reload", async ({ page }) => {
    await page.getByRole("button", { name: /accept all/i }).click();

    // Banner must disappear immediately
    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();

    // Reload and verify banner stays hidden (consent was persisted)
    await page.reload();
    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();

    // Verify localStorage was written
    const storedRaw = await page.evaluate((key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }, CONSENT_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    const stored = JSON.parse(storedRaw!);
    expect(stored.status).toBe("accepted");
    expect(stored.analytics).toBe(true);
    expect(stored.marketing).toBe(true);
    expect(stored.necessary).toBe(true);

    // Verify first-party cookie was set
    const cookies = await page.context().cookies();
    const consentCookie = cookies.find((c) => c.name === CONSENT_COOKIE_NAME);
    expect(consentCookie).toBeDefined();
  });

  test("Reject all — sets consent to rejected, hides banner on reload", async ({ page }) => {
    await page.getByRole("button", { name: /reject all/i }).click();

    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();

    await page.reload();
    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();

    const storedRaw = await page.evaluate((key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }, CONSENT_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    const stored = JSON.parse(storedRaw!);
    expect(stored.status).toBe("rejected");
    expect(stored.analytics).toBe(false);
    expect(stored.marketing).toBe(false);
    expect(stored.necessary).toBe(true);
  });

  test("Manage preferences — can save custom choices", async ({ page }) => {
    const banner = page.getByRole("region", { name: /cookie consent/i });

    // Open manage section
    await banner.getByRole("button", { name: /manage preferences/i }).click();
    await expect(banner.getByRole("checkbox", { name: /analytics/i })).toBeVisible();
    await expect(banner.getByRole("checkbox", { name: /marketing/i })).toBeVisible();

    // Enable analytics, leave marketing off
    await banner.getByRole("checkbox", { name: /analytics/i }).check();
    await banner.getByRole("button", { name: /save preferences/i }).click();

    await expect(banner).not.toBeVisible();

    const storedRaw = await page.evaluate((key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }, CONSENT_STORAGE_KEY);
    const stored = JSON.parse(storedRaw!);
    expect(stored.status).toBe("custom");
    expect(stored.analytics).toBe(true);
    expect(stored.marketing).toBe(false);
  });

  test("openConsentPreferences event re-opens preferences from footer link", async ({ page }) => {
    // Accept first to dismiss banner
    await page.getByRole("button", { name: /accept all/i }).click();
    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();

    // Click "Cookie preferences" in footer
    await page
      .getByRole("navigation", { name: /footer navigation/i })
      .getByRole("button", { name: /cookie preferences/i })
      .click();

    // Banner should reappear in manage mode (showing current settings)
    const banner = page.getByRole("region", { name: /cookie consent/i });
    await expect(banner).toBeVisible();
  });

  test("banner does not appear on reload when consent already stored", async ({ page }) => {
    // Pre-seed consent directly so we don't rely on UI interaction
    await page.evaluate(
      ({ key, val }) => {
        try {
          localStorage.setItem(key, val);
        } catch {
          // ignored
        }
      },
      {
        key: CONSENT_STORAGE_KEY,
        val: JSON.stringify({
          version: 1,
          status: "accepted",
          necessary: true,
          analytics: true,
          marketing: true,
          updatedAt: new Date().toISOString(),
        }),
      },
    );
    await page.reload();
    // Banner should remain hidden
    await expect(page.getByRole("region", { name: /cookie consent/i })).not.toBeVisible();
  });
});
