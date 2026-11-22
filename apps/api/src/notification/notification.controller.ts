import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getNotifications(@CurrentUser() user: any) {
    const list = await this.prisma.notification.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const unreadCount = await this.prisma.notification.count({
      where: { userId: user.userId, isRead: false },
    });

    return {
      unreadCount,
      items: list.map((n) => ({
        id: n.id,
        category: n.category,
        titleUz: n.titleUz,
        titleRu: n.titleRu,
        titleEn: n.titleEn,
        bodyUz: n.bodyUz,
        bodyRu: n.bodyRu,
        bodyEn: n.bodyEn,
        metadata: n.metadata,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
    };
  }

  @Patch(':id/read')
  async markRead(@CurrentUser() user: any, @Param('id') id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId: user.userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  @Post('mark-all-read')
  async markAllRead(@CurrentUser() user: any) {
    await this.prisma.notification.updateMany({
      where: { userId: user.userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  @Delete(':id')
  async deleteOne(@CurrentUser() user: any, @Param('id') id: string) {
    await this.prisma.notification.deleteMany({
      where: { id, userId: user.userId },
    });
    return { success: true };
  }
}
