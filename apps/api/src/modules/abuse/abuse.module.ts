import { Module } from '@nestjs/common';
import { AbuseService } from './abuse.service';
import { AbuseController } from './abuse.controller';
import { DatabaseModule } from '../../common/database.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [DatabaseModule, UsersModule],
  controllers: [AbuseController],
  providers: [AbuseService],
  exports: [AbuseService],
})
export class AbuseModule {}
