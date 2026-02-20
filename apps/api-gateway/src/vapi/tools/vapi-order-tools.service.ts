import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { N8nService } from '../../integrations/n8n.service.js';
import { OrdersService } from '../../orders/orders.service.js';
import { MenuItemsService } from '../../orders/menu-items.service.js';
import { VapiToolsCommonService, ToolResult } from './vapi-tools-common.service.js';

/**
 * Input for taking an order via voice
 */
export interface TakeOrderInput {
  items: Array<{
    name: string;
    quantity: number;
    customizations?: Array<{ name: string; value: string }>;
    specialRequests?: string;
  }>;
  orderType: 'delivery' | 'pickup';
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  deliveryInstructions?: string;
  estimatedMinutes?: number;
}

/**
 * Result from taking an order
 */
export interface TakeOrderResult extends ToolResult {
  orderNumber?: string;
  totalAmount?: number;
  estimatedTime?: string;
  unavailableItems?: string[];
}

/**
 * Result from getting menu items
 */
export interface GetMenuItemsResult extends ToolResult {
  items?: Array<{
    name: string;
    price: number;
    description?: string;
    category?: string;
    customizations?: Array<{
      name: string;
      options: string[];
    }>;
  }>;
  categories?: string[];
}

/**
 * Result from checking item availability
 */
export interface CheckItemAvailabilityResult extends ToolResult {
  available: boolean;
  item?: {
    name: string;
    price: number;
    description?: string;
  };
  suggestions?: Array<{
    name: string;
    price: number;
  }>;
}

@Injectable()
export class VapiOrderToolsService {
  private readonly logger = new Logger(VapiOrderToolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly n8nService: N8nService,
    private readonly commonService: VapiToolsCommonService,
    @Optional() private readonly ordersService?: OrdersService,
    @Optional() private readonly menuItemsService?: MenuItemsService,
  ) {}

