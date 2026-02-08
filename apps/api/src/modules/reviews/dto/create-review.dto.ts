/**
 * STEP 8: Create Review DTO
 * 
 * Patient submits review after completed session.
 */

import { IsInt, Min, Max, IsString, IsOptional, MinLength, MaxLength, IsUUID } from 'class-validator';

export class CreateReviewDto {
  @IsUUID()
  sessionId: string;

  @IsInt()
  @Min(1, { message: 'Rating must be at least 1' })
  @Max(5, { message: 'Rating must be at most 5' })
  rating: number;

  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'Comment must be at least 10 characters' })
  @MaxLength(1000, { message: 'Comment must be at most 1000 characters' })
  comment?: string;
}
