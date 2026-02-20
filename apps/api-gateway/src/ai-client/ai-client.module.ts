import { Module, forwardRef } from '@nestjs/common';
import { AiClientService } from './ai-client.service.js';
import { MultiAgentService } from './multi-agent.service.js';
import { IndustryBrainModule } from '../industry-brain/industry-brain.module.js';
import { TokenGovernanceModule } from '../token-governance/token-governance.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { AI_CLIENT_SERVICE } from '@vecterai/domain-voice';

@Module({
  imports: [
    forwardRef(() => IndustryBrainModule),
    TokenGovernanceModule,
    IntegrationsModule,
  ],
  providers: [
    AiClientService,
    {
      provide: AI_CLIENT_SERVICE,
      useExisting: AiClientService,
    },
    MultiAgentService,
  ],
  exports: [AiClientService, AI_CLIENT_SERVICE, MultiAgentService],
})
export class AiClientModule {}
