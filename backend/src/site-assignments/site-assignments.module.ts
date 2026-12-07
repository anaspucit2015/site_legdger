import { Module } from '@nestjs/common';
import { SiteAssignmentsController } from './site-assignments.controller';
import { SiteAssignmentsService } from './site-assignments.service';

@Module({
  controllers: [SiteAssignmentsController],
  providers: [SiteAssignmentsService],
})
export class SiteAssignmentsModule {}
