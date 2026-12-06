import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { WorkDoneRequestsService } from './work-done-requests.service';
import { SiteAccessService } from '../common/site-access/site-access.service';

function createPrismaMock() {
  const prisma: any = {
    workDoneRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    workDoneRequestChange: {
      createMany: jest.fn(),
    },
    contractor: {
      findUnique: jest.fn(),
    },
    contractorBill: {
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((cb: any) => cb(prisma));
  return prisma;
}

// A fake SiteAccessService backed by a set of "userId:siteId" assigned pairs,
// so tests can express exactly who is assigned to what without hitting a DB.
function fakeSiteAccess(assignedPairs: Set<string>): SiteAccessService {
  return {
    assertAssigned: jest.fn(async (userId: string, siteId: string) => {
      if (!assignedPairs.has(`${userId}:${siteId}`)) {
        throw new ForbiddenException('Not assigned to this site');
      }
    }),
    getAssignedSiteIds: jest.fn(async (userId: string) =>
      [...assignedPairs].filter((p) => p.startsWith(`${userId}:`)).map((p) => p.split(':')[1]),
    ),
    isAssigned: jest.fn(async (userId: string, siteId: string) => assignedPairs.has(`${userId}:${siteId}`)),
  } as unknown as SiteAccessService;
}

describe('WorkDoneRequestsService — site-scoping', () => {
  const pendingRequest = {
    id: 'wdr-1',
    siteId: 'site-1',
    createdById: 'contractor-user-1',
    status: 'pending',
    quantity: new Decimal(10),
    rate: new Decimal(5),
    amount: new Decimal(50),
  };

  it('a supervisor cannot view, approve, or reject a request for a site they are not assigned to', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...pendingRequest });
    const siteAccess = fakeSiteAccess(new Set()); // nothing assigned
    const service = new WorkDoneRequestsService(prisma, siteAccess);
    const supervisor = { id: 'sup-1', role: 'site_supervisor' };

    await expect(service.findOne('wdr-1', supervisor)).rejects.toThrow(ForbiddenException);
    await expect(service.approve('wdr-1', supervisor)).rejects.toThrow(ForbiddenException);
    await expect(service.reject('wdr-1', { rejectionReason: 'bad' }, supervisor)).rejects.toThrow(ForbiddenException);
  });

  it('a supervisor CAN view and approve a request for a site they are assigned to', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...pendingRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...pendingRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);
    const supervisor = { id: 'sup-1', role: 'site_supervisor' };

    await expect(service.findOne('wdr-1', supervisor)).resolves.toBeDefined();
    await expect(service.approve('wdr-1', supervisor)).resolves.toBeDefined();
  });

  it('a supervisor listing requests without a siteId filter only sees their assigned sites', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findMany.mockResolvedValue([]);
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1', 'sup-1:site-2']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.findAll({ id: 'sup-1', role: 'site_supervisor' }, {});

    expect(prisma.workDoneRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ siteId: { in: ['site-1', 'site-2'] } }) }),
    );
  });
});

describe('WorkDoneRequestsService — shared-site rule for supervisor-created requests', () => {
  const supervisor = { id: 'sup-1', role: 'site_supervisor' };
  const dto = {
    siteId: 'site-1',
    contractorId: 'contractor-1',
    description: 'Excavation',
    quantity: '10',
    unit: 'cft',
    rate: '5',
    amount: '50',
  };

  function setupContractor(prisma: any) {
    prisma.contractor.findUnique.mockResolvedValue({ id: 'contractor-1', user: { id: 'contractor-user-1' } });
  }

  it('rejects when the contractor is not assigned to the request site', async () => {
    const prisma = createPrismaMock();
    setupContractor(prisma);
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1'])); // supervisor assigned, contractor is not
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await expect(service.create(dto as any, supervisor)).rejects.toThrow(ForbiddenException);
  });

  it('rejects when the supervisor is not assigned to the request site', async () => {
    const prisma = createPrismaMock();
    setupContractor(prisma);
    const siteAccess = fakeSiteAccess(new Set(['contractor-user-1:site-1'])); // contractor assigned, supervisor is not
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await expect(service.create(dto as any, supervisor)).rejects.toThrow(ForbiddenException);
  });

  it('succeeds when the site is assigned to BOTH, recording createdBy=supervisor and the chosen contractor', async () => {
    const prisma = createPrismaMock();
    setupContractor(prisma);
    prisma.workDoneRequest.create.mockResolvedValue({ id: 'wdr-new' });
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1', 'contractor-user-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.create(dto as any, supervisor);

    expect(prisma.workDoneRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contractorId: 'contractor-1', createdById: 'sup-1' }),
      }),
    );
  });
});

