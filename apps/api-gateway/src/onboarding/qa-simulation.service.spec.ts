import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { QaSimulationService } from './qa-simulation.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { MultiAgentService } from '../ai-client/multi-agent.service.js';
import { QA_SCENARIOS } from './qa-scenarios.constants.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Business',
  subdomain: 'test-business',
  active: true,
  settings: {},
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('QaSimulationService', () => {
  let service: QaSimulationService;
  let prismaService: MockedPrismaService;
  let multiAgentService: jest.Mocked<Partial<MultiAgentService>>;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    multiAgentService = {
      analyze: jest.fn().mockResolvedValue({
        intent: {
          finalResult: { intent: 'booking.new' },
          confidence: 0.95,
        },
        sentiment: {
          finalResult: { sentiment: 'positive' },
          confidence: 0.9,
        },
        overallConfidence: 0.92,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QaSimulationService,
        { provide: PrismaService, useValue: prismaService },
        { provide: MultiAgentService, useValue: multiAgentService },
      ],
    }).compile();

    service = module.get<QaSimulationService>(QaSimulationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getAvailableScenarios', () => {
    it('should return all QA scenarios', () => {
      const scenarios = service.getAvailableScenarios();
      expect(scenarios).toEqual(QA_SCENARIOS);
      expect(scenarios.length).toBeGreaterThan(0);
    });
  });

  describe('runScenarios', () => {
    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.runScenarios('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when no matching scenario IDs', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      await expect(
        service.runScenarios('tenant-123', ['nonexistent-scenario']),
      ).rejects.toThrow(NotFoundException);
    });

    it('should run all scenarios when no scenarioIds provided', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runScenarios('tenant-123');

      expect(result.tenantId).toBe('tenant-123');
      expect(result.scenarios).toHaveLength(QA_SCENARIOS.length);
      expect(result.timestamp).toBeDefined();
      expect(result.threshold).toBe(85);
    });

    it('should run only specified scenarios', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runScenarios('tenant-123', ['new-booking']);

      expect(result.scenarios).toHaveLength(1);
      expect(result.scenarios[0].scenarioId).toBe('new-booking');
    });

    it('should calculate overallPassRate and averageConfidence', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runScenarios('tenant-123', [
        'new-booking',
        'cancellation',
      ]);

      expect(result.overallPassRate).toBeDefined();
      expect(result.averageConfidence).toBeDefined();
      expect(typeof result.overallPassRate).toBe('number');
      expect(typeof result.averageConfidence).toBe('number');
    });

    it('should set meetsThreshold correctly', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      // All pass with high confidence, so 100% pass rate > 85% threshold
      const result = await service.runScenarios('tenant-123', ['new-booking'], 85);
      expect(result.meetsThreshold).toBe(true);
    });

    it('should respect custom threshold', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runScenarios('tenant-123', ['new-booking'], 50);
      expect(result.threshold).toBe(50);
    });
  });

  describe('runSingleScenario', () => {
    it('should throw NotFoundException when scenario does not exist', async () => {
      await expect(
        service.runSingleScenario('tenant-123', 'nonexistent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.runSingleScenario('tenant-123', 'new-booking'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return scenario result with intent and sentiment analysis', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runSingleScenario('tenant-123', 'new-booking');

      expect(result.scenarioId).toBe('new-booking');
      expect(result.scenarioName).toBe('New Appointment Booking');
      expect(result.intentAnalysis).toBeDefined();
      expect(result.sentimentAnalysis).toBeDefined();
      expect(result.overallConfidence).toBeGreaterThan(0);
      expect(result.processingTimeMs).toBeGreaterThanOrEqual(0);
    });

    it('should mark scenario as passed when intent matches and confidence is high', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.runSingleScenario('tenant-123', 'new-booking');

      expect(result.passed).toBe(true);
      expect(result.intentAnalysis.match).toBe(true);
    });

    it('should handle MultiAgentService errors gracefully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      multiAgentService.analyze!.mockRejectedValue(new Error('AI service down'));

      const result = await service.runSingleScenario('tenant-123', 'new-booking');

      expect(result.passed).toBe(false);
      expect(result.intentAnalysis.detected).toBe('error');
      expect(result.sentimentAnalysis.detected).toBe('error');
      expect(result.overallConfidence).toBe(0);
      expect(result.errors).toBeDefined();
      expect(result.errors![0]).toContain('AI service down');
    });
  });

  describe('without MultiAgentService', () => {
    let serviceWithoutAgent: QaSimulationService;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          QaSimulationService,
          { provide: PrismaService, useValue: prismaService },
        ],
      }).compile();

      serviceWithoutAgent = module.get<QaSimulationService>(QaSimulationService);
    });

    it('should return mock results when MultiAgentService is not available', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await serviceWithoutAgent.runSingleScenario(
        'tenant-123',
        'new-booking',
      );

      expect(result.passed).toBe(true);
      expect(result.intentAnalysis.match).toBe(true);
      expect(result.sentimentAnalysis.match).toBe(true);
      expect(result.overallConfidence).toBeGreaterThanOrEqual(0.85);
    });
  });
});
