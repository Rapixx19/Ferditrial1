import { Translations } from '../language.types.js';

/**
 * German translations
 */
export const DE_TRANSLATIONS: Translations = {
  messages: {
    greeting: 'Hallo! Willkommen bei {business}. Wie kann ich Ihnen heute helfen?',
    greetingWithName: 'Hallo {name}! Willkommen bei {business}. Wie kann ich Ihnen heute helfen?',
    help: `{business} - Schnellbefehle:
- Schreiben Sie *BUCHEN* um einen Termin zu vereinbaren
- Schreiben Sie *STORNIEREN* um einen Termin abzusagen
- Schreiben Sie *TERMINE* um Ihre Termine anzuzeigen
- Schreiben Sie *ZEITEN* für Öffnungszeiten
- Schreiben Sie *HILFE* für dieses Menü`,
    confirmBooking: `Bitte bestätigen Sie Ihren Termin:

{business}
{date} um {time}
{service}

Antworten Sie *JA* zum Bestätigen oder *ÄNDERN* zum Bearbeiten.`,
    bookingConfirmed: `Termin Bestätigt!

{business}
{date} um {time}
{service}

Referenz: {ref}

Wir freuen uns auf Sie!`,
    bookingCancelled:
      'Ihr Termin wurde storniert. Lassen Sie uns wissen, wenn Sie einen neuen Termin vereinbaren möchten.',
    noUpcomingAppointments: 'Sie haben keine bevorstehenden Termine. Möchten Sie einen buchen?',
    escalation: 'Ich verbinde Sie mit unserem Team. Ein Mitarbeiter wird sich in Kürze melden.',
    defaultResponse:
      'Danke für Ihre Nachricht! Ich kann Ihnen helfen, einen Termin zu buchen, Ihre Buchungen zu überprüfen oder Informationen über unsere Dienstleistungen zu geben. Was möchten Sie tun?',
    askDate:
      'Welchen Tag möchten Sie buchen? (z.B. "morgen", "Montag", oder ein bestimmtes Datum wie "25. Januar")',
    askTime: 'Welche Uhrzeit passt Ihnen am besten? (z.B. "14 Uhr", "Vormittag", "Nachmittag")',
    reminderSms: 'Erinnerung: Ihr {service}-Termin bei {business} ist morgen, {date} um {time}.',
    urgentReminder:
      'ERINNERUNG: Ihr {service}-Termin bei {business} ist in weniger als 2 Stunden um {time}.',
    errorNotConfigured:
      'Entschuldigung, diese Geschäftsnummer ist nicht konfiguriert. Bitte versuchen Sie es später erneut.',
    errorNoServices:
      'Entschuldigung, derzeit sind keine Dienstleistungen verfügbar. Bitte kontaktieren Sie uns direkt.',
    errorBookingFailed:
      'Entschuldigung, bei der Erstellung Ihres Termins ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kontaktieren Sie uns direkt.',
    noPendingBooking:
      'Es gibt keine ausstehende Buchung zum Bestätigen. Möchten Sie einen Termin vereinbaren?',
    appointmentsList: 'Ihre bevorstehenden Termine bei {business}:',
    appointmentsListItem: '{date} um {time} - {service}',
    appointmentsListFooter: 'Antworten Sie *STORNIEREN* zum Absagen oder *ÄNDERN* zum Umbuchen.',
    cancelledAppointment: `Ihr Termin wurde storniert:

{date}
{service}

Möchten Sie einen neuen Termin vereinbaren?`,
    noAppointmentsToCancel: 'Sie haben keine bevorstehenden Termine zum Stornieren.',
    noAppointmentsToReschedule:
      'Sie haben keine bevorstehenden Termine zum Umbuchen. Möchten Sie einen neuen Termin buchen?',
    reschedulePrompt:
      'Natürlich! Welchen Tag und welche Uhrzeit bevorzugen Sie für Ihren neuen Termin?',
    businessHoursHeader: 'Öffnungszeiten von {business}:',
    businessHoursClosed: 'Geschlossen',
    locationInfo: '{business}\n{address}\n\nMöchten Sie eine Wegbeschreibung?',
    locationFallback: 'Bitte kontaktieren Sie {business} direkt für Standortdetails.',
    pricingHeader: 'Preise von {business}:',
    pricingFallback: 'Bitte kontaktieren Sie {business} direkt für Preisinformationen.',
    bookingFollowUp: 'Möchten Sie einen Termin buchen?',
  },

  commands: {
    confirm: [
      'ja',
      'bestätigen',
      'bestatigen',
      'buchen',
      'ok',
      'einverstanden',
      'j',
      'klar',
      'natürlich',
      'naturlich',
    ],
    cancel: ['stornieren', 'absagen', 'nein', 'vergessen', 'stopp', 'n', 'abbrechen'],
    help: ['hilfe', 'optionen', 'menü', 'menu', '?', 'befehle'],
    book: ['buchen', 'termin', 'reservieren', 'vereinbaren', 'termin machen'],
    reschedule: ['verschieben', 'ändern', 'andern', 'umbuchen', 'verlegen', 'zeit ändern'],
    status: ['status', 'termine', 'nächste', 'nachste', 'meine termine', 'buchungen'],
    hours: [
      'zeiten',
      'geöffnet',
      'geoffnet',
      'wann',
      'öffnungszeiten',
      'offnungszeiten',
      'schließt',
      'schliesst',
    ],
    prices: ['preise', 'kosten', 'wie viel', 'wieviel', 'preisliste', 'tarife'],
    location: ['standort', 'adresse', 'wo', 'wegbeschreibung', 'anfahrt', 'wie komme ich'],
    escalate: [
      'sprechen',
      'person',
      'mensch',
      'mitarbeiter',
      'berater',
      'jemanden sprechen',
      'echte person',
    ],
    emergency: ['notfall', 'dringend', 'schmerzen', 'sofort', 'umgehend'],
    greeting: ['hallo', 'guten tag', 'guten morgen', 'guten abend', 'hi', 'servus', 'grüß gott'],
  },

  days: {
    today: 'heute',
    tomorrow: 'morgen',
    weekdays: ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'],
    weekdaysShort: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  },

  months: [
    'januar',
    'februar',
    'märz',
    'april',
    'mai',
    'juni',
    'juli',
    'august',
    'september',
    'oktober',
    'november',
    'dezember',
  ],

  timeKeywords: {
    morning: 'vormittag',
    afternoon: 'nachmittag',
    evening: 'abend',
  },

  timeOfDay: {
    morning: 'Morgen',
    afternoon: 'Tag',
    evening: 'Abend',
  },

  voice: {
    greeting:
      'Guten {timeOfDay}! Danke für Ihren Anruf bei {business}. Wie kann ich Ihnen heute helfen?',
    noInput:
      'Ich habe Sie nicht verstanden. Wie kann ich Ihnen heute helfen? Sie können nach Terminen, Öffnungszeiten fragen oder mit einem Mitarbeiter sprechen.',
    errorNotConfigured:
      'Entschuldigung, diese Nummer ist derzeit nicht konfiguriert. Bitte versuchen Sie es später erneut.',
    errorCallNotFound:
      'Entschuldigung, wir können Ihren Anruf nicht finden. Bitte rufen Sie erneut an.',
    errorGeneral: 'Entschuldigung, etwas ist schief gelaufen. Bitte rufen Sie erneut an.',
    transferring: 'Ich verbinde Sie sofort mit einem Teammitglied. Bitte warten Sie.',
    bookingHelp:
      'Ich helfe Ihnen gerne einen Termin zu vereinbaren. Welcher Tag und welche Uhrzeit passt Ihnen am besten?',
    bookingDatePrompt:
      'Welcher Tag und welche Uhrzeit würde Ihnen am besten passen? Sie können zum Beispiel sagen "morgen um 14 Uhr" oder "nächsten Montag Vormittag".',
    bookingDateError:
      'Entschuldigung, ich konnte das Datum und die Uhrzeit nicht verstehen. Könnten Sie es bitte noch einmal versuchen?',
    bookingConfirmation:
      'Ich habe Ihren {service}-Termin für {date} um {time} gebucht. Sie erhalten in Kürze eine Bestätigungsnachricht. Kann ich Ihnen noch mit etwas anderem helfen?',
    cancellationHelp:
      'Ich kann Ihnen helfen, Ihren Termin zu stornieren. Können Sie mir bitte Ihr Termindatum oder Ihren Namen nennen?',
    rescheduleHelp:
      'Ich kann Ihnen beim Umbuchen helfen. Wann ist Ihr aktueller Termin und wann würden Sie stattdessen bevorzugen?',
    businessHours:
      '{business} ist Montag bis Freitag von 9 bis 17 Uhr geöffnet. Am Wochenende sind wir geschlossen. Kann ich Ihnen noch mit etwas anderem helfen?',
    locationInfo:
      '{business} befindet sich in {address}. Kostenlose Parkplätze sind verfügbar. Möchten Sie weitere Informationen?',
    pricingHelp:
      'Ich kann Ihnen bei Preisinformationen helfen. Über welche Dienstleistung möchten Sie mehr erfahren?',
    generalHelp:
      'Hallo! Ich kann Ihnen helfen, einen Termin zu vereinbaren, Informationen über Öffnungszeiten und Standort zu geben oder Sie mit einem Teammitglied zu verbinden. Was möchten Sie tun?',
    defaultResponse:
      'Ich habe gehört, dass Sie sagten: "{input}". Ich kann Ihnen bei Terminen, Stornierungen, Öffnungszeiten helfen oder Sie mit einem Mitarbeiter verbinden. Wie kann ich Ihnen helfen?',
    speechHints:
      'termin, buchen, stornieren, verschieben, zeiten, standort, preise, service, ja, nein, hilfe',
    bookingHints:
      'heute, morgen, montag, dienstag, mittwoch, donnerstag, freitag, vormittag, nachmittag, abend, 9 Uhr, 10 Uhr, 11 Uhr, 13 Uhr, 14 Uhr, 15 Uhr, 16 Uhr',
    noInputGoodbye: 'Ich habe keine Eingabe erhalten. Auf Wiederhören.',
  },

  vapiTools: {
    checkingAvailability: 'Lassen Sie mich die Verfügbarkeit für dieses Datum prüfen...',
    bookingAppointment: 'Ich buche jetzt Ihren Termin...',
    bookingSuccess: 'Ihr Termin wurde erfolgreich gebucht.',
    bookingFailed:
      'Entschuldigung, ich konnte diesen Termin nicht buchen. Lassen Sie mich eine andere Zeit versuchen.',
    cancellingAppointment: 'Lassen Sie mich diesen Termin suchen und stornieren...',
    transferring: 'Ich verbinde Sie jetzt mit einem unserer Teammitglieder.',
    searchingKnowledge: 'Lassen Sie mich das für Sie nachschlagen...',
  },

  sms: {
    appointmentConfirmation:
      'Ihr Termin bei {business} ist bestätigt für {date} um {time}. Antworten Sie HILFE für Unterstützung.',
    appointmentReminder:
      'Erinnerung: Ihr Termin bei {business} ist am {date} um {time}. Antworten Sie STORNIEREN zum Absagen.',
    appointmentCancellation:
      'Ihr Termin bei {business} am {date} wurde storniert. Antworten Sie BUCHEN zum Umbuchen.',
  },
};
