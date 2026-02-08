import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

interface CreateTopicDto {
  name: string;
  categoryId: string;
}

interface CreateCategoryDto {
  name: string;
}

@Injectable()
export class TopicService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get all active topic categories with their topics
   */
  async getActiveCategories() {
    return this.prisma.topicCategory.findMany({
      where: { isActive: true },
      include: {
        topics: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get all active topics (flat list)
   */
  async getActiveTopics() {
    return this.prisma.topic.findMany({
      where: { isActive: true },
      include: {
        category: true,
      },
      orderBy: [
        { category: { name: 'asc' } },
        { name: 'asc' },
      ],
    });
  }

  /**
   * Get topic by ID
   */
  async getTopicById(id: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    return topic;
  }

  /**
   * Get topics by IDs (with validation)
   */
  async getTopicsByIds(ids: string[]) {
    const topics = await this.prisma.topic.findMany({
      where: {
        id: { in: ids },
      },
      include: { category: true },
    });

    // Validate all IDs exist
    if (topics.length !== ids.length) {
      throw new NotFoundException('One or more topics not found');
    }

    return topics;
  }

  /**
   * Validate that all topic IDs exist and are active
   */
  async validateTopicIds(ids: string[]): Promise<boolean> {
    if (!ids || ids.length === 0) {
      throw new BadRequestException('At least one topic is required');
    }

    const topics = await this.prisma.topic.findMany({
      where: {
        id: { in: ids },
        isActive: true,
      },
    });

    if (topics.length !== ids.length) {
      throw new BadRequestException('One or more topics are invalid or inactive');
    }

    return true;
  }

  /**
   * Check if therapist supports specific topics
   */
  async therapistSupportsTopics(therapistId: string, topicIds: string[]): Promise<boolean> {
    const therapistTopics = await this.prisma.therapistTopic.findMany({
      where: {
        therapistId,
        topicId: { in: topicIds },
      },
    });

    return therapistTopics.length === topicIds.length;
  }

  /**
   * Get therapists who support specific topics
   */
  async getTherapistsByTopics(topicIds: string[]) {
    return this.prisma.therapistProfile.findMany({
      where: {
        therapistTopics: {
          some: {
            topicId: { in: topicIds },
          },
        },
        verificationStatus: 'APPROVED',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
        therapistTopics: {
          include: {
            topic: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * ADMIN: Create new topic
   */
  async createTopic(data: CreateTopicDto, adminId: string) {
    // Verify category exists
    const category = await this.prisma.topicCategory.findUnique({
      where: { id: data.categoryId },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    // Check for duplicate
    const existing = await this.prisma.topic.findUnique({
      where: {
        name_categoryId: {
          name: data.name,
          categoryId: data.categoryId,
        },
      },
    });

    if (existing) {
      throw new BadRequestException('Topic already exists in this category');
    }

    const topic = await this.prisma.topic.create({
      data: {
        name: data.name,
        categoryId: data.categoryId,
        isActive: true,
      },
      include: { category: true },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_created',
        region: 'US',
        metadata: {
          topicId: topic.id,
          topicName: topic.name,
          categoryId: topic.categoryId,
          categoryName: category.name,
        },
      },
    });

    return topic;
  }

  /**
   * ADMIN: Create new category
   */
  async createCategory(data: CreateCategoryDto, adminId: string) {
    // Check for duplicate
    const existing = await this.prisma.topicCategory.findUnique({
      where: { name: data.name },
    });

    if (existing) {
      throw new BadRequestException('Category already exists');
    }

    const category = await this.prisma.topicCategory.create({
      data: {
        name: data.name,
        isActive: true,
      },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_category_created',
        region: 'US',
        metadata: {
          categoryId: category.id,
          categoryName: category.name,
        },
      },
    });

    return category;
  }

  /**
   * ADMIN: Activate topic
   */
  async activateTopic(id: string, adminId: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    if (topic.isActive) {
      throw new BadRequestException('Topic is already active');
    }

    const updated = await this.prisma.topic.update({
      where: { id },
      data: { isActive: true },
      include: { category: true },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_activated',
        region: 'US',
        metadata: {
          topicId: id,
          topicName: topic.name,
        },
      },
    });

    return updated;
  }

  /**
   * ADMIN: Deactivate topic
   * Topic is hidden from UI but preserved for historical data
   */
  async deactivateTopic(id: string, adminId: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    if (!topic.isActive) {
      throw new BadRequestException('Topic is already inactive');
    }

    const updated = await this.prisma.topic.update({
      where: { id },
      data: { isActive: false },
      include: { category: true },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_deactivated',
        region: 'US',
        metadata: {
          topicId: id,
          topicName: topic.name,
        },
      },
    });

    return updated;
  }

  /**
   * ADMIN: Activate category
   */
  async activateCategory(id: string, adminId: string) {
    const category = await this.prisma.topicCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (category.isActive) {
      throw new BadRequestException('Category is already active');
    }

    const updated = await this.prisma.topicCategory.update({
      where: { id },
      data: { isActive: true },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_category_activated',
        region: 'US',
        metadata: {
          categoryId: id,
          categoryName: category.name,
        },
      },
    });

    return updated;
  }

  /**
   * ADMIN: Deactivate category
   */
  async deactivateCategory(id: string, adminId: string) {
    const category = await this.prisma.topicCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (!category.isActive) {
      throw new BadRequestException('Category is already inactive');
    }

    const updated = await this.prisma.topicCategory.update({
      where: { id },
      data: { isActive: false },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'topic_category_deactivated',
        region: 'US',
        metadata: {
          categoryId: id,
          categoryName: category.name,
        },
      },
    });

    return updated;
  }
}
