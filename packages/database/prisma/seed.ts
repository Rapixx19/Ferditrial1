/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Check if demo data should be skipped (production mode)
const SKIP_DEMO_SEED =
  process.env.SKIP_DEMO_SEED === 'true' || process.env.NODE_ENV === 'production';

async function main() {
  console.log('Seeding database...');

  if (SKIP_DEMO_SEED) {
    console.log('⚠️  Production mode detected - skipping demo data (tenants, users, appointments)');
    console.log('   Set SKIP_DEMO_SEED=false to override');
  }

  // ============================================================================
  // 1. CREATE INDUSTRIES
  // ============================================================================
  console.log('Creating industries...');

  const industries = await Promise.all([
    prisma.industry.upsert({
      where: { code: 'dental' },
      update: {},
      create: {
        name: 'Dental Practice',
        code: 'dental',
        defaultSettings: {
          businessHours: { start: '08:00', end: '17:00' },
          appointmentDuration: 30,
          reminderHours: 24,
        },
        callFlowConfig: {
          greeting: 'Thank you for calling {business_name}. How may I help you today?',
          afterHours:
            'Our office is currently closed. Our hours are Monday through Friday, 8 AM to 5 PM.',
          escalationTriggers: ['emergency', 'pain', 'bleeding', 'swelling'],
        },
        complianceRules: {
          hipaaEnabled: true,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'appointment',
          provider: 'dentist',
          service: 'procedure',
        },
      },
    }),
    prisma.industry.upsert({
      where: { code: 'medical' },
      update: {},
      create: {
        name: 'Medical Practice',
        code: 'medical',
        defaultSettings: {
          businessHours: { start: '08:00', end: '18:00' },
          appointmentDuration: 15,
          reminderHours: 24,
        },
        callFlowConfig: {
          greeting: 'Thank you for calling {business_name}. How may I assist you?',
          afterHours:
            'If this is a medical emergency, please call 911. Otherwise, please leave a message.',
          escalationTriggers: ['emergency', 'chest pain', 'difficulty breathing', 'severe'],
        },
        complianceRules: {
          hipaaEnabled: true,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'appointment',
          provider: 'doctor',
          service: 'visit',
        },
      },
    }),
    prisma.industry.upsert({
      where: { code: 'salon' },
      update: {},
      create: {
        name: 'Hair Salon / Spa',
        code: 'salon',
        defaultSettings: {
          businessHours: { start: '09:00', end: '19:00' },
          appointmentDuration: 60,
          reminderHours: 24,
        },
        callFlowConfig: {
          greeting: 'Welcome to {business_name}! How can I help you today?',
          afterHours:
            'We are currently closed. Please call back during business hours or book online.',
          escalationTriggers: ['complaint', 'manager', 'refund'],
        },
        complianceRules: {
          hipaaEnabled: false,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'appointment',
          provider: 'stylist',
          service: 'service',
        },
      },
    }),
    prisma.industry.upsert({
      where: { code: 'automotive' },
      update: {},
      create: {
        name: 'Auto Service / Repair',
        code: 'automotive',
        defaultSettings: {
          businessHours: { start: '07:00', end: '18:00' },
          appointmentDuration: 60,
          reminderHours: 24,
        },
        callFlowConfig: {
          greeting:
            'Thank you for calling {business_name}. How can we help with your vehicle today?',
          afterHours:
            'We are currently closed. Please leave a message with your name and phone number.',
          escalationTriggers: ['tow', 'emergency', 'breakdown', 'accident'],
        },
        complianceRules: {
          hipaaEnabled: false,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'appointment',
          provider: 'technician',
          service: 'service',
        },
      },
    }),
    prisma.industry.upsert({
      where: { code: 'restaurant' },
      update: {},
      create: {
        name: 'Restaurant',
        code: 'restaurant',
        defaultSettings: {
          businessHours: { start: '11:00', end: '22:00' },
          appointmentDuration: 90,
          reminderHours: 4,
        },
        callFlowConfig: {
          greeting: 'Thank you for calling {business_name}. How may I assist you?',
          afterHours: 'We are currently closed. Our hours are 11 AM to 10 PM.',
          escalationTriggers: ['complaint', 'allergy', 'food poisoning', 'manager'],
        },
        complianceRules: {
          hipaaEnabled: false,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'reservation',
          provider: 'host',
          service: 'dining',
        },
      },
    }),
    prisma.industry.upsert({
      where: { code: 'fitness' },
      update: {},
      create: {
        name: 'Fitness / Gym',
        code: 'fitness',
        defaultSettings: {
          businessHours: { start: '05:00', end: '22:00' },
          appointmentDuration: 60,
          reminderHours: 2,
        },
        callFlowConfig: {
          greeting: 'Welcome to {business_name}! How can I help you today?',
          afterHours: 'We are currently closed. Please visit our website to learn more.',
          escalationTriggers: ['cancel membership', 'injury', 'complaint', 'manager'],
        },
        complianceRules: {
          hipaaEnabled: false,
          recordingDisclosure: true,
        },
        terminology: {
          appointment: 'session',
          provider: 'trainer',
          service: 'class',
        },
      },
    }),
  ]);

  console.log(`Created ${industries.length} industries`);

  // ============================================================================
  // 2. CREATE DEMO TENANT (skipped in production)
  // ============================================================================
  if (!SKIP_DEMO_SEED) {
    console.log('Creating demo tenant...');

    const dentalIndustry = industries.find((i) => i.code === 'dental')!;

    const demoTenant = await prisma.tenant.upsert({
      where: { subdomain: 'demo-dental' },
      update: {},
      create: {
        name: 'Sunshine Dental Care',
        subdomain: 'demo-dental',
        industryId: dentalIndustry.id,
        subscriptionTier: 'professional',
        phoneNumber: '+13292012497', // Your Twilio number
        settings: {
          businessName: 'Sunshine Dental Care',
          timezone: 'America/New_York',
          businessHours: {
            monday: { open: '08:00', close: '17:00' },
            tuesday: { open: '08:00', close: '17:00' },
            wednesday: { open: '08:00', close: '17:00' },
            thursday: { open: '08:00', close: '17:00' },
            friday: { open: '08:00', close: '15:00' },
            saturday: { open: null, close: null },
            sunday: { open: null, close: null },
          },
          voiceSettings: {
            voiceId: 'XrExE9yKIg1WjnnlVkGX', // Matilda
            greeting: 'Thank you for calling Sunshine Dental Care. How may I help you today?',
          },
          features: {
            voiceAI: true,
            sms: true,
            whatsapp: false,
            crmSync: false,
          },
        },
      },
    });

    console.log(`Created tenant: ${demoTenant.name}`);

    // ============================================================================
    // 3. CREATE DEMO LOCATION
    // ============================================================================
    console.log('Creating demo location...');

    const demoLocation = await prisma.location.upsert({
      where: { phoneNumber: '+13292012497' },
      update: {},
      create: {
        tenantId: demoTenant.id,
        name: 'Main Office',
        address: '123 Sunshine Boulevard, Miami, FL 33101',
        phoneNumber: '+13292012497',
        timezone: 'America/New_York',
        settings: {
          parkingInfo: 'Free parking available in the back lot',
          specialInstructions: 'Enter through the main entrance on Sunshine Boulevard',
        },
      },
    });

    console.log(`Created location: ${demoLocation.name}`);

    // ============================================================================
    // 4. CREATE DEMO USERS
    // ============================================================================
    console.log('Creating demo users...');

    // Password hash for demo users (using bcrypt, password: SecureDemo2024$)
    const demoPasswordHash = await bcrypt.hash('SecureDemo2024$', 12);

    await prisma.user.upsert({
      where: { email: 'admin@vecterai.com' },
      update: { passwordHash: demoPasswordHash },
      create: {
        email: 'admin@vecterai.com',
        passwordHash: demoPasswordHash,
        role: 'platform_admin',
        name: 'Platform Admin',
      },
    });

    const businessOwner = await prisma.user.upsert({
      where: { email: 'owner@sunshinedental.com' },
      update: { passwordHash: demoPasswordHash },
      create: {
        email: 'owner@sunshinedental.com',
        passwordHash: demoPasswordHash,
        role: 'business_owner',
        tenantId: demoTenant.id,
        name: 'Dr. Sarah Johnson',
      },
    });

    await prisma.user.upsert({
      where: { email: 'receptionist@sunshinedental.com' },
      update: { passwordHash: demoPasswordHash },
      create: {
        email: 'receptionist@sunshinedental.com',
        passwordHash: demoPasswordHash,
        role: 'business_staff',
        tenantId: demoTenant.id,
        name: 'Maria Garcia',
      },
    });

    console.log(`Created ${3} users`);

    // ============================================================================
    // 5. CREATE DEMO STAFF
    // ============================================================================
    console.log('Creating demo staff...');

    // Clean up existing staff for idempotent seeding (staff 2 & 3 have no userId for upsert)
    await prisma.staff.deleteMany({
      where: { tenantId: demoTenant.id, userId: null },
    });

    const staff = await Promise.all([
      prisma.staff.upsert({
        where: { userId: businessOwner.id },
        update: {},
        create: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          userId: businessOwner.id,
          name: 'Dr. Sarah Johnson',
          role: 'Dentist',
          email: 'owner@sunshinedental.com',
          phone: '+13051234567',
          specialties: ['General Dentistry', 'Cosmetic Dentistry', 'Orthodontics'],
          availabilityRules: {
            monday: { start: '08:00', end: '17:00' },
            tuesday: { start: '08:00', end: '17:00' },
            wednesday: { start: '08:00', end: '17:00' },
            thursday: { start: '08:00', end: '17:00' },
            friday: { start: '08:00', end: '15:00' },
          },
        },
      }),
      prisma.staff.create({
        data: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          name: 'Dr. Michael Chen',
          role: 'Dentist',
          email: 'mchen@sunshinedental.com',
          phone: '+13051234568',
          specialties: ['Oral Surgery', 'Implants'],
          availabilityRules: {
            monday: { start: '09:00', end: '18:00' },
            tuesday: { start: '09:00', end: '18:00' },
            wednesday: null,
            thursday: { start: '09:00', end: '18:00' },
            friday: { start: '09:00', end: '15:00' },
          },
        },
      }),
      prisma.staff.create({
        data: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          name: 'Lisa Thompson',
          role: 'Dental Hygienist',
          email: 'lthompson@sunshinedental.com',
          phone: '+13051234569',
          specialties: ['Cleaning', 'Preventive Care'],
          availabilityRules: {
            monday: { start: '08:00', end: '17:00' },
            tuesday: { start: '08:00', end: '17:00' },
            wednesday: { start: '08:00', end: '17:00' },
            thursday: { start: '08:00', end: '17:00' },
            friday: { start: '08:00', end: '15:00' },
          },
        },
      }),
    ]);

    console.log(`Created ${staff.length} staff members`);

    // ============================================================================
    // 6. CREATE DEMO SERVICES
    // ============================================================================
    console.log('Creating demo services...');

    const services = await Promise.all([
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Regular Checkup',
          description: 'Comprehensive dental examination and cleaning',
          durationMinutes: 30,
          price: 75.0,
          category: 'Preventive',
          requiresStaff: true,
          bufferAfterMinutes: 10,
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Deep Cleaning',
          description: 'Thorough cleaning below the gumline',
          durationMinutes: 60,
          price: 200.0,
          category: 'Preventive',
          requiresStaff: true,
          bufferAfterMinutes: 15,
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Tooth Filling',
          description: 'Cavity filling with composite material',
          durationMinutes: 45,
          price: 150.0,
          category: 'Restorative',
          requiresStaff: true,
          bufferAfterMinutes: 10,
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Teeth Whitening',
          description: 'Professional teeth whitening treatment',
          durationMinutes: 90,
          price: 350.0,
          category: 'Cosmetic',
          requiresStaff: true,
          bufferBeforeMinutes: 10,
          bufferAfterMinutes: 10,
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Emergency Visit',
          description: 'Urgent dental care for pain or injury',
          durationMinutes: 30,
          price: 125.0,
          category: 'Emergency',
          requiresStaff: true,
          metadata: { priority: 'high', sameDay: true },
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Root Canal',
          description: 'Root canal treatment',
          durationMinutes: 90,
          price: 800.0,
          category: 'Restorative',
          requiresStaff: true,
          bufferAfterMinutes: 15,
        },
      }),
      prisma.service.create({
        data: {
          tenantId: demoTenant.id,
          name: 'Crown Placement',
          description: 'Dental crown fitting and placement',
          durationMinutes: 60,
          price: 950.0,
          category: 'Restorative',
          requiresStaff: true,
        },
      }),
    ]);

    console.log(`Created ${services.length} services`);

    // ============================================================================
    // 7. CREATE DEMO CUSTOMERS
    // ============================================================================
    console.log('Creating demo customers...');

    // Delete existing customers first to ensure clean state
    await prisma.customer.deleteMany({ where: { tenantId: demoTenant.id } });

    // Use createMany for atomic batch insert
    await prisma.customer.createMany({
      data: [
        {
          tenantId: demoTenant.id,
          phone: '+13055551001',
          email: 'john.smith@email.com',
          name: 'John Smith',
          languagePreference: 'en',
          preferences: { reminderChannel: 'sms' },
          tags: ['new-patient'],
        },
        {
          tenantId: demoTenant.id,
          phone: '+13055551002',
          email: 'maria.rodriguez@email.com',
          name: 'Maria Rodriguez',
          languagePreference: 'es',
          preferences: { reminderChannel: 'sms' },
          tags: ['regular'],
          vip: true,
        },
        {
          tenantId: demoTenant.id,
          phone: '+13055551003',
          email: 'david.wilson@email.com',
          name: 'David Wilson',
          languagePreference: 'en',
          preferences: { reminderChannel: 'email' },
          tags: ['regular', 'insurance-verified'],
        },
        {
          tenantId: demoTenant.id,
          phone: '+13055551004',
          email: 'emily.chen@email.com',
          name: 'Emily Chen',
          languagePreference: 'en',
          preferences: { reminderChannel: 'sms' },
          tags: ['new-patient'],
        },
        {
          tenantId: demoTenant.id,
          phone: '+13055551005',
          email: 'robert.johnson@email.com',
          name: 'Robert Johnson',
          languagePreference: 'en',
          preferences: { reminderChannel: 'sms' },
          tags: ['regular'],
        },
      ],
      skipDuplicates: true,
    });

    // Fetch customers for use in appointments
    const customers = await prisma.customer.findMany({
      where: { tenantId: demoTenant.id },
      select: { id: true, phone: true, name: true },
    });

    console.log(`Created ${customers.length} customers`);

    // ============================================================================
    // 8. CREATE DEMO APPOINTMENTS (Future)
    // ============================================================================
    console.log('Creating demo appointments...');

    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);

    const dayAfter = new Date(now);
    dayAfter.setDate(dayAfter.getDate() + 2);
    dayAfter.setHours(10, 0, 0, 0);

    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(14, 0, 0, 0);

    const appointments = await Promise.all([
      prisma.appointment.create({
        data: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          customerId: customers[0].id,
          serviceId: services[0].id, // Regular Checkup
          staffId: staff[2].id, // Hygienist
          startTime: tomorrow,
          endTime: new Date(tomorrow.getTime() + 30 * 60000),
          status: 'scheduled',
          confirmationStatus: 'pending',
          notes: 'First visit - new patient paperwork required',
        },
      }),
      prisma.appointment.create({
        data: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          customerId: customers[1].id,
          serviceId: services[3].id, // Teeth Whitening
          staffId: staff[0].id, // Dr. Johnson
          startTime: dayAfter,
          endTime: new Date(dayAfter.getTime() + 90 * 60000),
          status: 'confirmed',
          confirmationStatus: 'confirmed',
          notes: 'VIP customer - preferred afternoon slots',
        },
      }),
      prisma.appointment.create({
        data: {
          tenantId: demoTenant.id,
          locationId: demoLocation.id,
          customerId: customers[2].id,
          serviceId: services[2].id, // Tooth Filling
          staffId: staff[0].id, // Dr. Johnson
          startTime: nextWeek,
          endTime: new Date(nextWeek.getTime() + 45 * 60000),
          status: 'scheduled',
          confirmationStatus: 'pending',
        },
      }),
    ]);

    console.log(`Created ${appointments.length} appointments`);

    // ============================================================================
    // 9. CREATE DEMO KNOWLEDGE DOCUMENTS
    // ============================================================================
    console.log('Creating demo knowledge documents...');

    const knowledgeDocs = await Promise.all([
      prisma.knowledgeDocument.create({
        data: {
          tenantId: demoTenant.id,
          title: 'Office Hours & Location',
          type: 'faq',
          extractedText: `
Office Hours:
- Monday to Thursday: 8:00 AM - 5:00 PM
- Friday: 8:00 AM - 3:00 PM
- Saturday & Sunday: Closed

Location:
123 Sunshine Boulevard, Miami, FL 33101

Parking:
Free parking is available in the back lot.

How to find us:
We are located on the corner of Sunshine Boulevard and Palm Street, next to the Chase Bank.
        `.trim(),
          terminology: {
            keywords: ['hours', 'location', 'address', 'parking', 'directions'],
          },
        },
      }),
      prisma.knowledgeDocument.create({
        data: {
          tenantId: demoTenant.id,
          title: 'Insurance & Payment',
          type: 'faq',
          extractedText: `
Accepted Insurance Providers:
- Delta Dental
- Cigna
- Aetna
- MetLife
- United Healthcare
- BlueCross BlueShield

Payment Options:
- Cash
- Credit/Debit Cards (Visa, MasterCard, American Express)
- Payment Plans available for treatments over $500
- CareCredit accepted

New patients should bring their insurance card to their first appointment.
        `.trim(),
          terminology: {
            keywords: ['insurance', 'payment', 'cost', 'price', 'pay'],
          },
        },
      }),
      prisma.knowledgeDocument.create({
        data: {
          tenantId: demoTenant.id,
          title: 'Emergency Procedures',
          type: 'policy',
          extractedText: `
Dental Emergency Protocol:

For dental emergencies during office hours, call our main number and select the emergency option.

Common dental emergencies we handle:
- Severe toothache
- Knocked out tooth
- Broken or chipped tooth
- Lost filling or crown
- Abscess or swelling
- Bleeding that won't stop

After-hours emergencies:
If you have a dental emergency outside of office hours, please call our emergency line at 305-555-9999.

For life-threatening emergencies, please call 911 immediately.
        `.trim(),
          terminology: {
            keywords: ['emergency', 'pain', 'urgent', 'bleeding', 'swelling'],
          },
        },
      }),
      prisma.knowledgeDocument.create({
        data: {
          tenantId: demoTenant.id,
          title: 'Services & Pricing',
          type: 'faq',
          extractedText: `
Our Services:

Preventive Care:
- Regular Checkup & Cleaning: $75
- Deep Cleaning: $200

Restorative:
- Tooth Filling: $150
- Root Canal: $800
- Crown Placement: $950

Cosmetic:
- Teeth Whitening: $350

Emergency:
- Emergency Visit: $125

All prices are before insurance. Your actual cost may be lower depending on your coverage.
        `.trim(),
          terminology: {
            keywords: ['service', 'price', 'cost', 'treatment', 'procedure'],
          },
        },
      }),
    ]);

    console.log(`Created ${knowledgeDocs.length} knowledge documents`);

    // ============================================================================
    // 10. CREATE CUSTOMER CONTEXTS
    // ============================================================================
    console.log('Creating customer contexts...');

    await Promise.all(
      customers.map((customer) =>
        prisma.customerContext.upsert({
          where: { customerId: customer.id },
          update: {},
          create: {
            tenantId: demoTenant.id,
            customerId: customer.id,
            totalCalls: Math.floor(Math.random() * 5),
            totalMessages: Math.floor(Math.random() * 10),
            totalBookings: Math.floor(Math.random() * 3),
            reminderPreferences: { sms: true, email: true },
          },
        }),
      ),
    );

    console.log(`Created ${customers.length} customer contexts`);
  } // End of SKIP_DEMO_SEED block

  // ============================================================================
  // 11. SEED PHONE NUMBER POOL (only in development)
  // ============================================================================
  if (!SKIP_DEMO_SEED) {
    console.log('Seeding phone number pool...');

    const phonePoolEntries = await Promise.all([
      prisma.phoneNumberPool.upsert({
        where: { phoneNumber: '+13292012497' },
        update: {},
        create: {
          phoneNumber: '+13292012497',
          type: 'voice',
          status: 'assigned',
          provider: 'twilio',
          country: 'US',
          capabilities: { voice: true, sms: true },
          currentTenantId: demoTenant.id,
          assignedAt: new Date(),
        },
      }),
      prisma.phoneNumberPool.upsert({
        where: { phoneNumber: '+13292012498' },
        update: {},
        create: {
          phoneNumber: '+13292012498',
          type: 'voice',
          status: 'available',
          provider: 'twilio',
          country: 'US',
          capabilities: { voice: true, sms: true },
        },
      }),
      prisma.phoneNumberPool.upsert({
        where: { phoneNumber: '+13292012499' },
        update: {},
        create: {
          phoneNumber: '+13292012499',
          type: 'voice',
          status: 'available',
          provider: 'twilio',
          country: 'US',
          capabilities: { voice: true, sms: true },
        },
      }),
    ]);

    console.log(
      `Created ${phonePoolEntries.length} phone number pool entries (1 assigned, 2 available)`,
    );
  } // End of phone number pool block

  // ============================================================================
  // 12. SEED CUSTOM BUSINESS INDUSTRY (for onboarding fallback) - ALWAYS SEEDED
  // ============================================================================
  console.log('Seeding custom_business industry...');

  await prisma.industry.upsert({
    where: { code: 'custom_business' },
    update: {},
    create: {
      name: 'Custom Business',
      code: 'custom_business',
      defaultSettings: {
        greeting:
          "Thank you for calling! I'm Lucie, your virtual assistant. How can I help you today?",
        voiceSettings: {
          voiceId: 'XrExE9yKIg1WjnnlVkGX',
          greeting: 'Thank you for calling! How can I help you today?',
        },
      },
      callFlowConfig: {
        allowBooking: true,
        allowCancellation: true,
        allowRescheduling: true,
      },
      complianceRules: {
        rules: [
          'Always be polite and professional',
          'Confirm important details before booking appointments',
          'Transfer to a human when uncertain or when the customer asks',
          'Do not make promises about pricing without verification',
        ],
      },
      terminology: {},
    },
  });

  console.log('Created custom_business industry');

  // ============================================================================
  // 13. SEED TOKEN GOVERNANCE TIERS
  // ============================================================================
  console.log('Seeding token governance tiers...');

  const tokenTiers = await Promise.all([
    prisma.tokenTier.upsert({
      where: { name: 'Starter' },
      update: {},
      create: {
        name: 'Starter',
        description: 'Basic tier for small businesses. Suitable for low-volume AI usage.',
        monthlyTokenLimit: 500_000,
        perInteractionCap: 4_000,
        allowedModels: ['gpt-4o-mini', 'claude-3-haiku'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        active: true,
      },
    }),
    prisma.tokenTier.upsert({
      where: { name: 'Professional' },
      update: {},
      create: {
        name: 'Professional',
        description: 'Professional tier for growing businesses. Higher limits and model access.',
        monthlyTokenLimit: 2_000_000,
        perInteractionCap: 8_000,
        allowedModels: ['gpt-4o-mini', 'gpt-4o', 'claude-3-haiku', 'claude-3-sonnet'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        active: true,
      },
    }),
    prisma.tokenTier.upsert({
      where: { name: 'Business' },
      update: {},
      create: {
        name: 'Business',
        description: 'Business tier for high-volume operations. Premium model access.',
        monthlyTokenLimit: 10_000_000,
        perInteractionCap: 16_000,
        allowedModels: [
          'gpt-4o-mini',
          'gpt-4o',
          'claude-3-haiku',
          'claude-3-sonnet',
          'claude-3-opus',
        ],
        enforcementMode: 'soft',
        alertThresholds: [80, 90, 95],
        active: true,
      },
    }),
    prisma.tokenTier.upsert({
      where: { name: 'Enterprise' },
      update: {},
      create: {
        name: 'Enterprise',
        description: 'Unlimited tier for enterprise clients. All models, no restrictions.',
        monthlyTokenLimit: -1,
        perInteractionCap: 32_000,
        allowedModels: [],
        enforcementMode: 'soft',
        alertThresholds: [],
        active: true,
      },
    }),
  ]);

  console.log(`Created ${tokenTiers.length} token governance tiers`);

  console.log('\n✅ Database seeding completed successfully!\n');

  if (SKIP_DEMO_SEED) {
    console.log('Production seed completed:');
    console.log('  ✓ Industries');
    console.log('  ✓ Token governance tiers');
    console.log('  ✗ Demo data skipped (tenants, users, appointments)');
  } else {
    console.log('Development seed completed with demo data:');
    console.log('Demo Credentials:');
    console.log('  Platform Admin: admin@vecterai.com / SecureDemo2024$');
    console.log('  Business Owner: owner@sunshinedental.com / SecureDemo2024$');
    console.log('  Staff: receptionist@sunshinedental.com / SecureDemo2024$');
  }
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
