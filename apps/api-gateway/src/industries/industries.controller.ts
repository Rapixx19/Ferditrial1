import {
  Controller,
  Get,
  Post,
  Put,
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
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { IndustriesService } from './industries.service.js';
import {
  CreateIndustryDto,
  UpdateIndustryDto,
  IndustryResponse,
  IndustryListResponse,
} from './dto/industry.dto.js';

@ApiTags('Industries')
@Controller('industries')
@UseGuards(JwtAuthGuard)
export class IndustriesController {
  constructor(private readonly industriesService: IndustriesService) {}

  @Post()
  @Roles(UserRoles.PLATFORM_ADMIN)
  async create(@Body() dto: CreateIndustryDto): Promise<IndustryResponse> {
    return this.industriesService.create(dto);
  }

  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<IndustryListResponse> {
    return this.industriesService.findAll(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      activeOnly !== 'false',
    );
  }

  @Get('code/:code')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCode(@Param('code') code: string): Promise<IndustryResponse> {
    return this.industriesService.findByCode(code);
  }

  @Get(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IndustryResponse> {
    return this.industriesService.findOne(id);
  }

  @Put(':id')
  @Roles(UserRoles.PLATFORM_ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIndustryDto,
  ): Promise<IndustryResponse> {
    return this.industriesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.PLATFORM_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.industriesService.remove(id);
  }
}
