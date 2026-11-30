import { IsArray, IsDecimal, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class DemandLineItemDto {
  @IsString()
  item: string;

  @IsDecimal()
  quantity: string;

  @IsString()
  unit: string;
}

export class CreateDemandRequestDto {
  @IsString()
  siteId: string;

  @IsOptional()
  @IsString()
  vendorId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DemandLineItemDto)
  lineItems: DemandLineItemDto[];
}

export class RejectDemandRequestDto {
  @IsString()
  @IsNotEmpty()
  rejectionReason: string;
}
