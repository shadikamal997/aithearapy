import { IsISO8601, IsBoolean, IsOptional, IsInt, Min } from 'class-validator';

export class CreateAvailabilityDto {
  @IsISO8601()
  startTime: string;

  @IsISO8601()
  endTime: string;

  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxParticipants?: number;
}
