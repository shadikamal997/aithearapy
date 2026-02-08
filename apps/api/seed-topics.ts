/**
 * Seed Script: Topic Taxonomy
 * 
 * Purpose: Create initial topic categories and topics
 * This is the single source of truth for support topics
 * 
 * Categories:
 * 1. Addictions
 * 2. Mental & Emotional Health
 * 3. Life & Relationships
 * 4. Self & Identity
 * 5. Grief & Crisis (Non-Emergency)
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('\n🏷️  SEEDING TOPIC TAXONOMY');
  console.log('================================\n');

  // 1. ADDICTIONS
  console.log('Creating category: Addictions...');
  const addictions = await prisma.topicCategory.upsert({
    where: { name: 'Addictions' },
    update: {},
    create: {
      name: 'Addictions',
      isActive: true,
    },
  });

  const addictionTopics = [
    'Alcohol addiction',
    'Drug addiction',
    'Gambling addiction',
    'Pornography addiction',
    'Gaming addiction',
  ];

  for (const topicName of addictionTopics) {
    await prisma.topic.upsert({
      where: {
        name_categoryId: {
          name: topicName,
          categoryId: addictions.id,
        },
      },
      update: {},
      create: {
        name: topicName,
        categoryId: addictions.id,
        isActive: true,
      },
    });
    console.log(`  ✅ ${topicName}`);
  }

  // 2. MENTAL & EMOTIONAL HEALTH
  console.log('\nCreating category: Mental & Emotional Health...');
  const mentalHealth = await prisma.topicCategory.upsert({
    where: { name: 'Mental & Emotional Health' },
    update: {},
    create: {
      name: 'Mental & Emotional Health',
      isActive: true,
    },
  });

  const mentalHealthTopics = [
    'Anxiety',
    'Depression',
    'Panic attacks',
    'PTSD / trauma',
    'OCD',
    'Burnout',
    'Stress',
  ];

  for (const topicName of mentalHealthTopics) {
    await prisma.topic.upsert({
      where: {
        name_categoryId: {
          name: topicName,
          categoryId: mentalHealth.id,
        },
      },
      update: {},
      create: {
        name: topicName,
        categoryId: mentalHealth.id,
        isActive: true,
      },
    });
    console.log(`  ✅ ${topicName}`);
  }

  // 3. LIFE & RELATIONSHIPS
  console.log('\nCreating category: Life & Relationships...');
  const relationships = await prisma.topicCategory.upsert({
    where: { name: 'Life & Relationships' },
    update: {},
    create: {
      name: 'Life & Relationships',
      isActive: true,
    },
  });

  const relationshipTopics = [
    'Relationships',
    'Divorce / breakup',
    'Family conflict',
    'Parenting stress',
    'Loneliness',
  ];

  for (const topicName of relationshipTopics) {
    await prisma.topic.upsert({
      where: {
        name_categoryId: {
          name: topicName,
          categoryId: relationships.id,
        },
      },
      update: {},
      create: {
        name: topicName,
        categoryId: relationships.id,
        isActive: true,
      },
    });
    console.log(`  ✅ ${topicName}`);
  }

  // 4. SELF & IDENTITY
  console.log('\nCreating category: Self & Identity...');
  const selfIdentity = await prisma.topicCategory.upsert({
    where: { name: 'Self & Identity' },
    update: {},
    create: {
      name: 'Self & Identity',
      isActive: true,
    },
  });

  const selfTopics = [
    'Self-esteem',
    'Confidence',
    'Purpose / meaning',
    'Life transitions',
  ];

  for (const topicName of selfTopics) {
    await prisma.topic.upsert({
      where: {
        name_categoryId: {
          name: topicName,
          categoryId: selfIdentity.id,
        },
      },
      update: {},
      create: {
        name: topicName,
        categoryId: selfIdentity.id,
        isActive: true,
      },
    });
    console.log(`  ✅ ${topicName}`);
  }

  // 5. GRIEF & CRISIS (NON-EMERGENCY)
  console.log('\nCreating category: Grief & Crisis (Non-Emergency)...');
  const griefCrisis = await prisma.topicCategory.upsert({
    where: { name: 'Grief & Crisis (Non-Emergency)' },
    update: {},
    create: {
      name: 'Grief & Crisis (Non-Emergency)',
      isActive: true,
    },
  });

  const griefTopics = [
    'Grief / loss',
    'Major life changes',
    'Chronic illness coping',
  ];

  for (const topicName of griefTopics) {
    await prisma.topic.upsert({
      where: {
        name_categoryId: {
          name: topicName,
          categoryId: griefCrisis.id,
        },
      },
      update: {},
      create: {
        name: topicName,
        categoryId: griefCrisis.id,
        isActive: true,
      },
    });
    console.log(`  ✅ ${topicName}`);
  }

  // Summary
  console.log('\n📊 SUMMARY');
  console.log('================================');
  
  const categories = await prisma.topicCategory.findMany({
    include: {
      _count: {
        select: { topics: true },
      },
    },
  });

  for (const category of categories) {
    console.log(`✅ ${category.name}: ${category._count.topics} topics`);
  }

  const totalTopics = await prisma.topic.count();
  console.log(`\n✅ Total topics created: ${totalTopics}`);
  console.log('\n🎉 Topic taxonomy seeding complete!\n');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
