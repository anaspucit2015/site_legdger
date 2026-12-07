-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ContractorTxnType" ADD VALUE 'ADVANCE_GIVEN';
ALTER TYPE "ContractorTxnType" ADD VALUE 'ADVANCE_APPLIED';
ALTER TYPE "ContractorTxnType" ADD VALUE 'CONTRACTOR_PAYMENT';

-- AlterTable
ALTER TABLE "ContractorTransaction" ADD COLUMN     "advanceAfter" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "paymentMethod" "PaymentMethod",
ADD COLUMN     "paymentRef" TEXT;

