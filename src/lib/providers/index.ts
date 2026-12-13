import { mockProvider } from "./mock";
import { proxywing } from "./proxywing";
import type { ProxyProvider } from "./types";

export function proxyProvider(): ProxyProvider {
  switch (process.env.PROXY_PROVIDER) {
    case "proxywing":
      return proxywing;
    case "mock":
      if (process.env.NODE_ENV === "production") throw new Error("Fournisseur mock interdit en production");
      return mockProvider;
    default:
      throw new Error(`PROXY_PROVIDER inconnu: ${process.env.PROXY_PROVIDER}`);
  }
}
