import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, Search, X, Loader2, Plus } from 'lucide-react';
import { CuisineType, Locale, RecipeCardDto } from '@recipe-finder/contracts';
import { RecipeCard } from '../components/RecipeCard.js';
import { getT } from '../lib/i18n.js';
import { api } from '../lib/api.js';

interface HomePageProps {
  onGoToSearch: () => void;
  onSelectRecipe: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  recipes: RecipeCardDto[];
  favoriteIds?: Set<string>;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onDishSearchComplete?: () => void;
  locale: Locale;
}

const QUICK_DISH_CHIPS: Record<Locale, string[]> = {
  [Locale.UZ]: ['Osh', 'Somsa', 'Qozon kabob', 'Manti', "Sho'rva", 'Pasta'],
  [Locale.RU]: ['Плов', 'Самса', 'Манты', 'Шурпа', 'Паста'],
  [Locale.EN]: ['Palov', 'Somsa', 'Manti', 'Shurpa', 'Pasta'],
};

export const HomePage: React.FC<HomePageProps> = ({
  onGoToSearch,
  onSelectRecipe,
  onToggleFavorite,
  recipes,
  favoriteIds,
  searchQuery,
  onSearchQueryChange,
  onDishSearchComplete,
  locale,
}) => {
  const t = getT(locale);
  const [searchResults, setSearchResults] = useState<RecipeCardDto[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Per-cuisine paginated lists (initial 6, then +10 per click)
  const INITIAL_PER_CUISINE = 6;
  const LOAD_MORE_STEP = 10;

  const [uzbekList, setUzbekList] = useState<RecipeCardDto[]>([]);
  const [uzbekHasMore, setUzbekHasMore] = useState(false);
  const [uzbekLoadingMore, setUzbekLoadingMore] = useState(false);

  const [intlList, setIntlList] = useState<RecipeCardDto[]>([]);
  const [intlHasMore, setIntlHasMore] = useState(false);
  const [intlLoadingMore, setIntlLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadInitialSections = async () => {
      try {
        const [uzRes, intlRes] = await Promise.all([
          api.listRecipesByCuisine(CuisineType.UZBEK, INITIAL_PER_CUISINE + 1, 0),
          api.listRecipesByCuisine(CuisineType.INTERNATIONAL, INITIAL_PER_CUISINE + 1, 0),
        ]);
        if (cancelled) return;
        setUzbekList(uzRes.slice(0, INITIAL_PER_CUISINE));
        setUzbekHasMore(uzRes.length > INITIAL_PER_CUISINE);
        setIntlList(intlRes.slice(0, INITIAL_PER_CUISINE));
        setIntlHasMore(intlRes.length > INITIAL_PER_CUISINE);
      } catch (err) {
        console.error('Home sections load error:', err);
      }
    };

    loadInitialSections();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoadMoreUzbek = async () => {
    if (uzbekLoadingMore) return;
    try {
      setUzbekLoadingMore(true);
      const next = await api.listRecipesByCuisine(
        CuisineType.UZBEK,
        LOAD_MORE_STEP + 1,
        uzbekList.length,
      );
      const pageItems = next.slice(0, LOAD_MORE_STEP);
      setUzbekList((prev) => {
        const existing = new Set(prev.map((r) => r.id));
        return [...prev, ...pageItems.filter((r) => !existing.has(r.id))];
      });
      setUzbekHasMore(next.length > LOAD_MORE_STEP);
    } catch (err) {
      console.error('Load more Uzbek recipes error:', err);
    } finally {
      setUzbekLoadingMore(false);
    }
  };

  const handleLoadMoreIntl = async () => {
    if (intlLoadingMore) return;
    try {
      setIntlLoadingMore(true);
      const next = await api.listRecipesByCuisine(
        CuisineType.INTERNATIONAL,
        LOAD_MORE_STEP + 1,
        intlList.length,
      );
      const pageItems = next.slice(0, LOAD_MORE_STEP);
      setIntlList((prev) => {
        const existing = new Set(prev.map((r) => r.id));
        return [...prev, ...pageItems.filter((r) => !existing.has(r.id))];
      });
      setIntlHasMore(next.length > LOAD_MORE_STEP);
    } catch (err) {
      console.error('Load more International recipes error:', err);
    } finally {
      setIntlLoadingMore(false);
    }
  };

  const trimmedQuery = searchQuery.trim();

  useEffect(() => {
    if (!trimmedQuery) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await api.searchRecipesByName(trimmedQuery);
        if (!cancelled) {
          setSearchResults(res);
          if (trimmedQuery.length >= 2) {
            onDishSearchComplete?.();
          }
        }
      } catch (err) {
        console.error('Dish search error:', err);
        if (!cancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  const syncFav = (list: RecipeCardDto[]) =>
    favoriteIds ? list.map((r) => ({ ...r, isFavorited: favoriteIds.has(r.id) })) : list;

  const syncedSearchResults = syncFav(searchResults);

  const uzbekRecipes = syncFav(
    uzbekList.length > 0 ? uzbekList : recipes.filter((r) => r.cuisine === CuisineType.UZBEK),
  );
  const internationalRecipes = syncFav(
    intlList.length > 0 ? intlList : recipes.filter((r) => r.cuisine === CuisineType.INTERNATIONAL),
  );

  const loadMoreLabel =
    locale === Locale.UZ
      ? 'Yana 10 ta ovqat chiqarish'
      : locale === Locale.RU
      ? 'Показать ещё 10 блюд'
      : 'Show 10 more dishes';

  const loadingMoreLabel =
    locale === Locale.UZ
      ? 'Yuklanmoqda...'
      : locale === Locale.RU
      ? 'Загрузка...'
      : 'Loading...';

  const searchPlaceholder =
    locale === Locale.UZ
      ? "Taom nomini yozing (masalan: osh, palov, somsa, pasta)..."
      : locale === Locale.RU
      ? 'Поиск блюда по названию (например: плов, самса, паста)...'
      : 'Search dishes by name (e.g. palov, somsa, pasta)...';

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Banner */}
      <div className="relative rounded-3xl bg-brand-gradient dark:bg-none dark:bg-gradient-to-br dark:from-[#0E2B20] dark:via-[#0D3827] dark:to-[#164C35] dark:border dark:border-[#35C978]/25 text-white p-6 md:p-12 shadow-lg overflow-hidden">
        {/* Subtle readability scrim on light gradient & ambient glow on dark */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#042E22]/55 via-[#064B38]/30 to-transparent dark:from-transparent dark:via-transparent dark:to-[#75E3A2]/10 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="hidden dark:block absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#75E3A2]/15 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 dark:bg-[#75E3A2]/15 border border-white/20 dark:border-[#75E3A2]/30 text-[#E6FFB3] dark:text-[#C5F36A] text-xs font-bold tracking-wide uppercase mb-4 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Nutri AI</span>
          </span>
          <h1 className="text-2xl md:text-4xl font-extrabold leading-tight mb-3 text-white">
            {t('welcomeTitle')}
          </h1>
          <p className="text-white/90 dark:text-stone-200 text-sm md:text-base leading-relaxed mb-6">
            {t('welcomeSub')}
          </p>

          <button
            onClick={onGoToSearch}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-white hover:bg-sage-50 text-[#064B38] dark:bg-brand-gradient dark:text-[#0B1712] dark:hover:brightness-105 font-bold text-sm shadow-md transition transform active:scale-95"
          >
            <span>{t('quickStartBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Decorative Brand Watermark */}
        <img
          src="/nutri-icon.png"
          alt=""
          aria-hidden="true"
          className="absolute -right-6 -bottom-8 w-44 md:w-56 opacity-20 dark:opacity-15 pointer-events-none select-none drop-shadow-2xl"
        />
      </div>

      {/* Dish Name Search Bar */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 md:p-5 shadow-sm space-y-3">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:border-transparent transition"
          />
          {isSearching ? (
            <Loader2 className="w-4 h-4 text-sage-600 dark:text-sage-400 animate-spin absolute right-3.5" />
          ) : (
            trimmedQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2.5 p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700 transition"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Quick Dish Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-stone-400">
            {locale === Locale.UZ ? 'Tezkor qidiruv:' : locale === Locale.RU ? 'Быстрый поиск:' : 'Quick search:'}
          </span>
          {QUICK_DISH_CHIPS[locale].map((dish) => {
            const isActive = trimmedQuery.toLowerCase() === dish.toLowerCase();
            return (
              <button
                key={dish}
                type="button"
                onClick={() => onSearchQueryChange(isActive ? '' : dish)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  isActive
                    ? 'bg-sage-700 text-white'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-sage-100 dark:hover:bg-stone-700'
                }`}
              >
                {dish}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search Results View */}
      {trimmedQuery ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg md:text-xl font-bold text-stone-900 dark:text-white">
              {locale === Locale.UZ
                ? `"${trimmedQuery}" bo'yicha natijalar (${syncedSearchResults.length})`
                : locale === Locale.RU
                ? `Результаты по запросу "${trimmedQuery}" (${syncedSearchResults.length})`
                : `Results for "${trimmedQuery}" (${syncedSearchResults.length})`}
            </h2>
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              className="text-xs font-semibold text-sage-700 dark:text-sage-400 hover:underline"
            >
              {locale === Locale.UZ ? 'Tozalash' : locale === Locale.RU ? 'Сбросить' : 'Clear'}
            </button>
          </div>

          {isSearching ? (
            <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400 flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-sage-600 dark:text-sage-400" />
              <span>
                {locale === Locale.UZ ? 'Qidirilmoqda...' : locale === Locale.RU ? 'Поиск...' : 'Searching...'}
              </span>
            </div>
          ) : syncedSearchResults.length === 0 ? (
            <div className="py-12 px-6 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-3">
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                {locale === Locale.UZ
                  ? `"${trimmedQuery}" bo'yicha taom topilmadi`
                  : locale === Locale.RU
                  ? `Блюда по запросу "${trimmedQuery}" не найдены`
                  : `No dishes found for "${trimmedQuery}"`}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {locale === Locale.UZ
                  ? "Boshqa nom bilan sinab ko'ring yoki uyingizdagi masalliqlar bo'yicha qidiring."
                  : locale === Locale.RU
                  ? 'Попробуйте другое название или найдите рецепты по ингредиентам.'
                  : 'Try another dish name or search by the ingredients you have.'}
              </p>
              <button
                type="button"
                onClick={onGoToSearch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold transition"
              >
                <span>{t('quickStartBtn')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {syncedSearchResults.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onSelect={onSelectRecipe}
                  onToggleFavorite={onToggleFavorite}
                  locale={locale}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Uzbek National Cuisine Section */}
          {uzbekRecipes.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🇺🇿</span>
                  <h2 className="text-lg md:text-xl font-bold text-stone-900 dark:text-white">
                    {t('popularUzbekTitle')}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {uzbekRecipes.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    onSelect={onSelectRecipe}
                    onToggleFavorite={onToggleFavorite}
                    locale={locale}
                  />
                ))}
              </div>

              {uzbekHasMore && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreUzbek}
                    disabled={uzbekLoadingMore}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-sage-50 dark:hover:bg-stone-800 hover:border-sage-500 text-xs sm:text-sm font-bold text-sage-700 dark:text-sage-400 shadow-sm transition disabled:opacity-60"
                  >
                    {uzbekLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{loadingMoreLabel}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>{loadMoreLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* International Cuisine Section */}
          {internationalRecipes.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🌍</span>
                  <h2 className="text-lg md:text-xl font-bold text-stone-900 dark:text-white">
                    {t('popularInternationalTitle')}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {internationalRecipes.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    onSelect={onSelectRecipe}
                    onToggleFavorite={onToggleFavorite}
                    locale={locale}
                  />
                ))}
              </div>

              {intlHasMore && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreIntl}
                    disabled={intlLoadingMore}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-sage-50 dark:hover:bg-stone-800 hover:border-sage-500 text-xs sm:text-sm font-bold text-sage-700 dark:text-sage-400 shadow-sm transition disabled:opacity-60"
                  >
                    {intlLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{loadingMoreLabel}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>{loadMoreLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
