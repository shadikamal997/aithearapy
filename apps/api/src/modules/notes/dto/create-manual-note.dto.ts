import { IsString, IsNotEmpty } from 'class-validator';

export class CreateManualNoteDto {
  @IsString()
  @IsNotEmpty()
  content: string;
}
