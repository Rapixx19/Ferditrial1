import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { VapiToolsService } from './vapi-tools.service';
import {
  VapiAppointmentToolsService,
  VapiBusinessToolsService,
  VapiKnowledgeToolsService,
  VapiOrderToolsService,
} from './tools/index';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Business',
  settings: {
    transferNumber: '+1234567890',
    businessHours: 'Mon-Fri 9AM-5PM',
  },
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: 'tenant-123',
  name: 'John Doe',
  phone: '+0987654321',
  email: 'john@example.com',
  context: {
    totalBookings: 3,
    lastContactAt: new Date(),
  },
};

const mockService = {
  id: 'service-123',
  tenantId: 'tenant-123',
  name: 'Haircut',
  durationMinutes: 30,
  price: 25,
  active: true,
  category: 'Hair',
  description: 'Basic haircut',
};

const mockAppointment = {
  id: 'appointment-123',
  tenantId: 'tenant-123',
  customerId: 'customer-123',
  serviceId: 'service-123',
  startTime: new Date('2024-01-20T10:00:00Z'),
  endTime: new Date('2024-01-20T10:30:00Z'),
  status: 'scheduled',
  service: mockService,
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('VapiToolsService', () => {
  let service: VapiToolsService;
  let appointmentTools: jest.Mocked<VapiAppointmentToolsService>;
  let businessTools: jest.Mocked<VapiBusinessToolsService>;
  let knowledgeTools: jest.Mocked<VapiKnowledgeToolsService>;
  let orderTools: jest.Mocked<VapiOrderToolsService>;

  beforeEach(async () => {
    const mockAppointmentTools = {
      checkAvailability: jest.fn(),
      bookAppointment: jest.fn(),
      cancelAppointment: jest.fn(),
      rescheduleAppointment: jest.fn(),
    };

    const mockBusinessTools = {
      getBusinessHours: jest.fn(),
      initiateTransfer: jest.fn(),
      getCustomerInfo: jest.fn(),
      getServices: jest.fn(),
    };

    const mockKnowledgeTools = {
      queryKnowledge: jest.fn(),
    };

    const mockOrderTools = {
      takeOrder: jest.fn(),
      getMenuItems: jest.fn(),
      checkItemAvailability: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VapiToolsService,
        { provide: VapiAppointmentToolsService, useValue: mockAppointmentTools },
        { provide: VapiBusinessToolsService, useValue: mockBusinessTools },
        { provide: VapiKnowledgeToolsService, useValue: mockKnowledgeTools },
        { provide: VapiOrderToolsService, useValue: mockOrderTools },
      ],
    }).compile();

    service = module.get<VapiToolsService>(VapiToolsService);
    appointmentTools = module.get(VapiAppointmentToolsService);
    businessTools = module.get(VapiBusinessToolsService);
    knowledgeTools = module.get(VapiKnowledgeToolsService);
    orderTools = module.get(VapiOrderToolsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CHECK AVAILABILITY (delegated to VapiAppointmentToolsService)
  // ==========================================================================

  describe('checkAvailability', () => {
    it('should delegate to appointmentTools and return available slots', async () => {
      const expectedResult = {
        success: true,
        available: true,
        slots: ['9:00 AM', '10:00 AM', '11:00 AM'],
        message: 'We have availability tomorrow.',
      };
      appointmentTools.checkAvailability.mockResolvedValue(expectedResult);

      const result = await service.checkAvailability('vapi-call-123', 'tomorrow');

      expect(appointmentTools.checkAvailability).toHaveBeenCalledWith(
        'vapi-call-123',
        'tomorrow',
        undefined,
      );
      expect(result).toEqual(expectedResult);
    });

    it('should pass service filter to appointmentTools', async () => {
      const expectedResult = { success: true, available: true, slots: [], message: 'OK' };
      appointmentTools.checkAvailability.mockResolvedValue(expectedResult);

      await service.checkAvailability('vapi-call-123', 'tomorrow', 'Haircut');

      expect(appointmentTools.checkAvailability).toHaveBeenCalledWith(
        'vapi-call-123',
        'tomorrow',
        'Haircut',
      );
    });

    it('should return error result from appointmentTools', async () => {
      const expectedResult = {
        success: false,
        message: 'Could not identify your account.',
      };
      appointmentTools.checkAvailability.mockResolvedValue(expectedResult);

      const result = await service.checkAvailability('unknown-call', 'tomorrow');

      expect(result.success).toBe(false);
      expect(result.message).toContain('Could not identify');
    });
  });

  // ==========================================================================
  // BOOK APPOINTMENT (delegated to VapiAppointmentToolsService)
  // ==========================================================================

  describe('bookAppointment', () => {
    it('should delegate to appointmentTools and return booking result', async () => {
      const expectedResult = {
        success: true,
        appointmentId: 'appointment-123',
        confirmationNumber: 'ABC12345',
        message: 'Your appointment has been booked.',
      };
      appointmentTools.bookAppointment.mockResolvedValue(expectedResult);

      const result = await service.bookAppointment('vapi-call-123', {
        date: 'tomorrow',
        time: '10:00 AM',
        service: 'Haircut',
        customerName: 'John Doe',
      });

      expect(appointmentTools.bookAppointment).toHaveBeenCalledWith('vapi-call-123', {
        date: 'tomorrow',
        time: '10:00 AM',
        service: 'Haircut',
        customerName: 'John Doe',
      });
      expect(result).toEqual(expectedResult);
    });

    it('should return error when call record not found', async () => {
      const expectedResult = { success: false, message: 'Could not identify your account.' };
      appointmentTools.bookAppointment.mockResolvedValue(expectedResult);

      const result = await service.bookAppointment('unknown-call', {
        date: 'tomorrow',
        time: '10:00 AM',
        service: 'Haircut',
      });

      expect(result.success).toBe(false);
    });
  });

  // ==========================================================================
  // CANCEL APPOINTMENT (delegated to VapiAppointmentToolsService)
  // ==========================================================================

  describe('cancelAppointment', () => {
    it('should delegate to appointmentTools', async () => {
      const expectedResult = { success: true, message: 'Your appointment has been cancelled.' };
      appointmentTools.cancelAppointment.mockResolvedValue(expectedResult);

      const result = await service.cancelAppointment('vapi-call-123', undefined, 'Changed plans');

      expect(appointmentTools.cancelAppointment).toHaveBeenCalledWith(
        'vapi-call-123',
        undefined,
        'Changed plans',
      );
      expect(result).toEqual(expectedResult);
    });

    it('should pass appointment reference to appointmentTools', async () => {
      const expectedResult = { success: true, message: 'Cancelled' };
      appointmentTools.cancelAppointment.mockResolvedValue(expectedResult);

      await service.cancelAppointment('vapi-call-123', 'ABC12345');

      expect(appointmentTools.cancelAppointment).toHaveBeenCalledWith(
        'vapi-call-123',
        'ABC12345',
        undefined,
      );
    });
  });

  // ==========================================================================
  // RESCHEDULE APPOINTMENT (delegated to VapiAppointmentToolsService)
  // ==========================================================================

  describe('rescheduleAppointment', () => {
    it('should delegate to appointmentTools', async () => {
      const expectedResult = { success: true, message: 'Your appointment has been rescheduled.' };
      appointmentTools.rescheduleAppointment.mockResolvedValue(expectedResult);

      const result = await service.rescheduleAppointment(
        'vapi-call-123',
        'ABC12345',
        'tomorrow',
        '2:00 PM',
      );

      expect(appointmentTools.rescheduleAppointment).toHaveBeenCalledWith(
        'vapi-call-123',
        'ABC12345',
        'tomorrow',
        '2:00 PM',
      );
      expect(result).toEqual(expectedResult);
    });
  });

  // ==========================================================================
  // GET BUSINESS HOURS (delegated to VapiBusinessToolsService)
  // ==========================================================================

  describe('getBusinessHours', () => {
    it('should delegate to businessTools', async () => {
      const expectedResult = { success: true, message: 'Mon-Fri 9AM-5PM' };
      businessTools.getBusinessHours.mockResolvedValue(expectedResult);

      const result = await service.getBusinessHours('vapi-call-123');

      expect(businessTools.getBusinessHours).toHaveBeenCalledWith('vapi-call-123');
      expect(result).toEqual(expectedResult);
    });
  });

  // ==========================================================================
  // INITIATE TRANSFER (delegated to VapiBusinessToolsService)
  // ==========================================================================

  describe('initiateTransfer', () => {
    it('should delegate to businessTools', async () => {
      const expectedResult = {
        success: true,
        transferNumber: '+1234567890',
        message: 'Transferring you now.',
      };
      businessTools.initiateTransfer.mockResolvedValue(expectedResult);

      const result = await service.initiateTransfer('vapi-call-123', 'Customer request', 'high');

      expect(businessTools.initiateTransfer).toHaveBeenCalledWith(
        'vapi-call-123',
        'Customer request',
        'high',
      );
      expect(result).toEqual(expectedResult);
    });

    it('should use default urgency', async () => {
      const expectedResult = { success: true, transferNumber: '+1234567890', message: 'OK' };
      businessTools.initiateTransfer.mockResolvedValue(expectedResult);

      await service.initiateTransfer('vapi-call-123');

      expect(businessTools.initiateTransfer).toHaveBeenCalledWith(
        'vapi-call-123',
        undefined,
        'medium',
      );
    });
  });

  // ==========================================================================
  // GET CUSTOMER INFO (delegated to VapiBusinessToolsService)
  // ==========================================================================

  describe('getCustomerInfo', () => {
    it('should delegate to businessTools', async () => {
      const expectedResult = {
        success: true,
        customer: {
          name: 'John Doe',
          phone: '+0987654321',
          totalBookings: 3,
          upcomingAppointments: [],
        },
        message: 'Found your account.',
      };
      businessTools.getCustomerInfo.mockResolvedValue(expectedResult);

      const result = await service.getCustomerInfo('vapi-call-123', '+0987654321');

      expect(businessTools.getCustomerInfo).toHaveBeenCalledWith('vapi-call-123', '+0987654321');
      expect(result).toEqual(expectedResult);
    });
  });

  // ==========================================================================
  // GET SERVICES (delegated to VapiBusinessToolsService)
  // ==========================================================================

  describe('getServices', () => {
    it('should delegate to businessTools', async () => {
      const expectedResult = {
        success: true,
        message: 'We offer Haircut for $25.',
        data: { services: [mockService] },
      };
      businessTools.getServices.mockResolvedValue(expectedResult);

      const result = await service.getServices('vapi-call-123');

      expect(businessTools.getServices).toHaveBeenCalledWith('vapi-call-123');
      expect(result).toEqual(expectedResult);
    });
  });

  // ==========================================================================
  // QUERY KNOWLEDGE (delegated to VapiKnowledgeToolsService)
  // ==========================================================================

  describe('queryKnowledge', () => {
    it('should delegate to knowledgeTools', async () => {
      const expectedResult = {
        success: true,
        answer: 'Here is the answer from knowledge base.',
        sources: [{ documentId: 'doc-1', pageNumber: 1, preview: 'Preview' }],
        message: 'Here is the answer.',
      };
      knowledgeTools.queryKnowledge.mockResolvedValue(expectedResult);

      const result = await service.queryKnowledge('vapi-call-123', 'What are your policies?');

      expect(knowledgeTools.queryKnowledge).toHaveBeenCalledWith(
        'vapi-call-123',
        'What are your policies?',
      );
      expect(result).toEqual(expectedResult);
    });
  });

  // ==========================================================================
  // ORDER TOOLS (delegated to VapiOrderToolsService)
  // ==========================================================================

  describe('takeOrder', () => {
    it('should delegate to orderTools', async () => {
      const orderData = {
        items: [{ name: 'Pizza', quantity: 2 }],
        orderType: 'delivery' as const,
        customerPhone: '+1234567890',
      };
      const expectedResult = {
        success: true,
        orderNumber: 'ORD-123',
        totalAmount: 25.99,
        message: 'Order placed.',
      };
      orderTools.takeOrder.mockResolvedValue(expectedResult);

      const result = await service.takeOrder('vapi-call-123', orderData);

      expect(orderTools.takeOrder).toHaveBeenCalledWith('vapi-call-123', orderData);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('getMenuItems', () => {
    it('should delegate to orderTools', async () => {
      const expectedResult = {
        success: true,
        items: [{ name: 'Pizza', price: 12.99 }],
        message: 'Here are our menu items.',
      };
      orderTools.getMenuItems.mockResolvedValue(expectedResult);

      const result = await service.getMenuItems('vapi-call-123', 'Main Course');

      expect(orderTools.getMenuItems).toHaveBeenCalledWith('vapi-call-123', 'Main Course');
      expect(result).toEqual(expectedResult);
    });
  });

  describe('checkItemAvailability', () => {
    it('should delegate to orderTools', async () => {
      const expectedResult = {
        success: true,
        available: true,
        item: { name: 'Pizza', price: 12.99 },
        message: 'Pizza is available.',
      };
      orderTools.checkItemAvailability.mockResolvedValue(expectedResult);

      const result = await service.checkItemAvailability('vapi-call-123', 'Pizza');

      expect(orderTools.checkItemAvailability).toHaveBeenCalledWith('vapi-call-123', 'Pizza');
      expect(result).toEqual(expectedResult);
    });
  });
});
