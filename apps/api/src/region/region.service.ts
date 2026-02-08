import { Injectable } from '@nestjs/common';
import * as regionsConfig from '../../../../packages/config/regions.json';
import * as featuresConfig from '../../../../packages/config/features.json';
import * as crisisConfig from '../../../../packages/config/crisis-resources.json';

export interface RegionConfig {
  regulation: string;
  aiAllowed: boolean;
  recordingAllowed: boolean;
  crisisFlow: string;
  defaultTone: string;
  dataResidency: string;
  maxDraftLength: number;
  requiresInsuranceFormat: boolean;
  minorConsentAge: number;
  recordRetentionYears: number;
}

export interface FeatureConfig {
  enabled: boolean;
  regions: string[];
  requiresConsent: boolean;
  consentType: string | null;
}

export interface CrisisResource {
  name: string;
  phone: string;
  url: string | null;
}

export interface CrisisConfig {
  primaryLine: CrisisResource;
  additionalResources: CrisisResource[];
}

@Injectable()
export class RegionService {
  private readonly regions: Record<string, RegionConfig> = regionsConfig;
  private readonly features: Record<string, FeatureConfig> = featuresConfig;
  private readonly crisisResources: Record<string, CrisisConfig> = crisisConfig;

  /**
   * Get region configuration
   */
  getRegionConfig(region: string): RegionConfig | null {
    return this.regions[region] || null;
  }

  /**
   * Get all available regions
   */
  getAvailableRegions(): string[] {
    return Object.keys(this.regions);
  }

  /**
   * Check if a feature is enabled for a specific region
   */
  isFeatureEnabledForRegion(featureName: string, region: string): boolean {
    const feature = this.features[featureName];
    if (!feature) {
      return false;
    }
    return feature.enabled && feature.regions.includes(region);
  }

  /**
   * Check if a feature requires consent
   */
  doesFeatureRequireConsent(featureName: string): boolean {
    const feature = this.features[featureName];
    return feature?.requiresConsent ?? false;
  }

  /**
   * Get consent type required for a feature
   */
  getFeatureConsentType(featureName: string): string | null {
    const feature = this.features[featureName];
    return feature?.consentType ?? null;
  }

  /**
   * Get all features available in a region
   */
  getRegionFeatures(region: string): string[] {
    const availableFeatures: string[] = [];
    
    for (const [featureName, config] of Object.entries(this.features)) {
      if (config.enabled && config.regions.includes(region)) {
        availableFeatures.push(featureName);
      }
    }
    
    return availableFeatures;
  }

  /**
   * Get crisis resources for a region
   */
  getCrisisResources(region: string): CrisisConfig | null {
    return this.crisisResources[region] || null;
  }

  /**
   * Detect region from country code
   * Maps country codes to regulatory regions
   */
  detectRegionFromCountry(countryCode: string): string {
    // Map country codes to regions
    const countryToRegion: Record<string, string> = {
      // North America
      US: 'US',
      CA: 'CA',
      
      // Europe (GDPR)
      AT: 'EU', BE: 'EU', BG: 'EU', HR: 'EU', CY: 'EU',
      CZ: 'EU', DK: 'EU', EE: 'EU', FI: 'EU', FR: 'EU',
      DE: 'EU', GR: 'EU', HU: 'EU', IE: 'EU', IT: 'EU',
      LV: 'EU', LT: 'EU', LU: 'EU', MT: 'EU', NL: 'EU',
      PL: 'EU', PT: 'EU', RO: 'EU', SK: 'EU', SI: 'EU',
      ES: 'EU', SE: 'EU',
      
      // United Kingdom
      GB: 'UK',
      
      // Asia Pacific
      JP: 'JP',
      AU: 'AU',
      NZ: 'AU', // Use AU rules for NZ
    };

    return countryToRegion[countryCode] || 'US'; // Default to US
  }

  /**
   * Get region-specific AI prompt modifications
   */
  getAIPromptModifiers(region: string): string {
    const config = this.getRegionConfig(region);
    if (!config) {
      return '';
    }

    const modifiers: string[] = [];

    // Add tone modifier
    switch (config.defaultTone) {
      case 'empathetic':
        modifiers.push('Use empathetic and warm language.');
        break;
      case 'neutral':
        modifiers.push('Use neutral and professional language. Avoid overly emotional phrasing.');
        break;
      case 'soft':
        modifiers.push('Use gentle and indirect language. Be respectful of cultural sensitivities.');
        break;
    }

    // Add length constraint
    modifiers.push(`Keep response under ${config.maxDraftLength} characters.`);

    // Add insurance formatting if required
    if (config.requiresInsuranceFormat) {
      modifiers.push('Format notes for insurance documentation with clear diagnostic codes and treatment plans.');
    }

    // Add region-specific regulations
    modifiers.push(`Comply with ${config.regulation} regulations.`);

    // Add data minimization for EU
    if (region === 'EU' || region === 'UK') {
      modifiers.push('Minimize data collection. Only include necessary clinical information.');
    }

    return modifiers.join(' ');
  }

  /**
   * Validate region code
   */
  isValidRegion(region: string): boolean {
    return region in this.regions;
  }

  /**
   * Get region name for display
   */
  getRegionName(region: string): string {
    const names: Record<string, string> = {
      US: 'United States',
      EU: 'European Union',
      UK: 'United Kingdom',
      CA: 'Canada',
      AU: 'Australia',
      JP: 'Japan',
    };
    return names[region] || region;
  }
}
