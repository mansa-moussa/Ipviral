import "server-only";
import type { Proxy } from "@prisma/client";
import type { ProxyRow } from "@/components/ProxyList";
import { country } from "./catalog";
import { canReplace, REPLACE_WINDOW_MS } from "./orders";
import { formatFcfa, quote, type Surcharges } from "./pricing";

export function toProxyRows(proxies: Proxy[], surcharges: Surcharges, now = new Date()): ProxyRow[] {
  return proxies.map((p) => {
    const c = country(p.countryCode);
    const replaceable = canReplace(p, now);
    return {
      id: p.id, flag: c?.flag ?? "🌐", country: c?.name ?? p.countryCode, ip: p.ipAddress, httpPort: p.httpPort, socksPort: p.socksPort,
      username: p.username, password: p.password, expiresAt: p.expiresAt.toISOString(), status: p.status, isVip: p.isVip,
      daysLeft: Math.ceil((p.expiresAt.getTime() - now.getTime()) / 86400000),
      replaceable,
      replaceUntil: replaceable ? new Date(p.purchasedAt.getTime() + REPLACE_WINDOW_MS).toISOString() : null,
      renewable: p.status !== "SUSPENDED",
      city: p.city,
      manual: p.source === "MANUAL",
      renewPrices: Object.fromEntries(([1, 3, 6] as const).map((m) => [m, formatFcfa(quote(1, m, { city: !!p.city, clean: p.isVip }, surcharges).total)])) as ProxyRow["renewPrices"],
    };
  });
}
