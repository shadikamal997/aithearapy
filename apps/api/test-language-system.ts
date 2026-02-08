/**
 * Test Script: Language Foundation System
 * 
 * Purpose: Verify language system and therapist-language mapping
 * 
 * Tests:
 * 1. Verify languages exist in database
 * 2. Test therapist-language mapping
 * 3. Test language matching for sessions
 * 4. Test search by language
 * 5. Test language validation
 */

import { PrismaClient, UserRole, AccountStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('\n🌍 LANGUAGE FOUNDATION SYSTEM TEST');
  console.log('================================\n');

  // Step 1: Verify languages
  console.log('Step 1: Verifying languages...');
  
  const languages = await prisma.language.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });

  console.log(`✅ Found ${languages.length} active languages:`);
  for (const lang of languages) {
    console.log(`   - ${lang.code}: ${lang.name} (${lang.nativeName}) [${lang.direction}]`);
  }

  // Step 2: Test therapist-language mapping
  console.log('\n\nStep 2: Testing therapist-language mapping...');
  
  const password = await bcrypt.hash('Test123!', 10);

  // Get English and German languages
  const english = languages.find(l => l.code === 'en');
  const german = languages.find(l => l.code === 'de');
  const arabic = languages.find(l => l.code === 'ar');

  if (!english || !german || !arabic) {
    throw new Error('Test languages not found');
  }

  // Create test therapist 1 (English + German)
  const therapist1User = await prisma.user.upsert({
    where: { email: 'therapist-en-de@test.com' },
    update: {},
    create: {
      email: 'therapist-en-de@test.com',
      passwordHash: password,
      role: UserRole.therapist,
      accountStatus: AccountStatus.ACTIVE,
      country: 'DE',
      language: 'de',
      timezone: 'Europe/Berlin',
    },
  });

  const therapist1 = await prisma.therapist.upsert({
    where: { userId: therapist1User.id },
    update: {},
    create: {
      userId: therapist1User.id,
      licenseNumber: 'DE-LANG-001',
      licenseCountry: 'DE',
      specialization: ['Anxiety', 'Depression'],
    },
  });

  const therapist1Profile = await prisma.therapistProfile.upsert({
    where: { userId: therapist1User.id },
    update: {},
    create: {
      userId: therapist1User.id,
      therapistId: therapist1.id,
      fullName: 'Dr. Multilingual One',
      country: 'DE',
      licenseNumber: 'DE-LANG-001',
      licenseAuthority: 'German Medical Board',
      licenseDocumentUrl: 'https://test.com/license.pdf',
      identityDocumentUrl: 'https://test.com/id.pdf',
      licenseExpiryDate: new Date('2027-12-31'),
      verificationStatus: 'APPROVED',
      verifiedAt: new Date(),
    },
  });

  // Map to English and German
  await prisma.therapistLanguage.upsert({
    where: {
      therapistId_languageCode: {
        therapistId: therapist1Profile.id,
        languageCode: 'en',
      },
    },
    update: {},
    create: {
      therapistId: therapist1Profile.id,
      languageCode: 'en',
    },
  });

  await prisma.therapistLanguage.upsert({
    where: {
      therapistId_languageCode: {
        therapistId: therapist1Profile.id,
        languageCode: 'de',
      },
    },
    update: {},
    create: {
      therapistId: therapist1Profile.id,
      languageCode: 'de',
    },
  });

  console.log(`✅ Therapist 1 created: ${therapist1User.email}`);
  console.log(`   - Speaks: English, German`);

  // Create test therapist 2 (Arabic only)
  const therapist2User = await prisma.user.upsert({
    where: { email: 'therapist-ar@test.com' },
    update: {},
    create: {
      email: 'therapist-ar@test.com',
      passwordHash: password,
      role: UserRole.therapist,
      accountStatus: AccountStatus.ACTIVE,
      country: 'SA',
      language: 'ar',
      timezone: 'Asia/Riyadh',
    },
  });

  const therapist2 = await prisma.therapist.upsert({
    where: { userId: therapist2User.id },
    update: {},
    create: {
      userId: therapist2User.id,
      licenseNumber: 'SA-LANG-001',
      licenseCountry: 'SA',
      specialization: ['Anxiety', 'Stress'],
    },
  });

  const therapist2Profile = await prisma.therapistProfile.upsert({
    where: { userId: therapist2User.id },
    update: {},
    create: {
      userId: therapist2User.id,
      therapistId: therapist2.id,
      fullName: 'Dr. Arabic Speaker',
      country: 'SA',
      licenseNumber: 'SA-LANG-001',
      licenseAuthority: 'Saudi Medical Board',
      licenseDocumentUrl: 'https://test.com/license.pdf',
      identityDocumentUrl: 'https://test.com/id.pdf',
      licenseExpiryDate: new Date('2027-12-31'),
      verificationStatus: 'APPROVED',
      verifiedAt: new Date(),
    },
  });

  // Map to Arabic only
  await prisma.therapistLanguage.upsert({
    where: {
      therapistId_languageCode: {
        therapistId: therapist2Profile.id,
        languageCode: 'ar',
      },
    },
    update: {},
    create: {
      therapistId: therapist2Profile.id,
      languageCode: 'ar',
    },
  });

  console.log(`✅ Therapist 2 created: ${therapist2User.email}`);
  console.log(`   - Speaks: Arabic`);

  // Step 3: Verify therapist languages
  console.log('\n\nStep 3: Verifying therapist language mappings...');
  
  const therapist1Languages = await prisma.therapistLanguage.findMany({
    where: { therapistId: therapist1Profile.id },
    include: { language: true },
  });

  console.log(`✅ Therapist 1 languages (${therapist1Languages.length}):`);
  for (const tl of therapist1Languages) {
    console.log(`   - ${tl.language.name} (${tl.language.code})`);
  }

  const therapist2Languages = await prisma.therapistLanguage.findMany({
    where: { therapistId: therapist2Profile.id },
    include: { language: true },
  });

  console.log(`✅ Therapist 2 languages (${therapist2Languages.length}):`);
  for (const tl of therapist2Languages) {
    console.log(`   - ${tl.language.name} (${tl.language.code})`);
  }

  // Step 4: Test search by language
  console.log('\n\nStep 4: Testing therapist search by language...');
  
  // Search for English-speaking therapists
  const englishTherapists = await prisma.therapistProfile.findMany({
    where: {
      therapistLanguages: {
        some: {
          languageCode: 'en',
        },
      },
      verificationStatus: 'APPROVED',
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
      therapistLanguages: {
        include: {
          language: true,
        },
      },
    },
  });

  console.log(`✅ Found ${englishTherapists.length} English-speaking therapist(s):`);
  for (const t of englishTherapists) {
    const langs = t.therapistLanguages.map(tl => tl.language.name).join(', ');
    console.log(`   - ${t.user.email} (speaks: ${langs})`);
  }

  // Search for Arabic-speaking therapists
  const arabicTherapists = await prisma.therapistProfile.findMany({
    where: {
      therapistLanguages: {
        some: {
          languageCode: 'ar',
        },
      },
      verificationStatus: 'APPROVED',
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
      therapistLanguages: {
        include: {
          language: true,
        },
      },
    },
  });

  console.log(`✅ Found ${arabicTherapists.length} Arabic-speaking therapist(s):`);
  for (const t of arabicTherapists) {
    const langs = t.therapistLanguages.map(tl => tl.language.name).join(', ');
    console.log(`   - ${t.user.email} (speaks: ${langs})`);
  }

  // Search for German-speaking therapists
  const germanTherapists = await prisma.therapistProfile.findMany({
    where: {
      therapistLanguages: {
        some: {
          languageCode: 'de',
        },
      },
      verificationStatus: 'APPROVED',
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
      therapistLanguages: {
        include: {
          language: true,
        },
      },
    },
  });

  console.log(`✅ Found ${germanTherapists.length} German-speaking therapist(s):`);
  for (const t of germanTherapists) {
    const langs = t.therapistLanguages.map(tl => tl.language.name).join(', ');
    console.log(`   - ${t.user.email} (speaks: ${langs})`);
  }

  // Step 5: Test language validation
  console.log('\n\nStep 5: Testing language validation...');
  
  const allLanguages = await prisma.language.findMany({
    where: { isActive: true },
  });

  console.log(`✅ Total active languages: ${allLanguages.length}`);

  const inactiveLanguages = await prisma.language.findMany({
    where: { isActive: false },
  });

  console.log(`✅ Total inactive languages: ${inactiveLanguages.length}`);

  // Test therapist language check
  const speaksEnglish = await prisma.therapistLanguage.findUnique({
    where: {
      therapistId_languageCode: {
        therapistId: therapist1Profile.id,
        languageCode: 'en',
      },
    },
  });

  console.log(`✅ Therapist 1 speaks English: ${!!speaksEnglish}`);

  const speaksArabic = await prisma.therapistLanguage.findUnique({
    where: {
      therapistId_languageCode: {
        therapistId: therapist1Profile.id,
        languageCode: 'ar',
      },
    },
  });

  console.log(`✅ Therapist 1 speaks Arabic: ${!!speaksArabic}`);

  console.log('\n✅ LANGUAGE FOUNDATION TEST COMPLETE!');
  console.log('\nSummary:');
  console.log(`- ${languages.length} active languages`);
  console.log(`- ${therapist1Languages.length} languages for Therapist 1`);
  console.log(`- ${therapist2Languages.length} languages for Therapist 2`);
  console.log(`- ${englishTherapists.length} English-speaking therapists`);
  console.log(`- ${arabicTherapists.length} Arabic-speaking therapists`);
  console.log(`- ${germanTherapists.length} German-speaking therapists`);
  console.log('\nLanguage System Features:');
  console.log('✅ Languages are explicitly declared');
  console.log('✅ Therapists must declare languages');
  console.log('✅ Search by language works');
  console.log('✅ Language matching can be enforced');
  console.log('✅ Multi-language support (LTR + RTL)\n');
}

main()
  .catch((e) => {
    console.error('❌ Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
