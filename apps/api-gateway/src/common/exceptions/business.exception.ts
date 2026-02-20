import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCodes } from '../filters/http-exception.filter.js';

export class BusinessException extends HttpException {
  constructor(
    message: string,
    errorCode: string,
    statusCode: HttpStatus = HttpStatus.BAD_REQUEST,
    details?: unknown,
  ) {
    super(
      {
        message,
        errorCode,
        details,
      },
      statusCode,
    );
  }
}

// Appointment-specific exceptions
export class AppointmentConflictException extends BusinessException {
  constructor(message = 'This time slot conflicts with an existing appointment') {
    super(message, ErrorCodes.APPOINTMENT_CONFLICT, HttpStatus.CONFLICT);
  }
}

export class AppointmentPastDateException extends BusinessException {
  constructor(message = 'Cannot book appointments in the past') {
    super(message, ErrorCodes.APPOINTMENT_PAST_DATE, HttpStatus.BAD_REQUEST);
  }
}

// Customer-specific exceptions
export class CustomerInactiveException extends BusinessException {
  constructor(message = 'This customer account is inactive') {
    super(message, ErrorCodes.CUSTOMER_INACTIVE, HttpStatus.FORBIDDEN);
  }
}

// Tenant-specific exceptions
export class TenantInactiveException extends BusinessException {
  constructor(message = 'This business account is inactive') {
    super(message, ErrorCodes.TENANT_INACTIVE, HttpStatus.FORBIDDEN);
  }
}

// Service-specific exceptions
export class ServiceUnavailableException extends BusinessException {
  constructor(message = 'This service is currently unavailable') {
    super(message, ErrorCodes.SERVICE_UNAVAILABLE, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

// External service exceptions
export class TwilioException extends BusinessException {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCodes.TWILIO_ERROR, HttpStatus.BAD_GATEWAY, details);
  }
}

export class VapiException extends BusinessException {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCodes.VAPI_ERROR, HttpStatus.BAD_GATEWAY, details);
  }
}

export class N8nException extends BusinessException {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCodes.N8N_ERROR, HttpStatus.BAD_GATEWAY, details);
  }
}

// Tenant-specific exceptions
export class TenantRequiredException extends BusinessException {
  constructor(message = 'Tenant ID is required') {
    super(message, ErrorCodes.TENANT_REQUIRED, HttpStatus.BAD_REQUEST);
  }
}

// AI service exceptions
export class AiServiceException extends BusinessException {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCodes.AI_SERVICE_ERROR, HttpStatus.BAD_GATEWAY, details);
  }
}

export class AiTimeoutException extends BusinessException {
  constructor(message = 'AI service request timed out') {
    super(message, ErrorCodes.AI_TIMEOUT, HttpStatus.GATEWAY_TIMEOUT);
  }
}

// External service exceptions
export class ExternalServiceException extends BusinessException {
  constructor(service: string, message: string, details?: unknown) {
    super(`${service}: ${message}`, ErrorCodes.EXTERNAL_SERVICE_ERROR, HttpStatus.BAD_GATEWAY, details);
  }
}

// Configuration exceptions
export class ConfigurationException extends BusinessException {
  constructor(message: string) {
    super(message, ErrorCodes.CONFIGURATION_ERROR, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
