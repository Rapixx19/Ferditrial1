import { IsString, IsUUID, IsOptional, IsBoolean, IsObject } from 'class-validator';

export class CreateIndustryBrainDto {
  @IsUUID()
  industryId!: string;

  @IsString()
  name!: string;

  @IsString()
  systemPrompt!: string;

  @IsOptional()
  @IsObject()
  personality?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
