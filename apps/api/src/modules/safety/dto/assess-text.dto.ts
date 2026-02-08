import { IsString, IsNotEmpty, IsUUID, IsEnum } from 'class-validator';
import { RiskLevel } from '@therapy-platform/shared';

export class AssessTextDto {
  @IsString()
  @IsNotEmpty()
  text: string;

  @IsUUID()
  clientId: string;

  @IsEnum(['ai', 'therapist', 'system'])
  source: 'ai' | 'therapist' | 'system';
}
