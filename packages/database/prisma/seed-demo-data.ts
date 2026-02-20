/* eslint-disable no-console */
import { PrismaClient, Prisma } from '@prisma/client';

if (process.env.NODE_ENV === 'production') {
  console.error('ERROR: seed-demo-data cannot run in production');
  process.exit(1);
}

const prisma = new PrismaClient();

// ============================================================================
// DEMO DATA CONFIGURATION
// ============================================================================

const DEMO_TENANT = {
  name: "Bella's Hair Studio",
  subdomain: 'bellas-hair-studio',
  email: 'info@bellashair.demo',
  phone: '+1555123456',
  industry: 'hair_salon',
  timezone: 'America/New_York',
  settings: {
    voiceSettings: {
      voiceId: 'XrExE9yKIg1WjnnlVkGX',
      greeting: "Thank you for calling Bella's Hair Studio! I'm Lucie. How can I help you today?",
      systemPrompt: "You are Lucie, a friendly AI receptionist for Bella's Hair Studio.",
    },
    businessHours: {
      monday: { open: '09:00', close: '18:00' },
      tuesday: { open: '09:00', close: '18:00' },
      wednesday: { open: '09:00', close: '18:00' },
      thursday: { open: '09:00', close: '20:00' },
      friday: { open: '09:00', close: '18:00' },
      saturday: { open: '10:00', close: '16:00' },
      sunday: null, // closed
    },
    appointmentReminders: {
      enabled: true,
      sendAt: 24, // hours before
      channels: ['sms', 'email'],
    },
  },
};

const DEMO_STAFF = [
  {
    name: 'Bella Martinez',
    email: 'bella@bellashair.demo',
    role: 'owner',
    specialty: 'Color Specialist',
  },
  {
    name: 'Sarah Johnson',
    email: 'sarah@bellashair.demo',
    role: 'stylist',
    specialty: 'Cuts & Styling',
  },
  { name: 'Mike Chen', email: 'mike@bellashair.demo', role: 'stylist', specialty: "Men's Cuts" },
  { name: 'Emily Davis', email: 'emily@bellashair.demo', role: 'stylist', specialty: 'Extensions' },
];

const DEMO_SERVICES = [
  {
    name: "Women's Haircut",
    description: 'Includes wash, cut, and style',
    durationMinutes: 45,
    price: 55,
  },
  {
    name: "Men's Haircut",
    description: 'Classic or modern styles',
    durationMinutes: 30,
    price: 35,
  },
  { name: 'Kids Haircut', description: 'For children under 12', durationMinutes: 20, price: 25 },
  {
    name: 'Blowout',
    description: 'Wash and professional blow dry',
    durationMinutes: 30,
    price: 40,
  },
  {
    name: 'Single Process Color',
    description: 'Full head color application',
    durationMinutes: 90,
    price: 85,
  },
  {
    name: 'Highlights (Partial)',
    description: 'Face-framing highlights',
    durationMinutes: 90,
    price: 110,
  },
  {
    name: 'Highlights (Full)',
    description: 'Full head highlights or balayage',
    durationMinutes: 150,
    price: 175,
  },
  {
    name: 'Keratin Treatment',
    description: 'Smoothing treatment for frizzy hair',
    durationMinutes: 180,
    price: 250,
  },
  {
    name: 'Deep Conditioning',
    description: 'Intensive hair treatment',
    durationMinutes: 30,
    price: 35,
  },
  {
    name: 'Updo / Special Occasion',
    description: 'Formal styling for events',
    durationMinutes: 60,
    price: 75,
  },
];

