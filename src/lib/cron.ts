import "server-only";
import { country } from "./catalog";
import { db } from "./db";
import { alertAdmin, sendEmail } from "./email";
import { retryFailedFulfillments } from "./orders";
import { proxyProvider } from "./providers";

const DAY = 24 * 3600 * 1000;

export async function runDailyJobs(now = new Date()) {
  // 1. Rappel J-3 (une seule fois par période grâce à reminderSentAt, remis à null au renouvellement)
  const soon = await db.proxy.findMany({
    where: { status: "ACTIVE", reminderSentAt: null, expiresAt: { gt: now, lte: new Date(now.getTime() + 3 * DAY) } },
    include: { user: true },
  });
  for (const p of soon) {
    const c = country(p.countryCode);
    await sendEmail({
      to: p.user.email,
      subject: `Votre IP ${c?.name ?? p.countryCode} expire bientôt`,
      html: `<p>Votre IP ${c?.name ?? ""} <b>${p.ipAddress}</b> expire le ${p.expiresAt.toLocaleDateString("fr-FR")}.</p><p>Renouvelez-la maintenant pour conserver la même adresse IP : <a href="${process.env.APP_URL}/dashboard">Prolonger cette IP</a>.</p>`,
    });
    await db.proxy.update({ where: { id: p.id }, data: { reminderSentAt: now } });
  }

  // 2. Expiration
  const expired = await db.proxy.updateMany({ where: { status: "ACTIVE", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });

  // 3. Relance des livraisons payées mais échouées
  const retried = await retryFailedFulfillments();

  // 4. Solde revendeur
  let balance: number | null = null;
  try {
    balance = await proxyProvider().balanceUsd();
    const threshold = Number(process.env.PROXYWING_LOW_BALANCE_USD ?? 20);
    if (balance < threshold) await alertAdmin("Solde ProxyWing bas", `Solde : ${balance} $ (seuil ${threshold} $). Les nouvelles commandes vont échouer si le solde est épuisé.`);
  } catch (e) {
    await alertAdmin("Lecture solde ProxyWing impossible", String(e));
  }
  return { reminders: soon.length, expired: expired.count, retried, balance };
}
