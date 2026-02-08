import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

interface CreateLanguageDto {
  code: string;
  name: string;
  nativeName: string;
  direction: 'LTR' | 'RTL';
}

@Injectable()
export class LanguageService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get all active languages
   */
  async getActiveLanguages() {
    return this.prisma.language.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get all languages (including inactive) - admin only
   */
  async getAllLanguages() {
    return this.prisma.language.findMany({
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get language by code
   */
  async getLanguageByCode(code: string) {
    const language = await this.prisma.language.findUnique({
      where: { code },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    return language;
  }

  /**
   * Validate that language code exists and is active
   */
  async validateLanguageCode(code: string): Promise<boolean> {
    const language = await this.prisma.language.findUnique({
      where: { code, isActive: true },
    });

    if (!language) {
      throw new BadRequestException(`Language '${code}' is invalid or inactive`);
    }

    return true;
  }

  /**
   * Validate that all language codes exist and are active
   */
  async validateLanguageCodes(codes: string[]): Promise<boolean> {
    if (!codes || codes.length === 0) {
      throw new BadRequestException('At least one language is required');
    }

    const languages = await this.prisma.language.findMany({
      where: {
        code: { in: codes },
        isActive: true,
      },
    });

    if (languages.length !== codes.length) {
      throw new BadRequestException('One or more languages are invalid or inactive');
    }

    return true;
  }

  /**
   * Check if therapist speaks specific language
   */
  async therapistSpeaksLanguage(therapistId: string, languageCode: string): Promise<boolean> {
    const mapping = await this.prisma.therapistLanguage.findUnique({
      where: {
        therapistId_languageCode: {
          therapistId,
          languageCode,
        },
      },
    });

    return !!mapping;
  }

  /**
   * Check if therapist speaks any of the specified languages
   */
  async therapistSpeaksLanguages(therapistId: string, languageCodes: string[]): Promise<boolean> {
    const mappings = await this.prisma.therapistLanguage.findMany({
      where: {
        therapistId,
        languageCode: { in: languageCodes },
      },
    });

    return mappings.length > 0;
  }

  /**
   * Get therapists who speak specific languages
   */
  async getTherapistsByLanguages(languageCodes: string[]) {
    return this.prisma.therapistProfile.findMany({
      where: {
        therapistLanguages: {
          some: {
            languageCode: { in: languageCodes },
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
        therapistLanguages: {
          include: {
            language: true,
          },
        },
      },
    });
  }

  /**
   * Get therapist languages
   */
  async getTherapistLanguages(therapistId: string) {
    return this.prisma.therapistLanguage.findMany({
      where: { therapistId },
      include: { language: true },
      orderBy: {
        language: {
          name: 'asc',
        },
      },
    });
  }

  /**
   * ADMIN: Create new language
   */
  async createLanguage(data: CreateLanguageDto, adminId: string) {
    // Check for duplicate
    const existing = await this.prisma.language.findUnique({
      where: { code: data.code },
    });

    if (existing) {
      throw new BadRequestException('Language code already exists');
    }

    const language = await this.prisma.language.create({
      data: {
        code: data.code.toLowerCase(),
        name: data.name,
        nativeName: data.nativeName,
        direction: data.direction,
        isActive: true,
      },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'language_created',
        region: 'US',
        metadata: {
          languageCode: language.code,
          languageName: language.name,
        },
      },
    });

    return language;
  }

  /**
   * ADMIN: Activate language
   */
  async activateLanguage(code: string, adminId: string) {
    const language = await this.prisma.language.findUnique({
      where: { code },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    if (language.isActive) {
      throw new BadRequestException('Language is already active');
    }

    const updated = await this.prisma.language.update({
      where: { code },
      data: { isActive: true },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'language_activated',
        region: 'US',
        metadata: {
          languageCode: code,
          languageName: language.name,
        },
      },
    });

    return updated;
  }

  /**
   * ADMIN: Deactivate language
   * Language is hidden from UI but preserved for historical sessions
   */
  async deactivateLanguage(code: string, adminId: string) {
    const language = await this.prisma.language.findUnique({
      where: { code },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    if (!language.isActive) {
      throw new BadRequestException('Language is already inactive');
    }

    const updated = await this.prisma.language.update({
      where: { code },
      data: { isActive: false },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'language_deactivated',
        region: 'US',
        metadata: {
          languageCode: code,
          languageName: language.name,
        },
      },
    });

    return updated;
  }

  /**
   * Search therapists by languages and topics
   */
  async searchTherapists(languageCodes: string[], topicIds?: string[]) {
    const where: any = {
      therapistLanguages: {
        some: {
          languageCode: { in: languageCodes },
        },
      },
      verificationStatus: 'APPROVED',
    };

    // Add topic filter if provided
    if (topicIds && topicIds.length > 0) {
      where.therapistTopics = {
        some: {
          topicId: { in: topicIds },
        },
      };
    }

    return this.prisma.therapistProfile.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
        therapistLanguages: {
          include: {
            language: true,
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
}
