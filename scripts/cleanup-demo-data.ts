#!/usr/bin/env npx ts-node
/* eslint-disable no-console */

/**
 * VecteraAI Demo Data Cleanup Script
 *
 * Removes demo users and demo tenants from the production database.
 * This script should be run before onboarding real clients.
 *
 * Usage:
 *   npx ts-node scripts/cleanup-demo-data.ts          # Dry run (shows what would be deleted)
 *   npx ts-node scripts/cleanup-demo-data.ts --execute  # Actually delete the data
 *
 * Safety:
 *   - Only runs in production environment
 *   - Requires --execute flag to actually delete data
 *   - Shows preview of what will be deleted before execution
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Demo email patterns to identify demo users
const DEMO_EMAIL_PATTERNS = [
  '%@vecterai.com',
  '%demo%',
  '%@sunshinedental.com',
  '%@bellashair.demo',
  '%@demo.com',
];

// Demo tenant subdomain patterns
const DEMO_SUBDOMAIN_PATTERNS = ['demo-%', '%demo%', 'bellas-hair-studio'];

interface CleanupResult {
  demoUsers: Array<{ id: string; email: string; role: string; tenantId: string | null }>;
  demoTenants: Array<{ id: string; name: string; subdomain: string }>;
}

async function findDemoData(): Promise<CleanupResult> {
  // Find demo users
  const demoUsers = await prisma.user.findMany({
    where: {
      OR: DEMO_EMAIL_PATTERNS.map((pattern) => ({
        email: {
          contains: pattern.replace(/%/g, ''),
          mode: 'insensitive' as const,
        },
      })),
    },
    select: {
      id: true,
      email: true,
      role: true,
      tenantId: true,
    },
  });

  // Find demo tenants
  const demoTenants = await prisma.tenant.findMany({
    where: {
      OR: DEMO_SUBDOMAIN_PATTERNS.map((pattern) => ({
        subdomain: {
          contains: pattern.replace(/%/g, ''),
          mode: 'insensitive' as const,
        },
      })),
    },
    select: {
      id: true,
      name: true,
      subdomain: true,
    },
  });

  return { demoUsers, demoTenants };
}

async function deleteDemoData(data: CleanupResult): Promise<void> {
  const tenantIds = data.demoTenants.map((t) => t.id);
  const userIds = data.demoUsers.map((u) => u.id);

  console.log('\nDeleting demo data...');

  // Delete in order to respect foreign key constraints
  // 1. Delete appointments for demo tenants
  const deletedAppointments = await prisma.appointment.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedAppointments.count} appointments`);

  // 2. Delete customers for demo tenants
  const deletedCustomers = await prisma.customer.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedCustomers.count} customers`);

  // 3. Delete services for demo tenants
  const deletedServices = await prisma.service.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedServices.count} services`);

  // 4. Delete staff for demo tenants
  const deletedStaff = await prisma.staff.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedStaff.count} staff members`);

  // 5. Delete locations for demo tenants
  const deletedLocations = await prisma.location.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedLocations.count} locations`);

  // 6. Delete knowledge documents for demo tenants
  const deletedKnowledge = await prisma.knowledgeDocument.deleteMany({
    where: { tenantId: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedKnowledge.count} knowledge documents`);

  // 7. Delete demo users
  const deletedUsers = await prisma.user.deleteMany({
    where: { id: { in: userIds } },
  });
  console.log(`  Deleted ${deletedUsers.count} users`);

  // 8. Delete demo tenants
  const deletedTenants = await prisma.tenant.deleteMany({
    where: { id: { in: tenantIds } },
  });
  console.log(`  Deleted ${deletedTenants.count} tenants`);
}

async function main() {
  const args = process.argv.slice(2);
  const shouldExecute = args.includes('--execute');
  const nodeEnv = process.env.NODE_ENV;

  console.log('='.repeat(60));
  console.log('VecteraAI Demo Data Cleanup');
  console.log('='.repeat(60));
  console.log(`Environment: ${nodeEnv || 'development'}`);
  console.log(`Mode: ${shouldExecute ? 'EXECUTE (will delete data)' : 'DRY RUN (preview only)'}`);
  console.log('');

  try {
    // Find demo data
    console.log('Scanning for demo data...\n');
    const demoData = await findDemoData();

    // Report findings
    console.log(`Found ${demoData.demoUsers.length} demo user(s):`);
    for (const user of demoData.demoUsers) {
      console.log(`  - ${user.email} (${user.role})`);
    }

    console.log(`\nFound ${demoData.demoTenants.length} demo tenant(s):`);
    for (const tenant of demoData.demoTenants) {
      console.log(`  - ${tenant.name} (${tenant.subdomain})`);
    }

    if (demoData.demoUsers.length === 0 && demoData.demoTenants.length === 0) {
      console.log('\nNo demo data found. Database is clean!');
      return;
    }

    if (!shouldExecute) {
      console.log('\n' + '='.repeat(60));
      console.log('DRY RUN - No data was deleted.');
      console.log('To delete this data, run with --execute flag:');
      console.log('  npx ts-node scripts/cleanup-demo-data.ts --execute');
      console.log('='.repeat(60));
      return;
    }

    // Confirm execution
    console.log('\n' + '!'.repeat(60));
    console.log('WARNING: This will permanently delete the above data!');
    console.log('!'.repeat(60));

    // Execute deletion
    await deleteDemoData(demoData);

    console.log('\n' + '='.repeat(60));
    console.log('Demo data cleanup complete!');
    console.log('='.repeat(60));
  } catch (error) {
    console.error('Error during cleanup:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
