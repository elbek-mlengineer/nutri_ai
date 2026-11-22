import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  IngredientCategoryDto,
  IngredientDto,
  IngredientStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';

@Injectable()
export class IngredientService {
  constructor(private readonly prisma: PrismaService) {}

  async searchIngredients(query?: string, categoryId?: string): Promise<IngredientDto[]> {
    const trimmed = query?.trim().toLowerCase();

    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
        ...(categoryId ? { categoryId } : {}),
        ...(trimmed
          ? {
              OR: [
                { nameUz: { contains: trimmed, mode: 'insensitive' } },
                { nameRu: { contains: trimmed, mode: 'insensitive' } },
                { nameEn: { contains: trimmed, mode: 'insensitive' } },
                { aliases: { some: { alias: { contains: trimmed, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        aliases: true,
      },
      orderBy: [{ isStaple: 'desc' }, { nameUz: 'asc' }],
    });

    return ingredients.map((ing) => ({
      id: ing.id,
      slug: ing.slug,
      categoryId: ing.categoryId,
      category: ing.category,
      nameUz: ing.nameUz,
      nameRu: ing.nameRu,
      nameEn: ing.nameEn,
      isStaple: ing.isStaple,
      status: ing.status as IngredientStatus,
      aliases: ing.aliases,
    }));
  }

  async getCategories(): Promise<IngredientCategoryDto[]> {
    return this.prisma.ingredientCategory.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  async getPopularStaples(): Promise<IngredientDto[]> {
    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
        isStaple: true,
      },
      include: { category: true },
      take: 12,
    });

    return ingredients.map((ing) => ({
      id: ing.id,
      slug: ing.slug,
      categoryId: ing.categoryId,
      category: ing.category,
      nameUz: ing.nameUz,
      nameRu: ing.nameRu,
      nameEn: ing.nameEn,
      isStaple: ing.isStaple,
      status: ing.status as IngredientStatus,
    }));
  }

  async submitSuggestion(
    userId: string | undefined,
    suggestedName: string,
    categoryGuess?: string,
    notes?: string,
  ): Promise<any> {
    if (!suggestedName?.trim()) {
      throw new BadRequestException('Suggested ingredient name is required');
    }

    return this.prisma.ingredientSuggestion.create({
      data: {
        userId,
        suggestedName: suggestedName.trim(),
        categoryGuess,
        notes,
        status: SuggestionStatus.PENDING,
      },
    });
  }

  async getMySuggestions(userId: string): Promise<any[]> {
    return this.prisma.ingredientSuggestion.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
