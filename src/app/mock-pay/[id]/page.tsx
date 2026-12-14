import { appUrl, mocksAllowed } from "@/lib/env";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { mockSettle } from "@/lib/payments/mock";
import { formatFcfa } from "@/lib/pricing";

// Simule le guichet Mobile Money. N'existe qu'avec PAYMENT_PROVIDER=mock hors production.
export default async function MockPay({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.PAYMENT_PROVIDER !== "mock" || !mocksAllowed()) notFound();
  const { id } = await params;
  const order = await db.order.findUnique({ where: { providerTxId: id } });
  if (!order) notFound();

  async function settle(fd: FormData) {
    "use server";
    const { body, signature } = mockSettle(id, fd.get("ok") === "1");
    // On passe par le vrai webhook pour tester la chaîne complète (signature, idempotence…)
    await fetch(`${appUrl()}/api/webhooks/payment`, { method: "POST", headers: { "content-type": "application/json", "x-mock-signature": signature }, body });
    redirect(`/checkout/return?order=${order!.id}`);
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="card space-y-4 border-amber-500/50 text-center">
        <p className="text-xs uppercase tracking-wide text-amber-400">Guichet de test (mock)</p>
        <p className="text-3xl font-bold">{formatFcfa(order.amountFcfa)}</p>
        <form action={settle} className="grid gap-2">
          <button name="ok" value="1" className="btn-primary">Simuler paiement réussi</button>
          <button name="ok" value="0" className="btn-ghost">Simuler échec</button>
        </form>
      </div>
    </div>
  );
}
