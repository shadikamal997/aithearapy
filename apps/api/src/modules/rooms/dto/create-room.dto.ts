import { IsEnum, IsISO8601, IsOptional, IsString, IsInt, Min, ArrayMinSize, IsArray } from 'class-validator';
import { RoomType } from '@prisma/client';

export class CreateRoomDto {
  @IsEnum(RoomType)
  type: RoomType;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  languageCode: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxParticipants?: number;

  @IsArray()
  @ArrayMinSize(1)
  topicIds: string[];
}
