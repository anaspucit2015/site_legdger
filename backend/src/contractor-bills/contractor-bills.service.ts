import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../prisma/prisma.service';
import { SiteAccessService } from '../common/site-access/site-access.service';
import { UpdateContractorBillAmountDto, VoidContractorBillDto } from './contractor-bills.dto';

interface AuthUser {
  id: string;
  role: string;
  contractorId?: string | null;
}

const INCLUDE = {
  contractor: { select: { id: true, name: true } },
  workDoneRequest: { select: { id: true, siteId: true, site: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class ContractorBillsService {
  constructor(
    private prisma: PrismaService,
    private siteAccess: SiteAccessService,
  ) {}

  // ─── Read: role-scoped ───────────────────────────────────────────────────

  async findAll(user: AuthUser, filters: { contractorId?: string; siteId?: string; status?: string }) {
    const where: Prisma.ContractorBillWhereInput = {
      ...(filters.contractorId && { contractorId: filters.contractorId }),
      ...(filters.status && { status: filters.status as any }),
    };

    if (user.role === 'contractor') {
      if (!user.contractorId) return [];
      where.contractorId = user.contractorId;
    } else if (user.role === 'site_supervisor') {
      const assignedSiteIds = await this.siteAccess.getAssignedSiteIds(user.id);
      if (filters.siteId) {
        if (!assignedSiteIds.includes(filters.siteId)) throw new ForbiddenException('Not assigned to this site');
        where.workDoneRequest = { siteId: filters.siteId };
      } else {
        where.workDoneRequest = { siteId: { in: assignedSiteIds } };
      }
    } else if (filters.siteId) {
      where.workDoneRequest = { siteId: filters.siteId };
    }

    return this.prisma.contractorBill.findMany({ where, include: INCLUDE, orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string, user: AuthUser) {
    const bill = await this.prisma.contractorBill.findUnique({ where: { id }, include: INCLUDE });
    if (!bill) throw new NotFoundException('Contractor bill not found');
    await this.assertCanView(bill, user);
    return bill;
  }

  private async assertCanView(
    bill: { contractorId: string; workDoneRequest: { siteId: string } },
    user: AuthUser,
  ) {
    if (user.role === 'admin' || user.role === 'accountant') return;
    if (user.role === 'contractor') {
      if (bill.contractorId !== user.contractorId) throw new ForbiddenException('Not your bill');
      return;
    }
    if (user.role === 'site_supervisor') {
      await this.siteAccess.assertAssigned(user.id, bill.workDoneRequest.siteId);
      return;
    }
    throw new ForbiddenException('Not allowed');
  }

  // ─── Admin/Accountant only: approve, void, edit amount ───────────────────

  private assertAdminOrAccountant(user: AuthUser) {
    if (user.role === 'site_supervisor') {
      throw new ForbiddenException('site_supervisor cannot approve, void, or edit a contractor bill');
    }
  }

  async approve(id: string, user: AuthUser) {
    this.assertAdminOrAccountant(user);

    return this.prisma.$transaction(async (tx) => {
      const bill = await tx.contractorBill.findUnique({ where: { id } });
      if (!bill) throw new NotFoundException('Contractor bill not found');
      if (bill.status !== 'pending') throw new BadRequestException('Only a pending bill can be approved');

      const now = new Date();
      const contractor = await tx.contractor.findUnique({ where: { id: bill.contractorId } });
      if (!contractor) throw new NotFoundException('Contractor not found');

      const amount = new Decimal(bill.totalAmount.toString());
      const outstandingAfter = new Decimal(contractor.currentBalance.toString()).add(amount);
      const advanceAfter = new Decimal(contractor.advanceBalance.toString());

      await tx.contractor.update({
        where: { id: bill.contractorId },
        data: { currentBalance: outstandingAfter },
      });

      await tx.contractorTransaction.create({
        data: {
          contractorId: bill.contractorId,
          type: 'BILL_APPROVED',
          amount: bill.totalAmount,
          contractorBillId: id,
          outstandingAfter,
          advanceAfter,
          performedById: user.id,
        },
      });

      return tx.contractorBill.update({
        where: { id },
        data: { status: 'approved', approvedBy: user.id, approvedAt: now },
        include: INCLUDE,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async voidBill(id: string, dto: VoidContractorBillDto, user: AuthUser) {
    this.assertAdminOrAccountant(user);

    return this.prisma.$transaction(async (tx) => {
      const bill = await tx.contractorBill.findUnique({ where: { id } });
      if (!bill) throw new NotFoundException('Contractor bill not found');
      if (bill.status !== 'approved') throw new BadRequestException('Only an approved bill can be voided');

      const originalTxn = await tx.contractorTransaction.findFirst({
        where: { contractorBillId: id, type: 'BILL_APPROVED' },
        include: { reversedBy: { select: { id: true } } },
      });
      if (!originalTxn) throw new NotFoundException('Original approval transaction not found');
      if (originalTxn.reversedBy.length > 0) {
        throw new BadRequestException('The balance credit for this bill has already been reversed');
      }

      const contractor = await tx.contractor.findUnique({ where: { id: bill.contractorId } });
      if (!contractor) throw new NotFoundException('Contractor not found');

      const amount = new Decimal(bill.totalAmount.toString());
      const outstandingAfter = new Decimal(contractor.currentBalance.toString()).sub(amount);
      const advanceAfter = new Decimal(contractor.advanceBalance.toString());

      await tx.contractor.update({
        where: { id: bill.contractorId },
        data: { currentBalance: outstandingAfter },
      });

      await tx.contractorTransaction.create({
        data: {
          contractorId: bill.contractorId,
          type: 'REVERSAL',
          amount: bill.totalAmount,
          reversesId: originalTxn.id,
          outstandingAfter,
          advanceAfter,
          notes: dto.reason,
          performedById: user.id,
        },
      });

      return tx.contractorBill.update({ where: { id }, data: { status: 'voided' }, include: INCLUDE });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async updateAmount(id: string, dto: UpdateContractorBillAmountDto, user: AuthUser) {
    this.assertAdminOrAccountant(user);

    const bill = await this.prisma.contractorBill.findUnique({ where: { id } });
    if (!bill) throw new NotFoundException('Contractor bill not found');
    if (bill.status !== 'pending') throw new BadRequestException('Only a pending bill can be edited');

    return this.prisma.contractorBill.update({
      where: { id },
      data: { totalAmount: dto.totalAmount },
      include: INCLUDE,
    });
  }
}
