import React, { useState } from 'react';
import { Clock, Star, Heart, Flame, EyeOff, RotateCcw, Sparkles } from 'lucide-react';
import { MatchType, RecipeCardDto, Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface RecipeCardProps {
  recipe: RecipeCardDto;
  onSelect: (recipeId: string) => void;
  onToggleFavorite?: (recipeId: string) => void;
  locale: Locale;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  onSelect,
  onToggleFavorite,
  locale,
}) => {
  const t = getT(locale);
  const [isHidden, setIsHidden] = useState(false);

  const title =
    locale === Locale.UZ
      ? recipe.titleUz
      : locale === Locale.RU
      ? recipe.titleRu
      : recipe.titleEn;

  const description =
    locale === Locale.UZ
      ? recipe.descriptionUz
      : locale === Locale.RU
      ? recipe.descriptionRu
      : recipe.descriptionEn;

  const isFullMatch = recipe.matchType === MatchType.FULL_MATCH;
  const isPartialMatch = recipe.matchType === MatchType.PARTIAL_MATCH;
  const hasMlScore = typeof recipe.mlScore === 'number';
  const fallbackPercent =
    !hasMlScore &&
    typeof recipe.matchedRequiredCount === 'number' &&
    typeof recipe.totalRequiredCount === 'number' &&
    recipe.totalRequiredCount > 0
      ? Math.round((recipe.matchedRequiredCount / recipe.totalRequiredCount) * 100)
      : null;
  const displayPercent = hasMlScore ? Math.round(recipe.mlScore!) : fallbackPercent;

  if (isHidden) {
    return (
      <div className="bg-stone-100 dark:bg-stone-800 rounded-2xl p-4 flex items-center justify-between border border-dashed border-stone-300 dark:border-stone-700 text-xs">
        <span className="text-stone-500 line-through">{title} yashirildi</span>
        <button
          onClick={() => setIsHidden(false)}
          className="flex items-center gap-1 text-sage-700 dark:text-sage-400 font-semibold hover:underline"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('undo')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col group relative">
      {/* Featured Image */}
      <div
        className="relative h-44 w-full bg-stone-100 dark:bg-stone-800 overflow-hidden cursor-pointer"
        onClick={() => onSelect(recipe.id)}
      >
        {recipe.featuredImage ? (
          <img
            src={recipe.featuredImage}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl bg-stone-200 dark:bg-stone-800">
            🥘
          </div>
        )}

        {/* Match Badge */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
          {isFullMatch && (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-600/95 text-white text-[11px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
              ✓ To'liq mos (Tayyor!)
            </span>
          )}
          {isPartialMatch && (
            <span className="px-2.5 py-1 rounded-lg bg-culinary-amber/95 text-stone-900 text-[11px] font-bold shadow-md backdrop-blur-sm">
              {recipe.missingRequiredCount} {t('missingCount')}
            </span>
          )}
          {displayPercent !== null && (
            <span
              className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1 ${
                displayPercent >= 80
                  ? 'bg-indigo-600/95'
                  : displayPercent >= 60
                  ? 'bg-sky-600/95'
                  : 'bg-stone-800/90'
              }`}
            >
              {hasMlScore && <Sparkles className="w-3 h-3" />}
              <span>
                {displayPercent}%{hasMlScore ? ` ${t('aiMatchLabel')}` : ''}
              </span>
            </span>
          )}
        </div>

        {/* Favorite Heart Button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(recipe.id);
            }}
            aria-pressed={!!recipe.isFavorited}
            className={`absolute top-2.5 right-2.5 p-2 rounded-full transition shadow-sm ${
              recipe.isFavorited
                ? 'bg-rose-50/95 dark:bg-rose-950/90 text-rose-500 ring-1 ring-rose-300 dark:ring-rose-700'
                : 'bg-white/90 dark:bg-stone-900/90 hover:bg-white dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 hover:text-rose-500'
            }`}
            aria-label={recipe.isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-150 ${
                recipe.isFavorited ? 'fill-rose-500 text-rose-500 scale-110' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Metadata chips */}
          <div className="flex items-center gap-3 text-[11px] font-medium text-stone-500 mb-2">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{recipe.totalTimeMinutes} {t('min')}</span>
            </span>
            <span className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-culinary-amber" />
              <span>{t(recipe.difficulty.toLowerCase() as any)}</span>
            </span>
            <span className="flex items-center gap-1 text-stone-700 dark:text-stone-300 ml-auto">
              <Star className="w-3.5 h-3.5 fill-culinary-amber text-culinary-amber" />
              <span className="font-bold">{recipe.averageRating.toFixed(1)}</span>
              {recipe.ratingCount > 0 && <span className="text-stone-400">({recipe.ratingCount})</span>}
            </span>
          </div>

          {/* Title */}
          <h3
            onClick={() => onSelect(recipe.id)}
            className="font-bold text-base text-stone-900 dark:text-white leading-snug hover:text-sage-700 dark:hover:text-sage-400 transition cursor-pointer mb-1 line-clamp-1"
          >
            {title}
          </h3>

          {/* Description */}
          {description && (
            <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 mb-3">
              {description}
            </p>
          )}

          {/* Missing Ingredients Explicit Label (for partial matches) */}
          {isPartialMatch && recipe.missingIngredientNames && recipe.missingIngredientNames.length > 0 && (
            <div className="mt-2 pt-2 border-t border-stone-100 dark:border-stone-800 text-[11px]">
              <span className="text-stone-400 font-medium">{t('missingLabel')}: </span>
              <span className="font-semibold text-culinary-terracotta">
                {recipe.missingIngredientNames.map((n) => (locale === Locale.UZ ? n.uz : locale === Locale.RU ? n.ru : n.en)).join(', ')}
              </span>
            </div>
          )}

          {/* ML Category Substitution Hint */}
          {recipe.mlSubstitutions && recipe.mlSubstitutions.length > 0 && (
            <div className="mt-1.5 text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
              <span className="text-stone-400">{t('substitutionLabel')}: </span>
              {recipe.mlSubstitutions
                .slice(0, 2)
                .map((s) => `${s.missing} → ${s.substitute}`)
                .join(', ')}
            </div>
          )}
        </div>

        {/* Card Footer: View Action & Not Interested */}
        <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
          <button
            onClick={() => onSelect(recipe.id)}
            className="text-xs font-bold text-sage-700 dark:text-sage-400 hover:text-sage-800 dark:hover:text-sage-300 flex items-center gap-1"
          >
            <span>Retseptni ko'rish</span>
            <span>→</span>
          </button>

          <button
            onClick={() => setIsHidden(true)}
            className="text-[11px] text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition flex items-center gap-1"
            title={t('notInterested')}
          >
            <EyeOff className="w-3 h-3" />
            <span>{t('notInterested')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
