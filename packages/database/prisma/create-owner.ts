/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Creates the platform owner user with full administrative privileges.
 *
 * Role: platform_owner (Level 100 - Absolute Authority)
 * - Full access to all platform features
 * - Can manage all tenants, users, and configurations
 * - Cannot be deleted or demoted by other admins
 */
async function main() {
  console.log('\n🚀 Creating Platform Owner...\n');

  const email = 'ferdinand.straehuber@gmail.com';
  const password = 'VecterAI2024!';
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      name: 'Ferdinand Straehuber',
      role: 'platform_owner',
      emailVerified: true,
      emailVerifiedAt: now,
      active: true,
      roleAssignedAt: now,
      roleAssignedBy: null, // System-assigned (no assigner for initial owner)
    },
    create: {
      email,
      passwordHash,
      name: 'Ferdinand Straehuber',
      role: 'platform_owner',
      emailVerified: true,
      emailVerifiedAt: now,
      active: true,
      settings: {},
      roleAssignedAt: now,
      roleAssignedBy: null, // System-assigned (no assigner for initial owner)
    },
  });

  console.log('✅ Platform Owner created successfully!\n');
  console.log('━'.repeat(50));
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
  console.log(`  Role:     platform_owner (Full Access - Level 100)`);
  console.log(`  User ID:  ${user.id}`);
  console.log('━'.repeat(50));
  console.log('\n📋 Role Permissions:');
  console.log('   • Full platform administration');
  console.log('   • Manage all tenants and users');
  console.log('   • Access all features and configurations');
  console.log('   • Cannot be demoted by other admins');
  console.log('\n⚠️  IMPORTANT: Change this password after first login!\n');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
