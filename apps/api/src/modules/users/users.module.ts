import { Module } from '@nestjs/common';
import { BanService } from './ban.service';
import { UsersController } from './users.controller';
import { DatabaseModule } from '../../common/database.module';

/**
 * Users Module
 * 
 * Manages user accounts, bans, suspensions, and account status
 */
@Module({
  imports: [DatabaseModule],
  controllers: [UsersController],
  providers: [BanService],
  exports: [BanService],
})
export class UsersModule {}
