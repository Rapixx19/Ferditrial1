import { Translations } from '../language.types.js';

/**
 * English translations (base language)
 */
export const EN_TRANSLATIONS: Translations = {
  messages: {
    greeting: 'Hello! Welcome to {business}. How can I help you today?',
    greetingWithName: 'Hello {name}! Welcome to {business}. How can I help you today?',
    help: `{business} - Quick Commands:
- Type *BOOK* to schedule an appointment
- Type *CANCEL* to cancel an appointment
- Type *STATUS* to view your appointments
- Type *HOURS* for business hours
- Type *HELP* for this menu`,
    confirmBooking: `Please confirm your appointment:

{business}
{date} at {time}
{service}

Reply *YES* to confirm or *CHANGE* to modify.`,
    bookingConfirmed: `Appointment Confirmed!

{business}
{date} at {time}
{service}

Reference: {ref}

We look forward to seeing you!`,
    bookingCancelled:
      'Your appointment has been cancelled. Let us know if you would like to reschedule.',
    noUpcomingAppointments: "You don't have any upcoming appointments. Would you like to book one?",
    escalation: "I'll connect you with our team. A staff member will respond shortly.",
    defaultResponse:
      'Thanks for reaching out! I can help you book an appointment, check your bookings, or provide information about our services. What would you like to do?',
    askDate:
      'What day would you like to book? (e.g., "tomorrow", "Monday", or a specific date like "January 25th")',
    askTime: 'What time works best for you? (e.g., "2 PM", "morning", "afternoon")',
    reminderSms:
      'Reminder: Your {service} appointment at {business} is tomorrow, {date} at {time}.',
    urgentReminder:
      'REMINDER: Your {service} appointment at {business} is in less than 2 hours at {time}.',
    errorNotConfigured: 'Sorry, this business number is not configured. Please try again later.',
    errorNoServices: 'Sorry, no services are currently available. Please contact us directly.',
    errorBookingFailed:
      'Sorry, there was an error creating your appointment. Please try again or contact us directly.',
    noPendingBooking:
      "There's no pending booking to confirm. Would you like to schedule an appointment?",
    appointmentsList: 'Your upcoming appointments at {business}:',
    appointmentsListItem: '{date} at {time} - {service}',
    appointmentsListFooter: 'Reply *CANCEL* to cancel or *CHANGE* to reschedule.',
    cancelledAppointment: `Your appointment has been cancelled:

{date}
{service}

Would you like to reschedule for another time?`,
    noAppointmentsToCancel: "You don't have any upcoming appointments to cancel.",
    noAppointmentsToReschedule:
      "You don't have any upcoming appointments to reschedule. Would you like to book a new one?",
    reschedulePrompt: 'Sure! What day and time would you prefer for your rescheduled appointment?',
    businessHoursHeader: '{business} Hours:',
    businessHoursClosed: 'Closed',
    locationInfo: '{business}\n{address}\n\nWould you like directions?',
    locationFallback: 'Please contact {business} directly for our location details.',
    pricingHeader: '{business} Pricing:',
    pricingFallback: 'Please contact {business} directly for pricing information.',
    bookingFollowUp: 'Would you like to book an appointment?',
  },

  commands: {
    confirm: ['yes', 'confirm', 'book it', 'ok', 'okay', 'sure', 'go ahead', 'y', 'yep', 'yeah'],
    cancel: ['cancel', 'no', 'nevermind', 'never mind', 'stop', 'n', 'nope'],
    help: ['help', 'options', 'menu', '?', 'commands'],
    book: ['book', 'schedule', 'appointment', 'reserve', 'make appointment'],
    reschedule: ['reschedule', 'change', 'move', 'modify', 'change time'],
    status: ['status', 'appointments', 'upcoming', 'my appointments', 'bookings'],
    hours: ['hours', 'open', 'when', 'business hours', 'opening hours', 'close'],
    prices: ['prices', 'cost', 'pricing', 'how much', 'price list', 'rates'],
    location: ['location', 'address', 'where', 'directions', 'find you'],
    escalate: [
      'speak',
      'person',
      'human',
      'representative',
      'agent',
      'talk to someone',
      'real person',
    ],
    emergency: ['emergency', 'urgent', 'pain', 'asap', 'immediately'],
    greeting: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'],
  },

  days: {
    today: 'today',
    tomorrow: 'tomorrow',
    weekdays: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },

  months: [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ],

  timeKeywords: {
    morning: 'morning',
    afternoon: 'afternoon',
    evening: 'evening',
  },

  timeOfDay: {
    morning: 'morning',
    afternoon: 'afternoon',
    evening: 'evening',
  },

  voice: {
    greeting: 'Good {timeOfDay}! Thank you for calling {business}. How can I help you today?',
    noInput:
      "I didn't catch that. How can I help you today? You can ask about appointments, business hours, or speak to a representative.",
    errorNotConfigured:
      'We apologize, but this number is not currently configured. Please try again later.',
    errorCallNotFound:
      'We apologize, but we cannot find your call record. Please try calling again.',
    errorGeneral: 'Sorry, something went wrong. Please call back.',
    transferring: "I'll connect you with a team member right away. Please hold.",
    bookingHelp:
      "I'd be happy to help you schedule an appointment. What day and time works best for you?",
    bookingDatePrompt:
      "What day and time would work best for you? For example, you can say 'tomorrow at 2 PM' or 'next Monday morning'.",
    bookingDateError:
      "I'm sorry, I couldn't understand that date and time. Could you please try again?",
    bookingConfirmation:
      "I've booked your {service} appointment for {date} at {time}. You'll receive a confirmation text message shortly. Is there anything else I can help you with?",
    cancellationHelp:
      'I can help you cancel your appointment. Can you please provide your appointment date or your name?',
    rescheduleHelp:
      "I can help you reschedule. What's your current appointment date, and when would you prefer instead?",
    businessHours:
      '{business} is open Monday through Friday from 9 AM to 5 PM. We are closed on weekends. Is there anything else I can help you with?',
    locationInfo:
      '{business} is located at {address}. Free parking is available. Would you like any other information?',
    pricingHelp:
      'I can help with pricing information. What service are you interested in learning about?',
    generalHelp:
      'Hello! I can help you schedule an appointment, provide information about our hours and location, or connect you with a team member. What would you like to do?',
    defaultResponse:
      'I heard you say: "{input}". I can help you with appointments, cancellations, business hours, or connect you with a representative. How would you like me to help?',
    speechHints:
      'appointment, booking, cancel, reschedule, hours, location, pricing, service, yes, no, help',
    bookingHints:
      'today, tomorrow, monday, tuesday, wednesday, thursday, friday, morning, afternoon, evening, 9 AM, 10 AM, 11 AM, 1 PM, 2 PM, 3 PM, 4 PM',
    noInputGoodbye: "I didn't receive any input. Goodbye.",
  },

  vapiTools: {
    checkingAvailability: 'Let me check our availability for that date...',
    bookingAppointment: "I'm booking that appointment for you now...",
    bookingSuccess: 'Your appointment has been booked successfully.',
    bookingFailed:
      "I'm sorry, I wasn't able to book that appointment. Let me try a different time.",
    cancellingAppointment: 'Let me look up and cancel that appointment...',
    transferring: "I'll transfer you to one of our team members right away.",
    searchingKnowledge: 'Let me look that up for you...',
  },

  sms: {
    appointmentConfirmation:
      'Your appointment at {business} is confirmed for {date} at {time}. Reply HELP for assistance.',
    appointmentReminder:
      'Reminder: Your appointment at {business} is {date} at {time}. Reply CANCEL to cancel.',
    appointmentCancellation:
      'Your appointment at {business} on {date} has been cancelled. Reply BOOK to reschedule.',
  },
};
