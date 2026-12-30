import { resolveRecipeImageUrl } from '../lib/recipe-image-url.js';
import React, { useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);
import {
  SlidersHorizontal,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Clock,
  Star,
  Heart,
  Check,
  ArrowLeftRight,
  UtensilsCrossed,
} from 'lucide-react';
import {
  CuisineType,
  Difficulty,
  IngredientCategoryDto,
  IngredientDto,
  Locale,
  MatchType,
  RecipeCardDto,
  SortOption,
} from '@recipe-finder/contracts';
import { SmartIngredientSelector } from '../components/SmartIngredientSelector.js';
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
  onApplyPresetIds?: (ids: string[]) => void;
}

function getRecipeTitle(recipe: RecipeCardDto, locale: Locale): string {
  if (locale === Locale.UZ) return recipe.titleUz;
  if (locale === Locale.RU) return recipe.titleRu;
  return recipe.titleEn;
}

function getCuisineLabel(cuisine: CuisineType, locale: Locale): string {
  if (cuisine === CuisineType.UZBEK) {
    return locale === Locale.UZ ? "O'zbek" : locale === Locale.RU ? 'Узбекская' : 'Uzbek';
  }
  return locale === Locale.UZ ? 'Xalqaro' : locale === Locale.RU ? 'Международная' : 'International';
}

