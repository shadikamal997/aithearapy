import { IsUUID, IsString } from 'class-validator';

export class CreateBookingDto {
  @IsUUID()
  slotId: string;

  @IsUUID()
  topicId: string;

  @IsString()
  languageCode: string;
}
