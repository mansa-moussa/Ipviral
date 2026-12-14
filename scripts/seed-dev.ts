// Comptes fournisseurs simulés pour le dev : npm run seed:dev
// IPRoyal-01 n'a que 3 $ (≈ 2 IP-mois) pour tester la bascule vers ProxyWing.
import { createCipheriv, createHash, randomBytes } from "crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const key = createHash("sha256").update(process.env.ENCRYPTION_KEY ?? "", "utf8").digest();
function encrypt(s: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const d = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), d.toString("base64")].join(":");
}
const accounts = [
  { label: "IPRoyal-01", provider: "IPROYAL" as const, apiKeyEnc: encrypt("mock:3:1.20"), balanceUsd: 3, costPerIpMonthUsd: 1.2, lowBalanceUsd: 2, priority: 1 },
  { label: "IPRoyal-02", provider: "IPROYAL" as const, apiKeyEnc: encrypt("mock:0:1.20"), balanceUsd: 0, costPerIpMonthUsd: 1.2, lowBalanceUsd: 2, priority: 2 },
  { label: "ProxyWing-Main", provider: "PROXYWING" as const, apiKeyEnc: encrypt("mock:50:1.38"), balanceUsd: 50, costPerIpMonthUsd: 1.38, lowBalanceUsd: 20, priority: 10 },
];
(async () => {
  if (process.env.NODE_ENV === "production") throw new Error("seed-dev interdit en production");
  for (const a of accounts) await db.providerAccount.upsert({ where: { label: a.label }, update: a, create: a });
  console.log("Comptes mock créés :", accounts.map((a) => a.label).join(", "));
})().finally(() => db.$disconnect());
