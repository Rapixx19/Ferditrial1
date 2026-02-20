// Module
export { CustomersModule } from './customers.module.js';

// Services
export { CustomersService } from './customers.service.js';

// Controller
export { CustomersController } from './customers.controller.js';

// DTOs
export {
  CreateCustomerDto,
  UpdateCustomerDto,
  BulkCreateCustomerDto,
  BulkUpdateCustomerDto,
  BulkDeleteCustomerDto,
} from './dto/index.js';

export type {
  CustomerResponse,
  CustomerListResponse,
  BulkOperationResponse,
  ExportFormat,
} from './dto/index.js';

// Import Sub-module
export {
  CsvImportService,
  CsvParserService,
  DuplicateHandling,
  DuplicateMatchField,
  CsvImportDto,
  DEFAULT_COLUMN_MAPPINGS,
} from './import/index.js';

export type {
  CsvImportRowError,
  CsvImportResult,
  ParsedCustomerRecord,
  CsvColumnMapping,
} from './import/index.js';