const DEMO_CUSTOMERS = [
  { name: 'Jennifer Wilson', email: 'jennifer.wilson@demo.com', phone: '+15551001001' },
  { name: 'Amanda Thompson', email: 'amanda.t@demo.com', phone: '+15551001002' },
  { name: 'Michelle Garcia', email: 'michelle.g@demo.com', phone: '+15551001003' },
  { name: 'Jessica Brown', email: 'jessica.b@demo.com', phone: '+15551001004' },
  { name: 'Ashley Martinez', email: 'ashley.m@demo.com', phone: '+15551001005' },
  { name: 'David Lee', email: 'david.lee@demo.com', phone: '+15551001006' },
  { name: 'Robert Smith', email: 'robert.s@demo.com', phone: '+15551001007' },
  { name: 'Emily Johnson', email: 'emily.j@demo.com', phone: '+15551001008' },
  { name: 'Sarah Williams', email: 'sarah.w@demo.com', phone: '+15551001009' },
  { name: 'Chris Davis', email: 'chris.d@demo.com', phone: '+15551001010' },
  { name: 'Lauren Taylor', email: 'lauren.t@demo.com', phone: '+15551001011' },
  { name: 'Nicole Anderson', email: 'nicole.a@demo.com', phone: '+15551001012' },
  { name: 'Megan Thomas', email: 'megan.t@demo.com', phone: '+15551001013' },
  { name: 'Stephanie Jackson', email: 'stephanie.j@demo.com', phone: '+15551001014' },
  { name: 'Rachel White', email: 'rachel.w@demo.com', phone: '+15551001015' },
];

const CALL_INTENTS = [
  'book_appointment',
  'reschedule',
  'cancel',
  'pricing_inquiry',
  'general_info',
  'hours',
];
const CALL_SENTIMENTS = ['positive', 'neutral', 'negative'];
const CALL_OUTCOMES = [
  'appointment_booked',
  'info_provided',
  'transferred',
  'voicemail',
  'callback_scheduled',
];
const APPOINTMENT_STATUSES = ['completed', 'completed', 'completed', 'cancelled', 'no_show']; // weighted towards completed

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(daysAgo: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - Math.floor(Math.random() * daysAgo));
  date.setHours(9 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 4) * 15, 0, 0);
  return date;
}

function futureDate(daysAhead: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1 + Math.floor(Math.random() * daysAhead));
  date.setHours(9 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 4) * 15, 0, 0);
  return date;
}

function generatePhoneNumber(): string {
  return `+1555${String(Math.floor(Math.random() * 10000000)).padStart(7, '0')}`;
}

// ============================================================================
// SEED FUNCTION
// ============================================================================

