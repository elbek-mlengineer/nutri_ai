import React from 'react';
import { Minus, Plus, Users } from 'lucide-react';
import { Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface ServingScalerProps {
  currentServings: number;
  baseServings: number;
  onChangeServings: (newServings: number) => void;
  locale: Locale;
}

export const ServingScaler: React.FC<ServingScalerProps> = ({
  currentServings,
  baseServings,
  onChangeServings,
  locale,
}) => {
  const t = getT(locale);

  return (
    <div className="flex items-center justify-between p-3.5 bg-cream-50 dark:bg-stone-800/60 rounded-xl border border-stone-200 dark:border-stone-700 mb-6">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-sage-700 dark:text-sage-400" />
        <div>
          <span className="text-xs font-bold text-stone-900 dark:text-white">
            {t('servings')}:
          </span>
          <span className="text-xs text-stone-500 ml-1.5">
            ({t('recipeBaseServing')}: {baseServings})
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => onChangeServings(Math.max(1, currentServings - 1))}
          disabled={currentServings <= 1}
          className="w-8 h-8 rounded-lg bg-white dark:bg-stone-700 border border-stone-300 dark:border-stone-600 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-600 disabled:opacity-40 transition shadow-sm"
          aria-label={t('recipeDecreaseServing')}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <span className="w-8 text-center font-bold text-base text-stone-900 dark:text-white">
          {currentServings}
        </span>

        <button
          onClick={() => onChangeServings(currentServings + 1)}
          disabled={currentServings >= 20}
          className="w-8 h-8 rounded-lg bg-white dark:bg-stone-700 border border-stone-300 dark:border-stone-600 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-600 disabled:opacity-40 transition shadow-sm"
          aria-label={t('recipeIncreaseServing')}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
