import { Module } from '@nestjs/common';
import { KillSwitchService } from './kill-switch.service';
import { KillSwitchController } from './kill-switch.controller';
import { PrismaModule } from '../common/prisma.module';
import { RegionModule } from '../region/region.module';

@Module({
  imports: [PrismaModule, RegionModule],
  controllers: [KillSwitchController],
  providers: [KillSwitchService],
  exports: [KillSwitchService],
})
export class KillSwitchModule {}
