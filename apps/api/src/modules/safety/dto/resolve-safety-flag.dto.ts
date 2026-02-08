import { IsString, IsNotEmpty } from 'class-validator';

export class ResolveSafetyFlagDto {
  @IsString()
  @IsNotEmpty()
  resolution: string;
}
