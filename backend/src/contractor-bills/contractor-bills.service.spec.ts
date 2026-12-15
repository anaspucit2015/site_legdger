import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { ContractorBillsService } from './contractor-bills.service';
import { SiteAccessService } from '../common/site-access/site-access.service';

function createPrismaMock() {
  const prisma: any = {
    contractorBill: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    contractor: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    contractorTransaction: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((cb: any) => cb(prisma));
  return prisma;
}

function fakeSiteAccess(): SiteAccessService {
  return {
    assertAssigned: jest.fn(),
    getAssignedSiteIds: jest.fn(async () => []),
    isAssigned: jest.fn(async () => true),
  } as unknown as SiteAccessService;
}

const admin = { id: 'admin-1', role: 'admin' };
const accountant = { id: 'acc-1', role: 'accountant' };
const supervisor = { id: 'sup-1', role: 'site_supervisor' };

const pendingBill = {
  id: 'bill-1',
  contractorId: 'contractor-1',
  workDoneRequestId: 'wdr-1',
  totalAmount: new Decimal(100),
  status: 'pending',
};

describe('ContractorBillsService — site_supervisor is excluded (decision 2026-12-07)', () => {
  it('rejects approve, void, and updateAmount from a site_supervisor', async () => {
    const prisma = createPrismaMock();
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await expect(service.approve('bill-1', supervisor)).rejects.toThrow(ForbiddenException);
    await expect(service.voidBill('bill-1', { reason: 'x' }, supervisor)).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateAmount('bill-1', { totalAmount: '50' }, supervisor),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.contractorBill.findUnique).not.toHaveBeenCalled();
    expect(prisma.contractor.update).not.toHaveBeenCalled();
  });
});

describe('ContractorBillsService — approve', () => {
  it('credits the contractor balance and writes one BILL_APPROVED transaction', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill });
    prisma.contractor.findUnique.mockResolvedValue({ id: 'contractor-1', currentBalance: new Decimal(0), advanceBalance: new Decimal(0) });
    prisma.contractorBill.update.mockImplementation(async ({ data }: any) => ({ ...pendingBill, ...data }));
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await service.approve('bill-1', admin);

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { currentBalance: new Decimal(100) },
    });
    expect(prisma.contractorTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contractorId: 'contractor-1',
        type: 'BILL_APPROVED',
        contractorBillId: 'bill-1',
        advanceAfter: new Decimal(0),
        performedById: 'admin-1',
      }),
    });
  });

  it('works for accountant too, and rejects a non-pending bill', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill, status: 'approved' });
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await expect(service.approve('bill-1', accountant)).rejects.toThrow(BadRequestException);
  });
});

describe('ContractorBillsService — void', () => {
  it('reverses the balance and writes a REVERSAL transaction', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill, status: 'approved' });
    prisma.contractorTransaction.findFirst.mockResolvedValue({ id: 'txn-1', reversedBy: [] });
    prisma.contractor.findUnique.mockResolvedValue({ id: 'contractor-1', currentBalance: new Decimal(100), advanceBalance: new Decimal(0) });
    prisma.contractorBill.update.mockImplementation(async ({ data }: any) => ({ ...pendingBill, ...data }));
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await service.voidBill('bill-1', { reason: 'mistake' }, admin);

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { currentBalance: new Decimal(0) },
    });
    expect(prisma.contractorTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'REVERSAL',
        reversesId: 'txn-1',
        advanceAfter: new Decimal(0),
        notes: 'mistake',
      }),
    });
  });

  it('rejects voiding an already-voided bill (its credit already reversed)', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill, status: 'approved' });
    prisma.contractorTransaction.findFirst.mockResolvedValue({ id: 'txn-1', reversedBy: [{ id: 'txn-2' }] });
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await expect(service.voidBill('bill-1', { reason: 'again' }, admin)).rejects.toThrow(BadRequestException);
  });

  it('rejects voiding a bill that was never approved', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill, status: 'pending' });
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await expect(service.voidBill('bill-1', { reason: 'x' }, admin)).rejects.toThrow(BadRequestException);
  });
});

describe('ContractorBillsService — updateAmount', () => {
  it('succeeds while pending', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill });
    prisma.contractorBill.update.mockResolvedValue({ ...pendingBill, totalAmount: new Decimal(75) });
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await service.updateAmount('bill-1', { totalAmount: '75' }, admin);

    expect(prisma.contractorBill.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'bill-1' }, data: { totalAmount: '75' } }),
    );
  });

  it('rejects once the bill is approved', async () => {
    const prisma = createPrismaMock();
    prisma.contractorBill.findUnique.mockResolvedValue({ ...pendingBill, status: 'approved' });
    const service = new ContractorBillsService(prisma, fakeSiteAccess());

    await expect(service.updateAmount('bill-1', { totalAmount: '75' }, admin)).rejects.toThrow(BadRequestException);
  });
});
