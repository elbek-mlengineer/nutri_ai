import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoriteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getFavorites(@CurrentUser() user: any) {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId: user.userId },
      include: {
        recipe: {
          select: {
            id: true,
            slugUz: true,
            slugRu: true,
            slugEn: true,
            titleUz: true,
            titleRu: true,
            titleEn: true,
            descriptionUz: true,
            descriptionRu: true,
            descriptionEn: true,
            cuisine: true,
            difficulty: true,
            prepTimeMinutes: true,
            cookTimeMinutes: true,
            totalTimeMinutes: true,
            featuredImage: true,
            averageRating: true,
            ratingCount: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return favorites.map((f) => ({
      ...f.recipe,
      isFavorited: true,
      favoritedAt: f.createdAt.toISOString(),
    }));
  }

  @Post(':recipeId')
  async addFavorite(
    @CurrentUser() user: any,
    @Param('recipeId') recipeId: string,
  ) {
    await this.prisma.favorite.upsert({
      where: {
        recipeId_userId: {
          recipeId,
          userId: user.userId,
        },
      },
      update: {},
      create: {
        recipeId,
        userId: user.userId,
      },
    });

    return { success: true, isFavorited: true };
  }

  @Delete(':recipeId')
  async removeFavorite(
    @CurrentUser() user: any,
    @Param('recipeId') recipeId: string,
  ) {
    await this.prisma.favorite.deleteMany({
      where: {
        recipeId,
        userId: user.userId,
      },
    });

    return { success: true, isFavorited: false };
  }
}
