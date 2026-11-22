import {
  Controller,
  Get,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('search-history')
@UseGuards(JwtAuthGuard)
export class SearchHistoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHistory(@CurrentUser() user: any) {
    const history = await this.prisma.searchHistory.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return history.map((h) => ({
      id: h.id,
      ingredientIds: h.ingredientIds,
      filters: h.filters,
      queryText: h.queryText,
      createdAt: h.createdAt.toISOString(),
    }));
  }

  @Delete(':id')
  async deleteOne(@CurrentUser() user: any, @Param('id') id: string) {
    await this.prisma.searchHistory.deleteMany({
      where: { id, userId: user.userId },
    });
    return { success: true };
  }

  @Delete()
  async clearAll(@CurrentUser() user: any) {
    await this.prisma.searchHistory.deleteMany({
      where: { userId: user.userId },
    });
    return { success: true };
  }
}
