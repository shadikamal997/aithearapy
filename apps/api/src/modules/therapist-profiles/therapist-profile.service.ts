/**
 * STEP 6: Therapist Profile Service (Marketplace)
 * 
 * Core features:
 * - Profile CRUD operations
 * - NON-BYPASSABLE visibility enforcement
 * - Topics & languages validation
 * - Price validation
 * - Audit logging
 * 
 * VISIBILITY RULE (CANNOT BE BYPASSED):
 * isVisible = user.role === 'THERAPIST' 
 *          && user.accountStatus === 'ACTIVE' 
 *          && therapist.verificationStatus === 'APPROVED'
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LanguageService } from '../languages/language.service';
import { TopicService } from '../topics/topic.service';
import { UpdateTherapistProfileDto } from './dto/update-therapist-profile.dto';
import { AuditAction } from '@therapy-platform/shared';
import { Prisma } from '@prisma/client';

@Injectable()
export class TherapistProfileService {
  private readonly logger = new Logger(TherapistProfileService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private languageService: LanguageService,
    private topicService: TopicService,
  ) {}

  /**
   * STEP 6: Calculate visibility (NON-BYPASSABLE)
   * 
   * A therapist profile is visible ONLY if:
   * - user.role === 'THERAPIST'
   * - user.accountStatus === 'ACTIVE'
   * - therapist.verificationStatus === 'APPROVED'
   * 
   * This logic is enforced by the backend, never by frontend.
   */
  private async calculateVisibility(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        therapistProfile: true,
      },
    });

    if (!user || !user.therapistProfile) {
      return false;
    }

    const isVisible =
      user.role === 'therapist' &&
      user.accountStatus === 'ACTIVE' &&
      user.therapistProfile.verificationStatus === 'APPROVED';

    this.logger.log(
      `Visibility check for user ${userId}: ${isVisible} (role=${user.role}, status=${user.accountStatus}, verification=${user.therapistProfile.verificationStatus})`,
    );

    return isVisible;
  }

  /**
   * STEP 6: Update visibility flag based on user/profile status
   * 
   * This is called:
   * - After profile update
   * - After verification status change
   * - After account status change
   * - After ban/unban
   */
  private async syncVisibility(userId: string): Promise<void> {
    const isVisible = await this.calculateVisibility(userId);

    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      include: {
        user: true,
      },
    });

    if (profile && profile.isVisible !== isVisible) {
      await this.prisma.therapistProfile.update({
        where: { userId },
        data: { isVisible },
      });

      await this.audit.log({
        userId,
        agent: 'system',
        action: AuditAction.VISIBILITY_CHANGED,
        region: profile.user.region,
        metadata: {
          message: `Profile visibility changed to: ${isVisible}`,
          previousVisibility: profile.isVisible,
          newVisibility: isVisible,
          reason: 'Automatic visibility sync',
        },
      });

      this.logger.log(`Synced visibility for user ${userId}: ${isVisible}`);
    }
  }

  /**
   * Get therapist's own profile
   */
  async getMyProfile(userId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            email: true,
            role: true,
            accountStatus: true,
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
        therapistLanguages: {
          include: {
            language: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    // Sync visibility (may have changed due to admin actions)
    await this.syncVisibility(userId);

    return profile;
  }

  /**
   * STEP 6: Update therapist profile (with validation)
   */
  async updateProfile(userId: string, dto: UpdateTherapistProfileDto) {
    this.logger.log(`Updating profile for user ${userId}`);

    // Get existing profile
    const existingProfile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      include: {
        therapistTopics: true,
        therapistLanguages: true,
      },
    });

    if (!existingProfile) {
      throw new NotFoundException('Therapist profile not found');
    }

    // STEP 6: Validate topics if provided
    if (dto.topicIds !== undefined) {
      if (dto.topicIds.length === 0) {
        throw new BadRequestException('At least 1 topic required');
      }

      // Validate all topics exist and are active
      await this.topicService.validateTopicIds(dto.topicIds);
    }

    // STEP 6: Validate languages if provided
    if (dto.languageCodes !== undefined) {
      if (dto.languageCodes.length === 0) {
        throw new BadRequestException('At least 1 language required');
      }

      // Validate all languages exist and are active
      await this.languageService.validateLanguageCodes(dto.languageCodes);
    }

    // STEP 6: Validate prices if provided
    if (dto.privateSessionPrice !== undefined && dto.privateSessionPrice <= 0) {
      throw new BadRequestException('Private session price must be > 0');
    }

    if (dto.groupSessionPrice !== undefined && dto.groupSessionPrice <= 0) {
      throw new BadRequestException('Group session price must be > 0');
    }

    // Track price changes for audit
    const priceChanges: any = {};
    if (
      dto.privateSessionPrice !== undefined &&
      existingProfile.privateSessionPrice &&
      dto.privateSessionPrice !== existingProfile.privateSessionPrice.toNumber()
    ) {
      priceChanges.privateSessionPrice = {
        old: existingProfile.privateSessionPrice.toNumber(),
        new: dto.privateSessionPrice,
      };
    }

    if (
      dto.groupSessionPrice !== undefined &&
      existingProfile.groupSessionPrice &&
      dto.groupSessionPrice !== existingProfile.groupSessionPrice.toNumber()
    ) {
      priceChanges.groupSessionPrice = {
        old: existingProfile.groupSessionPrice.toNumber(),
        new: dto.groupSessionPrice,
      };
    }

    // Update profile in transaction
    const updatedProfile = await this.prisma.$transaction(async (tx) => {
      // Update basic fields
      const profileData: Prisma.TherapistProfileUpdateInput = {};

      if (dto.headline !== undefined) profileData.headline = dto.headline;
      if (dto.bio !== undefined) profileData.bio = dto.bio;
      if (dto.yearsOfExperience !== undefined)
        profileData.yearsOfExperience = dto.yearsOfExperience;
      if (dto.timezone !== undefined) profileData.timezone = dto.timezone;
      if (dto.profilePhotoUrl !== undefined)
        profileData.profilePhotoUrl = dto.profilePhotoUrl;
      if (dto.coverPhotoUrl !== undefined)
        profileData.coverPhotoUrl = dto.coverPhotoUrl;
      if (dto.privateSessionPrice !== undefined)
        profileData.privateSessionPrice = dto.privateSessionPrice;
      if (dto.groupSessionPrice !== undefined)
        profileData.groupSessionPrice = dto.groupSessionPrice;
      if (dto.sessionDurationMin !== undefined)
        profileData.sessionDurationMin = dto.sessionDurationMin;

      const profile = await tx.therapistProfile.update({
        where: { userId },
        data: profileData,
        include: {
          therapistTopics: {
            include: {
              topic: {
                include: {
                  category: true,
                },
              },
            },
          },
          therapistLanguages: {
            include: {
              language: true,
            },
          },
        },
      });

      // Update topics if provided
      if (dto.topicIds !== undefined) {
        // Remove existing topics
        await tx.therapistTopic.deleteMany({
          where: { therapistId: existingProfile.id },
        });

        // Add new topics
        await tx.therapistTopic.createMany({
          data: dto.topicIds.map((topicId) => ({
            therapistId: existingProfile.id,
            topicId,
          })),
        });
      }

      // Update languages if provided
      if (dto.languageCodes !== undefined) {
        // Remove existing languages
        await tx.therapistLanguage.deleteMany({
          where: { therapistId: existingProfile.id },
        });

        // Add new languages
        await tx.therapistLanguage.createMany({
          data: dto.languageCodes.map((languageCode) => ({
            therapistId: existingProfile.id,
            languageCode,
          })),
        });
      }

      return profile;
    });

    // STEP 6: Sync visibility (may change if verification status changed)
    await this.syncVisibility(userId);

    // Get user region for audit
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { region: true },
    });

    // STEP 6: Audit logging
    await this.audit.log({
      userId,
      agent: 'therapist_assistant',
      action: AuditAction.PROFILE_UPDATED,
      region: user?.region || 'US',
      metadata: {
        message: 'Therapist profile updated',
        updatedFields: Object.keys(dto),
        priceChanges: Object.keys(priceChanges).length > 0 ? priceChanges : undefined,
      },
    });

    // Log price changes separately
    if (Object.keys(priceChanges).length > 0) {
      await this.audit.log({
        userId,
        agent: 'therapist_assistant',
        action: AuditAction.PRICE_CHANGED,
        region: user?.region || 'US',
        metadata: {
          message: 'Session prices updated',
          changes: priceChanges,
        },
      });
    }

    return updatedProfile;
  }

  /**
   * STEP 6: Get public profile by ID (ONLY VISIBLE THERAPISTS)
   */
  async getPublicProfile(therapistId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: therapistId },
      include: {
        user: {
          select: {
            email: true,
            role: true,
            accountStatus: true,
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
        therapistLanguages: {
          include: {
            language: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Therapist not found');
    }

    // STEP 6: Enforce visibility (NON-BYPASSABLE)
    if (!profile.isVisible) {
      throw new NotFoundException('Therapist not found');
    }

    // Remove sensitive fields
    const { user, ...publicProfile } = profile;

    return publicProfile;
  }

  /**
   * STEP 6: Search therapists (ONLY VISIBLE THERAPISTS)
   * 
   * Filters:
   * - Topic
   * - Language
   * - Price range
   * - Country
   */
  async searchTherapists(filters: {
    topicIds?: string[];
    languageCodes?: string[];
    minPrice?: number;
    maxPrice?: number;
    country?: string;
    limit?: number;
    offset?: number;
  }) {
    const {
      topicIds,
      languageCodes,
      minPrice,
      maxPrice,
      country,
      limit = 20,
      offset = 0,
    } = filters;

    const where: Prisma.TherapistProfileWhereInput = {
      // STEP 6: ONLY VISIBLE THERAPISTS (NON-BYPASSABLE)
      isVisible: true,
    };

    // Filter by topics
    if (topicIds && topicIds.length > 0) {
      where.therapistTopics = {
        some: {
          topicId: {
            in: topicIds,
          },
        },
      };
    }

    // Filter by languages
    if (languageCodes && languageCodes.length > 0) {
      where.therapistLanguages = {
        some: {
          languageCode: {
            in: languageCodes,
          },
        },
      };
    }

    // Filter by price range
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.privateSessionPrice = {};
      if (minPrice !== undefined) {
        where.privateSessionPrice.gte = minPrice;
      }
      if (maxPrice !== undefined) {
        where.privateSessionPrice.lte = maxPrice;
      }
    }

    // Filter by country
    if (country) {
      where.country = country;
    }

    const [therapists, total] = await Promise.all([
      this.prisma.therapistProfile.findMany({
        where,
        include: {
          therapistTopics: {
            include: {
              topic: {
                include: {
                  category: true,
                },
              },
            },
          },
          therapistLanguages: {
            include: {
              language: true,
            },
          },
        },
        take: limit,
        skip: offset,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.therapistProfile.count({ where }),
    ]);

    return {
      therapists,
      total,
      limit,
      offset,
      hasMore: offset + therapists.length < total,
    };
  }

  /**
   * STEP 6: Admin - Force sync visibility for a therapist
   * 
   * Called by admin after:
   * - Verification approval/rejection
   * - Account ban/unban
   */
  async adminSyncVisibility(userId: string, adminId: string) {
    await this.syncVisibility(userId);

    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { region: true },
    });

    await this.audit.log({
      userId: adminId,
      agent: 'admin_assistant',
      action: AuditAction.VISIBILITY_SYNCED,
      region: admin?.region || 'US',
      metadata: {
        message: `Admin synced visibility for therapist ${userId}`,
        targetUserId: userId,
      },
    });
  }

  /**
   * STEP 6: Get visibility status (for debugging/admin)
   */
  async getVisibilityStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        therapistProfile: true,
      },
    });

    if (!user || !user.therapistProfile) {
      throw new NotFoundException('Therapist not found');
    }

    const calculatedVisibility = await this.calculateVisibility(userId);

    return {
      userId,
      currentVisibility: user.therapistProfile.isVisible,
      calculatedVisibility,
      inSync: user.therapistProfile.isVisible === calculatedVisibility,
      checks: {
        isTherapist: user.role === 'therapist',
        isActive: user.accountStatus === 'ACTIVE',
        isApproved: user.therapistProfile.verificationStatus === 'APPROVED',
      },
    };
  }
}
