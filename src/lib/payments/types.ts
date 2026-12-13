export type InitPaymentInput = {
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  customerEmail: string;
  returnUrl: string;
  metadata: Record<string, string>;
};

export type VerifiedPayment = {
  providerTxId: string;
  status: "success" | "failed" | "pending";
  amount: number;
  currency: string;
  orderId: string | null;
};

export interface PaymentGateway {
  name: string;
  initialize(input: InitPaymentInput): Promise<{ providerTxId: string; checkoutUrl: string }>;
  /** Vérifie la signature HMAC du webhook sur le corps BRUT. */
  verifyWebhookSignature(rawBody: string, headers: Headers): boolean;
  /** Extrait l'identifiant de transaction du webhook (sans lui faire confiance pour le statut). */
  parseWebhook(rawBody: string): { providerTxId: string | null; eventType: string | null };
  /** Interroge l'API de la passerelle : source de vérité sur le statut et le montant. */
  verify(providerTxId: string): Promise<VerifiedPayment>;
}
