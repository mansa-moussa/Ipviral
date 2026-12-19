"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import {
  changePasswordAction, confirmEmailChangeAction, confirmTotpAction, deleteAccountAction, disableTotpAction, linkGoogleAction, notificationsAction, renewRecoveryAction,
  startEmailChangeAction, startTotpAction, unlinkGoogleAction, updateProfileAction, type TotpState,
} from "@/app/account-actions";
import { GoogleLogo } from "./AuthForm";
import { Combobox, type ComboOption } from "./Combobox";
import { CodeField, FormMessage, KeptInput, PasswordField } from "./Fields";
import { Submit } from "./Submit";
import { Icon } from "./ui";

/** Ce que le compte doit prouver avant une action sensible. `google` : compte sans mot de passe, connexion trop ancienne. */
export type Proof = { password: boolean; code: boolean; google: boolean };

function ProofFields({ proof }: { proof: Proof }) {
  return (
    <>
      {proof.password && <PasswordField name="password" label="Mot de passe actuel" autoComplete="current-password" />}
      {proof.code && <CodeField label="Code de votre application (ou code de secours)" allowRecovery />}
    </>
  );
}

/** Compte Google sans mot de passe : une connexion récente tient lieu de preuve. */
export function GoogleProof({ here }: { here: string }) {
  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-6 text-(--x-soft)">Pour votre sécurité, confirmez d&apos;abord que c&apos;est bien vous. Vous reviendrez ici juste après.</p>
      <a href={`/api/auth/google?next=${encodeURIComponent(here)}`} className="btn-primary">Confirmer avec Google</a>
    </div>
  );
}

export function ProfileForm({ name, country, countries }: { name: string; country: string; countries: ComboOption[] }) {
  const [state, action] = useActionState(updateProfileAction, undefined);
  const [value, setValue] = useState(country);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div><label className="label" htmlFor="name">Nom affiché</label><input id="name" name="name" defaultValue={name} maxLength={60} autoComplete="name" className="input h-12" placeholder="Votre nom ou pseudo" /></div>
      <Combobox name="country" label="Pays de résidence" options={countries} value={value} onChange={setValue} placeholder="Choisir un pays" search="Rechercher un pays" empty="Aucun pays trouvé." />
      <Submit className="btn-primary">Enregistrer</Submit>
    </form>
  );
}

export function EmailForm({ proof }: { proof: Proof }) {
  const [state, action] = useActionState(startEmailChangeAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div><label className="label" htmlFor="email">Nouvelle adresse</label><KeptInput id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="input h-12" /></div>
      <ProofFields proof={proof} />
      <Submit className="btn-primary">Envoyer le code</Submit>
    </form>
  );
}

export function EmailCodeForm() {
  const [state, action] = useActionState(confirmEmailChangeAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <CodeField label="Code reçu par email" autoFocus />
      <Submit className="btn-primary">Confirmer la nouvelle adresse</Submit>
    </form>
  );
}

export function PasswordForm({ email, proof }: { email: string; proof: Proof }) {
  const [state, action] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      {proof.password && <PasswordField name="password" label="Mot de passe actuel" autoComplete="current-password" aside={<Link href="/mot-de-passe-oublie" className="link text-[13px]">Oublié ?</Link>} />}
      <PasswordField name="next" label="Nouveau mot de passe" autoComplete="new-password" rules email={email} />
      <PasswordField name="confirm" label="Confirmer le nouveau mot de passe" autoComplete="new-password" />
      {proof.code && <CodeField label="Code de votre application (ou code de secours)" allowRecovery />}
      <Submit className="btn-primary">{proof.password ? "Changer le mot de passe" : "Créer le mot de passe"}</Submit>
    </form>
  );
}

/** Activation en deux temps : preuve d'identité, puis QR code et premier code. Les codes de secours s'affichent à la fin. */
export function TotpSetup({ proof }: { proof: Proof }) {
  const [start, startAction] = useActionState<TotpState, FormData>(startTotpAction, undefined);
  const [done, confirmAction] = useActionState<TotpState, FormData>(confirmTotpAction, undefined);
  if (done?.codes) return <RecoveryCodes codes={done.codes} first />;
  if (!start?.qr)
    return (
      <form action={startAction} className="space-y-5">
        <FormMessage state={start} />
        <p className="text-[15px] leading-6 text-(--x-soft)">Installez une application comme Google Authenticator, Microsoft Authenticator ou 2FAS sur votre téléphone, puis continuez.</p>
        <ProofFields proof={proof} />
        <Submit className="btn-primary">Continuer</Submit>
      </form>
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={start.qr} alt="QR code à scanner avec votre application" width={196} height={196} className="rounded-2xl bg-white p-2" />
        <div className="min-w-0 flex-[1_1_260px] space-y-3 text-[15px] leading-6 text-(--x-soft)">
          <p>Scannez ce QR code avec votre application. Sur le même téléphone, copiez plutôt cette clé dans l&apos;application :</p>
          <CopyLine text={start.secret!.replace(/(.{4})/g, "$1 ").trim()} copy={start.secret!} />
        </div>
      </div>
      <form action={confirmAction} className="space-y-5">
        <FormMessage state={done} />
        <CodeField label="Code affiché par l'application" autoFocus />
        <Submit className="btn-primary">Activer</Submit>
      </form>
    </div>
  );
}

