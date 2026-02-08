import { Controller, Post, Get, Body, UseGuards, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterTherapistDto, RegisterClientDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { CurrentUser as CurrentUserType } from './decorators/current-user.decorator';

/**
 * AuthController: Authentication endpoints
 * - Login
 * - Registration (therapist/client)
 * - Current user context
 */
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * POST /auth/login
   * Login flow - Sets HTTP-only cookie
   */
  @Post('login')
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(loginDto);
    
    // Set HTTP-only cookie
    if (result?.accessToken) {
      res.cookie('token', result.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });
    }
    
    return result;
  }

  /**
   * POST /auth/register/therapist
   * Therapist Registration - Sets HTTP-only cookie
   */
  @Post('register/therapist')
  async registerTherapist(@Body() dto: RegisterTherapistDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.registerTherapist(dto);
    // Note: registerTherapist returns {message, userId} not {accessToken, user}
    // Therapists need approval before they can get a token
    return result;
  }

  /**
   * POST /auth/register/client
   * Client Registration - Sets HTTP-only cookie
   */
  @Post('register/client')
  async registerClient(@Body() dto: RegisterClientDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.registerClient(dto);
    
    // Set HTTP-only cookie
    if (result?.accessToken) {
      res.cookie('token', result.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });
    }
    
    return result;
  }

  /**
   * GET /auth/me
   * Get current authenticated user
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getCurrentUser(@CurrentUser() user: CurrentUserType) {
    return this.authService.getUserById(user.id);
  }

  /**
   * POST /auth/logout
   * Clear authentication cookie
   */
  @Post('logout')
  async logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
    
    return { message: 'Logged out successfully' };
  }
}
