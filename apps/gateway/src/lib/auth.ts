import crypto from "node:crypto";

/**
 * Validate the X-Gateway-Token header against GATEWAY_SECRET env var.
 * Uses constant-time comparison to prevent timing attacks.
 */
export function validateGatewayToken(headerValue: string | null): boolean {
  const secret = process.env.GATEWAY_SECRET;
  if (!secret) {
    console.error("[gateway] GATEWAY_SECRET env var is not set");
    return false;
  }
  if (!headerValue) {
    return false;
  }

  const hashA = crypto.createHash("sha256").update(headerValue).digest();
  const hashB = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
