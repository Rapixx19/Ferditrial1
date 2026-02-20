#!/usr/bin/env npx tsx
/**
 * CLI Script to create users with any RBAC role
 *
 * Usage:
 *   npx tsx scripts/create-user.ts
 *   npx tsx scripts/create-user.ts --email user@example.com --role admin_support --name "John Doe"
 *
 * Options:
 *   --email      User email (required)
 *   --password   User password (optional, will generate if not provided)
 *   --role       User role (required) - see available roles below
 *   --name       User name (optional)
 *   --tenant-id  Tenant ID (required for tenant roles)
 *   --interactive Run in interactive mode (default if no args)
 *
 * Platform Roles (no tenant required):
 *   - platform_owner    : Absolute authority (level 100)
 *   - admin_support     : Customer support (level 80)
 *   - admin_operations  : Tenant management (level 80)
 *   - admin_finance     : Billing/subscriptions (level 80)
 *   - admin_technical   : Technical/engineering (level 80)
 *
 * Tenant Roles (require tenant-id):
 *   - business_owner    : Full tenant access (level 60)
 *   - staff_manager     : Manage staff (level 40)
 *   - staff_receptionist: Calls/bookings (level 20)
 *   - staff_sales       : Leads/orders (level 20)
 *   - staff_viewer      : Read-only (level 10)
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as readline from 'readline';

const prisma = new PrismaClient();

// Role definitions
const PLATFORM_ROLES = [
  'platform_owner',
  'admin_support',
  'admin_operations',
  'admin_finance',
  'admin_technical',
] as const;

const TENANT_ROLES = [
  'business_owner',
  'staff_manager',
  'staff_receptionist',
  'staff_sales',
  'staff_viewer',
] as const;

const ALL_ROLES = [...PLATFORM_ROLES, ...TENANT_ROLES] as const;

const ROLE_DESCRIPTIONS: Record<string, string> = {
  platform_owner: 'Absolute authority - full platform access',
  admin_support: 'Customer support - view tenants/users, manage support',
  admin_operations: 'Operations - manage tenants, users, onboarding',
  admin_finance: 'Finance - billing, subscriptions, invoices',
  admin_technical: 'Technical - logs, errors, feature flags',
  business_owner: 'Full tenant access - manage everything in tenant',
  staff_manager: 'Manage staff, AI config, view analytics',
  staff_receptionist: 'Handle calls, messages, bookings',
  staff_sales: 'Handle leads, orders, sales',
  staff_viewer: 'Read-only access to tenant data',
};

function isPlatformRole(role: string): boolean {
  return PLATFORM_ROLES.includes(role as (typeof PLATFORM_ROLES)[number]);
}

function generatePassword(length: number = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    password += chars[randomBytes[i] % chars.length];
  }
  // Ensure password meets requirements
  password = password.slice(0, -4) + 'Aa1!';
  return password;
}

async function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function selectFromList(question: string, options: readonly string[]): Promise<string> {
  console.log(`\n${question}`);
  options.forEach((opt, i) => {
    const desc = ROLE_DESCRIPTIONS[opt] || '';
    console.log(`  ${i + 1}. ${opt}${desc ? ` - ${desc}` : ''}`);
  });

  const answer = await prompt('\nEnter number: ');
  const index = parseInt(answer, 10) - 1;

  if (index < 0 || index >= options.length) {
    console.error('Invalid selection');
    process.exit(1);
  }

  return options[index];
}

async function getTenants(): Promise<Array<{ id: string; name: string }>> {
  return prisma.tenant.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}

interface CreateUserOptions {
  email: string;
  password?: string;
  role: string;
  name?: string;
  tenantId?: string;
}

async function createUser(options: CreateUserOptions) {
  const { email, role, name, tenantId } = options;
  const password = options.password || generatePassword();
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  // Check if email already exists
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    throw new Error(`User with email ${email} already exists`);
  }

  // Validate role
  if (!ALL_ROLES.includes(role as (typeof ALL_ROLES)[number])) {
    throw new Error(`Invalid role: ${role}. Valid roles: ${ALL_ROLES.join(', ')}`);
  }

  // Validate tenant requirement
  if (!isPlatformRole(role) && !tenantId) {
    throw new Error(`Tenant ID is required for role: ${role}`);
  }

  if (tenantId) {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }
  }

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash,
      role,
      name: name || null,
      tenantId: tenantId || null,
      active: true,
      emailVerified: true,
      emailVerifiedAt: now,
      roleAssignedAt: now,
      roleAssignedBy: null, // CLI-assigned
      settings: {},
    },
  });

  return { user, password };
}

async function runInteractive() {
  console.log('\n========================================');
  console.log('   VecterAI User Creation Script');
  console.log('========================================\n');

  // Get email
  const email = await prompt('Email: ');
  if (!email || !email.includes('@')) {
    console.error('Invalid email');
    process.exit(1);
  }

  // Get name
  const name = await prompt('Name (optional, press Enter to skip): ');

  // Select role
  const role = await selectFromList('Select role:', ALL_ROLES);

  // Get tenant if needed
  let tenantId: string | undefined;
  if (!isPlatformRole(role)) {
    const tenants = await getTenants();
    if (tenants.length === 0) {
      console.error('\nNo active tenants found. Create a tenant first or use a platform role.');
      process.exit(1);
    }

    console.log('\nSelect tenant:');
    tenants.forEach((t, i) => {
      console.log(`  ${i + 1}. ${t.name} (${t.id})`);
    });

    const tenantAnswer = await prompt('\nEnter number: ');
    const tenantIndex = parseInt(tenantAnswer, 10) - 1;
    if (tenantIndex < 0 || tenantIndex >= tenants.length) {
      console.error('Invalid selection');
      process.exit(1);
    }
    tenantId = tenants[tenantIndex].id;
  }

  // Get password
  const passwordInput = await prompt('Password (press Enter to auto-generate): ');
  const password = passwordInput || undefined;

  // Create user
  console.log('\nCreating user...');
  const result = await createUser({ email, password, role, name: name || undefined, tenantId });

  // Output result
  console.log('\n========================================');
  console.log('   User Created Successfully!');
  console.log('========================================');
  console.log(`  Email:     ${result.user.email}`);
  console.log(`  Password:  ${result.password}`);
  console.log(`  Role:      ${result.user.role}`);
  console.log(`  Name:      ${result.user.name || '(not set)'}`);
  console.log(`  Tenant:    ${result.user.tenantId || '(platform-level)'}`);
  console.log(`  User ID:   ${result.user.id}`);
  console.log('========================================');
  console.log('\nSave these credentials securely!');
  if (!passwordInput) {
    console.log('(Password was auto-generated - user should change it after first login)\n');
  }
}

async function runWithArgs() {
  const args = process.argv.slice(2);
  const options: Partial<CreateUserOptions> = {};

  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];

    switch (key) {
      case '--email':
        options.email = value;
        break;
      case '--password':
        options.password = value;
        break;
      case '--role':
        options.role = value;
        break;
      case '--name':
        options.name = value;
        break;
      case '--tenant-id':
        options.tenantId = value;
        break;
      case '--help':
        console.log(`
Usage: npx tsx scripts/create-user.ts [options]

Options:
  --email      User email (required)
  --password   User password (optional, will generate if not provided)
  --role       User role (required)
  --name       User name (optional)
  --tenant-id  Tenant ID (required for tenant roles)
  --help       Show this help

Platform Roles: ${PLATFORM_ROLES.join(', ')}
Tenant Roles: ${TENANT_ROLES.join(', ')}
        `);
        process.exit(0);
      case '--interactive':
        await runInteractive();
        return;
    }
  }

  if (!options.email || !options.role) {
    console.error('Missing required options: --email and --role');
    console.log('Run with --help for usage information');
    process.exit(1);
  }

  const result = await createUser(options as CreateUserOptions);

  console.log('\nUser created successfully!');
  console.log(`  Email:    ${result.user.email}`);
  console.log(`  Password: ${result.password}`);
  console.log(`  Role:     ${result.user.role}`);
  console.log(`  User ID:  ${result.user.id}`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--interactive')) {
    await runInteractive();
  } else {
    await runWithArgs();
  }
}

main()
  .catch((e) => {
    console.error('\nError:', e.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
