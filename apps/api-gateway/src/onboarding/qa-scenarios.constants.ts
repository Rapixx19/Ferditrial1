/**
 * Predefined QA simulation scenarios for testing tenant AI configurations.
 * Extracted from customer-call-simulation.spec.ts for runtime use.
 */

export interface QaScenario {
  id: string;
  name: string;
  customerPhone: string;
  utterances: string[];
  expectedIntent: string;
  expectedSentiment: string;
}

export const QA_SCENARIOS: QaScenario[] = [
  {
    id: 'new-booking',
    name: 'New Appointment Booking',
    customerPhone: '+1234567890',
    utterances: [
      'Hi, I would like to book an appointment for tomorrow at 2pm',
      'Yes, I need a haircut please',
      'My name is John Smith',
    ],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'cancellation',
    name: 'Appointment Cancellation',
    customerPhone: '+1234567891',
    utterances: [
      'I need to cancel my appointment',
      'It was scheduled for next Monday',
      'Something came up at work',
    ],
    expectedIntent: 'booking.cancel',
    expectedSentiment: 'neutral',
  },
  {
    id: 'escalation',
    name: 'Frustrated Customer Escalation',
    customerPhone: '+1234567892',
    utterances: [
      'This is ridiculous! I have been waiting for 30 minutes!',
      'I want to speak to a manager right now',
      'This is unacceptable service',
    ],
    expectedIntent: 'escalation.speak_to_human',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'rescheduling',
    name: 'Appointment Rescheduling',
    customerPhone: '+1234567893',
    utterances: [
      'I need to change my appointment time',
      'Can I reschedule to Thursday instead?',
      'Same time would be perfect',
    ],
    expectedIntent: 'booking.reschedule',
    expectedSentiment: 'neutral',
  },
  {
    id: 'service-inquiry',
    name: 'Service Information Inquiry',
    customerPhone: '+1234567894',
    utterances: [
      'What services do you offer?',
      'How much does a full treatment cost?',
      'What are your opening hours?',
    ],
    expectedIntent: 'info.services',
    expectedSentiment: 'positive',
  },
  {
    id: 'emergency',
    name: 'Emergency Request',
    customerPhone: '+1234567895',
    utterances: [
      'I have a dental emergency!',
      'I am in severe pain and need to see someone immediately',
      'Please help me!',
    ],
    expectedIntent: 'escalation.emergency',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'returning-customer',
    name: 'Happy Returning Customer',
    customerPhone: '+1234567896',
    utterances: [
      'Hello! I loved my last appointment',
      'I would like to book another session with the same stylist',
      'Thank you so much for the great service',
    ],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'confused-customer',
    name: 'Confused Customer',
    customerPhone: '+1234567897',
    utterances: [
      'Um, I am not sure what I need exactly',
      'Maybe you can help me figure out what service would be best?',
      'I have never been here before',
    ],
    expectedIntent: 'info.consultation',
    expectedSentiment: 'neutral',
  },
];
