-- AlterEnum
ALTER TYPE "FulfillmentStatus" ADD VALUE 'MANUAL_PENDING';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "city" TEXT,
ADD COLUMN     "cleanIp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Proxy" ADD COLUMN     "city" TEXT;

