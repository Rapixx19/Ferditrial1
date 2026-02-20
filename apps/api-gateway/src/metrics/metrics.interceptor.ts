import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { MetricsService } from './metrics.service.js';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    // Skip metrics endpoint itself to avoid circular tracking
    if (request.path === '/metrics') {
      return next.handle();
    }

    const startTime = process.hrtime.bigint();
    this.metricsService.incrementActiveConnections();

    return next.handle().pipe(
      tap(() => {
        this.recordMetrics(request, response, startTime);
      }),
      catchError((error) => {
        this.recordMetrics(request, response, startTime);
        throw error;
      }),
    );
  }

  private recordMetrics(
    request: Request,
    response: Response,
    startTime: bigint,
  ): void {
    const endTime = process.hrtime.bigint();
    const durationNs = Number(endTime - startTime);
    const durationSeconds = durationNs / 1e9;

    const method = request.method;
    const path = request.route?.path || request.path;
    const status = response.statusCode;

    this.metricsService.recordHttpRequest(method, path, status);
    this.metricsService.recordHttpDuration(method, path, durationSeconds);
    this.metricsService.decrementActiveConnections();
  }
}
