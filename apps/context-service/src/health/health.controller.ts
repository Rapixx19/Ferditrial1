import { Controller, Get } from '@nestjs/common';

/**
 * Health check endpoints for service monitoring
 */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'context-service',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  ready() {
    return {
      status: 'ready',
      service: 'context-service',
      timestamp: new Date().toISOString(),
    };
  }
}
