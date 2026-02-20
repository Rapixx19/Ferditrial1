import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { JwtPayload } from '../auth/dto/auth.dto.js';

/**
 * Determines the CORS origin configuration based on environment.
 * SECURITY: In production, CORS_ORIGINS must be explicitly set.
 * In development, localhost fallback is allowed for easier testing.
 *
 * NOTE: This function uses process.env directly because it's called at decorator
 * evaluation time (before NestJS DI container is initialized).
 */
function getCorsOrigin(): string[] | false {
  const corsOrigins = process.env['CORS_ORIGINS'];
  const isProduction = process.env['NODE_ENV'] === 'production';

  if (corsOrigins) {
    return corsOrigins.split(',').map((origin) => origin.trim());
  }

  if (isProduction) {
    console.error(
      '[NotificationsGateway] SECURITY ERROR: CORS_ORIGINS not set in production. ' +
        'WebSocket connections will be rejected.',
    );
    return false;
  }

  // Development fallback
  console.warn('[NotificationsGateway] CORS_ORIGINS not set - using localhost fallback.');
  return ['http://localhost:4000', 'http://localhost:4001'];
}

/**
 * WebSocket Gateway for Real-Time Notifications
 *
 * Provides real-time push notifications to connected clients using Socket.io.
 * Clients authenticate via JWT token in the handshake and join tenant-specific rooms.
 *
 * Features:
 * - JWT authentication on connection
 * - Tenant-based room segregation
 * - User-specific notifications
 * - Automatic reconnection handling
 *
 * SECURITY: CORS configuration requires explicit CORS_ORIGINS in production.
 *
 * Events:
 * - conversation.new: New conversation started
 * - conversation.message: New message received
 * - conversation.escalated: Conversation escalated to human
 * - conversation.takeover: Human agent took over
 * - conversation.released: Conversation released back to AI
 * - appointment.created: New appointment created
 * - appointment.updated: Appointment updated
 * - appointment.cancelled: Appointment cancelled
 * - lead.new: New lead captured
 * - lead.updated: Lead information updated
 *
 * @example
 * // Client connection
 * const socket = io('/notifications', {
 *   auth: { token: 'jwt-access-token' }
 * });
 *
 * // Listen for events
 * socket.on('conversation.new', (data) => {
 *   console.log('New conversation:', data);
 * });
 */
