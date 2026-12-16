import React, { useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Heart,
  Search,
  X,
  Clock,
  ChefHat,
  Star,
  Sparkles,
  UtensilsCrossed,
  ArrowRight,
} from 'lucide-react';
import { CuisineType, Difficulty, Locale, RecipeCardDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface FavoritesPageProps {
  favorites: RecipeCardDto[];
  onSelectRecipe: (id: string) => void;
  onRemoveFavorite: (id: string) => void;
  onBrowseRecipes?: () => void;
  locale: Locale;
}

type FavSort = 'RATING' | 'TIME' | 'TITLE';

function getRecipeTitle(recipe: RecipeCardDto, locale: Locale): string {
  if (locale === Locale.UZ) return recipe.titleUz;
  if (locale === Locale.RU) return recipe.titleRu;
  return recipe.titleEn;
}

function getRecipeDesc(recipe: RecipeCardDto, locale: Locale): string | undefined {
  if (locale === Locale.UZ) return recipe.descriptionUz;
  if (locale === Locale.RU) return recipe.descriptionRu;
  return recipe.descriptionEn;
}

function getCuisineLabel(cuisine: CuisineType, locale: Locale): string {
  if (cuisine === CuisineType.UZBEK) {
    return locale === Locale.UZ ? "O'zbek" : locale === Locale.RU ? 'Узбекская' : 'Uzbek';
  }
  return locale === Locale.UZ ? 'Xalqaro' : locale === Locale.RU ? 'Мировая' : 'Global';
}

function getDifficultyLabel(difficulty: Difficulty, locale: Locale): string {
  if (difficulty === Difficulty.EASY) {
    return locale === Locale.UZ ? 'Oson' : locale === Locale.RU ? 'Легко' : 'Easy';
  }
  if (difficulty === Difficulty.HARD) {
    return locale === Locale.UZ ? 'Murakkab' : locale === Locale.RU ? 'Сложно' : 'Hard';
  }
  return locale === Locale.UZ ? "O'rtacha" : locale === Locale.RU ? 'Средне' : 'Medium';
}

export const FavoritesPage: React.FC<FavoritesPageProps> = ({
  favorites,
  onSelectRecipe,
  onRemoveFavorite,
  onBrowseRecipes,
  locale,
}) => {
  const t = getT(locale);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const [search, setSearch] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState<'ALL' | CuisineType>('ALL');
  const [sortBy, setSortBy] = useState<FavSort>('RATING');

  const uzbekCount = useMemo(
    () => favorites.filter((r) => r.cuisine === CuisineType.UZBEK).length,
    [favorites],
  );
  const intlCount = useMemo(
    () => favorites.filter((r) => r.cuisine === CuisineType.INTERNATIONAL).length,
    [favorites],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = favorites.filter((recipe) => {
      if (cuisineFilter !== 'ALL' && recipe.cuisine !== cuisineFilter) return false;
      if (q) {
        const title = getRecipeTitle(recipe, locale).toLowerCase();
        const desc = (getRecipeDesc(recipe, locale) || '').toLowerCase();
        return title.includes(q) || desc.includes(q);
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'TIME') return a.totalTimeMinutes - b.totalTimeMinutes;
      if (sortBy === 'TITLE') {
        return getRecipeTitle(a, locale).localeCompare(getRecipeTitle(b, locale));
      }
      return (b.averageRating || 0) - (a.averageRating || 0);
    });
  }, [favorites, cuisineFilter, search, sortBy, locale]);

  // GSAP Page Entrance Choreography
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.fav-hero-reveal', {
          y: 18,
          opacity: 0,
          duration: 0.52,
          clearProps: 'transform,opacity',
        })
          .from(
            '.fav-stat-pill',
            {
              y: 10,
              opacity: 0,
              duration: 0.34,
              stagger: 0.05,
              clearProps: 'transform,opacity',
            },
            '-=0.3',
          )
          .from(
            '.fav-toolbar-reveal',
            {
              y: 12,
              opacity: 0,
              duration: 0.36,
              clearProps: 'transform,opacity',
            },
            '-=0.22',
          );
      });
    },
    { scope: rootRef },
  );

  // GSAP Cards Cascade whenever filter / sort / list updates
  const cardsSignature = useMemo(
    () => `${cuisineFilter}:${sortBy}:${filtered.map((r) => r.id).join(',')}`,
    [cuisineFilter, sortBy, filtered],
  );

  useGSAP(
    () => {
      if (!gridRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.fav-card-item', {
          y: 16,
          opacity: 0,
          duration: 0.4,
          stagger: 0.04,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      });
    },
    { scope: gridRef, dependencies: [cardsSignature] },
  );

  const handleCardPointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const copy = {
    eyebrow:
      locale === Locale.UZ
        ? 'Saqlangan sara kolleksiya'
        : locale === Locale.RU
        ? 'Избранная коллекция'
        : 'Curated Saved Collection',
    subtitle:
      locale === Locale.UZ
        ? 'Siz yoqtirgan barcha sara taomlar — istalgan payt bir bosishda pishirishga tayyor.'
        : locale === Locale.RU
        ? 'Все ваши любимые блюда — готовы к приготовлению в один клик.'
        : 'All your favorite recipes saved in one place — ready whenever you cook.',
    statTotal: locale === Locale.UZ ? 'Jami' : locale === Locale.RU ? 'Всего' : 'Saved',
    statUzbek: locale === Locale.UZ ? "O'zbek" : locale === Locale.RU ? 'Узбек.' : 'Uzbek',
    statIntl: locale === Locale.UZ ? 'Xalqaro' : locale === Locale.RU ? 'Миров.' : 'Global',
    tabAll: locale === Locale.UZ ? 'Barchasi' : locale === Locale.RU ? 'Все' : 'All',
    tabUzbek:
      locale === Locale.UZ ? "O'zbek taomlari" : locale === Locale.RU ? 'Узбекская' : 'Uzbek',
    tabIntl:
      locale === Locale.UZ ? 'Xalqaro' : locale === Locale.RU ? 'Мировая' : 'International',
    sortRating:
      locale === Locale.UZ ? '★ Reyting' : locale === Locale.RU ? '★ Рейтинг' : '★ Rating',
    sortTime:
      locale === Locale.UZ ? '⏱ Eng tez' : locale === Locale.RU ? '⏱ Быстрее' : '⏱ Fastest',
    sortTitle:
      locale === Locale.UZ ? 'A–Z nomi' : locale === Locale.RU ? 'А–Я имя' : 'A–Z name',
    searchPlaceholder:
      locale === Locale.UZ
        ? 'Sevimlilar ichidan qidirish...'
        : locale === Locale.RU
        ? 'Поиск в избранном...'
        : 'Search favorites...',
    timeUnit: locale === Locale.UZ ? 'daq' : locale === Locale.RU ? 'мин' : 'min',
    emptyTitle:
      locale === Locale.UZ
        ? "Sevimli retseptlar ro'yxati bo'sh"
        : locale === Locale.RU
        ? 'Список избранного пока пуст'
        : 'No favorite recipes yet',
    emptySub:
      locale === Locale.UZ
        ? "Retsept kartalaridagi yurakcha tugmasini bosib, yoqtirgan taomlaringizni shu yerda saqlab qo'yishingiz mumkin."
        : locale === Locale.RU
        ? 'Нажмите на сердечко на любой карточке рецепта, чтобы сохранить его здесь.'
        : 'Tap the heart icon on any recipe card to save your favorite dishes here.',
    browseCta:
      locale === Locale.UZ
        ? "Taomlarni ko'rish"
        : locale === Locale.RU
        ? 'Смотреть рецепты'
        : 'Explore recipes',
    noFilterResults:
      locale === Locale.UZ
        ? "Tanlangan filtr bo'yicha sevimli taom topilmadi."
        : locale === Locale.RU
        ? 'По вашему фильтру избранных блюд не найдено.'
        : 'No saved recipes match this filter.',
    resetFilter:
      locale === Locale.UZ
        ? 'Filtrni tozalash'
        : locale === Locale.RU
        ? 'Сбросить фильтр'
        : 'Reset filters',
  };

  return (
    <div ref={rootRef} className="relative -mt-1 md:-mt-3 pb-24">
      {/* SOFT BOTANICAL MESH BACKDROP */}
      <div className="search-ambient-bg" aria-hidden="true">
        <div className="search-ambient-orb search-orb-1" />
        <div className="search-ambient-orb search-orb-2" />
        <div className="search-ambient-orb search-orb-3" />
      </div>

      <div className="relative z-10 space-y-6">
        {/* ============================================================
             1. EDITORIAL NUTRI EMERALD + ROSE HEART GRADIENT HERO
             ============================================================ */}
        <section className="fav-hero-reveal favorites-hero rounded-[28px] px-6 py-7 sm:px-9 sm:py-8 text-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-[#C5F36A]">
                <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                <span>{copy.eyebrow}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] leading-tight text-white">
                {t('navFavorites')}
              </h1>
              <p className="text-xs sm:text-sm text-[#E5F7EC]/90 leading-relaxed">
                {copy.subtitle}
              </p>
            </div>

            {/* Right: Compact Frosted Translucent KPI Pills */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="fav-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[76px]">
                <div className="text-lg font-bold tabular-nums leading-none text-white flex items-center justify-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                  <span>{favorites.length}</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statTotal}
                </div>
              </div>

              <div className="fav-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[76px]">
                <div className="text-lg font-bold tabular-nums leading-none text-[#C5F36A]">
                  {uzbekCount}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statUzbek}
                </div>
              </div>

              <div className="fav-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[76px]">
                <div className="text-lg font-bold tabular-nums leading-none text-emerald-200">
                  {intlCount}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statIntl}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
             2. FROSTED APPLE LIQUID GLASS FILTER, SORT & SEARCH BAR
             ============================================================ */}
        {favorites.length > 0 && (
          <div className="fav-toolbar-reveal liquid-glass-strong rounded-[22px] p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            {/* Cuisine Segmented Filter Pills */}
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none p-0.5">
              {(
                [
                  { key: 'ALL', label: copy.tabAll, count: favorites.length },
                  { key: CuisineType.UZBEK, label: copy.tabUzbek, count: uzbekCount },
                  { key: CuisineType.INTERNATIONAL, label: copy.tabIntl, count: intlCount },
                ] as const
              ).map((seg) => {
                const active = cuisineFilter === seg.key;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => setCuisineFilter(seg.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition active:scale-95 shrink-0 ${
                      active ? 'pill-nutri-active' : 'hover:bg-emerald-500/10'
                    }`}
                    style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
                  >
                    <span>{seg.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-950/10 dark:bg-emerald-300/15'
                      }`}
                    >
                      {seg.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Sort + Search Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FavSort)}
                className="liquid-glass-subtle rounded-full px-3 py-2 text-xs font-semibold focus:outline-none cursor-pointer shrink-0"
                style={{ color: 'var(--lg-ink-primary)' }}
                aria-label="Sort favorites"
              >
                <option value="RATING" className="bg-white dark:bg-[#0f2119]">
                  {copy.sortRating}
                </option>
                <option value="TIME" className="bg-white dark:bg-[#0f2119]">
                  {copy.sortTime}
                </option>
                <option value="TITLE" className="bg-white dark:bg-[#0f2119]">
                  {copy.sortTitle}
                </option>
              </select>

              <label className="flex-1 md:w-64 rounded-full px-3.5 py-2 flex items-center gap-2 bg-gradient-to-b from-white/95 to-emerald-50/70 dark:from-[#152E24]/95 dark:to-[#0F231B]/90 border border-emerald-950/10 dark:border-emerald-300/20 focus-within:ring-2 focus-within:ring-emerald-500/40 transition cursor-text">
                <Search className="w-3.5 h-3.5 shrink-0 text-emerald-900/55 dark:text-emerald-200/70" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full min-w-0 bg-transparent text-xs text-emerald-950 dark:text-emerald-50 placeholder:text-emerald-900/50 dark:placeholder:text-emerald-200/55 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="w-4 h-4 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </label>
            </div>
          </div>
        )}

        {/* ============================================================
             3. 4-COLUMN EDITORIAL LIQUID GLASS CARDS OR EMPTY STATE
             ============================================================ */}
        <div ref={gridRef}>
          {favorites.length === 0 ? (
            <div className="fav-card-item liquid-glass rounded-[28px] py-16 px-6 text-center space-y-4">
              <div
                className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-white shadow-[0_14px_32px_-8px_rgba(244,63,94,0.38)]"
                style={{
                  background:
                    'linear-gradient(135deg, #064B38 0%, #0C9560 52%, #F43F5E 100%)',
                }}
              >
                <Heart className="w-7 h-7 fill-white/90" />
              </div>
              <div className="space-y-1">
                <h3
                  className="text-lg font-bold tracking-tight"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {copy.emptyTitle}
                </h3>
                <p
                  className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.emptySub}
                </p>
              </div>

              {onBrowseRecipes && (
                <button
                  type="button"
                  onClick={onBrowseRecipes}
                  className="btn-liquid-nutri rounded-full px-6 py-3 text-sm font-bold inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{copy.browseCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : filtered.length === 0 ? (
            <div className="fav-card-item liquid-glass rounded-[28px] py-14 px-6 text-center space-y-3">
              <p
                className="text-sm font-medium"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.noFilterResults}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCuisineFilter('ALL');
                }}
                className="btn-liquid-frosted rounded-full px-5 py-2 text-xs font-bold"
              >
                {copy.resetFilter}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filtered.map((recipe) => {
                const title = getRecipeTitle(recipe, locale);
                const desc = getRecipeDesc(recipe, locale);
                const cuisineLabel = getCuisineLabel(recipe.cuisine, locale);
                const diffLabel = getDifficultyLabel(recipe.difficulty, locale);

                return (
                  <article
                    key={recipe.id}
                    onMouseMove={handleCardPointerMove}
                    onClick={() => onSelectRecipe(recipe.id)}
                    className="fav-card-item dashboard-recipe-card liquid-glass rounded-[24px] flex flex-col cursor-pointer group"
                  >
                    {/* Edge-to-Edge Editorial Dish Photo */}
                    <div className="relative aspect-[1.52] w-full overflow-hidden bg-gradient-to-br from-[#064B38] via-[#0C7C52] to-[#35C978]">
                      {recipe.featuredImage ? (
                        <img
                          src={recipe.featuredImage}
                          alt={title}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <UtensilsCrossed className="w-9 h-9 text-white/75" />
                        </div>
                      )}

                      {/* Contrast Vignette */}
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15 pointer-events-none"
                        aria-hidden="true"
                      />

                      {/* Top-left Frosted Cuisine Badge */}
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-white text-[10.5px] font-semibold shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C5F36A]" />
                        <span>{cuisineLabel}</span>
                      </span>

                      {/* Bottom-left Rating Pill */}
                      {recipe.averageRating > 0 && (
                        <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold tabular-nums shadow-sm">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{recipe.averageRating.toFixed(1)}</span>
                        </span>
                      )}

                      {/* Top-right Glowing Heart Remove Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFavorite(recipe.id);
                        }}
                        className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 dark:bg-[#0D1F18]/90 backdrop-blur-md border border-white/60 dark:border-white/15 flex items-center justify-center shadow-md hover:scale-105 active:scale-90 transition"
                        aria-label={`Remove ${title} from favorites`}
                        aria-pressed={true}
                      >
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                      </button>
                    </div>

                    {/* Clean Card Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h3
                          className="text-[16px] font-bold tracking-[-0.02em] leading-snug line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors"
                          style={{ color: 'var(--lg-ink-primary)' }}
                        >
                          {title}
                        </h3>
                        {desc && (
                          <p
                            className="text-xs line-clamp-1 leading-relaxed"
                            style={{ color: 'var(--lg-ink-secondary)' }}
                          >
                            {desc}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-2 text-[12px] font-medium flex-wrap"
                        style={{ color: 'var(--lg-ink-muted)' }}
                      >
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle tabular-nums whitespace-nowrap">
                          <Clock className="w-3 h-3 opacity-80" />
                          <span>
                            {recipe.totalTimeMinutes} {copy.timeUnit}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle whitespace-nowrap">
                          <ChefHat className="w-3 h-3 opacity-80" />
                          <span>{diffLabel}</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
