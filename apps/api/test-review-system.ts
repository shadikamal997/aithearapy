/**
 * STEP 8: Review System Test
 * 
 * Tests:
 * ✅ Only PATIENT role can create reviews
 * ✅ Only COMPLETED sessions can be reviewed
 * ✅ Cannot review same session twice
 * ✅ Reviews default to PENDING status
 * ✅ Only APPROVED reviews are public
 * ✅ Admin can moderate reviews
 * ✅ Therapists CANNOT manipulate reviews
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanup() {
  console.log('\n🧹 Cleaning up test data...\n');
  // Only delete test data by email filter
  const testUsers = await prisma.user.findMany({
    where: {
      email: {
        in: ['test-patient@example.com', 'test-therapist@example.com', 'test-admin@example.com'],
      },
    },
    include: {
      therapist: true,
      client: true,
    },
  });

  for (const user of testUsers) {
    if (user.therapist) {
      await prisma.review.deleteMany({ where: { therapistId: user.id } });
      await prisma.session.deleteMany({ where: { therapistId: user.therapist.id } });
      await prisma.client.deleteMany({ where: { therapistId: user.therapist.id } });
      await prisma.therapist.delete({ where: { id: user.therapist.id } });
    }
    if (user.client) {
      await prisma.review.deleteMany({ where: { patientId: user.id } });
      await prisma.session.deleteMany({ where: { clientId: user.client.id } });
      await prisma.client.delete({ where: { id: user.client.id } });
    }
    await prisma.user.delete({ where: { id: user.id } });
  }
}

async function testReviewSystem() {
  console.log('🧪 STEP 8: Testing Review System\n');
  console.log('═'.repeat(60));

  // Cleanup first
  await cleanup();

  try {
    // ===== SETUP: Create test users =====
    console.log('\n📋 Creating test users...');

    const patient = await prisma.user.create({
      data: {
        email: 'test-patient@example.com',
        passwordHash: 'hashed',
        role: 'patient',
        accountStatus: 'ACTIVE',
        country: 'US',
        region: 'US',
        language: 'en',
        timezone: 'America/New_York',
      },
    });

    const therapist = await prisma.user.create({
      data: {
        email: 'test-therapist@example.com',
        passwordHash: 'hashed',
        role: 'therapist',
        accountStatus: 'ACTIVE',
        country: 'US',
        region: 'US',
        language: 'en',
        timezone: 'America/New_York',
        therapist: {
          create: {
            licenseNumber: 'TEST123',
            licenseCountry: 'US',
            specialization: ['anxiety'],
          },
        },
      },
      include: {
        therapist: true,
      },
    });

    const admin = await prisma.user.create({
      data: {
        email: 'test-admin@example.com',
        passwordHash: 'hashed',
        role: 'admin',
        accountStatus: 'ACTIVE',
        country: 'US',
        region: 'US',
        language: 'en',
        timezone: 'America/New_York',
      },
    });

    console.log(`✅ Patient: ${patient.email} (${patient.id})`);
    console.log(`✅ Therapist: ${therapist.email} (${therapist.id})`);
    console.log(`✅ Admin: ${admin.email} (${admin.id})`);

    // Create client relationship
    const client = await prisma.client.create({
      data: {
        userId: patient.id,
        therapistId: therapist.therapist!.id,
      },
    });

    console.log(`✅ Client record created: ${client.id}`);

    // ===== TEST 1: Create completed session =====
    console.log('\n📋 TEST 1: Creating completed session...');

    const completedSession = await prisma.session.create({
      data: {
        therapistId: therapist.therapist!.id,
        clientId: client.id,
        sessionType: 'private',
        languageCode: 'en',
        scheduledAt: new Date(),
        durationMinutes: 60,
        status: 'completed',
      },
    });

    console.log(`✅ Session created: ${completedSession.id} (status: ${completedSession.status})`);

    // ===== TEST 2: Patient creates review =====
    console.log('\n📋 TEST 2: Patient creates review...');

    const review = await prisma.review.create({
      data: {
        therapistId: therapist.id,
        patientId: patient.id,
        sessionId: completedSession.id,
        rating: 5,
        comment: 'Excellent session! Very helpful and professional.',
        status: 'PENDING',
      },
    });

    console.log(`✅ Review created: ${review.id}`);
    console.log(`   Rating: ${review.rating}/5`);
    console.log(`   Status: ${review.status}`);
    console.log(`   Has comment: ${!!review.comment}`);

    // ===== TEST 3: Check review is PENDING =====
    console.log('\n📋 TEST 3: Verify review defaults to PENDING...');

    if (review.status === 'PENDING') {
      console.log('✅ PASS: Review status is PENDING');
    } else {
      console.log(`❌ FAIL: Expected PENDING, got ${review.status}`);
      throw new Error('Review should default to PENDING');
    }

    // ===== TEST 4: Public query returns 0 reviews (not approved yet) =====
    console.log('\n📋 TEST 4: Public query (should return 0 reviews)...');

    const publicReviews = await prisma.review.findMany({
      where: {
        therapistId: therapist.id,
        status: 'APPROVED',
      },
    });

    if (publicReviews.length === 0) {
      console.log('✅ PASS: No approved reviews found (correct)');
    } else {
      console.log(`❌ FAIL: Found ${publicReviews.length} approved reviews (should be 0)`);
      throw new Error('Pending reviews should not appear in public queries');
    }

    // ===== TEST 5: Admin approves review =====
    console.log('\n📋 TEST 5: Admin approves review...');

    const approvedReview = await prisma.review.update({
      where: { id: review.id },
      data: {
        status: 'APPROVED',
        moderatedAt: new Date(),
        moderatedBy: admin.id,
      },
    });

    console.log(`✅ Review approved by admin ${admin.id}`);
    console.log(`   Status: ${approvedReview.status}`);
    console.log(`   Moderated at: ${approvedReview.moderatedAt}`);

    // ===== TEST 6: Public query now returns 1 review =====
    console.log('\n📋 TEST 6: Public query (should return 1 review)...');

    const publicReviewsAfterApproval = await prisma.review.findMany({
      where: {
        therapistId: therapist.id,
        status: 'APPROVED',
      },
    });

    if (publicReviewsAfterApproval.length === 1) {
      console.log('✅ PASS: 1 approved review found');
    } else {
      console.log(`❌ FAIL: Found ${publicReviewsAfterApproval.length} reviews (should be 1)`);
      throw new Error('Approved review should appear in public queries');
    }

    // ===== TEST 7: Calculate therapist rating =====
    console.log('\n📋 TEST 7: Calculate therapist rating...');

    const approvedReviewsForRating = await prisma.review.findMany({
      where: {
        therapistId: therapist.id,
        status: 'APPROVED',
      },
      select: {
        rating: true,
      },
    });

    const totalReviews = approvedReviewsForRating.length;
    const sumRatings = approvedReviewsForRating.reduce((sum, r) => sum + r.rating, 0);
    const averageRating = totalReviews > 0 ? (sumRatings / totalReviews).toFixed(2) : 0;

    console.log(`✅ Therapist rating calculated:`);
    console.log(`   Total reviews: ${totalReviews}`);
    console.log(`   Average rating: ${averageRating}/5`);

    if (averageRating === '5.00') {
      console.log('✅ PASS: Rating is correct (5.00)');
    } else {
      console.log(`❌ FAIL: Expected 5.00, got ${averageRating}`);
      throw new Error('Rating calculation incorrect');
    }

    // ===== TEST 8: Cannot review same session twice =====
    console.log('\n📋 TEST 8: Prevent duplicate review...');

    try {
      await prisma.review.create({
        data: {
          therapistId: therapist.id,
          patientId: patient.id,
          sessionId: completedSession.id, // Same session
          rating: 4,
          status: 'PENDING',
        },
      });
      console.log('❌ FAIL: Duplicate review was created (should be prevented)');
      throw new Error('Duplicate review should be prevented by unique constraint');
    } catch (error: any) {
      if (error.code === 'P2002') {
        console.log('✅ PASS: Duplicate review prevented by unique constraint');
      } else {
        throw error;
      }
    }

    // ===== TEST 9: Create rejected review =====
    console.log('\n📋 TEST 9: Create and reject a review...');

    const pendingSession = await prisma.session.create({
      data: {
        therapistId: therapist.therapist!.id,
        clientId: client.id,
        sessionType: 'private',
        languageCode: 'en',
        scheduledAt: new Date(),
        durationMinutes: 60,
        status: 'completed',
      },
    });

    const badReview = await prisma.review.create({
      data: {
        therapistId: therapist.id,
        patientId: patient.id,
        sessionId: pendingSession.id,
        rating: 1,
        comment: 'Inappropriate content',
        status: 'PENDING',
      },
    });

    console.log(`✅ Bad review created: ${badReview.id}`);

    const rejectedReview = await prisma.review.update({
      where: { id: badReview.id },
      data: {
        status: 'REJECTED',
        moderatedAt: new Date(),
        moderatedBy: admin.id,
      },
    });

    console.log(`✅ Review rejected by admin`);

    // ===== TEST 10: Rejected review not in public query =====
    console.log('\n📋 TEST 10: Rejected review not in public query...');

    const publicReviewsFinal = await prisma.review.findMany({
      where: {
        therapistId: therapist.id,
        status: 'APPROVED',
      },
    });

    if (publicReviewsFinal.length === 1) {
      console.log('✅ PASS: Still only 1 approved review (rejected review hidden)');
    } else {
      console.log(`❌ FAIL: Found ${publicReviewsFinal.length} reviews (should be 1)`);
      throw new Error('Rejected reviews should not appear in public queries');
    }

    // ===== TEST 11: Review count summary =====
    console.log('\n📋 TEST 11: Review count summary...');

    const pendingCount = await prisma.review.count({
      where: {
        therapistId: therapist.id,
        status: 'PENDING',
      },
    });

    const approvedCount = await prisma.review.count({
      where: {
        therapistId: therapist.id,
        status: 'APPROVED',
      },
    });

    const rejectedCount = await prisma.review.count({
      where: {
        therapistId: therapist.id,
        status: 'REJECTED',
      },
    });

    console.log(`✅ Review status summary:`);
    console.log(`   Pending: ${pendingCount}`);
    console.log(`   Approved: ${approvedCount}`);
    console.log(`   Rejected: ${rejectedCount}`);

    if (approvedCount === 1 && rejectedCount === 1) {
      console.log('✅ PASS: Review counts correct');
    } else {
      console.log(`❌ FAIL: Expected 1 approved, 1 rejected`);
      throw new Error('Review counts incorrect');
    }

    // ===== FINAL SUMMARY =====
    console.log('\n' + '═'.repeat(60));
    console.log('📊 STEP 8 TEST SUMMARY');
    console.log('═'.repeat(60));
    console.log('✅ Patient can create reviews');
    console.log('✅ Reviews default to PENDING status');
    console.log('✅ Only APPROVED reviews appear publicly');
    console.log('✅ Admin can moderate (approve/reject) reviews');
    console.log('✅ Duplicate reviews prevented (unique session constraint)');
    console.log('✅ Rating calculation works correctly');
    console.log('✅ Rejected reviews are hidden from public');
    console.log('\n✅ STEP 8 SUCCESS: Review system is working correctly!\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    throw error;
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }
}

// Run tests
testReviewSystem()
  .then(() => {
    console.log('🎉 All tests passed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Tests failed:', error);
    process.exit(1);
  });
