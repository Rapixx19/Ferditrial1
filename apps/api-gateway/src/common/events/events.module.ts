import { Module, Global } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';

/**
 * Global EventsModule that provides event-based decoupling between modules.
 * This helps eliminate circular dependencies by allowing modules to communicate
 * through events rather than direct service injection.
 *
 * Usage:
 * - Emit events using EventEmitter2: this.eventEmitter.emit('call.ended', new CallEndedEvent(...))
 * - Listen to events using @OnEvent decorator: @OnEvent('call.ended') handleCallEnded(event: CallEndedEvent)
 */
@Global()
@Module({
  imports: [
    EventEmitterModule.forRoot({
      // Set wildcard to false - we use explicit event names
      wildcard: false,
      // The delimiter used to separate namespaces
      delimiter: '.',
      // Set newListener to false so we don't emit newListener events
      newListener: false,
      // Set removeListener to false so we don't emit removeListener events
      removeListener: false,
      // Set maxListeners to 20 to avoid memory leak warnings
      maxListeners: 20,
      // Enable verbose memory leak warnings in development
      verboseMemoryLeak: process.env.NODE_ENV !== 'production',
      // Ignore errors from event handlers to prevent one failing handler from affecting others
      ignoreErrors: false,
    }),
  ],
  exports: [EventEmitterModule],
})
export class EventsModule {}
