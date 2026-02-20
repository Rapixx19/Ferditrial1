import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { Logger, UnauthorizedException, OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Server, Socket } from 'socket.io';
import { RealtimeService } from './realtime.service.js';
import type { WsAuthenticatedUser, AuthenticatedSocket } from './dto/realtime-events.dto.js';

/**
 * Determines the CORS origin configuration based on environment.
 * SECURITY: In production, CORS_ORIGINS must be explicitly set.
 * In development, localhost fallback is allowed for easier testing.
 *
 * NOTE: This function uses process.env directly because it's called at decorator
 * evaluation time (before NestJS DI container is initialized). This is a known
 * limitation of NestJS decorators. ConfigService cannot be used here.
 */
function getCorsOrigin(): string[] | false {
  // NOTE: Must use process.env here - see function documentation above
  const corsOrigins = process.env['CORS_ORIGINS'];
  const isProduction = process.env['NODE_ENV'] === 'production';

  if (corsOrigins) {
    // Use configured origins (comma-separated)
    return corsOrigins.split(',').map((origin) => origin.trim());
  }

  if (isProduction) {
    // SECURITY: In production without explicit CORS_ORIGINS, deny all origins
    // This prevents accidental exposure of the WebSocket API
    // Using console here because Logger is not available at decoration time

    console.error(
      '[RealtimeGateway] SECURITY ERROR: CORS_ORIGINS environment variable not set in production. ' +
        'WebSocket connections will be rejected. Set CORS_ORIGINS to allowed origins.',
    );
    return false;
  }

  // Development fallback - allow localhost
  // Using console here because Logger is not available at decoration time

  console.warn(
    '[RealtimeGateway] CORS_ORIGINS not set - using localhost fallback for development. ' +
      'Set CORS_ORIGINS for production.',
  );
  return ['http://localhost:4000', 'http://localhost:4001'];
}

/**
 * WebSocket Gateway for real-time updates.
 * Handles client connections, authentication, and room subscriptions.
 *
 * Clients connect via Socket.IO and are automatically joined to their
 * tenant and user-specific rooms upon successful authentication.
 *
 * SECURITY: CORS configuration requires explicit CORS_ORIGINS in production.
 */
