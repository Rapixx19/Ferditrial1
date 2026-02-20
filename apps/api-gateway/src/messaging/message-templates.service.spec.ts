import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { MessageTemplatesService } from './message-templates.service';
import { PrismaService } from '../database/prisma.service';
import { TemplateCategory } from './dto/message-template.dto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockTemplateId = 'template-123';

const mockTemplate = {
  id: mockTemplateId,
  tenantId: mockTenantId,
  name: 'Appointment Confirmation',
  description: 'Sent when booking is confirmed',
  category: 'appointment_confirmation',
  content: 'Hi {{customer_name}}, your appointment at {{business_name}} is confirmed for {{appointment_date}}.',
  variables: [
    { name: 'customer_name', description: 'Customer name', required: true },
    { name: 'business_name', description: 'Business name', required: true },
    { name: 'appointment_date', description: 'Date', required: true },
  ],
  active: true,
  metadata: {},
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-15T10:00:00Z'),
};

const mockTemplateWithDefaults = {
  ...mockTemplate,
  id: 'template-456',
  content: 'Hi {{customer_name}}, welcome to {{business_name}}! Your status is {{status}}.',
  variables: [
    { name: 'customer_name', description: 'Customer name', required: true },
    { name: 'business_name', description: 'Business name', required: true },
    { name: 'status', description: 'Status', required: false, defaultValue: 'active' },
  ],
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  messageTemplate: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
};

