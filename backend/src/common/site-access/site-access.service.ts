import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SiteAccessService {
  constructor(private prisma: PrismaService) {}

  async getAssignedSiteIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.userSite.findMany({
      where: { userId },
      select: { siteId: true },
    });
    return rows.map((r) => r.siteId);
  }

  async isAssigned(userId: string, siteId: string): Promise<boolean> {
    const row = await this.prisma.userSite.findUnique({
      where: { userId_siteId: { userId, siteId } },
    });
    return !!row;
  }

  async assertAssigned(userId: string, siteId: string): Promise<void> {
    if (!(await this.isAssigned(userId, siteId))) {
      throw new ForbiddenException('Not assigned to this site');
    }
  }
}
