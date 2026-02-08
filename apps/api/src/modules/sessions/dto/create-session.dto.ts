import { 
  IsUUID, 
  IsOptional, 
  IsDateString, 
  IsNumber, 
  IsEnum,
  Min,
  IsString,
  Length
} from 'class-validator';

export class CreateSessionDto {
  @IsUUID()
  clientId: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsNumber()
  @Min(15)
  durationMinutes?: number;

  @IsOptional()
  @IsEnum(['private', 'group', 'initial', 'followup'])
  sessionType?: 'private' | 'group' | 'initial' | 'followup';

  @IsString()
  @Length(2, 10)
  languageCode: string;
}
