/**
 * VECTERAI User Creation Script
 *
 * Creates users with real emails for production/staging use.
 *
 * Usage:
 *   npx ts-node scripts/create-users.ts
 *
 * Or with environment variables:
 *   ADMIN_EMAIL=admin@company.com ADMIN_PASSWORD=SecurePass123! npx ts-node scripts/create-users.ts
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

// =============================================================================
// CONFIGURE YOUR USERS HERE
// =============================================================================

interface UserConfig {
  email: string;
  password: string;
  name: string;
  role: 'platform_admin' | 'business_owner' | 'business_staff';
  tenantName?: string; // Required for business_owner and business_staff
  emailVerified?: boolean;
}

// Edit these users with your real emails
const USERS_TO_CREATE: UserConfig[] = [
  // Platform Owner - Full platform access
  {
    email: 'ferdinand.straehuber@gmail.com',
    password: process.env.OWNER_PASSWORD || 'VecterAI2024!',
    name: 'Ferdinand Straehuber',
    role: 'platform_admin',
    emailVerified: true,
  },
];

// =============================================================================
// SCRIPT LOGIC (Don't modify unless needed)
// =============================================================================

const BCRYPT_ROUNDS = 12;

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

function generateSubdomain(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50);

  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
}

async function createOrUpdateTenant(name: string): Promise<string> {
  const existing = await prisma.tenant.findFirst({
    where: { name },
  });

  if (existing) {
    console.log(`  ✓ Tenant "${name}" already exists (ID: ${existing.id})`);
    return existing.id;
  }

  const tenant = await prisma.tenant.create({
    data: {
      name,
      subdomain: generateSubdomain(name),
      active: true,
      settings: {
        timezone: 'America/New_York',
        language: 'en',
        currency: 'USD',
      },
    },
  });

  console.log(`  ✓ Created tenant "${name}" (ID: ${tenant.id})`);
  return tenant.id;
}

async function createOrUpdateUser(config: UserConfig, tenantId?: string): Promise<void> {
  const passwordHash = await hashPassword(config.password);

  const existing = await prisma.user.findUnique({
    where: { email: config.email.toLowerCase() },
  });

  if (existing) {
    // Update existing user
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        name: config.name,
        role: config.role,
        tenantId: tenantId || null,
        emailVerified: config.emailVerified ?? false,
        emailVerifiedAt: config.emailVerified ? new Date() : null,
        active: true,
      },
    });
    console.log(`  ✓ Updated user: ${config.email} (${config.role})`);
  } else {
    // Create new user
    await prisma.user.create({
      data: {
        email: config.email.toLowerCase(),
        passwordHash,
        name: config.name,
        role: config.role,
        tenantId: tenantId || null,
        emailVerified: config.emailVerified ?? false,
        emailVerifiedAt: config.emailVerified ? new Date() : null,
        active: true,
        settings: {},
      },
    });
    console.log(`  ✓ Created user: ${config.email} (${config.role})`);
  }
}

async function main() {
  console.log('\n🚀 VECTERAI User Creation Script\n');
  console.log('='.repeat(50));

  // Track tenants created for reuse
  const tenantMap = new Map<string, string>();

  for (const userConfig of USERS_TO_CREATE) {
    console.log(`\nProcessing: ${userConfig.email}`);

    let tenantId: string | undefined;

    // Create tenant if needed for business roles
    if (userConfig.tenantName && userConfig.role !== 'platform_admin') {
      if (tenantMap.has(userConfig.tenantName)) {
        tenantId = tenantMap.get(userConfig.tenantName);
      } else {
        tenantId = await createOrUpdateTenant(userConfig.tenantName);
        tenantMap.set(userConfig.tenantName, tenantId);
      }
    }

    await createOrUpdateUser(userConfig, tenantId);
  }

  console.log('\n' + '='.repeat(50));
  console.log('\n✅ User creation complete!\n');

  // Print login summary
  console.log('📋 Login Credentials Summary:');
  console.log('-'.repeat(50));
  for (const user of USERS_TO_CREATE) {
    console.log(`
  Email:    ${user.email}
  Password: ${user.password}
  Role:     ${user.role}
  Tenant:   ${user.tenantName || 'N/A (Platform Admin)'}
`);
  }
  console.log('-'.repeat(50));
  console.log('\n⚠️  IMPORTANT: Change these passwords after first login!\n');
}

main()
  .catch((error) => {
    console.error('❌ Error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
