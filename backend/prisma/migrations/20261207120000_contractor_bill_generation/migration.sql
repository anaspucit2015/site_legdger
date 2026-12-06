-- CreateEnum
CREATE TYPE "ContractorBillStatus" AS ENUM ('pending', 'approved', 'voided');

-- CreateEnum
CREATE TYPE "ContractorTxnType" AS ENUM ('BILL_APPROVED', 'REVERSAL');

-- CreateTable
CREATE TABLE "ContractorBill" (
    "id" TEXT NOT NULL,
    "billNumber" SERIAL NOT NULL,
    "contractorId" TEXT NOT NULL,
    "workDoneRequestId" TEXT NOT NULL,
    "totalAmount" DECIMAL(65,30) NOT NULL,
    "status" "ContractorBillStatus" NOT NULL DEFAULT 'pending',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractorBill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractorTransaction" (
    "id" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "type" "ContractorTxnType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "contractorBillId" TEXT,
    "reversesId" TEXT,
    "outstandingAfter" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "performedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContractorTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContractorBill_billNumber_key" ON "ContractorBill"("billNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ContractorBill_workDoneRequestId_key" ON "ContractorBill"("workDoneRequestId");

-- AddForeignKey
ALTER TABLE "ContractorBill" ADD CONSTRAINT "ContractorBill_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorBill" ADD CONSTRAINT "ContractorBill_workDoneRequestId_fkey" FOREIGN KEY ("workDoneRequestId") REFERENCES "WorkDoneRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorTransaction" ADD CONSTRAINT "ContractorTransaction_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorTransaction" ADD CONSTRAINT "ContractorTransaction_contractorBillId_fkey" FOREIGN KEY ("contractorBillId") REFERENCES "ContractorBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorTransaction" ADD CONSTRAINT "ContractorTransaction_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorTransaction" ADD CONSTRAINT "ContractorTransaction_reversesId_fkey" FOREIGN KEY ("reversesId") REFERENCES "ContractorTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
