import { describe, it, expect, beforeEach } from 'vitest';
import { MatchingService } from './matching.service.js';
import { CuisineType, Difficulty, MatchType, SortOption } from '@recipe-finder/contracts';

describe('MatchingService (Hybrid Rule + ML Matching Engine)', () => {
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
          ingredient: { id: 'ing-oil', slug: 'cooking-oil', nameUz: "Yog'", nameRu: 'Масло', nameEn: 'Oil', isStaple: true },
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
          ingredient: { id: 'ing-beef', slug: 'beef', nameUz: "Go'sht", nameRu: 'Мясо', nameEn: 'Beef', isStaple: false },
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
          ingredient: { id: 'ing-oil', slug: 'cooking-oil', nameUz: "Yog'", nameRu: 'Масло', nameEn: 'Oil', isStaple: true },
        },
      ],
    },
    {
      id: 'recipe-kompot',
      slugUz: 'olchali-kompot',
      slugRu: 'vishnevyj-kompot',
      slugEn: 'cherry-compote',
      titleUz: 'Olchali kompot',
      titleRu: 'Вишнёвый компот',
      titleEn: 'Cherry Compote',
      descriptionUz: '',
      descriptionRu: '',
      descriptionEn: '',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 5,
      cookTimeMinutes: 15,
      totalTimeMinutes: 20,
      featuredImage: null,
      averageRating: 4.9,
      ratingCount: 120,
      ingredients: [
        {
          id: 'ri-k1',
          ingredientId: 'ing-cherry',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-cherry', slug: 'cherry', nameUz: 'Olcha', nameRu: 'Вишня', nameEn: 'Cherry', isStaple: false },
        },
        {
          id: 'ri-k2',
          ingredientId: 'ing-sugar',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-sugar', slug: 'sugar', nameUz: 'Shakar', nameRu: 'Сахар', nameEn: 'Sugar', isStaple: true },
        },
      ],
    },
    {
      id: 'recipe-achichuk',
      slugUz: 'achchiq-chuchuk',
      slugRu: 'achichuk',
      slugEn: 'achichuk-salad',
      titleUz: 'Achchiq-chuchuk salati',
      titleRu: 'Салат Ачичук',
      titleEn: 'Achichuk Tomato Salad',
      descriptionUz: '',
      descriptionRu: '',
      descriptionEn: '',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 10,
      cookTimeMinutes: 0,
      totalTimeMinutes: 10,
      featuredImage: null,
      averageRating: 4.7,
      ratingCount: 80,
      ingredients: [
        {
          id: 'ri-a1',
          ingredientId: 'ing-tomato',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-tomato', slug: 'tomato', nameUz: 'Pomidor', nameRu: 'Помидор', nameEn: 'Tomato', isStaple: false },
        },
        {
          id: 'ri-a2',
          ingredientId: 'ing-onion',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-onion', slug: 'onion', nameUz: 'Piyoz', nameRu: 'Лук', nameEn: 'Onion', isStaple: true },
        },
        {
          id: 'ri-a3',
          ingredientId: 'ing-basil',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-basil', slug: 'basil', nameUz: 'Rayhon', nameRu: 'Базилик', nameEn: 'Basil', isStaple: false },
        },
        {
          id: 'ri-a4',
          ingredientId: 'ing-chili',
          isRequired: true,
          isPrimary: false,
          ingredient: { id: 'ing-chili', slug: 'chili-pepper', nameUz: 'Achchiq qalampir', nameRu: 'Перец чили', nameEn: 'Chili', isStaple: false },
        },
        {
          id: 'ri-a5',
          ingredientId: 'ing-salt',
          isRequired: true,
          isPrimary: false,
          ingredient: { id: 'ing-salt', slug: 'salt', nameUz: 'Tuz', nameRu: 'Соль', nameEn: 'Salt', isStaple: true },
        },
      ],
    },
    {
      id: 'recipe-dimlama',
      slugUz: 'dimlama',
      slugRu: 'dimlama',
      slugEn: 'dimlama',
      titleUz: 'Dimlama',
      titleRu: 'Димлама',
      titleEn: 'Dimlama',
      descriptionUz: '',
      descriptionRu: '',
      descriptionEn: '',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.MEDIUM,
      prepTimeMinutes: 20,
      cookTimeMinutes: 70,
      totalTimeMinutes: 90,
      featuredImage: null,
      averageRating: 4.9,
      ratingCount: 95,
      ingredients: [
        {
          id: 'ri-d1',
          ingredientId: 'ing-beef',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-beef', slug: 'beef', nameUz: "Go'sht", nameRu: 'Мясо', nameEn: 'Beef', isStaple: false },
        },
        {
          id: 'ri-d2',
          ingredientId: 'ing-cabbage',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-cabbage', slug: 'cabbage', nameUz: 'Karam', nameRu: 'Капуста', nameEn: 'Cabbage', isStaple: false },
        },
        {
          id: 'ri-d3',
          ingredientId: 'ing-potato',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-potato', slug: 'potato', nameUz: 'Kartoshka', nameRu: 'Картофель', nameEn: 'Potato', isStaple: true },
        },
        {
          id: 'ri-d4',
          ingredientId: 'ing-carrot',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-carrot', slug: 'carrot', nameUz: 'Sabzi', nameRu: 'Морковь', nameEn: 'Carrot', isStaple: false },
        },
        {
          id: 'ri-d5',
          ingredientId: 'ing-onion',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-onion', slug: 'onion', nameUz: 'Piyoz', nameRu: 'Лук', nameEn: 'Onion', isStaple: true },
        },
        {
          id: 'ri-d6',
          ingredientId: 'ing-tomato',
          isRequired: true,
          isPrimary: true,
          ingredient: { id: 'ing-tomato', slug: 'tomato', nameUz: 'Pomidor', nameRu: 'Помидор', nameEn: 'Tomato', isStaple: false },
        },
      ],
    },
  ];

  beforeEach(() => {
    process.env.ML_SERVICE_ENABLED = 'false';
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
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-egg', 'ing-tomato', 'ing-oil'],
    });

    expect(result.fullMatches.items.length).toBe(1);
    expect(result.fullMatches.items[0].id).toBe('recipe-omelette');
    expect(result.fullMatches.items[0].matchType).toBe(MatchType.FULL_MATCH);
    expect(result.fullMatches.items[0].missingRequiredCount).toBe(0);
    expect(result.fullMatches.items[0].matchedPrimaryCount).toBe(2);
  });

  it('identifies Partial Match when missing 1 required ingredient', async () => {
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
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-beef', 'ing-rice', 'ing-oil'],
    });

    const plovMatch = result.partialMatches.items.find((r) => r.id === 'recipe-plov');
    expect(plovMatch).toBeDefined();
    expect(plovMatch?.missingRequiredCount).toBe(2);
    expect(plovMatch?.missingIngredientIds).toEqual(['ing-carrot', 'ing-onion']);
  });

  it('excludes recipes missing more than 2 required ingredients when only background staple oil matches', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-oil'],
    });

    const plovMatch = result.partialMatches.items.find((r) => r.id === 'recipe-plov');
    expect(plovMatch).toBeUndefined();
    const kompotMatch = result.partialMatches.items.find((r) => r.id === 'recipe-kompot');
    expect(kompotMatch).toBeUndefined();
  });

  it('never leaks unrelated 2-ingredient recipes (e.g. Olchali kompot) for potato + egg + tomato', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-potato', 'ing-egg', 'ing-tomato'],
    });

    const allReturned = [...result.fullMatches.items, ...result.partialMatches.items];
    expect(allReturned.find((r) => r.id === 'recipe-kompot')).toBeUndefined();
    expect(allReturned.find((r) => r.id === 'recipe-plov')).toBeUndefined();
    // Omelette (2/2 primary: egg + tomato) should rank #1
    expect(allReturned[0]?.id).toBe('recipe-omelette');
    expect(allReturned[0]?.matchedIngredientNames?.map((i) => i.en)).toEqual(['Egg', 'Tomato']);
  });

  it('returns tomato-focused dishes first when only tomato is selected, excluding non-tomato dishes', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-tomato'],
    });

    const allReturned = [...result.fullMatches.items, ...result.partialMatches.items];
    expect(allReturned.length).toBeGreaterThanOrEqual(2);
    expect(allReturned.find((r) => r.id === 'recipe-kompot')).toBeUndefined();
    expect(allReturned.find((r) => r.id === 'recipe-plov')).toBeUndefined();
    // Tomato-centric Omelette / Achichuk must outrank 6-primary Dimlama
    const achichukIdx = allReturned.findIndex((r) => r.id === 'recipe-achichuk');
    const dimlamaIdx = allReturned.findIndex((r) => r.id === 'recipe-dimlama');
    expect(achichukIdx).toBeGreaterThanOrEqual(0);
    expect(dimlamaIdx).toBeGreaterThan(achichukIdx);
  });

  it('returns empty results when no ingredients are selected', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: [],
    });
    expect(result.fullMatches.total).toBe(0);
    expect(result.partialMatches.total).toBe(0);
  });

  it('respects cuisine filter', async () => {
    const result = await matchingService.matchRecipes({
      ingredientIds: ['ing-egg', 'ing-tomato', 'ing-oil', 'ing-beef', 'ing-rice', 'ing-carrot'],
      filters: {
        cuisine: CuisineType.UZBEK,
      },
    });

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

    expect(result.fullMatches.items[0].id).toBe('recipe-omelette');
    expect(result.fullMatches.items[1].id).toBe('recipe-plov');
  });
});