describe('MessageTemplatesService', () => {
  let service: MessageTemplatesService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    const mockPrisma = {
      messageTemplate: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessageTemplatesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MessageTemplatesService>(MessageTemplatesService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a new template', async () => {
      prisma.messageTemplate.create.mockResolvedValue(mockTemplate);

      const dto = {
        name: 'Appointment Confirmation',
        description: 'Sent when booking is confirmed',
        category: TemplateCategory.APPOINTMENT_CONFIRMATION,
        content: 'Hi {{customer_name}}, your appointment at {{business_name}} is confirmed for {{appointment_date}}.',
        variables: [
          { name: 'customer_name', description: 'Customer name', required: true },
          { name: 'business_name', description: 'Business name', required: true },
          { name: 'appointment_date', description: 'Date', required: true },
        ],
      };

      const result = await service.create(mockTenantId, dto);

      expect(result.id).toBe(mockTemplateId);
      expect(result.name).toBe(dto.name);
      expect(prisma.messageTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: mockTenantId,
          name: dto.name,
          content: dto.content,
          active: true,
        }),
      });
    });

    it('should throw BadRequestException for undeclared variables', async () => {
      const dto = {
        name: 'Test Template',
        category: TemplateCategory.CUSTOM,
        content: 'Hi {{customer_name}}, your code is {{secret_code}}.',
        variables: [
          { name: 'customer_name', description: 'Name', required: true },
          // secret_code is not declared
        ],
      };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw error message containing undeclared variable names', async () => {
      const dto = {
        name: 'Test Template',
        category: TemplateCategory.CUSTOM,
        content: 'Hi {{undeclared_var}}!',
        variables: [],
      };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        /undeclared_var/,
      );
    });

    it('should use default values for optional fields', async () => {
      prisma.messageTemplate.create.mockResolvedValue({
        ...mockTemplate,
        active: true,
        metadata: {},
      });

      const dto = {
        name: 'Simple Template',
        category: TemplateCategory.CUSTOM,
        content: 'Hello!',
        variables: [],
      };

      await service.create(mockTenantId, dto);

      expect(prisma.messageTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          active: true,
          metadata: {},
        }),
      });
    });

    it('should allow template with no variables', async () => {
      prisma.messageTemplate.create.mockResolvedValue({
        ...mockTemplate,
        content: 'Static content without variables',
        variables: [],
      });

      const dto = {
        name: 'Static Template',
        category: TemplateCategory.CUSTOM,
        content: 'Static content without variables',
        variables: [],
      };

      const result = await service.create(mockTenantId, dto);

      expect(result).toBeDefined();
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated templates', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([mockTemplate]);
      prisma.messageTemplate.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by category', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([mockTemplate]);
      prisma.messageTemplate.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, {
        category: TemplateCategory.APPOINTMENT_CONFIRMATION,
      });

      expect(prisma.messageTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: TemplateCategory.APPOINTMENT_CONFIRMATION,
          }),
        }),
      );
    });

    it('should filter by active status', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([mockTemplate]);
      prisma.messageTemplate.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, { active: true });

      expect(prisma.messageTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ active: true }),
        }),
      );
    });

    it('should calculate pagination correctly', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([]);
      prisma.messageTemplate.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, { page: 3, limit: 10 });

      expect(prisma.messageTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should order by category and name', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([]);
      prisma.messageTemplate.count.mockResolvedValue(0);

      await service.findAll(mockTenantId);

      expect(prisma.messageTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ category: 'asc' }, { name: 'asc' }],
        }),
      );
    });

    it('should return empty when no templates found', async () => {
      prisma.messageTemplate.findMany.mockResolvedValue([]);
      prisma.messageTemplate.count.mockResolvedValue(0);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return template by id', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.findOne(mockTenantId, mockTemplateId);

      expect(result.id).toBe(mockTemplateId);
      expect(result.name).toBe(mockTemplate.name);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockTenantId, 'invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('other-tenant', mockTemplateId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND BY CATEGORY
  // ==========================================================================

  describe('findByCategory', () => {
    it('should return first active template in category', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.findByCategory(
        mockTenantId,
        TemplateCategory.APPOINTMENT_CONFIRMATION,
      );

      expect(result).not.toBeNull();
      expect(result!.category).toBe('appointment_confirmation');
      expect(prisma.messageTemplate.findFirst).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          category: TemplateCategory.APPOINTMENT_CONFIRMATION,
          active: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return null when no template in category', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      const result = await service.findByCategory(
        mockTenantId,
        TemplateCategory.CUSTOM,
      );

      expect(result).toBeNull();
    });

    it('should only return active templates', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await service.findByCategory(mockTenantId, TemplateCategory.WELCOME);

      expect(prisma.messageTemplate.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ active: true }),
        }),
      );
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update template', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.messageTemplate.update.mockResolvedValue({
        ...mockTemplate,
        name: 'Updated Name',
      });

      const result = await service.update(mockTenantId, mockTemplateId, {
        name: 'Updated Name',
      });

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.update(mockTenantId, 'invalid-id', { name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should validate content and variables when updating content', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      await expect(
        service.update(mockTenantId, mockTemplateId, {
          content: 'Hi {{new_undeclared_var}}!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate content with new variables', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.messageTemplate.update.mockResolvedValue({
        ...mockTemplate,
        content: 'Hi {{new_var}}!',
        variables: [{ name: 'new_var', description: 'New', required: true }],
      });

      const result = await service.update(mockTenantId, mockTemplateId, {
        content: 'Hi {{new_var}}!',
        variables: [{ name: 'new_var', description: 'New', required: true }],
      });

      expect(result).toBeDefined();
    });

    it('should allow updating active status', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.messageTemplate.update.mockResolvedValue({
        ...mockTemplate,
        active: false,
      });

      await service.update(mockTenantId, mockTemplateId, { active: false });

      expect(prisma.messageTemplate.update).toHaveBeenCalledWith({
        where: { id: mockTemplateId },
        data: expect.objectContaining({ active: false }),
      });
    });

    it('should allow setting description to null', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.messageTemplate.update.mockResolvedValue({
        ...mockTemplate,
        description: null,
      });

      await service.update(mockTenantId, mockTemplateId, {
        description: undefined,
      });

      // When description is explicitly undefined, it should be included in update
    });
  });

  // ==========================================================================
  // DELETE
  // ==========================================================================

  describe('delete', () => {
    it('should delete existing template', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);
      prisma.messageTemplate.delete.mockResolvedValue(mockTemplate);

      await service.delete(mockTenantId, mockTemplateId);

      expect(prisma.messageTemplate.delete).toHaveBeenCalledWith({
        where: { id: mockTemplateId },
      });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await expect(service.delete(mockTenantId, 'invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // PREVIEW
  // ==========================================================================

  describe('preview', () => {
    it('should preview template with all variables', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.preview(mockTenantId, mockTemplateId, {
        customer_name: 'John',
        business_name: 'Acme Salon',
        appointment_date: 'Jan 15, 2024',
      });

      expect(result.renderedContent).toBe(
        'Hi John, your appointment at Acme Salon is confirmed for Jan 15, 2024.',
      );
      expect(result.missingVariables).toHaveLength(0);
      expect(result.usedVariables).toContain('customer_name');
    });

    it('should report missing required variables', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.preview(mockTenantId, mockTemplateId, {
        customer_name: 'John',
        // missing business_name and appointment_date
      });

      expect(result.missingVariables).toContain('business_name');
      expect(result.missingVariables).toContain('appointment_date');
    });

    it('should include template metadata in preview', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.preview(mockTenantId, mockTemplateId, {});

      expect(result.templateId).toBe(mockTemplateId);
      expect(result.templateName).toBe(mockTemplate.name);
      expect(result.originalContent).toBe(mockTemplate.content);
    });

    it('should work with empty variables object', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.preview(mockTenantId, mockTemplateId);

      expect(result.renderedContent).toBeDefined();
    });
  });

  // ==========================================================================
  // RENDER TEMPLATE
  // ==========================================================================

  describe('renderTemplate', () => {
    it('should substitute all variables', () => {
      const content = 'Hi {{name}}, welcome to {{company}}!';
      const variables = [
        { name: 'name', description: 'Name', required: true },
        { name: 'company', description: 'Company', required: true },
      ];
      const provided = { name: 'John', company: 'Acme' };

      const result = service.renderTemplate(content, variables, provided);

      expect(result.renderedContent).toBe('Hi John, welcome to Acme!');
      expect(result.usedVariables).toEqual(['name', 'company']);
      expect(result.missingVariables).toHaveLength(0);
    });

    it('should use default values when variable not provided', () => {
      const content = 'Status: {{status}}';
      const variables = [
        { name: 'status', description: 'Status', required: false, defaultValue: 'pending' },
      ];
      const provided = {};

      const result = service.renderTemplate(content, variables, provided);

      expect(result.renderedContent).toBe('Status: pending');
      expect(result.usedVariables).toContain('status');
    });

    it('should override default with provided value', () => {
      const content = 'Status: {{status}}';
      const variables = [
        { name: 'status', description: 'Status', required: false, defaultValue: 'pending' },
      ];
      const provided = { status: 'completed' };

      const result = service.renderTemplate(content, variables, provided);

      expect(result.renderedContent).toBe('Status: completed');
    });

    it('should track missing required variables', () => {
      const content = 'Hi {{name}}, your code is {{code}}.';
      const variables = [
        { name: 'name', description: 'Name', required: true },
        { name: 'code', description: 'Code', required: true },
      ];
      const provided = { name: 'John' };

      const result = service.renderTemplate(content, variables, provided);

      expect(result.missingVariables).toContain('code');
      expect(result.renderedContent).toContain('{{code}}');
    });

    it('should not mark optional variables as missing', () => {
      const content = 'Hi {{name}}! Notes: {{notes}}';
      const variables = [
        { name: 'name', description: 'Name', required: true },
        { name: 'notes', description: 'Notes', required: false },
      ];
      const provided = { name: 'John' };

      const result = service.renderTemplate(content, variables, provided);

      expect(result.missingVariables).not.toContain('notes');
    });

    it('should handle multiple occurrences of same variable', () => {
      const content = '{{name}} said: Hello {{name}}!';
      const variables = [
        { name: 'name', description: 'Name', required: true },
      ];
      const provided = { name: 'John' };

      const result = service.renderTemplate(content, variables, provided);

      expect(result.renderedContent).toBe('John said: Hello John!');
    });

    it('should handle content with no variables', () => {
      const content = 'Static message without variables.';
      const variables: any[] = [];
      const provided = {};

      const result = service.renderTemplate(content, variables, provided);

      expect(result.renderedContent).toBe(content);
      expect(result.usedVariables).toHaveLength(0);
      expect(result.missingVariables).toHaveLength(0);
    });
  });

  // ==========================================================================
  // RENDER BY ID
  // ==========================================================================

  describe('renderById', () => {
    it('should render template by ID with all variables', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.renderById(mockTenantId, mockTemplateId, {
        customer_name: 'John',
        business_name: 'Acme Salon',
        appointment_date: 'Jan 15, 2024',
      });

      expect(result.renderedContent).toBe(
        'Hi John, your appointment at Acme Salon is confirmed for Jan 15, 2024.',
      );
      expect(result.template.id).toBe(mockTemplateId);
    });

    it('should throw BadRequestException for missing required variables', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      await expect(
        service.renderById(mockTenantId, mockTemplateId, {
          customer_name: 'John',
          // missing business_name and appointment_date
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should include missing variable names in error message', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      await expect(
        service.renderById(mockTenantId, mockTemplateId, {}),
      ).rejects.toThrow(/customer_name/);
    });

    it('should throw NotFoundException when template not found', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.renderById(mockTenantId, 'invalid-id', {}),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // SEED PRE-BUILT TEMPLATES
  // ==========================================================================

  describe('seedPreBuiltTemplates', () => {
    it('should create all pre-built templates for new tenant', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(null);
      prisma.messageTemplate.create.mockImplementation(async (args) => ({
        id: `template-${Date.now()}`,
        tenantId: mockTenantId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const result = await service.seedPreBuiltTemplates(mockTenantId);

      expect(result.length).toBe(7); // 7 pre-built templates
      expect(prisma.messageTemplate.create).toHaveBeenCalledTimes(7);
    });

    it('should skip existing templates (idempotent)', async () => {
      // First call finds existing template, rest return null
      let callCount = 0;
      prisma.messageTemplate.findFirst.mockImplementation(async () => {
        callCount++;
        return callCount === 1 ? mockTemplate : null;
      });
      prisma.messageTemplate.create.mockImplementation(async (args) => ({
        id: `template-${Date.now()}`,
        tenantId: mockTenantId,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const result = await service.seedPreBuiltTemplates(mockTenantId);

      expect(result.length).toBe(6); // 6 created, 1 skipped
    });

    it('should return empty array when all templates exist', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.seedPreBuiltTemplates(mockTenantId);

      expect(result).toHaveLength(0);
      expect(prisma.messageTemplate.create).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // GET PRE-BUILT TEMPLATE DEFINITIONS
  // ==========================================================================

  describe('getPreBuiltTemplateDefinitions', () => {
    it('should return all pre-built template definitions', () => {
      const definitions = service.getPreBuiltTemplateDefinitions();

      expect(definitions.length).toBe(7);
      expect(definitions[0].name).toBeDefined();
      expect(definitions[0].category).toBeDefined();
      expect(definitions[0].content).toBeDefined();
      expect(definitions[0].variables).toBeDefined();
    });

    it('should include all expected categories', () => {
      const definitions = service.getPreBuiltTemplateDefinitions();
      const categories = definitions.map((d) => d.category);

      expect(categories).toContain(TemplateCategory.APPOINTMENT_CONFIRMATION);
      expect(categories).toContain(TemplateCategory.APPOINTMENT_REMINDER);
      expect(categories).toContain(TemplateCategory.APPOINTMENT_CANCELLATION);
      expect(categories).toContain(TemplateCategory.WELCOME);
      expect(categories).toContain(TemplateCategory.FOLLOW_UP);
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should map all fields correctly', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.findOne(mockTenantId, mockTemplateId);

      expect(result.id).toBe(mockTemplate.id);
      expect(result.tenantId).toBe(mockTemplate.tenantId);
      expect(result.name).toBe(mockTemplate.name);
      expect(result.description).toBe(mockTemplate.description);
      expect(result.category).toBe(mockTemplate.category);
      expect(result.content).toBe(mockTemplate.content);
      expect(result.variables).toEqual(mockTemplate.variables);
      expect(result.active).toBe(mockTemplate.active);
      expect(result.metadata).toEqual(mockTemplate.metadata);
    });

    it('should handle null description', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue({
        ...mockTemplate,
        description: null,
      });

      const result = await service.findOne(mockTenantId, mockTemplateId);

      expect(result.description).toBeNull();
    });

    it('should handle null variables as empty array', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue({
        ...mockTemplate,
        variables: null,
      });

      const result = await service.findOne(mockTenantId, mockTemplateId);

      expect(result.variables).toEqual([]);
    });

    it('should handle null metadata as empty object', async () => {
      prisma.messageTemplate.findFirst.mockResolvedValue({
        ...mockTemplate,
        metadata: null,
      });

      const result = await service.findOne(mockTenantId, mockTemplateId);

      expect(result.metadata).toEqual({});
    });
  });
});
