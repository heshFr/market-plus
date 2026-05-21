import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// AES-256-GCM. Key is 32 bytes encoded base64 in BROKER_ENCRYPTION_KEY.
// Stored payload layout: [12-byte iv][16-byte authTag][ciphertext]

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function getKey(): Buffer {
  const raw = process.env.BROKER_ENCRYPTION_KEY;
  if (!raw) throw new Error("BROKER_ENCRYPTION_KEY missing");
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error(`BROKER_ENCRYPTION_KEY must decode to 32 bytes (got ${buf.length})`);
  return buf;
}

export function encryptCredentials(payload: Record<string, unknown>): Buffer {
  const key = getKey();
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]);
}

export function decryptCredentials<T = Record<string, unknown>>(blob: Buffer): T {
  const key = getKey();
  const iv = blob.subarray(0, IV_LEN);
  const tag = blob.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ciphertext = blob.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plaintext.toString("utf8")) as T;
}
