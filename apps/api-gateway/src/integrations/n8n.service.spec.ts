import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { N8nService } from './n8n.service.js';

// Mock the SSRF validator
jest.mock('../common/validators/ssrf-protection.validator.js', () => ({
  validateUrlForSSRF: jest.fn((url: string) => {
    // Block localhost and private IPs in tests
    if (url.includes('localhost') || url.includes('127.0.0.1') || url.includes('192.168.')) {
      return { isValid: false, error: 'Private IP address not allowed' };
    }
    return { isValid: true };
  }),
}));

import { validateUrlForSSRF } from '../common/validators/ssrf-protection.validator.js';

describe('N8nService', () => {
  let service: N8nService;
  let configService: jest.Mocked<ConfigService>;
  let mockFetch: jest.Mock;

  const mockN8nApiKey = 'test-n8n-api-key';
  const mockN8nBaseUrl = 'https://n8n.example.com';

  beforeEach(async () => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        if (key === 'N8N_API_KEY') return mockN8nApiKey;
        if (key === 'N8N_BASE_URL') return mockN8nBaseUrl;
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        N8nService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<N8nService>(N8nService);
    configService = module.get(ConfigService);

    // Reset SSRF validator mock to allow URLs by default
    (validateUrlForSSRF as jest.Mock).mockReturnValue({ isValid: true });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('EVENTS', () => {
    it('should have all expected event types defined', () => {
      expect(N8nService.EVENTS.CALL_STARTED).toBe('call.started');
      expect(N8nService.EVENTS.CALL_ENDED).toBe('call.ended');
      expect(N8nService.EVENTS.APPOINTMENT_CREATED).toBe('appointment.created');
      expect(N8nService.EVENTS.CUSTOMER_CREATED).toBe('customer.created');
      expect(N8nService.EVENTS.ESCALATION_REQUIRED).toBe('escalation.required');
      expect(N8nService.EVENTS.VAPI_CALL_STARTED).toBe('vapi.call.started');
      expect(N8nService.EVENTS.VAPI_CALL_ENDED).toBe('vapi.call.ended');
    });
  });

  describe('triggerWebhook', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/test';
    const payload = {
      event: 'test.event',
      tenantId: 'tenant-1',
      data: { key: 'value' },
      timestamp: new Date().toISOString(),
    };

    it('should trigger webhook successfully', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerWebhook(webhookUrl, payload);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-N8N-API-KEY': mockN8nApiKey,
          }),
          body: JSON.stringify(payload),
        }),
      );
    });

    it('should return false when webhook fails', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 500 });

      const result = await service.triggerWebhook(webhookUrl, payload);

      expect(result).toBe(false);
    });

    it('should return false when fetch throws error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.triggerWebhook(webhookUrl, payload);

      expect(result).toBe(false);
    });

    it('should block SSRF attempts', async () => {
      (validateUrlForSSRF as jest.Mock).mockReturnValue({
        isValid: false,
        error: 'Private IP address not allowed',
      });

      const result = await service.triggerWebhook('http://127.0.0.1:8080/webhook', payload);

      expect(result).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should work without API key', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn((key: string, defaultValue?: string) => {
          if (key === 'N8N_BASE_URL') return mockN8nBaseUrl;
          return defaultValue;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          N8nService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const serviceNoKey = module.get<N8nService>(N8nService);
      mockFetch.mockResolvedValue({ ok: true });

      const result = await serviceNoKey.triggerWebhook(webhookUrl, payload);

      expect(result).toBe(true);
      // Should not include API key header
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          headers: expect.not.objectContaining({
            'X-N8N-API-KEY': expect.any(String),
          }),
        }),
      );
    });
  });

  describe('triggerEvent', () => {
    it('should trigger event to all webhook URLs', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const webhookUrls = [
        'https://webhook1.example.com',
        'https://webhook2.example.com',
      ];

      await service.triggerEvent('test.event', 'tenant-1', { key: 'value' }, webhookUrls);

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should handle partial failures gracefully', async () => {
      mockFetch
        .mockResolvedValueOnce({ ok: true })
        .mockResolvedValueOnce({ ok: false, status: 500 });

      const webhookUrls = [
        'https://webhook1.example.com',
        'https://webhook2.example.com',
      ];

      // Should not throw
      await expect(
        service.triggerEvent('test.event', 'tenant-1', { key: 'value' }, webhookUrls),
      ).resolves.not.toThrow();
    });

    it('should handle empty webhook URLs array', async () => {
      await service.triggerEvent('test.event', 'tenant-1', { key: 'value' }, []);

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('triggerAppointmentReminder', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/reminder';
    const appointment = {
      id: 'apt-1',
      customerName: 'John Doe',
      customerPhone: '+1234567890',
      serviceName: 'Haircut',
      startTime: new Date('2024-01-20T10:00:00Z'),
    };

    it('should trigger appointment reminder webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerAppointmentReminder('tenant-1', appointment, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('appointment.reminder'),
        }),
      );
    });

    it('should include appointment details in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerAppointmentReminder('tenant-1', appointment, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.appointmentId).toBe('apt-1');
      expect(callBody.data.customerName).toBe('John Doe');
      expect(callBody.data.serviceName).toBe('Haircut');
    });
  });

  describe('triggerEscalation', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/escalation';
    const escalationData = {
      customerId: 'cust-1',
      customerPhone: '+1234567890',
      reason: 'Customer frustrated',
      sentiment: 'negative',
      conversationSummary: 'Customer requested refund',
      callSid: 'call-123',
    };

    it('should trigger escalation webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerEscalation('tenant-1', escalationData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('escalation.required'),
        }),
      );
    });

    it('should include all escalation data', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerEscalation('tenant-1', escalationData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.reason).toBe('Customer frustrated');
      expect(callBody.data.sentiment).toBe('negative');
      expect(callBody.data.callSid).toBe('call-123');
    });
  });

  describe('triggerFollowUp', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/followup';
    const followUpData = {
      customerId: 'cust-1',
      customerPhone: '+1234567890',
      reason: 'Schedule callback',
      deadline: new Date('2024-01-25T14:00:00Z'),
      actionItems: ['Call back', 'Send email'],
    };

    it('should trigger follow-up webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerFollowUp('tenant-1', followUpData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('followup.needed'),
        }),
      );
    });

    it('should convert deadline to ISO string', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerFollowUp('tenant-1', followUpData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.deadline).toBe('2024-01-25T14:00:00.000Z');
    });

    it('should handle undefined deadline', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerFollowUp(
        'tenant-1',
        { ...followUpData, deadline: undefined },
        webhookUrl,
      );

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.deadline).toBeUndefined();
    });
  });

  describe('triggerCallEnded', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/call-ended';
    const callData = {
      callSid: 'call-123',
      customerId: 'cust-1',
      customerPhone: '+1234567890',
      duration: 120,
      intent: 'booking',
      sentiment: 'positive',
      outcome: 'appointment_booked',
      transcript: 'Hello...',
      summary: 'Customer booked appointment',
    };

    it('should trigger call ended webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerCallEnded('tenant-1', callData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('call.ended'),
        }),
      );
    });

    it('should include call data in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerCallEnded('tenant-1', callData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.callSid).toBe('call-123');
      expect(callBody.data.duration).toBe(120);
      expect(callBody.data.outcome).toBe('appointment_booked');
    });
  });

  describe('getExecutionStatus', () => {
    it('should return execution status', async () => {
      const mockStatus = {
        id: 'exec-123',
        status: 'success',
        data: { result: 'completed' },
      };
      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockStatus),
      });

      const result = await service.getExecutionStatus('exec-123');

      expect(result).toEqual(mockStatus);
      expect(mockFetch).toHaveBeenCalledWith(
        `${mockN8nBaseUrl}/api/v1/executions/exec-123`,
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-N8N-API-KEY': mockN8nApiKey,
          }),
        }),
      );
    });

    it('should return null when API key is not configured', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn((key: string, defaultValue?: string) => {
          if (key === 'N8N_BASE_URL') return mockN8nBaseUrl;
          return defaultValue;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          N8nService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const serviceNoKey = module.get<N8nService>(N8nService);
      const result = await serviceNoKey.getExecutionStatus('exec-123');

      expect(result).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return null when API returns error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await service.getExecutionStatus('invalid-id');

      expect(result).toBeNull();
    });

    it('should return null when fetch throws error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.getExecutionStatus('exec-123');

      expect(result).toBeNull();
    });
  });

  describe('triggerVapiCallStarted', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/vapi-start';
    const callData = {
      vapiCallId: 'vapi-call-123',
      callId: 'call-123',
      customerPhone: '+1234567890',
      customerId: 'cust-1',
      direction: 'inbound',
      assistantId: 'assistant-1',
    };

    it('should trigger Vapi call started webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerVapiCallStarted('tenant-1', callData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('vapi.call.started'),
        }),
      );
    });

    it('should include provider field in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerVapiCallStarted('tenant-1', callData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.provider).toBe('vapi');
    });
  });

  describe('triggerVapiCallEnded', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/vapi-end';
    const callData = {
      vapiCallId: 'vapi-call-123',
      callId: 'call-123',
      customerPhone: '+1234567890',
      customerId: 'cust-1',
      duration: 180,
      transcript: 'Hello, how can I help you?',
      summary: 'Customer inquiry handled',
      cost: 0.15,
      endReason: 'customer-hangup',
      analysis: { sentiment: 'positive' },
      toolCalls: [
        { functionName: 'bookAppointment', parameters: { date: '2024-01-20' }, result: 'success' },
      ],
    };

    it('should trigger Vapi call ended webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerVapiCallEnded('tenant-1', callData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('vapi.call.ended'),
        }),
      );
    });

    it('should include all call data in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerVapiCallEnded('tenant-1', callData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.duration).toBe(180);
      expect(callBody.data.cost).toBe(0.15);
      expect(callBody.data.toolCalls).toHaveLength(1);
    });
  });

  describe('triggerVapiToolCalled', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/vapi-tool';
    const toolData = {
      vapiCallId: 'vapi-call-123',
      functionName: 'bookAppointment',
      parameters: { date: '2024-01-20', time: '10:00' },
      result: 'Appointment booked successfully',
      success: true,
    };

    it('should trigger Vapi tool called webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerVapiToolCalled('tenant-1', toolData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('vapi.tool.called'),
        }),
      );
    });

    it('should include tool details in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerVapiToolCalled('tenant-1', toolData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.functionName).toBe('bookAppointment');
      expect(callBody.data.success).toBe(true);
    });
  });

  describe('triggerVapiTransfer', () => {
    const webhookUrl = 'https://n8n.example.com/webhook/vapi-transfer';
    const transferData = {
      vapiCallId: 'vapi-call-123',
      customerPhone: '+1234567890',
      customerId: 'cust-1',
      transferNumber: '+0987654321',
      reason: 'Complex inquiry',
      urgency: 'high',
    };

    it('should trigger Vapi transfer webhook', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await service.triggerVapiTransfer('tenant-1', transferData, webhookUrl);

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({
          body: expect.stringContaining('vapi.transfer.initiated'),
        }),
      );
    });

    it('should include transfer details in payload', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await service.triggerVapiTransfer('tenant-1', transferData, webhookUrl);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data.transferNumber).toBe('+0987654321');
      expect(callBody.data.urgency).toBe('high');
      expect(callBody.data.provider).toBe('vapi');
    });
  });
});