  /**
   * Take an order via voice (for delivery-based businesses)
   */
  async takeOrder(vapiCallId: string, data: TakeOrderInput): Promise<TakeOrderResult> {
    try {
      if (!this.ordersService || !this.menuItemsService) {
        return {
          success: false,
          message: "I'm sorry, but ordering is not available right now. Would you like to speak with someone?",
        };
      }

      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify your account.' };
      }

      const unavailableItems: string[] = [];
      const orderItems: Array<{
        menuItemId?: string;
        itemName: string;
        quantity: number;
        unitPrice: number;
        customizations?: Array<{ name: string; value: string; priceModifier?: number }>;
        specialRequests?: string;
      }> = [];

      for (const requestedItem of data.items) {
        const availabilityCheck = await this.menuItemsService.checkAvailability(
          callRecord.tenantId,
          requestedItem.name,
        );

        if (!availabilityCheck.available) {
          unavailableItems.push(requestedItem.name);
          continue;
        }

        const menuItem = availabilityCheck.item;
        if (menuItem) {
          const customizations: Array<{ name: string; value: string; priceModifier?: number }> = [];
          if (requestedItem.customizations) {
            for (const c of requestedItem.customizations) {
              const menuCustomization = menuItem.customizations?.find(
                (mc) => mc.name.toLowerCase() === c.name.toLowerCase(),
              );
              const priceModifier = menuCustomization?.priceModifiers?.[c.value] || 0;
              customizations.push({ ...c, priceModifier });
            }
          }

          orderItems.push({
            menuItemId: menuItem.id,
            itemName: menuItem.name,
            quantity: requestedItem.quantity,
            unitPrice: menuItem.price,
            customizations,
            specialRequests: requestedItem.specialRequests,
          });
        }
      }

      if (orderItems.length === 0) {
        return {
          success: false,
          unavailableItems,
          message: `I'm sorry, but ${unavailableItems.join(', ')} ${unavailableItems.length === 1 ? 'is' : 'are'} not available right now. Would you like to order something else?`,
        };
      }

      const tenant = await this.prisma.tenant.findUnique({
        where: { id: callRecord.tenantId },
        include: { industry: true },
      });

      const industrySettings = tenant?.industry?.defaultSettings as {
        defaultTaxRate?: number;
        defaultDeliveryFee?: number;
        estimatedPrepTime?: number;
        estimatedDeliveryTime?: number;
      } | null;

      const taxRate = industrySettings?.defaultTaxRate ?? 0.08;
      const deliveryFee = data.orderType === 'delivery'
        ? (industrySettings?.defaultDeliveryFee ?? 5.00)
        : 0;
      const estimatedPrepMinutes = data.estimatedMinutes ?? industrySettings?.estimatedPrepTime ?? 30;
      const estimatedDeliveryMinutes = data.orderType === 'delivery'
        ? (industrySettings?.estimatedDeliveryTime ?? 45)
        : 0;

      let customerId: string | undefined;
      const customerPhone = data.customerPhone || callRecord.phoneNumber || '';

      if (customerPhone) {
        const existingCustomer = await this.prisma.customer.findFirst({
          where: { tenantId: callRecord.tenantId, phone: customerPhone },
        });

        if (existingCustomer) {
          customerId = existingCustomer.id;
          if (data.customerName && data.customerName !== existingCustomer.name) {
            await this.prisma.customer.update({
              where: { id: existingCustomer.id },
              data: { name: data.customerName },
            });
          }
        } else {
          const newCustomer = await this.prisma.customer.create({
            data: {
              tenantId: callRecord.tenantId,
              phone: customerPhone,
              name: data.customerName || null,
            },
          });
          customerId = newCustomer.id;
        }
      }

      const order = await this.ordersService.create(callRecord.tenantId, {
        orderType: data.orderType,
        customerName: data.customerName,
        customerPhone,
        customerId,
        callId: callRecord.id,
        deliveryAddress: data.deliveryAddress,
        deliveryInstructions: data.deliveryInstructions,
        items: orderItems,
        taxRate,
        deliveryFee,
        estimatedPrepMinutes,
        estimatedDeliveryMinutes,
      });

      this.logger.log(`Order created via Vapi: ${order.orderNumber}`);

      const itemsSummary = orderItems
        .map((item) => `${item.quantity} ${item.itemName}`)
        .join(', ');

      const totalEstimatedMinutes = estimatedPrepMinutes + estimatedDeliveryMinutes;
      const estimatedTime = totalEstimatedMinutes > 0
        ? `about ${totalEstimatedMinutes} minutes`
        : 'shortly';

      let confirmationMessage = `I've placed your order for ${itemsSummary}. `;
      confirmationMessage += `Your order number is ${order.orderNumber}. `;
      confirmationMessage += `Your total is $${order.totalAmount.toFixed(2)}. `;

      if (data.orderType === 'delivery') {
        confirmationMessage += `It will be delivered to you in ${estimatedTime}. `;
      } else {
        confirmationMessage += `It will be ready for pickup in about ${estimatedPrepMinutes} minutes. `;
      }

      if (unavailableItems.length > 0) {
        confirmationMessage += `Just so you know, ${unavailableItems.join(' and ')} ${unavailableItems.length === 1 ? 'was' : 'were'} not available today. `;
      }

      confirmationMessage += 'Is there anything else I can help you with?';

      if (customerPhone && tenant) {
        this.commonService.sendOrderConfirmationSms(
          customerPhone,
          tenant.name,
          order.orderNumber,
          order.totalAmount,
          data.orderType,
          estimatedTime,
        ).catch((err) => this.logger.error(`Failed to send order confirmation SMS: ${err}`));
      }

      this.n8nService.triggerEvent(
        'order.created',
        callRecord.tenantId,
        {
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerPhone,
          customerName: data.customerName,
          orderType: data.orderType,
          totalAmount: order.totalAmount,
          items: orderItems.map((i) => ({ name: i.itemName, quantity: i.quantity })),
          deliveryAddress: data.deliveryAddress,
          bookedVia: 'vapi',
        },
        [`${process.env.N8N_WEBHOOK_URL}/webhook/order-created`],
      );

      return {
        success: true,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        estimatedTime,
        unavailableItems: unavailableItems.length > 0 ? unavailableItems : undefined,
        message: confirmationMessage,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          items: orderItems.map((i) => ({ name: i.itemName, quantity: i.quantity })),
        },
      };
    } catch (error) {
      this.logger.error(`Take order error: ${error}`);
      return {
        success: false,
        message:
          "I'm having trouble placing your order right now. Would you like me to connect you with someone?",
      };
    }
  }

  /**
   * Get available menu items
   */
  async getMenuItems(
    vapiCallId: string,
    category?: string,
  ): Promise<GetMenuItemsResult> {
    try {
      if (!this.menuItemsService) {
        return {
          success: false,
          message: "I'm sorry, but I can't access the menu right now.",
        };
      }

      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify the business.' };
      }

      const menuItems = await this.menuItemsService.findAvailable(
        callRecord.tenantId,
        category,
      );

      if (menuItems.length === 0) {
        return {
          success: true,
          items: [],
          message: category
            ? `We don't have any ${category} items available right now. Would you like to hear about something else?`
            : "I'm sorry, but we don't have any items available right now.",
        };
      }

      const categoriesResponse = await this.menuItemsService.getCategories(
        callRecord.tenantId,
      );

      const itemList = menuItems.map((item) => ({
        name: item.name,
        price: item.price,
        description: item.description || undefined,
        category: item.category || undefined,
        customizations: item.customizations?.map((c) => ({
          name: c.name,
          options: c.options,
        })),
      }));

      let message = '';
      if (category) {
        message = `Here are our ${category} items: `;
      } else if (categoriesResponse.categories.length > 1) {
        message = `We have items in the following categories: ${categoriesResponse.categories.join(', ')}. `;
      }

      const sampleItems = menuItems.slice(0, 5);
      const itemDescriptions = sampleItems.map(
        (item) => `${item.name} for $${item.price.toFixed(2)}`,
      );

      if (itemDescriptions.length === 1) {
        message += itemDescriptions[0];
      } else if (itemDescriptions.length === 2) {
        message += itemDescriptions.join(' and ');
      } else {
        const last = itemDescriptions.pop();
        message += `${itemDescriptions.join(', ')}, and ${last}`;
      }

      if (menuItems.length > 5) {
        message += `, and ${menuItems.length - 5} more items`;
      }

      message += '. What would you like to order?';

      return {
        success: true,
        items: itemList,
        categories: categoriesResponse.categories,
        message,
        data: {
          totalItems: menuItems.length,
          categories: categoriesResponse.categories,
        },
      };
    } catch (error) {
      this.logger.error(`Get menu items error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble accessing our menu right now.",
      };
    }
  }

  /**
   * Check if a specific item is available
   */
  async checkItemAvailability(
    vapiCallId: string,
    itemName: string,
  ): Promise<CheckItemAvailabilityResult> {
    try {
      if (!this.menuItemsService) {
        return {
          success: false,
          available: false,
          message: "I'm sorry, but I can't check availability right now.",
        };
      }

      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return {
          success: false,
          available: false,
          message: 'Could not identify the business.',
        };
      }

      const result = await this.menuItemsService.checkAvailability(
        callRecord.tenantId,
        itemName,
      );

      if (result.available && result.item) {
        return {
          success: true,
          available: true,
          item: {
            name: result.item.name,
            price: result.item.price,
            description: result.item.description || undefined,
          },
          message: `Yes, ${result.item.name} is available for $${result.item.price.toFixed(2)}. Would you like to add it to your order?`,
        };
      }

      if (result.suggestions && result.suggestions.length > 0) {
        const suggestionNames = result.suggestions.map((s) => s.name);
        return {
          success: true,
          available: false,
          suggestions: result.suggestions.map((s) => ({
            name: s.name,
            price: s.price,
          })),
          message: `I'm sorry, but ${itemName} is not available right now. Did you mean ${suggestionNames.join(' or ')}?`,
        };
      }

      return {
        success: true,
        available: false,
        message: `I'm sorry, but I couldn't find ${itemName} on our menu. Would you like me to tell you what we have available?`,
      };
    } catch (error) {
      this.logger.error(`Check item availability error: ${error}`);
      return {
        success: false,
        available: false,
        message: "I'm having trouble checking availability right now.",
      };
    }
  }
}
