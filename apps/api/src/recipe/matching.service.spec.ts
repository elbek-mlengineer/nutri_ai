import { describe, it, expect, beforeEach } from 'vitest';
import { MatchingService } from './matching.service.js';
import { CuisineType, Difficulty, MatchType, SortOption } from '@recipe-finder/contracts';

describe('MatchingService (Deterministic Rule-Based Matching Engine)', () => {
  let matchingService: MatchingService;
  let mockPrisma: any;

  const mockRecipes = [
    {
      id: 'recipe-omelette',
      slugUz: 'omlet-uz',
      slugRu: 'omlet-ru',
      slugEn: 'omlet-en',
      titleUz: 'Omlet',
      titleRu: 'Омлет',
      titleEn: 'Omelette',
      descriptionUz: '',
      descriptionRu: '',
      descriptionEn: '',
      cuisine: CuisineType.INTERNATIONAL,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 5,
      cookTimeMinutes: 10,
      totalTimeMinutes: 15,
      featuredImage: null,
      averageRating: 4.8,
      ratingCount: 50,
      ingredients: [
        {
          id: 'ri-1',
          ingredientId: 'ing-egg',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-egg', slug: 'egg', nameUz: 'Tuxum', nameRu: 'Яйцо', nameEn: 'Egg', isStaple: true },
        },
        {
          id: 'ri-2',
          ingredientId: 'ing-tomato',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-tomato', slug: 'tomato', nameUz: 'Pomidor', nameRu: 'Помидор', nameEn: 'Tomato', isStaple: false },
        },
        {
          id: 'ri-3',
          ingredientId: 'ing-oil',
          isRequired: true,
          isPrimary: false,
          ingredient: { id: 'ing-oil', slug: 'cooking-oil', nameUz: 'Yog\'', nameRu: 'Масло', nameEn: 'Oil', isStaple: true },
        },
        {
          id: 'ri-4',
          ingredientId: 'ing-pepper',
          isRequired: false, // OPTIONAL ingredient
          isPrimary: false,
          ingredient: { id: 'ing-pepper', slug: 'black-pepper', nameUz: 'Murch', nameRu: 'Перец', nameEn: 'Pepper', isStaple: true },
        },
      ],
    },
    {
      id: 'recipe-plov',
      slugUz: 'plov-uz',
      slugRu: 'plov-ru',
      slugEn: 'plov-en',
      titleUz: 'Palov',
      titleRu: 'Плов',
      titleEn: 'Plov',
      descriptionUz: '',
      descriptionRu: '',
      descriptionEn: '',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.MEDIUM,
      prepTimeMinutes: 30,
      cookTimeMinutes: 60,
      totalTimeMinutes: 90,
      featuredImage: null,
      averageRating: 4.9,
      ratingCount: 150,
      ingredients: [
        {
          id: 'ri-p1',
          ingredientId: 'ing-beef',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-beef', slug: 'beef', nameUz: 'Go\'sht', nameRu: 'Мясо', nameEn: 'Beef', isStaple: false },
        },
        {
          id: 'ri-p2',
          ingredientId: 'ing-rice',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-rice', slug: 'rice', nameUz: 'Guruch', nameRu: 'Рис', nameEn: 'Rice', isStaple: true },
        },
        {
          id: 'ri-p3',
          ingredientId: 'ing-carrot',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-carrot', slug: 'carrot', nameUz: 'Sabzi', nameRu: 'Морковь', nameEn: 'Carrot', isStaple: false },
        },
        {
          id: 'ri-p4',
          ingredientId: 'ing-onion',
          isRequired: true,
          isPrimary: false,
          ingredient: { id: 'ing-onion', slug: 'onion', nameUz: 'Piyoz', nameRu: 'Лук', nameEn: 'Onion', isStaple: true },
        },
        {
          id: 'ri-p5',
          ingredientId: 'ing-oil',
          isRequired: true,
          isPrimary: false,
          ingredient: { id: 'ing-oil', slug: 'cooking-oil', nameUz: 'Yog\'', nameRu: 'Масло', nameEn: 'Oil', isStaple: true },
        },
      ],
    },
  ];

  beforeEach(() => {
    mockPrisma = {
      publicRecipe: {
        findMany: async () => mockRecipes,
      },
      favorite: {
        findMany: async () => [],
      },
      recipeRating: {
        findMany: async () => [],
      },
    };
    matchingService = new MatchingService(mockPrisma);
  });

  it('identifies Full Match when all required ingredients are provided', async () => {
    // User selected: egg, tomato, oil (missing optional pepper)
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-egg', 'ing-tomato', 'ing-oil'],
    });

    expect(result.fullMatches.items.length).toBe(1);
    expect(result.fullMatches.items[0].id).toBe('recipe-omelette');
    expect(result.fullMatches.items[0].matchType).toBe(MatchType.FULL_MATCH);
    expect(result.fullMatches.items[0].missingRequiredCount).toBe(0);
    // Missing optional ingredient does not downgrade full match
  });

  it('identifies Partial Match when missing 1 required ingredient', async () => {
    // For Plov (requires beef, rice, carrot, onion, oil), user has: beef, rice, carrot, oil (missing onion)
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-beef', 'ing-rice', 'ing-carrot', 'ing-oil'],
    });

    const plovMatch = result.partialMatches.items.find((r) => r.id === 'recipe-plov');
    expect(plovMatch).toBeDefined();
    expect(plovMatch?.matchType).toBe(MatchType.PARTIAL_MATCH);
    expect(plovMatch?.missingRequiredCount).toBe(1);
    expect(plovMatch?.missingIngredientIds).toEqual(['ing-onion']);
    expect(plovMatch?.missingIngredientNames?.[0].en).toBe('Onion');
  });

  it('identifies Partial Match when missing exactly 2 required ingredients', async () => {
    // User has beef, rice, oil (missing carrot and onion)
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-beef', 'ing-rice', 'ing-oil'],
    });

    const plovMatch = result.partialMatches.items.find((r) => r.id === 'recipe-plov');
    expect(plovMatch).toBeDefined();
    expect(plovMatch?.missingRequiredCount).toBe(2);
    expect(plovMatch?.missingIngredientIds).toEqual(['ing-carrot', 'ing-onion']);
  });

  it('excludes recipes missing more than 2 required ingredients', async () => {
    // User only has oil. Plov misses beef, rice, carrot, onion (4 missing)
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-oil'],
    });

    const plovMatch = result.partialMatches.items.find((r) => r.id === 'recipe-plov');
    expect(plovMatch).toBeUndefined();
  });

  it('respects cuisine filter', async () => {
    // Filter by UZBEK cuisine only
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-egg', 'ing-tomato', 'ing-oil', 'ing-beef', 'ing-rice', 'ing-carrot'],
      filters: {
        cuisine: CuisineType.UZBEK,
      },
    });

    // Omelette (International) should not appear even though user has its ingredients
    const omelette = [...result.fullMatches.items, ...result.partialMatches.items].find(
      (r) => r.id === 'recipe-omelette',
    );
    expect(omelette).toBeUndefined();
  });

  it('correctly sorts by total time', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-egg', 'ing-tomato', 'ing-oil', 'ing-beef', 'ing-rice', 'ing-carrot', 'ing-onion'],
      sort: SortOption.TIME,
    });

    // Both Omelette (15m) and Plov (90m) are full matches. Omelette should be first.
    expect(result.fullMatches.items[0].id).toBe('recipe-omelette');
    expect(result.fullMatches.items[1].id).toBe('recipe-plov');
  });
});
