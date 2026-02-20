import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { OnboardingController } from './onboarding.controller.js';
import { OnboardingService } from './onboarding.service.js';
import { AdminOnboardingController } from './admin-onboarding.controller.js';
import { AdminOnboardingService } from './admin-onboarding.service.js';
import { PreviewController } from './preview.controller.js';
import { QaSimulationService } from './qa-simulation.service.js';
import { PhoneNumbersModule } from '../phone-numbers/phone-numbers.module.js';
import { VapiModule } from '../vapi/vapi.module.js';
import { IndustriesModule } from '../industries/industries.module.js';
import { IndustryBrainModule } from '../industry-brain/industry-brain.module.js';
import { LocationsModule } from '../locations/locations.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AiClientModule } from '../ai-client/ai-client.module.js';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    PhoneNumbersModule,
    VapiModule,
    IndustriesModule,
    IndustryBrainModule,
    LocationsModule,
    NotificationsModule,
    AiClientModule,
  ],
  controllers: [
    OnboardingController,
    AdminOnboardingController,
    PreviewController,
  ],
  providers: [
    OnboardingService,
    AdminOnboardingService,
    QaSimulationService,
  ],
  exports: [OnboardingService, AdminOnboardingService],
})
export class OnboardingModule {}
