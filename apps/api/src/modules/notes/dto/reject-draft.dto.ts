import { IsString, IsOptional } from 'class-validator';

export class RejectDraftDto {
  @IsString()
  @IsOptional()
  reason?: string;
}
