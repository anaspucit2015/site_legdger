import { Module } from '@nestjs/common';
import { ContractorBillsController } from './contractor-bills.controller';
import { ContractorBillsService } from './contractor-bills.service';
import { SiteAccessModule } from '../common/site-access/site-access.module';

@Module({
  imports: [SiteAccessModule],
  controllers: [ContractorBillsController],
  providers: [ContractorBillsService],
})
export class ContractorBillsModule {}
