import { IsString } from 'class-validator';

export class CreateUserSiteDto {
  @IsString()
  userId: string;

  @IsString()
  siteId: string;
}
