import * as crypto from "node:crypto";
import * as argon2 from "argon2";

/**
 * Opaque-token generation & verification utilities.
 *
 * Design rationale (see audit B2):
 *
 * Three token tables (refresh_tokens, email_verifications, password_resets)
 * store TWO hashes per row:
 *
 *   - `token_lookup_hash` (char(64), UNIQUE, indexed)
 *       = SHA-256 hex of the raw token.
 *       Used for O(1) indexed lookup at verify time. Replaces the previous
 *       O(N) full-table scan that ran `argon2.verify` against every row.
 *
 *   - `token_hash` (varchar(255))
 *       = Argon2id hash of the raw token.
 *       Defence-in-depth: even if the DB `token_lookup_hash` column is
 *       dumped, no usable token leaks. (Server-generated 122-bit random UUIDs
 *       already have enough entropy that Argon2 is not strictly necessary —
 *       SHA-256 alone would suffice — but we keeping both for layering.)
 *
 * Tokens are 122-bit random uuidv4 / crypto.randomUUID strings; the lookup
 * hash provides constant-time O(1) verification, eliminating the previous
 * per-row Argon2 timing oracle.
 */

const ARGON2_PARAMS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
  raw: false,
} as const;

export interface GeneratedToken {
  /** The raw opaque token. Returned to the user / put in an email link / set as a cookie. Never written to the DB. */
  raw: string;
  /** SHA-256 hex of the raw token (64 chars). Stored in `token_lookup_hash` column. Indexed and unique. */
  lookupHash: string;
  /** Argon2id hash of the raw token. Stored in `token_hash` column. Defence-in-depth. */
  argonHash: string;
}

/** Compute the deterministic O(1) SHA-256 lookup hash for a raw opaque token. */
export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Generate an opaque random token + its two hashes.
 *
 * Uses Node's `crypto.randomUUID()` (CSPRNG-backed, 122 bits of entropy) so
 * we don't need the `uuid` npm package.
 */
export async function generateOpaqueToken(): Promise<GeneratedToken> {
  const raw = crypto.randomUUID();
  const lookupHash = sha256Hex(raw);
  const argonHash = await argon2.hash(raw, ARGON2_PARAMS);
  return { raw, lookupHash, argonHash };
}

/** Hash a raw token's lookup hash only (no Argon2). Useful for the email verify path. */
export function lookupHashOf(rawToken: string): string {
  return sha256Hex(rawToken);
}

/** Verify that a raw token matches both the stored lookup hash and the stored Argon2 hash. */
export async function verifyOpaqueToken(
  rawToken: string,
  storedLookupHash: string,
  storedArgonHash: string,
): Promise<boolean> {
  // The lookup-hash check is constant-time-ish (SHA-256 comparison is hash-vs-hash).
  if (sha256Hex(rawToken) !== storedLookupHash) return false;
  // The Argon2 check is the real verifier — deliberate slowness would make a
  // dumped Argon2 hash expensive to brute-force. We keep it as defence-in-depth.
  try {
    return await argon2.verify(storedArgonHash, rawToken);
  } catch {
    return false;
  }
}

/**
 * Compute a stable device fingerprint for `user_devices` (audit B10).
 *
 * `deviceId = sha256(trimmed-userAgent + " | " + /24-prefix-of-IP)`. Same
 * (UA, /24-IP) tuple → same deviceId → "known device".
 *
 * The /24 prefix is used (instead of the full IP) so that minor IP changes
 * within a household/mobile network still count as the same device, but
 * genuinely new networks trigger the "new device" notification.
 */
export function computeDeviceId(userAgent: string | undefined, ip: string | undefined): string {
  const ua = (userAgent ?? "").trim().slice(0, 512);
  const rawIp = ip ?? "";
  let ipPrefix = rawIp;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(rawIp)) {
    const parts = rawIp.split(".");
    ipPrefix = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  return sha256Hex(`${ua} | ${ipPrefix}`);
}
