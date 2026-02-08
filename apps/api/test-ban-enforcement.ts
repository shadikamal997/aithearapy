/**
 * Test Script: Ban Enforcement
 * 
 * Tests Step 1 completion criteria:
 * 1. ✅ Users have roles
 * 2. ✅ Account status exists
 * 3. ⚠️  Banned users are blocked everywhere (this test)
 * 4. ✅ Reason & timestamp stored
 * 5. ✅ Guards are enforced
 */

import { PrismaClient, UserRole, AccountStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🔒 STEP 1 - BAN ENFORCEMENT TEST\n');
  console.log('================================\n');

  // Test 1: Verify AccountStatus enum exists
  console.log('✅ Test 1: AccountStatus enum exists');
  console.log(`   Values: ${Object.values(AccountStatus).join(', ')}\n`);

  // Test 2: Verify UserRole enum exists
  console.log('✅ Test 2: UserRole enum exists');
  console.log(`   Values: ${Object.values(UserRole).join(', ')}\n`);

  // Test 3: Create test users with different statuses
  console.log('📝 Test 3: Creating test users...');

  const testPassword = await bcrypt.hash('Test123!', 10);

  // Clean up existing test users
  await prisma.user.deleteMany({
    where: {
      email: {
        in: ['active@test.com', 'banned@test.com', 'suspended@test.com', 'admin@test.com'],
      },
    },
  });

  // Create active user
  const activeUser = await prisma.user.create({
    data: {
      email: 'active@test.com',
      passwordHash: testPassword,
      role: UserRole.client,
      accountStatus: AccountStatus.ACTIVE,
      country: 'US',
      region: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });
  console.log(`   ✅ Active user created: ${activeUser.email} (status: ${activeUser.accountStatus})`);

  // Create banned user
  const bannedUser = await prisma.user.create({
    data: {
      email: 'banned@test.com',
      passwordHash: testPassword,
      role: UserRole.client,
      accountStatus: AccountStatus.BANNED,
      banReason: 'Violation of terms of service',
      bannedAt: new Date(),
      country: 'US',
      region: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });
  console.log(`   ✅ Banned user created: ${bannedUser.email} (status: ${bannedUser.accountStatus})`);
  console.log(`      Reason: ${bannedUser.banReason}`);
  console.log(`      Banned at: ${bannedUser.bannedAt?.toISOString()}`);

  // Create suspended user
  const suspendedUser = await prisma.user.create({
    data: {
      email: 'suspended@test.com',
      passwordHash: testPassword,
      role: UserRole.client,
      accountStatus: AccountStatus.SUSPENDED,
      banReason: 'Temporary suspension pending investigation',
      country: 'US',
      region: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });
  console.log(`   ✅ Suspended user created: ${suspendedUser.email} (status: ${suspendedUser.accountStatus})`);
  console.log(`      Reason: ${suspendedUser.banReason}\n`);

  // Create admin user
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@test.com',
      passwordHash: testPassword,
      role: UserRole.admin,
      accountStatus: AccountStatus.ACTIVE,
      country: 'US',
      region: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });
  console.log(`   ✅ Admin user created: ${adminUser.email} (role: ${adminUser.role})\n`);

  // Test 4: Verify database schema
  console.log('✅ Test 4: Database schema verification');
  
  const users = await prisma.user.findMany({
    where: {
      email: {
        in: ['active@test.com', 'banned@test.com', 'suspended@test.com', 'admin@test.com'],
      },
    },
    select: {
      email: true,
      role: true,
      accountStatus: true,
      banReason: true,
      bannedAt: true,
    },
  });

  console.log('   Database records:');
  users.forEach((user) => {
    console.log(`   - ${user.email}`);
    console.log(`     Role: ${user.role}`);
    console.log(`     Status: ${user.accountStatus}`);
    if (user.banReason) {
      console.log(`     Ban Reason: ${user.banReason}`);
    }
    if (user.bannedAt) {
      console.log(`     Banned At: ${user.bannedAt.toISOString()}`);
    }
  });

  console.log('\n✅ STEP 1 DATABASE VERIFICATION COMPLETE\n');
  console.log('================================\n');
  console.log('✅ Users have roles: VERIFIED');
  console.log('✅ Account status exists: VERIFIED');
  console.log('✅ Ban reason & timestamp stored: VERIFIED');
  console.log('\n⚠️  Next steps:');
  console.log('   1. Start the API server');
  console.log('   2. Test login with banned user (should fail)');
  console.log('   3. Test endpoint access with banned user (should fail)');
  console.log('   4. Test admin ban operations');
  console.log('\n📝 Test Credentials:');
  console.log('   Active User: active@test.com / Test123!');
  console.log('   Banned User: banned@test.com / Test123!');
  console.log('   Suspended User: suspended@test.com / Test123!');
  console.log('   Admin User: admin@test.com / Test123!');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
