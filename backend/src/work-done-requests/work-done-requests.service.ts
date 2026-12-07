import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../prisma/prisma.service';
import { SiteAccessService } from '../common/site-access/site-access.service';
import {
  ApproveWorkDoneRequestDto,
  CreateWorkDoneRequestDto,
  RejectWorkDoneRequestDto,
  UpdateWorkDoneRequestDto,
} from './work-done-requests.dto';

interface AuthUser {
  id: string;
  role: string;
  contractorId?: string | null;
}

const INCLUDE = {
  site: { select: { id: true, name: true } },
  contractor: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true, role: true } },
  reviewedBy: { select: { id: true, name: true, role: true } },
  changes: { orderBy: { changedAt: 'asc' as const } },
};

@Injectable()
export class WorkDoneRequestsService {
  constructor(
    private prisma: PrismaService,
    private siteAccess: SiteAccessService,
  ) {}

  // ─── Create ──────────────────────────────────────────────────────────────

  async create(dto: CreateWorkDoneRequestDto, user: AuthUser) {
    let contractorId: string;

    if (user.role === 'contractor') {
      if (!user.contractorId) throw new ForbiddenException('No contractor profile linked to this login');
      contractorId = user.contractorId;
      await this.siteAccess.assertAssigned(user.id, dto.siteId);
    } else if (user.role === 'site_supervisor') {
      if (!dto.contractorId) {
        throw new BadRequestException(
          'contractorId is required when a supervisor creates a request on behalf of a contractor',
        );
      }
      const contractor = await this.prisma.contractor.findUnique({
        where: { id: dto.contractorId },
        include: { user: true },
      });
      if (!contractor || !contractor.user) {
        throw new NotFoundException('Contractor not found or has no linked login');
      }

      // Shared-site rule (client decision 2026-11-30): the request's site must
      // be assigned to BOTH the creating supervisor and the chosen contractor.
      await this.siteAccess.assertAssigned(user.id, dto.siteId);
      await this.siteAccess.assertAssigned(contractor.user.id, dto.siteId);
      contractorId = contractor.id;
    } else {
      throw new ForbiddenException('Only a contractor or site_supervisor can create a Work Done Request');
    }

    return this.prisma.workDoneRequest.create({
      data: {
        siteId: dto.siteId,
        contractorId,
        createdById: user.id,
        description: dto.description,
        quantity: dto.quantity,
        unit: dto.unit,
        rate: dto.rate,
        amount: dto.amount,
        photoUrls: dto.photoUrls ?? [],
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

    return this.prisma.workDoneRequest.findMany({
      where,
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, user: AuthUser) {
    const request = await this.prisma.workDoneRequest.findUnique({ where: { id }, include: INCLUDE });
    if (!request) throw new NotFoundException('Work Done Request not found');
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

  // ─── Contractor: edit / cancel while pending, resubmit after rejected ────

  async update(id: string, dto: UpdateWorkDoneRequestDto, user: AuthUser) {
    await this.getOwnPending(id, user);
    return this.prisma.workDoneRequest.update({
      where: { id },
      data: {
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.quantity !== undefined && { quantity: dto.quantity }),
        ...(dto.unit !== undefined && { unit: dto.unit }),
        ...(dto.rate !== undefined && { rate: dto.rate }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.photoUrls !== undefined && { photoUrls: dto.photoUrls }),
      },
      include: INCLUDE,
    });
  }

  async cancel(id: string, user: AuthUser) {
    await this.getOwnPending(id, user);
    return this.prisma.workDoneRequest.update({
      where: { id },
      data: { status: 'cancelled' },
      include: INCLUDE,
    });
  }

  async resubmit(id: string, dto: UpdateWorkDoneRequestDto, user: AuthUser) {
    const request = await this.prisma.workDoneRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Work Done Request not found');
    if (request.createdById !== user.id) throw new ForbiddenException('Not your request');
    if (request.status !== 'rejected') throw new BadRequestException('Only a rejected request can be resubmitted');

    return this.prisma.workDoneRequest.update({
      where: { id },
      data: {
        status: 'pending',
        reviewedById: null,
        reviewedAt: null,
        rejectionReason: null,
        approvedQuantity: null,
        approvedRate: null,
        approvedAmount: null,
        selfApproved: false,
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.quantity !== undefined && { quantity: dto.quantity }),
        ...(dto.unit !== undefined && { unit: dto.unit }),
        ...(dto.rate !== undefined && { rate: dto.rate }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.photoUrls !== undefined && { photoUrls: dto.photoUrls }),
      },
      include: INCLUDE,
    });
  }

  private async getOwnPending(id: string, user: AuthUser) {
    const request = await this.prisma.workDoneRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Work Done Request not found');
    if (request.createdById !== user.id) throw new ForbiddenException('Not your request');
    if (request.status !== 'pending') {
      throw new BadRequestException('Only a pending request can be edited or cancelled');
    }
    return request;
  }

  // ─── Supervisor / Accountant / Admin: approve, modify-approve, reject ────

  async approve(id: string, user: AuthUser) {
    return this.reviewApprove(id, {}, user);
  }

  async modifyAndApprove(id: string, dto: ApproveWorkDoneRequestDto, user: AuthUser) {
    return this.reviewApprove(id, dto, user);
  }

  private async reviewApprove(id: string, dto: ApproveWorkDoneRequestDto, user: AuthUser) {
    const request = await this.prisma.workDoneRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Work Done Request not found');
    if (request.status !== 'pending') throw new BadRequestException('Only a pending request can be approved');
    if (user.role === 'site_supervisor') await this.siteAccess.assertAssigned(user.id, request.siteId);

    const changes: { field: string; oldValue: string; newValue: string }[] = [];

    let approvedQuantity = request.quantity;
    let approvedRate = request.rate;
    let approvedAmount = request.amount;

    if (dto.approvedQuantity !== undefined) {
      const next = new Decimal(dto.approvedQuantity);
      if (!next.equals(request.quantity)) {
        changes.push({ field: 'quantity', oldValue: request.quantity.toString(), newValue: next.toString() });
      }
      approvedQuantity = next;
    }
    if (dto.approvedRate !== undefined) {
      const next = new Decimal(dto.approvedRate);
      if (!next.equals(request.rate)) {
        changes.push({ field: 'rate', oldValue: request.rate.toString(), newValue: next.toString() });
      }
      approvedRate = next;
    }
    if (dto.approvedAmount !== undefined) {
      const next = new Decimal(dto.approvedAmount);
      if (!next.equals(request.amount)) {
        changes.push({ field: 'amount', oldValue: request.amount.toString(), newValue: next.toString() });
      }
      approvedAmount = next;
    }

    const now = new Date();
    const selfApproved = request.createdById === user.id;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.workDoneRequest.update({
        where: { id },
        data: {
          status: 'approved',
          reviewedById: user.id,
          reviewedAt: now,
          selfApproved,
          approvedQuantity,
          approvedRate,
          approvedAmount,
          ...(dto.inspectionNotes !== undefined && { inspectionNotes: dto.inspectionNotes }),
          ...(dto.inspectionPhotoUrls !== undefined && { inspectionPhotoUrls: dto.inspectionPhotoUrls }),
        },
        include: INCLUDE,
      });

      if (changes.length > 0) {
        await tx.workDoneRequestChange.createMany({
          data: changes.map((c) => ({
            workDoneRequestId: id,
            field: c.field,
            oldValue: c.oldValue,
            newValue: c.newValue,
            changedById: user.id,
          })),
        });
      }

      // Auto-generate the contractor's bill — always starts pending; only
      // admin/accountant can approve/void/edit it (decision 2026-12-07). The
      // unique constraint on ContractorBill.workDoneRequestId, combined with
      // this transaction's Serializable isolation and the pending-only guard
      // above, keeps this to exactly one bill per request even under a race.
      await tx.contractorBill.create({
        data: {
          contractorId: updated.contractorId,
          workDoneRequestId: id,
          totalAmount: approvedAmount,
        },
      });

      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async reject(id: string, dto: RejectWorkDoneRequestDto, user: AuthUser) {
    const request = await this.prisma.workDoneRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Work Done Request not found');
    if (request.status !== 'pending') throw new BadRequestException('Only a pending request can be rejected');
    if (user.role === 'site_supervisor') await this.siteAccess.assertAssigned(user.id, request.siteId);

    return this.prisma.workDoneRequest.update({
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
