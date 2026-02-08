import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { TopicService } from './topic.service';

@Controller('topics')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class TopicController {
  constructor(private readonly topicService: TopicService) {}

  /**
   * Get all active categories with their topics
   * GET /topics/categories
   */
  @Get('categories')
  async getCategories() {
    return this.topicService.getActiveCategories();
  }

  /**
   * Get all active topics (flat list)
   * GET /topics
   */
  @Get()
  async getTopics() {
    return this.topicService.getActiveTopics();
  }

  /**
   * Get topic by ID
   * GET /topics/:id
   */
  @Get(':id')
  async getTopicById(@Param('id') id: string) {
    return this.topicService.getTopicById(id);
  }
}
