/**
 * User context returned by GET /me
 * Provides all information frontend needs to render correctly
 */
export class UserContextDto {
  /**
   * User ID
   */
  id: string;

  /**
   * User role (therapist, client, admin)
   */
  role: 'therapist' | 'client' | 'admin';

  /**
   * Two-letter country code (ISO 3166-1 alpha-2)
   * Examples: US, DE, GB, CA, AU
   */
  country: string;

  /**
   * Two-letter language code (ISO 639-1)
   * Examples: en, de, fr, es
   */
  language: string;

  /**
   * IANA timezone identifier
   * Examples: America/New_York, Europe/Berlin, Asia/Tokyo
   */
  timezone: string;

  /**
   * User's email
   */
  email?: string;

  /**
   * User's display name
   */
  name?: string;
}
