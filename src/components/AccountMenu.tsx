"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/actions";
import { Icon } from "./ui";

/** Menu du compte en haut à droite : initiale, puis profil, admin et déconnexion. */
export function AccountMenu({ email, name, isAdmin }: { email: string; name: string | null; isAdmin: boolean }) {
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
        className="flex size-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white uppercase hover:bg-brand-600">
        {label.charAt(0)}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg" onClick={() => setOpen(false)}>
          <div className="border-b border-slate-100 px-4 py-3">
            {name && <p className="truncate text-sm font-semibold">{name}</p>}
            <p className="truncate text-xs text-slate-500">{email}</p>
          </div>
          <Link href="/dashboard/compte" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50"><Icon name="settings" size={16} />Paramètres du compte</Link>
          {isAdmin && <Link href="/admin" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50"><Icon name="shield" size={16} />Administration</Link>}
          <form action={logoutAction} className="border-t border-slate-100">
            <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"><Icon name="logout" size={16} />Déconnexion</button>
          </form>
        </div>
      )}
    </div>
  );
}
