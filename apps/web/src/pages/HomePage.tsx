import React, { useState, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  Sparkles,
  ArrowRight,
  Search,
  Camera,
  Loader2,
  Plus,
  Check,
  Clock,
  ChefHat,
  Heart,
  Star,
  UtensilsCrossed,
  Flame,
} from 'lucide-react';
import {
  CuisineType,
  DetectedIngredientItemDto,
  Difficulty,
  IngredientDto,
  Locale,
  RecipeCardDto,
} from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { api } from '../lib/api.js';
import { getIngredientVisual, sortIngredientsForGrid } from '../lib/ingredientVisuals.js';
import {
  MAX_SCAN_PHOTOS,
  ScannedPhotoItem,
  VisionScanModal,
} from '../components/VisionScanModal.js';

gsap.registerPlugin(ScrollTrigger);

interface HomePageProps {
  onGoToSearch: () => void;
  onGoToSearchAndFind?: () => void;
  onSelectRecipe: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  recipes: RecipeCardDto[];
  allIngredients?: IngredientDto[];
  popularIngredients?: IngredientDto[];
  selectedIngredientIds?: string[];
  onToggleIngredient?: (id: string) => void;
  favoriteIds?: Set<string>;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onDishSearchComplete?: () => void;
  locale: Locale;
}

const QUICK_DISH_CHIPS: Record<Locale, string[]> = {
  [Locale.UZ]: ['Osh', 'Somsa', 'Qozon kabob', 'Manti', "Sho'rva", 'Pasta'],
  [Locale.RU]: ['Плов', 'Самса', 'Манты', 'Шурпа', 'Паста'],
  [Locale.EN]: ['Palov', 'Somsa', 'Manti', 'Shurpa', 'Pasta'],
};

function getRecipeTitle(recipe: RecipeCardDto, locale: Locale): string {
  if (locale === Locale.UZ) return recipe.titleUz;
  if (locale === Locale.RU) return recipe.titleRu;
  return recipe.titleEn;
}

function getCuisineBadgeLabel(cuisine: CuisineType, locale: Locale): string {
  if (cuisine === CuisineType.UZBEK) {
    return locale === Locale.UZ ? "O'zbek" : locale === Locale.RU ? 'Узбекская' : 'Uzbek';
  }
  return locale === Locale.UZ ? 'Xalqaro' : locale === Locale.RU ? 'Мировая' : 'Global';
}

function getDifficultyLabel(difficulty: Difficulty, locale: Locale): string {
  if (difficulty === Difficulty.EASY) {
    return locale === Locale.UZ ? 'Oson' : locale === Locale.RU ? 'Легко' : 'Easy';
  }
  if (difficulty === Difficulty.MEDIUM) {
    return locale === Locale.UZ ? "O'rtacha" : locale === Locale.RU ? 'Средне' : 'Medium';
  }
  return locale === Locale.UZ ? 'Murakkab' : locale === Locale.RU ? 'Сложно' : 'Hard';
}

const DashboardRecipeCard: React.FC<{
  recipe: RecipeCardDto;
  locale: Locale;
  onSelect: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
}> = ({ recipe, locale, onSelect, onToggleFavorite }) => {
  const title = getRecipeTitle(recipe, locale);
  const timeUnit = locale === Locale.UZ ? 'daq' : locale === Locale.RU ? 'мин' : 'min';
  const difficultyLabel = getDifficultyLabel(recipe.difficulty, locale);
  const cuisineLabel = getCuisineBadgeLabel(recipe.cuisine, locale);

  const handlePointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <article
      onMouseMove={handlePointerMove}
      onClick={() => onSelect(recipe.id)}
      className="dash-recipe-card dashboard-recipe-card liquid-glass rounded-[24px] flex flex-col cursor-pointer group"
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

        {/* Photographic Vignette for High-Contrast Badges */}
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

        {/* Top-right Circular Frosted Favorite Heart */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(recipe.id);
            }}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 dark:bg-[#0D1F18]/90 backdrop-blur-md border border-white/60 dark:border-white/15 flex items-center justify-center shadow-md hover:scale-105 active:scale-90 transition"
            aria-label={`Favorite ${title}`}
            aria-pressed={Boolean(recipe.isFavorited)}
          >
            <Heart
              className={`w-4 h-4 transition ${
                recipe.isFavorited
                  ? 'fill-red-500 text-red-500'
                  : 'text-emerald-950/75 dark:text-emerald-100/80 hover:text-red-500'
              }`}
            />
          </button>
        )}
      </div>

      {/* Clean Editorial Caption */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <h3
          className="text-[16px] font-bold tracking-[-0.02em] leading-snug line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors"
          style={{ color: 'var(--lg-ink-primary)' }}
        >
          {title}
        </h3>

        <div
          className="flex items-center gap-2 text-[12px] font-medium flex-wrap"
          style={{ color: 'var(--lg-ink-muted)' }}
        >
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle tabular-nums whitespace-nowrap">
            <Clock className="w-3 h-3 opacity-80" />
            <span>
              {recipe.totalTimeMinutes} {timeUnit}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle whitespace-nowrap">
            <ChefHat className="w-3 h-3 opacity-80" />
            <span>{difficultyLabel}</span>
          </span>
        </div>
      </div>
    </article>
  );
};

