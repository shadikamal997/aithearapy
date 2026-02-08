import { IsString, IsNotEmpty } from 'class-validator';

export class UnblockAiDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