describe('WorkDoneRequestsService — selfApproved', () => {
  const baseRequest = {
    id: 'wdr-1',
    siteId: 'site-1',
    status: 'pending',
    quantity: new Decimal(10),
    rate: new Decimal(5),
    amount: new Decimal(50),
    createdById: 'user-A',
  };

  it('sets selfApproved=true when the approver is the same user who created the request', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...baseRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['user-A:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.approve('wdr-1', { id: 'user-A', role: 'site_supervisor' });

    expect(prisma.workDoneRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ selfApproved: true }) }),
    );
  });

  it('leaves selfApproved=false when a different user approves', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...baseRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['user-B:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.approve('wdr-1', { id: 'user-B', role: 'site_supervisor' });

    expect(prisma.workDoneRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ selfApproved: false }) }),
    );
  });
});

describe('WorkDoneRequestsService — modify audit trail', () => {
  const baseRequest = {
    id: 'wdr-1',
    siteId: 'site-1',
    status: 'pending',
    quantity: new Decimal(10),
    rate: new Decimal(5),
    amount: new Decimal(50),
    createdById: 'contractor-user-1',
  };

  it('records a WorkDoneRequestChange row for each field that actually changed, and none for an unchanged field', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...baseRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.modifyAndApprove(
      'wdr-1',
      { approvedQuantity: '8', approvedRate: '5', approvedAmount: '40', inspectionNotes: 'looks ok' },
      { id: 'sup-1', role: 'site_supervisor' },
    );

    expect(prisma.workDoneRequestChange.createMany).toHaveBeenCalledWith({
      data: [
        { workDoneRequestId: 'wdr-1', field: 'quantity', oldValue: '10', newValue: '8', changedById: 'sup-1' },
        { workDoneRequestId: 'wdr-1', field: 'amount', oldValue: '50', newValue: '40', changedById: 'sup-1' },
      ],
    });
  });

  it('records no change rows on a plain approve with no modifications', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...baseRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.approve('wdr-1', { id: 'sup-1', role: 'site_supervisor' });

    expect(prisma.workDoneRequestChange.createMany).not.toHaveBeenCalled();
  });
});

describe('WorkDoneRequestsService — contractor bill generation (decision 2026-12-07)', () => {
  const baseRequest = {
    id: 'wdr-1',
    siteId: 'site-1',
    status: 'pending',
    quantity: new Decimal(10),
    rate: new Decimal(5),
    amount: new Decimal(50),
    createdById: 'contractor-user-1',
    contractorId: 'contractor-1',
  };

  it('approving a pending request creates exactly one pending ContractorBill for the approved amount', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest });
    prisma.workDoneRequest.update.mockImplementation(async ({ data }: any) => ({ ...baseRequest, ...data }));
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await service.approve('wdr-1', { id: 'sup-1', role: 'site_supervisor' });

    expect(prisma.contractorBill.create).toHaveBeenCalledTimes(1);
    expect(prisma.contractorBill.create).toHaveBeenCalledWith({
      data: {
        contractorId: 'contractor-1',
        workDoneRequestId: 'wdr-1',
        totalAmount: baseRequest.amount,
      },
    });
  });

  it('a second approval attempt on an already-approved request is rejected before any bill is created', async () => {
    const prisma = createPrismaMock();
    prisma.workDoneRequest.findUnique.mockResolvedValue({ ...baseRequest, status: 'approved' });
    const siteAccess = fakeSiteAccess(new Set(['sup-1:site-1']));
    const service = new WorkDoneRequestsService(prisma, siteAccess);

    await expect(service.approve('wdr-1', { id: 'sup-1', role: 'site_supervisor' })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.contractorBill.create).not.toHaveBeenCalled();
  });
});
