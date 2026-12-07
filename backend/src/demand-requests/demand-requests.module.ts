import { Module } from '@nestjs/common';
import { DemandRequestsController } from './demand-requests.controller';
import { DemandRequestsService } from './demand-requests.service';
import { SiteAccessModule } from '../common/site-access/site-access.module';

@Module({
  imports: [SiteAccessModule],
  controllers: [DemandRequestsController],
  providers: [DemandRequestsService],
})
export class DemandRequestsModule {}