@WebSocketGateway({
  port: parseInt(process.env['WS_PORT'] || '3001', 10),
  cors: {
    origin: getCorsOrigin(),
    credentials: true,
  },
  namespace: '/realtime',
  transports: ['websocket', 'polling'],
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly realtimeService: RealtimeService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Called after the WebSocket server is initialized.
   * Registers the server instance with the RealtimeService.
   * Note: Redis adapter is configured in RedisIoAdapter (main.ts)
   */
  afterInit(server: Server): void {
    this.logger.log('WebSocket Gateway initialized');
    this.realtimeService.setServer(server);
  }

  /**
   * Graceful shutdown: disconnect all clients and close the Socket.IO server.
   * Called by NestJS when the module is destroyed (SIGTERM/SIGINT).
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('WebSocket Gateway shutting down — disconnecting all clients');

    if (this.server) {
      // Disconnect all connected sockets
      const sockets = await this.server.fetchSockets();
      for (const socket of sockets) {
        socket.disconnect(true);
      }

      // Close the server
      this.server.close();
      this.logger.log(`WebSocket Gateway shut down — ${sockets.length} clients disconnected`);
    }
  }

  /**
   * Handles new client connections.
   * Authenticates the client via JWT from handshake auth or query params.
   * Automatically joins the client to tenant and user-specific rooms.
   */
  async handleConnection(client: Socket): Promise<void> {
    try {
      const user = await this.authenticateClient(client);

      // Attach user data to the socket for later use
      (client as unknown as AuthenticatedSocket).data = { user };

      // Automatically join user to their personal room
      await client.join(`user:${user.id}`);
      this.logger.debug(`Client ${client.id} joined room user:${user.id}`);

      // If user belongs to a tenant, join them to the tenant room
      if (user.tenantId) {
        await client.join(`tenant:${user.tenantId}`);
        this.logger.debug(`Client ${client.id} joined room tenant:${user.tenantId}`);
      }

      this.logger.log(
        `Client connected: ${client.id} (User: ${user.email}, Tenant: ${user.tenantId || 'none'})`,
      );

      // Send connection acknowledgment to client
      client.emit('connection:established', {
        socketId: client.id,
        userId: user.id,
        tenantId: user.tenantId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.warn(
        `Connection rejected for client ${client.id}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );

      // Send error to client before disconnecting
      client.emit('connection:error', {
        message: 'Authentication failed',
        timestamp: new Date().toISOString(),
      });

      client.disconnect(true);
    }
  }

  /**
   * Handles client disconnections.
   * Logs the disconnection and cleans up any client-specific resources.
   */
  handleDisconnect(client: Socket): void {
    const authenticatedClient = client as unknown as AuthenticatedSocket;
    const user = authenticatedClient.data?.user;

    if (user) {
      this.logger.log(`Client disconnected: ${client.id} (User: ${user.email})`);
    } else {
      this.logger.log(`Unauthenticated client disconnected: ${client.id}`);
    }
  }

  /**
   * Handles subscription requests to custom rooms.
   * Validates that the user has permission to join the requested room.
   */
  @SubscribeMessage('subscribe')
  async handleSubscribe(
    @MessageBody() data: { room: string },
    @ConnectedSocket() client: Socket,
  ): Promise<{ success: boolean; room: string; message?: string }> {
    const authenticatedClient = client as unknown as AuthenticatedSocket;
    const user = authenticatedClient.data?.user;

    if (!user) {
      throw new WsException('Not authenticated');
    }

    // Validate room subscription permissions
    if (!this.canJoinRoom(user, data.room)) {
      this.logger.warn(`User ${user.id} attempted to join unauthorized room: ${data.room}`);
      return {
        success: false,
        room: data.room,
        message: 'Not authorized to join this room',
      };
    }

    await client.join(data.room);
    this.logger.debug(`Client ${client.id} subscribed to room: ${data.room}`);

    return {
      success: true,
      room: data.room,
    };
  }

  /**
   * Handles unsubscribe requests from custom rooms.
   */
  @SubscribeMessage('unsubscribe')
  async handleUnsubscribe(
    @MessageBody() data: { room: string },
    @ConnectedSocket() client: Socket,
  ): Promise<{ success: boolean; room: string }> {
    await client.leave(data.room);
    this.logger.debug(`Client ${client.id} unsubscribed from room: ${data.room}`);

    return {
      success: true,
      room: data.room,
    };
  }

  /**
   * Handles ping messages for connection health checks.
   */
  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() _client: Socket): { event: string; timestamp: string } {
    return {
      event: 'pong',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Returns current connection statistics.
   * Only accessible by authenticated users.
   */
  @SubscribeMessage('stats')
  async handleStats(
    @ConnectedSocket() client: Socket,
  ): Promise<{ totalConnections: number; userRoomSize: number; tenantRoomSize: number }> {
    const authenticatedClient = client as unknown as AuthenticatedSocket;
    const user = authenticatedClient.data?.user;

    if (!user) {
      throw new WsException('Not authenticated');
    }

    const totalConnections = await this.realtimeService.getTotalConnections();
    const userRoomSize = await this.realtimeService.getRoomSize(`user:${user.id}`);
    const tenantRoomSize = user.tenantId
      ? await this.realtimeService.getRoomSize(`tenant:${user.tenantId}`)
      : 0;

    return {
      totalConnections,
      userRoomSize,
      tenantRoomSize,
    };
  }

  /**
   * Authenticates the client using JWT from handshake.
   * Token can be provided via auth.token or query.token.
   * @param client - The Socket.IO client
   * @returns The authenticated user data
   * @throws UnauthorizedException if authentication fails
   */
  private async authenticateClient(client: Socket): Promise<WsAuthenticatedUser> {
    // Extract token from handshake auth or query params
    const token = client.handshake.auth?.token || (client.handshake.query?.token as string);

    if (!token) {
      throw new UnauthorizedException('No authentication token provided');
    }

    try {
      const jwtSecret = this.configService.get<string>('JWT_SECRET');

      if (!jwtSecret) {
        this.logger.error('JWT_SECRET is not configured');
        throw new UnauthorizedException('Server configuration error');
      }

      const payload = this.jwtService.verify<{
        sub: string;
        email: string;
        role: string;
        tenantId: string | null;
      }>(token, { secret: jwtSecret });

      return {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        tenantId: payload.tenantId,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'TokenExpiredError') {
          throw new UnauthorizedException('Token has expired');
        }
        if (error.name === 'JsonWebTokenError') {
          throw new UnauthorizedException('Invalid token');
        }
      }
      throw new UnauthorizedException('Authentication failed');
    }
  }

  /**
   * Validates whether a user can join a specific room.
   * Implements access control for room subscriptions.
   * @param user - The authenticated user
   * @param room - The room name to join
   * @returns True if user can join, false otherwise
   */
  private canJoinRoom(user: WsAuthenticatedUser, room: string): boolean {
    // Parse room format: "type:id"
    const [roomType, roomId] = room.split(':');

    switch (roomType) {
      case 'tenant':
        // Users can only join their own tenant's room
        // Platform admins can join any tenant room
        return user.role === 'platform_admin' || user.tenantId === roomId;

      case 'user':
        // Users can only join their own user room
        // Platform admins can join any user room
        return user.role === 'platform_admin' || user.id === roomId;

      case 'customer':
        // Users can join customer rooms for their tenant
        // This requires additional validation in production
        return user.tenantId !== null || user.role === 'platform_admin';

      default:
        // Deny access to unknown room types by default
        this.logger.warn(`Unknown room type: ${roomType}`);
        return false;
    }
  }
}
