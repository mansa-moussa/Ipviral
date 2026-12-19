import { revokeOthersAction, revokeSessionAction } from "@/app/account-actions";
import { LocalTime } from "@/components/LocalTime";
import { SettingPage } from "@/components/Settings";
import { Submit } from "@/components/Submit";
import { IconBadge } from "@/components/ui";
import { accountFor } from "@/lib/account";
import type { EventType } from "@/lib/auth";
import { db } from "@/lib/db";
import { deviceLabel, isPhone } from "@/lib/security/device";

export const metadata = { title: "Appareils et activité" };

const EVENTS: Record<EventType, [string, "tone-ok" | "tone-warn" | "tone-bad" | "tone-off" | "tone-info"]> = {
  SIGNUP: ["Création du compte", "tone-info"],
  LOGIN: ["Connexion", "tone-ok"],
  LOGIN_GOOGLE: ["Connexion avec Google", "tone-ok"],
  LOGIN_FAILED: ["Mot de passe refusé", "tone-bad"],
  PASSWORD_CHANGED: ["Mot de passe changé", "tone-warn"],
  PASSWORD_RESET: ["Mot de passe réinitialisé", "tone-warn"],
  EMAIL_VERIFIED: ["Email confirmé", "tone-info"],
  EMAIL_CHANGED: ["Email changé", "tone-warn"],
  TOTP_ON: ["Double authentification activée", "tone-info"],
  TOTP_OFF: ["Double authentification désactivée", "tone-warn"],
  RECOVERY_USED: ["Code de secours utilisé", "tone-warn"],
  GOOGLE_LINKED: ["Google associé", "tone-info"],
  GOOGLE_UNLINKED: ["Google dissocié", "tone-warn"],
  SESSIONS_REVOKED: ["Autres appareils déconnectés", "tone-info"],
};

export default async function Page() {
  const { session, user } = await accountFor("/dashboard/compte/appareils");
  const [sessions, events] = await Promise.all([
    db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" }, take: 50 }),
    db.securityEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 25 }),
  ]);
  return (
    <SettingPage title="Appareils et activité" intro="Vous ne reconnaissez pas une ligne ? Déconnectez l'appareil et changez votre mot de passe." wide>
      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Appareils connectés</h2>
          {sessions.length > 1 && <form action={revokeOthersAction}><Submit className="btn-outline">Déconnecter les autres</Submit></form>}
        </div>
        <ul className="mt-3 divide-y divide-line">
          {[...sessions].sort((a, b) => Number(b.id === session.id) - Number(a.id === session.id)).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <IconBadge name={isPhone(s.userAgent) ? "phone" : "laptop"} size={40} />
              <div className="min-w-0 flex-[1_1_200px]">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{deviceLabel(s.userAgent)}{s.id === session.id && <span className="chip tone-ok">Cet appareil</span>}</p>
                <p className="mt-0.5 text-sm text-muted">IP {s.ip ?? "inconnue"}, actif le <LocalTime iso={(s.id === session.id ? new Date() : s.lastSeenAt).toISOString()} /></p>
              </div>
              {s.id !== session.id && <form action={revokeSessionAction}><input type="hidden" name="id" value={s.id} /><Submit className="btn-ghost btn-sm">Déconnecter</Submit></form>}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2 className="section-title">Activité récente</h2>
        <ul className="mt-3 divide-y divide-line">
          {events.map((e) => {
            const [label, tone] = EVENTS[e.type as EventType] ?? [e.type, "tone-off"];
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3.5 text-[15px]">
                <span className={`chip ${tone}`}>{label}</span>
                <span className="order-last basis-full text-sm text-muted sm:order-none sm:min-w-0 sm:flex-1 sm:basis-0">{deviceLabel(e.userAgent)}, IP {e.ip ?? "inconnue"}</span>
                <LocalTime iso={e.createdAt.toISOString()} className="ml-auto text-sm whitespace-nowrap text-muted" />
              </li>
            );
          })}
          {events.length === 0 && <li className="py-4 text-sm text-muted">L&apos;historique commence à votre prochaine connexion.</li>}
        </ul>
      </section>
    </SettingPage>
  );
}
