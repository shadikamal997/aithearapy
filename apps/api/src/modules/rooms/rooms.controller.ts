import { Controller, Post, Body, UseGuards, Request, Param } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CreateRoomDto } from './dto/create-room.dto';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly service: RoomsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Request() req, @Body() dto: CreateRoomDto) {
    const userId = req.user.id;
    return this.service.createRoom(userId, dto as any);
  }

  @Post(':id/join')
  @UseGuards(JwtAuthGuard)
  async join(@Request() req, @Param('id') id: string) {
    return this.service.joinRoom(req.user.id, id);
  }

  @Post(':id/leave')
  @UseGuards(JwtAuthGuard)
  async leave(@Request() req, @Param('id') id: string) {
    return this.service.leaveRoom(req.user.id, id);
  }

  @Post(':id/kick/:userId')
  @UseGuards(JwtAuthGuard)
  async kick(@Request() req, @Param('id') id: string, @Param('userId') userId: string) {
    return this.service.kickParticipant(req.user.id, id, userId);
  }

  @Post(':id/end')
  @UseGuards(JwtAuthGuard)
  async end(@Request() req, @Param('id') id: string) {
    return this.service.endRoom(req.user.id, id);
  }
}
