import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CuisineType,
  Difficulty,
  MatchType,
  RecipeCardDto,
  RecipeMatchRequestDto,
  RecipeMatchResponseDto,
  SortOption,
} from '@recipe-finder/contracts';
import { fetchMlRankings, MlCandidateRecipe, MlRankedRecipe } from './ml-client.js';

interface RecipeWithIngredientsAndRatings {
  id: string;
  slugUz: string;
  slugRu: string;
  slugEn: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  cuisine: CuisineType;
  difficulty: Difficulty;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  featuredImage: string | null;
  averageRating: number;
  ratingCount: number;
  ingredients: {
    id: string;
    ingredientId: string;
    isRequired: boolean;
    isPrimary: boolean;
    ingredient: {
      id: string;
      slug: string;
      nameUz: string;
      nameRu: string;
      nameEn: string;
      isStaple: boolean;
      category?: {
        slug: string;
      } | null;
    };
  }[];
}

@Injectable()
export class MatchingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deterministic Rule-Based Recipe Matching Engine
   */
  async matchRecipes(
    dto: RecipeMatchRequestDto,
    userId?: string,
  ): Promise<RecipeMatchResponseDto> {
    const selectedSet = new Set(dto.ingredientIds || []);
    const { filters, sort = SortOption.SMART, page = 1, limit = 6 } = dto;

    // Fetch all published public recipes with their structured ingredients
    const recipes = (await this.prisma.publicRecipe.findMany({
      where: {
        status: 'PUBLISHED',
        ...(filters?.cuisine && filters.cuisine !== 'ALL'
          ? { cuisine: filters.cuisine as CuisineType }
          : {}),
        ...(filters?.difficulty ? { difficulty: filters.difficulty } : {}),
        ...(filters?.maxTimeMinutes
          ? { totalTimeMinutes: { lte: filters.maxTimeMinutes } }
          : {}),
      },
      include: {
        ingredients: {
          include: {
            ingredient: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    })) as unknown as RecipeWithIngredientsAndRatings[];

    // Resolve selected ingredient IDs to canonical slugs for ML ranker
    const idToSlug = new Map<string, string>();
    for (const r of recipes) {
      for (const item of r.ingredients) {
        if (item.ingredient?.slug) {
          idToSlug.set(item.ingredientId, item.ingredient.slug);
        }
      }
    }
    const missingIds = [...selectedSet].filter((id) => !idToSlug.has(id));
    if (missingIds.length > 0 && this.prisma.ingredient?.findMany) {
      const extraIngredients = await this.prisma.ingredient.findMany({
        where: { id: { in: missingIds } },
        select: { id: true, slug: true },
      });
      for (const ing of extraIngredients) {
        idToSlug.set(ing.id, ing.slug);
      }
    }
    const selectedSlugs = [...selectedSet]
      .map((id) => idToSlug.get(id))
      .filter((s): s is string => Boolean(s));

    // Fetch LightGBM ML scores (returns null gracefully if ML service is offline)
    const mlCandidates: MlCandidateRecipe[] = recipes.map((r) => ({
      id: r.id,
      titleUz: r.titleUz,
      titleEn: r.titleEn,
      cuisine: String(r.cuisine),
      difficulty: String(r.difficulty),
      totalTimeMinutes: r.totalTimeMinutes,
      ingredients: r.ingredients.map((item) => ({
        slug: item.ingredient.slug,
        category: item.ingredient.category?.slug || 'other',
        isPrimary: item.isPrimary,
        isRequired: item.isRequired,
        isStaple: item.ingredient.isStaple,
      })),
    }));
    const mlRankings: Map<string, MlRankedRecipe> | null = await fetchMlRankings(
      selectedSlugs,
      mlCandidates,
    );

    // Fetch user's favorited recipe IDs if authenticated
    let userFavorites = new Set<string>();
    let userRatingsMap = new Map<string, number>();
    if (userId) {
      const favorites = await this.prisma.favorite.findMany({
        where: { userId },
        select: { recipeId: true },
      });
      userFavorites = new Set(favorites.map((f) => f.recipeId));

      const ratings = await this.prisma.recipeRating.findMany({
        where: { userId },
        select: { recipeId: true, rating: true },
      });
      userRatingsMap = new Map(ratings.map((r) => [r.recipeId, r.rating]));
    }

    const fullMatchCards: RecipeCardDto[] = [];
    const partialMatchCards: RecipeCardDto[] = [];

    for (const recipe of recipes) {
      if (filters?.cuisine && filters.cuisine !== 'ALL' && recipe.cuisine !== filters.cuisine) {
        continue;
      }
      if (filters?.difficulty && recipe.difficulty !== filters.difficulty) {
        continue;
      }
      if (filters?.maxTimeMinutes && recipe.totalTimeMinutes > filters.maxTimeMinutes) {
        continue;
      }

      const requiredIngredients = recipe.ingredients.filter((i) => i.isRequired);
      const optionalIngredients = recipe.ingredients.filter((i) => !i.isRequired);
      const primaryIngredients = recipe.ingredients.filter((i) => i.isPrimary);

      const missingRequired: typeof requiredIngredients = [];
      const matchedRequired: typeof requiredIngredients = [];

      for (const item of requiredIngredients) {
        if (selectedSet.has(item.ingredientId)) {
          matchedRequired.push(item);
        } else {
          missingRequired.push(item);
        }
      }

      const totalRequiredCount = requiredIngredients.length;
      const matchedRequiredCount = matchedRequired.length;
      const missingRequiredCount = missingRequired.length;

      // Primary ingredient coverage
      let matchedPrimaryCount = 0;
      for (const item of primaryIngredients) {
        if (selectedSet.has(item.ingredientId)) {
          matchedPrimaryCount++;
        }
      }
      const primaryCoverage =
        primaryIngredients.length > 0
          ? matchedPrimaryCount / primaryIngredients.length
          : 1.0;

      // Smart Ranking Score calculation (ML-enhanced when FastAPI service is available)
      const mlEntry = mlRankings?.get(recipe.id);
      let smartScore = 0;
      let matchType: MatchType | null = null;

      if (missingRequiredCount === 0) {
        // FULL MATCH: All required ingredients are present
        matchType = MatchType.FULL_MATCH;
        const completenessRatio = totalRequiredCount > 0 ? 1.0 : 0.8;
        const ratingBonus =
          recipe.averageRating * 2 + Math.min(recipe.ratingCount, 20) * 0.1;
        const mlTieBreaker =
          recipe.averageRating * 0.4 + Math.min(recipe.ratingCount, 20) * 0.05;
        smartScore = mlEntry
          ? 100 + mlEntry.mlScore * 0.5 + mlTieBreaker
          : 100 + completenessRatio * 20 + primaryCoverage * 15 + ratingBonus;
      } else if (
        missingRequiredCount === 1 ||
        missingRequiredCount === 2 ||
        (mlEntry && mlEntry.mlScore >= 50)
      ) {
        // PARTIAL MATCH: Missing 1–2 required ingredients, or strong ML match (e.g. category substitution)
        matchType = MatchType.PARTIAL_MATCH;
        const penalty = missingRequiredCount === 1 ? 20 : 40;
        const completenessRatio =
          totalRequiredCount > 0 ? matchedRequiredCount / totalRequiredCount : 0.5;
        const ratingBonus =
          recipe.averageRating * 2 + Math.min(recipe.ratingCount, 20) * 0.1;
        const mlTieBreaker =
          recipe.averageRating * 0.4 + Math.min(recipe.ratingCount, 20) * 0.05;
        smartScore = mlEntry
          ? mlEntry.mlScore + mlTieBreaker
          : 60 - penalty + completenessRatio * 25 + primaryCoverage * 15 + ratingBonus;
      } else {
        // Missing > 2 required ingredients and low ML score: excluded from qualifying match results
        continue;
      }

      const card: RecipeCardDto = {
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
        cuisine: recipe.cuisine,
        difficulty: recipe.difficulty,
        prepTimeMinutes: recipe.prepTimeMinutes,
        cookTimeMinutes: recipe.cookTimeMinutes,
        totalTimeMinutes: recipe.totalTimeMinutes,
        featuredImage: recipe.featuredImage,
        averageRating: recipe.averageRating,
        ratingCount: recipe.ratingCount,
        isFavorited: userFavorites.has(recipe.id),
        userRating: userRatingsMap.get(recipe.id) || null,

        matchType,
        matchedRequiredCount,
        totalRequiredCount,
        missingRequiredCount,
        missingIngredientIds: missingRequired.map((m) => m.ingredientId),
        missingIngredientNames: missingRequired.map((m) => ({
          uz: m.ingredient.nameUz,
          ru: m.ingredient.nameRu,
          en: m.ingredient.nameEn,
        })),
        smartScore,
        ...(mlEntry
          ? {
              mlScore: mlEntry.mlScore,
              mlSubstitutions: mlEntry.substitutions,
            }
          : {}),
      };

      if (matchType === MatchType.FULL_MATCH) {
        if (!filters?.matchType || filters.matchType === 'ALL' || filters.matchType === 'FULL') {
          fullMatchCards.push(card);
        }
      } else if (matchType === MatchType.PARTIAL_MATCH) {
        if (!filters?.matchType || filters.matchType === 'ALL' || filters.matchType === 'PARTIAL') {
          partialMatchCards.push(card);
        }
      }
    }

    // Deterministic Sorting Function
    const sortFn = (a: RecipeCardDto, b: RecipeCardDto) => {
      if (sort === SortOption.SMART) {
        const diff = (b.smartScore || 0) - (a.smartScore || 0);
        if (Math.abs(diff) > 0.001) return diff;
      } else if (sort === SortOption.RELEVANCE) {
        if ((a.missingRequiredCount || 0) !== (b.missingRequiredCount || 0)) {
          return (a.missingRequiredCount || 0) - (b.missingRequiredCount || 0);
        }
        const diff = (b.matchedRequiredCount || 0) - (a.matchedRequiredCount || 0);
        if (diff !== 0) return diff;
      } else if (sort === SortOption.RATING) {
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        if (b.ratingCount !== a.ratingCount) {
          return b.ratingCount - a.ratingCount;
        }
      } else if (sort === SortOption.TIME) {
        if (a.totalTimeMinutes !== b.totalTimeMinutes) {
          return a.totalTimeMinutes - b.totalTimeMinutes;
        }
      }
      // Stable tie-breaking by ID
      return a.id.localeCompare(b.id);
    };

    fullMatchCards.sort(sortFn);
    partialMatchCards.sort(sortFn);

    // Pagination (initial 6, load more adds 6)
    const startIndex = (page - 1) * limit;
    const paginatedFull = fullMatchCards.slice(startIndex, startIndex + limit);
    const paginatedPartial = partialMatchCards.slice(startIndex, startIndex + limit);

    return {
      fullMatches: {
        items: paginatedFull,
        total: fullMatchCards.length,
      },
      partialMatches: {
        items: paginatedPartial,
        total: partialMatchCards.length,
      },
      pagination: {
        page,
        limit,
      },
    };
  }
}
