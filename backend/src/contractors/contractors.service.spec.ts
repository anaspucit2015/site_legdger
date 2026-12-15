import { BadRequestException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { ContractorsService } from './contractors.service';
import { SiteAccessService } from '../common/site-access/site-access.service';

function createPrismaMock() {
  const prisma: any = {
    user: { findUnique: jest.fn(), create: jest.fn() },
    site: { findMany: jest.fn() },
    userSite: { createMany: jest.fn() },
    contractor: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    contractorTransaction: {
      create: jest.fn(),
      findUnique: jest.fn(),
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

const activeContractor = {
  id: 'contractor-1',
  isActive: true,
  isArchived: false,
  currentBalance: new Decimal(100),
  advanceBalance: new Decimal(0),
};

describe('ContractorsService — create sets openingBalance', () => {
  it('uses the given currentBalance as the permanent openingBalance', async () => {
    const prisma = createPrismaMock();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.site.findMany.mockResolvedValue([{ id: 'site-1' }]);
    prisma.contractor.create.mockResolvedValue({ id: 'contractor-1' });
    prisma.user.create.mockResolvedValue({ id: 'user-1' });
    prisma.contractor.findUnique.mockResolvedValue({ id: 'contractor-1' });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.create({
      name: 'X', email: 'x@test.com', password: 'password1', siteIds: ['site-1'], currentBalance: 250,
    } as any);

    expect(prisma.contractor.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ openingBalance: 250, currentBalance: 250 }) }),
    );
  });

  it('defaults to 0 when no currentBalance is given', async () => {
    const prisma = createPrismaMock();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.site.findMany.mockResolvedValue([{ id: 'site-1' }]);
    prisma.contractor.create.mockResolvedValue({ id: 'contractor-1' });
    prisma.user.create.mockResolvedValue({ id: 'user-1' });
    prisma.contractor.findUnique.mockResolvedValue({ id: 'contractor-1' });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.create({ name: 'X', email: 'x@test.com', password: 'password1', siteIds: ['site-1'] } as any);

    expect(prisma.contractor.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ openingBalance: 0, currentBalance: 0 }) }),
    );
  });
});

describe('ContractorsService — giveAdvance', () => {
  it('increases advanceBalance and writes one ADVANCE_GIVEN transaction', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.giveAdvance('contractor-1', { amount: 50 }, 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { advanceBalance: new Decimal(50) },
    });
    expect(prisma.contractorTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ contractorId: 'contractor-1', type: 'ADVANCE_GIVEN', advanceAfter: new Decimal(50) }),
    });
  });

  it('rejects an inactive contractor', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, isActive: false });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(service.giveAdvance('contractor-1', { amount: 50 }, 'admin-1')).rejects.toThrow(BadRequestException);
  });
});

describe('ContractorsService — applyAdvance', () => {
  it('rejects applying more than the advance balance', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, advanceBalance: new Decimal(10) });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(service.applyAdvance('contractor-1', { amount: 50 }, 'admin-1')).rejects.toThrow(BadRequestException);
  });

  it('rejects applying more than the outstanding balance', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({
      ...activeContractor, advanceBalance: new Decimal(200), currentBalance: new Decimal(10),
    });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(service.applyAdvance('contractor-1', { amount: 50 }, 'admin-1')).rejects.toThrow(BadRequestException);
  });

  it('reduces both balances and writes an ADVANCE_APPLIED transaction', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({
      ...activeContractor, advanceBalance: new Decimal(100), currentBalance: new Decimal(100),
    });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.applyAdvance('contractor-1', { amount: 40 }, 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { advanceBalance: new Decimal(60), currentBalance: new Decimal(60) },
    });
    expect(prisma.contractorTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ type: 'ADVANCE_APPLIED' }),
    });
  });
});

describe('ContractorsService — payContractor', () => {
  it('rejects a non-CASH payment with no paymentRef', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(
      service.payContractor('contractor-1', { amount: 50, paymentMethod: 'BANK_TRANSFER' } as any, 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('reduces the outstanding balance for a CASH payment', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, currentBalance: new Decimal(100) });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.payContractor('contractor-1', { amount: 40, paymentMethod: 'CASH' } as any, 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { currentBalance: new Decimal(60), advanceBalance: new Decimal(0) },
    });
    expect(prisma.contractorTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ type: 'CONTRACTOR_PAYMENT', paymentMethod: 'CASH' }),
    });
  });

  it('turns an overpayment into advance', async () => {
    const prisma = createPrismaMock();
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, currentBalance: new Decimal(30), advanceBalance: new Decimal(0) });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.payContractor('contractor-1', { amount: 50, paymentMethod: 'CASH' } as any, 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { currentBalance: new Decimal(0), advanceBalance: new Decimal(20) },
    });
  });
});

describe('ContractorsService — reverseTransaction', () => {
  it('rejects reversing a BILL_APPROVED transaction (use voidBill instead)', async () => {
    const prisma = createPrismaMock();
    prisma.contractorTransaction.findUnique.mockResolvedValue({
      id: 'txn-1', type: 'BILL_APPROVED', reversedBy: [],
    });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(service.reverseTransaction('txn-1', 'oops', 'admin-1')).rejects.toThrow(BadRequestException);
  });

  it('rejects reversing an already-reversed transaction', async () => {
    const prisma = createPrismaMock();
    prisma.contractorTransaction.findUnique.mockResolvedValue({
      id: 'txn-1', type: 'ADVANCE_GIVEN', reversedBy: [{ id: 'txn-2' }],
    });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await expect(service.reverseTransaction('txn-1', 'oops', 'admin-1')).rejects.toThrow(BadRequestException);
  });

  it('restores the advance balance when reversing ADVANCE_GIVEN', async () => {
    const prisma = createPrismaMock();
    prisma.contractorTransaction.findUnique.mockResolvedValue({
      id: 'txn-1', type: 'ADVANCE_GIVEN', contractorId: 'contractor-1', amount: new Decimal(50), reversedBy: [],
    });
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, advanceBalance: new Decimal(50) });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.reverseTransaction('txn-1', 'mistake', 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { advanceBalance: new Decimal(0) },
    });
  });

  it('restores both balances when reversing ADVANCE_APPLIED', async () => {
    const prisma = createPrismaMock();
    prisma.contractorTransaction.findUnique.mockResolvedValue({
      id: 'txn-1', type: 'ADVANCE_APPLIED', contractorId: 'contractor-1', amount: new Decimal(40), reversedBy: [],
    });
    prisma.contractor.findUnique.mockResolvedValue({
      ...activeContractor, advanceBalance: new Decimal(60), currentBalance: new Decimal(60),
    });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.reverseTransaction('txn-1', 'mistake', 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { advanceBalance: new Decimal(100), currentBalance: new Decimal(100) },
    });
  });

  it('restores the outstanding balance when reversing CONTRACTOR_PAYMENT', async () => {
    const prisma = createPrismaMock();
    prisma.contractorTransaction.findUnique.mockResolvedValue({
      id: 'txn-1', type: 'CONTRACTOR_PAYMENT', contractorId: 'contractor-1', amount: new Decimal(40), reversedBy: [],
    });
    prisma.contractor.findUnique.mockResolvedValue({ ...activeContractor, currentBalance: new Decimal(60) });
    const service = new ContractorsService(prisma, fakeSiteAccess());

    await service.reverseTransaction('txn-1', 'mistake', 'admin-1');

    expect(prisma.contractor.update).toHaveBeenCalledWith({
      where: { id: 'contractor-1' },
      data: { currentBalance: new Decimal(100) },
    });
  });
});
