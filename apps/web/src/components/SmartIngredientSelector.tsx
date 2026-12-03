import React, { useState, useMemo } from 'react';
import { Search, X, Plus, Sparkles, Check } from 'lucide-react';
import { IngredientCategoryDto, IngredientDto, Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface SmartIngredientSelectorProps {
  categories: IngredientCategoryDto[];
  popularIngredients: IngredientDto[];
  allIngredients: IngredientDto[];
  selectedIngredientIds: string[];
  onToggleIngredient: (ingredientId: string) => void;
  onClearAll: () => void;
  onFindRecipes: () => void;
  onOpenSuggestionModal: () => void;
  locale: Locale;
}

export const SmartIngredientSelector: React.FC<SmartIngredientSelectorProps> = ({
  categories,
  popularIngredients,
  allIngredients,
  selectedIngredientIds,
  onToggleIngredient,
  onClearAll,
  onFindRecipes,
  onOpenSuggestionModal,
  locale,
}) => {
  const t = getT(locale);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedIngredientIds), [selectedIngredientIds]);

  const getName = (ing: IngredientDto) => {
    if (locale === Locale.UZ) return ing.nameUz;
    if (locale === Locale.RU) return ing.nameRu;
    return ing.nameEn;
  };

  const getCategoryName = (cat: IngredientCategoryDto) => {
    if (locale === Locale.UZ) return cat.nameUz;
    if (locale === Locale.RU) return cat.nameRu;
    return cat.nameEn;
  };

  // Filtered ingredients
  const filteredIngredients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allIngredients.filter((ing) => {
      // Category match
      if (selectedCategory && ing.categoryId !== selectedCategory) {
        return false;
      }
      // Query match across localized names and aliases
      if (query) {
        const matchesName =
          ing.nameUz.toLowerCase().includes(query) ||
          ing.nameRu.toLowerCase().includes(query) ||
          ing.nameEn.toLowerCase().includes(query);

        const matchesAlias = ing.aliases?.some((a) =>
          a.alias.toLowerCase().includes(query),
        );

        return matchesName || matchesAlias;
      }
      return true;
    });
  }, [allIngredients, searchQuery, selectedCategory]);

  // Selected ingredient objects
  const selectedIngredients = useMemo(() => {
    return allIngredients.filter((i) => selectedSet.has(i.id));
  }, [allIngredients, selectedSet]);

  return (
    <div className="bg-white dark:bg-stone-900 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-800 p-4 md:p-6 mb-6">
      {/* Search Input */}
      <div className="relative mb-4">
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="w-full pl-11 pr-4 py-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 dark:text-white"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Commonly Used Staples (One-click quick select) */}
      {!searchQuery && !selectedCategory && popularIngredients.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-culinary-amber" />
            <span>{t('popularStaples')}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {popularIngredients.map((ing) => {
              const isSelected = selectedSet.has(ing.id);
              return (
                <button
                  key={ing.id}
                  onClick={() => onToggleIngredient(ing.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-sage-700 text-white shadow-sm'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{getName(ing)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
            selectedCategory === null
              ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
          }`}
        >
          {t('allCategories')}
        </button>
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(isSelected ? null : cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
                isSelected
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              {getCategoryName(cat)}
            </button>
          );
        })}
      </div>

      {/* Ingredients Grid / Chips */}
      <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto p-1 mb-5">
        {filteredIngredients.length === 0 ? (
          <div className="py-6 text-center w-full">
            <p className="text-xs text-stone-500 mb-2">"{searchQuery}" bo'yicha masalliq topilmadi.</p>
            <button
              onClick={onOpenSuggestionModal}
              className="text-xs text-sage-700 dark:text-sage-400 font-semibold hover:underline"
            >
              {t('suggestIngredient')}
            </button>
          </div>
        ) : (
          filteredIngredients.map((ing) => {
            const isSelected = selectedSet.has(ing.id);
            return (
              <button
                key={ing.id}
                onClick={() => onToggleIngredient(ing.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-sage-700 text-white shadow-sm'
                    : 'bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:border-sage-500'
                }`}
              >
                {isSelected ? <Check className="w-3.5 h-3.5 text-white" /> : <Plus className="w-3.5 h-3.5 text-stone-400" />}
                <span>{getName(ing)}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Active Selection Tray */}
      {selectedIngredients.length > 0 && (
        <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
              {t('selectedIngredients')} ({selectedIngredients.length})
            </span>
            <button
              onClick={onClearAll}
              className="text-xs text-stone-500 hover:text-culinary-terracotta transition font-medium"
            >
              {t('clearAll')}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {selectedIngredients.map((ing) => (
              <span
                key={ing.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sage-50 dark:bg-sage-950/40 text-sage-800 dark:text-sage-300 text-xs font-medium border border-sage-200 dark:border-sage-800"
              >
                <span>{getName(ing)}</span>
                <button
                  onClick={() => onToggleIngredient(ing.id)}
                  className="hover:text-culinary-terracotta transition"
                  aria-label="Remove ingredient"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          {/* Big Action Button */}
          <button
            onClick={onFindRecipes}
            className="w-full py-3.5 bg-sage-700 hover:bg-sage-800 text-white font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2 text-sm"
          >
            <Sparkles className="w-4 h-4 text-culinary-amber" />
            <span>
              {t('findRecipesBtn')} ({selectedIngredients.length})
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
