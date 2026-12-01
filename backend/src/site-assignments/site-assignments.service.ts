import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserSiteDto } from './site-assignments.dto';

const ASSIGNABLE_ROLES = ['site_supervisor', 'contractor'];

@Injectable()
export class SiteAssignmentsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserSiteDto) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!ASSIGNABLE_ROLES.includes(user.role)) {
      throw new BadRequestException('Only site_supervisor or contractor users can be assigned to sites');
    }

    const site = await this.prisma.site.findUnique({ where: { id: dto.siteId } });
    if (!site) throw new NotFoundException('Site not found');

    const existing = await this.prisma.userSite.findUnique({
      where: { userId_siteId: { userId: dto.userId, siteId: dto.siteId } },
    });
    if (existing) throw new ConflictException('Already assigned');

    return this.prisma.userSite.create({
      data: { userId: dto.userId, siteId: dto.siteId },
      include: { site: { select: { id: true, name: true } }, user: { select: { id: true, name: true, role: true } } },
    });
  }

  async remove(id: string) {
    const row = await this.prisma.userSite.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Assignment not found');
    await this.prisma.userSite.delete({ where: { id } });
    return { deleted: true };
  }

  // Self-service lookup — always filtered to the given userId, which the
  // controller sources only from the authenticated caller's own JWT.
  async findMine(userId: string) {
    return this.prisma.userSite.findMany({
      where: { userId },
      include: { site: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAll(filters: { userId?: string; siteId?: string }) {
    return this.prisma.userSite.findMany({
      where: {
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.siteId && { siteId: filters.siteId }),
      },
      include: {
        site: { select: { id: true, name: true } },
        user: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
