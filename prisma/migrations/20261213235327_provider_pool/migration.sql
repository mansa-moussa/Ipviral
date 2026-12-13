-- CreateEnum
CREATE TYPE "ProviderKind" AS ENUM ('IPROYAL', 'PROXYWING');

-- AlterTable
-- Renommage (et non suppression) pour conserver les identifiants existants
ALTER TABLE "Proxy" RENAME COLUMN "providerOrderId" TO "externalOrderId";
ALTER TABLE "Proxy" ADD COLUMN "providerAccountId" TEXT;

-- CreateTable
CREATE TABLE "ProviderAccount" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "provider" "ProviderKind" NOT NULL,
    "apiKeyEnc" TEXT NOT NULL,
    "balanceUsd" DECIMAL(10,2) NOT NULL,
    "costPerIpMonthUsd" DECIMAL(10,2) NOT NULL,
    "lowBalanceUsd" DECIMAL(10,2) NOT NULL DEFAULT 5,
    "priority" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "autoDisabled" BOOLEAN NOT NULL DEFAULT false,
    "disabledReason" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProviderAccount_label_key" ON "ProviderAccount"("label");

-- CreateIndex
CREATE INDEX "ProviderAccount_isActive_priority_idx" ON "ProviderAccount"("isActive", "priority");

-- CreateIndex
CREATE INDEX "Proxy_providerAccountId_idx" ON "Proxy"("providerAccountId");

-- AddForeignKey
ALTER TABLE "Proxy" ADD CONSTRAINT "Proxy_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "ProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

