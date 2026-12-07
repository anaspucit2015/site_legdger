import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../prisma/prisma.service';
import { SiteAccessService } from '../common/site-access/site-access.service';
import {
  ApplyAdvanceDto,
  CreateContractorDto,
  GiveAdvanceDto,
  PayContractorDto,
  UpdateContractorDto,
} from './contractors.dto';

const CONTRACTOR_SELECT = {
  id: true,
  name: true,
  contactPerson: true,
  phone: true,
  email: true,
  address: true,
  bankName: true,
  accountTitle: true,
  accountNumber: true,
  iban: true,
  branchCode: true,
  openingBalance: true,
  currentBalance: true,
  advanceBalance: true,
  isActive: true,
  isArchived: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true, isActive: true } },
};

interface AuthUser {
  id: string;
  role: string;
}

@Injectable()
export class ContractorsService {
  constructor(
    private prisma: PrismaService,
    private siteAccess: SiteAccessService,
  ) {}

  async create(dto: CreateContractorDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    if (!dto.siteIds || dto.siteIds.length === 0) {
      throw new BadRequestException('At least one site must be assigned');
    }
    const sites = await this.prisma.site.findMany({ where: { id: { in: dto.siteIds } } });
    if (sites.length !== dto.siteIds.length) {
      throw new BadRequestException('One or more siteIds do not exist');
    }

    const hashed = await bcrypt.hash(dto.password, 10);

    const contractorId = await this.prisma.$transaction(async (tx) => {
      const contractor = await tx.contractor.create({
        data: {
          name: dto.name,
          contactPerson: dto.contactPerson ?? null,
          phone: dto.phone ?? null,
          email: dto.contactEmail ?? null,
          address: dto.address ?? null,
          bankName: dto.bankName ?? null,
          accountTitle: dto.accountTitle ?? null,
          accountNumber: dto.accountNumber ?? null,
          iban: dto.iban ?? null,
          branchCode: dto.branchCode ?? null,
          // Fixed at creation — whatever starting balance is entered here
          // becomes the permanent historical baseline (same convention as
          // VendorsService.create's openingBalance).
          openingBalance: dto.currentBalance ?? 0,
          currentBalance: dto.currentBalance ?? 0,
        },
      });

      const user = await tx.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          password: hashed,
          role: 'contractor',
          contractorId: contractor.id,
        },
      });

      await tx.userSite.createMany({
        data: dto.siteIds.map((siteId) => ({ userId: user.id, siteId })),
      });

