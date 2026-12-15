import { Module } from '@nestjs/common';
import { WorkDoneRequestsController } from './work-done-requests.controller';
import { WorkDoneRequestsService } from './work-done-requests.service';
import { SiteAccessModule } from '../common/site-access/site-access.module';

@Module({
  imports: [SiteAccessModule],
  controllers: [WorkDoneRequestsController],
  providers: [WorkDoneRequestsService],
})
export class WorkDoneRequestsModule {}
