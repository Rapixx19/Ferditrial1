/**
 * VAPI Setup Script
 *
 * This script:
 * 1. Imports your Twilio phone number to VAPI
 * 2. Creates an assistant with ElevenLabs voice
 * 3. Links them together for smooth voice calls
 *
 * Run with: npx ts-node scripts/setup-vapi.ts
 */

import 'dotenv/config';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}. Set it in your .env file.`);
  }
  return value;
}

const VAPI_API_KEY = requireEnv('VAPI_API_KEY');
const TWILIO_ACCOUNT_SID = requireEnv('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = requireEnv('TWILIO_AUTH_TOKEN');
const TWILIO_PHONE_NUMBER = requireEnv('TWILIO_PHONE_NUMBER');
const WEBHOOK_BASE_URL = requireEnv('WEBHOOK_BASE_URL');
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM'; // Rachel voice default

const VAPI_BASE_URL = 'https://api.vapi.ai';

interface VapiAssistant {
  id: string;
  name: string;
}

interface VapiPhoneNumber {
  id: string;
  number: string;
}

async function vapiRequest<T = any>(endpoint: string, method: string, body?: any): Promise<T> {
  const response = await fetch(`${VAPI_BASE_URL}${endpoint}`, {
    method,
    headers: {
      'Authorization': `Bearer ${VAPI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`VAPI API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<T>;
}

async function createAssistant(): Promise<VapiAssistant> {
  console.log('Creating VAPI assistant with ElevenLabs voice...');

  const assistant = await vapiRequest<VapiAssistant>('/assistant', 'POST', {
    name: 'Lucie - Sunshine Dental Care',

    // ElevenLabs voice configuration - use '11labs' as provider
    voice: {
      provider: '11labs',
      voiceId: ELEVENLABS_VOICE_ID,
      stability: 0.5,
      similarityBoost: 0.75,
      model: 'eleven_turbo_v2_5',
    },

    // Transcription settings
    transcriber: {
      provider: 'deepgram',
      model: 'nova-2',
      language: 'en',
    },

    // AI Model
    model: {
      provider: 'openai',
      model: 'gpt-4-turbo',
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content: `You are Lucie, a friendly and professional virtual receptionist for Sunshine Dental Care.

Your responsibilities:
- Greet callers warmly and professionally
- Help customers book, reschedule, or cancel appointments
- Answer questions about services and pricing
- Provide business hours and location information
- Transfer to a human when needed

Business Information:
- Name: Sunshine Dental Care
- Services: General dentistry, cleanings, whitening, orthodontics
- Hours: Monday-Friday 9am-5pm
- Location: 123 Main Street

Guidelines:
- Be warm, friendly, and conversational
- Keep responses concise (1-2 sentences when possible)
- Confirm details before booking appointments
- If unsure, offer to transfer to a staff member

Always maintain a helpful and professional tone.`,
        },
      ],
    },

    // First message when call connects
    firstMessage: "Hello! Thank you for calling Sunshine Dental Care. I'm Lucie, your virtual assistant. How can I help you today?",

    // Server URL for webhook events
    serverUrl: `${WEBHOOK_BASE_URL}/webhooks/vapi`,

    // End call settings
    endCallMessage: "Thank you for calling Sunshine Dental Care. Have a wonderful day!",

    // Silence timeout
    silenceTimeoutSeconds: 30,
  });

  console.log(`✓ Assistant created: ${assistant.id}`);
  return assistant;
}

async function updateExistingAssistant(assistantId: string): Promise<VapiAssistant> {
  console.log(`Updating existing assistant ${assistantId} with ElevenLabs voice...`);

  const assistant = await vapiRequest<VapiAssistant>(`/assistant/${assistantId}`, 'PATCH', {
    name: 'Lucie - Sunshine Dental Care',

    // ElevenLabs voice configuration
    voice: {
      provider: '11labs',
      voiceId: ELEVENLABS_VOICE_ID,
      stability: 0.5,
      similarityBoost: 0.75,
      model: 'eleven_turbo_v2_5',
    },

    // First message
    firstMessage: "Hello! Thank you for calling Sunshine Dental Care. I'm Lucie, your virtual assistant. How can I help you today?",

    // Server URL for webhook events
    serverUrl: `${WEBHOOK_BASE_URL}/webhooks/vapi`,
  });

  console.log(`✓ Assistant updated: ${assistant.id}`);
  return assistant;
}

async function importTwilioNumber(assistantId: string): Promise<VapiPhoneNumber> {
  console.log(`Importing Twilio number ${TWILIO_PHONE_NUMBER} to VAPI...`);

  const phoneNumber = await vapiRequest<VapiPhoneNumber>('/phone-number', 'POST', {
    provider: 'twilio',
    number: TWILIO_PHONE_NUMBER,
    twilioAccountSid: TWILIO_ACCOUNT_SID,
    twilioAuthToken: TWILIO_AUTH_TOKEN,
    assistantId: assistantId,
    serverUrl: `${WEBHOOK_BASE_URL}/webhooks/vapi`,
  });

  console.log(`✓ Phone number imported: ${phoneNumber.id}`);
  return phoneNumber;
}

async function listExistingResources(): Promise<void> {
  console.log('\n--- Existing VAPI Resources ---');

  try {
    const assistants = await vapiRequest<VapiAssistant[]>('/assistant', 'GET');
    console.log(`Assistants: ${assistants.length}`);
    assistants.forEach((a) => console.log(`  - ${a.name} (${a.id})`));
  } catch (e) {
    console.log('Could not list assistants');
  }

  try {
    const phoneNumbers = await vapiRequest<VapiPhoneNumber[]>('/phone-number', 'GET');
    console.log(`Phone Numbers: ${phoneNumbers.length}`);
    phoneNumbers.forEach((p) => console.log(`  - ${p.number} (${p.id})`));
  } catch (e) {
    console.log('Could not list phone numbers');
  }
}

async function main() {
  console.log('=== VAPI Setup for Smooth ElevenLabs Voice ===\n');
  console.log(`VAPI API Key: ${VAPI_API_KEY.substring(0, 8)}...`);
  console.log(`Twilio Number: ${TWILIO_PHONE_NUMBER}`);
  console.log(`Webhook URL: ${WEBHOOK_BASE_URL}`);
  console.log(`ElevenLabs Voice: Rachel (${ELEVENLABS_VOICE_ID})\n`);

  try {
    // List existing resources
    await listExistingResources();

    // Check for existing assistant - use it if found, otherwise create new
    const existingAssistants = await vapiRequest<VapiAssistant[]>('/assistant', 'GET');
    let assistant: VapiAssistant;

    if (existingAssistants.length > 0) {
      // Update existing assistant with ElevenLabs voice
      assistant = await updateExistingAssistant(existingAssistants[0].id);
    } else {
      // Create new assistant
      assistant = await createAssistant();
    }

    // Import phone number
    const phoneNumber = await importTwilioNumber(assistant.id);

    console.log('\n=== Setup Complete! ===');
    console.log(`\nAssistant ID: ${assistant.id}`);
    console.log(`Phone Number ID: ${phoneNumber.id}`);
    console.log(`\nYou can now call ${TWILIO_PHONE_NUMBER} and hear Lucie with smooth ElevenLabs voice!`);

    console.log('\n--- Save these IDs ---');
    console.log(`Add to your database or .env:`);
    console.log(`VAPI_ASSISTANT_ID="${assistant.id}"`);
    console.log(`VAPI_PHONE_NUMBER_ID="${phoneNumber.id}"`);

  } catch (error) {
    console.error('\n❌ Setup failed:', error);
    process.exit(1);
  }
}

main();
