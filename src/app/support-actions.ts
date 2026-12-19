"use server";

import { z } from "zod";
import type { FormState } from "@/app/actions";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { alertAdmin } from "@/lib/email";
import { rateLimit } from "@/lib/ratelimit";
import { clientInfo } from "@/lib/request";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(254).email("Adresse email invalide."),
  subject: z.string().trim().min(1, "Choisissez un sujet.").max(80),
  message: z.string().trim().min(10, "Décrivez votre demande en quelques mots.").max(4000),
});

export async function supportAction(_: FormState, fd: FormData): Promise<FormState> {
  const done = { ok: "Message envoyé. Nous vous répondons par email." };
  if (fd.get("website")) return done;
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { ip } = await clientInfo();
  if (!(await rateLimit(`support:${ip}`, 5, 60 * 60_000)) || !(await rateLimit("support:all", 200, 60 * 60_000))) return { error: "Vous avez déjà envoyé plusieurs messages. Réessayez dans une heure." };
  const user = await currentUser();
  await db.supportMessage.create({ data: { ...p.data, userId: user?.id } });
  await alertAdmin(`Support : ${p.data.subject}`, `De : ${p.data.email}${user ? ` (client ${user.email})` : ""}\n\n${p.data.message}`);
  return done;
}
