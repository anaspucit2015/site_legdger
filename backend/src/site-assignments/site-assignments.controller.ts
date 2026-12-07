import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { SiteAssignmentsService } from './site-assignments.service';
import { CreateUserSiteDto } from './site-assignments.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

// Guarded to admin and accountant only, per the client's 2026-11-30 decision —
// both roles can assign a site_supervisor or a contractor to a site.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'accountant')
@Controller('site-assignments')
export class SiteAssignmentsController {
  constructor(private siteAssignmentsService: SiteAssignmentsService) {}

  // Self-service: the caller's OWN assigned sites, read from the JWT only —
  // never accepts a userId, so a contractor/supervisor can never read another
  // user's assignments. Overrides the class-level admin/accountant guard.
  @Roles('contractor', 'site_supervisor')
  @Get('me')
  findMine(@Req() req: any) {
    return this.siteAssignmentsService.findMine(req.user.id);
  }

  @Post()
  create(@Body() dto: CreateUserSiteDto) {
    return this.siteAssignmentsService.create(dto);
  }

  @Get()
  findAll(@Query('userId') userId?: string, @Query('siteId') siteId?: string) {
    return this.siteAssignmentsService.findAll({ userId, siteId });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.siteAssignmentsService.remove(id);
  }
}
