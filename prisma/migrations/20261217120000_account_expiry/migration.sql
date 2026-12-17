-- Date d'expiration des crédits et empreinte de la clé API (anti-doublon)
ALTER TABLE "ProviderAccount" ADD COLUMN "apiKeyHash" TEXT;
ALTER TABLE "ProviderAccount" ADD COLUMN "creditsExpireAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "ProviderAccount_apiKeyHash_key" ON "ProviderAccount"("apiKeyHash");
