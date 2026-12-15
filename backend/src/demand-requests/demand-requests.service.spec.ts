import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DemandRequestsService } from './demand-requests.service';
import { SiteAccessService } from '../common/site-access/site-access.service';

function createPrismaMock() {
  const prisma: any = {
    demandRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    demandLineItem: {
      deleteMany: jest.fn(),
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

describe('DemandRequestsService — edit / cancel while pending', () => {
  const pendingRequest = {
    id: 'dr-1',
    siteId: 'site-1',
    createdById: 'contractor-user-1',
    status: 'pending',
  };

  it('lets the creator edit a pending request, replacing line items and notes', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...pendingRequest });
    prisma.demandRequest.update.mockResolvedValue({ ...pendingRequest, notes: 'updated' });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());

    await service.update(
      'dr-1',
      { notes: 'updated', lineItems: [{ item: 'Cement', quantity: '5', unit: 'bags' }] },
      { id: 'contractor-user-1', role: 'contractor' },
    );

    expect(prisma.demandLineItem.deleteMany).toHaveBeenCalledWith({ where: { demandRequestId: 'dr-1' } });
    expect(prisma.demandRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          notes: 'updated',
          lineItems: { create: [{ item: 'Cement', quantity: '5', unit: 'bags' }] },
        }),
      }),
    );
  });

  it('rejects an edit from a user who did not create the request', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...pendingRequest });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());

    await expect(
      service.update('dr-1', { notes: 'x' }, { id: 'someone-else', role: 'contractor' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects an edit or cancel once the request is no longer pending', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...pendingRequest, status: 'approved' });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());
    const contractor = { id: 'contractor-user-1', role: 'contractor' };

    await expect(service.update('dr-1', { notes: 'x' }, contractor)).rejects.toThrow(BadRequestException);
    await expect(service.cancel('dr-1', contractor)).rejects.toThrow(BadRequestException);
  });

  it('cancels a pending request owned by the caller', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...pendingRequest });
    prisma.demandRequest.update.mockResolvedValue({ ...pendingRequest, status: 'cancelled' });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());

    await service.cancel('dr-1', { id: 'contractor-user-1', role: 'contractor' });

    expect(prisma.demandRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'cancelled' } }),
    );
  });
});

describe('DemandRequestsService — resubmit after rejected', () => {
  const rejectedRequest = {
    id: 'dr-1',
    siteId: 'site-1',
    createdById: 'contractor-user-1',
    status: 'rejected',
  };

  it('resets a rejected request to pending and clears the review fields', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...rejectedRequest });
    prisma.demandRequest.update.mockResolvedValue({ ...rejectedRequest, status: 'pending' });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());

    await service.resubmit('dr-1', { notes: 'fixed' }, { id: 'contractor-user-1', role: 'contractor' });

    expect(prisma.demandRequest.update).toHaveBeenCalledWith(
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

  it('refuses to resubmit a request that is not rejected', async () => {
    const prisma = createPrismaMock();
    prisma.demandRequest.findUnique.mockResolvedValue({ ...rejectedRequest, status: 'pending' });
    const service = new DemandRequestsService(prisma, fakeSiteAccess());

    await expect(
      service.resubmit('dr-1', { notes: 'x' }, { id: 'contractor-user-1', role: 'contractor' }),
    ).rejects.toThrow(BadRequestException);
  });
});
