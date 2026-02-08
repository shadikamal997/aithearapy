import { Controller, Post, Body, UseGuards, Request, Delete, Param, Get } from '@nestjs/common';
import { AvailabilityService } from './availability.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UserRole } from '@therapy-platform/shared';

@Controller('therapist/availability')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AvailabilityController {
  constructor(private service: AvailabilityService) {}

  @Post()
  @Roles(UserRole.THERAPIST)
  async create(@Request() req, @Body() dto: CreateAvailabilityDto) {
    const userId = req.user.id;
    return this.service.createAvailability(userId, dto);
  }

  @Delete(':id')
  @Roles(UserRole.THERAPIST)
  async remove(@Request() req, @Param('id') id: string) {
    return this.service.deleteAvailability(req.user.id, id);
  }

  @Get()
  @Roles(UserRole.THERAPIST)
  async list(@Request() req) {
    return this.service.listAvailability(req.user.id);
  }
}
