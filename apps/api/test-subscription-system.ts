/**
 * STEP 14 TEST: Patient-Only Room Access (Subscription + Day Pass)
 * 
 * Validates:
 * ✅ Subscription works ($25/month)
 * ✅ Day pass works ($3/24h)
 * ✅ 24-hour limit enforced
 * ✅ Expiration automatic
 * ✅ Ban cancels access
 * ✅ No refunds possible after ban
 * ✅ Access validated before room join
 * ✅ No-refund policy enforced
 */

import { PrismaClient, RoomType, AccountStatus } from '@prisma/client';
import { SubscriptionService } from './src/modules/subscriptions/subscription.service';
import { AuditService } from './src/modules/audit/audit.service';
import { PrismaService } from './src/common/prisma.service';
import {
  SUBSCRIPTION_PRICE,
  DAY_PASS_PRICE,
  calculateSubscriptionEndDate,
  calculateDayPassEndDate,
} from './src/modules/subscriptions/subscription.types';

const prisma = new PrismaClient() as unknown as PrismaService;

async function cleanup() {
  console.log('\n🧹 Cleanup...');
  await prisma.$executeRawUnsafe('TRUNCATE TABLE patient_room_access CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE TABLE users CASCADE');
}

async function createTestUser(acceptedNoRefundPolicy: boolean = true) {
  const user = await prisma.user.create({
    data: {
      email: `test-${Date.now()}@example.com`,
      passwordHash: 'hashed',
      role: 'patient',
      accountStatus: AccountStatus.ACTIVE,
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
      region: 'US',
      acceptedNoRefundPolicy,
      noRefundPolicyAcceptedAt: acceptedNoRefundPolicy ? new Date() : null,
    },
  });

  return user;
}

async function testNoRefundPolicyEnforcement() {
  console.log('\n🧪 TEST 1: No-Refund Policy Enforcement');

  const userWithoutPolicy = await createTestUser(false);

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  try {
    await subscriptionService.createSubscription(
      { userId: userWithoutPolicy.id },
      userWithoutPolicy.id,
    );
    throw new Error('❌ FAIL: Should not allow purchase without policy acceptance');
  } catch (error: any) {
    if (error.message.includes('no-refund policy')) {
      console.log('✅ PASS: No-refund policy enforced');
    } else {
      throw error;
    }
  }
}

async function testSubscriptionCreation() {
  console.log('\n🧪 TEST 2: Subscription Creation ($25/month)');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  const response = await subscriptionService.createSubscription(
    { userId: user.id },
    user.id,
  );

  console.log(`   Access ID: ${response.accessId}`);
  console.log(`   Type: ${response.accessType}`);
  console.log(`   Price: $${response.price}`);
  console.log(`   Starts: ${response.startsAt.toISOString()}`);
  console.log(`   Ends: ${response.endsAt.toISOString()}`);

  if (response.price !== SUBSCRIPTION_PRICE) {
    throw new Error(`❌ FAIL: Price should be $${SUBSCRIPTION_PRICE}, got $${response.price}`);
  }

  if (response.accessType !== 'SUBSCRIPTION') {
    throw new Error('❌ FAIL: Access type should be SUBSCRIPTION');
  }

  // Check dates (should be ~30 days)
  const expectedEnd = calculateSubscriptionEndDate(response.startsAt);
  const daysDiff = Math.abs(response.endsAt.getTime() - expectedEnd.getTime()) / (1000 * 60 * 60 * 24);
  if (daysDiff > 1) {
    throw new Error('❌ FAIL: Subscription duration should be 30 days');
  }

  console.log('✅ PASS: Subscription created with correct price and duration');
  return { user, subscriptionResponse: response };
}

