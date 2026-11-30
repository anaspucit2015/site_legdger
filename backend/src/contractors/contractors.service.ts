import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { SiteAccessService } from '../common/site-access/site-access.service';
import { CreateContractorDto, UpdateContractorDto } from './contractors.dto';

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
}
