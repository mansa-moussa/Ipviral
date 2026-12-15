import type { Order } from "@prisma/client";

export function OrderStatus({ o }: { o: Pick<Order, "status" | "fulfillment"> }) {
  const [label, cls] =
    o.status === "PENDING" ? ["En attente de paiement", "bg-slate-100 text-slate-600"]
    : o.status === "FAILED" ? ["Paiement échoué", "bg-red-50 text-red-700"]
    : o.fulfillment === "DONE" ? ["Livrée", "bg-emerald-50 text-emerald-700"]
    : o.fulfillment === "MANUAL_PENDING" ? ["Préparation (24 h)", "bg-amber-50 text-amber-800"]
    : ["Livraison en cours", "bg-brand-50 text-brand"];
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
