import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ContractorsService } from './contractors.service';
import { CreateContractorDto, UpdateContractorDto } from './contractors.dto';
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
}
