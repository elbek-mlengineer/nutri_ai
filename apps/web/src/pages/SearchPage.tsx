import React, { useState } from 'react';
import { Filter, SlidersHorizontal, AlertCircle, RefreshCw } from 'lucide-react';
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
}) => {
  const t = getT(locale);
  const [showFilters, setShowFilters] = useState(false);

  const hasSearched = selectedIngredientIds.length > 0;
  const totalResults = fullMatches.length + partialMatches.length;

  return (
    <div className="space-y-6 pb-16">
      {/* Smart Ingredient Selector Component */}
      <SmartIngredientSelector
        categories={categories}
        popularIngredients={popularIngredients}
        allIngredients={allIngredients}
        selectedIngredientIds={selectedIngredientIds}
        onToggleIngredient={onToggleIngredient}
        onClearAll={onClearAll}
        onFindRecipes={onFindRecipes}
        onOpenSuggestionModal={onOpenSuggestionModal}
        locale={locale}
      />

      {/* Filter and Sort Toolbar */}
      {hasSearched && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 transition text-stone-700 dark:text-stone-300"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filtrlar</span>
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
              Oshxona turi
            </label>
            <select
              value={cuisineFilter}
              onChange={(e) => setCuisineFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="ALL">Barcha oshxonalar</option>
              <option value={CuisineType.UZBEK}>O'zbek milliy taomlari</option>
              <option value={CuisineType.INTERNATIONAL}>Xalqaro taomlar</option>
            </select>
          </div>

          {/* 2. Preparation/Total Time */}
          <div>
            <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              Maksimal vaqt
            </label>
            <select
              value={maxTimeFilter || ''}
              onChange={(e) => setMaxTimeFilter(e.target.value ? Number(e.target.value) : undefined)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="">Ixtiyoriy vaqt</option>
              <option value="30">30 daqiqagacha (Tezkor)</option>
              <option value="60">60 daqiqagacha</option>
              <option value="90">90 daqiqagacha</option>
            </select>
          </div>

          {/* 3. Difficulty */}
          <div>
            <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              Murakkablik
            </label>
            <select
              value={difficultyFilter || ''}
              onChange={(e) => setDifficultyFilter(e.target.value ? (e.target.value as Difficulty) : undefined)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="">Barcha darajalar</option>
              <option value={Difficulty.EASY}>Oson</option>
              <option value={Difficulty.MEDIUM}>O'rtacha</option>
              <option value={Difficulty.HARD}>Murakkab</option>
            </select>
          </div>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="py-16 text-center text-stone-500">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-sage-700 mb-2" />
          <p className="text-xs font-medium">Retseptlar solishtirilmoqda...</p>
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
                    1-2 ta masalliq yetishmayotgan taomlar topilmadi.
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
                Ko'proq natijalarni ko'rish (+6)
              </button>
            </div>
          )}

          {/* No matches at all */}
          {totalResults === 0 && (
            <div className="py-12 text-center max-w-md mx-auto">
              <AlertCircle className="w-10 h-10 text-stone-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-stone-800 dark:text-stone-200 mb-1">
                Mos keladigan retsept topilmadi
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
