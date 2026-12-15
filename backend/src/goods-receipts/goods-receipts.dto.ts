import { IsArray, IsDecimal, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class GoodsReceiptLineItemDto {
  @IsString()
  item: string;

  @IsDecimal()
  quantity: string;

  @IsString()
  unit: string;
}

export class CreateGoodsReceiptDto {
  @IsString()
  siteId: string;

  @IsOptional()
  @IsString()
  demandRequestId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GoodsReceiptLineItemDto)
  lineItems: GoodsReceiptLineItemDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateGoodsReceiptDto {
  @IsOptional()
  @IsString()
  demandRequestId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GoodsReceiptLineItemDto)
  lineItems?: GoodsReceiptLineItemDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectGoodsReceiptDto {
  @IsString()
  @IsNotEmpty()
  rejectionReason: string;
}