function computeDisplayScore(recipe: RecipeCardDto): number | null {
  if (typeof recipe.mlScore === 'number' && !Number.isNaN(recipe.mlScore)) {
    const normalized = recipe.mlScore <= 1 && recipe.mlScore > 0 ? recipe.mlScore * 100 : recipe.mlScore;
    return Math.max(1, Math.min(99, Math.round(normalized)));
  }
  if (
    typeof recipe.matchedRequiredCount === 'number' &&
    typeof recipe.totalRequiredCount === 'number' &&
    recipe.totalRequiredCount > 0
  ) {
    return Math.max(
      1,
      Math.min(100, Math.round((recipe.matchedRequiredCount / recipe.totalRequiredCount) * 100)),
    );
  }
  return null;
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
  onApplyPresetIds,
}) => {
  const t = getT(locale);
  const [showFilters, setShowFilters] = useState(false);
  const [hasTriggeredSearch, setHasTriggeredSearch] = useState(
    fullMatches.length > 0 || partialMatches.length > 0,
  );
  const resultsAnchorRef = useRef<HTMLElement | null>(null);
  const resultsGridRef = useRef<HTMLDivElement | null>(null);

  const handleFindAndScroll = () => {
    setHasTriggeredSearch(true);
    onFindRecipes();
    setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const handleRerunAndScroll = (item: SearchHistoryItem) => {
    setHasTriggeredSearch(true);
    onRerunHistory(item);
    setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 140);
  };

  const handlePresetAndScroll = (ids: string[]) => {
    setHasTriggeredSearch(true);
    if (onApplyPresetIds) {
      onApplyPresetIds(ids);
      setTimeout(() => {
        resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 140);
    }
  };

  // Combine visible recipes according to active Match Type pill
  const displayedRecipes = useMemo(() => {
    const list: RecipeCardDto[] = [];
    if (matchTypeFilter === 'ALL' || matchTypeFilter === 'FULL') {
      list.push(...fullMatches);
    }
    if (matchTypeFilter === 'ALL' || matchTypeFilter === 'PARTIAL') {
      list.push(...partialMatches);
    }
    return list;
  }, [fullMatches, partialMatches, matchTypeFilter]);

  const totalMatchesCount = totalFullMatches + totalPartialMatches;
  const hasAnySearchResults = fullMatches.length > 0 || partialMatches.length > 0;
  const showResultsSection =
    isLoading ||
    hasAnySearchResults ||
    (hasTriggeredSearch && selectedIngredientIds.length > 0);

  const activeAdvancedFilterCount =
    (cuisineFilter !== 'ALL' ? 1 : 0) +
    (maxTimeFilter ? 1 : 0) +
    (difficultyFilter ? 1 : 0);

  // GSAP subtle entrance reveal for matched recipe cards
  const resultIdsSignature = useMemo(
    () => displayedRecipes.map((r) => r.id).join(','),
    [displayedRecipes],
  );

  useGSAP(
    () => {
      if (!resultsGridRef.current || displayedRecipes.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.match-recipe-card', {
          y: 14,
          opacity: 0,
          duration: 0.38,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      });
    },
    { scope: resultsGridRef, dependencies: [resultIdsSignature], revertOnUpdate: true },
  );

  const copy = {
    resultsTitle:
      locale === Locale.UZ
        ? 'Mos keladigan taomlar'
        : locale === Locale.RU
        ? 'Подходящие блюда'
        : 'Matching recipes',
    mfAll: locale === Locale.UZ ? 'Barchasi' : locale === Locale.RU ? 'Все' : 'All',
    mfFull:
      locale === Locale.UZ
        ? "To'liq mos"
        : locale === Locale.RU
        ? 'Полное совпадение'
        : 'Full match',
    mfPartial:
      locale === Locale.UZ
        ? 'Qisman mos'
        : locale === Locale.RU
        ? 'Частичное'
        : 'Partial',
    fullBadge:
      locale === Locale.UZ
        ? "To'liq mos"
        : locale === Locale.RU
        ? 'Полное'
        : 'Full match',
    matchedLabel:
      locale === Locale.UZ
        ? 'Mos:'
        : locale === Locale.RU
        ? 'Есть:'
        : 'Matched:',
    missingLabel:
      locale === Locale.UZ
        ? 'Yetishmaydi:'
        : locale === Locale.RU
        ? 'Не хватает:'
        : 'Missing:',
    subLabel:
      locale === Locale.UZ
        ? 'Almashtirish:'
        : locale === Locale.RU
        ? 'Замена:'
        : 'Swap:',
    timeUnit: locale === Locale.UZ ? 'daq' : locale === Locale.RU ? 'мин' : 'min',
    emptyFilter:
      locale === Locale.UZ
        ? "Bu filtr bo'yicha taom topilmadi — yana 1–2 masalliq qo'shib ko'ring."
        : locale === Locale.RU
        ? 'По этому фильтру блюд не найдено — попробуйте добавить 1–2 ингредиента.'
        : 'No dishes match this filter — try adding 1–2 more ingredients.',
  };

  return (
    <div className="relative -mt-1 md:-mt-4 pb-28">
      {/* SOFT BOTANICAL MESH BACKDROP FOR LIQUID GLASS REFRACTION */}
      <div className="search-ambient-bg" aria-hidden="true">
        <div className="search-ambient-orb search-orb-1" />
        <div className="search-ambient-orb search-orb-2" />
        <div className="search-ambient-orb search-orb-3" />
      </div>

      {/* FOREGROUND SEARCH WORKSPACE */}
      <div className="relative z-10 space-y-6">
        <SmartIngredientSelector
          categories={categories}
          popularIngredients={popularIngredients}
          allIngredients={allIngredients}
          selectedIngredientIds={selectedIngredientIds}
          onToggleIngredient={onToggleIngredient}
          onClearAll={() => {
            setHasTriggeredSearch(false);
            onClearAll();
          }}
          onFindRecipes={handleFindAndScroll}
          onOpenSuggestionModal={onOpenSuggestionModal}
          locale={locale}
          isLoadingMatches={isLoading}
          matchedRecipesCount={totalMatchesCount}
          hasSearched={hasAnySearchResults}
          isAuthenticated={isAuthenticated}
          historyEnabled={historyEnabled}
          searchHistory={searchHistory}
          onRerunHistory={handleRerunAndScroll}
          onDeleteHistoryItem={onDeleteHistoryItem}
          onClearHistory={onClearHistory}
          onEnableHistory={onEnableHistory}
          onOpenAuth={onOpenAuth}
          onApplyPresetIds={onApplyPresetIds ? handlePresetAndScroll : undefined}
        />

        {/* ============================================================
             LIVE AI MATCHING RESULTS SECTION (LightGBM + Substitution)
             ============================================================ */}
        {showResultsSection && (
          <section
            ref={resultsAnchorRef}
            id="resultsSection"
            className="pt-4 space-y-5 scroll-mt-32"
          >
            {/* Header + Match Type Pills + Sort + Advanced Filters Toggle */}
            <div className="liquid-glass-strong rounded-[24px] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1.5"
                  style={{
                    background: 'var(--lg-badge-soft-bg)',
                    color: 'var(--lg-badge-soft-ink)',
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>LightGBM + TF-IDF Ranker</span>
                </div>
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2
                    className="text-xl sm:text-2xl font-bold tracking-tight"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    {copy.resultsTitle}
                  </h2>
                  {!isLoading && totalMatchesCount > 0 && (
                    <span
                      className="text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                      style={{
                        background: 'var(--lg-badge-soft-bg)',
                        color: 'var(--lg-badge-soft-ink)',
                      }}
                    >
                      {totalMatchesCount}
                    </span>
                  )}
                </div>
              </div>

              {/* Match Type Segmented Control + Sort + Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <div className="inline-flex p-1 rounded-full liquid-glass-subtle">
                  {(
                    [
                      { key: 'ALL', label: copy.mfAll },
                      { key: 'FULL', label: `${copy.mfFull} (${totalFullMatches})` },
                      { key: 'PARTIAL', label: `${copy.mfPartial} (${totalPartialMatches})` },
                    ] as const
                  ).map((seg) => {
                    const active = matchTypeFilter === seg.key;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onClick={() => setMatchTypeFilter(seg.key)}
                        className={`px-3 py-1 rounded-full transition tabular-nums ${
                          active ? 'pill-nutri-active' : 'hover:opacity-80'
                        }`}
                        style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
                      >
                        {seg.label}
                      </button>
                    );
                  })}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="liquid-glass-subtle rounded-full px-3.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer"
                  style={{ color: 'var(--lg-ink-primary)' }}
                  aria-label={t('sortBy')}
                >
                  <option value={SortOption.SMART} className="bg-white dark:bg-[#0f2119]">
                    ✦ {t('sortSmart')}
                  </option>
                  <option value={SortOption.RELEVANCE} className="bg-white dark:bg-[#0f2119]">
                    {t('sortRelevance')}
                  </option>
                  <option value={SortOption.RATING} className="bg-white dark:bg-[#0f2119]">
                    ★ {t('sortRating')}
                  </option>
                  <option value={SortOption.TIME} className="bg-white dark:bg-[#0f2119]">
                    ⏱ {t('sortTime')}
                  </option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowFilters((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    showFilters || activeAdvancedFilterCount > 0
                      ? 'pill-nutri-active'
                      : 'liquid-glass-subtle hover:opacity-85'
                  }`}
                  style={
                    !(showFilters || activeAdvancedFilterCount > 0)
                      ? { color: 'var(--lg-ink-secondary)' }
                      : undefined
                  }
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t('filtersBtn')}</span>
                  {activeAdvancedFilterCount > 0 && (
                    <span className="tabular-nums">({activeAdvancedFilterCount})</span>
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Frosted Liquid Glass Filters Drawer */}
            {showFilters && (
              <div className="liquid-glass rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label
                    className="block font-bold mb-1.5"
                    style={{ color: 'var(--lg-ink-secondary)' }}
                  >
                    {t('filterCuisineLabel')}
                  </label>
                  <select
                    value={cuisineFilter}
                    onChange={(e) => setCuisineFilter(e.target.value as 'ALL' | CuisineType)}
                    className="w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle focus:outline-none cursor-pointer"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    <option value="ALL" className="bg-white dark:bg-[#0f2119]">
                      {t('filterAllCuisines')}
                    </option>
                    <option value={CuisineType.UZBEK} className="bg-white dark:bg-[#0f2119]">
                      {t('filterUzbek')}
                    </option>
                    <option
                      value={CuisineType.INTERNATIONAL}
                      className="bg-white dark:bg-[#0f2119]"
                    >
                      {t('filterInternational')}
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    className="block font-bold mb-1.5"
                    style={{ color: 'var(--lg-ink-secondary)' }}
                  >
                    {t('filterMaxTimeLabel')}
                  </label>
                  <select
                    value={maxTimeFilter || ''}
                    onChange={(e) =>
                      setMaxTimeFilter(e.target.value ? Number(e.target.value) : undefined)
                    }
                    className="w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle focus:outline-none cursor-pointer"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    <option value="" className="bg-white dark:bg-[#0f2119]">
                      {t('filterAnyTime')}
                    </option>
                    <option value="30" className="bg-white dark:bg-[#0f2119]">
                      {t('filterUpTo30m')}
                    </option>
                    <option value="60" className="bg-white dark:bg-[#0f2119]">
                      {t('filterUpTo60m')}
                    </option>
                    <option value="90" className="bg-white dark:bg-[#0f2119]">
                      {t('filterUpTo90m')}
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    className="block font-bold mb-1.5"
                    style={{ color: 'var(--lg-ink-secondary)' }}
                  >
                    {t('filterDifficultyLabel')}
                  </label>
                  <select
                    value={difficultyFilter || ''}
                    onChange={(e) =>
                      setDifficultyFilter(
                        e.target.value ? (e.target.value as Difficulty) : undefined,
                      )
                    }
                    className="w-full px-3.5 py-2 rounded-2xl liquid-glass-subtle focus:outline-none cursor-pointer"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    <option value="" className="bg-white dark:bg-[#0f2119]">
                      {t('filterAllDifficulties')}
                    </option>
                    <option value={Difficulty.EASY} className="bg-white dark:bg-[#0f2119]">
                      {t('easy')}
                    </option>
                    <option value={Difficulty.MEDIUM} className="bg-white dark:bg-[#0f2119]">
                      {t('medium')}
                    </option>
                    <option value={Difficulty.HARD} className="bg-white dark:bg-[#0f2119]">
                      {t('hard')}
                    </option>
                  </select>
                </div>
              </div>
            )}

            {/* Loading State */}
            {isLoading && (
              <div className="liquid-glass rounded-[28px] py-14 text-center space-y-2.5">
                <RefreshCw
                  className="w-7 h-7 animate-spin mx-auto"
                  style={{ color: 'var(--color-secondary)' }}
                />
                <p
                  className="text-xs font-semibold"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {t('matchingRecipesLoading')}
                </p>
              </div>
            )}

            {/* Matched Recipe Cards Grid */}
            {!isLoading && displayedRecipes.length > 0 && (
              <div ref={resultsGridRef} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {displayedRecipes.map((recipe) => {
                  const title = getRecipeTitle(recipe, locale);
                  const isFull =
                    recipe.matchType === MatchType.FULL_MATCH ||
                    recipe.missingRequiredCount === 0;
                  const aiScore = computeDisplayScore(recipe);
                  const matchedCount = recipe.matchedRequiredCount ?? 0;
                  const totalReq = recipe.totalRequiredCount ?? 0;
                  const matchedAllItems = recipe.matchedIngredientNames || [];
                  const matchedRequiredNames = matchedAllItems
                    .filter((m) => m.isRequired !== false)
                    .map((m) =>
                      locale === Locale.UZ ? m.uz : locale === Locale.RU ? m.ru : m.en,
                    );
                  const matchedOptionalNames = matchedAllItems
                    .filter((m) => m.isRequired === false)
                    .map((m) =>
                      locale === Locale.UZ ? m.uz : locale === Locale.RU ? m.ru : m.en,
                    );
                  const matchedNames =
                    matchedRequiredNames.length > 0
                      ? matchedRequiredNames
                      : matchedOptionalNames;
                  const missingNames = (recipe.missingIngredientNames || []).map((m) =>
                    locale === Locale.UZ ? m.uz : locale === Locale.RU ? m.ru : m.en,
                  );
                  const firstSub = recipe.mlSubstitutions?.[0];
                  const ratingText =
                    recipe.averageRating > 0 ? recipe.averageRating.toFixed(1) : '4.8';

                  return (
                    <article
                      key={recipe.id}
                      onClick={() => onSelectRecipe(recipe.id)}
                      className="match-recipe-card my-recipe-card liquid-glass rounded-[28px] p-5 flex gap-4 sm:gap-5 items-center cursor-pointer group active:scale-[0.985] transition-transform duration-100 ease-out"
                    >
                      {/* Circular Studio Plate */}
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden shrink-0 border-2 border-white/80 dark:border-emerald-300/25 ring-4 ring-emerald-500/10 shadow-lg bg-white dark:bg-[#13251d] flex items-center justify-center">
                        {recipe.featuredImage ? (
                          <img
                            src={resolveRecipeImageUrl(recipe.featuredImage)}
                            alt={title}
                            loading="lazy"
                            className="w-full h-full object-cover scale-105 group-hover:scale-110 transition-transform duration-500"
                          />
                        ) : (
                          <UtensilsCrossed
                            className="w-8 h-8 opacity-45"
                            style={{ color: 'var(--color-secondary)' }}
                          />
                        )}
                      </div>

                      {/* Info Column */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {aiScore !== null && (
                              <span className="pill-nutri-active px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums inline-flex items-center gap-1">
                                <span>✦ {aiScore}% AI</span>
                              </span>
                            )}
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums"
                              style={{
                                background: 'var(--lg-badge-soft-bg)',
                                color: 'var(--lg-badge-soft-ink)',
                              }}
                            >
                              {isFull ? (
                                <>
                                  <Check className="w-3 h-3 stroke-[2.6]" />
                                  <span>{copy.fullBadge}</span>
                                </>
                              ) : totalReq > 0 ? (
                                <span>
                                  {matchedCount}/{totalReq}
                                </span>
                              ) : (
                                <span>{copy.mfPartial}</span>
                              )}
                            </span>
                          </div>

                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(recipe.id);
                              }}
                              className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center transition active:scale-90 shrink-0"
                              aria-label="Toggle favorite"
                            >
                              <Heart
                                className={`w-4 h-4 transition ${
                                  recipe.isFavorited
                                    ? 'fill-red-500 text-red-500'
                                    : 'text-stone-400 hover:text-red-400'
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        <div>
                          <h3
                            className="text-base font-bold tracking-tight truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            {title}
                          </h3>
                          <div
                            className="text-xs flex items-center gap-2 mt-0.5 flex-wrap"
                            style={{ color: 'var(--lg-ink-muted)' }}
                          >
                            <span>{getCuisineLabel(recipe.cuisine, locale)}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3" />
                              {recipe.totalTimeMinutes} {copy.timeUnit}
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 tabular-nums font-semibold text-amber-500">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {ratingText}
                            </span>
                          </div>
                        </div>

                        {(matchedNames.length > 0 || (!isFull && (missingNames.length > 0 || firstSub))) && (
                          <div className="space-y-1 pt-0.5 text-[11px]">
                            {matchedNames.length > 0 && (
                              <div className="truncate font-medium text-emerald-700 dark:text-emerald-300">
                                <span className="font-bold">✓ {copy.matchedLabel}</span>{' '}
                                {matchedNames.slice(0, 3).join(', ')}
                                {matchedNames.length > 3 ? ` +${matchedNames.length - 3}` : ''}
                                {matchedRequiredNames.length > 0 && matchedOptionalNames.length > 0 && (
                                  <span
                                    className="font-normal opacity-80"
                                    title={matchedOptionalNames.join(', ')}
                                  >
                                    {' '}
                                    (+{matchedOptionalNames.length}{' '}
                                    {t('optional').toLowerCase()})
                                  </span>
                                )}
                              </div>
                            )}

                            {!isFull && missingNames.length > 0 && (
                              <div
                                className="truncate"
                                style={{ color: 'var(--lg-ink-secondary)' }}
                              >
                                <span className="font-semibold">{copy.missingLabel}</span>{' '}
                                {missingNames.slice(0, 3).join(', ')}
                                {missingNames.length > 3 ? ` +${missingNames.length - 3}` : ''}
                              </div>
                            )}

                            {!isFull && firstSub && (
                              <div
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium max-w-full truncate"
                                style={{
                                  background: 'var(--lg-badge-soft-bg)',
                                  color: 'var(--lg-badge-soft-ink)',
                                }}
                              >
                                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {copy.subLabel} {firstSub.missing} → {firstSub.substitute}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Empty Results State */}
            {!isLoading && displayedRecipes.length === 0 && (
              <div className="liquid-glass rounded-[28px] py-12 px-6 text-center space-y-3">
                <AlertCircle
                  className="w-9 h-9 mx-auto opacity-60"
                  style={{ color: 'var(--color-secondary)' }}
                />
                <p
                  className="text-sm font-medium max-w-md mx-auto"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.emptyFilter}
                </p>
                <button
                  type="button"
                  onClick={onOpenSuggestionModal}
                  className="text-xs font-bold hover:underline"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  {t('suggestIngredient')}
                </button>
              </div>
            )}

            {/* Load More Button */}
            {!isLoading && hasMore && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={onLoadMore}
                  className="btn-liquid-frosted rounded-full px-6 py-2.5 text-xs font-bold"
                >
                  {t('loadMoreResults')}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
