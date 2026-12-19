import "server-only";
import { headers } from "next/headers";

/**
 * Adresse IP et navigateur du visiteur. Sur Render, Cloudflare écrit cf-connecting-ip : le visiteur ne peut pas
 * la falsifier, contrairement au début de x-forwarded-for.
 */
export async function clientInfo() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  const ip = (h.get("cf-connecting-ip") ?? forwarded.at(-1) ?? "local").slice(0, 45);
  return { ip, userAgent: h.get("user-agent")?.slice(0, 400) ?? null };
}
