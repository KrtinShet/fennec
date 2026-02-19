import crypto from "node:crypto";

let _privateKey: crypto.KeyObject | null = null;
let _publicKey: crypto.KeyObject | null = null;

function parsePemFromEnv(envValue: string): string {
  // Support both literal PEM and base64-encoded PEM (for env vars that can't hold newlines)
  if (envValue.startsWith("-----BEGIN")) {
    return envValue;
  }
  return Buffer.from(envValue, "base64").toString("utf-8");
}

export function getPrivateKey(): crypto.KeyObject {
  if (_privateKey) return _privateKey;

  const raw = process.env.JWT_PRIVATE_KEY;
  if (!raw) {
    throw new Error(
      "JWT_PRIVATE_KEY is not set. Generate with: openssl genrsa -out private.pem 2048",
    );
  }

  try {
    _privateKey = crypto.createPrivateKey(parsePemFromEnv(raw));
  } catch (err) {
    throw new Error(
      `JWT_PRIVATE_KEY could not be parsed as a valid PEM private key: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  return _privateKey;
}

export function getPublicKey(): crypto.KeyObject {
  if (_publicKey) return _publicKey;

  const raw = process.env.JWT_PUBLIC_KEY;
  if (!raw) {
    throw new Error(
      "JWT_PUBLIC_KEY is not set. Generate with: openssl rsa -in private.pem -pubout -out public.pem",
    );
  }

  try {
    _publicKey = crypto.createPublicKey(parsePemFromEnv(raw));
  } catch (err) {
    throw new Error(
      `JWT_PUBLIC_KEY could not be parsed as a valid PEM public key: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  return _publicKey;
}

/** Reset cached keys (for testing) */
export function _resetKeys(): void {
  _privateKey = null;
  _publicKey = null;
}
