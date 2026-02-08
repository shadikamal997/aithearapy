import { IsString, IsEnum, IsNotEmpty, IsUUID, IsOptional } from 'class-validator';
import { RiskLevel } from '@therapy-platform/shared';

export class CreateSafetyFlagDto {
  @IsUUID()
  @IsNotEmpty()
  clientId: string;

  @IsEnum(RiskLevel)
  level: RiskLevel;

  @IsString()
  @IsNotEmpty()
  source: 'ai' | 'therapist' | 'system';

  @IsString()
  @IsNotEmpty()
  note: string;

  @IsString()
  @IsOptional()
  detectedText?: string;
}
