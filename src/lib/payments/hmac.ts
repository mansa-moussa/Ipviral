import { createHmac, timingSafeEqual } from "crypto";

export function hmacSha256Hex(secret: string, body: string) {
  return createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

export function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
