/**
 * Supported regions with specific regulatory requirements
 */
export enum Region {
  /** United States - HIPAA compliant */
  US = 'US',
  
  /** European Union - GDPR compliant */
  EU = 'EU',
  
  /** United Kingdom - UK GDPR + DPA 2018 */
  UK = 'UK',
  
  /** Canada - PIPEDA compliant */
  CA = 'CA',
  
  /** Australia - Privacy Act 1988 */
  AU = 'AU'
}

/**
 * Data residency requirements
 */
export interface RegionConfig {
  code: Region;
  name: string;
  dataResidencyRequired: boolean;
  consentRequired: boolean;
  minorConsentAge: number;
  recordRetentionYears: number;
  requiresLocalServer: boolean;
}

/**
 * Consent types required by different regions
 */
export enum ConsentType {
  /** General treatment consent */
  TREATMENT = 'treatment',
  
  /** Consent for data processing */
  DATA_PROCESSING = 'data_processing',
  
  /** Consent for AI assistance */
  AI_ASSISTANCE = 'ai_assistance',
  
  /** Consent for recording sessions */
  RECORDING = 'recording',
  
  /** Parental consent for minors */
  PARENTAL = 'parental'
}
