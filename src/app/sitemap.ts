import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/env";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/pays", "/support", "/register", "/login", "/cgu", "/confidentialite", "/remboursement"].map((p) => ({ url: `${appUrl()}${p}`, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.6 : 1 }));
}