function CopyLine({ text, copy }: { text: string; copy: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-inner p-2 pl-4">
      <code className="min-w-0 flex-1 font-mono text-sm break-all text-fg">{text}</code>
      <button type="button" className="btn-ghost btn-sm shrink-0" onClick={async () => { await navigator.clipboard.writeText(copy); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copié" : "Copier"}</button>
    </div>
  );
}

export function RecoveryCodes({ codes, first = false }: { codes: string[]; first?: boolean }) {
  const [copied, setCopied] = useState(false);
  const text = `Codes de secours IPviral\nChaque code sert une seule fois.\n\n${codes.join("\n")}\n`;
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "ipviral-codes-de-secours.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-5">
      {first && <FormMessage state={{ ok: "La double authentification est active." }} />}
      <p className="text-[15px] leading-6 text-(--x-soft)">Gardez ces codes hors de votre téléphone. Si vous le perdez, un code permet de vous connecter. Ils ne seront plus affichés.</p>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl border border-line bg-inner p-5 font-mono text-[15px] sm:text-base">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-outline" onClick={download}><Icon name="download" size={16} />Télécharger</button>
        <button type="button" className="btn-outline" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}><Icon name="copy" size={16} />{copied ? "Copié" : "Copier"}</button>
        <Link href="/dashboard/compte" className="btn-primary">J&apos;ai gardé mes codes</Link>
      </div>
    </div>
  );
}

export function TotpManage({ proof, left }: { proof: Proof; left: number }) {
  const [off, offAction] = useActionState(disableTotpAction, undefined);
  const [renewed, renewAction] = useActionState<TotpState, FormData>(renewRecoveryAction, undefined);
  const [open, setOpen] = useState<"" | "off" | "codes">("");
  if (renewed?.codes) return <RecoveryCodes codes={renewed.codes} />;
  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-6 text-(--x-soft)">Un code de votre application est demandé à chaque connexion. Il vous reste {left} {left > 1 ? "codes" : "code"} de secours.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setOpen(open === "codes" ? "" : "codes")} aria-expanded={open === "codes"} className="btn-outline">Nouveaux codes de secours</button>
        <button type="button" onClick={() => setOpen(open === "off" ? "" : "off")} aria-expanded={open === "off"} className="btn-outline">Désactiver</button>
      </div>
      {open && (
        <form key={open} action={open === "off" ? offAction : renewAction} className="space-y-5 border-t border-line pt-5">
          <FormMessage state={open === "off" ? off : renewed} />
          <p className="text-[15px] text-(--x-soft)">{open === "off" ? "Votre compte ne sera plus protégé que par votre mot de passe." : "Les anciens codes ne marcheront plus."}</p>
          <ProofFields proof={proof} />
          <Submit className="btn-primary">{open === "off" ? "Confirmer la désactivation" : "Créer de nouveaux codes"}</Submit>
        </form>
      )}
    </div>
  );
}

export function NotificationsForm({ expiry, login }: { expiry: boolean; login: boolean }) {
  const [state, action] = useActionState(notificationsAction, undefined);
  const row = (name: string, on: boolean, title: string, text: string, locked = false) => (
    <label className={`flex items-start gap-4 border-t border-line py-4 first:border-t-0 first:pt-0 ${locked ? "" : "cursor-pointer"}`}>
      <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{title}</span><span className="mt-0.5 block text-[15px] leading-6 text-muted">{text}</span></span>
      <input type="checkbox" role="switch" name={name} defaultChecked={on} disabled={locked} className="switch mt-1" />
    </label>
  );
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div>
        {row("orders", true, "Commandes et livraisons", "Vos identifiants, vos reçus et les alertes de sécurité. Toujours envoyés.", true)}
        {row("expiry", expiry, "Expiration de vos IP", "Un rappel 3 jours avant la date d'expiration.")}
        {row("login", login, "Nouvel appareil", "Un email quand votre compte est ouvert depuis un appareil inconnu.")}
      </div>
      <Submit className="btn-primary">Enregistrer</Submit>
    </form>
  );
}

export function LinkGoogleForm({ proof }: { proof: Proof }) {
  const [state, action] = useActionState(linkGoogleAction, undefined);
  useEffect(() => { if (state?.go) window.location.assign(state.go); }, [state]);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <ProofFields proof={proof} />
      <Submit className="btn-ghost"><GoogleLogo />Associer mon compte Google</Submit>
    </form>
  );
}

export function UnlinkGoogleForm({ proof }: { proof: Proof }) {
  const [state, action] = useActionState(unlinkGoogleAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <ProofFields proof={proof} />
      <Submit className="btn-primary">Dissocier Google</Submit>
    </form>
  );
}

export function DeleteForm({ proof }: { proof: Proof }) {
  const [state, action] = useActionState(deleteAccountAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div><label className="label" htmlFor="confirm">Écrivez SUPPRIMER pour confirmer</label><KeptInput id="confirm" name="confirm" required autoComplete="off" autoCapitalize="characters" className="input h-12" /></div>
      <ProofFields proof={proof} />
      <Submit className="btn-danger">Supprimer définitivement mon compte</Submit>
    </form>
  );
}
