import { IsArray, IsDecimal, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateWorkDoneRequestDto {
  @IsString()
  siteId: string;

  // Only honored when the caller is a site_supervisor creating on behalf of a
  // contractor — ignored (and overridden server-side) for a contractor caller.
  @IsOptional()
  @IsString()
  contractorId?: string;

  @IsString()
  description: string;

  @IsDecimal()
  quantity: string;

  @IsString()
  unit: string;

  @IsDecimal()
  rate: string;

  @IsDecimal()
  amount: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];
}

export class UpdateWorkDoneRequestDto {
  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDecimal()
  quantity?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsDecimal()
  rate?: string;

  @IsOptional()
  @IsDecimal()
  amount?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];
}

export class ApproveWorkDoneRequestDto {
  @IsOptional()
  @IsDecimal()
  approvedQuantity?: string;

  @IsOptional()
  @IsDecimal()
  approvedRate?: string;

  @IsOptional()
  @IsDecimal()
  approvedAmount?: string;

  @IsOptional()
  @IsString()
  inspectionNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  inspectionPhotoUrls?: string[];
}

export class RejectWorkDoneRequestDto {
  @IsString()
  @IsNotEmpty()
  rejectionReason: string;
}
