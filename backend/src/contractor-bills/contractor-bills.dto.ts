import { IsDecimal, IsString, IsNotEmpty } from 'class-validator';

export class UpdateContractorBillAmountDto {
  @IsDecimal()
  totalAmount: string;
}

export class VoidContractorBillDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
