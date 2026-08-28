import { randomBytes, createCipheriv, createDecipheriv } from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96 bits is standard for GCM
export const AUTH_TAG_LENGTH = 16; // 128 bits is standard for GCM

/**
 * Encrypts a string using AES-256-GCM.
 * @param text The plaintext to encrypt (e.g. TOTP secret)
 * @param key The 32-byte encryption key (Buffer)
 * @returns A base64-encoded string containing `iv:ciphertext:authTag`
 */
export function encryptAES256GCM(text: string, key: Buffer): string {
  if (key.length !== 32) {
    throw new Error("Invalid encryption key length. AES-256 requires a 32-byte key.");
  }
  
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  
  return [
    iv.toString("base64"),
    encrypted.toString("base64"),
    authTag.toString("base64"),
  ].join(":");
}

/**
 * Decrypts a string that was encrypted with `encryptAES256GCM`.
 * @param encryptedString The base64-encoded string (`iv:ciphertext:authTag`)
 * @param key The 32-byte encryption key (Buffer)
 * @returns The decrypted plaintext string
 */
export function decryptAES256GCM(encryptedString: string, key: Buffer): string {
  if (key.length !== 32) {
    throw new Error("Invalid encryption key length. AES-256 requires a 32-byte key.");
  }
  
  const parts = encryptedString.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format.");
  }
  
  const [ivBase64, encryptedBase64, authTagBase64] = parts as [string, string, string];
  const iv = Buffer.from(ivBase64, "base64");
  const encrypted = Buffer.from(encryptedBase64, "base64");
  const authTag = Buffer.from(authTagBase64, "base64");
  
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

let DUMMY_HASH_CACHE: string | null = null;

export async function getDummyHash(): Promise<string> {
  const argon2 = await import("argon2");
  if (DUMMY_HASH_CACHE) return DUMMY_HASH_CACHE;
  DUMMY_HASH_CACHE = await argon2.hash("dummy-password-for-timing-parity", {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
  return DUMMY_HASH_CACHE;
}

export function deriveMfaKey(mfaSecret: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(mfaSecret)) {
    throw new Error(
      "MFA_SECRET must be exactly 64 hex characters (32 bytes). " +
      "Generate with: openssl rand -hex 32",
    );
  }
  return Buffer.from(mfaSecret, "hex");
}
