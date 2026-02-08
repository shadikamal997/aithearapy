import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ============================================
  // 1️⃣ REGION SETTINGS (CRITICAL)
  // ============================================
  
  console.log('📍 Seeding region settings...');
  
  const regions = [
    {
      country: 'US',
      regulation: 'HIPAA',
      aiAllowed: true,
      recordingAllowed: true,
      crisisFlow: 'direct_911',
    },
    {
      country: 'EU',
      regulation: 'GDPR',
      aiAllowed: true,
      recordingAllowed: true,
      crisisFlow: 'therapist_approval',
    },
    {
      country: 'UK',
      regulation: 'UK_GDPR',
      aiAllowed: true,
      recordingAllowed: true,
      crisisFlow: 'therapist_approval',
    },
    {
      country: 'CA',
      regulation: 'PIPEDA',
      aiAllowed: true,
      recordingAllowed: true,
      crisisFlow: 'supervisor_review',
    },
    {
      country: 'AU',
      regulation: 'PRIVACY_ACT_1988',
      aiAllowed: true,
      recordingAllowed: true,
      crisisFlow: 'direct_emergency',
    },
  ];

  for (const region of regions) {
    await prisma.regionSetting.upsert({
      where: { country: region.country },
      update: region,
      create: region,
    });
  }

  console.log('✅ Region settings seeded');

  // ============================================
  // 2️⃣ DEMO ADMIN USER
  // ============================================
  
  console.log('👤 Creating demo admin user...');

  const adminPassword = await bcrypt.hash('admin123!', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@therapy-platform.com' },
    update: {},
    create: {
      email: 'admin@therapy-platform.com',
      passwordHash: adminPassword,
      role: 'admin',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: {
      userId: adminUser.id,
      aiEnabled: true,
      preferredTone: 'professional',
      preferredLanguage: 'en',
    },
  });

  console.log('✅ Admin user created');

  // ============================================
  // 3️⃣ DEMO THERAPIST
  // ============================================
  
  console.log('🩺 Creating demo therapist...');

  const therapistPassword = await bcrypt.hash('therapist123!', 10);

  const therapistUser = await prisma.user.upsert({
    where: { email: 'therapist@therapy-platform.com' },
    update: {},
    create: {
      email: 'therapist@therapy-platform.com',
      passwordHash: therapistPassword,
      role: 'therapist',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const therapist = await prisma.therapist.upsert({
    where: { userId: therapistUser.id },
    update: {},
    create: {
      userId: therapistUser.id,
      licenseNumber: 'PSY-12345-US',
      licenseCountry: 'US',
      specialization: ['Cognitive Behavioral Therapy', 'Trauma-Informed Care', 'Anxiety'],
      aiMode: 'assist',
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: therapistUser.id },
    update: {},
    create: {
      userId: therapistUser.id,
      aiEnabled: true,
      preferredTone: 'empathetic',
      preferredLanguage: 'en',
    },
  });

  // Consent records for therapist
  await prisma.consentRecord.create({
    data: {
      userId: therapistUser.id,
      consentType: 'ai_use',
      version: '1.0.0',
    },
  });

  await prisma.consentRecord.create({
    data: {
      userId: therapistUser.id,
      consentType: 'data_processing',
      version: '1.0.0',
    },
  });

  console.log('✅ Therapist created');

  // ============================================
  // 4️⃣ DEMO CLIENT
  // ============================================
  
  console.log('🧑 Creating demo client...');

  const clientPassword = await bcrypt.hash('client123!', 10);

  const clientUser = await prisma.user.upsert({
    where: { email: 'client@therapy-platform.com' },
    update: {},
    create: {
      email: 'client@therapy-platform.com',
      passwordHash: clientPassword,
      role: 'client',
      country: 'US',
      language: 'en',
      timezone: 'America/New_York',
    },
  });

  const client = await prisma.client.upsert({
    where: { userId: clientUser.id },
    update: {},
    create: {
      userId: clientUser.id,
      therapistId: therapist.id,
      aiAllowed: true,
      notes: 'New client, referred for anxiety management',
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: clientUser.id },
    update: {},
    create: {
      userId: clientUser.id,
      aiEnabled: true,
      preferredTone: 'supportive',
      preferredLanguage: 'en',
    },
  });

  // Consent records for client
  await prisma.consentRecord.create({
    data: {
      userId: clientUser.id,
      consentType: 'ai_use',
      version: '1.0.0',
    },
  });

  await prisma.consentRecord.create({
    data: {
      userId: clientUser.id,
      consentType: 'treatment',
      version: '1.0.0',
    },
  });

  await prisma.consentRecord.create({
    data: {
      userId: clientUser.id,
      consentType: 'recording',
      version: '1.0.0',
    },
  });

  console.log('✅ Client created');

  // ============================================
  // 5️⃣ DEMO SESSION
  // ============================================
  
  console.log('📅 Creating demo session...');

  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 7); // 1 week from now

  const session = await prisma.session.create({
    data: {
      therapistId: therapist.id,
      clientId: client.id,
      sessionType: 'private',
      scheduledAt: futureDate,
      durationMinutes: 50,
      status: 'scheduled',
      languageCode: 'en',
    },
  });

  console.log('✅ Demo session created');

  // ============================================
  // 6️⃣ DEMO MOOD LOGS
  // ============================================
  
  console.log('📊 Creating demo mood logs...');

  const today = new Date();
  
  for (let i = 7; i >= 0; i--) {
    const logDate = new Date(today);
    logDate.setDate(logDate.getDate() - i);
    
    await prisma.moodLog.create({
      data: {
        clientId: client.id,
        moodScore: Math.floor(Math.random() * 3) + 5, // 5-7
        energyScore: Math.floor(Math.random() * 3) + 6, // 6-8
        anxietyScore: Math.floor(Math.random() * 3) + 4, // 4-6
        note: i === 0 ? 'Feeling better today' : null,
        loggedAt: logDate,
      },
    });
  }

  console.log('✅ Mood logs created');

  // ============================================
  // 7️⃣ DEMO AI DRAFT & APPROVAL WORKFLOW
  // ============================================
  
  console.log('🤖 Creating demo AI draft...');

  const aiDraft = await prisma.aiDraft.create({
    data: {
      sessionId: session.id,
      agentType: 'note_taker',
      draftType: 'summary',
      content: `
**Session Summary (AI-Generated Draft)**

Client appeared calm and engaged throughout the session. 

Key Topics Discussed:
- Recent anxiety triggers at work
- Coping strategies for stress management
- Progress on breathing exercises

Client Mood: 6/10
Energy Level: 7/10

Recommended Follow-up:
- Continue daily mood tracking
- Practice mindfulness exercises
- Review progress in next session

*Note: This is an AI-generated draft requiring therapist approval.*
      `.trim(),
    },
  });

  // Create pending approval
  await prisma.aiApproval.create({
    data: {
      aiDraftId: aiDraft.id,
      therapistId: therapist.id,
      status: 'pending',
    },
  });

  console.log('✅ AI draft and approval workflow created');

  // ============================================
  // 8️⃣ DEMO AI ACTIVITY LOG
  // ============================================
  
  console.log('📝 Creating demo AI activity log...');

  await prisma.aiActivityLog.create({
    data: {
      userId: therapistUser.id,
      agent: 'note_taker',
      action: 'generate_summary',
      region: 'US',
      metadata: {
        inputSummary: 'Session audio transcription (50 minutes)',
        outputSummary: 'Generated session summary draft with key points and recommendations',
      },
    },
  });

  console.log('✅ AI activity log created');

  // ============================================
  // 9️⃣ SUMMARY
  // ============================================
  
  console.log('');
  console.log('🎉 Database seed completed successfully!');
  console.log('');
  console.log('📊 Created:');
  console.log('  ✅ 5 region settings (US, EU, UK, CA, AU)');
  console.log('  ✅ 3 demo users (admin, therapist, client)');
  console.log('  ✅ 1 therapist profile');
  console.log('  ✅ 1 client profile');
  console.log('  ✅ 1 scheduled session');
  console.log('  ✅ 8 mood log entries');
  console.log('  ✅ 1 AI draft with approval workflow');
  console.log('  ✅ 1 AI activity log');
  console.log('  ✅ 6 consent records');
  console.log('');
  console.log('🔑 Demo Credentials:');
  console.log('  Admin:     admin@therapy-platform.com / admin123!');
  console.log('  Therapist: therapist@therapy-platform.com / therapist123!');
  console.log('  Client:    client@therapy-platform.com / client123!');
  console.log('');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:');
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
