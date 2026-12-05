import { CuisineType, Locale, RecipeDetailDto } from '@recipe-finder/contracts';
import { AppTab, buildRoutePath, localeToPathSegment } from './router.js';

const JSON_LD_SCRIPT_ID = 'rf-recipe-jsonld';

const OG_LOCALE_MAP: Record<Locale, string> = {
  [Locale.UZ]: 'uz_UZ',
  [Locale.RU]: 'ru_RU',
  [Locale.EN]: 'en_US',
};

const PAGE_SEO_META: Record<
  Locale,
  Record<AppTab, { title: string; description: string }>
> = {
  [Locale.UZ]: {
    home: {
      title: "Recipe Finder — Uyingizdagi masalliqlardan nima pishirish mumkin?",
      description:
        "Uyingizda bor masalliqlarni tanlang va o'zbek milliy hamda xalqaro taomlar retseptlarini darhol toping.",
    },
    search: {
      title: 'Retsept qidirish — Recipe Finder',
      description:
        'Masalliqlar bo‘yicha aqlli qidiruv: to‘liq va qisman mos keladigan retseptlarni soniyalar ichida toping.',
    },
    'my-recipes': {
      title: 'Mening taomlarim — Recipe Finder',
      description: 'Shaxsiy oilaviy retseptlaringizni yarating, saqlang va tahrirlang.',
    },
    favorites: {
      title: 'Sevimli retseptlar — Recipe Finder',
      description: 'Siz saqlab qo‘ygan eng sevimli taomlar va retseptlar to‘plami.',
    },
    profile: {
      title: 'Profil va sozlamalar — Recipe Finder',
      description: 'Hisob, til, mavzu va maxfiylik sozlamalarini boshqaring.',
    },
  },
  [Locale.RU]: {
    home: {
      title: 'Recipe Finder — Что приготовить из продуктов, которые есть дома?',
      description:
        'Выберите имеющиеся продукты и мгновенно найдите рецепты узбекской и мировой кухни.',
    },
    search: {
      title: 'Поиск рецептов — Recipe Finder',
      description:
        'Умный подбор блюд по ингредиентам: полные и частичные совпадения за секунды.',
    },
    'my-recipes': {
      title: 'Мои рецепты — Recipe Finder',
      description: 'Создавайте, сохраняйте и редактируйте личную книгу рецептов.',
    },
    favorites: {
      title: 'Избранные рецепты — Recipe Finder',
      description: 'Ваша коллекция сохранённых и любимых блюд.',
    },
    profile: {
      title: 'Профиль и настройки — Recipe Finder',
      description: 'Управляйте аккаунтом, языком, темой оформления и приватностью.',
    },
  },
  [Locale.EN]: {
    home: {
      title: 'Recipe Finder — Discover What You Can Cook Today',
      description:
        'Select ingredients you already have and instantly discover authentic Uzbek and international recipes.',
    },
    search: {
      title: 'Find Recipes by Ingredients — Recipe Finder',
      description:
        'Smart ingredient matching: find full and near-match recipes in seconds.',
    },
    'my-recipes': {
      title: 'My Recipes — Recipe Finder',
      description: 'Create, organize, and save your private culinary notebook.',
    },
    favorites: {
      title: 'Favorite Recipes — Recipe Finder',
      description: 'Your bookmarked dishes and favorite recipes.',
    },
    profile: {
      title: 'Profile & Settings — Recipe Finder',
      description: 'Manage your account, language, theme, and privacy preferences.',
    },
  },
};

