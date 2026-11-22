import React from 'react';
import { Sparkles, ArrowRight, ChefHat, Heart, Utensils } from 'lucide-react';
import { CuisineType, Locale, RecipeCardDto } from '@recipe-finder/contracts';
import { RecipeCard } from '../components/RecipeCard.js';
import { getT } from '../lib/i18n.js';

interface HomePageProps {
  onGoToSearch: () => void;
  onSelectRecipe: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  recipes: RecipeCardDto[];
  locale: Locale;
}

export const HomePage: React.FC<HomePageProps> = ({
  onGoToSearch,
  onSelectRecipe,
  onToggleFavorite,
  recipes,
  locale,
}) => {
  const t = getT(locale);

  const uzbekRecipes = recipes.filter((r) => r.cuisine === CuisineType.UZBEK);
  const internationalRecipes = recipes.filter((r) => r.cuisine === CuisineType.INTERNATIONAL);

  return (
    <div className="space-y-10 pb-12">
      {/* Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-sage-800 to-emerald-900 text-white p-6 md:p-12 shadow-lg overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-culinary-amber text-xs font-bold tracking-wide uppercase mb-4 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Recipe Finder AI</span>
          </span>
          <h1 className="text-2xl md:text-4xl font-extrabold leading-tight mb-3">
            {t('welcomeTitle')}
          </h1>
          <p className="text-stone-200 text-sm md:text-base leading-relaxed mb-6">
            {t('welcomeSub')}
          </p>

          <button
            onClick={onGoToSearch}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-culinary-amber hover:bg-culinary-gold text-stone-950 font-bold text-sm shadow-md transition transform active:scale-95"
          >
            <span>{t('quickStartBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Decorative Graphic Element */}
        <div className="absolute -right-8 -bottom-10 opacity-15 text-[180px] pointer-events-none select-none">
          🥘
        </div>
      </div>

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
            <button
              onClick={onGoToSearch}
              className="text-xs font-semibold text-sage-700 hover:text-sage-800 flex items-center gap-1"
            >
              <span>Barchasi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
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
            <button
              onClick={onGoToSearch}
              className="text-xs font-semibold text-sage-700 hover:text-sage-800 flex items-center gap-1"
            >
              <span>Barchasi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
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
        </section>
      )}
    </div>
  );
};
