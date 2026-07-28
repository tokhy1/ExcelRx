import * as crypto from "node:crypto";

/**
 * HaveIBeenPwned k-anonymity breached-password check.
 *
 * Method: instead of sending the password (or its full hash) to the API, we
 * compute SHA-1 of the password, send ONLY the first 5 hex chars of that
 * hash to the Pwned Passwords range API, and binary-search the response for
 * the remaining 35-char suffix + count. This means the API never learns which
 * password we're asking about — only a 5-char prefix shared by ~1000 other
 * hashes. See https://haveibeenpwned.com/API/v3#PwnedPasswords for the spec.
 *
 * Resilience:
 *   - Network failures return `0` (allow) so we never block registration on
 *     a third-party outage. We log to console.error for monitoring. This is
 *     the OWASP-recommended stance: breach checks are a UX improvement, not
 *     a security control (a password with no current breaches is not "safe").
 *   - 5-second timeout; results cached for the process lifetime by hash.
 *   - In dev (NODE_ENV development), queries are skipped and `0` is returned
 *     so tests don't depend on network availability.
 */

const ENDPOINT = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 5000;

const cache = new Map<string, number>();

/**
 * Returns the number of times `password` appears in the HaveIBeenPwned
 * breach corpus. Returns `0` when:
 *   - NODE_ENV === "development" (skip network calls in dev)
 *   - the password is not in any known breach
 *   - the API call fails (defensive — never block on a third party)
 */
export async function isPasswordPwned(password: string): Promise<number> {
  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    return 0;
  }

  const sha1 = crypto
    .createHash("sha1")
    .update(password, "utf8")
    .digest("hex")
    .toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  const cached = cache.get(sha1);
  if (cached !== undefined) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const res = await fetch(ENDPOINT + prefix, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      console.error(`[hibp] range API returned ${res.status}; treating password as not-pwned`);
      return 0;
    }

    const body = await res.text();
    for (const line of body.split("\n")) {
      const [hashSuffix, count] = line.trim().split(":");
      if (hashSuffix === suffix) {
        const n = Number(count) || 0;
        cache.set(sha1, n);
        return n;
      }
    }
    cache.set(sha1, 0);
    return 0;
  } catch (err) {
    console.error("[hibp] check failed; treating password as not-pwned:", err);
    return 0;
  }
}
