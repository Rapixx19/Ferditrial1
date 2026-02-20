import { IsString, IsOptional, IsUUID } from 'class-validator';

export class UploadDocumentDto {
  @IsOptional()
  @IsUUID()
  industryBrainId?: string;

  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  type?: string;
}
