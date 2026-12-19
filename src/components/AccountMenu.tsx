"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/auth-actions";
import { Icon } from "./ui";

/** Menu du compte en haut à droite : initiale (et email dans l'espace client), puis profil, admin et déconnexion. */
export function AccountMenu({ email, name, isAdmin, full = false }: { email: string; name: string | null; isAdmin: boolean; full?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const label = name || email;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Mon compte"
        className="flex items-center gap-2 text-sm text-fg">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold uppercase ${full ? "tile font-bold" : "bg-brand text-white"}`}>{label.charAt(0)}</span>
        {full && <span className="hidden max-w-[220px] truncate sm:inline">{email}</span>}
        {full && <Icon name="down" size={20} />}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface text-fg shadow-lg" onClick={() => setOpen(false)}>
          <div className="border-b border-line px-4 py-3">
            {name && <p className="truncate text-sm font-semibold">{name}</p>}
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
          <Link href="/dashboard/compte" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-raised"><Icon name="settings" size={16} />Paramètres du compte</Link>
          {isAdmin && <Link href="/admin" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-raised"><Icon name="shield" size={16} />Administration</Link>}
          <form action={logoutAction} className="border-t border-line">
            <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"><Icon name="logout" size={16} />Déconnexion</button>
          </form>
        </div>
      )}
    </div>
  );
}
