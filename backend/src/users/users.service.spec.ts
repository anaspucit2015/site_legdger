import { BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService', () => {
  it('rejects role: contractor — contractor logins must go through POST /contractors', async () => {
    const prisma: any = { user: { findUnique: jest.fn(), create: jest.fn() } };
    const service = new UsersService(prisma);

    await expect(
      service.create({ name: 'X', email: 'x@example.com', password: 'password1', role: 'contractor' as any }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('findAll filters by role when given, and omits the filter when not (status/search merge conflict resolution)', async () => {
    const prisma: any = {
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const service = new UsersService(prisma);

    await service.findAll(1, 20, undefined, undefined, 'site_supervisor');
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isArchived: false, role: 'site_supervisor' } }),
    );
    expect(prisma.user.count).toHaveBeenCalledWith({ where: { isArchived: false, role: 'site_supervisor' } });

    await service.findAll(1, 20);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isArchived: false } }),
    );
    expect(prisma.user.count).toHaveBeenCalledWith({ where: { isArchived: false } });
  });
});
