import { mockGateway } from "./mock";
import { moneroo } from "./moneroo";
import type { PaymentGateway } from "./types";

export function gateway(): PaymentGateway {
  switch (process.env.PAYMENT_PROVIDER) {
    case "moneroo":
      return moneroo;
    case "mock":
      if (process.env.NODE_ENV === "production") throw new Error("Passerelle mock interdite en production");
      return mockGateway;
    default:
      throw new Error(`PAYMENT_PROVIDER inconnu: ${process.env.PAYMENT_PROVIDER}`);
  }
}
