import React, { useState } from 'react';
import { Heart, Search } from 'lucide-react';
import { Locale, RecipeCardDto } from '@recipe-finder/contracts';
import { RecipeCard } from '../components/RecipeCard.js';
import { getT } from '../lib/i18n.js';

interface FavoritesPageProps {
  favorites: RecipeCardDto[];
  onSelectRecipe: (id: string) => void;
  onRemoveFavorite: (id: string) => void;
  locale: Locale;
}

export const FavoritesPage: React.FC<FavoritesPageProps> = ({
  favorites,
  onSelectRecipe,
  onRemoveFavorite,
  locale,
}) => {
  const t = getT(locale);
  const [search, setSearch] = useState('');

  const filtered = favorites.filter((recipe) => {
    const title =
      locale === Locale.UZ
        ? recipe.titleUz
        : locale === Locale.RU
        ? recipe.titleRu
        : recipe.titleEn;
    return title.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <Heart className="w-6 h-6 fill-culinary-terracotta text-culinary-terracotta" />
            <span>{t('navFavorites')}</span>
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Siz saqlagan barcha sevimli taomlar ro'yxati
          </p>
        </div>

        {favorites.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Sevimlilar ichidan qidirish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
            />
          </div>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="py-20 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-6">
          <Heart className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200 mb-1">
            Sevimli retseptlar ro'yxati bo'sh
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Retsept kartalaridagi yurakcha tugmasini bosib, yoqtirgan taomlaringizni shu yerda saqlab qo'yishingiz mumkin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={{ ...recipe, isFavorited: true }}
              onSelect={onSelectRecipe}
              onToggleFavorite={onRemoveFavorite}
              locale={locale}
            />
          ))}
        </div>
      )}
    </div>
  );
};
