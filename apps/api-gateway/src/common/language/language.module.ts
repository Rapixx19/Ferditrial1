import { Global, Module } from '@nestjs/common';
import { LanguageService } from './language.service.js';

@Global()
@Module({
  providers: [LanguageService],
  exports: [LanguageService],
})
export class LanguageModule {}
