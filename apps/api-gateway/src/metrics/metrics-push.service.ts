import {
  Injectable,
  Inject,
  Optional,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MetricsService } from './metrics.service.js';

@Injectable()
export class MetricsPushService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MetricsPushService.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  private importUrl: string | undefined;
  private username: string | undefined;
  private apiKey: string | undefined;
  private pushIntervalMs: number = 15000;

  constructor(
    @Optional() @Inject(ConfigService) private readonly configService: ConfigService | undefined,
    private readonly metricsService: MetricsService,
  ) {}

  onModuleInit(): void {
    if (!this.configService) {
      this.logger.warn('ConfigService not available, Grafana Cloud metrics push disabled');
      return;
    }
    this.importUrl = this.configService.get<string>('GRAFANA_METRICS_IMPORT_URL');
    this.username = this.configService.get<string>('GRAFANA_CLOUD_PROMETHEUS_USER');
    this.apiKey = this.configService.get<string>('GRAFANA_CLOUD_API_KEY');
    this.pushIntervalMs = this.configService.get<number>('METRICS_PUSH_INTERVAL_MS') || 15000;

    if (!this.importUrl || !this.username || !this.apiKey) {
      this.logger.warn(
        'Grafana Cloud metrics push disabled: missing GRAFANA_METRICS_IMPORT_URL, GRAFANA_CLOUD_PROMETHEUS_USER, or GRAFANA_CLOUD_API_KEY',
      );
      return;
    }

    this.logger.log(
      `Starting Grafana Cloud metrics push every ${this.pushIntervalMs}ms`,
    );
    this.intervalHandle = setInterval(() => {
      this.pushMetrics().catch((err) => {
        this.logger.error(`Failed to push metrics: ${err.message}`);
      });
    }, this.pushIntervalMs);
  }

  onModuleDestroy(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
      this.logger.log('Grafana Cloud metrics push stopped');
    }
  }

  private async pushMetrics(): Promise<void> {
    const metricsText = await this.metricsService.getMetrics();

    if (!metricsText.trim()) {
      return;
    }

    const credentials = Buffer.from(
      `${this.username}:${this.apiKey}`,
    ).toString('base64');

    const response = await fetch(this.importUrl!, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'text/plain',
      },
      body: metricsText,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(
        `Grafana Cloud responded with ${response.status}: ${body}`,
      );
    }

    this.logger.debug('Metrics pushed to Grafana Cloud successfully');
  }
}
