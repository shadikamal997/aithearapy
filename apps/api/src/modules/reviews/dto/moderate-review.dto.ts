/**
 * STEP 8: Moderate Review DTO
 * 
 * Admin approves or rejects a review.
 */

import { IsEnum, IsString, IsOptional, MinLength, MaxLength } from 'class-validator';

export class ModerateReviewDto {
  @IsEnum(['approve', 'reject'], {
    message: 'Decision must be either "approve" or "reject"',
  })
  decision: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'Reason must be at least 10 characters' })
  @MaxLength(500, { message: 'Reason must be at most 500 characters' })
  reason?: string;
}
