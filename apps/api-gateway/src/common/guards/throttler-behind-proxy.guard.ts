import { ThrottlerGuard } from '@nestjs/throttler';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    // Get the real IP from X-Forwarded-For header when behind a proxy
    const forwarded = req['x-forwarded-for'] as string | undefined;
    const ip = forwarded ? forwarded.split(',')[0].trim() : (req['ip'] as string);
    return ip;
  }
}
