import "server-only";
import type { Proof } from "@/components/AccountForms";
import { RECENT_MS, requireSession } from "./auth";
import { db } from "./db";

/** Compte complet et preuves à demander, pour les pages de paramètres. */
export async function accountFor(path: string) {
  const session = await requireSession(path);
  const user = await db.user.findUniqueOrThrow({ where: { id: session.userId } });
  const proof: Proof = {
    password: !!user.passwordHash,
    code: !!user.totpEnabledAt,
    google: !user.passwordHash && Date.now() - session.createdAt.getTime() > RECENT_MS - 60_000,
  };
  return { session, user, proof };
}
