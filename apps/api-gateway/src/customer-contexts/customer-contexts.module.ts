import { Module } from '@nestjs/common';
import { CustomerContextsController } from './customer-contexts.controller.js';
import { CustomerContextsService } from './customer-contexts.service.js';

@Module({
  controllers: [CustomerContextsController],
  providers: [CustomerContextsService],
  exports: [CustomerContextsService],
})
export class CustomerContextsModule {}
