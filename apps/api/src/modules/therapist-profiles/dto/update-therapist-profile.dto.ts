import { 
  IsString, 
  IsOptional, 
  IsInt, 
  IsNumber, 
  IsArray, 
  IsUUID,
  Min,
  Max,
  Length,
  MinLength,
  IsUrl,
  IsPositive
} from 'class-validator';

/**
 * STEP 6: Update Therapist Profile DTO
 * 
 * Therapist can update their marketplace profile.
 * Topics and languages must already exist (from Steps 4 & 5).
 */
export class UpdateTherapistProfileDto {
  // Public Identity
  @IsOptional()
  @IsString()
  @Length(2, 500)
  headline?: string;

  @IsOptional()
  @IsString()
  @MinLength(50)
  bio?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  yearsOfExperience?: number;

  @IsOptional()
  @IsString()
  @Length(2, 50)
  timezone?: string;

  // Media
  @IsOptional()
  @IsUrl()
  profilePhotoUrl?: string;

  @IsOptional()
  @IsUrl()
  coverPhotoUrl?: string;

  // Pricing
  @IsOptional()
  @IsNumber()
  @IsPositive()
  privateSessionPrice?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  groupSessionPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(180)
  sessionDurationMin?: number;

  // Topics & Languages
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  topicIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languageCodes?: string[];
}
