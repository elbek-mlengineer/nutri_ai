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

/**
 * Universal background seasonings/oils that never define a dish by themselves
 * (keeps parity with apps/ml/features.py BACKGROUND_STAPLE_SLUGS).
 */
const BACKGROUND_STAPLE_SLUGS = new Set(['salt', 'black-pepper', 'cooking-oil', 'water']);

interface RecipeIngredientEntry {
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
}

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
  ingredients: RecipeIngredientEntry[];
}

function getHeroPrimaryIngredients(
  ingredients: RecipeIngredientEntry[],
): RecipeIngredientEntry[] {
  const rawPrimary = ingredients.filter((i) => i.isPrimary);
  const hero = rawPrimary.filter(
    (i) => !BACKGROUND_STAPLE_SLUGS.has((i.ingredient?.slug || '').toLowerCase()),
  );
  return hero.length > 0 ? hero : rawPrimary;
}

function getCoreRequiredIngredients(
  required: RecipeIngredientEntry[],
): RecipeIngredientEntry[] {
  const core = required.filter(
    (i) =>
      !BACKGROUND_STAPLE_SLUGS.has((i.ingredient?.slug || '').toLowerCase()) &&
      (i.isPrimary || !i.ingredient?.isStaple),
  );
  return core.length > 0 ? core : required;
}

function computePrimaryProminence(
  selectedSet: Set<string>,
  primary: RecipeIngredientEntry[],
  fallbackRatio: number,
): number {
  if (primary.length === 0) return fallbackRatio;
  let totalWeight = 0;
  let matchedWeight = 0;
  for (let idx = 0; idx < primary.length; idx++) {
    const w = 1.0 / (1.0 + 0.15 * idx);
    totalWeight += w;
    if (selectedSet.has(primary[idx].ingredientId)) {
      matchedWeight += w;
    }
  }
  return totalWeight > 0 ? matchedWeight / totalWeight : 0;
}

@Injectable()
export class MatchingService {
  private publishedRecipesCache: {
    expiresAt: number;
    data: RecipeWithIngredientsAndRatings[];
  } | null = null;
  private static readonly CACHE_TTL_MS = 30_000;

  constructor(private readonly prisma: PrismaService) {}

  invalidateCache(): void {
    this.publishedRecipesCache = null;
  }

