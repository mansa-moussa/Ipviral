import "server-only";
import { createHash } from "crypto";
import { db } from "./db";

/**
 * Limite de tentatives par fenêtre de temps. Le compteur est en base : un redémarrage ne le remet pas à zéro.
 * La clé (adresse IP, email) est enregistrée sous forme d'empreinte.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const id = createHash("sha256").update(key).digest("hex");
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${id}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return rows[0].count <= limit;
}

export const clearRateLimit = (key: string) =>
  db.rateLimit.deleteMany({ where: { key: createHash("sha256").update(key).digest("hex") } });
