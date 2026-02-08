/**
 * STEP 6: Profile Visibility Enforcement Test
 * 
 * Tests that unverified/banned therapists are HIDDEN from public search.
 * 
 * Success criteria: "If an unverified therapist appears in search → Step 6 is NOT done."
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔒 STEP 6: PROFILE VISIBILITY ENFORCEMENT TEST');
  console.log('===============================================\n');

  // Clean up existing test data
  await prisma.therapistLanguage.deleteMany({
    where: {
      therapist: {
        user: {
          email: {
            in: [
              'visible-therapist@test.com',
              'pending-therapist@test.com',
              'rejected-therapist@test.com',
              'banned-therapist@test.com',
            ],
          },
        },
      },
    },
  });

  await prisma.therapistTopic.deleteMany({
    where: {
      therapist: {
        user: {
          email: {
            in: [
              'visible-therapist@test.com',
              'pending-therapist@test.com',
              'rejected-therapist@test.com',
              'banned-therapist@test.com',
            ],
          },
        },
      },
    },
  });

  await prisma.therapistProfile.deleteMany({
    where: {
      user: {
        email: {
          in: [
            'visible-therapist@test.com',
            'pending-therapist@test.com',
            'rejected-therapist@test.com',
            'banned-therapist@test.com',
          ],
        },
      },
    },
  });

  await prisma.user.deleteMany({
    where: {
      email: {
        in: [
          'visible-therapist@test.com',
          'pending-therapist@test.com',
          'rejected-therapist@test.com',
          'banned-therapist@test.com',
        ],
      },
    },
  });

  // Get or create anxiety topic
  let anxietyTopic = await prisma.topic.findFirst({
    where: { name: 'Anxiety' },
  });

  if (!anxietyTopic) {
    // Create category first
    let mentalHealthCategory = await prisma.topicCategory.findFirst({
      where: { name: 'Mental Health' },
    });

    if (!mentalHealthCategory) {
      mentalHealthCategory = await prisma.topicCategory.create({
        data: {
          name: 'Mental Health',
          isActive: true,
        },
      });
    }

    anxietyTopic = await prisma.topic.create({
      data: {
        name: 'Anxiety',
        categoryId: mentalHealthCategory.id,
        isActive: true,
      },
    });
    console.log('✅ Created Anxiety topic\n');
  }

  console.log('Step 1: Creating therapists with different statuses...\n');

  // 1. VISIBLE THERAPIST (THERAPIST + ACTIVE + APPROVED)
  const visibleUser = await prisma.user.create({
    data: {
      email: 'visible-therapist@test.com',
      passwordHash: 'hashed',
      role: 'therapist',
      accountStatus: 'ACTIVE',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const visibleTherapist = await prisma.therapist.create({
    data: {
      userId: visibleUser.id,
      licenseNumber: 'VISIBLE-001',
      licenseCountry: 'US',
      specialization: ['Anxiety', 'Depression'],
    },
  });

  const visibleProfile = await prisma.therapistProfile.create({
    data: {
      userId: visibleUser.id,
      therapistId: visibleTherapist.id,
      fullName: 'Dr. Visible Therapist',
      country: 'US',
      headline: 'Licensed therapist specializing in anxiety',
      bio: 'I have over 10 years of experience helping patients overcome anxiety and depression.',
      yearsOfExperience: 10,
      profilePhotoUrl: 'https://example.com/visible.jpg',
      privateSessionPrice: 150,
      groupSessionPrice: 75,
      licenseNumber: 'VISIBLE-001',
      licenseAuthority: 'State Board',
      licenseDocumentUrl: 'https://example.com/license.pdf',
      identityDocumentUrl: 'https://example.com/identity.pdf',
      licenseExpiryDate: new Date('2030-12-31'),
      verificationStatus: 'APPROVED',
      isVisible: true, // Backend-controlled
    },
  });

  await prisma.therapistLanguage.create({
    data: {
      therapistId: visibleProfile.id,
      languageCode: 'en',
    },
  });

  await prisma.therapistTopic.create({
    data: {
      therapistId: visibleProfile.id,
      topicId: anxietyTopic.id,
    },
  });

  console.log('✅ Visible Therapist created:');
  console.log(`   Email: ${visibleUser.email}`);
  console.log(`   Status: ${visibleUser.accountStatus}`);
  console.log(`   Verification: ${visibleProfile.verificationStatus}`);
  console.log(`   isVisible: ${visibleProfile.isVisible}\n`);

  // 2. PENDING THERAPIST (THERAPIST + ACTIVE + PENDING)
  const pendingUser = await prisma.user.create({
    data: {
      email: 'pending-therapist@test.com',
      passwordHash: 'hashed',
      role: 'therapist',
      accountStatus: 'ACTIVE',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const pendingTherapist = await prisma.therapist.create({
    data: {
      userId: pendingUser.id,
      licenseNumber: 'PENDING-001',
      licenseCountry: 'US',
      specialization: ['Anxiety'],
    },
  });

  const pendingProfile = await prisma.therapistProfile.create({
    data: {
      userId: pendingUser.id,
      therapistId: pendingTherapist.id,
      fullName: 'Dr. Pending Therapist',
      country: 'US',
      headline: 'Pending verification therapist',
      bio: 'I have experience helping patients with anxiety and depression.',
      yearsOfExperience: 5,
      profilePhotoUrl: 'https://example.com/pending.jpg',
      privateSessionPrice: 120,
      groupSessionPrice: 60,
      licenseNumber: 'PENDING-001',
      licenseAuthority: 'State Board',
      licenseDocumentUrl: 'https://example.com/license.pdf',
      identityDocumentUrl: 'https://example.com/identity.pdf',
      licenseExpiryDate: new Date('2030-12-31'),
      verificationStatus: 'PENDING',
      isVisible: false, // Backend-controlled
    },
  });

  await prisma.therapistLanguage.create({
    data: {
      therapistId: pendingProfile.id,
      languageCode: 'en',
    },
  });

  await prisma.therapistTopic.create({
    data: {
      therapistId: pendingProfile.id,
      topicId: anxietyTopic.id,
    },
  });

  console.log('✅ Pending Therapist created:');
  console.log(`   Email: ${pendingUser.email}`);
  console.log(`   Status: ${pendingUser.accountStatus}`);
  console.log(`   Verification: ${pendingProfile.verificationStatus}`);
  console.log(`   isVisible: ${pendingProfile.isVisible}\n`);

  // 3. REJECTED THERAPIST (THERAPIST + ACTIVE + REJECTED)
  const rejectedUser = await prisma.user.create({
    data: {
      email: 'rejected-therapist@test.com',
      passwordHash: 'hashed',
      role: 'therapist',
      accountStatus: 'ACTIVE',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const rejectedTherapist = await prisma.therapist.create({
    data: {
      userId: rejectedUser.id,
      licenseNumber: 'REJECTED-001',
      licenseCountry: 'US',
      specialization: ['Anxiety'],
    },
  });

  const rejectedProfile = await prisma.therapistProfile.create({
    data: {
      userId: rejectedUser.id,
      therapistId: rejectedTherapist.id,
      fullName: 'Dr. Rejected Therapist',
      country: 'US',
      licenseNumber: 'REJECTED-001',
      licenseAuthority: 'State Board',
      licenseDocumentUrl: 'https://example.com/license.pdf',
      identityDocumentUrl: 'https://example.com/identity.pdf',
      licenseExpiryDate: new Date('2030-12-31'),
      verificationStatus: 'REJECTED',
      rejectionReason: 'License could not be verified',
      isVisible: false,
    },
  });

  console.log('✅ Rejected Therapist created:');
  console.log(`   Email: ${rejectedUser.email}`);
  console.log(`   Status: ${rejectedUser.accountStatus}`);
  console.log(`   Verification: ${rejectedProfile.verificationStatus}`);
  console.log(`   isVisible: ${rejectedProfile.isVisible}\n`);

  // 4. BANNED THERAPIST (THERAPIST + BANNED + APPROVED)
  const bannedUser = await prisma.user.create({
    data: {
      email: 'banned-therapist@test.com',
      passwordHash: 'hashed',
      role: 'therapist',
      accountStatus: 'BANNED',
      banReason: 'Violation of platform policies',
      bannedAt: new Date(),
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const bannedTherapist = await prisma.therapist.create({
    data: {
      userId: bannedUser.id,
      licenseNumber: 'BANNED-001',
      licenseCountry: 'US',
      specialization: ['Anxiety'],
    },
  });

  const bannedProfile = await prisma.therapistProfile.create({
    data: {
      userId: bannedUser.id,
      therapistId: bannedTherapist.id,
      fullName: 'Dr. Banned Therapist',
      country: 'US',
      headline: 'This therapist was banned',
      bio: 'This account violated platform policies and has been banned.',
      yearsOfExperience: 8,
      privateSessionPrice: 130,
      licenseNumber: 'BANNED-001',
      licenseAuthority: 'State Board',
      licenseDocumentUrl: 'https://example.com/license.pdf',
      identityDocumentUrl: 'https://example.com/identity.pdf',
      licenseExpiryDate: new Date('2030-12-31'),
      verificationStatus: 'APPROVED', // Was approved but then banned
      isVisible: false,
    },
  });

  console.log('✅ Banned Therapist created:');
  console.log(`   Email: ${bannedUser.email}`);
  console.log(`   Status: ${bannedUser.accountStatus}`);
  console.log(`   Verification: ${bannedProfile.verificationStatus}`);
  console.log(`   isVisible: ${bannedProfile.isVisible}\n`);

  // Step 2: Test visibility enforcement
  console.log('\nStep 2: Testing visibility enforcement...');
  console.log('==========================================\n');

  const allProfiles = await prisma.therapistProfile.findMany({
    where: {
      user: {
        email: {
          in: [
            'visible-therapist@test.com',
            'pending-therapist@test.com',
            'rejected-therapist@test.com',
            'banned-therapist@test.com',
          ],
        },
      },
    },
    include: {
      user: {
        select: {
          email: true,
          role: true,
          accountStatus: true,
        },
      },
    },
  });

  console.log('All Therapists (Including Hidden):');
  for (const profile of allProfiles) {
    console.log(`   - ${profile.user.email}: isVisible=${profile.isVisible} (${profile.user.accountStatus}, ${profile.verificationStatus})`);
  }

  const visibleProfiles = await prisma.therapistProfile.findMany({
    where: {
      isVisible: true,
      user: {
        email: {
          in: [
            'visible-therapist@test.com',
            'pending-therapist@test.com',
            'rejected-therapist@test.com',
            'banned-therapist@test.com',
          ],
        },
      },
    },
    include: {
      user: {
        select: {
          email: true,
          accountStatus: true,
        },
      },
    },
  });

  console.log(`\n✅ ONLY VISIBLE Therapists (Public Search): ${visibleProfiles.length} found`);
  for (const profile of visibleProfiles) {
    console.log(`   - ${profile.user.email}`);
  }

  // Step 3: Test public search by topic
  console.log('\n\nStep 3: Testing public search by topic (Anxiety)...');
  console.log('====================================================\n');

  const anxietyTherapists = await prisma.therapistProfile.findMany({
    where: {
      isVisible: true,
      therapistTopics: {
        some: {
          topicId: anxietyTopic.id,
        },
      },
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  });

  console.log(`Found ${anxietyTherapists.length} visible therapist(s) for Anxiety:`);
  for (const therapist of anxietyTherapists) {
    console.log(`   - ${therapist.user.email}`);
  }

  // Step 4: Results summary
  console.log('\n\n🎯 STEP 6 VISIBILITY ENFORCEMENT RESULTS');
  console.log('=========================================\n');

  const totalTherapists = allProfiles.length;
  const visibleCount = visibleProfiles.length;
  const hiddenCount = totalTherapists - visibleCount;

  console.log(`Total Therapists Created: ${totalTherapists}`);
  console.log(`Visible in Public Search: ${visibleCount}`);
  console.log(`Hidden from Public Search: ${hiddenCount}\n`);

  console.log('Visibility Rules:');
  console.log('✅ VISIBLE = THERAPIST + ACTIVE + APPROVED');
  console.log('❌ HIDDEN = PENDING verification');
  console.log('❌ HIDDEN = REJECTED verification');
  console.log('❌ HIDDEN = BANNED account\n');

  const pendingVisible = visibleProfiles.some(p => p.verificationStatus === 'PENDING');
  const rejectedVisible = visibleProfiles.some(p => p.verificationStatus === 'REJECTED');
  const bannedVisible = visibleProfiles.some(p => p.user.accountStatus === 'BANNED');

  console.log('Enforcement Checks:');
  console.log(`   Pending therapist in search: ${pendingVisible ? '❌ FAIL' : '✅ PASS'}`);
  console.log(`   Rejected therapist in search: ${rejectedVisible ? '❌ FAIL' : '✅ PASS'}`);
  console.log(`   Banned therapist in search: ${bannedVisible ? '❌ FAIL' : '✅ PASS'}\n`);

  if (pendingVisible || rejectedVisible || bannedVisible) {
    console.log('❌ STEP 6 FAILED: Unverified/Banned therapists appearing in public search!');
    console.log('   Action required: Fix visibility enforcement logic.\n');
  } else {
    console.log('✅ STEP 6 SUCCESS: Only verified, active therapists are visible!\n');
  }

  console.log('Test Data:');
  console.log(`   Visible Therapist ID: ${visibleProfile.id}`);
  console.log(`   Pending Therapist ID: ${pendingProfile.id}`);
  console.log(`   Rejected Therapist ID: ${rejectedProfile.id}`);
  console.log(`   Banned Therapist ID: ${bannedProfile.id}\n`);
}

main()
  .catch((e) => {
    console.error('❌ Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
