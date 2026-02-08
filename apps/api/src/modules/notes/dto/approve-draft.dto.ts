import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class ApproveDraftDto {
  @IsString()
  @IsNotEmpty()
  finalContent: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
