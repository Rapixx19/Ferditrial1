import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';
import { CsvParserService } from './import/csv-parser.service.js';
import { CsvImportService } from './import/csv-import.service.js';
import { WebhooksOutboundModule } from '../webhooks-outbound/webhooks-outbound.module.js';

@Module({
  imports: [WebhooksOutboundModule],
  controllers: [CustomersController],
  providers: [CustomersService, CsvParserService, CsvImportService],
  exports: [CustomersService, CsvParserService, CsvImportService],
})
export class CustomersModule {}