function upsertMeta(selector: string, attrName: 'name' | 'property', attrValue: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) {
      el.setAttribute('hreflang', hreflang);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function removeJsonLd(): void {
  const existing = document.getElementById(JSON_LD_SCRIPT_ID);
  if (existing) {
    existing.remove();
  }
}

function upsertRecipeJsonLd(recipe: RecipeDetailDto, locale: Locale, canonicalUrl: string): void {
  const name =
    locale === Locale.UZ ? recipe.titleUz : locale === Locale.RU ? recipe.titleRu : recipe.titleEn;
  const description =
    locale === Locale.UZ
      ? recipe.descriptionUz
      : locale === Locale.RU
      ? recipe.descriptionRu
      : recipe.descriptionEn;

  const recipeIngredient = recipe.ingredients.map((item) => {
    const ingName =
      locale === Locale.UZ
        ? item.ingredientNameUz
        : locale === Locale.RU
        ? item.ingredientNameRu
        : item.ingredientNameEn;
    const qty = [item.amountDisplay, item.unit].filter(Boolean).join(' ').trim();
    return qty ? `${qty} ${ingName}` : ingName;
  });

  const recipeInstructions = recipe.steps.map((step) => ({
    '@type': 'HowToStep',
    position: step.stepNumber,
    text:
      locale === Locale.UZ
        ? step.instructionUz
        : locale === Locale.RU
        ? step.instructionRu
        : step.instructionEn,
  }));

  const payload: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name,
    description: description || name,
    url: canonicalUrl,
    inLanguage: localeToPathSegment(locale),
    recipeCuisine: recipe.cuisine === CuisineType.UZBEK ? 'Uzbek' : 'International',
    prepTime: `PT${Math.max(0, recipe.prepTimeMinutes)}M`,
    cookTime: `PT${Math.max(0, recipe.cookTimeMinutes)}M`,
    totalTime: `PT${Math.max(0, recipe.totalTimeMinutes)}M`,
    recipeYield: `${recipe.baseServings} servings`,
    recipeIngredient,
    recipeInstructions,
  };

  if (recipe.featuredImage) {
    payload.image = [recipe.featuredImage];
  }

  if (recipe.ratingCount > 0) {
    payload.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(recipe.averageRating.toFixed(1)),
      ratingCount: recipe.ratingCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  let script = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applySeoMetadata(params: {
  locale: Locale;
  tab: AppTab;
  recipe?: RecipeDetailDto | null;
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const { locale, tab, recipe } = params;
  const origin = window.location.origin;

  // Update <html lang="...">
  document.documentElement.lang = localeToPathSegment(locale);

  let title: string;
  let description: string;
  let canonicalPath: string;
  let imageUrl = '';
  let ogType = 'website';

  const alternateUrls: Record<'uz' | 'ru' | 'en', string> = {
    uz: `${origin}${buildRoutePath(Locale.UZ, tab, recipe?.slugUz)}`,
    ru: `${origin}${buildRoutePath(Locale.RU, tab, recipe?.slugRu)}`,
    en: `${origin}${buildRoutePath(Locale.EN, tab, recipe?.slugEn)}`,
  };

  if (recipe) {
    const recipeTitle =
      locale === Locale.UZ ? recipe.titleUz : locale === Locale.RU ? recipe.titleRu : recipe.titleEn;
    const recipeDesc =
      locale === Locale.UZ
        ? recipe.descriptionUz
        : locale === Locale.RU
        ? recipe.descriptionRu
        : recipe.descriptionEn;

    title = `${recipeTitle} — Recipe Finder`;
    description = recipeDesc || PAGE_SEO_META[locale].home.description;
    canonicalPath = buildRoutePath(
      locale,
      'home',
      locale === Locale.UZ ? recipe.slugUz : locale === Locale.RU ? recipe.slugRu : recipe.slugEn,
    );
    imageUrl = recipe.featuredImage || '';
    ogType = 'article';
  } else {
    const meta = PAGE_SEO_META[locale][tab];
    title = meta.title;
    description = meta.description;
    canonicalPath = buildRoutePath(locale, tab);
  }

  const canonicalUrl = `${origin}${canonicalPath}`;

  // Standard meta
  document.title = title;
  upsertMeta('meta[name="description"]', 'name', 'description', description);

  // Canonical & hreflang alternates
  upsertLink('canonical', canonicalUrl);
  upsertLink('alternate', alternateUrls.uz, 'uz');
  upsertLink('alternate', alternateUrls.ru, 'ru');
  upsertLink('alternate', alternateUrls.en, 'en');
  upsertLink('alternate', alternateUrls.uz, 'x-default');

  // OpenGraph
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', ogType);
  upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Recipe Finder');
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', OG_LOCALE_MAP[locale]);
  if (imageUrl) {
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', imageUrl);
  }

  // Twitter Card
  upsertMeta(
    'meta[name="twitter:card"]',
    'name',
    'twitter:card',
    imageUrl ? 'summary_large_image' : 'summary',
  );
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  if (imageUrl) {
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);
  }

  // JSON-LD Recipe Structured Data
  if (recipe) {
    upsertRecipeJsonLd(recipe, locale, canonicalUrl);
  } else {
    removeJsonLd();
  }
}
