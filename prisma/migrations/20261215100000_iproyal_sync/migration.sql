-- Durées en jours (catalogue IPRoyal) : les anciennes commandes en mois sont converties (1 mois = 30 jours).
ALTER TABLE "Order" RENAME COLUMN "durationMonths" TO "durationDays";
UPDATE "Order" SET "durationDays" = "durationDays" * 30;
ALTER TABLE "Order" ADD COLUMN "providerLocationId" INTEGER;
ALTER TABLE "Order" ADD COLUMN "providerOrderRef" TEXT;
ALTER TABLE "Order" ADD COLUMN "providerAccountId" TEXT;
ALTER TYPE "FulfillmentStatus" ADD VALUE 'PROVIDER_PENDING';