      return contractor.id;
    });

    return this.findOne(contractorId);
  }

  async findAll(user: AuthUser, siteId?: string) {
    if (user.role === 'site_supervisor') {
      const assignedSiteIds = await this.siteAccess.getAssignedSiteIds(user.id);
      if (siteId) {
        if (!assignedSiteIds.includes(siteId)) throw new ForbiddenException('Not assigned to this site');
        return this.findForSites([siteId]);
      }
      return this.findForSites(assignedSiteIds);
    }

    if (siteId) return this.findForSites([siteId]);
    return this.prisma.contractor.findMany({ select: CONTRACTOR_SELECT, orderBy: { createdAt: 'desc' } });
  }

  private async findForSites(siteIds: string[]) {
    if (siteIds.length === 0) return [];
    const assignments = await this.prisma.userSite.findMany({
      where: { siteId: { in: siteIds }, user: { role: 'contractor' } },
      select: { user: { select: { contractorId: true } } },
    });
    const contractorIds = [
      ...new Set(assignments.map((a) => a.user.contractorId).filter((id): id is string => !!id)),
    ];
    if (contractorIds.length === 0) return [];
    return this.prisma.contractor.findMany({
      where: { id: { in: contractorIds } },
      select: CONTRACTOR_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const contractor = await this.prisma.contractor.findUnique({ where: { id }, select: CONTRACTOR_SELECT });
    if (!contractor) throw new NotFoundException('Contractor not found');
    return contractor;
  }

  async update(id: string, dto: UpdateContractorDto) {
    await this.findOne(id);
    return this.prisma.contractor.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.contactPerson !== undefined && { contactPerson: dto.contactPerson }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.contactEmail !== undefined && { email: dto.contactEmail }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.bankName !== undefined && { bankName: dto.bankName }),
        ...(dto.accountTitle !== undefined && { accountTitle: dto.accountTitle }),
        ...(dto.accountNumber !== undefined && { accountNumber: dto.accountNumber }),
        ...(dto.iban !== undefined && { iban: dto.iban }),
        ...(dto.branchCode !== undefined && { branchCode: dto.branchCode }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.isArchived !== undefined && { isArchived: dto.isArchived }),
      },
      select: CONTRACTOR_SELECT,
    });
  }

  // ─── Give Advance ─────────────────────────────────────────────────────────

  async giveAdvance(id: string, dto: GiveAdvanceDto, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const contractor = await tx.contractor.findUnique({ where: { id } });
      if (!contractor) throw new NotFoundException('Contractor not found');
      if (!contractor.isActive || contractor.isArchived) {
        throw new BadRequestException('Contractor is not active');
      }

      const amount = new Decimal(dto.amount);
      const newAdvance = new Decimal(contractor.advanceBalance.toString()).add(amount);
      const outstandingAfter = new Decimal(contractor.currentBalance.toString());

      const updatedContractor = await tx.contractor.update({
        where: { id },
        data: { advanceBalance: newAdvance },
      });

      const transaction = await tx.contractorTransaction.create({
        data: {
          contractorId: id,
          type: 'ADVANCE_GIVEN',
          amount,
          outstandingAfter,
          advanceAfter: newAdvance,
          notes: dto.notes ?? null,
          performedById,
        },
      });

      return { contractor: updatedContractor, transaction };
    });
  }

  // ─── Apply Advance to Balance ─────────────────────────────────────────────

  async applyAdvance(id: string, dto: ApplyAdvanceDto, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const contractor = await tx.contractor.findUnique({ where: { id } });
      if (!contractor) throw new NotFoundException('Contractor not found');
      if (!contractor.isActive || contractor.isArchived) {
        throw new BadRequestException('Contractor is not active');
      }

      const amount = new Decimal(dto.amount);
      const advance = new Decimal(contractor.advanceBalance.toString());
      const outstanding = new Decimal(contractor.currentBalance.toString());

      if (amount.gt(advance)) {
        throw new BadRequestException(
          `Cannot apply more than advance balance. Available advance: PKR ${advance.toFixed(2)}, Requested: PKR ${amount.toFixed(2)}`,
        );
      }
      if (amount.gt(outstanding)) {
        throw new BadRequestException(
          `Cannot apply more than outstanding balance. Outstanding: PKR ${outstanding.toFixed(2)}, Requested: PKR ${amount.toFixed(2)}`,
        );
      }

      const newAdvance = advance.sub(amount);
      const newOutstanding = outstanding.sub(amount);

      const updatedContractor = await tx.contractor.update({
        where: { id },
        data: { advanceBalance: newAdvance, currentBalance: newOutstanding },
      });

      const transaction = await tx.contractorTransaction.create({
        data: {
          contractorId: id,
          type: 'ADVANCE_APPLIED',
          amount,
          outstandingAfter: newOutstanding,
          advanceAfter: newAdvance,
          notes: dto.notes ?? null,
          performedById,
        },
      });

      return { contractor: updatedContractor, transaction };
    });
  }

  // ─── Pay Contractor ───────────────────────────────────────────────────────

  async payContractor(id: string, dto: PayContractorDto, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const contractor = await tx.contractor.findUnique({ where: { id } });
      if (!contractor) throw new NotFoundException('Contractor not found');
      if (!contractor.isActive || contractor.isArchived) {
        throw new BadRequestException('Contractor is not active');
      }

      const amount = new Decimal(dto.amount);
      const outstanding = new Decimal(contractor.currentBalance.toString());

      if (dto.paymentMethod !== 'CASH' && !dto.paymentRef) {
        throw new BadRequestException(`paymentRef is required for payment method ${dto.paymentMethod}`);
      }

      // If payment exceeds outstanding, the excess becomes advance
      const excess = amount.gt(outstanding) ? amount.sub(outstanding) : new Decimal(0);
      const newOutstanding = outstanding.sub(amount).lt(0) ? new Decimal(0) : outstanding.sub(amount);
      const advanceAfter = new Decimal(contractor.advanceBalance.toString()).add(excess);

      const updatedContractor = await tx.contractor.update({
        where: { id },
        data: { currentBalance: newOutstanding, advanceBalance: advanceAfter },
      });

      const transaction = await tx.contractorTransaction.create({
        data: {
          contractorId: id,
          type: 'CONTRACTOR_PAYMENT',
          amount,
          paymentMethod: dto.paymentMethod,
          paymentRef: dto.paymentRef ?? null,
          outstandingAfter: newOutstanding,
          advanceAfter,
          notes: dto.notes ?? null,
          performedById,
        },
      });

      return { contractor: updatedContractor, transaction };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  // ─── Reverse a non-bill Transaction ───────────────────────────────────────
  // Bill approvals/voids go through ContractorBillsService.voidBill instead —
  // that endpoint also permanently voids the bill itself, which this generic
  // reverse (reset-and-leave-reversible) semantic would conflict with.

  async reverseTransaction(txnId: string, reason: string, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const original = await tx.contractorTransaction.findUnique({
        where: { id: txnId },
        include: { reversedBy: { select: { id: true } } },
      });
      if (!original) throw new NotFoundException('Transaction not found');
      if (original.reversedBy.length > 0) throw new BadRequestException('This transaction has already been reversed');
      if (original.type === 'REVERSAL') throw new BadRequestException('Cannot reverse a reversal');
      if (original.type === 'BILL_APPROVED') {
        throw new BadRequestException('Use POST /contractor-bills/:id/void to reverse a bill approval');
      }

      const contractor = await tx.contractor.findUnique({ where: { id: original.contractorId } });
      if (!contractor) throw new NotFoundException('Contractor not found');

      const amount = new Decimal(original.amount.toString());
      let outstandingAfter = new Decimal(contractor.currentBalance.toString());
      let advanceAfter = new Decimal(contractor.advanceBalance.toString());

      if (original.type === 'ADVANCE_GIVEN') {
        advanceAfter = advanceAfter.sub(amount);
        await tx.contractor.update({ where: { id: contractor.id }, data: { advanceBalance: advanceAfter } });
      } else if (original.type === 'ADVANCE_APPLIED') {
        advanceAfter = advanceAfter.add(amount);
        outstandingAfter = outstandingAfter.add(amount);
        await tx.contractor.update({
          where: { id: contractor.id },
          data: { advanceBalance: advanceAfter, currentBalance: outstandingAfter },
        });
      } else if (original.type === 'CONTRACTOR_PAYMENT') {
        outstandingAfter = outstandingAfter.add(amount);
        await tx.contractor.update({ where: { id: contractor.id }, data: { currentBalance: outstandingAfter } });
      }

      const reversalTransaction = await tx.contractorTransaction.create({
        data: {
          contractorId: original.contractorId,
          type: 'REVERSAL',
          amount,
          reversesId: txnId,
          outstandingAfter,
          advanceAfter,
          notes: reason,
          performedById,
        },
      });

      const updatedContractor = await tx.contractor.findUnique({ where: { id: original.contractorId } });
      return { contractor: updatedContractor, reversalTransaction };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  // ─── Transactions Ledger ──────────────────────────────────────────────────

  async getTransactions(id: string, page = 1, limit = 20) {
    await this.findOne(id);
    const skip = (page - 1) * limit;

    const [data, total, contractor] = await Promise.all([
      this.prisma.contractorTransaction.findMany({
        where: { contractorId: id },
        include: {
          contractorBill: { select: { billNumber: true } },
          performedBy: { select: { name: true } },
          reverses: { select: { id: true, type: true } },
          reversedBy: { select: { id: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.contractorTransaction.count({ where: { contractorId: id } }),
      this.prisma.contractor.findUnique({
        where: { id },
        select: { currentBalance: true, advanceBalance: true, name: true },
      }),
    ]);

    const outstandingBalance = Number(contractor!.currentBalance);
    const advanceBalance = Number(contractor!.advanceBalance);

    return {
      data,
      total,
      page,
      limit,
      summary: {
        contractorName: contractor!.name,
        outstandingBalance,
        advanceBalance,
        netPayable: outstandingBalance - advanceBalance,
      },
    };
  }

  // ─── Financial Statement ──────────────────────────────────────────────────

  async getStatement(id: string) {
    const contractor = await this.prisma.contractor.findUnique({
      where: { id },
      include: {
        transactions: true,
        bills: { select: { status: true, totalAmount: true } },
      },
    });
    if (!contractor) throw new NotFoundException('Contractor not found');

    const txns = contractor.transactions;

    const totalAdvanceGiven = txns
      .filter((t) => t.type === 'ADVANCE_GIVEN')
      .reduce((sum, t) => sum.add(t.amount), new Decimal(0));

    const totalAdvanceApplied = txns
      .filter((t) => t.type === 'ADVANCE_APPLIED')
      .reduce((sum, t) => sum.add(t.amount), new Decimal(0));

    const totalContractorPayments = txns
      .filter((t) => t.type === 'CONTRACTOR_PAYMENT')
      .reduce((sum, t) => sum.add(t.amount), new Decimal(0));

    const totalBillsApproved = txns
      .filter((t) => t.type === 'BILL_APPROVED')
      .reduce((sum, t) => sum.add(t.amount), new Decimal(0));

    const computedAdvance = totalAdvanceGiven.sub(totalAdvanceApplied);
    const storedAdvance = new Decimal(contractor.advanceBalance.toString());

    const totalDebits = totalBillsApproved;
    const totalCredits = totalContractorPayments.add(totalAdvanceApplied);
    const computedOutstanding = totalDebits.sub(totalCredits);
    const storedOutstanding = new Decimal(contractor.currentBalance.toString());

    const reconciliationOk =
      computedAdvance.toFixed(2) === storedAdvance.toFixed(2) &&
      computedOutstanding.toFixed(2) === storedOutstanding.toFixed(2);

    function tallyBills(rows: { status: string; totalAmount: Decimal }[]) {
      const result = { total: 0, count: 0, byStatus: { pending: 0, approved: 0, voided: 0 } };
      for (const r of rows) {
        const amt = Number(r.totalAmount);
        result.total += amt;
        result.count++;
        if (r.status === 'pending') result.byStatus.pending += amt;
        else if (r.status === 'approved') result.byStatus.approved += amt;
        else if (r.status === 'voided') result.byStatus.voided += amt;
      }
      return result;
    }

    return {
      outstandingBalance: Number(contractor.currentBalance),
      advanceBalance: Number(contractor.advanceBalance),
      netPayable: Number(contractor.currentBalance) - Number(contractor.advanceBalance),
      totalAdvanceGiven: Number(totalAdvanceGiven),
      totalAdvanceApplied: Number(totalAdvanceApplied),
      totalContractorPayments: Number(totalContractorPayments),
      totalBillsApproved: Number(totalBillsApproved),
      reconciliationOk,
      bills: tallyBills(contractor.bills),
    };
  }
}
