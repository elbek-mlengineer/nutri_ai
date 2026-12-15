import React, { useState, useMemo, useRef } from 'react';
import {
  SlidersHorizontal,
  AlertCircle,
  RefreshCw,
  History,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Clock,
  LogIn,
  Search,
} from 'lucide-react';
import {
  CuisineType,
  Difficulty,
  IngredientCategoryDto,
  IngredientDto,
  Locale,
  RecipeCardDto,
  SortOption,
} from '@recipe-finder/contracts';
import { SmartIngredientSelector } from '../components/SmartIngredientSelector.js';
import { RecipeCard } from '../components/RecipeCard.js';
import { getT } from '../lib/i18n.js';
import { SearchHistoryItem } from '../lib/api.js';

interface SearchPageProps {
  categories: IngredientCategoryDto[];
  popularIngredients: IngredientDto[];
  allIngredients: IngredientDto[];
  selectedIngredientIds: string[];
  onToggleIngredient: (id: string) => void;
  onClearAll: () => void;
  onFindRecipes: () => void;
  onOpenSuggestionModal: () => void;
  fullMatches: RecipeCardDto[];
  partialMatches: RecipeCardDto[];
  totalFullMatches: number;
  totalPartialMatches: number;
  isLoading: boolean;
  onSelectRecipe: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  locale: Locale;

  // Search filter states
  matchTypeFilter: 'ALL' | 'FULL' | 'PARTIAL';
  setMatchTypeFilter: (val: 'ALL' | 'FULL' | 'PARTIAL') => void;
  cuisineFilter: 'ALL' | CuisineType;
  setCuisineFilter: (val: 'ALL' | CuisineType) => void;
  maxTimeFilter: number | undefined;
  setMaxTimeFilter: (val: number | undefined) => void;
  difficultyFilter: Difficulty | undefined;
  setDifficultyFilter: (val: Difficulty | undefined) => void;
  sortBy: SortOption;
  setSortBy: (val: SortOption) => void;
  onLoadMore: () => void;
  hasMore: boolean;

  // Search History (REQ-08)
  isAuthenticated: boolean;
  historyEnabled: boolean;
  searchHistory: SearchHistoryItem[];
  onRerunHistory: (item: SearchHistoryItem) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onEnableHistory: () => void;
  onOpenAuth: () => void;
}

