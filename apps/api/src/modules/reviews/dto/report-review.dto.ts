/**
 * STEP 8: Report Review DTO
 * 
 * User reports a review for abuse.
 */

import { IsString, IsOptional, MinLength, MaxLength, IsEnum } from 'class-validator';

export class ReportReviewDto {
  @IsEnum(['HATE_SPEECH', 'HARASSMENT', 'THREATS', 'SPAM', 'OTHER'], {
    message: 'Invalid abuse reason',
  })
  reason: string;

  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'Description must be at least 10 characters' })
  @MaxLength(1000, { message: 'Description must be at most 1000 characters' })
  description?: string;
}
