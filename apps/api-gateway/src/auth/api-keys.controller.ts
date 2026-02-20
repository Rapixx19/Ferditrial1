import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiKeysService } from './services/api-keys.service.js';
import {
  CreateApiKeyDto,
  UpdateApiKeyDto,
  ApiKeyResponse,
  ApiKeyCreatedResponse,
  ApiKeyListResponse,
} from './dto/api-keys.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, UserRoles, UserRole } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from './decorators/current-user.decorator.js';

interface AuthenticatedUser {
  id: string;
  tenantId: string;
  role: UserRole;
}

/**
 * Controller for managing API keys.
 * Allows tenants to create, list, update, and revoke API keys.
 */
@Controller('api-keys')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  /**
   * Create a new API key
   * Returns the full key only once - store it securely!
   */
  @Post()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async create(
    @Body() dto: CreateApiKeyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiKeyCreatedResponse> {
    return this.apiKeysService.create(user.tenantId, user.id, dto);
  }

  /**
   * List all API keys for the tenant
   */
  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiKeyListResponse> {
    return this.apiKeysService.findAll(user.tenantId);
  }

  /**
   * Get a specific API key by ID
   */
  @Get(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiKeyResponse> {
    return this.apiKeysService.findOne(id, user.tenantId);
  }

  /**
   * Update an API key
   */
  @Patch(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateApiKeyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiKeyResponse> {
    return this.apiKeysService.update(id, user.tenantId, dto);
  }

  /**
   * Revoke an API key (soft delete)
   */
  @Post(':id/revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async revoke(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    return this.apiKeysService.revoke(id, user.tenantId, user.id);
  }

  /**
   * Delete an API key permanently
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    return this.apiKeysService.delete(id, user.tenantId);
  }
}
