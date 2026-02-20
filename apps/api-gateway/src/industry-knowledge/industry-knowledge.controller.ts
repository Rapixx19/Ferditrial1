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
import { IndustryKnowledgeService } from './industry-knowledge.service.js';
import {
  CreateIndustryKnowledgeDto,
  UpdateIndustryKnowledgeDto,
  IndustryKnowledgeResponse,
  IndustryKnowledgeListResponse,
} from './dto/industry-knowledge.dto.js';

@ApiTags('Industry Knowledge')
@Controller('industries/:industryId/knowledge')
@UseGuards(JwtAuthGuard)
export class IndustryKnowledgeController {
  constructor(private readonly industryKnowledgeService: IndustryKnowledgeService) {}

  @Post()
  @Roles(UserRoles.PLATFORM_ADMIN)
  async create(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Body() dto: CreateIndustryKnowledgeDto,
  ): Promise<IndustryKnowledgeResponse> {
    return this.industryKnowledgeService.create(industryId, dto);
  }

  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<IndustryKnowledgeListResponse> {
    return this.industryKnowledgeService.findAll(
      industryId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      category,
      activeOnly !== 'false',
    );
  }

  @Get('search')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async search(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Query('q') query: string,
    @Query('category') category?: string,
    @Query('limit') limit?: string,
  ): Promise<IndustryKnowledgeResponse[]> {
    return this.industryKnowledgeService.search(
      industryId,
      query || '',
      category,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('category/:category')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCategory(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Param('category') category: string,
  ): Promise<IndustryKnowledgeResponse[]> {
    return this.industryKnowledgeService.findByCategory(industryId, category);
  }

  @Get(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IndustryKnowledgeResponse> {
    return this.industryKnowledgeService.findOne(id, industryId);
  }

  @Put(':id')
  @Roles(UserRoles.PLATFORM_ADMIN)
  async update(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIndustryKnowledgeDto,
  ): Promise<IndustryKnowledgeResponse> {
    return this.industryKnowledgeService.update(id, industryId, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.PLATFORM_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.industryKnowledgeService.remove(id, industryId);
  }
}
