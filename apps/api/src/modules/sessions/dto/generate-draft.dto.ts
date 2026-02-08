import { IsString, IsOptional } from 'class-validator';

export class GenerateDraftDto {
  @IsOptional()
  @IsString()
  transcript?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
