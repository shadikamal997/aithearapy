import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ConsentService } from './consent.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentType } from '@prisma/client';

class GrantConsentDto {
  consentType: ConsentType;
  granted: boolean;
  version: string;
}

@Controller('consent')
@UseGuards(JwtAuthGuard)
export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  @Get('me')
  async getMyConsents(@CurrentUser() user: any) {
    return this.consentService.getUserConsents(user.userId);
  }

  @Get('required')
  async getRequiredConsents(@CurrentUser() user: any) {
    return this.consentService.getRequiredConsentsForRegion(user.region);
  }

  @Post('grant')
  async grantConsent(
    @CurrentUser() user: any,
    @Body() dto: GrantConsentDto,
  ) {
    return this.consentService.recordConsent({
      userId: user.userId,
      consentType: dto.consentType,
      granted: dto.granted,
      version: dto.version,
      region: user.region,
    });
  }

  @Post('revoke/:consentType')
  async revokeConsent(
    @CurrentUser() user: any,
    @Param('consentType') consentType: ConsentType,
  ) {
    return this.consentService.revokeConsent(user.userId, consentType);
  }

  @Get('check/:featureName')
  async checkFeatureConsent(
    @CurrentUser() user: any,
    @Param('featureName') featureName: string,
  ) {
    const hasConsent = await this.consentService.checkFeatureConsent(
      user.userId,
      featureName,
      user.region,
    );
    return { featureName, hasConsent };
  }

  @Get('text/:consentType')
  getConsentText(
    @CurrentUser() user: any,
    @Param('consentType') consentType: ConsentType,
  ) {
    const text = this.consentService.getConsentText(consentType, user.region);
    return { consentType, region: user.region, text };
  }
}
