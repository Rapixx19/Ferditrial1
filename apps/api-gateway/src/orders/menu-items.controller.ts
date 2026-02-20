import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { MenuItemsService } from './menu-items.service.js';
import { TenantRequiredException } from '../common/exceptions/business.exception.js';
import {
  CreateMenuItemDto,
  UpdateMenuItemDto,
  ToggleAvailabilityDto,
  BulkCreateMenuItemsDto,
  MenuItemFiltersDto,
  MenuItemResponse,
  MenuItemListResponse,
  CategoriesResponse,
} from './dto/menu-item.dto.js';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  tenantId: string | null;
}

@ApiTags('Menu Items')
@Controller('menu-items')
@UseGuards(JwtAuthGuard, TenantGuard)
export class MenuItemsController {
  constructor(private readonly menuItemsService: MenuItemsService) {}

  /**
   * List all menu items with filters
   * GET /menu-items
   */
  @Get()
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() filters: MenuItemFiltersDto,
  ): Promise<MenuItemListResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.findAll(user.tenantId, filters);
  }

  /**
   * Get all available menu items (for ordering)
   * GET /menu-items/available
   */
  @Get('available')
  async findAvailable(
    @CurrentUser() user: AuthenticatedUser,
    @Query('category') category?: string,
  ): Promise<MenuItemResponse[]> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.findAvailable(user.tenantId, category);
  }

  /**
   * Get all categories
   * GET /menu-items/categories
   */
  @Get('categories')
  async getCategories(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CategoriesResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.getCategories(user.tenantId);
  }

  /**
   * Check item availability by name
   * GET /menu-items/check-availability
   */
  @Get('check-availability')
  async checkAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Query('name') itemName: string,
  ): Promise<{
    available: boolean;
    item?: MenuItemResponse;
    suggestions?: MenuItemResponse[];
  }> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.checkAvailability(user.tenantId, itemName);
  }

  /**
   * Search menu items by name
   * GET /menu-items/search
   */
  @Get('search')
  async searchByName(
    @CurrentUser() user: AuthenticatedUser,
    @Query('name') name: string,
  ): Promise<MenuItemResponse[]> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.findByName(user.tenantId, name);
  }

  /**
   * Get a single menu item by ID
   * GET /menu-items/:id
   */
  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MenuItemResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.findOne(user.tenantId, id);
  }

  /**
   * Create a new menu item
   * POST /menu-items
   */
  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMenuItemDto,
  ): Promise<MenuItemResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.create(user.tenantId, dto);
  }

  /**
   * Bulk create menu items
   * POST /menu-items/bulk
   */
  @Post('bulk')
  async bulkCreate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkCreateMenuItemsDto,
  ): Promise<MenuItemResponse[]> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.bulkCreate(user.tenantId, dto);
  }

  /**
   * Update a menu item
   * PATCH /menu-items/:id
   */
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMenuItemDto,
  ): Promise<MenuItemResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.update(user.tenantId, id, dto);
  }

  /**
   * Toggle menu item availability
   * PATCH /menu-items/:id/availability
   */
  @Patch(':id/availability')
  async toggleAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleAvailabilityDto,
  ): Promise<MenuItemResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.toggleAvailability(
      user.tenantId,
      id,
      dto.isAvailable,
    );
  }

  /**
   * Soft delete a menu item
   * DELETE /menu-items/:id
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.remove(user.tenantId, id);
  }

  /**
   * Restore a soft-deleted menu item
   * POST /menu-items/:id/restore
   */
  @Post(':id/restore')
  async restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MenuItemResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.menuItemsService.restore(user.tenantId, id);
  }
}
