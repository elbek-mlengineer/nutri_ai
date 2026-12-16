import type { IngredientDto } from '@recipe-finder/contracts';

/**
 * 12 studio white-background ingredient photos extracted into /public/ingredients/.
 * Ordered to match the primary visual hero grid on SearchPage.
 */
export const STUDIO_INGREDIENT_ORDER = [
  'potato',
  'tomato',
  'egg',
  'onion',
  'carrot',
  'beef',
  'rice',
  'cucumber',
  'chicken',
  'garlic',
  'pumpkin',
  'cheese',
] as const;

const STUDIO_PHOTO_SLUGS = new Set<string>(STUDIO_INGREDIENT_ORDER);

/**
 * High-craft culinary visual icons for the remaining PostgreSQL ingredients
 * so every single ingredient card looks balanced inside `.ing-photo-ring`.
 */
const SLUG_EMOJI_MAP: Record<string, string> = {
  // Staples & Dairy
  flour: '🌾',
  pasta: '🍝',
  spaghetti: '🍝',
  fettuccine: '🍝',
  'lasagna-sheets': '🍝',
  'rice-noodles': '🍜',
  'ramen-noodles': '🍜',
  'udon-noodles': '🍜',
  'cooking-oil': '🫗',
  'olive-oil': '🫒',
  'lamb-fat': '🧈',
  butter: '🧈',
  milk: '🥛',
  'coconut-milk': '🥥',
  yogurt: '🥣',
  cream: '🥛',
  'sour-cream': '🥣',
  'cottage-cheese': '🧀',
  'cream-cheese': '🧀',
  feta: '🧀',
  mozzarella: '🧀',
  parmesan: '🧀',
  salt: '🧂',
  sugar: '🍬',
  honey: '🍯',
  tea: '🍵',
  coffee: '☕',
  'sparkling-water': '🫧',
  'black-pepper': '🫑',

  // Vegetables & Herbs
  'chili-pepper': '🌶️',
  'bell-pepper': '🫑',
  eggplant: '🍆',
  broccoli: '🥦',
  cabbage: '🥬',
  spinach: '🥬',
  lettuce: '🥬',
  'green-onion': '🧅',
  beetroot: '🫜',
  zucchini: '🥒',
  pickles: '🥒',
  radish: '🫜',
  mushrooms: '🍄',
  avocado: '🥑',
  olives: '🫒',
  'green-peas': '🫛',
  cilantro: '🌿',
  parsley: '🌿',
  dill: '🌿',
  basil: '🌿',
  mint: '🌿',
  'grape-leaves': '🍃',
  'nori': '🍃',
  ginger: '🫚',
  cumin: '✨',
  paprika: '🌶️',
  'curry-powder': '✨',

  // Meat & Seafood
  lamb: '🥩',
  'minced-beef': '🥩',
  'smoked-beef': '🥩',
  liver: '🥩',
  'horse-meat': '🥩',
  pepperoni: '🥓',
  turkey: '🍗',
  'chicken-wings': '🍗',
  salmon: '🐟',
  carp: '🐟',
  mackerel: '🐟',
  tuna: '🐟',
  shrimp: '🦐',

  // Grains, Bakery & Legumes
  wheat: '🌾',
  bulgur: '🌾',
  buckwheat: '🌾',
  quinoa: '🌾',
  oats: '🌾',
  'chia-seeds': '🌾',
  sesame: '🌾',
  bread: '🍞',
  'burger-bun': '🍔',
  lavash: '🫓',
  tortilla: '🫓',
  'filo-pastry': '🥐',
  breadcrumbs: '🍞',
  ladyfingers: '🍪',
  yeast: '🍞',
  beans: '🫘',
  'mung-beans': '🫘',
  chickpeas: '🫘',
  'red-lentils': '🫘',

  // Fruits, Nuts & Sweets
  apple: '🍎',
  banana: '🍌',
  cherry: '🍒',
  strawberry: '🍓',
  mango: '🥭',
  lemon: '🍋',
  lime: '🍋‍🟩',
  pomegranate: '🫐',
  quince: '🍐',
  raisins: '🍇',
  'dried-apricots': '🍑',
  walnuts: '🌰',
  peanuts: '🥜',
  pistachios: '🥜',
  'dark-chocolate': '🍫',

  // Sauces
  'tomato-paste': '🍅',
  'soy-sauce': '🫙',
  mayonnaise: '🫙',
  'bbq-sauce': '🫙',
  tahini: '🫙',
};

const CATEGORY_EMOJI_FALLBACK: Record<string, string> = {
  vegetables: '🥬',
  meat: '🥩',
  grains: '🌾',
  'dairy-eggs': '🥛',
  'oils-fats': '🫗',
  'herbs-spices': '🌿',
  legumes: '🫘',
  'fruits-nuts': '🍎',
  'bakery-pasta': '🥖',
  'sauces-condiments': '🫙',
  seafood: '🐟',
  beverages: '🍵',
};

export interface IngredientVisual {
  imageUrl?: string;
  emoji: string;
}

export function getIngredientVisual(ing: IngredientDto): IngredientVisual {
  const slug = ing.slug.toLowerCase().trim();
  if (STUDIO_PHOTO_SLUGS.has(slug)) {
    return {
      imageUrl: `/ingredients/${slug}.jpg`,
      emoji: SLUG_EMOJI_MAP[slug] || '🥗',
    };
  }

  const categorySlug = ing.category?.slug?.toLowerCase() ?? '';
  return {
    emoji: SLUG_EMOJI_MAP[slug] || CATEGORY_EMOJI_FALLBACK[categorySlug] || '🥗',
  };
}

/**
 * Sorts ingredients so the 12 studio-photo hero items appear first in the exact
 * curated visual order, followed by popular ingredients, then alphabetically.
 */
export function sortIngredientsForGrid(
  ingredients: IngredientDto[],
  popularIds: Set<string>,
): IngredientDto[] {
  const heroRank = new Map<string, number>(
    STUDIO_INGREDIENT_ORDER.map((slug, idx) => [slug, idx]),
  );

  return [...ingredients].sort((a, b) => {
    const aHero = heroRank.has(a.slug) ? heroRank.get(a.slug)! : 999;
    const bHero = heroRank.has(b.slug) ? heroRank.get(b.slug)! : 999;
    if (aHero !== bHero) return aHero - bHero;

    const aPop = popularIds.has(a.id) ? 0 : 1;
    const bPop = popularIds.has(b.id) ? 0 : 1;
    if (aPop !== bPop) return aPop - bPop;

    return a.nameUz.localeCompare(b.nameUz);
  });
}
