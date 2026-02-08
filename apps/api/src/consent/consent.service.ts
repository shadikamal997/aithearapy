import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RegionService } from '../region/region.service';
import { ConsentType } from '@prisma/client';

export interface ConsentCheckResult {
  hasConsent: boolean;
  consentId?: string;
  grantedAt?: Date;
  version?: string;
}

export interface ConsentRecordData {
  userId: string;
  consentType: ConsentType;
  granted: boolean;
  version: string;
  region: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class ConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly regionService: RegionService,
  ) {}

  /**
   * Check if user has granted consent for a specific type
   */
  async hasConsent(
    userId: string,
    consentType: ConsentType,
  ): Promise<ConsentCheckResult> {
    const consent = await this.prisma.consentRecord.findFirst({
      where: {
        userId,
        consentType,
      },
      orderBy: {
        acceptedAt: 'desc',
      },
    });

    if (!consent) {
      return { hasConsent: false };
    }

    return {
      hasConsent: true,
      consentId: consent.id,
      grantedAt: consent.acceptedAt,
      version: consent.version,
    };
  }

  /**
   * Validate consent for GDPR compliance (alias for hasConsent)
   */
  async validateConsent(userId: string, consentType: string): Promise<boolean> {
    const result = await this.hasConsent(userId, consentType as ConsentType);
    return result.hasConsent;
  }

  /**
   * Record user consent
   */
  async recordConsent(data: ConsentRecordData) {
    return this.prisma.consentRecord.create({
      data: {
        userId: data.userId,
        consentType: data.consentType,
        version: data.version,
      },
    });
  }

  /**
   * Revoke user consent
   */
  async revokeConsent(userId: string, consentType: ConsentType) {
    // Delete the consent record to revoke
    return this.prisma.consentRecord.deleteMany({
      where: {
        userId,
        consentType,
      },
    });
  }

  /**
   * Get all user consents
   */
  async getUserConsents(userId: string) {
    return this.prisma.consentRecord.findMany({
      where: { userId },
      orderBy: { acceptedAt: 'desc' },
    });
  }

  /**
   * Check if feature requires consent and user has granted it
   */
  async checkFeatureConsent(
    userId: string,
    featureName: string,
    region: string,
  ): Promise<boolean> {
    // Check if feature is enabled for region
    if (!this.regionService.isFeatureEnabledForRegion(featureName, region)) {
      return false;
    }

    // Check if feature requires consent
    if (!this.regionService.doesFeatureRequireConsent(featureName)) {
      return true; // No consent needed
    }

    // Get consent type for feature
    const consentType = this.regionService.getFeatureConsentType(featureName);
    if (!consentType) {
      return true; // No consent type defined
    }

    // Check if user has granted consent
    const result = await this.hasConsent(userId, consentType as ConsentType);
    return result.hasConsent;
  }

  /**
   * Enforce consent for a feature (throws if not granted)
   */
  async enforceFeatureConsent(
    userId: string,
    featureName: string,
    region: string,
  ): Promise<void> {
    const hasConsent = await this.checkFeatureConsent(userId, featureName, region);
    
    if (!hasConsent) {
      const consentType = this.regionService.getFeatureConsentType(featureName);
      throw new ForbiddenException(
        `This feature requires ${consentType} consent which has not been granted`,
      );
    }
  }

  /**
   * Get required consents for a region on first login
   */
  async getRequiredConsentsForRegion(region: string): Promise<string[]> {
    const features = this.regionService.getRegionFeatures(region);
    const requiredConsents = new Set<string>();

    for (const feature of features) {
      if (this.regionService.doesFeatureRequireConsent(feature)) {
        const consentType = this.regionService.getFeatureConsentType(feature);
        if (consentType) {
          requiredConsents.add(consentType);
        }
      }
    }

    return Array.from(requiredConsents);
  }

  /**
   * Get consent text for a specific type and region
   */
  getConsentText(consentType: ConsentType, region: string): string {
    const texts: Record<ConsentType, Record<string, string>> = {
      ai_use: {
        US: 'I consent to AI-assisted therapy support. AI may help my therapist by drafting session notes and providing insights. All AI-generated content will be reviewed and approved by my therapist before being saved. I understand that AI is a tool to assist my therapist, not replace them.',
        EU: 'I consent to AI-assisted therapy support in accordance with GDPR. AI may process my data to assist my therapist with session documentation. All AI outputs require human approval. I have the right to withdraw this consent at any time.',
        UK: 'I consent to AI-assisted therapy support in accordance with UK GDPR. AI may help my therapist by providing suggestions, which my therapist will review. I can withdraw this consent at any time.',
        CA: 'I consent to AI-assisted therapy support. AI may help my therapist with documentation and insights. My therapist maintains full control and approves all AI outputs.',
        AU: 'I consent to AI-assisted therapy support. AI may assist my therapist in preparing session notes. All AI content is reviewed by my therapist before being recorded.',
        JP: 'I consent to AI-assisted therapy support. AI may provide suggestions to my therapist, who will review them carefully before taking any action.',
      },
      data_processing: {
        US: 'I consent to the processing of my health information in accordance with HIPAA regulations. My data will be encrypted and stored securely.',
        EU: 'I consent to the processing of my personal data in accordance with GDPR. I understand my rights to access, rectify, and erase my data.',
        UK: 'I consent to the processing of my personal data in accordance with UK GDPR. I understand my data protection rights.',
        CA: 'I consent to the processing of my personal information in accordance with PIPEDA. I understand my privacy rights.',
        AU: 'I consent to the processing of my personal information in accordance with the Privacy Act 1988.',
        JP: 'I consent to the processing of my personal information. I understand it will be handled with care and confidentiality.',
      },
      recording: {
        US: 'I consent to audio/video recording of therapy sessions. Recordings will be encrypted and stored securely in compliance with HIPAA. I can withdraw this consent at any time.',
        CA: 'I consent to session recording. Recordings are stored securely and used only for therapeutic purposes and clinical supervision.',
        AU: 'I consent to session recording. Recordings will be handled in accordance with Australian privacy laws.',
        EU: 'I consent to session recording in accordance with GDPR.',
        UK: 'I consent to session recording in accordance with UK GDPR.',
        JP: 'I consent to session recording.',
      },
      treatment: {
        US: 'I consent to receive therapy treatment.',
        CA: 'I consent to receive therapy treatment.',
        AU: 'I consent to receive therapy treatment.',
        EU: 'I consent to receive therapy treatment.',
        UK: 'I consent to receive therapy treatment.',
        JP: 'I consent to receive therapy treatment.',
      },
      parental: {
        US: 'As a parent/guardian, I consent to my child receiving therapy.',
        CA: 'As a parent/guardian, I consent to my child receiving therapy.',
        AU: 'As a parent/guardian, I consent to my child receiving therapy.',
        EU: 'As a parent/guardian, I consent to my child receiving therapy.',
        UK: 'As a parent/guardian, I consent to my child receiving therapy.',
        JP: 'As a parent/guardian, I consent to my child receiving therapy.',
      },
    };

    return texts[consentType]?.[region] || texts[consentType]?.['US'] || '';
  }

  /**
   * Initialize default consents for new user
   */
  async initializeUserConsents(userId: string, region: string) {
    // Get required consents for region
    const requiredConsents = await this.getRequiredConsentsForRegion(region);

    // Create pending consent records
    const records = requiredConsents.map((consentType) => ({
      userId,
      consentType: consentType as ConsentType,
      granted: false,
      version: '1.0',
      region,
      grantedAt: null,
      metadata: {},
    }));

    if (records.length > 0) {
      await this.prisma.consentRecord.createMany({
        data: records,
      });
    }
  }
}
