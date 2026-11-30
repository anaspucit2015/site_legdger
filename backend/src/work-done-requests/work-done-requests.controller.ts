import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { WorkDoneRequestsService } from './work-done-requests.service';
import {
  ApproveWorkDoneRequestDto,
  CreateWorkDoneRequestDto,
  RejectWorkDoneRequestDto,
  UpdateWorkDoneRequestDto,
} from './work-done-requests.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('work-done-requests')
export class WorkDoneRequestsController {
  constructor(private service: WorkDoneRequestsService) {}

  @Roles('contractor', 'site_supervisor')
  @Post()
  create(@Body() dto: CreateWorkDoneRequestDto, @Req() req: any) {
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

  @Roles('contractor')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateWorkDoneRequestDto, @Req() req: any) {
    return this.service.update(id, dto, req.user);
  }

  @Roles('contractor')
  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Req() req: any) {
    return this.service.cancel(id, req.user);
  }

  @Roles('contractor')
  @Post(':id/resubmit')
  resubmit(@Param('id') id: string, @Body() dto: UpdateWorkDoneRequestDto, @Req() req: any) {
    return this.service.resubmit(id, dto, req.user);
  }

  @Roles('site_supervisor', 'accountant', 'admin')
  @Post(':id/approve')
  approve(@Param('id') id: string, @Req() req: any) {
    return this.service.approve(id, req.user);
  }

  @Roles('site_supervisor', 'accountant', 'admin')
  @Post(':id/modify-approve')
  modifyAndApprove(@Param('id') id: string, @Body() dto: ApproveWorkDoneRequestDto, @Req() req: any) {
    return this.service.modifyAndApprove(id, dto, req.user);
  }

  @Roles('site_supervisor', 'accountant', 'admin')
  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() dto: RejectWorkDoneRequestDto, @Req() req: any) {
    return this.service.reject(id, dto, req.user);
  }
}