  private async getPublishedRecipes(filters?: {
    cuisine?: string;
    difficulty?: Difficulty;
    maxTimeMinutes?: number;
  }): Promise<RecipeWithIngredientsAndRatings[]> {
    const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

    if (!isTestEnv && this.publishedRecipesCache && Date.now() < this.publishedRecipesCache.expiresAt) {
      return this.publishedRecipesCache.data;
    }

    const recipes = (await this.prisma.publicRecipe.findMany({
      where: {
        status: 'PUBLISHED',
        ...(isTestEnv && filters?.cuisine && filters.cuisine !== 'ALL'
          ? { cuisine: filters.cuisine as CuisineType }
          : {}),
        ...(isTestEnv && filters?.difficulty ? { difficulty: filters.difficulty } : {}),
        ...(isTestEnv && filters?.maxTimeMinutes
          ? { totalTimeMinutes: { lte: filters.maxTimeMinutes } }
          : {}),
      },
      include: {
        ingredients: {
          orderBy: { displayOrder: 'asc' },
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

    if (!isTestEnv) {
      this.publishedRecipesCache = {
        expiresAt: Date.now() + MatchingService.CACHE_TTL_MS,
        data: recipes,
      };
    }

    return recipes;
  }

  /**
   * Hybrid Recipe Matching Engine:
   * - Enforces strict zero-match and primary-ingredient guardrails so unrelated recipes
   *   (like 2-ingredient compotes) can never leak into results.
   * - Supports both focused 1–3 ingredient discovery queries (e.g. "tomato" or
   *   "potato + egg + tomato") and full-pantry cooking queries.
   * - Uses LightGBM v2 ML scoring when FastAPI service is available, with an aligned
   *   deterministic fallback when offline.
   */
  async matchRecipes(
    dto: RecipeMatchRequestDto,
    userId?: string,
  ): Promise<RecipeMatchResponseDto> {
    const selectedSet = new Set(dto.ingredientIds || []);
    const { filters, sort = SortOption.SMART, page = 1, limit = 6 } = dto;

    if (selectedSet.size === 0) {
      return {
        fullMatches: { items: [], total: 0 },
        partialMatches: { items: [], total: 0 },
        pagination: { page, limit },
      };
    }

    // Fetch published recipes (cached in memory for 30s in runtime; uncached in unit tests)
    const allRecipes = await this.getPublishedRecipes(filters);

    // Pre-filter by cuisine/difficulty/time & zero-match before serializing to ML service
    const recipes = allRecipes.filter((recipe) => {
      if (filters?.cuisine && filters.cuisine !== 'ALL' && recipe.cuisine !== filters.cuisine) {
        return false;
      }
      if (filters?.difficulty && recipe.difficulty !== filters.difficulty) {
        return false;
      }
      if (filters?.maxTimeMinutes && recipe.totalTimeMinutes > filters.maxTimeMinutes) {
        return false;
      }
      return recipe.ingredients.some((i) => selectedSet.has(i.ingredientId));
    });

    // Resolve selected ingredient IDs to canonical slugs for ML ranker
    const idToSlug = new Map<string, string>();
    for (const r of allRecipes) {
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

    // Fetch LightGBM v2 ML scores + user favorites/ratings in parallel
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

    const [mlRankings, favoritesRows, ratingsRows] = await Promise.all([
      recipes.length > 0 ? fetchMlRankings(selectedSlugs, mlCandidates) : Promise.resolve(null),
      userId
        ? this.prisma.favorite.findMany({
            where: { userId },
            select: { recipeId: true },
          })
        : Promise.resolve([] as { recipeId: string }[]),
      userId
        ? this.prisma.recipeRating.findMany({
            where: { userId },
            select: { recipeId: true, rating: true },
          })
        : Promise.resolve([] as { recipeId: string; rating: number }[]),
    ]);

    const userFavorites = new Set<string>(favoritesRows.map((f) => f.recipeId));
    const userRatingsMap = new Map<string, number>(ratingsRows.map((r) => [r.recipeId, r.rating]));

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

      const matchedAll = recipe.ingredients.filter((i) => selectedSet.has(i.ingredientId));
      // Hard zero-match guardrail: never include a recipe that shares zero selected ingredients
      if (matchedAll.length === 0) {
        continue;
      }

      const requiredIngredients = recipe.ingredients.filter((i) => i.isRequired);
      const optionalIngredients = recipe.ingredients.filter((i) => !i.isRequired);
      const primaryIngredients = getHeroPrimaryIngredients(recipe.ingredients);
      const coreRequiredIngredients = getCoreRequiredIngredients(requiredIngredients);

      const missingRequired: RecipeIngredientEntry[] = [];
      const matchedRequired: RecipeIngredientEntry[] = [];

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

      const matchedPrimary = primaryIngredients.filter((i) => selectedSet.has(i.ingredientId));
      const matchedPrimaryCount = matchedPrimary.length;
      const totalPrimaryCount = primaryIngredients.length;

      const matchedCoreRequired = coreRequiredIngredients.filter((i) =>
        selectedSet.has(i.ingredientId),
      );
      const matchedCoreRequiredCount = matchedCoreRequired.length;
      const matchedOptionalCount = optionalIngredients.filter((i) =>
        selectedSet.has(i.ingredientId),
      ).length;

      const requiredCoverage =
        totalRequiredCount > 0 ? matchedRequiredCount / totalRequiredCount : 1.0;
      const primaryCoverage =
        totalPrimaryCount > 0 ? matchedPrimaryCount / totalPrimaryCount : requiredCoverage;
      const primaryProminence = computePrimaryProminence(
        selectedSet,
        primaryIngredients,
        requiredCoverage,
      );
      const coreCoverage =
        coreRequiredIngredients.length > 0
          ? matchedCoreRequiredCount / coreRequiredIngredients.length
          : requiredCoverage;
      const optionalCoverage =
        optionalIngredients.length > 0 ? matchedOptionalCount / optionalIngredients.length : 1.0;

      const selectedPrimaryRatio = matchedPrimaryCount / selectedSet.size;
      const userUtilization = matchedAll.length / selectedSet.size;

      const mlEntry = mlRankings?.get(recipe.id);
      const mlTieBreaker =
        recipe.averageRating * 0.4 + Math.min(recipe.ratingCount, 20) * 0.05;

      let smartScore = 0;
      let matchType: MatchType | null = null;

      if (
        missingRequiredCount === 0 &&
        (totalRequiredCount > 0 ? matchedRequiredCount > 0 : matchedAll.length > 0)
      ) {
        // FULL MATCH: All required ingredients are present
        matchType = MatchType.FULL_MATCH;
        const completenessRatio = totalRequiredCount > 0 ? 1.0 : 0.8;
        const ratingBonus =
          recipe.averageRating * 2 + Math.min(recipe.ratingCount, 20) * 0.1;
        smartScore = mlEntry
          ? 100 + mlEntry.mlScore * 0.5 + mlTieBreaker
          : 100 + completenessRatio * 20 + primaryProminence * 15 + ratingBonus;
      } else {
        // PARTIAL MATCH admission rules (require at least 1 matched required ingredient)
        const isNearComplete =
          matchedRequiredCount > 0 &&
          missingRequiredCount <= 2 &&
          (matchedPrimaryCount > 0 ||
            matchedCoreRequiredCount > 0 ||
            missingRequiredCount === 1);

        const isPrimaryFocused =
          matchedPrimaryCount >= 1 &&
          (selectedSet.size <= 3 ||
            primaryCoverage >= 0.35 ||
            matchedPrimaryCount >= 2 ||
            (mlEntry != null && mlEntry.mlScore >= 35));

        const isFocusedNonPrimaryCore =
          selectedSet.size <= 2 && matchedCoreRequiredCount >= 1;

        if (!isNearComplete && !isPrimaryFocused && !isFocusedNonPrimaryCore) {
          continue;
        }

        matchType = MatchType.PARTIAL_MATCH;

        if (mlEntry && mlEntry.mlScore > 0) {
          smartScore = mlEntry.mlScore + (matchedPrimaryCount > 0 ? 5 : 0) + mlTieBreaker;
        } else {
          // Deterministic fallback aligned with ML v2 ground-truth scoring
          const completeness =
            0.34 * primaryProminence +
            0.28 * coreCoverage +
            0.24 * requiredCoverage +
            0.08 * primaryCoverage +
            0.06 * optionalCoverage;
          const queryFocus = 0.68 * selectedPrimaryRatio + 0.32 * userUtilization;
          let fallbackRaw =
            selectedSet.size <= 3
              ? 0.70 * completeness + 0.30 * queryFocus * (0.42 + 0.58 * primaryProminence)
              : 0.88 * completeness + 0.12 * queryFocus;

          const missingCore = coreRequiredIngredients.length - matchedCoreRequiredCount;
          if (selectedSet.size >= 4) {
            if (missingCore >= 3) fallbackRaw *= 0.50;
            else if (missingCore === 2) fallbackRaw *= 0.80;
            else if (missingCore === 1) fallbackRaw *= 0.92;
          } else {
            if (missingCore >= 4) fallbackRaw *= 0.68;
            else if (missingCore === 3) fallbackRaw *= 0.82;
            else if (missingCore === 2) fallbackRaw *= 0.92;
          }

          if (totalPrimaryCount > 0 && matchedPrimaryCount === 0) {
            fallbackRaw *= 0.40;
          }
          if (matchedCoreRequiredCount === 0) {
            fallbackRaw = Math.min(fallbackRaw, 0.10);
          }

          smartScore =
            Math.max(0, Math.min(1, fallbackRaw)) * 100 +
            (matchedPrimaryCount > 0 ? 5 : 0) +
            mlTieBreaker;
        }
      }

      const heroPrimaryIds = new Set(primaryIngredients.map((i) => i.ingredientId));
      const matchedIngredientNames = [...matchedAll]
        .sort((a, b) => {
          const reqDiff = Number(b.isRequired) - Number(a.isRequired);
          if (reqDiff !== 0) return reqDiff;
          return Number(heroPrimaryIds.has(b.ingredientId)) - Number(heroPrimaryIds.has(a.ingredientId));
        })
        .map((m) => ({
          uz: m.ingredient.nameUz,
          ru: m.ingredient.nameRu,
          en: m.ingredient.nameEn,
          isPrimary: heroPrimaryIds.has(m.ingredientId),
          isRequired: m.isRequired,
        }));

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
        matchedPrimaryCount,
        totalPrimaryCount,
        missingRequiredCount,
        matchedIngredientNames,
        missingIngredientIds: missingRequired.map((m) => m.ingredientId),
        missingIngredientNames: missingRequired.map((m) => ({
          uz: m.ingredient.nameUz,
          ru: m.ingredient.nameRu,
          en: m.ingredient.nameEn,
        })),
        smartScore,
        ...(mlEntry && mlEntry.mlScore > 0
          ? {
              mlScore: mlEntry.mlScore,
              mlSubstitutions: mlEntry.substitutions,
            }
          : {}),
      };

      if (matchType === MatchType.FULL_MATCH) {
        fullMatchCards.push(card);
      } else if (matchType === MatchType.PARTIAL_MATCH) {
        partialMatchCards.push(card);
      }
    }

    // Deterministic Sorting Function
    const sortFn = (a: RecipeCardDto, b: RecipeCardDto) => {
      if (sort === SortOption.SMART) {
        const diff = (b.smartScore || 0) - (a.smartScore || 0);
        if (Math.abs(diff) > 0.001) return diff;
      } else if (sort === SortOption.RELEVANCE) {
        if ((b.matchedPrimaryCount || 0) !== (a.matchedPrimaryCount || 0)) {
          return (b.matchedPrimaryCount || 0) - (a.matchedPrimaryCount || 0);
        }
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

    // Pagination (initial 6, load more adds 6); keep unfiltered match-type totals accurate for tabs
    const startIndex = (page - 1) * limit;
    const paginatedFull =
      filters?.matchType === 'PARTIAL'
        ? []
        : fullMatchCards.slice(startIndex, startIndex + limit);
    const paginatedPartial =
      filters?.matchType === 'FULL'
        ? []
        : partialMatchCards.slice(startIndex, startIndex + limit);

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
