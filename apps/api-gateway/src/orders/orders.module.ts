import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { OrdersController } from './orders.controller.js';
import { MenuItemsService } from './menu-items.service.js';
import { MenuItemsController } from './menu-items.controller.js';
import { PrismaService } from '../database/prisma.service.js';
import { RealtimeModule } from '../realtime/realtime.module.js';

@Module({
  imports: [RealtimeModule],
  controllers: [OrdersController, MenuItemsController],
  providers: [OrdersService, MenuItemsService, PrismaService],
  exports: [OrdersService, MenuItemsService],
})
export class OrdersModule {}
