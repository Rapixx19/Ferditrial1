import 'reflect-metadata';
import { IsString, IsOptional, IsEnum, IsUUID } from 'class-validator';

export enum DocumentType {
  FAQ = 'faq',
  PDF = 'pdf',
  POLICY = 'policy',
  PROCEDURE = 'procedure',
}

export class CreateDocumentDto {
  @IsUUID()
  tenantId!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  extractedText?: string;

  @IsEnum(DocumentType)
  type!: DocumentType;

  @IsOptional()
  terminology?: Record<string, unknown>;
}

export class CreateFaqDto {
  @IsUUID()
  tenantId!: string;

  @IsString()
  question!: string;

  @IsString()
  answer!: string;

  @IsOptional()
  @IsString()
  category?: string;
}
