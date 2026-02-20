import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { IndustryKnowledgeService } from './industry-knowledge.service.js';
import { PrismaService } from '../database/prisma.service.js';

type MockPrismaService = {
  industry: {
    findUnique: jest.Mock;
  };
  industryKnowledge: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
};

describe('IndustryKnowledgeService', () => {
  let service: IndustryKnowledgeService;
  let prisma: MockPrismaService;

  const mockKnowledge = {
    id: 'knowledge-1',
    industryId: 'industry-1',
    category: 'faq',
    question: 'What are your hours?',
    answer: 'We are open 9am-5pm Monday to Friday.',
    keywords: ['hours', 'open', 'schedule'],
    priority: 10,
    metadata: { source: 'manual' },
    active: true,
    createdAt: new Date('2024-01-15T10:00:00Z'),
    updatedAt: new Date('2024-01-15T10:00:00Z'),
  };

  const mockIndustry = {
    id: 'industry-1',
    name: 'Hair Salon',
    slug: 'hair-salon',
  };

  beforeEach(async () => {
    const mockPrisma = {
      industry: {
        findUnique: jest.fn(),
      },
      industryKnowledge: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IndustryKnowledgeService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<IndustryKnowledgeService>(IndustryKnowledgeService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      category: 'faq',
      question: 'What services do you offer?',
      answer: 'We offer haircuts, coloring, and styling.',
      keywords: ['services', 'haircut', 'color'],
      priority: 5,
    };

    it('should create industry knowledge entry', async () => {
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryKnowledge.create.mockResolvedValue({
        ...mockKnowledge,
        ...createDto,
      });

      const result = await service.create('industry-1', createDto);

      expect(result.category).toBe('faq');
      expect(result.question).toBe('What services do you offer?');
      expect(prisma.industryKnowledge.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          industryId: 'industry-1',
          category: 'faq',
          question: createDto.question,
          answer: createDto.answer,
          keywords: createDto.keywords,
          priority: 5,
        }),
      });
    });

    it('should throw NotFoundException when industry not found', async () => {
      prisma.industry.findUnique.mockResolvedValue(null);

      await expect(service.create('invalid-industry', createDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should use default values for optional fields', async () => {
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryKnowledge.create.mockResolvedValue({
        ...mockKnowledge,
        question: null,
        keywords: [],
        priority: 0,
        metadata: {},
      });

      await service.create('industry-1', {
        category: 'info',
        answer: 'General information',
      });

      expect(prisma.industryKnowledge.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          question: null,
          keywords: [],
          priority: 0,
          metadata: {},
          active: true,
        }),
      });
    });

    it('should handle metadata field', async () => {
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryKnowledge.create.mockResolvedValue({
        ...mockKnowledge,
        metadata: { source: 'import', version: 1 },
      });

      await service.create('industry-1', {
        category: 'faq',
        answer: 'Test answer',
        metadata: { source: 'import', version: 1 },
      });

      expect(prisma.industryKnowledge.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: { source: 'import', version: 1 },
        }),
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated knowledge entries', async () => {
      const entries = [mockKnowledge, { ...mockKnowledge, id: 'knowledge-2' }];
      prisma.industryKnowledge.findMany.mockResolvedValue(entries);
      prisma.industryKnowledge.count.mockResolvedValue(2);

      const result = await service.findAll('industry-1', 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by category', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);
      prisma.industryKnowledge.count.mockResolvedValue(1);

      await service.findAll('industry-1', 1, 20, 'faq');

      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          industryId: 'industry-1',
          category: 'faq',
          active: true,
        }),
        skip: 0,
        take: 20,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });

    it('should include inactive entries when activeOnly is false', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([
        { ...mockKnowledge, active: false },
      ]);
      prisma.industryKnowledge.count.mockResolvedValue(1);

      await service.findAll('industry-1', 1, 20, undefined, false);

      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          industryId: 'industry-1',
        }),
        skip: 0,
        take: 20,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });

    it('should handle pagination correctly', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);
      prisma.industryKnowledge.count.mockResolvedValue(25);

      const result = await service.findAll('industry-1', 2, 10);

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
    });

    it('should return empty list when no entries found', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([]);
      prisma.industryKnowledge.count.mockResolvedValue(0);

      const result = await service.findAll('industry-1');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('findOne', () => {
    it('should return knowledge entry by id', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);

      const result = await service.findOne('knowledge-1', 'industry-1');

      expect(result.id).toBe('knowledge-1');
      expect(result.question).toBe('What are your hours?');
      expect(prisma.industryKnowledge.findFirst).toHaveBeenCalledWith({
        where: { id: 'knowledge-1', industryId: 'industry-1' },
      });
    });

    it('should throw NotFoundException when entry not found', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'industry-1')).rejects.toThrow(
        new NotFoundException('Industry knowledge entry not found'),
      );
    });
  });

  describe('search', () => {
    it('should search in keywords, question, and answer', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);

      const result = await service.search('industry-1', 'hours open');

      expect(result).toHaveLength(1);
      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          industryId: 'industry-1',
          active: true,
          OR: expect.arrayContaining([
            { keywords: { hasSome: ['hours', 'open'] } },
          ]),
        }),
        take: 20,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });

    it('should filter by category when provided', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);

      await service.search('industry-1', 'test', 'faq');

      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          category: 'faq',
        }),
        take: 20,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });

    it('should respect custom limit', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);

      await service.search('industry-1', 'test', undefined, 5);

      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 5,
        }),
      );
    });

    it('should return empty array when no matches', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([]);

      const result = await service.search('industry-1', 'nonexistent');

      expect(result).toHaveLength(0);
    });

    it('should filter out empty search terms', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([mockKnowledge]);

      await service.search('industry-1', '  hours   open  ');

      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { keywords: { hasSome: ['hours', 'open'] } },
          ]),
        }),
        take: 20,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });
  });

  describe('findByCategory', () => {
    it('should return entries for category', async () => {
      const entries = [mockKnowledge, { ...mockKnowledge, id: 'knowledge-2' }];
      prisma.industryKnowledge.findMany.mockResolvedValue(entries);

      const result = await service.findByCategory('industry-1', 'faq');

      expect(result).toHaveLength(2);
      expect(prisma.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: {
          industryId: 'industry-1',
          category: 'faq',
          active: true,
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    });

    it('should return empty array when no entries in category', async () => {
      prisma.industryKnowledge.findMany.mockResolvedValue([]);

      const result = await service.findByCategory('industry-1', 'empty-category');

      expect(result).toHaveLength(0);
    });
  });

  describe('update', () => {
    const updateDto = {
      answer: 'Updated answer',
      priority: 20,
    };

    it('should update knowledge entry', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);
      prisma.industryKnowledge.update.mockResolvedValue({
        ...mockKnowledge,
        ...updateDto,
      });

      const result = await service.update('knowledge-1', 'industry-1', updateDto);

      expect(result.answer).toBe('Updated answer');
      expect(result.priority).toBe(20);
      expect(prisma.industryKnowledge.update).toHaveBeenCalledWith({
        where: { id: 'knowledge-1' },
        data: expect.objectContaining({
          answer: 'Updated answer',
          priority: 20,
        }),
      });
    });

    it('should throw NotFoundException when entry not found', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'industry-1', updateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should only update provided fields', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);
      prisma.industryKnowledge.update.mockResolvedValue({
        ...mockKnowledge,
        category: 'updated-category',
      });

      await service.update('knowledge-1', 'industry-1', { category: 'updated-category' });

      expect(prisma.industryKnowledge.update).toHaveBeenCalledWith({
        where: { id: 'knowledge-1' },
        data: { category: 'updated-category' },
      });
    });

    it('should handle all updatable fields', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);
      prisma.industryKnowledge.update.mockResolvedValue(mockKnowledge);

      const fullUpdate = {
        category: 'new-category',
        question: 'New question?',
        answer: 'New answer',
        keywords: ['new', 'keywords'],
        priority: 100,
        metadata: { updated: true },
        active: false,
      };

      await service.update('knowledge-1', 'industry-1', fullUpdate);

      expect(prisma.industryKnowledge.update).toHaveBeenCalledWith({
        where: { id: 'knowledge-1' },
        data: fullUpdate,
      });
    });

    it('should handle undefined fields without updating them', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);
      prisma.industryKnowledge.update.mockResolvedValue(mockKnowledge);

      await service.update('knowledge-1', 'industry-1', {});

      expect(prisma.industryKnowledge.update).toHaveBeenCalledWith({
        where: { id: 'knowledge-1' },
        data: {},
      });
    });
  });

  describe('remove', () => {
    it('should delete knowledge entry', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);
      prisma.industryKnowledge.delete.mockResolvedValue(mockKnowledge);

      await service.remove('knowledge-1', 'industry-1');

      expect(prisma.industryKnowledge.delete).toHaveBeenCalledWith({
        where: { id: 'knowledge-1' },
      });
    });

    it('should throw NotFoundException when entry not found', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'industry-1')).rejects.toThrow(
        new NotFoundException('Industry knowledge entry not found'),
      );
    });

    it('should verify industry ownership before deletion', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(null);

      await expect(service.remove('knowledge-1', 'wrong-industry')).rejects.toThrow(
        NotFoundException,
      );

      expect(prisma.industryKnowledge.findFirst).toHaveBeenCalledWith({
        where: { id: 'knowledge-1', industryId: 'wrong-industry' },
      });
    });
  });

  describe('response mapping', () => {
    it('should map all fields correctly', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue(mockKnowledge);

      const result = await service.findOne('knowledge-1', 'industry-1');

      expect(result).toEqual({
        id: 'knowledge-1',
        industryId: 'industry-1',
        category: 'faq',
        question: 'What are your hours?',
        answer: 'We are open 9am-5pm Monday to Friday.',
        keywords: ['hours', 'open', 'schedule'],
        priority: 10,
        metadata: { source: 'manual' },
        active: true,
        createdAt: mockKnowledge.createdAt,
        updatedAt: mockKnowledge.updatedAt,
      });
    });

    it('should handle null question', async () => {
      prisma.industryKnowledge.findFirst.mockResolvedValue({
        ...mockKnowledge,
        question: null,
      });

      const result = await service.findOne('knowledge-1', 'industry-1');

      expect(result.question).toBeNull();
    });
  });
});
