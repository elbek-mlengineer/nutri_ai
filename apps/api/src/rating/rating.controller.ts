import {
  Controller,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('recipes')
export class RatingController {
  constructor(private readonly prisma: PrismaService) {}

  @Post(':recipeId/rate')
  @UseGuards(JwtAuthGuard)
  async rateRecipe(
    @CurrentUser() user: any,
    @Param('recipeId') recipeId: string,
    @Body('rating') rating: number,
  ) {
    if (!rating || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer between 1 and 5');
    }

    // Upsert rating
    await this.prisma.recipeRating.upsert({
      where: {
        recipeId_userId: {
          recipeId,
          userId: user.userId,
        },
      },
      update: { rating },
      create: {
        recipeId,
        userId: user.userId,
        rating,
      },
    });

    // Recompute recipe average and count
    const stats = await this.prisma.recipeRating.aggregate({
      where: { recipeId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const averageRating = parseFloat((stats._avg.rating || 0).toFixed(1));
    const ratingCount = stats._count.rating || 0;

    await this.prisma.publicRecipe.update({
      where: { id: recipeId },
      data: { averageRating, ratingCount },
    });

    return {
      success: true,
      userRating: rating,
      averageRating,
      ratingCount,
    };
  }

  @Delete(':recipeId/rate')
  @UseGuards(JwtAuthGuard)
  async removeRating(
    @CurrentUser() user: any,
    @Param('recipeId') recipeId: string,
  ) {
    await this.prisma.recipeRating.deleteMany({
      where: {
        recipeId,
        userId: user.userId,
      },
    });

    const stats = await this.prisma.recipeRating.aggregate({
      where: { recipeId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const averageRating = parseFloat((stats._avg.rating || 0).toFixed(1));
    const ratingCount = stats._count.rating || 0;

    await this.prisma.publicRecipe.update({
      where: { id: recipeId },
      data: { averageRating, ratingCount },
    });

    return {
      success: true,
      userRating: null,
      averageRating,
      ratingCount,
    };
  }
}
