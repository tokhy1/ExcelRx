// Idempotency key lifecycle for checkout.
//
// An idempotency key is single-use per PURCHASE. The same checkout attempt
// (StrictMode double-invoke, remount, accidental double-click, browser refresh)
// must reuse the SAME key so the backend returns the same order instead of
// creating duplicates. But a genuinely NEW purchase — including re-checking-out
// the same consultation after a completed order, or changing the quantity — MUST
// use a NEW key. Reusing a finished key's Stripe PaymentIntent with different
// parameters makes Stripe reject it with
// "Keys for idempotent requests can only be used with the same parameters".
//
// The key is therefore:
//  - stable for the EXACT same (consultation, variant, quantity), so retries
//    within one attempt dedupe;
//  - regenerated when any of those parameters change;
//  - cleared from sessionStorage after a successful payment (see
//    clearCheckoutIdempotencyKeys, called from the success page and on submit),
//    so the next checkout starts a fresh purchase with a fresh key.

export function getCheckoutIdempotencyKey(
  consultationId: string,
  variantId: string,
  quantity: number,
): string {
  const identity = `${consultationId || "none"}__${variantId || "none"}__${quantity}`;
  const storageKey = `checkout_idem_${identity}`;
  if (typeof window !== "undefined") {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const key = `cko_${crypto.randomUUID()}`;
    window.sessionStorage.setItem(storageKey, key);
    return key;
  }
  return `cko_${Math.random().toString(36).slice(2)}`;
}

export function clearCheckoutIdempotencyKeys(): void {
  if (typeof window === "undefined") return;
  const toRemove: string[] = [];
  for (let i = 0; i < window.sessionStorage.length; i++) {
    const k = window.sessionStorage.key(i);
    if (k && k.startsWith("checkout_idem_")) toRemove.push(k);
  }
  toRemove.forEach((k) => window.sessionStorage.removeItem(k));
}

/**
 * Idempotency key for a CART-based checkout.
 *
 * The key is stable for the EXACT cart contents (sorted variantId:qty pairs +
 * userId), so retries / StrictMode remounts / double-clicks within one purchase
 * attempt reuse the SAME order (dedup). Changing anything in the cart produces a
 * DIFFERENT identity and therefore a NEW key — preventing Stripe's
 * "keys can only be used with the same parameters" error (BUG-26) while never
 * reusing a finished key for a new purchase. The random key is stored in
 * sessionStorage per cart signature and cleared on successful payment via
 * `clearCheckoutIdempotencyKeys`.
 */
export function getCheckoutIdempotencyKeyForCart(
  items: Array<{ variantId: string; quantity: number }>,
  userId: string,
): string {
  const signature = items
    .map((i) => `${i.variantId}:${i.quantity}`)
    .sort()
    .join("|");
  const identity = `cart__${userId || "none"}__${signature}`;
  const storageKey = `checkout_idem_${identity}`;
  if (typeof window !== "undefined") {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const key = `cko_${crypto.randomUUID()}`;
    window.sessionStorage.setItem(storageKey, key);
    return key;
  }
  return `cko_${Math.random().toString(36).slice(2)}`;
}
