import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GoodsReceiptsService } from './goods-receipts.service';
import { SiteAccessService } from '../common/site-access/site-access.service';

function createPrismaMock() {
  const prisma: any = {
    goodsReceipt: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    goodsReceiptLineItem: {
      deleteMany: jest.fn(),
    },
    demandRequest: {
      findUnique: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((cb: any) => cb(prisma));
  return prisma;
}

function fakeSiteAccess(): SiteAccessService {
  return {
    assertAssigned: jest.fn(),
    getAssignedSiteIds: jest.fn(),
    isAssigned: jest.fn(),
  } as unknown as SiteAccessService;
}

describe('GoodsReceiptsService — edit / cancel while pending', () => {
  const pendingRequest = {
    id: 'grn-1',
    siteId: 'site-1',
    createdById: 'contractor-user-1',
    status: 'pending',
  };

  it('lets the creator edit a pending GRN, replacing line items and photos', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...pendingRequest });
    prisma.goodsReceipt.update.mockResolvedValue({ ...pendingRequest });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());

    await service.update(
      'grn-1',
      { photoUrls: ['https://r2/a.jpg'], lineItems: [{ item: 'Steel', quantity: '10', unit: 'rods' }] },
      { id: 'contractor-user-1', role: 'contractor' },
    );

    expect(prisma.goodsReceiptLineItem.deleteMany).toHaveBeenCalledWith({ where: { goodsReceiptId: 'grn-1' } });
    expect(prisma.goodsReceipt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          photoUrls: ['https://r2/a.jpg'],
          lineItems: { create: [{ item: 'Steel', quantity: '10', unit: 'rods' }] },
        }),
      }),
    );
  });

  it('rejects an edit from a user who did not create the GRN', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...pendingRequest });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());

    await expect(
      service.update('grn-1', { notes: 'x' }, { id: 'someone-else', role: 'contractor' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects edit or cancel once the GRN is no longer pending', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...pendingRequest, status: 'approved' });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());
    const contractor = { id: 'contractor-user-1', role: 'contractor' };

    await expect(service.update('grn-1', { notes: 'x' }, contractor)).rejects.toThrow(BadRequestException);
    await expect(service.cancel('grn-1', contractor)).rejects.toThrow(BadRequestException);
  });

  it('validates a changed demandRequestId the same way as create: must be approved and same site', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...pendingRequest });
    prisma.demandRequest.findUnique.mockResolvedValue({ id: 'dr-1', status: 'pending', siteId: 'site-1' });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());

    await expect(
      service.update('grn-1', { demandRequestId: 'dr-1' }, { id: 'contractor-user-1', role: 'contractor' }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('GoodsReceiptsService — resubmit after rejected', () => {
  const rejectedRequest = {
    id: 'grn-1',
    siteId: 'site-1',
    createdById: 'contractor-user-1',
    status: 'rejected',
  };

  it('resets a rejected GRN to pending and clears the review fields', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...rejectedRequest });
    prisma.goodsReceipt.update.mockResolvedValue({ ...rejectedRequest, status: 'pending' });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());

    await service.resubmit('grn-1', { notes: 'fixed' }, { id: 'contractor-user-1', role: 'contractor' });

    expect(prisma.goodsReceipt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'pending',
          reviewedById: null,
          reviewedAt: null,
          rejectionReason: null,
          notes: 'fixed',
        }),
      }),
    );
  });

  it('refuses to resubmit a GRN that is not rejected', async () => {
    const prisma = createPrismaMock();
    prisma.goodsReceipt.findUnique.mockResolvedValue({ ...rejectedRequest, status: 'pending' });
    const service = new GoodsReceiptsService(prisma, fakeSiteAccess());

    await expect(
      service.resubmit('grn-1', { notes: 'x' }, { id: 'contractor-user-1', role: 'contractor' }),
    ).rejects.toThrow(BadRequestException);
  });
});