@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: getCorsOrigin(),
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);
  private readonly jwtSecret: string;

  // Track connected clients: socketId -> { userId, tenantId }
  private readonly connectedClients = new Map<
    string,
    { userId: string; tenantId: string | null }
  >();

  constructor(private readonly configService: ConfigService) {
    this.jwtSecret = this.configService.get<string>('JWT_SECRET') || '';
  }

  /**
   * Handle client connection
   * Authenticates the client using JWT from handshake
   */
  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = this.extractToken(client);

      if (!token) {
        this.logger.warn(`Client ${client.id} connection rejected: No token provided`);
        client.emit('error', { message: 'Authentication required' });
        client.disconnect();
        return;
      }

      const payload = this.verifyToken(token);

      if (!payload) {
        this.logger.warn(`Client ${client.id} connection rejected: Invalid token`);
        client.emit('error', { message: 'Invalid authentication token' });
        client.disconnect();
        return;
      }

      // Store client info
      this.connectedClients.set(client.id, {
        userId: payload.sub,
        tenantId: payload.tenantId,
      });

      // Join user-specific room
      client.join(`user:${payload.sub}`);

      // Join tenant room if applicable
      if (payload.tenantId) {
        client.join(`tenant:${payload.tenantId}`);
      }

      this.logger.log(
        `Client connected: ${client.id} (user: ${payload.sub}, tenant: ${payload.tenantId || 'none'})`,
      );

      // Notify client of successful connection
      client.emit('connected', {
        userId: payload.sub,
        tenantId: payload.tenantId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error(`Connection error for client ${client.id}:`, error);
      client.emit('error', { message: 'Connection failed' });
      client.disconnect();
    }
  }

  /**
   * Handle client disconnection
   */
  handleDisconnect(client: Socket): void {
    const clientInfo = this.connectedClients.get(client.id);

    if (clientInfo) {
      this.logger.log(`Client disconnected: ${client.id} (user: ${clientInfo.userId})`);
      this.connectedClients.delete(client.id);
    } else {
      this.logger.log(`Client disconnected: ${client.id}`);
    }
  }

  /**
   * Handle join room request
   * Allows clients to explicitly join a tenant room
   */
  @SubscribeMessage('join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { tenantId: string },
  ): { success: boolean; message: string } {
    const clientInfo = this.connectedClients.get(client.id);

    if (!clientInfo) {
      return { success: false, message: 'Not authenticated' };
    }

    // Verify the client is authorized for this tenant
    if (clientInfo.tenantId && clientInfo.tenantId !== data.tenantId) {
      this.logger.warn(
        `Client ${client.id} attempted to join unauthorized tenant: ${data.tenantId}`,
      );
      return { success: false, message: 'Unauthorized for this tenant' };
    }

    client.join(`tenant:${data.tenantId}`);
    this.logger.log(`Client ${client.id} joined tenant room: ${data.tenantId}`);

    return { success: true, message: `Joined tenant room: ${data.tenantId}` };
  }

  /**
   * Handle leave room request
   */
  @SubscribeMessage('leave')
  handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { tenantId: string },
  ): { success: boolean; message: string } {
    client.leave(`tenant:${data.tenantId}`);
    this.logger.log(`Client ${client.id} left tenant room: ${data.tenantId}`);

    return { success: true, message: `Left tenant room: ${data.tenantId}` };
  }

  /**
   * Emit event to all clients in a tenant room
   */
  emitToTenant(tenantId: string, event: string, data: unknown): void {
    this.server.to(`tenant:${tenantId}`).emit(event, {
      ...this.wrapEventData(data),
      tenantId,
    });
    this.logger.debug(`Emitted ${event} to tenant: ${tenantId}`);
  }

  /**
   * Emit event to a specific user
   */
  emitToUser(userId: string, event: string, data: unknown): void {
    this.server.to(`user:${userId}`).emit(event, {
      ...this.wrapEventData(data),
      userId,
    });
    this.logger.debug(`Emitted ${event} to user: ${userId}`);
  }

  /**
   * Emit event to all connected clients
   */
  emitToAll(event: string, data: unknown): void {
    this.server.emit(event, this.wrapEventData(data));
    this.logger.debug(`Emitted ${event} to all clients`);
  }

  /**
   * Get count of connected clients
   */
  getConnectedClientsCount(): number {
    return this.connectedClients.size;
  }

  /**
   * Get count of clients in a specific tenant room
   */
  async getTenantClientsCount(tenantId: string): Promise<number> {
    const sockets = await this.server.in(`tenant:${tenantId}`).fetchSockets();
    return sockets.length;
  }

  /**
   * Extract JWT token from socket handshake
   */
  private extractToken(client: Socket): string | null {
    // Try auth object first (recommended approach)
    const authToken = client.handshake.auth?.token;
    if (authToken) {
      return authToken;
    }

    // Fallback to query parameter
    const queryToken = client.handshake.query?.token;
    if (typeof queryToken === 'string') {
      return queryToken;
    }

    // Fallback to Authorization header
    const authHeader = client.handshake.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    return null;
  }

  /**
   * Verify JWT token and extract payload
   */
  private verifyToken(token: string): JwtPayload | null {
    try {
      if (!this.jwtSecret) {
        this.logger.error('JWT_SECRET not configured');
        return null;
      }

      const payload = jwt.verify(token, this.jwtSecret) as JwtPayload;
      return payload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        this.logger.debug('Token expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        this.logger.debug('Invalid token');
      }
      return null;
    }
  }

  /**
   * Wrap event data with timestamp
   */
  private wrapEventData(data: unknown): Record<string, unknown> {
    const wrapped = typeof data === 'object' && data !== null ? { ...data } : { data };
    return {
      ...wrapped,
      timestamp: new Date().toISOString(),
    };
  }
}
