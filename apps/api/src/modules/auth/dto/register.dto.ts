import { IsEmail, IsString, MinLength, IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '@therapy-platform/shared';

/**
 * Register DTO
 * POST /auth/register
 */
export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsEnum(UserRole)
  role: UserRole;

  @IsString()
  country: string;

  @IsString()
  @IsOptional()
  language?: string;

  @IsString()
  @IsOptional()
  timezone?: string;

  // Therapist-specific fields
  @IsString()
  @IsOptional()
  licenseNumber?: string;

  @IsString()
  @IsOptional()
  licenseCountry?: string;

  // Client-specific fields (invite code required)
  @IsString()
  @IsOptional()
  inviteCode?: string;
}

/**
 * Therapist Registration DTO
 * Request access - Admin approval required
 */
export class RegisterTherapistDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  licenseNumber: string;

  @IsString()
  licenseCountry: string;

  @IsString()
  country: string;

  @IsString()
  @IsOptional()
  specialization?: string;
}

/**
 * Client Registration DTO
 * Invite-only - Linked to therapist
 */
export class RegisterClientDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  inviteCode: string; // Required - from therapist

  @IsString()
  country: string;
}