async function main() {
  console.log('🌱 Starting demo data seed...\n');

  // Get Hair Salon industry
  const industry = await prisma.industry.findUnique({
    where: { code: 'hair_salon' },
  });

  if (!industry) {
    console.error('❌ Hair Salon industry not found. Please run seed-industry-knowledge.ts first.');
    process.exit(1);
  }

  // Check if demo tenant already exists
  let tenant = await prisma.tenant.findUnique({
    where: { subdomain: DEMO_TENANT.subdomain },
  });

  if (tenant) {
    console.log('⚠️  Demo tenant already exists, cleaning up old data...');
    // Delete in correct order to avoid FK constraints
    await prisma.call.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.appointment.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.customer.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.service.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.staff.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.tenant.delete({ where: { id: tenant.id } });
    console.log('✓ Cleaned up existing demo data\n');
  }

  // Create demo tenant
  tenant = await prisma.tenant.create({
    data: {
      name: DEMO_TENANT.name,
      subdomain: DEMO_TENANT.subdomain,
      phoneNumber: DEMO_TENANT.phone,
      industryId: industry.id,
      settings: {
        ...DEMO_TENANT.settings,
        email: DEMO_TENANT.email,
        timezone: DEMO_TENANT.timezone,
      } as Prisma.InputJsonValue,
      voiceProvider: 'vapi',
      active: true,
      subscriptionTier: 'professional',
    },
  });
  console.log(`✓ Created tenant: ${tenant.name}`);

  // Create staff
  const staffRecords = await Promise.all(
    DEMO_STAFF.map((s) =>
      prisma.staff.create({
        data: {
          tenantId: tenant!.id,
          name: s.name,
          email: s.email,
          phone: generatePhoneNumber(),
          role: s.role,
          active: true,
          specialties: [s.specialty],
        },
      }),
    ),
  );
  console.log(`✓ Created ${staffRecords.length} staff members`);

  // Create services
  const serviceRecords = await Promise.all(
    DEMO_SERVICES.map((s) =>
      prisma.service.create({
        data: {
          tenantId: tenant!.id,
          name: s.name,
          description: s.description,
          durationMinutes: s.durationMinutes,
          price: new Prisma.Decimal(s.price),
          active: true,
        },
      }),
    ),
  );
  console.log(`✓ Created ${serviceRecords.length} services`);

  // Create customers with varying creation dates
  const customerRecords = await Promise.all(
    DEMO_CUSTOMERS.map((c) => {
      const daysAgo = Math.floor(Math.random() * 90); // Customers joined in last 90 days
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - daysAgo);

      return prisma.customer.create({
        data: {
          tenantId: tenant!.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          createdAt,
        },
      });
    }),
  );
  console.log(`✓ Created ${customerRecords.length} customers`);

  // Create past appointments
  const pastAppointments: Prisma.AppointmentCreateManyInput[] = [];
  for (let i = 0; i < 75; i++) {
    const customer = randomElement(customerRecords);
    const staff = randomElement(staffRecords);
    const service = randomElement(serviceRecords);
    const startTime = randomDate(60); // Past 60 days
    const endTime = new Date(startTime.getTime() + service.durationMinutes * 60000);

    pastAppointments.push({
      tenantId: tenant.id,
      customerId: customer.id,
      staffId: staff.id,
      serviceId: service.id,
      startTime,
      endTime,
      status: randomElement(APPOINTMENT_STATUSES),
      price: service.price,
      notes: Math.random() > 0.7 ? 'Regular client, knows what she wants' : null,
      createdAt: new Date(startTime.getTime() - 7 * 24 * 60 * 60 * 1000), // Created ~1 week before
    });
  }

  await prisma.appointment.createMany({ data: pastAppointments });
  console.log(`✓ Created ${pastAppointments.length} past appointments`);

  // Create future appointments
  const futureAppointments: Prisma.AppointmentCreateManyInput[] = [];
  for (let i = 0; i < 20; i++) {
    const customer = randomElement(customerRecords);
    const staff = randomElement(staffRecords);
    const service = randomElement(serviceRecords);
    const startTime = futureDate(14); // Next 14 days
    const endTime = new Date(startTime.getTime() + service.durationMinutes * 60000);

    futureAppointments.push({
      tenantId: tenant.id,
      customerId: customer.id,
      staffId: staff.id,
      serviceId: service.id,
      startTime,
      endTime,
      status: Math.random() > 0.3 ? 'confirmed' : 'scheduled',
      price: service.price,
      createdAt: new Date(), // Created recently
    });
  }

  await prisma.appointment.createMany({ data: futureAppointments });
  console.log(`✓ Created ${futureAppointments.length} future appointments`);

  // Create call history
  const calls: Prisma.CallCreateManyInput[] = [];
  for (let i = 0; i < 50; i++) {
    const customer = Math.random() > 0.3 ? randomElement(customerRecords) : null;
    const createdAt = randomDate(30); // Past 30 days
    const duration = 30 + Math.floor(Math.random() * 180); // 30-210 seconds
    const cost = (duration / 60) * 0.05; // ~$0.05 per minute

    calls.push({
      tenantId: tenant.id,
      customerId: customer?.id || null,
      phoneNumber: customer?.phone || generatePhoneNumber(),
      direction: Math.random() > 0.1 ? 'inbound' : 'outbound',
      durationSeconds: duration,
      voiceProvider: 'vapi',
      vapiCallId: `vapi_demo_${Date.now()}_${i}`,
      vapiCost: new Prisma.Decimal(cost),
      intent: randomElement(CALL_INTENTS),
      sentiment: randomElement(CALL_SENTIMENTS),
      outcome: randomElement(CALL_OUTCOMES),
      vapiSummary: `Customer called to ${randomElement(['book an appointment', 'ask about services', 'reschedule appointment', 'get pricing information'])}`,
      transcript: 'Demo transcript - AI handled the call successfully.',
      createdAt,
    });
  }

  await prisma.call.createMany({ data: calls });
  console.log(`✓ Created ${calls.length} call records`);

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('✅ Demo data seed complete!\n');
  console.log(`📊 Summary for "${tenant.name}":`);
  console.log(`   • ${staffRecords.length} staff members`);
  console.log(`   • ${serviceRecords.length} services`);
  console.log(`   • ${customerRecords.length} customers`);
  console.log(
    `   • ${pastAppointments.length + futureAppointments.length} appointments (${futureAppointments.length} upcoming)`,
  );
  console.log(`   • ${calls.length} call records`);
  console.log('\n🔗 Tenant ID:', tenant.id);
  console.log('🌐 Subdomain:', tenant.subdomain);
  console.log('='.repeat(50));
}

main()
  .catch((e) => {
    console.error('Error seeding demo data:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