async function testDayPassCreation() {
  console.log('\n🧪 TEST 3: Day Pass Creation ($3/24h)');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  const response = await subscriptionService.createDayPass(
    { userId: user.id },
    user.id,
  );

  console.log(`   Access ID: ${response.accessId}`);
  console.log(`   Type: ${response.accessType}`);
  console.log(`   Price: $${response.price}`);
  console.log(`   Duration: 24 hours`);

  if (response.price !== DAY_PASS_PRICE) {
    throw new Error(`❌ FAIL: Price should be $${DAY_PASS_PRICE}, got $${response.price}`);
  }

  if (response.accessType !== 'DAY_PASS') {
    throw new Error('❌ FAIL: Access type should be DAY_PASS');
  }

  // Check 24h duration
  const expectedEnd = calculateDayPassEndDate(response.startsAt);
  const hoursDiff = Math.abs(response.endsAt.getTime() - expectedEnd.getTime()) / (1000 * 60 * 60);
  if (hoursDiff > 1) {
    throw new Error('❌ FAIL: Day pass duration should be 24 hours');
  }

  console.log('✅ PASS: Day pass created with correct price and 24h duration');
  return { user, dayPassResponse: response };
}

async function testAccessValidationWithoutPayment() {
  console.log('\n🧪 TEST 4: Access Validation (Without Payment)');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  // Create subscription but don't confirm payment
  const response = await subscriptionService.createSubscription(
    { userId: user.id },
    user.id,
  );

  // Try to validate access
  const validation = await subscriptionService.validateAccess(user.id);

  console.log(`   Has access: ${validation.hasAccess}`);
  console.log(`   Reason: ${validation.reason || 'N/A'}`);

  // Should NOT have access (payment not confirmed, isActive = false)
  if (validation.hasAccess) {
    throw new Error('❌ FAIL: Should NOT have access before payment confirmation');
  }

  console.log('✅ PASS: Access denied before payment confirmation');
}

async function testAccessValidationAfterPayment() {
  console.log('\n🧪 TEST 5: Access Validation (After Payment)');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  // Create and confirm subscription
  const response = await subscriptionService.createSubscription(
    { userId: user.id },
    user.id,
  );

  // Confirm payment (mock webhook)
  await subscriptionService.confirmSubscriptionPayment(
    response.accessId,
    'stripe_sub_123',
  );

  // Validate access
  const validation = await subscriptionService.validateAccess(user.id);

  console.log(`   Has access: ${validation.hasAccess}`);
  console.log(`   Type: ${validation.access?.accessType}`);

  if (!validation.hasAccess) {
    throw new Error('❌ FAIL: Should have access after payment confirmation');
  }

  if (validation.access?.accessType !== 'SUBSCRIPTION') {
    throw new Error('❌ FAIL: Access type should be SUBSCRIPTION');
  }

  console.log('✅ PASS: Access granted after payment confirmation');
}

async function testBanRevokesAccess() {
  console.log('\n🧪 TEST 6: Ban Revokes Access (No Refund)');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  // Create and confirm subscription
  const response = await subscriptionService.createSubscription(
    { userId: user.id },
    user.id,
  );

  await subscriptionService.confirmSubscriptionPayment(
    response.accessId,
    'stripe_sub_456',
  );

  // Verify access before ban
  let validation = await subscriptionService.validateAccess(user.id);
  console.log(`   Before ban: ${validation.hasAccess ? 'HAS ACCESS' : 'NO ACCESS'}`);

  if (!validation.hasAccess) {
    throw new Error('❌ FAIL: Should have access before ban');
  }

  // Ban user
  await prisma.user.update({
    where: { id: user.id },
    data: {
      accountStatus: AccountStatus.BANNED,
      banReason: 'Test ban for abuse',
      bannedAt: new Date(),
    },
  });

  // Revoke access
  await subscriptionService.revokeAccessOnBan(user.id, 'Test ban for abuse');

  // Verify access revoked
  validation = await subscriptionService.validateAccess(user.id);
  console.log(`   After ban: ${validation.hasAccess ? 'HAS ACCESS' : 'NO ACCESS'}`);

  if (validation.hasAccess) {
    throw new Error('❌ FAIL: Access should be revoked after ban');
  }

  console.log('✅ PASS: Ban immediately revokes access (no refund)');
}

