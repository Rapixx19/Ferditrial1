import { Controller, Get, Res, Req, ForbiddenException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { MetricsService } from './metrics.service.js';

@Controller('metrics')
@ApiTags('Metrics')
export class MetricsController {
  private readonly logger = new Logger(MetricsController.name);
  private readonly allowedIps: string[] | null;

  constructor(
    private readonly metricsService: MetricsService,
    private readonly configService: ConfigService,
  ) {
    // Optional: Configure METRICS_ALLOWED_IPS=10.0.0.1,10.0.0.2
    const allowedIpsConfig = this.configService.get<string>('METRICS_ALLOWED_IPS');
    this.allowedIps = allowedIpsConfig
      ? allowedIpsConfig.split(',').map(ip => ip.trim())
      : null;

    if (this.allowedIps) {
      this.logger.log(`Metrics endpoint restricted to IPs: ${this.allowedIps.join(', ')}`);
    }
  }

  @Get()
  @Public()
  @ApiExcludeEndpoint() // Hide from Swagger - this is for Prometheus scraping
  @ApiOperation({ summary: 'Get Prometheus metrics' })
  @ApiResponse({ status: 200, description: 'Prometheus metrics in text format' })
  @ApiResponse({ status: 403, description: 'Access denied - IP not allowed' })
  async getMetrics(@Req() req: Request, @Res() res: Response): Promise<void> {
    // Optional IP allowlist check
    if (this.allowedIps) {
      const clientIp = req.ip || req.socket.remoteAddress || '';
      const forwardedFor = req.headers['x-forwarded-for'];
      const realIp = typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0].trim()
        : clientIp;

      // Normalize IPv6 localhost to IPv4 for comparison
      const normalizedIp = realIp === '::1' ? '127.0.0.1' : realIp;

      if (!this.allowedIps.includes(normalizedIp)) {
        this.logger.warn(`Metrics access denied for IP: ${normalizedIp}`);
        throw new ForbiddenException('Access denied');
      }
    }

    const metrics = await this.metricsService.getMetrics();
    res.set('Content-Type', this.metricsService.getContentType());
    res.send(metrics);
  }
}
