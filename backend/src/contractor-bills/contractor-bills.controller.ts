import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ContractorBillsService } from './contractor-bills.service';
import { UpdateContractorBillAmountDto, VoidContractorBillDto } from './contractor-bills.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('contractor-bills')
export class ContractorBillsController {
  constructor(private service: ContractorBillsService) {}

  @Roles('contractor', 'site_supervisor', 'accountant', 'admin')
  @Get()
  findAll(
    @Req() req: any,
    @Query('contractorId') contractorId?: string,
    @Query('siteId') siteId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.findAll(req.user, { contractorId, siteId, status });
  }

  @Roles('contractor', 'site_supervisor', 'accountant', 'admin')
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.service.findOne(id, req.user);
  }

  // ─── admin/accountant only — never site_supervisor (decision 2026-12-07) ──

  @Roles('admin', 'accountant')
  @Post(':id/approve')
  approve(@Param('id') id: string, @Req() req: any) {
    return this.service.approve(id, req.user);
  }

  @Roles('admin', 'accountant')
  @Post(':id/void')
  voidBill(@Param('id') id: string, @Body() dto: VoidContractorBillDto, @Req() req: any) {
    return this.service.voidBill(id, dto, req.user);
  }

  @Roles('admin', 'accountant')
  @Patch(':id')
  updateAmount(@Param('id') id: string, @Body() dto: UpdateContractorBillAmountDto, @Req() req: any) {
    return this.service.updateAmount(id, dto, req.user);
  }
}
