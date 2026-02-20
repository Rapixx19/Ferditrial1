import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateMenuItemDto,
  UpdateMenuItemDto,
  MenuItemFiltersDto,
  MenuItemResponse,
  MenuItemListResponse,
  CategoriesResponse,
  BulkCreateMenuItemsDto,
} from './dto/menu-item.dto.js';

@Injectable()
export class MenuItemsService {
  private readonly logger = new Logger(MenuItemsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new menu item
   */
  async create(
    tenantId: string,
    dto: CreateMenuItemDto,
  ): Promise<MenuItemResponse> {
    // Check for duplicate name
    const existing = await this.prisma.menuItem.findFirst({
      where: {
        tenantId,
        name: dto.name,
        deletedAt: null,
      },
    });

    if (existing) {
      throw new ConflictException(`Menu item with name '${dto.name}' already exists`);
    }

    const menuItem = await this.prisma.menuItem.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description || null,
        price: dto.price,
        category: dto.category || null,
        isAvailable: dto.isAvailable ?? true,
        customizations: (dto.customizations || []) as unknown as Prisma.InputJsonValue,
        imageUrl: dto.imageUrl || null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });

    this.logger.log(`Menu item created: ${menuItem.name} for tenant ${tenantId}`);
    return this.mapToResponse(menuItem);
  }

  /**
   * Bulk create menu items
   */
  async bulkCreate(
    tenantId: string,
    dto: BulkCreateMenuItemsDto,
  ): Promise<MenuItemResponse[]> {
    const results: MenuItemResponse[] = [];

    for (const item of dto.items) {
      try {
        const created = await this.create(tenantId, item);
        results.push(created);
      } catch (error) {
        // Skip duplicates, log and continue
        if (error instanceof ConflictException) {
          this.logger.warn(`Skipping duplicate menu item: ${item.name}`);
        } else {
          throw error;
        }
      }
    }

    this.logger.log(`Bulk created ${results.length} menu items for tenant ${tenantId}`);
    return results;
  }

  /**
   * Find all menu items with filters and pagination
   */
  async findAll(
    tenantId: string,
    filters: MenuItemFiltersDto = {},
  ): Promise<MenuItemListResponse> {
    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    const where: Prisma.MenuItemWhereInput = {
      tenantId,
      ...(filters.category && { category: filters.category }),
      ...(filters.isAvailable !== undefined && { isAvailable: filters.isAvailable }),
      ...(filters.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
      // Include deleted items only if explicitly requested
      ...(!filters.includeDeleted && { deletedAt: null }),
    };

    const [menuItems, total] = await Promise.all([
      this.prisma.menuItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.count({ where }),
    ]);

    return {
      data: menuItems.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  /**
   * Get available menu items (for AI voice assistant)
   */
  async findAvailable(
    tenantId: string,
    category?: string,
  ): Promise<MenuItemResponse[]> {
    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        tenantId,
        isAvailable: true,
        deletedAt: null,
        ...(category && { category }),
      },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });

    return menuItems.map(this.mapToResponse);
  }

  /**
   * Find a single menu item by ID
   */
  async findOne(tenantId: string, id: string): Promise<MenuItemResponse> {
    const menuItem = await this.prisma.menuItem.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    return this.mapToResponse(menuItem);
  }

  /**
   * Find menu items by name (fuzzy search for voice assistant)
   */
  async findByName(
    tenantId: string,
    name: string,
  ): Promise<MenuItemResponse[]> {
    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        tenantId,
        deletedAt: null,
        name: {
          contains: name,
          mode: 'insensitive',
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return menuItems.map(this.mapToResponse);
  }

  /**
   * Check if an item is available
   */
  async checkAvailability(
    tenantId: string,
    itemName: string,
  ): Promise<{ available: boolean; item?: MenuItemResponse; suggestions?: MenuItemResponse[] }> {
    // First try exact match
    const exactMatch = await this.prisma.menuItem.findFirst({
      where: {
        tenantId,
        name: { equals: itemName, mode: 'insensitive' },
        deletedAt: null,
      },
    });

    if (exactMatch) {
      return {
        available: exactMatch.isAvailable,
        item: this.mapToResponse(exactMatch),
      };
    }

    // Try fuzzy match
    const fuzzyMatches = await this.prisma.menuItem.findMany({
      where: {
        tenantId,
        deletedAt: null,
        name: { contains: itemName, mode: 'insensitive' },
      },
      take: 3,
    });

    if (fuzzyMatches.length > 0) {
      const availableItems = fuzzyMatches.filter((m) => m.isAvailable);
      return {
        available: availableItems.length > 0,
        suggestions: fuzzyMatches.map(this.mapToResponse),
      };
    }

    return { available: false };
  }

  /**
   * Update a menu item
   */
  async update(
    tenantId: string,
    id: string,
    dto: UpdateMenuItemDto,
  ): Promise<MenuItemResponse> {
    const existing = await this.prisma.menuItem.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Menu item not found');
    }

    // Check for duplicate name if name is being changed
    if (dto.name && dto.name !== existing.name) {
      const duplicate = await this.prisma.menuItem.findFirst({
        where: {
          tenantId,
          name: dto.name,
          deletedAt: null,
          id: { not: id },
        },
      });

      if (duplicate) {
        throw new ConflictException(`Menu item with name '${dto.name}' already exists`);
      }
    }

    const menuItem = await this.prisma.menuItem.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        price: dto.price !== undefined ? dto.price : undefined,
        category: dto.category,
        isAvailable: dto.isAvailable,
        customizations: dto.customizations as unknown as Prisma.InputJsonValue,
        imageUrl: dto.imageUrl,
        sortOrder: dto.sortOrder,
      },
    });

    this.logger.log(`Menu item updated: ${menuItem.name}`);
    return this.mapToResponse(menuItem);
  }

  /**
   * Toggle menu item availability
   */
  async toggleAvailability(
    tenantId: string,
    id: string,
    isAvailable: boolean,
  ): Promise<MenuItemResponse> {
    const existing = await this.prisma.menuItem.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Menu item not found');
    }

    const menuItem = await this.prisma.menuItem.update({
      where: { id },
      data: { isAvailable },
    });

    this.logger.log(
      `Menu item ${menuItem.name} availability set to ${isAvailable}`,
    );
    return this.mapToResponse(menuItem);
  }

  /**
   * Soft delete a menu item
   */
  async remove(tenantId: string, id: string): Promise<void> {
    const existing = await this.prisma.menuItem.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Menu item not found');
    }

    await this.prisma.menuItem.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Menu item soft-deleted: ${existing.name}`);
  }

  /**
   * Restore a soft-deleted menu item
   */
  async restore(tenantId: string, id: string): Promise<MenuItemResponse> {
    const existing = await this.prisma.menuItem.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted menu item not found');
    }

    const menuItem = await this.prisma.menuItem.update({
      where: { id },
      data: { deletedAt: null },
    });

    this.logger.log(`Menu item restored: ${menuItem.name}`);
    return this.mapToResponse(menuItem);
  }

  /**
   * Get all categories for a tenant
   */
  async getCategories(tenantId: string): Promise<CategoriesResponse> {
    const items = await this.prisma.menuItem.findMany({
      where: {
        tenantId,
        deletedAt: null,
        category: { not: null },
      },
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    });

    return {
      categories: items
        .map((item) => item.category)
        .filter((c): c is string => c !== null),
    };
  }

  /**
   * Map database menu item to response format
   */
  private mapToResponse = (menuItem: {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    price: Prisma.Decimal;
    category: string | null;
    isAvailable: boolean;
    customizations: unknown;
    imageUrl: string | null;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    allergens?: string[];
    preparationTime?: number | null;
    isVegetarian?: boolean;
    isVegan?: boolean;
    isGlutenFree?: boolean;
  }): MenuItemResponse => {
    return {
      id: menuItem.id,
      tenantId: menuItem.tenantId,
      name: menuItem.name,
      description: menuItem.description,
      price: Number(menuItem.price),
      category: menuItem.category,
      isAvailable: menuItem.isAvailable,
      customizations:
        menuItem.customizations as MenuItemResponse['customizations'],
      imageUrl: menuItem.imageUrl,
      sortOrder: menuItem.sortOrder,
      createdAt: menuItem.createdAt,
      updatedAt: menuItem.updatedAt,
      deletedAt: menuItem.deletedAt,
      allergens: menuItem.allergens ?? [],
      preparationTime: menuItem.preparationTime ?? null,
      isVegetarian: menuItem.isVegetarian ?? false,
      isVegan: menuItem.isVegan ?? false,
      isGlutenFree: menuItem.isGlutenFree ?? false,
    };
  };
}
