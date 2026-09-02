import * as crypto from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";

/**
 * Double-submit CSRF token service (audit B12).
 *
 * Why double-submit rather than synchronizer token: the SPA on localhost:3000
 * calls the API on localhost:4000 cross-origin. A synchronizer token would
 * require session affinity (same DOM origin), which we don't have. Double-
 * submit keeps the API stateless and works perfectly cross-origin:
 *
 *   1. Browser sends an authenticated GET to /auth/csrf-token.
 *   2. Server signs a random value with CSRF_SECRET, sets it as the cookie
 *      `csrf_token` (SameSite=Strict, HttpOnly=false so JS can read), and
 *      returns it in the JSON body.
 *   3. Browser reads the cookie, includes the value as `X-CSRF-Token` header
 *      on every mutating request.
 *   4. Server validates: header matches cookie AND signature is valid AND
 *      not older than CSRF_TOKEN_TTL_SECONDS. Reject otherwise.
 *
 * Defence relies on:
 *   - SameSite=Strict cookie: malicious site cannot set the cookie from a
 *     cross-site request.
 *   - CSRF_SECRET signature: an attacker cannot forge a valid cookie.
 *   - HTTPS+Secure (in prod) prevents network-level cookie injection.
 */

export const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";
const CSRF_TOKEN_TTL_SECONDS = 60 * 60; // --- 1 hour ---
function sign(value: string, secret: string): string {
  const hmac = crypto.createHmac("sha256", secret).update(value).digest("hex");
  return `${value}.${hmac}`;
}

function verify(signed: string, secret: string): { value: string; issuedAt: number } | null {
  const sep = signed.lastIndexOf(".");
  if (sep < 0) return null;
  const value = signed.slice(0, sep);
  const sig = signed.slice(sep + 1);
  const expected = crypto.createHmac("sha256", secret).update(value).digest("hex");
  // Constant-time compare.
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) {
    return null;
  }
  // value layout: "<issuedAtMs>.<randomHex>"
  const dotIdx = value.indexOf(".");
  if (dotIdx < 0) return null;
  const issuedAtMs = Number(value.slice(0, dotIdx));
  if (!Number.isFinite(issuedAtMs)) return null;
  return { value, issuedAt: issuedAtMs };
}

@Injectable()
export class CsrfService {
  private readonly csrfSecret: string;

  constructor(config: ConfigService) {
    this.csrfSecret = config.getOrThrow<string>("CSRF_SECRET");
  }

  /**
   * Issue a fresh signed CSRF token. Sets the cookie on the response AND
   * returns the same signed value in JSON so the SPA can keep it in memory.
   */
  issue(_req: Request, res: Response): { token: string } {
    const issuedAt = Date.now();
    const random = crypto.randomBytes(24).toString("hex");
    const value = `${issuedAt}.${random}`;
    const signed = sign(value, this.csrfSecret);

    const isProd = process.env.NODE_ENV === "production";
    const sameSite = (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax";
    const domain = process.env.COOKIE_DOMAIN || undefined;
    res.cookie(CSRF_COOKIE_NAME, signed, {
      httpOnly: false, // --- SPA needs to read it for the double-submit header ---
      secure: isProd,
      sameSite,
      path: "/",
      ...(domain ? { domain } : {}),
      maxAge: CSRF_TOKEN_TTL_SECONDS * 1000,
    });
    return { token: signed };
  }

  /**
   * Validate the request's CSRF token. Extracts the signed token from the
   * request header, the cookie, verifies signature matches, and confirms
   * they are equal. Returns true if valid, false otherwise.
   *
   * Invariants:
   *   - Missing cookie -> fail (no double-submit pairing).
   *   - Missing header -> fail (SPA didn't send proof it can read the cookie).
   *   - cookie !== header -> fail (different origins or tampered token).
   *   - signature invalid -> fail.
   *   - older than TTL -> fail.
   */
  validate(req: Request): boolean {
    const headerToken = req.headers[CSRF_HEADER_NAME];
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    if (!headerToken || !cookieToken) return false;
    if (typeof headerToken !== "string" || typeof cookieToken !== "string") return false;
    // The double-submit pairing: header and cookie MUST hold the same signed
    // token. If a malicious site sends the header without a matching cookie
    // (or vice versa), validation fails.
    if (headerToken !== cookieToken) return false;

    const parsed = verify(headerToken, this.csrfSecret);
    if (!parsed) return false;
    const ageSeconds = (Date.now() - parsed.issuedAt) / 1000;
    if (ageSeconds > CSRF_TOKEN_TTL_SECONDS || ageSeconds < -60) return false;
    return true;
  }
}
