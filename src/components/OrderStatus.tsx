import type { Order } from "@prisma/client";

export function OrderStatus({ o }: { o: Pick<Order, "status" | "fulfillment"> }) {
  const [label, cls] =
    o.status === "PENDING" ? ["En attente de paiement", "bg-slate-700 text-slate-200"]
    : o.status === "FAILED" ? ["Paiement échoué", "bg-red-500/20 text-red-300"]
    : o.fulfillment === "DONE" ? ["Livrée", "bg-emerald-500/20 text-emerald-300"]
    : o.fulfillment === "MANUAL_PENDING" ? ["Préparation (24h)", "bg-amber-500/20 text-amber-300"]
    : ["Livraison en cours", "bg-amber-500/20 text-amber-300"];
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${cls}`}>{label}</span>;
}
