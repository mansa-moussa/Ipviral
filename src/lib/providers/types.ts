export type ProvisionedProxy = {
  providerOrderId: string;
  ipAddress: string;
  httpPort: number;
  socksPort: number;
  username: string;
  password: string;
  expiresAt: Date;
};

export interface ProxyProvider {
  name: string;
  /** Achète UNE IP. On achète IP par IP pour pouvoir prolonger/remplacer chacune séparément. */
  buyOne(p: { countryCode: string; months: number; idempotencyKey: string }): Promise<{ proxy: ProvisionedProxy; costUsd: number }>;
  extend(p: { providerOrderId: string; months: number }): Promise<{ expiresAt: Date; costUsd: number }>;
  replace(p: { providerOrderId: string }): Promise<{ proxy: ProvisionedProxy }>;
  balanceUsd(): Promise<number>;
}
