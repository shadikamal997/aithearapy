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
import { TopicService } from '../topics/topic.service';

class CreateTopicDto {
  name: string;
  categoryId: string;
}

class CreateCategoryDto {
  name: string;
}

@Controller('admin/topics')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
@Roles(UserRole.admin)
export class AdminTopicController {
  constructor(private readonly topicService: TopicService) {}

  /**
   * Get all categories (including inactive)
   * GET /admin/topics/categories
   */
  @Get('categories')
  async getAllCategories() {
    return this.topicService.getActiveCategories();
  }

  /**
   * Create new category
   * POST /admin/topics/categories
   */
  @Post('categories')
  async createCategory(@Body() dto: CreateCategoryDto, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.createCategory(dto, adminId);
  }

  /**
   * Activate category
   * PATCH /admin/topics/categories/:id/activate
   */
  @Patch('categories/:id/activate')
  async activateCategory(@Param('id') id: string, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.activateCategory(id, adminId);
  }

  /**
   * Deactivate category
   * PATCH /admin/topics/categories/:id/deactivate
   */
  @Patch('categories/:id/deactivate')
  async deactivateCategory(@Param('id') id: string, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.deactivateCategory(id, adminId);
  }

  /**
   * Get all topics (including inactive)
   * GET /admin/topics
   */
  @Get()
  async getAllTopics() {
    return this.topicService.getActiveTopics();
  }

  /**
   * Create new topic
   * POST /admin/topics
   */
  @Post()
  async createTopic(@Body() dto: CreateTopicDto, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.createTopic(dto, adminId);
  }

  /**
   * Activate topic
   * PATCH /admin/topics/:id/activate
   */
  @Patch(':id/activate')
  async activateTopic(@Param('id') id: string, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.activateTopic(id, adminId);
  }

  /**
   * Deactivate topic
   * PATCH /admin/topics/:id/deactivate
   */
  @Patch(':id/deactivate')
  async deactivateTopic(@Param('id') id: string, @Request() req) {
    const adminId = req.user.userId;
    return this.topicService.deactivateTopic(id, adminId);
  }

  /**
   * Search therapists by topics
   * POST /admin/topics/search-therapists
   */
  @Post('search-therapists')
  async searchTherapistsByTopics(@Body() body: { topicIds: string[] }) {
    return this.topicService.getTherapistsByTopics(body.topicIds);
  }
}
