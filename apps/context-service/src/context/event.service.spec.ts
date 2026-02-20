import { Test, TestingModule } from '@nestjs/testing';
import { EventService } from './event.service';
import { CacheService } from './cache.service';

describe('EventService', () => {
  let service: EventService;
  let cache: jest.Mocked<CacheService>;

  const tenantId = 'tenant-123';
  const customerId = 'customer-456';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventService,
        {
          provide: CacheService,
          useValue: {
            publish: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<EventService>(EventService);
    cache = module.get(CacheService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('publish', () => {
    it('should publish to both tenant-specific and global channels', async () => {
      await service.publish('context_created', tenantId, customerId, {});

      expect(cache.publish).toHaveBeenCalledTimes(2);
      expect(cache.publish).toHaveBeenCalledWith(
        `vecterai:events:${tenantId}`,
        expect.objectContaining({
          type: 'context_created',
          tenantId,
          customerId,
        }),
      );
      expect(cache.publish).toHaveBeenCalledWith(
        'vecterai:events:all',
        expect.objectContaining({ type: 'context_created' }),
      );
    });

    it('should include timestamp in published event', async () => {
      await service.publish('context_created', tenantId, customerId);

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ timestamp: expect.any(Date) }),
      );
    });

    it('should include additional data in published event', async () => {
      await service.publish('context_updated', tenantId, customerId, { foo: 'bar' });

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ data: { foo: 'bar' } }),
      );
    });
  });

  describe('onContextCreated', () => {
    it('should publish context_created event', async () => {
      await service.onContextCreated(tenantId, customerId);

      expect(cache.publish).toHaveBeenCalledWith(
        expect.stringContaining(tenantId),
        expect.objectContaining({ type: 'context_created' }),
      );
    });
  });

  describe('onContextUpdated', () => {
    it('should publish context_updated event with changes', async () => {
      const changes = { intent: 'booking_new' };

      await service.onContextUpdated(tenantId, customerId, changes);

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ data: { changes } }),
      );
    });
  });

  describe('onConversationStarted', () => {
    it('should publish conversation_started event with channel', async () => {
      await service.onConversationStarted(tenantId, customerId, 'call');

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'conversation_started',
          data: { channel: 'call' },
        }),
      );
    });
  });

  describe('onConversationEnded', () => {
    it('should publish conversation_ended event with channel and outcome', async () => {
      await service.onConversationEnded(tenantId, customerId, 'call', 'booked');

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'conversation_ended',
          data: { channel: 'call', outcome: 'booked' },
        }),
      );
    });
  });

  describe('onIntentDetected', () => {
    it('should publish intent_detected event with intent and confidence', async () => {
      await service.onIntentDetected(tenantId, customerId, 'booking_new', 0.95);

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'intent_detected',
          data: { intent: 'booking_new', confidence: 0.95 },
        }),
      );
    });
  });

  describe('onSentimentChanged', () => {
    it('should publish sentiment_changed event', async () => {
      await service.onSentimentChanged(tenantId, customerId, 'neutral', 'positive');

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'sentiment_changed',
          data: { previousSentiment: 'neutral', newSentiment: 'positive' },
        }),
      );
    });

    it('should handle null previous sentiment', async () => {
      await service.onSentimentChanged(tenantId, customerId, null, 'negative');

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          data: { previousSentiment: null, newSentiment: 'negative' },
        }),
      );
    });
  });

  describe('onEscalationTriggered', () => {
    it('should publish escalation_triggered event with reason', async () => {
      await service.onEscalationTriggered(tenantId, customerId, 'angry customer');

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'escalation_triggered',
          data: { reason: 'angry customer' },
        }),
      );
    });
  });

  describe('onFollowUpScheduled', () => {
    it('should publish followup_scheduled event with ISO deadline', async () => {
      const deadline = new Date('2026-02-01T10:00:00Z');

      await service.onFollowUpScheduled(tenantId, customerId, 'callback', deadline);

      expect(cache.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'followup_scheduled',
          data: { reason: 'callback', deadline: '2026-02-01T10:00:00.000Z' },
        }),
      );
    });
  });
});
