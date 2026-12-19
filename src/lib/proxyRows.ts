import "server-only";
import type { Proxy } from "@prisma/client";
import type { ProxyRow } from "@/components/ProxyList";
import type { Plan } from "./catalog";
import { unseal } from "./crypto";
import { countryName } from "./countries";
import { canReplace, REPLACE_WINDOW_MS } from "./orders";
import { durationLabel, formatFcfa, quote, type Prices } from "./pricing";

export function toProxyRows(proxies: Proxy[], prices: Prices, plans: Plan[], now = new Date()): ProxyRow[] {
  return proxies.map((p) => {
    const replaceable = canReplace(p, now);
    return {
      id: p.id, code: p.countryCode, country: countryName(p.countryCode), ip: p.ipAddress, httpPort: p.httpPort, socksPort: p.socksPort,
      username: p.username, password: unseal(p.password), expiresAt: p.expiresAt.toISOString(), status: p.status, isVip: p.isVip,
      daysLeft: Math.ceil((p.expiresAt.getTime() - now.getTime()) / 86400000),
      replaceable,
      replaceUntil: replaceable ? new Date(p.purchasedAt.getTime() + REPLACE_WINDOW_MS).toISOString() : null,
      renewable: p.status !== "SUSPENDED",
      city: p.city,
      manual: p.source === "MANUAL",
      renewOptions: plans.map((pl) => ({ days: pl.days, label: durationLabel(pl.days), price: formatFcfa(quote(1, pl.days, { city: !!p.city, clean: p.isVip }, prices).total) })),
    };
  });
}
