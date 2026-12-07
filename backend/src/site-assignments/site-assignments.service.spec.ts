import { SiteAssignmentsService } from './site-assignments.service';

function createPrismaMock() {
  return {
    userSite: {
      findMany: jest.fn(),
    },
  } as any;
}

describe('SiteAssignmentsService — findMine', () => {
  it('filters strictly by the given userId, so a caller can only ever see their own assignments', async () => {
    const prisma = createPrismaMock();
    prisma.userSite.findMany.mockResolvedValue([
      { id: 'us-1', site: { id: 'site-1', name: 'Site 1' } },
    ]);
    const service = new SiteAssignmentsService(prisma);

    const result = await service.findMine('user-1');

    expect(prisma.userSite.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' } }),
    );
    expect(result).toEqual([{ id: 'us-1', site: { id: 'site-1', name: 'Site 1' } }]);
  });

  it('never includes another userId in the query, regardless of which user is asking', async () => {
    const prisma = createPrismaMock();
    prisma.userSite.findMany.mockResolvedValue([]);
    const service = new SiteAssignmentsService(prisma);

    await service.findMine('user-A');
    await service.findMine('user-B');

    expect(prisma.userSite.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ where: { userId: 'user-A' } }),
    );
    expect(prisma.userSite.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { userId: 'user-B' } }),
    );
  });
});
