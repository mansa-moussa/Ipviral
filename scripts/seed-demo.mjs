// Au démarrage en MODE DÉMO uniquement : crée des comptes fournisseurs simulés s'il n'y en a aucun.
// Sans effet si DEMO_MODE != "true" ou si des comptes existent déjà (les vrais comptes ne sont jamais touchés).
import { createCipheriv, createHash, randomBytes } from "crypto";
import { PrismaClient } from "@prisma/client";

if (process.env.DEMO_MODE !== "true") process.exit(0);
const db = new PrismaClient();
const raw = process.env.ENCRYPTION_KEY ?? "";
if (raw.length < 32) throw new Error("ENCRYPTION_KEY manquant");
const key = createHash("sha256").update(raw, "utf8").digest();
const encrypt = (s) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const d = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), d.toString("base64")].join(":");
};
try {
  if ((await db.providerAccount.count()) === 0) {
    await db.providerAccount.createMany({
      data: [
        { label: "IPRoyal-Demo", provider: "IPROYAL", apiKeyEnc: encrypt("mock:10:1.20"), balanceUsd: 10, costPerIpMonthUsd: 1.2, lowBalanceUsd: 3, priority: 1 },
        { label: "ProxyWing-Demo", provider: "PROXYWING", apiKeyEnc: encrypt("mock:200:1.38"), balanceUsd: 200, costPerIpMonthUsd: 1.38, lowBalanceUsd: 20, priority: 10 },
      ],
    });
    console.log("[seed-demo] comptes fournisseurs simulés créés");
  }
} finally {
  await db.$disconnect();
}
