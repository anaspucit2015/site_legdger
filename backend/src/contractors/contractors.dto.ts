import { IsArray, IsEmail, IsIn, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MinLength } from 'class-validator';

export class CreateContractorDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  contactPerson?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  contactEmail?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  accountTitle?: string;

  @IsOptional()
  @IsString()
  accountNumber?: string;

  @IsOptional()
  @IsString()
  iban?: string;

  @IsOptional()
  @IsString()
  branchCode?: string;

  @IsArray()
  @IsString({ each: true })
  siteIds: string[];

  // Fixed at creation — becomes the permanent openingBalance baseline (same
  // convention as CreateVendorDto.currentBalance).
  @IsOptional()
  @IsNumber()
  currentBalance?: number;
}

export class UpdateContractorDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  contactPerson?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  contactEmail?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  accountTitle?: string;

  @IsOptional()
  @IsString()
  accountNumber?: string;

  @IsOptional()
  @IsString()
  iban?: string;

  @IsOptional()
  @IsString()
  branchCode?: string;

  @IsOptional()
  isActive?: boolean;

  @IsOptional()
  isArchived?: boolean;
}

export class GiveAdvanceDto {
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ApplyAdvanceDto {
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class PayContractorDto {
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsIn(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'JAZZCASH_EASYPAISA'])
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'JAZZCASH_EASYPAISA';

  @IsOptional()
  @IsString()
  paymentRef?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReverseContractorTransactionDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
