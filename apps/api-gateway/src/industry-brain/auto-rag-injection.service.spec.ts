import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AutoRagInjectionService } from './auto-rag-injection.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { RagService } from './rag.service.js';
import { IndustryBrainService } from './industry-brain.service.js';

type MockRagService = {
  getRelevantContext: jest.Mock;
  isRagRelevantQuery: jest.Mock;
};

type MockIndustryBrainService = {
  getIndustryBrainForTenant: jest.Mock;
};

type MockPrismaService = {
  tenant: {
    findUnique: jest.Mock;
  };
};

describe('AutoRagInjectionService', () => {
  let service: AutoRagInjectionService;
  let mockRagService: MockRagService;
  let mockIndustryBrainService: MockIndustryBrainService;
  let mockPrismaService: MockPrismaService;

  beforeEach(async () => {
    mockRagService = {
      getRelevantContext: jest.fn(),
      isRagRelevantQuery: jest.fn(),
    };

    mockIndustryBrainService = {
      getIndustryBrainForTenant: jest.fn(),
    };

    mockPrismaService = {
      tenant: {
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AutoRagInjectionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue: unknown) => defaultValue),
          },
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: RagService,
          useValue: mockRagService,
        },
        {
          provide: IndustryBrainService,
          useValue: mockIndustryBrainService,
        },
      ],
    }).compile();

    service = module.get<AutoRagInjectionService>(AutoRagInjectionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getInitialKnowledgeContext', () => {
    it('should return empty context when disabled', async () => {
      const result = await service.getInitialKnowledgeContext(
        'tenant-123',
        undefined,
        { enabled: false },
      );

      expect(result.context).toBe('');
      expect(result.sourcesCount).toBe(0);
    });

    it('should return knowledge context when RAG finds relevant documents', async () => {
      mockIndustryBrainService.getIndustryBrainForTenant.mockResolvedValue({
        id: 'brain-123',
        isActive: true,
      } as any);

      mockRagService.getRelevantContext.mockResolvedValue({
        context: 'Test knowledge about services',
        sources: [{ documentId: 'doc-1', similarity: 0.9, preview: 'Test...' }],
        tokensUsed: 100,
      });

      const result = await service.getInitialKnowledgeContext('tenant-123');

      expect(result.sourcesCount).toBeGreaterThan(0);
      expect(result.context).toContain('services');
    });

    it('should return empty context when no Industry Brain exists', async () => {
      mockIndustryBrainService.getIndustryBrainForTenant.mockResolvedValue(null);

      const result = await service.getInitialKnowledgeContext('tenant-123');

      expect(result.context).toBe('');
      expect(result.sourcesCount).toBe(0);
    });
  });

  describe('getContextForMessage', () => {
    it('should skip RAG when injectOnEveryMessage is false', async () => {
      const result = await service.getContextForMessage(
        'What are your hours?',
        'tenant-123',
        'brain-123',
        { injectOnEveryMessage: false },
      );

      expect(result.context).toBe('');
      expect(mockRagService.getRelevantContext).not.toHaveBeenCalled();
    });

    it('should query RAG when injectOnEveryMessage is true and query is relevant', async () => {
      mockRagService.isRagRelevantQuery.mockReturnValue(true);
      mockRagService.getRelevantContext.mockResolvedValue({
        context: 'We are open Monday to Friday 9am-5pm',
        sources: [{ documentId: 'doc-1', similarity: 0.85, preview: 'Hours...' }],
        tokensUsed: 50,
      });

      const result = await service.getContextForMessage(
        'What are your hours?',
        'tenant-123',
        'brain-123',
        { enabled: true, injectOnEveryMessage: true },
      );

      expect(result.sourcesCount).toBe(1);
      expect(result.context).toContain('Monday to Friday');
    });
  });

  describe('enhanceSystemPromptWithKnowledge', () => {
    it('should return original prompt when no knowledge context', () => {
      const basePrompt = 'You are a helpful assistant.';
      const emptyContext = { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };

      const result = service.enhanceSystemPromptWithKnowledge(basePrompt, emptyContext);

      expect(result).toBe(basePrompt);
    });

    it('should inject knowledge into the prompt', () => {
      const basePrompt = 'You are a helpful assistant.\n\nBe polite and professional.';
      const knowledgeContext = {
        context: 'Our services include haircuts and coloring.',
        sourcesCount: 1,
        tokensUsed: 20,
        topics: ['services'],
      };

      const result = service.enhanceSystemPromptWithKnowledge(basePrompt, knowledgeContext);

      expect(result).toContain('[BUSINESS KNOWLEDGE BASE]');
      expect(result).toContain('haircuts and coloring');
      expect(result).toContain('[END KNOWLEDGE BASE]');
    });
  });
});
