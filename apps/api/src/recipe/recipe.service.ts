import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MatchingService } from './matching.service.js';
import { scaleIngredientQuantity } from './serving-scaler.js';
import {
  CuisineType,
  Difficulty,
  RecipeCardDto,
  RecipeDetailDto,
  RecipeMatchRequestDto,
  RecipeMatchResponseDto,
} from '@recipe-finder/contracts';

@Injectable()
export class RecipeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchingService: MatchingService,
  ) {}

  async matchRecipes(dto: RecipeMatchRequestDto, userId?: string): Promise<RecipeMatchResponseDto> {
    // Log new ingredient searches on page 1 (deduplicated against latest entry so filter/sort tweaks never spam history)
    const isFirstPage = (dto.page ?? 1) <= 1;
    if (userId && isFirstPage && dto.ingredientIds && dto.ingredientIds.length > 0) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { preferences: true },
      });
      if (user?.preferences?.historyEnabled) {
        const normalizedIds = Array.from(new Set(dto.ingredientIds)).sort();
        const latest = await this.prisma.searchHistory.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: { id: true, ingredientIds: true, queryText: true },
        });

        const latestSortedIds = Array.isArray(latest?.ingredientIds)
          ? Array.from(new Set((latest.ingredientIds as unknown[]).map((v) => String(v)))).sort()
          : [];
        const isDuplicateLatest =
          !latest?.queryText &&
          latestSortedIds.length === normalizedIds.length &&
          latestSortedIds.every((id, idx) => id === normalizedIds[idx]);

        if (!isDuplicateLatest) {
          await this.prisma.searchHistory.create({
            data: {
              userId,
              ingredientIds: dto.ingredientIds,
              filters: (dto.filters as any) || {},
            },
          });

          // Cap to last 100 entries per spec
          const count = await this.prisma.searchHistory.count({ where: { userId } });
          if (count > 100) {
            const oldest = await this.prisma.searchHistory.findMany({
              where: { userId },
              orderBy: { createdAt: 'asc' },
              take: count - 100,
              select: { id: true },
            });
            await this.prisma.searchHistory.deleteMany({
              where: { id: { in: oldest.map((o) => o.id) } },
            });
          }
        }
      }
    }

    return this.matchingService.matchRecipes(dto, userId);
  }

  async getRecipeBySlugOrId(slugOrId: string, servings?: number, userId?: string): Promise<RecipeDetailDto> {
    const recipe = await this.prisma.publicRecipe.findFirst({
      where: {
        status: 'PUBLISHED',
        OR: [
          { id: slugOrId },
          { slugUz: slugOrId },
          { slugRu: slugOrId },
          { slugEn: slugOrId },
        ],
      },
      include: {
        ingredients: {
          include: { ingredient: true },
          orderBy: { displayOrder: 'asc' },
        },
        steps: {
          orderBy: { stepNumber: 'asc' },
        },
      },
    });

    if (!recipe) {
      throw new NotFoundException(`Recipe '${slugOrId}' not found`);
    }

    let isFavorited = false;
    let userRating: number | null = null;
    if (userId) {
      const fav = await this.prisma.favorite.findUnique({
        where: { recipeId_userId: { recipeId: recipe.id, userId } },
      });
      isFavorited = !!fav;

      const rat = await this.prisma.recipeRating.findUnique({
        where: { recipeId_userId: { recipeId: recipe.id, userId } },
      });
      userRating = rat ? rat.rating : null;
    }

    const targetServings = servings && servings > 0 ? servings : recipe.baseServings;

    const scaledIngredients = recipe.ingredients.map((item) => {
      const scaled = scaleIngredientQuantity(
        item.amountNumeric ? Number(item.amountNumeric) : null,
        item.amountDisplay,
        item.unit,
        recipe.baseServings,
        targetServings,
      );

      return {
        id: item.id,
        ingredientId: item.ingredientId,
        ingredientNameUz: item.ingredient.nameUz,
        ingredientNameRu: item.ingredient.nameRu,
        ingredientNameEn: item.ingredient.nameEn,
        amountNumeric: scaled.amountNumeric,
        amountDisplay: scaled.amountDisplay,
        unit: scaled.unit,
        isRequired: item.isRequired,
        isPrimary: item.isPrimary,
        notes: item.notes,
        displayOrder: item.displayOrder,
      };
    });

    return {
      id: recipe.id,
      slugUz: recipe.slugUz,
      slugRu: recipe.slugRu,
      slugEn: recipe.slugEn,
      titleUz: recipe.titleUz,
      titleRu: recipe.titleRu,
      titleEn: recipe.titleEn,
      descriptionUz: recipe.descriptionUz || undefined,
      descriptionRu: recipe.descriptionRu || undefined,
      descriptionEn: recipe.descriptionEn || undefined,
      cuisine: recipe.cuisine as CuisineType,
      difficulty: recipe.difficulty as Difficulty,
      prepTimeMinutes: recipe.prepTimeMinutes,
      cookTimeMinutes: recipe.cookTimeMinutes,
      totalTimeMinutes: recipe.totalTimeMinutes,
      baseServings: targetServings,
      featuredImage: recipe.featuredImage,
      averageRating: recipe.averageRating,
      ratingCount: recipe.ratingCount,
      isFavorited,
      userRating,
      ingredients: scaledIngredients,
      steps: recipe.steps.map((s) => ({
        id: s.id,
        stepNumber: s.stepNumber,
        instructionUz: s.instructionUz,
        instructionRu: s.instructionRu,
        instructionEn: s.instructionEn,
        imageUrl: s.imageUrl,
        durationMinutes: s.durationMinutes,
      })),
      createdAt: recipe.createdAt.toISOString(),
      updatedAt: recipe.updatedAt.toISOString(),
    };
  }

  async listPublished(
    cuisine?: CuisineType,
    limit = 12,
    q?: string,
    userId?: string,
    offset = 0,
  ): Promise<RecipeCardDto[]> {
    const trimmed = q?.trim();

    // Log dish-name search into user's SearchHistory if authenticated & enabled
    if (userId && trimmed && trimmed.length >= 2) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { preferences: true },
      });

      if (user?.preferences?.historyEnabled) {
        const latest = await this.prisma.searchHistory.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: { queryText: true },
        });

        const isDuplicateLatest =
          latest?.queryText && latest.queryText.toLowerCase() === trimmed.toLowerCase();

        if (!isDuplicateLatest) {
          await this.prisma.searchHistory.create({
            data: {
              userId,
              ingredientIds: [],
              queryText: trimmed,
              filters: (cuisine ? { cuisine } : {}) as any,
            },
          });

          const count = await this.prisma.searchHistory.count({ where: { userId } });
          if (count > 100) {
            const oldest = await this.prisma.searchHistory.findMany({
              where: { userId },
              orderBy: { createdAt: 'asc' },
              take: count - 100,
              select: { id: true },
            });
            await this.prisma.searchHistory.deleteMany({
              where: { id: { in: oldest.map((o) => o.id) } },
            });
          }
        }
      }
    }

    const searchTerms: string[] = [];
    if (trimmed) {
      searchTerms.push(trimmed);
      const lower = trimmed.toLowerCase();
      // Common culinary synonym expansions for better Uzbek/Russian/English dish discovery
      if (lower === 'osh' || lower.includes('osh ')) {
        searchTerms.push('palov', 'plov', 'плов');
      } else if (lower.includes('palov') || lower.includes('plov') || lower.includes('плов')) {
        searchTerms.push('palov', 'plov', 'плов');
      } else if (lower.includes('somsa') || lower.includes('samsa') || lower.includes('самса')) {
        searchTerms.push('somsa', 'samsa', 'самса');
      } else if (lower.includes('shorva') || lower.includes("sho'rva") || lower.includes('шурпа')) {
        searchTerms.push("sho'rva", 'shurpa', 'шурпа');
      }
    }

    const uniqueTerms = Array.from(new Set(searchTerms));

    const recipes = await this.prisma.publicRecipe.findMany({
      where: {
        status: 'PUBLISHED',
        ...(cuisine ? { cuisine } : {}),
        ...(uniqueTerms.length > 0
          ? {
              OR: uniqueTerms.flatMap((term) => [
                { titleUz: { contains: term, mode: 'insensitive' as const } },
                { titleRu: { contains: term, mode: 'insensitive' as const } },
                { titleEn: { contains: term, mode: 'insensitive' as const } },
                { descriptionUz: { contains: term, mode: 'insensitive' as const } },
                { descriptionRu: { contains: term, mode: 'insensitive' as const } },
                { descriptionEn: { contains: term, mode: 'insensitive' as const } },
                { slugUz: { contains: term, mode: 'insensitive' as const } },
                { slugRu: { contains: term, mode: 'insensitive' as const } },
                { slugEn: { contains: term, mode: 'insensitive' as const } },
              ]),
            }
          : {}),
      },
      skip: offset,
      take: limit,
      orderBy: [{ averageRating: 'desc' }, { ratingCount: 'desc' }, { id: 'asc' }],
    });

    return recipes.map((r) => ({
      id: r.id,
      slugUz: r.slugUz,
      slugRu: r.slugRu,
      slugEn: r.slugEn,
      titleUz: r.titleUz,
      titleRu: r.titleRu,
      titleEn: r.titleEn,
      descriptionUz: r.descriptionUz || undefined,
      descriptionRu: r.descriptionRu || undefined,
      descriptionEn: r.descriptionEn || undefined,
      cuisine: r.cuisine as CuisineType,
      difficulty: r.difficulty as Difficulty,
      prepTimeMinutes: r.prepTimeMinutes,
      cookTimeMinutes: r.cookTimeMinutes,
      totalTimeMinutes: r.totalTimeMinutes,
      featuredImage: r.featuredImage,
      averageRating: r.averageRating,
      ratingCount: r.ratingCount,
    }));
  }
}
