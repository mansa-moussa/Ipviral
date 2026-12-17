import type { Order } from "@prisma/client";

export type StatusTone = "ok" | "warn" | "bad" | "off" | "info";
export const TONE_CLASS: Record<StatusTone, string> = { ok: "tone-ok", warn: "tone-warn", bad: "tone-bad", off: "tone-off", info: "tone-info" };

export function orderStatus(o: Pick<Order, "status" | "fulfillment">): { label: string; tone: StatusTone } {
  if (o.status === "PENDING") return { label: "En attente de paiement", tone: "off" };
  if (o.status === "FAILED") return { label: "Paiement échoué", tone: "bad" };
  if (o.fulfillment === "DONE") return { label: "Livrée", tone: "ok" };
  if (o.fulfillment === "MANUAL_PENDING") return { label: "Préparation (24 h)", tone: "warn" };
  return { label: "Livraison en cours", tone: "info" };
}

export function StatusChip({ label, tone }: { label: string; tone: StatusTone }) {
  return <span className={`chip ${TONE_CLASS[tone]}`}>{label}</span>;
}

export function OrderStatus({ o }: { o: Pick<Order, "status" | "fulfillment"> }) {
  return <StatusChip {...orderStatus(o)} />;
}
