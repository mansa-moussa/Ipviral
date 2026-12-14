import "server-only";

type Mail = { to: string; subject: string; html: string };

export async function sendEmail({ to, subject, html }: Mail) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:dev] to=${to} subject="${subject}"\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html }),
  });
  if (!res.ok) console.error("[email] échec", res.status, await res.text());
}

export async function alertAdmin(subject: string, body: string) {
  const to = process.env.ADMIN_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (to) await sendEmail({ to, subject: `[ADMIN] ${subject}`, html: `<pre>${escapeHtml(body)}</pre>` });
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
