import "server-only";
import { db } from "./db";
import { appUrl } from "./env";

type Mail = { to: string; subject: string; html: string };
const FAILURE_KEY = "email.lastFailure";

/** Un service d'envoi est-il configuré ? Hors production, les emails s'affichent dans la console. */
export const emailReady = () => !!(process.env.RESEND_API_KEY || process.env.BREVO_API_KEY) || process.env.NODE_ENV !== "production";

/** Dernier échec d'envoi (effacé dès qu'un email repart). Sert à l'admin et à ne pas bloquer les clients. */
export async function lastEmailFailure(): Promise<{ at: string; message: string } | null> {
  const row = await db.setting.findUnique({ where: { key: FAILURE_KEY } });
  try { return row ? JSON.parse(row.value) : null; } catch { return null; }
}

/** « Nom <adresse> » → { name, email } */
function sender() {
  const raw = process.env.EMAIL_FROM ?? "";
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(raw);
  return m ? { name: m[1] || "IPviral", email: m[2] } : { name: "IPviral", email: raw.trim() };
}

async function deliver({ to, subject, html }: Mail): Promise<string | null> {
  const signal = AbortSignal.timeout(10_000);
  const brevo = process.env.BREVO_API_KEY;
  const res = brevo
    ? await fetch(process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email", {
        method: "POST", signal,
        headers: { "api-key": brevo, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ sender: sender(), to: [{ email: to }], subject, htmlContent: html }),
      })
    : await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
        method: "POST", signal,
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html }),
      });
  return res.ok ? null : `${brevo ? "Brevo" : "Resend"} ${res.status}: ${(await res.text()).slice(0, 400)}`;
}

/** Envoie un email. Ne lève jamais d'erreur : retourne false si l'envoi a échoué. */
export async function sendEmail(mail: Mail): Promise<boolean> {
  if (!process.env.RESEND_API_KEY && !process.env.BREVO_API_KEY) {
    // Les emails contiennent des codes et des identifiants : leur contenu ne va dans les journaux qu'en développement.
    if (process.env.NODE_ENV !== "production") console.log(`[email:dev] to=${mail.to} subject="${mail.subject}"\n${mail.html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
    else console.warn("[email] aucun service configuré, email non envoyé :", mail.subject);
    return process.env.NODE_ENV !== "production";
  }
  const error = await deliver({ ...mail, html: layout(mail.subject, mail.html) }).catch((e) => (e instanceof Error ? e.message : String(e)));
  if (error) {
    console.error("[email] échec", error);
    const value = JSON.stringify({ at: new Date().toISOString(), message: error });
    await db.setting.upsert({ where: { key: FAILURE_KEY }, update: { value }, create: { key: FAILURE_KEY, value } }).catch(() => {});
    return false;
  }
  await db.setting.deleteMany({ where: { key: FAILURE_KEY } }).catch(() => {});
  return true;
}

/** Message de sécurité : envoyé après tout changement sensible pour que le titulaire puisse réagir. */
export const securityEmail = (to: string, subject: string, lines: string[]) =>
  sendEmail({
    to, subject,
    html: `${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}<p>Si ce n'est pas vous, <a href="${appUrl()}/mot-de-passe-oublie">changez votre mot de passe</a> tout de suite : toutes les sessions ouvertes seront coupées.</p>`,
  });

export const codeEmail = (to: string, subject: string, intro: string, code: string) =>
  sendEmail({
    to, subject,
    html: `<p>${escapeHtml(intro)}</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:24px 0">${code}</p><p>Ce code est valable 15 minutes. Ne le donnez à personne, pas même à notre équipe.</p>`,
  });

export async function alertAdmin(subject: string, body: string) {
  const to = process.env.ADMIN_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (to) await sendEmail({ to, subject: `[ADMIN] ${subject}`, html: `<pre style="white-space:pre-wrap">${escapeHtml(body)}</pre>` });
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Gabarit commun : logo, texte, pied. Styles en ligne pour les messageries. */
function layout(title: string, body: string) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f3f5f8;font-family:Helvetica,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dde2e9;border-radius:16px">
<tr><td style="padding:28px 32px 0;font-size:24px;letter-spacing:-1px"><b style="color:#0a55ff">IP</b>VIRAL</td></tr>
<tr><td style="padding:20px 32px 32px;font-size:16px;line-height:1.55"><h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>${body}</td></tr>
</table>
<p style="font-size:13px;color:#64748b;margin:20px 0 0">IPviral, <a href="${appUrl()}" style="color:#64748b">${appUrl().replace(/^https?:\/\//, "")}</a></p>
</td></tr></table></body></html>`;
}
