import { Translations } from '../language.types.js';

/**
 * Spanish translations
 */
export const ES_TRANSLATIONS: Translations = {
  messages: {
    greeting: '¡Hola! Bienvenido a {business}. ¿Cómo puedo ayudarte hoy?',
    greetingWithName: '¡Hola {name}! Bienvenido a {business}. ¿Cómo puedo ayudarte hoy?',
    help: `{business} - Comandos Rápidos:
- Escribe *RESERVAR* para agendar una cita
- Escribe *CANCELAR* para cancelar una cita
- Escribe *CITAS* para ver tus citas
- Escribe *HORARIO* para ver el horario
- Escribe *AYUDA* para este menú`,
    confirmBooking: `Por favor confirma tu cita:

{business}
{date} a las {time}
{service}

Responde *SÍ* para confirmar o *CAMBIAR* para modificar.`,
    bookingConfirmed: `¡Cita Confirmada!

{business}
{date} a las {time}
{service}

Referencia: {ref}

¡Te esperamos!`,
    bookingCancelled: 'Tu cita ha sido cancelada. Avísanos si deseas reprogramar.',
    noUpcomingAppointments: 'No tienes citas programadas. ¿Te gustaría reservar una?',
    escalation: 'Te conectaré con nuestro equipo. Un miembro del personal responderá pronto.',
    defaultResponse:
      '¡Gracias por contactarnos! Puedo ayudarte a reservar una cita, consultar tus reservas o darte información sobre nuestros servicios. ¿Qué te gustaría hacer?',
    askDate:
      '¿Qué día te gustaría reservar? (ej: "mañana", "lunes", o una fecha específica como "25 de enero")',
    askTime: '¿Qué hora te conviene? (ej: "2 PM", "mañana", "tarde")',
    reminderSms: 'Recordatorio: Tu cita de {service} en {business} es mañana, {date} a las {time}.',
    urgentReminder:
      'RECORDATORIO: Tu cita de {service} en {business} es en menos de 2 horas a las {time}.',
    errorNotConfigured:
      'Lo sentimos, este número de negocio no está configurado. Por favor intenta más tarde.',
    errorNoServices:
      'Lo sentimos, no hay servicios disponibles actualmente. Por favor contáctanos directamente.',
    errorBookingFailed:
      'Lo sentimos, hubo un error al crear tu cita. Por favor intenta de nuevo o contáctanos directamente.',
    noPendingBooking:
      'No hay ninguna reserva pendiente para confirmar. ¿Te gustaría agendar una cita?',
    appointmentsList: 'Tus próximas citas en {business}:',
    appointmentsListItem: '{date} a las {time} - {service}',
    appointmentsListFooter: 'Responde *CANCELAR* para cancelar o *CAMBIAR* para reprogramar.',
    cancelledAppointment: `Tu cita ha sido cancelada:

{date}
{service}

¿Te gustaría reprogramar para otro momento?`,
    noAppointmentsToCancel: 'No tienes citas próximas para cancelar.',
    noAppointmentsToReschedule:
      'No tienes citas próximas para reprogramar. ¿Te gustaría reservar una nueva?',
    reschedulePrompt: '¡Claro! ¿Qué día y hora prefieres para tu cita reprogramada?',
    businessHoursHeader: 'Horario de {business}:',
    businessHoursClosed: 'Cerrado',
    locationInfo: '{business}\n{address}\n\n¿Te gustaría indicaciones?',
    locationFallback: 'Por favor contacta a {business} directamente para detalles de ubicación.',
    pricingHeader: 'Precios de {business}:',
    pricingFallback: 'Por favor contacta a {business} directamente para información de precios.',
    bookingFollowUp: '¿Te gustaría reservar una cita?',
  },

  commands: {
    confirm: [
      'sí',
      'si',
      'confirmar',
      'reservar',
      'ok',
      'vale',
      'de acuerdo',
      's',
      'claro',
      'por supuesto',
    ],
    cancel: ['cancelar', 'no', 'olvídalo', 'olvidalo', 'parar', 'n', 'anular'],
    help: ['ayuda', 'opciones', 'menú', 'menu', '?', 'comandos'],
    book: ['reservar', 'agendar', 'cita', 'programar', 'hacer cita'],
    reschedule: ['reprogramar', 'cambiar', 'mover', 'modificar', 'cambiar hora'],
    status: ['estado', 'citas', 'próximas', 'proximas', 'mis citas', 'reservas'],
    hours: ['horario', 'abierto', 'cuándo', 'cuando', 'horarios', 'cierra'],
    prices: ['precios', 'costo', 'cuánto', 'cuanto', 'lista de precios', 'tarifas'],
    location: [
      'ubicación',
      'ubicacion',
      'dirección',
      'direccion',
      'dónde',
      'donde',
      'cómo llegar',
      'como llegar',
    ],
    escalate: [
      'hablar',
      'persona',
      'humano',
      'representante',
      'agente',
      'hablar con alguien',
      'persona real',
    ],
    emergency: ['emergencia', 'urgente', 'dolor', 'lo antes posible', 'inmediatamente'],
    greeting: [
      'hola',
      'buenos días',
      'buenos dias',
      'buenas tardes',
      'buenas noches',
      'qué tal',
      'que tal',
    ],
  },

  days: {
    today: 'hoy',
    tomorrow: 'mañana',
    weekdays: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    weekdaysShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
  },

  months: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],

  timeKeywords: {
    morning: 'mañana',
    afternoon: 'tarde',
    evening: 'noche',
  },

  timeOfDay: {
    morning: 'días',
    afternoon: 'tardes',
    evening: 'noches',
  },

  voice: {
    greeting: '¡Buenos {timeOfDay}! Gracias por llamar a {business}. ¿Cómo puedo ayudarte hoy?',
    noInput:
      'No te escuché. ¿Cómo puedo ayudarte hoy? Puedes preguntar sobre citas, horarios, o hablar con un representante.',
    errorNotConfigured:
      'Disculpa, este número no está configurado actualmente. Por favor intenta más tarde.',
    errorCallNotFound:
      'Disculpa, no podemos encontrar el registro de tu llamada. Por favor intenta llamar de nuevo.',
    errorGeneral: 'Lo siento, algo salió mal. Por favor llama de nuevo.',
    transferring: 'Te conectaré con un miembro del equipo enseguida. Por favor espera.',
    bookingHelp: 'Con gusto te ayudo a programar una cita. ¿Qué día y hora te conviene?',
    bookingDatePrompt:
      '¿Qué día y hora te funcionaría mejor? Por ejemplo, puedes decir "mañana a las 2 PM" o "el próximo lunes por la mañana".',
    bookingDateError: 'Lo siento, no pude entender esa fecha y hora. ¿Podrías intentar de nuevo?',
    bookingConfirmation:
      'He reservado tu cita de {service} para el {date} a las {time}. Recibirás un mensaje de confirmación pronto. ¿Hay algo más en lo que pueda ayudarte?',
    cancellationHelp:
      'Puedo ayudarte a cancelar tu cita. ¿Podrías proporcionarme la fecha de tu cita o tu nombre?',
    rescheduleHelp:
      'Puedo ayudarte a reprogramar. ¿Cuál es la fecha de tu cita actual y cuándo preferirías?',
    businessHours:
      '{business} está abierto de lunes a viernes de 9 AM a 5 PM. Estamos cerrados los fines de semana. ¿Hay algo más en lo que pueda ayudarte?',
    locationInfo:
      '{business} está ubicado en {address}. Hay estacionamiento gratuito disponible. ¿Deseas más información?',
    pricingHelp:
      'Puedo ayudarte con información de precios. ¿Sobre qué servicio te gustaría saber?',
    generalHelp:
      '¡Hola! Puedo ayudarte a programar una cita, darte información sobre horarios y ubicación, o conectarte con un miembro del equipo. ¿Qué te gustaría hacer?',
    defaultResponse:
      'Escuché que dijiste: "{input}". Puedo ayudarte con citas, cancelaciones, horarios, o conectarte con un representante. ¿Cómo te gustaría que te ayude?',
    speechHints:
      'cita, reservar, cancelar, reprogramar, horario, ubicación, precios, servicio, sí, no, ayuda',
    bookingHints:
      'hoy, mañana, lunes, martes, miércoles, jueves, viernes, mañana, tarde, noche, 9 AM, 10 AM, 11 AM, 1 PM, 2 PM, 3 PM, 4 PM',
    noInputGoodbye: 'No recibí ninguna respuesta. Adiós.',
  },

  vapiTools: {
    checkingAvailability: 'Permíteme verificar la disponibilidad para esa fecha...',
    bookingAppointment: 'Estoy reservando tu cita ahora...',
    bookingSuccess: 'Tu cita ha sido reservada exitosamente.',
    bookingFailed: 'Lo siento, no pude reservar esa cita. Déjame intentar con otro horario.',
    cancellingAppointment: 'Déjame buscar y cancelar esa cita...',
    transferring: 'Te transferiré con uno de nuestros miembros del equipo ahora mismo.',
    searchingKnowledge: 'Permíteme buscar esa información...',
  },

  sms: {
    appointmentConfirmation:
      'Tu cita en {business} está confirmada para el {date} a las {time}. Responde AYUDA para asistencia.',
    appointmentReminder:
      'Recordatorio: Tu cita en {business} es el {date} a las {time}. Responde CANCELAR para cancelar.',
    appointmentCancellation:
      'Tu cita en {business} el {date} ha sido cancelada. Responde RESERVAR para reprogramar.',
  },
};
