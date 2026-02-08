import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { LanguageService } from '../languages/language.service';

class CreateLanguageDto {
  code: string;
  name: string;
  nativeName: string;
  direction: 'LTR' | 'RTL';
}

@Controller('admin/languages')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
@Roles(UserRole.admin)
export class AdminLanguageController {
  constructor(private readonly languageService: LanguageService) {}

  /**
   * Get all languages (including inactive)
   * GET /admin/languages
   */
  @Get()
  async getAllLanguages() {
    return this.languageService.getAllLanguages();
  }

  /**
   * Create new language
   * POST /admin/languages
   */
  @Post()
  async createLanguage(@Body() dto: CreateLanguageDto, @Request() req) {
    const adminId = req.user.userId;
    return this.languageService.createLanguage(dto, adminId);
  }

  /**
   * Activate language
   * PATCH /admin/languages/:code/activate
   */
  @Patch(':code/activate')
  async activateLanguage(@Param('code') code: string, @Request() req) {
    const adminId = req.user.userId;
    return this.languageService.activateLanguage(code, adminId);
  }

  /**
   * Deactivate language
   * PATCH /admin/languages/:code/deactivate
   */
  @Patch(':code/deactivate')
  async deactivateLanguage(@Param('code') code: string, @Request() req) {
    const adminId = req.user.userId;
    return this.languageService.deactivateLanguage(code, adminId);
  }

  /**
   * Search therapists by languages and topics
   * POST /admin/languages/search-therapists
   */
  @Post('search-therapists')
  async searchTherapists(@Body() body: { languageCodes: string[]; topicIds?: string[] }) {
    return this.languageService.searchTherapists(body.languageCodes, body.topicIds);
  }
}
