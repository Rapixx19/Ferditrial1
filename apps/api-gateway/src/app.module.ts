import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { RequestIdMiddleware } from './common/logger/request-id.middleware.js';
import { StructuredLoggerService } from './common/logger/structured-logger.service.js';
import { HealthModule } from './health/health.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './auth/auth.module.js';
import { TenantsModule } from './tenants/tenants.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { SchedulerModule } from './scheduler/scheduler.module.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { VapiModule } from './vapi/vapi.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { WhatsAppModule } from './whatsapp/whatsapp.module.js';
import { WebhooksOutboundModule } from './webhooks-outbound/webhooks-outbound.module.js';
import { ThrottlerBehindProxyGuard } from './common/guards/throttler-behind-proxy.guard.js';
import { ServicesModule } from './services/services.module.js';
import { StaffModule } from './staff/staff.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { IndustriesModule } from './industries/industries.module.js';
import { IndustryBrainModule } from './industry-brain/industry-brain.module.js';
import { CallsModule } from './calls/calls.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { KnowledgeDocumentsModule } from './knowledge-documents/knowledge-documents.module.js';
import { WebhookConfigsModule } from './webhook-configs/webhook-configs.module.js';
import { CrmIntegrationsModule } from './crm-integrations/crm-integrations.module.js';
import { UsersModule } from './users/users.module.js';
import { CustomerContextsModule } from './customer-contexts/customer-contexts.module.js';
import { InteractionsModule } from './interactions/interactions.module.js';
import { IndustryKnowledgeModule } from './industry-knowledge/industry-knowledge.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { AuditModule } from './audit/audit.module.js';
import { CacheModule } from './cache/cache.module.js';
import { UsageModule } from './usage/usage.module.js';
import { CalendarSyncModule } from './calendar-sync/calendar-sync.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { PipelinesModule } from './pipelines/pipelines.module.js';
import { SegmentationModule } from './segmentation/segmentation.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PhoneNumbersModule } from './phone-numbers/phone-numbers.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';
import { TokenGovernanceModule } from './token-governance/token-governance.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { WidgetModule } from './widget/widget.module.js';
import { LanguageModule } from './common/language/language.module.js';
import { SentryModule } from './common/sentry/sentry.module.js';
import { EventsModule } from './common/events/events.module.js';
import { MetricsModule } from './metrics/metrics.module.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { TenantGuard } from './common/guards/tenant.guard.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 10,
      },
      {
        name: 'medium',
        ttl: 60000,
        limit: 100,
      },
      {
        name: 'long',
        ttl: 3600000,
        limit: 1000,
      },
    ]),
    DatabaseModule,
    CacheModule,
    EventsModule,
    SentryModule,
    MetricsModule,
    LanguageModule,
    AuthModule,
    TenantsModule,
    CustomersModule,
    AppointmentsModule,
    WebhooksModule,
    VapiModule,
    AnalyticsModule,
    WhatsAppModule,
    WebhooksOutboundModule,
    IntegrationsModule,
    SchedulerModule,
    HealthModule,
    ServicesModule,
    StaffModule,
    LocationsModule,
    IndustriesModule,
    IndustryBrainModule,
    CallsModule,
    MessagesModule,
    KnowledgeDocumentsModule,
    WebhookConfigsModule,
    CrmIntegrationsModule,
    UsersModule,
    CustomerContextsModule,
    InteractionsModule,
    IndustryKnowledgeModule,
    MessagingModule,
    RealtimeModule,
    AuditModule,
    UsageModule,
    CalendarSyncModule,
    LeadsModule,
    PipelinesModule,
    SegmentationModule,
    NotificationsModule,
    PhoneNumbersModule,
    OnboardingModule,
    TokenGovernanceModule,
    OrdersModule,
    TasksModule,
    WidgetModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: TenantGuard,
    },
    // Structured logger service for JSON logging
    StructuredLoggerService,
  ],
  exports: [StructuredLoggerService],
})
export class AppModule implements NestModule {
  /**
   * Configure middleware for request ID tracking
   */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
