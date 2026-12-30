import { isManagedRecipeImagePath, resolveRecipeImageUrl } from '../lib/recipe-image-url.js';
import recipeImageCredits from '../lib/recipe-image-credits.json';
import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  Star,
  Heart,
  Share2,
  AlertTriangle,
  Play,
  Check,
} from 'lucide-react';
import { Locale, RecipeDetailDto } from '@recipe-finder/contracts';
import { ServingScaler } from '../components/ServingScaler.js';
import { getT } from '../lib/i18n.js';

interface RecipeDetailPageProps {
  recipe: RecipeDetailDto;
  onBack: () => void;
  onStartCooking: () => void;
  onToggleFavorite: (recipeId: string) => void;
  onRateRecipe: (recipeId: string, rating: number) => void;
  onOpenReportModal: () => void;
  onChangeServings: (newServings: number) => void;
  locale: Locale;
}

export const RecipeDetailPage: React.FC<RecipeDetailPageProps> = ({
  recipe,
  onBack,
  onStartCooking,
  onToggleFavorite,
  onRateRecipe,
  onOpenReportModal,
  onChangeServings,
  locale,
}) => {
  const t = getT(locale);
  const generatedImage = isManagedRecipeImagePath(recipe.featuredImage);
  const photoCredit = recipe.featuredImage
    ? (recipeImageCredits as Record<string, { artist: string; source: string; license: string; licenseUrl: string; fileTitle: string }>)[recipe.featuredImage]
    : undefined;
  const [copySuccess, setCopySuccess] = useState(false);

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

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  const getStepText = (s: any) => {
    if (locale === Locale.UZ) return s.instructionUz;
    if (locale === Locale.RU) return s.instructionRu;
    return s.instructionEn;
  };

  const getIngredientName = (i: any) => {
    if (locale === Locale.UZ) return i.ingredientNameUz;
    if (locale === Locale.RU) return i.ingredientNameRu;
    return i.ingredientNameEn;
  };


  const localizeUnit = (unit?: string | null, amountNumeric?: number | null) => {
    if (!unit) return '';
    const normalized = unit.trim().toLowerCase();
    const isSingularEn = amountNumeric !== null && amountNumeric !== undefined && Math.abs(amountNumeric - 1) < 1e-6;

    const unitMap: Record<string, { uz: string; ru: string; enSingular: string; enPlural: string }> = {
      dona: { uz: 'dona', ru: 'шт.', enSingular: 'pc', enPlural: 'pcs' },
      pc: { uz: 'dona', ru: 'шт.', enSingular: 'pc', enPlural: 'pcs' },
      pcs: { uz: 'dona', ru: 'шт.', enSingular: 'pc', enPlural: 'pcs' },
      piece: { uz: 'dona', ru: 'шт.', enSingular: 'piece', enPlural: 'pieces' },
      pieces: { uz: 'dona', ru: 'шт.', enSingular: 'piece', enPlural: 'pieces' },
      "bo'lak": { uz: "bo'lak", ru: 'кус.', enSingular: 'slice', enPlural: 'slices' },
      slice: { uz: "bo'lak", ru: 'ломтик', enSingular: 'slice', enPlural: 'slices' },
      slices: { uz: "bo'lak", ru: 'ломт.', enSingular: 'slice', enPlural: 'slices' },
      'choy qoshiq': { uz: 'choy qoshiq', ru: 'ч. л.', enSingular: 'tsp', enPlural: 'tsp' },
      tsp: { uz: 'choy qoshiq', ru: 'ч. л.', enSingular: 'tsp', enPlural: 'tsp' },
      teaspoon: { uz: 'choy qoshiq', ru: 'ч. л.', enSingular: 'tsp', enPlural: 'tsp' },
      'osh qoshiq': { uz: 'osh qoshiq', ru: 'ст. л.', enSingular: 'tbsp', enPlural: 'tbsp' },
      tbsp: { uz: 'osh qoshiq', ru: 'ст. л.', enSingular: 'tbsp', enPlural: 'tbsp' },
      tablespoon: { uz: 'osh qoshiq', ru: 'ст. л.', enSingular: 'tbsp', enPlural: 'tbsp' },
      g: { uz: 'g', ru: 'г', enSingular: 'g', enPlural: 'g' },
      gr: { uz: 'g', ru: 'г', enSingular: 'g', enPlural: 'g' },
      gram: { uz: 'g', ru: 'г', enSingular: 'g', enPlural: 'g' },
      grams: { uz: 'g', ru: 'г', enSingular: 'g', enPlural: 'g' },
      kg: { uz: 'kg', ru: 'кг', enSingular: 'kg', enPlural: 'kg' },
      ml: { uz: 'ml', ru: 'мл', enSingular: 'ml', enPlural: 'ml' },
      l: { uz: 'l', ru: 'л', enSingular: 'l', enPlural: 'l' },
      liter: { uz: 'l', ru: 'л', enSingular: 'l', enPlural: 'l' },
      liters: { uz: 'l', ru: 'л', enSingular: 'l', enPlural: 'l' },
      cup: { uz: 'stakan', ru: 'стакан', enSingular: 'cup', enPlural: 'cups' },
      cups: { uz: 'stakan', ru: 'стак.', enSingular: 'cup', enPlural: 'cups' },
      stakan: { uz: 'stakan', ru: 'стак.', enSingular: 'cup', enPlural: 'cups' },
      clove: { uz: 'tish', ru: 'зубч.', enSingular: 'clove', enPlural: 'cloves' },
      cloves: { uz: 'tish', ru: 'зубч.', enSingular: 'clove', enPlural: 'cloves' },
      bunch: { uz: "bog'", ru: 'пучок', enSingular: 'bunch', enPlural: 'bunches' },
      bunches: { uz: "bog'", ru: 'пуч.', enSingular: 'bunch', enPlural: 'bunches' },
      pinch: { uz: 'chimdim', ru: 'щепотка', enSingular: 'pinch', enPlural: 'pinches' },
      pinches: { uz: 'chimdim', ru: 'щеп.', enSingular: 'pinch', enPlural: 'pinches' },
    };

    const entry = unitMap[normalized];
    if (!entry) return unit;
    if (locale === Locale.UZ) return entry.uz;
    if (locale === Locale.RU) return entry.ru;
    return isSingularEn ? entry.enSingular : entry.enPlural;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      {/* Back Button & Action Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('recipeBack')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-50 dark:hover:bg-stone-800 transition"
          >
            {copySuccess ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            <span>{copySuccess ? t('recipeCopied') : t('shareRecipe')}</span>
          </button>

          <button
            onClick={() => onToggleFavorite(recipe.id)}
            className="p-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 transition"
            aria-label={t(recipe.isFavorited ? 'recipeUnfavorite' : 'recipeFavorite')}
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-150 ${recipe.isFavorited ? 'fill-rose-500 text-rose-500 scale-110' : 'text-stone-600 dark:text-stone-300'}`}
            />
          </button>

          <button
            onClick={onOpenReportModal}
            className="p-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-400 hover:text-culinary-amber transition"
            title={t('reportIssue')}
          >
            <AlertTriangle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Overview */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl overflow-hidden border border-stone-200 dark:border-stone-800 shadow-sm">
        {recipe.featuredImage && (
          <div className="relative h-64 md:h-80 w-full overflow-hidden">
            <img
              src={resolveRecipeImageUrl(recipe.featuredImage)}
              alt={title}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        {generatedImage && (
          <div className="px-4 py-1.5 text-[11px] text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-stone-900">
            {t('recipeAiImage')}
          </div>
        )}
        {photoCredit && (
          <div className="px-4 py-1.5 text-[11px] text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-stone-900 flex flex-wrap gap-x-2 gap-y-0.5">
            <span>{t('recipeImageCredit')}: {photoCredit.artist}</span>
            <a href={photoCredit.source} target="_blank" rel="noopener noreferrer" className="underline" title={photoCredit.fileTitle || undefined}>{t('recipeImageSource')}</a>
            {photoCredit.licenseUrl ? (
              <a href={photoCredit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{photoCredit.license}</a>
            ) : (
              <span>{photoCredit.license}</span>
            )}
            <span>{t('recipeImageUnmodified')}</span>
          </div>
        )}

        <div className="p-6 md:p-8">
          <div className="flex items-center gap-3 text-xs font-semibold text-stone-500 mb-3 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-cream-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200">
              {t(recipe.cuisine === 'UZBEK' ? 'recipeUzbekCuisine' : 'recipeInternationalCuisine')}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{t('totalTime')}: {recipe.totalTimeMinutes} {t('min')}</span>
            </span>
            <span className="flex items-center gap-1">
              <Flame className="w-4 h-4 text-culinary-amber" />
              <span>{t(recipe.difficulty.toLowerCase() as any)}</span>
            </span>
            <span className="flex items-center gap-1 ml-auto text-stone-800 dark:text-stone-200">
              <Star className="w-4 h-4 fill-culinary-amber text-culinary-amber" />
              <span className="font-bold">{recipe.averageRating.toFixed(1)}</span>
              {recipe.ratingCount > 0 && <span className="text-stone-400">({recipe.ratingCount} {t('recipeRatingsUnit')})</span>}
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-extrabold text-stone-900 dark:text-white mb-3">
            {title}
          </h1>

          {description && (
            <p className="text-sm md:text-base text-stone-600 dark:text-stone-300 leading-relaxed mb-6">
              {description}
            </p>
          )}

          {/* Prominent Start Cooking Button */}
          <button
            onClick={onStartCooking}
            className="w-full sm:w-auto px-8 py-3.5 bg-sage-700 hover:bg-sage-800 text-white font-bold rounded-2xl shadow-lg transition flex items-center justify-center gap-2.5 text-sm"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{t('startCooking')}</span>
          </button>
        </div>
      </div>

      {/* Dynamic Serving Scaler & Ingredients / Steps Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column: Ingredients (md:col-span-5) */}
        <div className="md:col-span-5 space-y-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm md:sticky md:top-20">
            <h2 className="text-base font-bold text-stone-900 dark:text-white mb-3 flex items-center justify-between">
              <span>{t('ingredientsTitle')}</span>
              <span className="text-xs font-normal text-stone-500">
                ({recipe.ingredients.length} {t('recipeIngredientCountUnit')})
              </span>
            </h2>

            {/* Serving Scaler */}
            <ServingScaler
              currentServings={recipe.baseServings}
              baseServings={recipe.baseServings}
              onChangeServings={onChangeServings}
              locale={locale}
            />

            {/* Ingredient List */}
            <ul className="space-y-2.5 divide-y divide-stone-100 dark:divide-stone-800">
              {recipe.ingredients.map((item) => (
                <li
                  key={item.id}
                  className="pt-2.5 first:pt-0 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {getIngredientName(item)}
                    </span>
                    {!item.isRequired && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-500">
                        {t('optional')}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-stone-900 dark:text-white font-mono">
                    {item.amountDisplay === 'yetarlicha' ? t('recipeAmountAsNeeded') : item.amountDisplay}{' '}
                    {localizeUnit(item.unit, item.amountNumeric)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Column: Cooking Steps (md:col-span-7) */}
        <div className="md:col-span-7 space-y-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 md:p-8 border border-stone-200 dark:border-stone-800 shadow-sm">
            <h2 className="text-base font-bold text-stone-900 dark:text-white mb-5">
              {t('stepsTitle')}
            </h2>

            <div className="space-y-6">
              {recipe.steps.map((step) => (
                <div key={step.id} className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-sage-100 dark:bg-sage-950 text-sage-800 dark:text-sage-300 font-bold text-xs flex items-center justify-center shrink-0 border border-sage-200 dark:border-sage-800">
                    {step.stepNumber}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed font-medium">
                      {getStepText(step)}
                    </p>
                    {step.durationMinutes && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                        <Clock className="w-3 h-3 text-culinary-amber" />
                        <span>{t('recipeApproximately')} {step.durationMinutes} {t('min')}</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Rating Area */}
            <div className="mt-10 pt-6 border-t border-stone-100 dark:border-stone-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                {t('rateRecipe')}
              </h3>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => onRateRecipe(recipe.id, star)}
                    className="p-1 hover:scale-110 transition"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        recipe.userRating && recipe.userRating >= star
                          ? 'fill-culinary-amber text-culinary-amber'
                          : 'text-stone-300 dark:text-stone-600 hover:text-culinary-amber'
                      }`}
                    />
                  </button>
                ))}
                {recipe.userRating && (
                  <span className="text-xs text-stone-500 ml-2">
                    ({t('recipeYourRating')}: {recipe.userRating} ⭐)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