export const HomePage: React.FC<HomePageProps> = ({
  onGoToSearch,
  onGoToSearchAndFind,
  onSelectRecipe,
  onToggleFavorite,
  recipes,
  allIngredients = [],
  popularIngredients = [],
  selectedIngredientIds = [],
  onToggleIngredient,
  favoriteIds,
  searchQuery,
  onSearchQueryChange,
  onDishSearchComplete,
  locale,
}) => {
  const t = getT(locale);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const quickGridRef = useRef<HTMLDivElement | null>(null);
  const floatingBarRef = useRef<HTMLDivElement | null>(null);
  const quickRevealedRef = useRef(false);
  const cuisineRevealedRef = useRef(false);

  const [searchResults, setSearchResults] = useState<RecipeCardDto[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Per-cuisine paginated lists (initial 8 = 2 full 4-column editorial rows, then +10 per click)
  const INITIAL_PER_CUISINE = 8;
  const LOAD_MORE_STEP = 10;

  const [uzbekList, setUzbekList] = useState<RecipeCardDto[]>([]);
  const [uzbekHasMore, setUzbekHasMore] = useState(false);
  const [uzbekLoadingMore, setUzbekLoadingMore] = useState(false);

  const [intlList, setIntlList] = useState<RecipeCardDto[]>([]);
  const [intlHasMore, setIntlHasMore] = useState(false);
  const [intlLoadingMore, setIntlLoadingMore] = useState(false);

  // Real YOLO11m Vision Scan Modal directly accessible from the Hero Banner!
  const [visionModalOpen, setVisionModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanPhotos, setScanPhotos] = useState<ScannedPhotoItem[]>([]);
  const [scanLimitWarning, setScanLimitWarning] = useState(false);
  const scanPhotosRef = useRef<ScannedPhotoItem[]>([]);
  scanPhotosRef.current = scanPhotos;

  useEffect(() => {
    return () => {
      for (const item of scanPhotosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitialSections = async () => {
      try {
        const [uzRes, intlRes] = await Promise.all([
          api.listRecipesByCuisine(CuisineType.UZBEK, INITIAL_PER_CUISINE + 1, 0),
          api.listRecipesByCuisine(CuisineType.INTERNATIONAL, INITIAL_PER_CUISINE + 1, 0),
        ]);
        if (cancelled) return;
        setUzbekList(uzRes.slice(0, INITIAL_PER_CUISINE));
        setUzbekHasMore(uzRes.length > INITIAL_PER_CUISINE);
        setIntlList(intlRes.slice(0, INITIAL_PER_CUISINE));
        setIntlHasMore(intlRes.length > INITIAL_PER_CUISINE);
      } catch (err) {
        console.error('Home sections load error:', err);
      }
    };

    loadInitialSections();
    return () => {
      cancelled = true;
    };
  }, []);

  // 1. Hero + Quick-Dish Ribbon Entrance (runs ONCE on mount — never flashes on async fetches)
  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.dash-hero-reveal', {
          y: 20,
          opacity: 0,
          duration: 0.78,
          clearProps: 'transform,opacity',
        }).from(
          '.dash-ribbon-reveal',
          {
            y: 14,
            opacity: 0,
            duration: 0.62,
            clearProps: 'transform,opacity',
          },
          '-=0.45',
        );
      });
    },
    { scope: rootRef },
  );

  // 2. Slow, Silky Apple Cascade for the 8 "Tezkor tanlash" Ingredient Cards (runs strictly ONCE)
  const hasQuickIngredients = allIngredients.length > 0 || popularIngredients.length > 0;
  useGSAP(
    () => {
      if (!hasQuickIngredients || quickRevealedRef.current || !quickGridRef.current) return;
      quickRevealedRef.current = true;

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const cards = quickGridRef.current?.querySelectorAll('.dash-quick-card');
        const medallions = quickGridRef.current?.querySelectorAll('.dash-quick-medallion');
        if (!cards || cards.length === 0) return;

        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.fromTo(
          cards,
          { y: 26, scale: 0.94, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.84,
            stagger: { each: 0.08, from: 'start' },
            clearProps: 'transform,opacity',
          },
        );
        if (medallions && medallions.length > 0) {
          tl.fromTo(
            medallions,
            { scale: 0.84 },
            {
              scale: 1,
              duration: 0.86,
              stagger: { each: 0.08, from: 'start' },
              ease: 'power2.out',
              clearProps: 'transform',
            },
            0.06,
          );
        }
      });
    },
    { scope: quickGridRef, dependencies: [hasQuickIngredients] },
  );

  // 3. Smooth ScrollTrigger Reveal for Uzbek & International Recipe Sections (isolated from Hero/Quick)
  const hasCuisineRecipes = uzbekList.length > 0 || intlList.length > 0;
  useGSAP(
    () => {
      if (!hasCuisineRecipes || cuisineRevealedRef.current) return;
      cuisineRevealedRef.current = true;

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.dash-cuisine-section').forEach((section) => {
          const cards = section.querySelectorAll('.dash-recipe-card');
          if (!cards.length) return;
          gsap.fromTo(
            cards,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.74,
              stagger: 0.06,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: section,
                start: 'top 88%',
                once: true,
              },
            },
          );
        });
      });
    },
    { scope: rootRef, dependencies: [hasCuisineRecipes] },
  );

  // Smooth Apple entrance for floating selected-ingredients pill bar
  useEffect(() => {
    if (!floatingBarRef.current || selectedIngredientIds.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      floatingBarRef.current,
      { y: 20, opacity: 0, scale: 0.96 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.36,
        ease: 'back.out(1.6)',
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      },
    );
  }, [selectedIngredientIds.length > 0]);

  const pulseQuickCard = contextSafe((cardEl: HTMLElement | null) => {
    if (!cardEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      cardEl,
      { scale: 0.94 },
      {
        scale: 1,
        duration: 0.34,
        ease: 'back.out(2.2)',
        overwrite: 'auto',
        clearProps: 'transform',
      },
    );
  });

  // Top 8 Studio-Photo Quick-Pick Ingredients from real PostgreSQL catalog
  const selectedSet = useMemo(() => new Set(selectedIngredientIds), [selectedIngredientIds]);
  const popularIdSet = useMemo(
    () => new Set(popularIngredients.map((p) => p.id)),
    [popularIngredients],
  );
  const quickIngredients = useMemo(() => {
    const source = allIngredients.length > 0 ? allIngredients : popularIngredients;
    return sortIngredientsForGrid(source, popularIdSet).slice(0, 8);
  }, [allIngredients, popularIngredients, popularIdSet]);

  // Vision AI modal handlers
  const combinedDetections = useMemo(() => {
    const byId = new Map<string, DetectedIngredientItemDto>();
    for (const photo of scanPhotos) {
      for (const det of photo.detections) {
        const existing = byId.get(det.ingredient.id);
        if (!existing || det.confidence > existing.confidence) {
          byId.set(det.ingredient.id, det);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) => b.confidence - a.confidence);
  }, [scanPhotos]);

  const handleFilesPicked = async (fileList: File[]) => {
    if (fileList.length === 0) return;

    const remainingSlots = MAX_SCAN_PHOTOS - scanPhotos.length;
    const shouldReplace = remainingSlots <= 0;
    if (shouldReplace) {
      for (const item of scanPhotos) URL.revokeObjectURL(item.previewUrl);
    }

    const allowedCount = shouldReplace ? MAX_SCAN_PHOTOS : remainingSlots;
    const filesToProcess = fileList.slice(0, allowedCount);
    setScanLimitWarning(fileList.length > allowedCount);

    const newItems: ScannedPhotoItem[] = filesToProcess.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      previewUrl: URL.createObjectURL(file),
      status: 'scanning',
      detections: [],
    }));

    setScanPhotos((prev) => (shouldReplace ? newItems : [...prev, ...newItems]));
    setIsScanning(true);

    const currentlySelected = new Set(selectedIngredientIds);

    try {
      for (let i = 0; i < filesToProcess.length; i++) {
        const file = filesToProcess[i];
        const itemId = newItems[i].id;
        try {
          const res = await api.detectIngredientsFromImage(file);
          setScanPhotos((prev) =>
            prev.map((p) =>
              p.id === itemId
                ? {
                    ...p,
                    status: 'done',
                    detections: res.detectedIngredients,
                    inferenceMs: res.inferenceMs,
                    modelName: res.modelName,
                  }
                : p,
            ),
          );
          for (const det of res.detectedIngredients) {
            if (!currentlySelected.has(det.ingredient.id)) {
              currentlySelected.add(det.ingredient.id);
              onToggleIngredient?.(det.ingredient.id);
            }
          }
        } catch (err: any) {
          setScanPhotos((prev) =>
            prev.map((p) =>
              p.id === itemId
                ? { ...p, status: 'error', error: err?.message || t('scanError') }
                : p,
            ),
          );
        }
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleRemoveScanPhoto = (photoId: string) => {
    setScanPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleClearScan = () => {
    for (const item of scanPhotos) URL.revokeObjectURL(item.previewUrl);
    setScanPhotos([]);
    setScanLimitWarning(false);
  };

  const handleLoadMoreUzbek = async () => {
    if (uzbekLoadingMore) return;
    try {
      setUzbekLoadingMore(true);
      const next = await api.listRecipesByCuisine(
        CuisineType.UZBEK,
        LOAD_MORE_STEP + 1,
        uzbekList.length,
      );
      const pageItems = next.slice(0, LOAD_MORE_STEP);
      setUzbekList((prev) => {
        const existing = new Set(prev.map((r) => r.id));
        return [...prev, ...pageItems.filter((r) => !existing.has(r.id))];
      });
      setUzbekHasMore(next.length > LOAD_MORE_STEP);
    } catch (err) {
      console.error('Load more Uzbek recipes error:', err);
    } finally {
      setUzbekLoadingMore(false);
    }
  };

  const handleLoadMoreIntl = async () => {
    if (intlLoadingMore) return;
    try {
      setIntlLoadingMore(true);
      const next = await api.listRecipesByCuisine(
        CuisineType.INTERNATIONAL,
        LOAD_MORE_STEP + 1,
        intlList.length,
      );
      const pageItems = next.slice(0, LOAD_MORE_STEP);
      setIntlList((prev) => {
        const existing = new Set(prev.map((r) => r.id));
        return [...prev, ...pageItems.filter((r) => !existing.has(r.id))];
      });
      setIntlHasMore(next.length > LOAD_MORE_STEP);
    } catch (err) {
      console.error('Load more International recipes error:', err);
    } finally {
      setIntlLoadingMore(false);
    }
  };

  const trimmedQuery = searchQuery.trim();

  useEffect(() => {
    if (!trimmedQuery) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await api.searchRecipesByName(trimmedQuery);
        if (!cancelled) {
          setSearchResults(res);
          if (trimmedQuery.length >= 2) {
            onDishSearchComplete?.();
          }
        }
      } catch (err) {
        console.error('Dish search error:', err);
        if (!cancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 340);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  const syncFav = (list: RecipeCardDto[]) =>
    favoriteIds ? list.map((r) => ({ ...r, isFavorited: favoriteIds.has(r.id) })) : list;

  const syncedSearchResults = syncFav(searchResults);

  const uzbekRecipes = syncFav(
    uzbekList.length > 0 ? uzbekList : recipes.filter((r) => r.cuisine === CuisineType.UZBEK),
  );
  const internationalRecipes = syncFav(
    intlList.length > 0 ? intlList : recipes.filter((r) => r.cuisine === CuisineType.INTERNATIONAL),
  );

  const handleCardPointerMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const getIngName = (ing: IngredientDto) => {
    if (locale === Locale.UZ) return ing.nameUz;
    if (locale === Locale.RU) return ing.nameRu;
    return ing.nameEn;
  };

  const copy = {
    heroEyebrow:
      locale === Locale.UZ
        ? 'Nutri AI • 100% Offline Oshpaz'
        : locale === Locale.RU
        ? 'Nutri AI • 100% Офлайн Шеф'
        : 'Nutri AI • 100% Offline Chef',
    heroTitle:
      locale === Locale.UZ
        ? 'Bugun nima pishiramiz?'
        : locale === Locale.RU
        ? 'Что приготовим сегодня?'
        : 'What shall we cook today?',
    heroSub:
      locale === Locale.UZ
        ? 'Masalliqlarni tanlang yoki suratini yuklang. Sizga mos taomlarni topamiz.'
        : locale === Locale.RU
        ? 'Выберите ингредиенты или загрузите фото — подберём идеальные рецепты.'
        : 'Pick your ingredients or snap a photo — we will match the best dishes.',
    heroPrimary:
      locale === Locale.UZ
        ? 'Masalliq tanlash'
        : locale === Locale.RU
        ? 'Выбрать продукты'
        : 'Pick ingredients',
    heroVision:
      locale === Locale.UZ
        ? 'Rasmdan aniqlash'
        : locale === Locale.RU
        ? 'По фото'
        : 'Scan from photo',
    quickDishLabel:
      locale === Locale.UZ
        ? 'Ommabop taomlar:'
        : locale === Locale.RU
        ? 'Популярные блюда:'
        : 'Trending dishes:',
    quickTitle:
      locale === Locale.UZ
        ? 'Tezkor tanlash'
        : locale === Locale.RU
        ? 'Быстрый выбор'
        : 'Quick pick',
    selectedBadge:
      locale === Locale.UZ ? 'tanlandi' : locale === Locale.RU ? 'выбрано' : 'selected',
    allIngredientsLink:
      locale === Locale.UZ
        ? 'Barcha masalliqlar'
        : locale === Locale.RU
        ? 'Все ингредиенты'
        : 'All ingredients',
    seeAll:
      locale === Locale.UZ
        ? "Barchasini ko'rish"
        : locale === Locale.RU
        ? 'Смотреть все'
        : 'See all',
    loadMore:
      locale === Locale.UZ
        ? 'Yana 10 ta ovqat chiqarish'
        : locale === Locale.RU
        ? 'Показать ещё 10 блюд'
        : 'Show 10 more dishes',
    loadingMore:
      locale === Locale.UZ ? 'Yuklanmoqda...' : locale === Locale.RU ? 'Загрузка...' : 'Loading...',
    floatingSuffix:
      locale === Locale.UZ
        ? 'ta masalliq · Taomlarni topish'
        : locale === Locale.RU
        ? 'ингр. · Найти рецепты'
        : 'items · Find recipes',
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
        {/* LIVE DISH SEARCH RESULTS VIEW (triggered via Header '/' search bar or Quick Dish Chips) */}
        {trimmedQuery ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  className="text-xl sm:text-2xl font-bold tracking-[-0.03em]"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {locale === Locale.UZ
                    ? `"${trimmedQuery}" bo'yicha natijalar`
                    : locale === Locale.RU
                    ? `Результаты по "${trimmedQuery}"`
                    : `Results for "${trimmedQuery}"`}
                  <span
                    className="ml-2 text-sm font-bold px-2.5 py-0.5 rounded-full tabular-nums align-middle"
                    style={{
                      background: 'var(--lg-badge-soft-bg)',
                      color: 'var(--lg-badge-soft-ink)',
                    }}
                  >
                    {syncedSearchResults.length}
                  </span>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="text-xs sm:text-sm font-semibold hover:underline"
                style={{ color: 'var(--color-secondary)' }}
              >
                {locale === Locale.UZ ? 'Tozalash' : locale === Locale.RU ? 'Сбросить' : 'Clear'}
              </button>
            </div>

            {/* Quick Dish Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_DISH_CHIPS[locale].map((dish) => {
                const isActive = trimmedQuery.toLowerCase() === dish.toLowerCase();
                return (
                  <button
                    key={dish}
                    type="button"
                    onClick={() => onSearchQueryChange(isActive ? '' : dish)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 ${
                      isActive ? 'pill-nutri-active' : 'liquid-glass-subtle hover:opacity-85'
                    }`}
                    style={!isActive ? { color: 'var(--lg-ink-secondary)' } : undefined}
                  >
                    {dish}
                  </button>
                );
              })}
            </div>

            {isSearching ? (
              <div className="liquid-glass rounded-[26px] py-14 text-center flex flex-col items-center gap-2.5">
                <Loader2
                  className="w-7 h-7 animate-spin"
                  style={{ color: 'var(--color-secondary)' }}
                />
                <span className="text-xs font-semibold" style={{ color: 'var(--lg-ink-secondary)' }}>
                  {locale === Locale.UZ
                    ? 'Qidirilmoqda...'
                    : locale === Locale.RU
                    ? 'Поиск...'
                    : 'Searching...'}
                </span>
              </div>
            ) : syncedSearchResults.length === 0 ? (
              <div className="liquid-glass rounded-[26px] py-12 px-6 text-center space-y-3">
                <p className="text-base font-bold" style={{ color: 'var(--lg-ink-primary)' }}>
                  {locale === Locale.UZ
                    ? `"${trimmedQuery}" bo'yicha taom topilmadi`
                    : locale === Locale.RU
                    ? `Блюда по запросу "${trimmedQuery}" не найдены`
                    : `No dishes found for "${trimmedQuery}"`}
                </p>
                <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--lg-ink-secondary)' }}>
                  {locale === Locale.UZ
                    ? "Boshqa nom bilan sinab ko'ring yoki uyingizdagi masalliqlar bo'yicha qidiring."
                    : locale === Locale.RU
                    ? 'Попробуйте другое название или найдите рецепты по ингредиентам.'
                    : 'Try another dish name or search by the ingredients in your kitchen.'}
                </p>
                <button
                  type="button"
                  onClick={onGoToSearch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full btn-liquid-nutri text-xs font-bold"
                >
                  <span>{copy.heroPrimary}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {syncedSearchResults.map((recipe) => (
                  <DashboardRecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    locale={locale}
                    onSelect={onSelectRecipe}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* ============================================================
                 1. MONUMENTAL EDITORIAL HERO BANNER (Nutri Emerald + Plov)
                 ============================================================ */}
            <section className="dash-hero-reveal dashboard-hero rounded-[28px] px-6 py-7 sm:px-10 sm:py-10 lg:px-12 lg:py-11 text-white">
              <div className="relative z-10 max-w-xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-bold tracking-[0.12em] uppercase text-[#C5F36A]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{copy.heroEyebrow}</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-[-0.04em] leading-[1.08] text-white">
                  {copy.heroTitle}
                </h1>

                <p className="text-sm sm:text-[15.5px] text-[#E6F7EC]/90 leading-relaxed max-w-md">
                  {copy.heroSub}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onGoToSearch}
                    className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-white hover:bg-[#DCFCE7] text-[#054533] font-bold text-sm shadow-[0_12px_28px_-8px_rgba(0,0,0,0.35)] hover:-translate-y-0.5 active:scale-[0.97] transition"
                  >
                    <Search className="w-4 h-4 stroke-[2.4]" />
                    <span>{copy.heroPrimary}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVisionModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/35 backdrop-blur-md font-semibold text-sm hover:-translate-y-0.5 active:scale-[0.97] transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{copy.heroVision}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* ============================================================
                 1.5 FROSTED QUICK-DISH DISCOVERY RIBBON
                 ============================================================ */}
            <div className="dash-ribbon-reveal liquid-glass rounded-2xl px-4 py-2.5 flex items-center gap-2.5 overflow-x-auto scrollbar-none">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap"
                style={{ color: 'var(--color-secondary)' }}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{copy.quickDishLabel}</span>
              </span>
              <div className="flex items-center gap-1.5">
                {QUICK_DISH_CHIPS[locale].map((dish) => (
                  <button
                    key={dish}
                    type="button"
                    onClick={() => onSearchQueryChange(dish)}
                    className="px-3 py-1 rounded-full text-xs font-semibold liquid-glass-subtle hover:opacity-85 active:scale-95 transition whitespace-nowrap shrink-0"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    {dish}
                  </button>
                ))}
              </div>
            </div>

            {/* ============================================================
                 2. TEZKOR TANLASH — 8-COLUMN STUDIO INGREDIENT STRIP
                 ============================================================ */}
            {quickIngredients.length > 0 && (
              <section className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2
                      className="text-xl sm:text-[23px] font-bold tracking-[-0.03em]"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {copy.quickTitle}
                    </h2>
                    {selectedIngredientIds.length > 0 && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
                        style={{
                          background: 'var(--lg-badge-soft-bg)',
                          color: 'var(--lg-badge-soft-ink)',
                        }}
                      >
                        {selectedIngredientIds.length} {copy.selectedBadge}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onGoToSearch}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold hover:opacity-80 transition shrink-0"
                    style={{ color: 'var(--color-secondary)' }}
                  >
                    <span>{copy.allIngredientsLink}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div
                  ref={quickGridRef}
                  className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3.5"
                >
                  {quickIngredients.map((ing) => {
                    const isSelected = selectedSet.has(ing.id);
                    const visual = getIngredientVisual(ing);
                    const label = getIngName(ing);

                    return (
                      <button
                        key={ing.id}
                        type="button"
                        onMouseMove={handleCardPointerMove}
                        onClick={(e) => {
                          pulseQuickCard(e.currentTarget);
                          if (onToggleIngredient) {
                            onToggleIngredient(ing.id);
                          } else {
                            onGoToSearch();
                          }
                        }}
                        aria-pressed={isSelected}
                        className={`dash-quick-card ing-card liquid-glass ${
                          isSelected ? 'is-selected' : ''
                        } rounded-[22px] px-2.5 py-4 flex flex-col items-center justify-center gap-2.5 text-center group`}
                      >
                        <span
                          className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${
                            isSelected ? 'pill-nutri-active' : ''
                          }`}
                          style={
                            !isSelected
                              ? {
                                  background: 'var(--lg-badge-soft-bg)',
                                  color: 'var(--color-secondary)',
                                }
                              : undefined
                          }
                        >
                          {isSelected ? (
                            <Check className="w-3 h-3 stroke-[3]" />
                          ) : (
                            <Plus className="w-3 h-3 stroke-[2.6]" />
                          )}
                        </span>

                        <div className="dash-quick-medallion ing-photo-ring w-16 h-16 rounded-full p-2 flex items-center justify-center overflow-hidden ring-4 ring-emerald-500/15 dark:ring-emerald-300/15 shadow-[0_10px_22px_-8px_rgba(6,75,56,0.34)]">
                          {visual.imageUrl ? (
                            <img
                              src={visual.imageUrl}
                              alt={label}
                              loading="lazy"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-3xl leading-none" aria-hidden="true">
                              {visual.emoji}
                            </span>
                          )}
                        </div>

                        <span
                          className="text-[13px] font-semibold tracking-tight leading-tight line-clamp-1 w-full"
                          style={{
                            color: isSelected ? 'var(--color-primary)' : 'var(--lg-ink-primary)',
                          }}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ============================================================
                 3. O'ZBEK MILLIY TAOMLARI — 4-COLUMN EDITORIAL GRID
                 ============================================================ */}
            {uzbekRecipes.length > 0 && (
              <section className="dash-cuisine-section space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#064B38] to-[#72C94C] shadow-sm" />
                    <h2
                      className="text-xl sm:text-[23px] font-bold tracking-[-0.03em]"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {t('popularUzbekTitle')}
                    </h2>
                  </div>

                  {uzbekHasMore && (
                    <button
                      type="button"
                      onClick={handleLoadMoreUzbek}
                      disabled={uzbekLoadingMore}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold hover:opacity-80 transition disabled:opacity-50"
                      style={{ color: 'var(--color-secondary)' }}
                    >
                      <span>{uzbekLoadingMore ? copy.loadingMore : copy.seeAll}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {uzbekRecipes.map((recipe) => (
                    <DashboardRecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      locale={locale}
                      onSelect={onSelectRecipe}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))}
                </div>

                {uzbekHasMore && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={handleLoadMoreUzbek}
                      disabled={uzbekLoadingMore}
                      className="btn-liquid-frosted rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-55"
                    >
                      {uzbekLoadingMore ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{copy.loadingMore}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>{copy.loadMore}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* ============================================================
                 4. XALQARO OSHXONA — 4-COLUMN EDITORIAL GRID
                 ============================================================ */}
            {internationalRecipes.length > 0 && (
              <section className="dash-cuisine-section space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#0C9560] to-[#C5F36A] shadow-sm" />
                    <h2
                      className="text-xl sm:text-[23px] font-bold tracking-[-0.03em]"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {t('popularInternationalTitle')}
                    </h2>
                  </div>

                  {intlHasMore && (
                    <button
                      type="button"
                      onClick={handleLoadMoreIntl}
                      disabled={intlLoadingMore}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold hover:opacity-80 transition disabled:opacity-50"
                      style={{ color: 'var(--color-secondary)' }}
                    >
                      <span>{intlLoadingMore ? copy.loadingMore : copy.seeAll}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {internationalRecipes.map((recipe) => (
                    <DashboardRecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      locale={locale}
                      onSelect={onSelectRecipe}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))}
                </div>

                {intlHasMore && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={handleLoadMoreIntl}
                      disabled={intlLoadingMore}
                      className="btn-liquid-frosted rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-55"
                    >
                      {intlLoadingMore ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{copy.loadingMore}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>{copy.loadMore}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {/* FLOATING BOTTOM PILL BAR WHEN QUICK-PICK INGREDIENTS ARE SELECTED */}
      {selectedIngredientIds.length > 0 && !trimmedQuery && (
        <div
          ref={floatingBarRef}
          className="fixed bottom-[70px] md:bottom-6 left-1/2 -translate-x-1/2 md:translate-x-[calc(-50%+128px)] z-30"
        >
          <button
            type="button"
            onClick={() => {
              if (onGoToSearchAndFind) {
                onGoToSearchAndFind();
              } else {
                onGoToSearch();
              }
            }}
            className="btn-liquid-nutri rounded-full px-6 py-3 text-sm font-bold flex items-center gap-2.5 whitespace-nowrap shadow-[0_18px_40px_-8px_rgba(6,75,56,0.52)]"
          >
            <Search className="w-4 h-4 stroke-[2.4]" />
            <span className="tabular-nums">
              {selectedIngredientIds.length} {copy.floatingSuffix}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* REAL YOLO11m VISION SCAN MODAL DIRECTLY FROM HERO */}
      <VisionScanModal
        isOpen={visionModalOpen}
        onClose={() => {
          setVisionModalOpen(false);
          if (combinedDetections.length > 0 && selectedIngredientIds.length > 0) {
            if (onGoToSearchAndFind) {
              onGoToSearchAndFind();
            } else {
              onGoToSearch();
            }
          }
        }}
        locale={locale}
        isScanning={isScanning}
        scanPhotos={scanPhotos}
        scanLimitWarning={scanLimitWarning}
        combinedDetections={combinedDetections}
        selectedSet={selectedSet}
        onFilesPicked={handleFilesPicked}
        onRemovePhoto={handleRemoveScanPhoto}
        onClearAllPhotos={handleClearScan}
        onToggleIngredient={(id) => onToggleIngredient?.(id)}
      />
    </div>
  );
};
