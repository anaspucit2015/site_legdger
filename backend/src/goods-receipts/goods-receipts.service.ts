import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SiteAccessService } from '../common/site-access/site-access.service';
import { CreateGoodsReceiptDto, RejectGoodsReceiptDto, UpdateGoodsReceiptDto } from './goods-receipts.dto';

interface AuthUser {
  id: string;
  role: string;
}

const INCLUDE = {
  site: { select: { id: true, name: true } },
  demandRequest: { select: { id: true, status: true } },
  createdBy: { select: { id: true, name: true, role: true } },
  reviewedBy: { select: { id: true, name: true, role: true } },
  lineItems: true,
};

@Injectable()
export class GoodsReceiptsService {
  constructor(
    private prisma: PrismaService,
    private siteAccess: SiteAccessService,
  ) {}

  // ─── Create (contractor-only) ───────────────────────────────────────────

  async create(dto: CreateGoodsReceiptDto, user: AuthUser) {
    if (!dto.lineItems || dto.lineItems.length === 0) {
      throw new BadRequestException('At least one line item is required');
    }
    await this.siteAccess.assertAssigned(user.id, dto.siteId);

    if (dto.demandRequestId) {
      await this.assertValidDemandLink(dto.demandRequestId, dto.siteId);
    }

    return this.prisma.goodsReceipt.create({
      data: {
        siteId: dto.siteId,
        createdById: user.id,
        demandRequestId: dto.demandRequestId ?? null,
        photoUrls: dto.photoUrls ?? [],
        notes: dto.notes ?? null,
        lineItems: {
          create: dto.lineItems.map((li) => ({ item: li.item, quantity: li.quantity, unit: li.unit })),
        },
      },
      include: INCLUDE,
    });
  }

  // ─── Read ────────────────────────────────────────────────────────────────

  async findAll(user: AuthUser, filters: { siteId?: string; status?: string }) {
    const where: Record<string, unknown> = {
      ...(filters.status && { status: filters.status }),
    };

    if (user.role === 'contractor') {
      where.createdById = user.id;
      if (filters.siteId) {
        await this.siteAccess.assertAssigned(user.id, filters.siteId);
        where.siteId = filters.siteId;
      }
    } else if (user.role === 'site_supervisor') {
      const assignedSiteIds = await this.siteAccess.getAssignedSiteIds(user.id);
      if (filters.siteId) {
        if (!assignedSiteIds.includes(filters.siteId)) throw new ForbiddenException('Not assigned to this site');
        where.siteId = filters.siteId;
      } else {
        where.siteId = { in: assignedSiteIds };
      }
    } else if (filters.siteId) {
      where.siteId = filters.siteId;
    }

    return this.prisma.goodsReceipt.findMany({ where, include: INCLUDE, orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string, user: AuthUser) {
    const request = await this.prisma.goodsReceipt.findUnique({ where: { id }, include: INCLUDE });
    if (!request) throw new NotFoundException('Goods Receipt not found');
    await this.assertCanView(request, user);
    return request;
  }

  private async assertCanView(request: { siteId: string; createdById: string }, user: AuthUser) {
    if (user.role === 'admin' || user.role === 'accountant') return;
    if (user.role === 'contractor') {
      if (request.createdById !== user.id) throw new ForbiddenException('Not your request');
      return;
    }
    if (user.role === 'site_supervisor') {
      await this.siteAccess.assertAssigned(user.id, request.siteId);
      return;
    }
    throw new ForbiddenException('Not allowed');
  }

  private async assertValidDemandLink(demandRequestId: string, siteId: string) {
    const demand = await this.prisma.demandRequest.findUnique({ where: { id: demandRequestId } });
    if (!demand) throw new NotFoundException('Demand Request not found');
    if (demand.status !== 'approved') {
      throw new BadRequestException('Can only link to an approved Demand Request');
    }
    if (demand.siteId !== siteId) {
      throw new BadRequestException('Demand Request belongs to a different site');
    }
  }

  // ─── Contractor: edit / cancel while pending, resubmit after rejected ────

  async update(id: string, dto: UpdateGoodsReceiptDto, user: AuthUser) {
    const request = await this.getOwnPending(id, user);
    if (dto.demandRequestId !== undefined) {
      await this.assertValidDemandLink(dto.demandRequestId, request.siteId);
    }
    return this.replaceAndUpdate(id, dto);
  }

  async cancel(id: string, user: AuthUser) {
    await this.getOwnPending(id, user);
    return this.prisma.goodsReceipt.update({
      where: { id },
      data: { status: 'cancelled' },
      include: INCLUDE,
    });
  }

  async resubmit(id: string, dto: UpdateGoodsReceiptDto, user: AuthUser) {
    const request = await this.prisma.goodsReceipt.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Goods Receipt not found');
    if (request.createdById !== user.id) throw new ForbiddenException('Not your request');
    if (request.status !== 'rejected') throw new BadRequestException('Only a rejected request can be resubmitted');
    if (dto.demandRequestId !== undefined) {
      await this.assertValidDemandLink(dto.demandRequestId, request.siteId);
    }

    return this.replaceAndUpdate(id, dto, {
      status: 'pending',
      reviewedById: null,
      reviewedAt: null,
      rejectionReason: null,
    });
  }

  private async getOwnPending(id: string, user: AuthUser) {
    const request = await this.prisma.goodsReceipt.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Goods Receipt not found');
    if (request.createdById !== user.id) throw new ForbiddenException('Not your request');
    if (request.status !== 'pending') {
      throw new BadRequestException('Only a pending request can be edited or cancelled');
    }
    return request;
  }

  private async replaceAndUpdate(id: string, dto: UpdateGoodsReceiptDto, extra: Record<string, unknown> = {}) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.lineItems) {
        await tx.goodsReceiptLineItem.deleteMany({ where: { goodsReceiptId: id } });
      }
      return tx.goodsReceipt.update({
        where: { id },
        data: {
          ...(dto.demandRequestId !== undefined && { demandRequestId: dto.demandRequestId }),
          ...(dto.photoUrls !== undefined && { photoUrls: dto.photoUrls }),
          ...(dto.notes !== undefined && { notes: dto.notes }),
          ...(dto.lineItems && {
            lineItems: {
              create: dto.lineItems.map((li) => ({ item: li.item, quantity: li.quantity, unit: li.unit })),
            },
          }),
          ...extra,
        },
        include: INCLUDE,
      });
    });
  }

  // ─── Supervisor / Accountant / Admin: approve, reject (no modify) ───────

  async approve(id: string, user: AuthUser) {
    const request = await this.prisma.goodsReceipt.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Goods Receipt not found');
    if (request.status !== 'pending') throw new BadRequestException('Only a pending request can be approved');
    if (user.role === 'site_supervisor') await this.siteAccess.assertAssigned(user.id, request.siteId);

    return this.prisma.goodsReceipt.update({
      where: { id },
      data: { status: 'approved', reviewedById: user.id, reviewedAt: new Date() },
      include: INCLUDE,
    });
  }

  async reject(id: string, dto: RejectGoodsReceiptDto, user: AuthUser) {
    const request = await this.prisma.goodsReceipt.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Goods Receipt not found');
    if (request.status !== 'pending') throw new BadRequestException('Only a pending request can be rejected');
    if (user.role === 'site_supervisor') await this.siteAccess.assertAssigned(user.id, request.siteId);

    return this.prisma.goodsReceipt.update({
      where: { id },
      data: {
        status: 'rejected',
        reviewedById: user.id,
        reviewedAt: new Date(),
        rejectionReason: dto.rejectionReason,
      },
      include: INCLUDE,
    });
  }
}
