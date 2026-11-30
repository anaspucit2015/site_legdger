import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { DemandRequestsService } from './demand-requests.service';
import { CreateDemandRequestDto, RejectDemandRequestDto } from './demand-requests.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('demand-requests')
export class DemandRequestsController {
  constructor(private service: DemandRequestsService) {}

  @Roles('contractor')
  @Post()
  create(@Body() dto: CreateDemandRequestDto, @Req() req: any) {
    return this.service.create(dto, req.user);
  }

  @Roles('contractor', 'site_supervisor', 'accountant', 'admin')
  @Get()
  findAll(@Req() req: any, @Query('siteId') siteId?: string, @Query('status') status?: string) {
    return this.service.findAll(req.user, { siteId, status });
  }

  @Roles('contractor', 'site_supervisor', 'accountant', 'admin')
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.service.findOne(id, req.user);
  }

  @Roles('site_supervisor', 'accountant', 'admin')
  @Post(':id/approve')
  approve(@Param('id') id: string, @Req() req: any) {
    return this.service.approve(id, req.user);
  }

  @Roles('site_supervisor', 'accountant', 'admin')
  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() dto: RejectDemandRequestDto, @Req() req: any) {
    return this.service.reject(id, dto, req.user);
  }
}
