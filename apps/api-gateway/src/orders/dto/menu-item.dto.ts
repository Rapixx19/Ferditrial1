import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsBoolean,
  IsInt,
  Min,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Menu item customization option
 */
export class MenuItemCustomizationOptionDto {
  @IsString()
  name!: string;

  @IsArray()
  @IsString({ each: true })
  options!: string[];

  @IsOptional()
  @IsObject()
  priceModifiers?: Record<string, number>;

  @IsOptional()
  @IsBoolean()
  required?: boolean;
}

/**
 * Create menu item DTO
 */
export class CreateMenuItemDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuItemCustomizationOptionDto)
  customizations?: MenuItemCustomizationOptionDto[];

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  // Allergen and dietary information
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  preparationTime?: number;

  @IsOptional()
  @IsBoolean()
  isVegetarian?: boolean;

  @IsOptional()
  @IsBoolean()
  isVegan?: boolean;

  @IsOptional()
  @IsBoolean()
  isGlutenFree?: boolean;
}

/**
 * Update menu item DTO
 */
export class UpdateMenuItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuItemCustomizationOptionDto)
  customizations?: MenuItemCustomizationOptionDto[];

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  // Allergen and dietary information
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  preparationTime?: number;

  @IsOptional()
  @IsBoolean()
  isVegetarian?: boolean;

  @IsOptional()
  @IsBoolean()
  isVegan?: boolean;

  @IsOptional()
  @IsBoolean()
  isGlutenFree?: boolean;
}

/**
 * Toggle availability DTO
 */
export class ToggleAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}

/**
 * Bulk create menu items DTO
 */
export class BulkCreateMenuItemsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMenuItemDto)
  items!: CreateMenuItemDto[];
}

/**
 * Menu item filters DTO
 */
export class MenuItemFiltersDto {
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isAvailable?: boolean;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  includeDeleted?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number;

  // Dietary filters
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isVegetarian?: boolean;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isVegan?: boolean;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isGlutenFree?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludeAllergens?: string[];
}

/**
 * Menu item response
 */
export interface MenuItemResponse {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  isAvailable: boolean;
  customizations: MenuItemCustomizationOptionDto[];
  imageUrl: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  // Allergen and dietary information
  allergens: string[];
  preparationTime: number | null;
  isVegetarian: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
}

/**
 * Menu item list response with pagination
 */
export interface MenuItemListResponse {
  data: MenuItemResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Categories response
 */
export interface CategoriesResponse {
  categories: string[];
}
