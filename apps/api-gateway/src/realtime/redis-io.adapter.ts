import { IoAdapter } from '@nestjs/platform-socket.io';
import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ServerOptions } from 'socket.io';

/**
 * Custom Socket.IO adapter that supports Redis for multi-instance broadcasting.
 *
 * When REDIS_URL is configured, this adapter creates pub/sub clients and uses
 * the @socket.io/redis-adapter to enable real-time events across multiple
 * server instances (horizontal scaling).
 *
 * If REDIS_URL is not set, it falls back to the default in-memory adapter
 * which only works for single-instance deployments.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private adapterConstructor: ReturnType<
    typeof import('@socket.io/redis-adapter').createAdapter
  > | null = null;

  constructor(
    app: INestApplication,
    private readonly configService: ConfigService,
  ) {
    super(app);
  }

  /**
   * Initializes the Redis adapter if REDIS_URL is configured.
   * Must be called before the WebSocket server starts.
   */
  async connectToRedis(): Promise<void> {
    const redisUrl = this.configService.get<string>('REDIS_URL');

    if (!redisUrl) {
      this.logger.warn(
        'REDIS_URL not configured — Socket.IO will use in-memory adapter. ' +
          'Real-time events will only reach clients on the local instance.',
      );
      return;
    }

    try {
      const { createClient } = await import('redis');
      const { createAdapter } = await import('@socket.io/redis-adapter');

      const pubClient = createClient({ url: redisUrl });
      const subClient = pubClient.duplicate();

      // Handle connection errors
      pubClient.on('error', (err) => {
        this.logger.error(`Redis pub client error: ${err.message}`);
      });
      subClient.on('error', (err) => {
        this.logger.error(`Redis sub client error: ${err.message}`);
      });

      await Promise.all([pubClient.connect(), subClient.connect()]);

      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.logger.log('Socket.IO Redis adapter initialized — multi-instance broadcasting enabled');
    } catch (err) {
      this.logger.error(
        `Failed to connect to Redis for Socket.IO adapter: ${(err as Error).message}`,
      );
      this.logger.warn('Falling back to in-memory adapter');
    }
  }

  /**
   * Creates the Socket.IO server with the Redis adapter if available.
   */
  override createIOServer(port: number, options?: ServerOptions): unknown {
    const server = super.createIOServer(port, options);

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
      this.logger.log('Redis adapter attached to Socket.IO server');
    }

    return server;
  }
}
