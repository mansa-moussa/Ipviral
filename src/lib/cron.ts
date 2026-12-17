import { appUrl } from "@/lib/env";
import "server-only";
import { countryName } from "./countries";
import { db } from "./db";
import { alertAdmin, sendEmail } from "./email";
import { retryFailedFulfillments } from "./orders";
import { syncBalances } from "./providers";

const DAY = 24 * 3600 * 1000;

export async function runDailyJobs(now = new Date()) {
  // 1. Rappel J-3 (une seule fois par période grâce à reminderSentAt, remis à null au renouvellement)
  const soon = await db.proxy.findMany({
    where: { status: "ACTIVE", reminderSentAt: null, expiresAt: { gt: now, lte: new Date(now.getTime() + 3 * DAY) } },
    include: { user: true },
  });
  for (const p of soon) {
    const name = countryName(p.countryCode);
    await sendEmail({
      to: p.user.email,
      subject: `Votre IP ${name} expire bientôt`,
      html: `<p>Votre IP ${name} <b>${p.ipAddress}</b> expire le ${p.expiresAt.toLocaleDateString("fr-FR")}.</p><p>Renouvelez-la maintenant pour conserver la même adresse IP : <a href="${appUrl()}/dashboard">Prolonger cette IP</a>.</p>`,
    });
    await db.proxy.update({ where: { id: p.id }, data: { reminderSentAt: now } });
  }

  // 2. Expiration
  const expired = await db.proxy.updateMany({ where: { status: "ACTIVE", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });

  // 3. Relance des livraisons payées mais échouées
  const retried = await retryFailedFulfillments();

  // 4. Soldes de tous les comptes du pool (+ désactivation / réactivation automatique)
  const accounts = await syncBalances();

  // 5. Crédits qui expirent dans 14 jours avec du solde restant : alerte admin
  const expiring = await db.providerAccount.findMany({
    where: { creditsExpireAt: { gt: now, lte: new Date(now.getTime() + 14 * DAY) }, balanceUsd: { gt: 1 } },
  });
  if (expiring.length)
    await alertAdmin("Crédits fournisseur bientôt expirés", expiring.map((a) => `${a.label} : ${Number(a.balanceUsd).toFixed(2)} $ perdus le ${a.creditsExpireAt!.toLocaleDateString("fr-FR")}. Passez-le en priorité 0 pour l'utiliser d'abord.`).join("\n"));
  return { reminders: soon.length, expired: expired.count, retried, accounts };
}

/**
 * Filet de sécurité sans service CRON payant : au plus une exécution par 20 h, déclenchée
 * par le trafic du site. La réclamation est atomique (une seule instance l'exécute).
 */
let lastCheck = 0;
export async function maybeRunDailyJobs() {
  // Évite deux écritures en base à chaque page : on ne vérifie qu'une fois toutes les 10 minutes par serveur.
  if (Date.now() - lastCheck < 10 * 60_000) return;
  lastCheck = Date.now();
  const KEY = "lastDailyRun";
  const now = new Date();
  const threshold = new Date(now.getTime() - 20 * 3600 * 1000).toISOString();
  await db.setting.createMany({ data: [{ key: KEY, value: new Date(0).toISOString() }], skipDuplicates: true });
  const claimed = await db.setting.updateMany({ where: { key: KEY, value: { lt: threshold } }, data: { value: now.toISOString() } });
  if (claimed.count === 0) return;
  try {
    console.log("[daily]", JSON.stringify(await runDailyJobs(now)));
  } catch (e) {
    console.error("[daily] échec", e);
  }
}
