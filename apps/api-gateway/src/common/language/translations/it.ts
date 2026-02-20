import { Translations } from '../language.types.js';

/**
 * Italian translations
 */
export const IT_TRANSLATIONS: Translations = {
  messages: {
    greeting: 'Ciao! Benvenuto da {business}. Come posso aiutarti oggi?',
    greetingWithName: 'Ciao {name}! Benvenuto da {business}. Come posso aiutarti oggi?',
    help: `{business} - Comandi Rapidi:
- Scrivi *PRENOTA* per fissare un appuntamento
- Scrivi *ANNULLA* per cancellare un appuntamento
- Scrivi *APPUNTAMENTI* per vedere i tuoi appuntamenti
- Scrivi *ORARI* per gli orari di apertura
- Scrivi *AIUTO* per questo menu`,
    confirmBooking: `Per favore conferma il tuo appuntamento:

{business}
{date} alle {time}
{service}

Rispondi *SI* per confermare o *MODIFICA* per cambiare.`,
    bookingConfirmed: `Appuntamento Confermato!

{business}
{date} alle {time}
{service}

Riferimento: {ref}

Ti aspettiamo!`,
    bookingCancelled: 'Il tuo appuntamento è stato cancellato. Facci sapere se desideri riprogrammare.',
    noUpcomingAppointments: 'Non hai appuntamenti in programma. Vuoi prenotarne uno?',
    escalation: 'Ti metto in contatto con il nostro team. Un membro dello staff ti risponderà a breve.',
    defaultResponse:
      'Grazie per averci contattato! Posso aiutarti a prenotare un appuntamento, verificare le tue prenotazioni o darti informazioni sui nostri servizi. Cosa vorresti fare?',
    askDate:
      'Che giorno vorresti prenotare? (es: "domani", "lunedì", o una data specifica come "25 gennaio")',
    askTime: 'Che orario ti va bene? (es: "14:00", "mattina", "pomeriggio")',
    reminderSms: 'Promemoria: Il tuo appuntamento {service} da {business} è domani, {date} alle {time}.',
    urgentReminder:
      'PROMEMORIA: Il tuo appuntamento {service} da {business} è tra meno di 2 ore alle {time}.',
    errorNotConfigured:
      'Ci scusiamo, questo numero di attività non è configurato. Per favore riprova più tardi.',
    errorNoServices:
      'Ci scusiamo, non ci sono servizi disponibili al momento. Per favore contattaci direttamente.',
    errorBookingFailed:
      'Ci scusiamo, si è verificato un errore nella creazione del tuo appuntamento. Per favore riprova o contattaci direttamente.',
    noPendingBooking:
      'Non ci sono prenotazioni in sospeso da confermare. Vorresti fissare un appuntamento?',
    appointmentsList: 'I tuoi prossimi appuntamenti da {business}:',
    appointmentsListItem: '{date} alle {time} - {service}',
    appointmentsListFooter: 'Rispondi *ANNULLA* per cancellare o *MODIFICA* per riprogrammare.',
    cancelledAppointment: `Il tuo appuntamento è stato cancellato:

{date}
{service}

Vorresti riprogrammare per un altro momento?`,
    noAppointmentsToCancel: 'Non hai appuntamenti in programma da cancellare.',
    noAppointmentsToReschedule:
      'Non hai appuntamenti in programma da riprogrammare. Vorresti prenotarne uno nuovo?',
    reschedulePrompt: 'Certo! Quale giorno e orario preferisci per il tuo nuovo appuntamento?',
    businessHoursHeader: 'Orari di apertura di {business}:',
    businessHoursClosed: 'Chiuso',
    locationInfo: '{business}\n{address}\n\nVuoi le indicazioni?',
    locationFallback: 'Per favore contatta {business} direttamente per i dettagli sulla posizione.',
    pricingHeader: 'Prezzi di {business}:',
    pricingFallback: 'Per favore contatta {business} direttamente per informazioni sui prezzi.',
    bookingFollowUp: 'Vorresti prenotare un appuntamento?',
  },

  commands: {
    confirm: [
      'sì',
      'si',
      'conferma',
      'prenota',
      'ok',
      'va bene',
      "d'accordo",
      's',
      'certo',
      'certamente',
    ],
    cancel: ['annulla', 'cancella', 'no', 'lascia perdere', 'stop', 'n', 'disdici'],
    help: ['aiuto', 'opzioni', 'menu', '?', 'comandi'],
    book: ['prenota', 'prenotare', 'appuntamento', 'fissare', 'prendere appuntamento'],
    reschedule: ['riprogramma', 'cambia', 'sposta', 'modifica', 'cambiare orario'],
    status: ['stato', 'appuntamenti', 'prossimi', 'miei appuntamenti', 'prenotazioni'],
    hours: ['orari', 'aperto', 'quando', 'orario apertura', 'chiude'],
    prices: ['prezzi', 'costo', 'quanto', 'listino prezzi', 'tariffe'],
    location: ['posizione', 'indirizzo', 'dove', 'come arrivare', 'indicazioni'],
    escalate: [
      'parlare',
      'persona',
      'umano',
      'operatore',
      'assistente',
      'parlare con qualcuno',
      'persona reale',
    ],
    emergency: ['emergenza', 'urgente', 'dolore', 'il prima possibile', 'subito'],
    greeting: ['ciao', 'buongiorno', 'buonasera', 'salve', 'buondì'],
  },

  days: {
    today: 'oggi',
    tomorrow: 'domani',
    weekdays: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
    weekdaysShort: ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'],
  },

  months: [
    'gennaio',
    'febbraio',
    'marzo',
    'aprile',
    'maggio',
    'giugno',
    'luglio',
    'agosto',
    'settembre',
    'ottobre',
    'novembre',
    'dicembre',
  ],

  timeKeywords: {
    morning: 'mattina',
    afternoon: 'pomeriggio',
    evening: 'sera',
  },

  timeOfDay: {
    morning: 'giorno',
    afternoon: 'pomeriggio',
    evening: 'sera',
  },

  voice: {
    greeting: 'Buon{timeOfDay}! Grazie per aver chiamato {business}. Come posso aiutarti oggi?',
    noInput:
      'Non ti ho sentito. Come posso aiutarti oggi? Puoi chiedere informazioni su appuntamenti, orari, o parlare con un operatore.',
    errorNotConfigured:
      'Ci scusiamo, questo numero non è configurato al momento. Per favore riprova più tardi.',
    errorCallNotFound:
      'Ci scusiamo, non riusciamo a trovare il registro della tua chiamata. Per favore richiama.',
    errorGeneral: 'Mi dispiace, qualcosa è andato storto. Per favore richiama.',
    transferring: 'Ti metto in contatto con un membro del team subito. Per favore attendi.',
    bookingHelp:
      'Sarò felice di aiutarti a fissare un appuntamento. Quale giorno e orario ti vanno bene?',
    bookingDatePrompt:
      'Quale giorno e orario ti andrebbero meglio? Ad esempio, puoi dire "domani alle 14" o "lunedì prossimo mattina".',
    bookingDateError: 'Mi dispiace, non ho capito la data e l\'orario. Potresti ripetere per favore?',
    bookingConfirmation:
      'Ho prenotato il tuo appuntamento {service} per il {date} alle {time}. Riceverai presto un messaggio di conferma. Posso aiutarti con altro?',
    cancellationHelp:
      'Posso aiutarti a cancellare il tuo appuntamento. Potresti dirmi la data del tuo appuntamento o il tuo nome?',
    rescheduleHelp:
      'Posso aiutarti a riprogrammare. Quando è il tuo appuntamento attuale e quando vorresti spostarlo?',
    businessHours:
      '{business} è aperto dal lunedì al venerdì dalle 9 alle 17. Siamo chiusi nei weekend. Posso aiutarti con altro?',
    locationInfo:
      '{business} si trova in {address}. È disponibile parcheggio gratuito. Vuoi altre informazioni?',
    pricingHelp: 'Posso aiutarti con informazioni sui prezzi. Di quale servizio vorresti sapere?',
    generalHelp:
      'Ciao! Posso aiutarti a fissare un appuntamento, darti informazioni su orari e posizione, o metterti in contatto con un membro del team. Cosa vorresti fare?',
    defaultResponse:
      'Ho sentito che hai detto: "{input}". Posso aiutarti con appuntamenti, cancellazioni, orari, o metterti in contatto con un operatore. Come posso aiutarti?',
    speechHints:
      'appuntamento, prenota, annulla, riprogramma, orario, posizione, prezzi, servizio, sì, no, aiuto',
    bookingHints:
      'oggi, domani, lunedì, martedì, mercoledì, giovedì, venerdì, mattina, pomeriggio, sera, 9, 10, 11, 13, 14, 15, 16',
    noInputGoodbye: 'Non ho ricevuto nessuna risposta. Arrivederci.',
  },

  vapiTools: {
    checkingAvailability: 'Lasciami verificare la disponibilità per quella data...',
    bookingAppointment: 'Sto prenotando il tuo appuntamento ora...',
    bookingSuccess: 'Il tuo appuntamento è stato prenotato con successo.',
    bookingFailed: 'Mi dispiace, non sono riuscito a prenotare quell\'appuntamento. Provo con un altro orario.',
    cancellingAppointment: 'Lasciami cercare e cancellare quell\'appuntamento...',
    transferring: 'Ti trasferisco ora a uno dei membri del nostro team.',
    searchingKnowledge: 'Lasciami cercare questa informazione...',
  },

  sms: {
    appointmentConfirmation:
      'Il tuo appuntamento da {business} è confermato per il {date} alle {time}. Rispondi AIUTO per assistenza.',
    appointmentReminder:
      'Promemoria: Il tuo appuntamento da {business} è il {date} alle {time}. Rispondi ANNULLA per cancellare.',
    appointmentCancellation:
      'Il tuo appuntamento da {business} il {date} è stato cancellato. Rispondi PRENOTA per riprogrammare.',
  },
};
