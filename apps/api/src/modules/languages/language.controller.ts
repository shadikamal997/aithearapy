import { Controller, Get, Param, UseGuards, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { LanguageService } from './language.service';

@Controller('languages')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class LanguageController {
  constructor(private readonly languageService: LanguageService) {}

  /**
   * Get all active languages
   * GET /languages
   */
  @Get()
  async getLanguages() {
    return this.languageService.getActiveLanguages();
  }

  /**
   * Get language by code
   * GET /languages/:code
   */
  @Get(':code')
  async getLanguageByCode(@Param('code') code: string) {
    return this.languageService.getLanguageByCode(code);
  }

  /**
   * Search therapists by languages (and optionally topics)
   * GET /languages/search-therapists?languages=en,de&topics=uuid1,uuid2
   */
  @Get('search/therapists')
  async searchTherapists(
    @Query('languages') languages: string,
    @Query('topics') topics?: string,
  ) {
    const languageCodes = languages.split(',').map(l => l.trim());
    const topicIds = topics ? topics.split(',').map(t => t.trim()) : undefined;
    
    return this.languageService.searchTherapists(languageCodes, topicIds);
  }
}