function formatRelativeTime(isoDate: string, locale: Locale): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMin < 1) {
    return locale === Locale.UZ ? 'Hozirgina' : locale === Locale.RU ? 'Только что' : 'Just now';
  }
  if (diffMin < 60) {
    return locale === Locale.UZ
      ? `${diffMin} daq oldin`
      : locale === Locale.RU
      ? `${diffMin} мин назад`
      : `${diffMin}m ago`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return locale === Locale.UZ
      ? `${diffHours} soat oldin`
      : locale === Locale.RU
      ? `${diffHours} ч назад`
      : `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return locale === Locale.UZ
      ? `${diffDays} kun oldin`
      : locale === Locale.RU
      ? `${diffDays} дн назад`
      : `${diffDays}d ago`;
  }
  return new Date(isoDate).toLocaleDateString(
    locale === Locale.UZ ? 'uz-UZ' : locale === Locale.RU ? 'ru-RU' : 'en-US',
    { month: 'short', day: 'numeric' },
  );
}

export const SearchPage: React.FC<SearchPageProps> = ({
  categories,
  popularIngredients,
  allIngredients,
  selectedIngredientIds,
  onToggleIngredient,
  onClearAll,
  onFindRecipes,
  onOpenSuggestionModal,
  fullMatches,
  partialMatches,
  totalFullMatches,
  totalPartialMatches,
  isLoading,
  onSelectRecipe,
  onToggleFavorite,
  locale,
  matchTypeFilter,
  setMatchTypeFilter,
  cuisineFilter,
  setCuisineFilter,
  maxTimeFilter,
  setMaxTimeFilter,
  difficultyFilter,
  setDifficultyFilter,
  sortBy,
  setSortBy,
  onLoadMore,
  hasMore,
  isAuthenticated,
  historyEnabled,
  searchHistory,
  onRerunHistory,
  onDeleteHistoryItem,
  onClearHistory,
  onEnableHistory,
  onOpenAuth,
}) => {
  const t = getT(locale);
  const [showFilters, setShowFilters] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);

  const handleFindAndScroll = () => {
    onFindRecipes();
    setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const ingredientMap = useMemo(() => {
    const map = new Map<string, IngredientDto>();
    for (const ing of allIngredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [allIngredients]);

  const getIngredientName = (id: string) => {
    const ing = ingredientMap.get(id);
    if (!ing) return null;
    return locale === Locale.UZ ? ing.nameUz : locale === Locale.RU ? ing.nameRu : ing.nameEn;
  };

  const visibleHistory = showAllHistory ? searchHistory : searchHistory.slice(0, 5);

  const hasSearched = selectedIngredientIds.length > 0;
  const totalResults = fullMatches.length + partialMatches.length;

  return (
    <div className="space-y-6 pb-32">
      {/* Smart Ingredient Selector Component */}
      <SmartIngredientSelector
        categories={categories}
        popularIngredients={popularIngredients}
        allIngredients={allIngredients}
        selectedIngredientIds={selectedIngredientIds}
        onToggleIngredient={onToggleIngredient}
        onClearAll={onClearAll}
        onFindRecipes={handleFindAndScroll}
        onOpenSuggestionModal={onOpenSuggestionModal}
        locale={locale}
      />

      {/* Search History Section (REQ-08) */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setHistoryOpen(!historyOpen)}
            className="flex items-center gap-2 text-left group"
          >
            <History className="w-4 h-4 text-sage-700 dark:text-sage-400" />
            <h2 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white">
              {locale === Locale.UZ
                ? 'Qidiruv tarixi'
                : locale === Locale.RU
                ? 'История поиска'
                : 'Search History'}
            </h2>
            {isAuthenticated && searchHistory.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                {searchHistory.length}
              </span>
            )}
            {historyOpen ? (
              <ChevronUp className="w-4 h-4 text-stone-400 group-hover:text-stone-600 dark:group-hover:text-stone-200" />
            ) : (
              <ChevronDown className="w-4 h-4 text-stone-400 group-hover:text-stone-600 dark:group-hover:text-stone-200" />
            )}
          </button>

          {isAuthenticated && searchHistory.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClearAll ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClearAll(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition"
                  >
                    {locale === Locale.UZ ? 'Ha, tozalash' : locale === Locale.RU ? 'Да, очистить' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1 rounded-lg text-[11px] font-medium text-stone-500 hover:text-stone-700 dark:hover:text-stone-300"
                  >
                    {locale === Locale.UZ ? 'Bekor' : locale === Locale.RU ? 'Отмена' : 'Cancel'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-culinary-terracotta transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {locale === Locale.UZ
                      ? 'Barchasini tozalash'
                      : locale === Locale.RU
                      ? 'Очистить всё'
                      : 'Clear all'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {historyOpen && (
          <div className="p-4 space-y-3">
            {!isAuthenticated ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {locale === Locale.UZ
                    ? "Avval qidirgan masalliqlaringizni saqlab qolish va bir bosishda qayta qidirish uchun tizimga kiring."
                    : locale === Locale.RU
                    ? 'Войдите, чтобы сохранять историю поиска и повторять запросы в один клик.'
                    : 'Sign in to save your search history and re-run previous ingredient sets in one click.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold shrink-0 self-start sm:self-auto transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{locale === Locale.UZ ? 'Kirish' : locale === Locale.RU ? 'Войти' : 'Sign In'}</span>
                </button>
              </div>
            ) : (
              <>
                {!historyEnabled && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs">
                    <span className="text-amber-800 dark:text-amber-200">
                      {locale === Locale.UZ
                        ? "Qidiruv tarixini yozib borish o'chirilgan."
                        : locale === Locale.RU
                        ? 'Запись истории поиска отключена.'
                        : 'Search history recording is currently paused.'}
                    </span>
                    <button
                      type="button"
                      onClick={onEnableHistory}
                      className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] self-start sm:self-auto transition"
                    >
                      {locale === Locale.UZ ? 'Yoqish' : locale === Locale.RU ? 'Включить' : 'Enable'}
                    </button>
                  </div>
                )}

                {searchHistory.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400 text-center py-2">
                    {locale === Locale.UZ
                      ? "Hozircha qidiruv tarixi bo'sh. Masalliqlarni tanlab retsept qidiring — ular shu yerda saqlanadi."
                      : locale === Locale.RU
                      ? 'История поиска пуста. Выберите ингредиенты и найдите рецепты — запросы появятся здесь.'
                      : 'Your search history is empty. Select ingredients and find recipes to save them here.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {visibleHistory.map((item) => {
                      const resolvedNames = item.ingredientIds
                        .map((id) => getIngredientName(id))
                        .filter((n): n is string => Boolean(n));

                      const filterBadges: string[] = [];
                      if (item.filters?.cuisine && item.filters.cuisine !== 'ALL') {
                        filterBadges.push(
                          item.filters.cuisine === CuisineType.UZBEK
                            ? locale === Locale.UZ
                              ? "O'zbek"
                              : locale === Locale.RU
                              ? 'Узбекская'
                              : 'Uzbek'
                            : locale === Locale.UZ
                            ? 'Xalqaro'
                            : locale === Locale.RU
                            ? 'Мировая'
                            : 'International',
                        );
                      }
                      if (item.filters?.maxTimeMinutes) {
                        filterBadges.push(`≤${item.filters.maxTimeMinutes} ${t('min')}`);
                      }
                      if (item.filters?.difficulty) {
                        filterBadges.push(t(item.filters.difficulty.toLowerCase() as any));
                      }

                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onRerunHistory(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onRerunHistory(item);
                            }
                          }}
                          className="group flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 hover:border-sage-400 dark:hover:border-sage-600 hover:bg-sage-50/50 dark:hover:bg-sage-950/30 transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.queryText && item.ingredientIds.length === 0 ? (
                                <>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-100">
                                    <Search className="w-3 h-3 text-sage-600 dark:text-sage-400" />
                                    <span>{item.queryText}</span>
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/40 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                    {locale === Locale.UZ
                                      ? 'Taom nomi'
                                      : locale === Locale.RU
                                      ? 'Блюдо'
                                      : 'Dish'}
                                  </span>
                                </>
                              ) : resolvedNames.length > 0 ? (
                                resolvedNames.map((name, idx) => (
                                  <span
                                    key={`${item.id}-${idx}`}
                                    className="px-2 py-0.5 rounded-md bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[11px] font-medium text-stone-700 dark:text-stone-200"
                                  >
                                    {name}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-stone-500">
                                  {item.ingredientIds.length}{' '}
                                  {locale === Locale.UZ
                                    ? 'ta masalliq'
                                    : locale === Locale.RU
                                    ? 'ингредиентов'
                                    : 'ingredients'}
                                </span>
                              )}

                              {filterBadges.map((badge, idx) => (
                                <span
                                  key={`flt-${idx}`}
                                  className="px-2 py-0.5 rounded-md bg-sage-100 dark:bg-sage-900/40 text-[10px] font-semibold text-sage-800 dark:text-sage-300"
                                >
                                  {badge}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-stone-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>{formatRelativeTime(item.createdAt, locale)}</span>
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRerunHistory(item);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[11px] font-semibold text-sage-700 dark:text-sage-400 hover:bg-sage-700 hover:text-white dark:hover:bg-sage-600 dark:hover:text-white transition"
                              title={
                                locale === Locale.UZ
                                  ? 'Qayta qidirish'
                                  : locale === Locale.RU
                                  ? 'Повторить поиск'
                                  : 'Re-run search'
                              }
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span className="hidden sm:inline">
                                {locale === Locale.UZ
                                  ? 'Qayta qidirish'
                                  : locale === Locale.RU
                                  ? 'Повторить'
                                  : 'Re-run'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteHistoryItem(item.id);
                              }}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-culinary-terracotta hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                              aria-label="Delete history item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {searchHistory.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAllHistory(!showAllHistory)}
                        className="w-full py-2 text-xs font-semibold text-sage-700 dark:text-sage-400 hover:underline text-center"
                      >
                        {showAllHistory
                          ? locale === Locale.UZ
                            ? 'Qisqartirish'
                            : locale === Locale.RU
                            ? 'Свернуть'
                            : 'Show less'
                          : locale === Locale.UZ
                          ? `Yana ${searchHistory.length - 5} ta yozuvni ko'rsatish`
                          : locale === Locale.RU
                          ? `Показать ещё ${searchHistory.length - 5}`
                          : `Show ${searchHistory.length - 5} more`}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Filter and Sort Toolbar */}
      {hasSearched && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 transition text-stone-700 dark:text-stone-300"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('filtersBtn')}</span>
            </button>

            {/* Quick Match Filter */}
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-0.5 rounded-xl text-xs font-medium">
              <button
                onClick={() => setMatchTypeFilter('ALL')}
                className={`px-3 py-1 rounded-lg transition ${
                  matchTypeFilter === 'ALL'
                    ? 'bg-white dark:bg-stone-700 font-bold shadow-xs text-stone-900 dark:text-white'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                {t('filterAll')}
              </button>
              <button
                onClick={() => setMatchTypeFilter('FULL')}
                className={`px-3 py-1 rounded-lg transition ${
                  matchTypeFilter === 'FULL'
                    ? 'bg-white dark:bg-stone-700 font-bold shadow-xs text-emerald-600 dark:text-emerald-400'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                {t('filterFull')}
              </button>
              <button
                onClick={() => setMatchTypeFilter('PARTIAL')}
                className={`px-3 py-1 rounded-lg transition ${
                  matchTypeFilter === 'PARTIAL'
                    ? 'bg-white dark:bg-stone-700 font-bold shadow-xs text-culinary-amber'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                {t('filterPartial')}
              </button>
            </div>
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 font-medium">{t('sortBy')}:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 outline-none"
            >
              <option value={SortOption.SMART}>{t('sortSmart')}</option>
              <option value={SortOption.RELEVANCE}>{t('sortRelevance')}</option>
              <option value={SortOption.RATING}>{t('sortRating')}</option>
              <option value={SortOption.TIME}>{t('sortTime')}</option>
            </select>
          </div>
        </div>
      )}

      {/* Expanded 4 MVP Filters Drawer */}
      {showFilters && hasSearched && (
        <div className="p-4 bg-cream-50 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {/* 1. Cuisine */}
          <div>
            <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              {t('filterCuisineLabel')}
            </label>
            <select
              value={cuisineFilter}
              onChange={(e) => setCuisineFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="ALL">{t('filterAllCuisines')}</option>
              <option value={CuisineType.UZBEK}>{t('filterUzbek')}</option>
              <option value={CuisineType.INTERNATIONAL}>{t('filterInternational')}</option>
            </select>
          </div>

          {/* 2. Preparation/Total Time */}
          <div>
            <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              {t('filterMaxTimeLabel')}
            </label>
            <select
              value={maxTimeFilter || ''}
              onChange={(e) => setMaxTimeFilter(e.target.value ? Number(e.target.value) : undefined)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="">{t('filterAnyTime')}</option>
              <option value="30">{t('filterUpTo30m')}</option>
              <option value="60">{t('filterUpTo60m')}</option>
              <option value="90">{t('filterUpTo90m')}</option>
            </select>
          </div>

          {/* 3. Difficulty */}
          <div>
            <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              {t('filterDifficultyLabel')}
            </label>
            <select
              value={difficultyFilter || ''}
              onChange={(e) => setDifficultyFilter(e.target.value ? (e.target.value as Difficulty) : undefined)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="">{t('filterAllDifficulties')}</option>
              <option value={Difficulty.EASY}>{t('easy')}</option>
              <option value={Difficulty.MEDIUM}>{t('medium')}</option>
              <option value={Difficulty.HARD}>{t('hard')}</option>
            </select>
          </div>
        </div>
      )}

      {/* Scroll target for Find Recipes */}
      <div ref={resultsAnchorRef} className="scroll-mt-20" />

      {/* Loading state */}
      {isLoading && (
        <div className="py-16 text-center text-stone-500">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-sage-700 mb-2" />
          <p className="text-xs font-medium">{t('matchingRecipesLoading')}</p>
        </div>
      )}

      {/* Results Section */}
      {!isLoading && hasSearched && (
        <div className="space-y-8">
          {/* SECTION 1: FULL MATCHES */}
          {(matchTypeFilter === 'ALL' || matchTypeFilter === 'FULL') && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm" />
                <h2 className="text-base md:text-lg font-bold text-stone-900 dark:text-white">
                  {t('fullMatchesTitle')} ({totalFullMatches})
                </h2>
              </div>

              {fullMatches.length === 0 ? (
                <div className="p-6 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-800 text-center">
                  <p className="text-xs text-stone-500 leading-relaxed max-w-md mx-auto">
                    {t('noFullMatches')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {fullMatches.map((recipe) => (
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
            </div>
          )}

          {/* SECTION 2: PARTIAL MATCHES */}
          {(matchTypeFilter === 'ALL' || matchTypeFilter === 'PARTIAL') && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="w-3 h-3 rounded-full bg-culinary-amber shadow-sm" />
                <h2 className="text-base md:text-lg font-bold text-stone-900 dark:text-white">
                  {t('partialMatchesTitle')} ({totalPartialMatches})
                </h2>
              </div>

              {partialMatches.length === 0 ? (
                <div className="p-6 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-800 text-center">
                  <p className="text-xs text-stone-500">
                    {t('noPartialMatches')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {partialMatches.map((recipe) => (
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
            </div>
          )}

          {/* Load More Button */}
          {hasMore && (
            <div className="text-center pt-4">
              <button
                onClick={onLoadMore}
                className="px-6 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 font-bold text-xs text-stone-800 dark:text-stone-200 shadow-sm transition"
              >
                {t('loadMoreResults')}
              </button>
            </div>
          )}

          {/* No matches at all */}
          {totalResults === 0 && (
            <div className="py-12 text-center max-w-md mx-auto">
              <AlertCircle className="w-10 h-10 text-stone-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-stone-800 dark:text-stone-200 mb-1">
                {t('noMatchesHeading')}
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                {t('noMatches')}
              </p>
              <button
                onClick={onOpenSuggestionModal}
                className="text-xs font-bold text-sage-700 hover:underline"
              >
                {t('suggestIngredient')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
