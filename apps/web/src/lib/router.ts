import { Locale } from '@recipe-finder/contracts';

export type AppTab = 'home' | 'search' | 'my-recipes' | 'favorites' | 'profile';

export interface ParsedRoute {
  locale: Locale;
  hasExplicitLocale: boolean;
  tab: AppTab;
  recipeSlug: string | null;
}

const LOCALE_STORAGE_KEY = 'rf_locale';

const SEGMENT_TO_LOCALE: Record<string, Locale> = {
  uz: Locale.UZ,
  ru: Locale.RU,
  en: Locale.EN,
};

const VALID_TABS = new Set<AppTab>(['home', 'search', 'my-recipes', 'favorites', 'profile']);

export function localeToPathSegment(locale: Locale): string {
  switch (locale) {
    case Locale.RU:
      return 'ru';
    case Locale.EN:
      return 'en';
    default:
      return 'uz';
  }
}

export function getSavedOrBrowserLocale(): Locale {
  if (typeof window === 'undefined') return Locale.UZ;
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved && SEGMENT_TO_LOCALE[saved.toLowerCase()]) {
      return SEGMENT_TO_LOCALE[saved.toLowerCase()];
    }
  } catch {}

  const browserLang = (navigator.language || '').toLowerCase();
  if (browserLang.startsWith('ru')) return Locale.RU;
  if (browserLang.startsWith('en')) return Locale.EN;
  return Locale.UZ;
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, localeToPathSegment(locale));
  } catch {}
}

export function extractMagicLinkToken(
  pathname: string = typeof window !== 'undefined' ? window.location.pathname : '',
  search: string = typeof window !== 'undefined' ? window.location.search : '',
): string | null {
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (!cleanPath.endsWith('/auth/telegram/magic') && !cleanPath.endsWith('/auth/telegram')) {
    return null;
  }
  const params = new URLSearchParams(search);
  const token = (params.get('token') || '').trim();
  return token || null;
}

export function parseLocation(
  pathname: string,
  fallbackLocale: Locale = getSavedOrBrowserLocale(),
): ParsedRoute {
  const segments = pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  let locale = fallbackLocale;
  let hasExplicitLocale = false;
  let index = 0;

  if (segments.length > 0) {
    const maybeLocale = SEGMENT_TO_LOCALE[segments[0].toLowerCase()];
    if (maybeLocale) {
      locale = maybeLocale;
      hasExplicitLocale = true;
      index = 1;
    }
  }

  const section = segments[index]?.toLowerCase();

  if (!section || section === 'dashboard') {
    return { locale, hasExplicitLocale, tab: 'home', recipeSlug: null };
  }

  if (section === 'recipes' && segments[index + 1]) {
    return {
      locale,
      hasExplicitLocale,
      tab: 'home',
      recipeSlug: decodeURIComponent(segments[index + 1]),
    };
  }

  if (VALID_TABS.has(section as AppTab)) {
    return {
      locale,
      hasExplicitLocale,
      tab: section as AppTab,
      recipeSlug: null,
    };
  }

  return { locale, hasExplicitLocale, tab: 'home', recipeSlug: null };
}

export function buildRoutePath(
  locale: Locale,
  tab: AppTab,
  recipeSlug?: string | null,
  options?: { authenticated?: boolean },
): string {
  const prefix = `/${localeToPathSegment(locale)}`;
  if (recipeSlug) {
    return `${prefix}/recipes/${encodeURIComponent(recipeSlug)}`;
  }
  if (tab === 'home') {
    return options?.authenticated ? `${prefix}/dashboard` : prefix;
  }
  return `${prefix}/${tab}`;
}

export function navigateToPath(path: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === path) return;
  if (options?.replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
}

export function getLocalizedRecipeSlug(
  recipe: { id: string; slugUz?: string; slugRu?: string; slugEn?: string },
  locale: Locale,
): string {
  if (locale === Locale.RU && recipe.slugRu) return recipe.slugRu;
  if (locale === Locale.EN && recipe.slugEn) return recipe.slugEn;
  if (recipe.slugUz) return recipe.slugUz;
  return recipe.id;
}
