import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto } from './users.dto';
import * as bcrypt from 'bcrypt';

const SELECT = {
  id: true, name: true, email: true, role: true,
  isActive: true, isArchived: true, createdAt: true,
};

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    if (dto.role === 'contractor') {
      throw new BadRequestException('Contractor logins must be created via POST /contractors');
    }

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    const hashed = await bcrypt.hash(dto.password, 10);
    return this.prisma.user.create({
      data: { ...dto, password: hashed },
      select: SELECT,
    });
  }

  async findAll(page = 1, limit = 20, status?: string, search?: string, role?: string) {
    const skip = (page - 1) * limit;
    const where: Prisma.UserWhereInput = {};
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }];
    if (status === 'archived') where.isArchived = true;
    else if (status === 'active') { where.isActive = true; where.isArchived = false; }
    else if (status === 'inactive') { where.isActive = false; where.isArchived = false; }
    else where.isArchived = false; // 'all' (default) hides archived
    if (role) where.role = role as any;
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: SELECT });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: dto, select: SELECT });
  }

  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: { isActive: false }, select: SELECT });
  }

  async archive(id: string) {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: { isArchived: true }, select: SELECT });
  }
}
