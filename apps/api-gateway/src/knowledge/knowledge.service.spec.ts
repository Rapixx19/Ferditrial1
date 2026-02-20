import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { KnowledgeService } from './knowledge.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

describe('KnowledgeService', () => {
  let service: KnowledgeService;
  let prismaService: MockedPrismaService;

  const mockIndustry = {
    id: 'industry-1',
    name: 'Healthcare',
    terminology: { 'EMR': 'Electronic Medical Record', 'PCP': 'Primary Care Physician' },
    complianceRules: { rules: ['HIPAA compliance required', 'Patient data must be encrypted'] },
    knowledgeEntries: [
      {
        id: 'ke-1',
        category: 'faq',
        question: 'What are your office hours?',
        answer: 'We are open Mon-Fri 9am-5pm.',
        keywords: ['hours', 'office', 'open'],
        priority: 5,
        active: true,
      },
      {
        id: 'ke-2',
        category: 'faq',
        question: 'Do you accept insurance?',
        answer: 'Yes, we accept most major insurance plans.',
        keywords: ['insurance', 'coverage', 'plans'],
        priority: 4,
        active: true,
      },
      {
        id: 'ke-3',
        category: 'script',
        question: 'greeting',
        answer: 'Welcome to our practice! How can I help you today?',
        keywords: ['greeting', 'welcome'],
        priority: 10,
        active: true,
      },
    ],
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KnowledgeService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    service = module.get<KnowledgeService>(KnowledgeService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getIndustryContext', () => {
    it('should return industry context with terminology, compliance rules, and FAQs', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry as any);

      const result = await service.getIndustryContext('industry-1');

      expect(result).toBeDefined();
      expect(result!.industryName).toBe('Healthcare');
      expect(result!.terminology).toEqual({
        'EMR': 'Electronic Medical Record',
        'PCP': 'Primary Care Physician',
      });
      expect(result!.complianceRules).toEqual([
        'HIPAA compliance required',
        'Patient data must be encrypted',
      ]);
    });

    it('should separate FAQs and scripts from knowledge entries', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry as any);

      const result = await service.getIndustryContext('industry-1');

      expect(result!.commonFAQs).toHaveLength(2);
      expect(result!.commonFAQs[0].question).toBe('What are your office hours?');
      expect(result!.scripts).toEqual({
        greeting: 'Welcome to our practice! How can I help you today?',
      });
    });

    it('should return null when industry is not found', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      const result = await service.getIndustryContext('nonexistent');

      expect(result).toBeNull();
    });

    it('should handle empty terminology and compliance rules', async () => {
      prismaService.industry.findUnique.mockResolvedValue({
        ...mockIndustry,
        terminology: null,
        complianceRules: null,
        knowledgeEntries: [],
      } as any);

      const result = await service.getIndustryContext('industry-1');

      expect(result!.terminology).toEqual({});
      expect(result!.complianceRules).toEqual([]);
      expect(result!.commonFAQs).toEqual([]);
      expect(result!.scripts).toEqual({});
    });
  });

  describe('searchKnowledge', () => {
    const mockEntries = [
      {
        id: 'ke-1',
        category: 'faq',
        question: 'What are your office hours?',
        answer: 'We are open Mon-Fri 9am-5pm.',
        keywords: ['hours', 'office', 'open'],
        priority: 5,
        active: true,
      },
      {
        id: 'ke-2',
        category: 'faq',
        question: 'Do you accept insurance?',
        answer: 'Yes, we accept most major insurance plans.',
        keywords: ['insurance', 'coverage', 'plans'],
        priority: 4,
        active: true,
      },
      {
        id: 'ke-3',
        category: 'faq',
        question: 'How do I book an appointment?',
        answer: 'You can book online or call us.',
        keywords: ['appointment', 'book', 'schedule'],
        priority: 3,
        active: true,
      },
    ];

    it('should return entries matching search query', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue(mockEntries as any);

      const results = await service.searchKnowledge('industry-1', 'office hours');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].answer).toContain('Mon-Fri');
    });

    it('should boost entries with exact keyword matches', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue(mockEntries as any);

      const results = await service.searchKnowledge('industry-1', 'insurance');

      expect(results.length).toBeGreaterThan(0);
      // The insurance entry should rank high because 'insurance' is an exact keyword match
      const insuranceResult = results.find((r) => r.id === 'ke-2');
      expect(insuranceResult).toBeDefined();
    });

    it('should return empty array when no entries match and priority is zero', async () => {
      const zeroPriorityEntries = mockEntries.map((e) => ({ ...e, priority: 0 }));
      prismaService.industryKnowledge.findMany.mockResolvedValue(zeroPriorityEntries as any);

      const results = await service.searchKnowledge('industry-1', 'xyz');

      expect(results).toEqual([]);
    });

    it('should filter out short search terms (<=2 chars)', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue(mockEntries as any);

      // 'do' and 'to' should be filtered out; only 'book' remains
      const results = await service.searchKnowledge('industry-1', 'do to book');

      expect(results.length).toBeGreaterThan(0);
    });

    it('should respect the limit parameter', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue(mockEntries as any);

      const results = await service.searchKnowledge('industry-1', 'open office insurance', 1);

      expect(results.length).toBeLessThanOrEqual(1);
    });
  });

  describe('buildIndustryPrompt', () => {
    it('should return base prompt when industry is not found', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      const result = await service.buildIndustryPrompt('nonexistent', 'You are an AI assistant.');

      expect(result).toBe('You are an AI assistant.');
    });

    it('should append industry context to base prompt', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry as any);

      const result = await service.buildIndustryPrompt('industry-1', 'You are an AI assistant.');

      expect(result).toContain('You are an AI assistant.');
      expect(result).toContain('Healthcare');
      expect(result).toContain('Industry Terminology');
      expect(result).toContain('EMR');
      expect(result).toContain('Electronic Medical Record');
    });

    it('should include compliance rules in prompt', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry as any);

      const result = await service.buildIndustryPrompt('industry-1', 'Base prompt');

      expect(result).toContain('Compliance Requirements');
      expect(result).toContain('HIPAA compliance required');
    });

    it('should include FAQs in prompt', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry as any);

      const result = await service.buildIndustryPrompt('industry-1', 'Base prompt');

      expect(result).toContain('Common Questions');
      expect(result).toContain('What are your office hours?');
    });
  });

  describe('getRelevantKnowledge', () => {
    it('should return formatted knowledge results', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue([
        {
          id: 'ke-1',
          category: 'faq',
          question: 'What are your hours?',
          answer: 'Mon-Fri 9am-5pm.',
          keywords: ['hours'],
          priority: 5,
          active: true,
        },
      ] as any);

      const result = await service.getRelevantKnowledge('industry-1', 'what are your hours');

      expect(result).toBeDefined();
      expect(result).toContain('What are your hours?');
      expect(result).toContain('Mon-Fri 9am-5pm.');
    });

    it('should return null when no relevant knowledge found', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue([
        {
          id: 'ke-1',
          category: 'faq',
          question: 'What are your hours?',
          answer: 'Mon-Fri 9am-5pm.',
          keywords: ['hours'],
          priority: 0,
          active: true,
        },
      ] as any);

      const result = await service.getRelevantKnowledge('industry-1', 'xyz nonsense');

      expect(result).toBeNull();
    });
  });

  describe('addKnowledgeEntry', () => {
    it('should create a new knowledge entry', async () => {
      prismaService.industryKnowledge.create.mockResolvedValue({
        id: 'ke-new',
        industryId: 'industry-1',
        category: 'faq',
        question: 'New question?',
        answer: 'New answer.',
        keywords: ['new'],
        priority: 1,
      } as any);

      const result = await service.addKnowledgeEntry({
        industryId: 'industry-1',
        category: 'faq',
        question: 'New question?',
        answer: 'New answer.',
        keywords: ['new'],
        priority: 1,
      });

      expect(result.id).toBe('ke-new');
      expect(prismaService.industryKnowledge.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            industryId: 'industry-1',
            category: 'faq',
            answer: 'New answer.',
          }),
        }),
      );
    });

    it('should default keywords and priority when not provided', async () => {
      prismaService.industryKnowledge.create.mockResolvedValue({ id: 'ke-new' } as any);

      await service.addKnowledgeEntry({
        industryId: 'industry-1',
        category: 'general',
        answer: 'Some info.',
      });

      expect(prismaService.industryKnowledge.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            keywords: [],
            priority: 0,
          }),
        }),
      );
    });
  });

  describe('bulkImportKnowledge', () => {
    it('should create multiple entries at once', async () => {
      prismaService.industryKnowledge.createMany.mockResolvedValue({ count: 3 });

      const entries = [
        { category: 'faq', answer: 'Answer 1' },
        { category: 'faq', answer: 'Answer 2' },
        { category: 'script', answer: 'Script 1', question: 'greeting' },
      ];

      const result = await service.bulkImportKnowledge('industry-1', entries);

      expect(result.count).toBe(3);
      expect(prismaService.industryKnowledge.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ industryId: 'industry-1', category: 'faq', answer: 'Answer 1' }),
          ]),
        }),
      );
    });
  });
});
