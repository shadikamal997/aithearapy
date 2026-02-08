import { IsEmail, IsString, MinLength } from 'class-validator';

/**
 * Login DTO
 * POST /auth/login
 */
export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}
