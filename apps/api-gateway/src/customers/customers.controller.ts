import 'reflect-metadata';
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  Res,
  Header,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CustomersService } from './customers.service.js';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerResponse,
  CustomerListResponse,
  BulkCreateCustomerDto,
  BulkUpdateCustomerDto,
  BulkDeleteCustomerDto,
  BulkOperationResponse,
} from './dto/customer.dto.js';
import type { ExportFormat } from './dto/customer.dto.js';
import { DualAuth } from '../auth/decorators/dual-auth.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { CsvImportService } from './import/csv-import.service.js';
import { CsvParserService } from './import/csv-parser.service.js';
import { CsvImportDto, CsvImportResult } from './import/dto/csv-import.dto.js';

@ApiTags('Customers')
@Controller('tenants/:tenantId/customers')
@DualAuth()
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly csvImportService: CsvImportService,
    private readonly csvParserService: CsvParserService,
  ) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateCustomerDto,
  ): Promise<CustomerResponse> {
    // Override tenantId from URL path
    return this.customersService.create({ ...dto, tenantId });
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('search') search?: string,
    @Query('vipOnly') vipOnly?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ): Promise<CustomerListResponse> {
    return this.customersService.findAllByTenant(
      tenantId,
      pagination.page,
      pagination.limit,
      search,
      vipOnly === 'true',
      includeDeleted === 'true',
    );
  }

  // Specific routes must come BEFORE generic :id route
  @Get('phone/:phone')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async findByPhone(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('phone') phone: string,
  ): Promise<CustomerResponse> {
    return this.customersService.findByPhone(tenantId, phone);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CustomerResponse> {
    return this.customersService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
  ): Promise<CustomerResponse> {
    return this.customersService.update(id, tenantId, dto);
  }

  @Patch(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async patch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
  ): Promise<CustomerResponse> {
    return this.customersService.update(id, tenantId, dto);
  }

  @Post(':id/tags/:tag')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async addTag(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tag') tag: string,
  ): Promise<CustomerResponse> {
    return this.customersService.addTag(id, tenantId, tag);
  }

  @Delete(':id/tags/:tag')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async removeTag(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tag') tag: string,
  ): Promise<CustomerResponse> {
    return this.customersService.removeTag(id, tenantId, tag);
  }

  @Post(':id/blacklist')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:customers')
  @HttpCode(HttpStatus.NO_CONTENT)
  async blacklist(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.customersService.blacklist(id, tenantId);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:customers')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.customersService.remove(id, tenantId);
  }

  @Post(':id/restore')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async restore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CustomerResponse> {
    return this.customersService.restore(id, tenantId);
  }

  // ==================== BULK OPERATIONS ====================

  @Post('bulk/create')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async bulkCreate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkCreateCustomerDto,
  ): Promise<BulkOperationResponse> {
    return this.customersService.bulkCreate(tenantId, dto);
  }

  @Put('bulk/update')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async bulkUpdate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkUpdateCustomerDto,
  ): Promise<BulkOperationResponse> {
    return this.customersService.bulkUpdate(tenantId, dto);
  }

  @Post('bulk/delete')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:customers')
  async bulkDelete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkDeleteCustomerDto,
  ): Promise<BulkOperationResponse> {
    return this.customersService.bulkDelete(tenantId, dto);
  }

  @Post('bulk/tags/:tag')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async bulkAddTag(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('tag') tag: string,
    @Body('ids') ids: string[],
  ): Promise<BulkOperationResponse> {
    return this.customersService.bulkAddTag(tenantId, ids, tag);
  }

  // ==================== EXPORT ====================

  @Get('export/:format')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async exportCustomers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('format') format: ExportFormat,
    @Query('includeBlacklisted') includeBlacklisted?: string,
  ): Promise<string> {
    return this.customersService.exportCustomers(tenantId, format, includeBlacklisted === 'true');
  }

  // ==================== CSV IMPORT ====================

  /**
   * Upload and process a CSV file to import customers
   * Supports various CSV formats with automatic column detection
   */
  @Post('import/csv')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB max
      },
      fileFilter: (_req, file, callback) => {
        if (!file.originalname.match(/\.(csv)$/i)) {
          return callback(new BadRequestException('Only CSV files are allowed'), false);
        }
        callback(null, true);
      },
    }),
  )
  async importCsv(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @Body() options: CsvImportDto,
  ): Promise<CsvImportResult> {
    if (!file) {
      throw new BadRequestException('CSV file is required');
    }

    return this.csvImportService.importFromBuffer(tenantId, file.buffer, options);
  }

  /**
   * Perform a dry run of CSV import to preview results without making changes
   */
  @Post('import/csv/dry-run')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB max
      },
      fileFilter: (_req, file, callback) => {
        if (!file.originalname.match(/\.(csv)$/i)) {
          return callback(new BadRequestException('Only CSV files are allowed'), false);
        }
        callback(null, true);
      },
    }),
  )
  async importCsvDryRun(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @Body() options: CsvImportDto,
  ): Promise<CsvImportResult> {
    if (!file) {
      throw new BadRequestException('CSV file is required');
    }

    return this.csvImportService.dryRun(tenantId, file.buffer, options);
  }

  /**
   * Download a CSV template for customer import
   * The template includes all supported columns with example data
   */
  @Get('import/template')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="customer-import-template.csv"')
  async getImportTemplate(@Res() res: Response, @Query('format') format?: string): Promise<void> {
    const template =
      format === 'separate-names'
        ? this.csvParserService.generateTemplateWithSeparateNames()
        : this.csvParserService.generateTemplate();

    res.send(template);
  }
}