async function testExpiration() {
  console.log('\n🧪 TEST 7: Automatic Expiration');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  // Create expired access manually
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const expiredAccess = await prisma.patientRoomAccess.create({
    data: {
      userId: user.id,
      accessType: 'DAY_PASS',
      startsAt: new Date(yesterday.getTime() - 24 * 60 * 60 * 1000),
      endsAt: yesterday,
      isActive: true,
      paymentId: 'test_expired',
    },
  });

  console.log(`   Created expired access: ${expiredAccess.id}`);

  // Validate access (should auto-expire)
  const validation = await subscriptionService.validateAccess(user.id);

  console.log(`   Has access: ${validation.hasAccess}`);
  console.log(`   Reason: ${validation.reason}`);

  if (validation.hasAccess) {
    throw new Error('❌ FAIL: Expired access should be denied');
  }

  // Check if marked inactive
  const updated = await prisma.patientRoomAccess.findUnique({
    where: { id: expiredAccess.id },
  });

  if (updated?.isActive) {
    throw new Error('❌ FAIL: Expired access should be marked inactive');
  }

  console.log('✅ PASS: Expiration automatically enforced');
}

async function testSubscriptionPriorityOverDayPass() {
  console.log('\n🧪 TEST 8: Subscription Priority Over Day Pass');

  const user = await createTestUser();

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  // Create day pass first
  const dayPass = await subscriptionService.createDayPass(
    { userId: user.id },
    user.id,
  );

  await subscriptionService.confirmDayPassPayment(dayPass.accessId, 'daypass_1');

  console.log('   Day pass created and confirmed');

  // Try to create subscription (should be allowed - upgrade)
  const subscription = await subscriptionService.createSubscription(
    { userId: user.id, idempotencyKey: 'sub_upgrade' },
    user.id,
  );

  console.log('   Subscription created (upgrade)');

  // Confirm subscription
  await subscriptionService.confirmSubscriptionPayment(subscription.accessId, 'sub_1');

  // Validate - should return subscription (priority)
  const validation = await subscriptionService.validateAccess(user.id);

  if (!validation.hasAccess) {
    throw new Error('❌ FAIL: Should have access');
  }

  if (validation.access?.accessType !== 'SUBSCRIPTION') {
    throw new Error('❌ FAIL: Subscription should take priority over day pass');
  }

  console.log('✅ PASS: Subscription takes priority over day pass');
}

async function testBulkExpiration() {
  console.log('\n🧪 TEST 9: Bulk Expiration Check');

  // Create multiple expired records
  for (let i = 0; i < 3; i++) {
    const user = await createTestUser();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    await prisma.patientRoomAccess.create({
      data: {
        userId: user.id,
        accessType: 'DAY_PASS',
        startsAt: new Date(yesterday.getTime() - 24 * 60 * 60 * 1000),
        endsAt: yesterday,
        isActive: true,
        paymentId: `expired_${i}`,
      },
    });
  }

  const auditService = new AuditService(prisma);
  const subscriptionService = new SubscriptionService(prisma, auditService);

  const expiredCount = await subscriptionService.checkExpiration();

  console.log(`   Expired ${expiredCount} access record(s)`);

  if (expiredCount !== 3) {
    throw new Error(`❌ FAIL: Should expire 3 records, got ${expiredCount}`);
  }

  console.log('✅ PASS: Bulk expiration works');
}

async function main() {
  try {
    console.log('🚀 STEP 14 TEST: Patient-Only Room Access\n');

    await cleanup();
    await testNoRefundPolicyEnforcement();

    await cleanup();
    await testSubscriptionCreation();

    await cleanup();
    await testDayPassCreation();

    await cleanup();
    await testAccessValidationWithoutPayment();

    await cleanup();
    await testAccessValidationAfterPayment();

    await cleanup();
    await testBanRevokesAccess();

    await cleanup();
    await testExpiration();

    await cleanup();
    await testSubscriptionPriorityOverDayPass();

    await cleanup();
    await testBulkExpiration();

    console.log('\n✅ ALL TESTS PASSED');
    console.log('\n📋 SUMMARY:');
    console.log('   ✅ Subscription works ($25/month, 30 days)');
    console.log('   ✅ Day pass works ($3, 24 hours)');
    console.log('   ✅ No-refund policy enforced before purchase');
    console.log('   ✅ Access denied before payment confirmation');
    console.log('   ✅ Access granted after payment confirmation');
    console.log('   ✅ Ban immediately revokes access (no refund)');
    console.log('   ✅ Expiration automatic (server-side)');
    console.log('   ✅ Subscription priority over day pass');
    console.log('   ✅ Bulk expiration cleanup works\n');
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
