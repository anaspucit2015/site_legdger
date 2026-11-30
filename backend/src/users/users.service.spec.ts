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
});
