import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ContractorsService } from './contractors.service';
import {
  ApplyAdvanceDto,
  CreateContractorDto,
  GiveAdvanceDto,
  PayContractorDto,
  ReverseContractorTransactionDto,
  UpdateContractorDto,
} from './contractors.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('contractors')
export class ContractorsController {
  constructor(private contractorsService: ContractorsService) {}

  // Creates the login (User, role=contractor) and the party record (Contractor)
  // together in one transaction.
  @Roles('admin', 'accountant')
  @Post()
  create(@Body() dto: CreateContractorDto) {
    return this.contractorsService.create(dto);
  }

  // Also readable by site_supervisor, scoped to their assigned sites, so the
  // mobile app can offer a contractor picklist for "create on behalf of".
  @Roles('admin', 'accountant', 'site_supervisor')
  @Get()
  findAll(@Req() req: any, @Query('siteId') siteId?: string) {
    return this.contractorsService.findAll(req.user, siteId);
  }

  // ─── Transaction reverse — literal path must come before /:id ─────────────
  @Roles('admin', 'accountant')
  @Post('transactions/:txnId/reverse')
  reverseTransaction(
    @Param('txnId') txnId: string,
    @Body() dto: ReverseContractorTransactionDto,
    @Req() req: any,
  ) {
    return this.contractorsService.reverseTransaction(txnId, dto.reason, req.user.id);
  }

  @Roles('admin', 'accountant')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.contractorsService.findOne(id);
  }

  @Roles('admin', 'accountant')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateContractorDto) {
    return this.contractorsService.update(id, dto);
  }

  @Roles('admin', 'accountant')
  @Post(':id/advance')
  giveAdvance(@Param('id') id: string, @Body() dto: GiveAdvanceDto, @Req() req: any) {
    return this.contractorsService.giveAdvance(id, dto, req.user.id);
  }

  @Roles('admin', 'accountant')
  @Post(':id/apply-advance')
  applyAdvance(@Param('id') id: string, @Body() dto: ApplyAdvanceDto, @Req() req: any) {
    return this.contractorsService.applyAdvance(id, dto, req.user.id);
  }

  @Roles('admin', 'accountant')
  @Post(':id/pay')
  payContractor(@Param('id') id: string, @Body() dto: PayContractorDto, @Req() req: any) {
    return this.contractorsService.payContractor(id, dto, req.user.id);
  }

  @Roles('admin', 'accountant')
  @Get(':id/transactions')
  getTransactions(@Param('id') id: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.contractorsService.getTransactions(id, Number(page) || 1, Number(limit) || 20);
  }

  @Roles('admin', 'accountant')
  @Get(':id/statement')
  getStatement(@Param('id') id: string) {
    return this.contractorsService.getStatement(id);
  }
}
