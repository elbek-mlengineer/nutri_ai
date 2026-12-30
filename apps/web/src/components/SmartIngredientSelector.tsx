import React, { useState, useMemo, useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  Search,
  X,
  Plus,
  Check,
  Camera,
  Loader2,
  Trash2,
  Clock,
  Sparkles,
  LogIn,
} from 'lucide-react';
import {
  createIngredientSearchIndex,
  DetectedIngredientItemDto,
  IngredientCategoryDto,
  IngredientDto,
  Locale,
} from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { api, SearchHistoryItem } from '../lib/api.js';
import { getIngredientVisual, sortIngredientsForGrid } from '../lib/ingredientVisuals.js';
import {
  MAX_SCAN_PHOTOS,
  ScannedPhotoItem,
  VisionScanModal,
} from './VisionScanModal.js';

gsap.registerPlugin(ScrollTrigger);

const INGREDIENTS_BATCH_SIZE = 9;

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
  isLoadingMatches?: boolean;
  matchedRecipesCount?: number;
  hasSearched?: boolean;

  // Search History & Quick Presets
  isAuthenticated?: boolean;
  historyEnabled?: boolean;
  searchHistory?: SearchHistoryItem[];
  onRerunHistory?: (item: SearchHistoryItem) => void;
  onDeleteHistoryItem?: (id: string) => void;
  onClearHistory?: () => void;
  onEnableHistory?: () => void;
  onOpenAuth?: () => void;
  onApplyPresetIds?: (ids: string[]) => void;
}

const QUICK_PRESETS = [
  {
    key: 'plov',
    emoji: '🍚',
    slugs: ['beef', 'carrot', 'rice', 'onion', 'garlic'],
    label: {
      UZ: "Mol go'shti, Sabzi, Guruch",
      RU: 'Говядина, Морковь, Рис',
      EN: 'Beef, Carrot, Rice',
    },
  },
  {
    key: 'soup',
    emoji: '🎃',
    slugs: ['pumpkin', 'cheese', 'garlic', 'onion', 'carrot'],
    label: {
      UZ: 'Qovoq, Pishloq, Sarimsoq',
      RU: 'Тыква, Сыр, Чеснок',
      EN: 'Pumpkin, Cheese, Garlic',
    },
  },
  {
    key: 'salad',
    emoji: '🥗',
    slugs: ['chicken', 'tomato', 'cucumber', 'egg'],
    label: {
      UZ: 'Tovuq, Pomidor, Bodring',
      RU: 'Курица, Помидор, Огурец',
      EN: 'Chicken, Tomato, Cucumber',
    },
  },
] as const;

function formatRelativeTime(isoDate: string, locale: Locale): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) {
    return locale === Locale.UZ ? 'Hozirgina' : locale === Locale.RU ? 'Только что' : 'Just now';
  }
  if (diffMin < 60) {
    return locale === Locale.UZ
      ? `${diffMin} daq`
      : locale === Locale.RU
      ? `${diffMin} мин`
      : `${diffMin}m`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return locale === Locale.UZ
      ? `${diffHours} soat`
      : locale === Locale.RU
      ? `${diffHours} ч`
      : `${diffHours}h`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return locale === Locale.UZ
    ? `${diffDays} kun`
    : locale === Locale.RU
    ? `${diffDays} дн`
    : `${diffDays}d`;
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
  isLoadingMatches = false,
  matchedRecipesCount = 0,
  hasSearched = false,
  isAuthenticated = false,
  historyEnabled = true,
  searchHistory = [],
  onRerunHistory,
  onDeleteHistoryItem,
  onClearHistory,
  onEnableHistory,
  onOpenAuth,
  onApplyPresetIds,
}) => {
  const t = getT(locale);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const basketCountRef = useRef<HTMLSpanElement | null>(null);
  const mobileDockRef = useRef<HTMLDivElement | null>(null);
  const ingredientsScrollRef = useRef<HTMLDivElement | null>(null);
  const ingredientsGridRef = useRef<HTMLDivElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const prevVisibleCountRef = useRef<number>(INGREDIENTS_BATCH_SIZE);
  const lastRevealAtRef = useRef<number>(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(INGREDIENTS_BATCH_SIZE);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [isBarStuck, setIsBarStuck] = useState(false);

  // Vision AI Modal & YOLO Multi-Photo Scan state (up to 5 photos)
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

  // GSAP Entrance Choreography + ScrollTrigger sticky command bar elevation
  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.search-reveal', {
          y: 12,
          opacity: 0,
          duration: 0.42,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      });

      if (stickyBarRef.current) {
        ScrollTrigger.create({
          trigger: stickyBarRef.current,
          start: 'top top+=66',
          onEnter: () => setIsBarStuck(true),
          onLeaveBack: () => setIsBarStuck(false),
        });
      }
    },
    { scope: rootRef },
  );

  // Interruptible Apple micro-spring pulse on basket count when selection changes
  useEffect(() => {
    if (!basketCountRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      basketCountRef.current,
      { scale: 1.24 },
      {
        scale: 1,
        duration: 0.34,
        ease: 'elastic.out(1, 0.55)',
        overwrite: 'auto',
        clearProps: 'transform',
      },
    );
  }, [selectedIngredientIds.length]);

  // Smooth Apple entrance for mobile floating Find Recipes dock
  useEffect(() => {
    if (!mobileDockRef.current || selectedIngredientIds.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      mobileDockRef.current,
      { y: 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.32,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      },
    );
  }, [selectedIngredientIds.length > 0]);

  const pulseCard = contextSafe((cardEl: HTMLElement | null) => {
    if (!cardEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      cardEl,
      { scale: 0.96 },
      {
        scale: 1,
        duration: 0.32,
        ease: 'back.out(2.2)',
        overwrite: 'auto',
        clearProps: 'transform',
      },
    );
  });

  // Deduplicated YOLO detections across all scanned photos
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

  const handleClearScan = () => {
    for (const item of scanPhotos) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setScanPhotos([]);
    setScanLimitWarning(false);
  };

  const handleRemoveScanPhoto = (photoId: string) => {
    setScanPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleFilesPicked = async (fileList: File[]) => {
    if (fileList.length === 0) return;

    const existingCount = scanPhotos.length;
    const remainingSlots = MAX_SCAN_PHOTOS - existingCount;
    const shouldReplace = remainingSlots <= 0;

    if (shouldReplace) {
      for (const item of scanPhotos) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }

    const allowedCount = shouldReplace ? MAX_SCAN_PHOTOS : remainingSlots;
    const exceeded = fileList.length > allowedCount;
    const filesToProcess = fileList.slice(0, allowedCount);
    setScanLimitWarning(exceeded);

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
              onToggleIngredient(det.ingredient.id);
            }
          }
        } catch (err: any) {
          setScanPhotos((prev) =>
            prev.map((p) =>
              p.id === itemId
                ? {
                    ...p,
                    status: 'error',
                    error: err?.message || t('scanError'),
                  }
                : p,
            ),
          );
        }
      }
    } finally {
      setIsScanning(false);
    }
  };

  const selectedSet = useMemo(() => new Set(selectedIngredientIds), [selectedIngredientIds]);
  const popularIdSet = useMemo(() => new Set(popularIngredients.map((p) => p.id)), [popularIngredients]);

  const ingredientById = useMemo(() => {
    const map = new Map<string, IngredientDto>();
    for (const ing of allIngredients) map.set(ing.id, ing);
    return map;
  }, [allIngredients]);

  const ingredientBySlug = useMemo(() => {
    const map = new Map<string, IngredientDto>();
    for (const ing of allIngredients) map.set(ing.slug.toLowerCase(), ing);
    return map;
  }, [allIngredients]);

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

  // Pre-build zero-dependency fuzzy + multilingual search index once (~0.5ms for ~130 ingredients)
  const ingredientSearchIndex = useMemo(
    () => createIngredientSearchIndex(allIngredients),
    [allIngredients],
  );

  // Curated & smart fuzzy-filtered ingredients list (<1ms per keystroke)
  const searchResult = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) {
      const matched = selectedCategory
        ? allIngredients.filter((ing) => ing.categoryId === selectedCategory)
        : allIngredients;
      return {
        items: sortIngredientsForGrid(matched, popularIdSet),
        isMultiToken: false,
        tokenHighlights: [],
      };
    }
    return ingredientSearchIndex.search(query, { categoryId: selectedCategory });
  }, [allIngredients, ingredientSearchIndex, searchQuery, selectedCategory, popularIdSet]);

  const filteredIngredients = searchResult.items;
  const multiTokenUnselected = useMemo(
    () =>
      searchResult.tokenHighlights
        .map((h) => h.ingredient)
        .filter((ing) => !selectedSet.has(ing.id)),
    [searchResult.tokenHighlights, selectedSet],
  );

  const handleQuickAddMultiMatches = () => {
    if (multiTokenUnselected.length === 0) return;
    for (const ing of multiTokenUnselected) {
      onToggleIngredient(ing.id);
    }
    setSearchQuery('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && searchQuery) {
      e.preventDefault();
      setSearchQuery('');
      return;
    }
    if (e.key !== 'Enter') return;
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    e.preventDefault();

    if (searchResult.isMultiToken && multiTokenUnselected.length > 0) {
      handleQuickAddMultiMatches();
      return;
    }

    const topMatch = filteredIngredients[0];
    if (topMatch) {
      if (!selectedSet.has(topMatch.id)) {
        onToggleIngredient(topMatch.id);
      }
      setSearchQuery('');
    }
  };

  // Reset infinite scroll batch to 9 whenever search or category filter changes
  useEffect(() => {
    prevVisibleCountRef.current = INGREDIENTS_BATCH_SIZE;
    setVisibleCount(INGREDIENTS_BATCH_SIZE);
    if (ingredientsScrollRef.current) {
      ingredientsScrollRef.current.scrollTop = 0;
    }
    if (ingredientsGridRef.current) {
      gsap.set(ingredientsGridRef.current.children, { clearProps: 'transform,opacity' });
    }
  }, [searchQuery, selectedCategory]);

  const visibleIngredients = useMemo(
    () => filteredIngredients.slice(0, visibleCount),
    [filteredIngredients, visibleCount],
  );
  const hasMoreIngredients = visibleCount < filteredIngredients.length;

  // Dedicated container infinite scroll: ONLY triggers when scrolling INSIDE the ingredients box.
  // Clicking "Taomlarni topish" scrolls the outer page to results without touching or expanding the ingredients grid!
  useEffect(() => {
    const scrollBox = ingredientsScrollRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (!scrollBox || !sentinel || !hasMoreIngredients) return;

    const tryLoadMore = () => {
      const now = performance.now();
      if (now - lastRevealAtRef.current < 200) return;

      // Require actual scroll inside the ingredients box if the box is already scrollable
      const isBoxScrollable = scrollBox.scrollHeight > scrollBox.clientHeight + 24;
      if (isBoxScrollable && scrollBox.scrollTop < 16) return;

      lastRevealAtRef.current = now;
      setVisibleCount((prev) => Math.min(prev + INGREDIENTS_BATCH_SIZE, filteredIngredients.length));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          tryLoadMore();
        }
      },
      { root: scrollBox, rootMargin: '0px 0px 100px 0px', threshold: 0.01 },
    );

    const handleBoxScroll = () => {
      const distanceToBottom =
        scrollBox.scrollHeight - scrollBox.scrollTop - scrollBox.clientHeight;
      if (distanceToBottom <= 100) {
        tryLoadMore();
      }
    };

    observer.observe(sentinel);
    scrollBox.addEventListener('scroll', handleBoxScroll, { passive: true });
    return () => {
      observer.disconnect();
      scrollBox.removeEventListener('scroll', handleBoxScroll);
    };
  }, [hasMoreIngredients, visibleCount, filteredIngredients.length]);

  const animateNewCards = contextSafe((cards: Element[]) => {
    if (cards.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(cards, { clearProps: 'transform,opacity' });
      return;
    }

    gsap.fromTo(
      cards,
      { y: 14, opacity: 0, scale: 0.97 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.34,
        stagger: 0.025,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      },
    );
  });

  // Smooth Apple-style GSAP entrance for newly revealed +9 ingredient cards only.
  // Runs via contextSafe so subsequent batches NEVER kill an in-progress batch mid-fade.
  useEffect(() => {
    const prevCount = prevVisibleCountRef.current;
    prevVisibleCountRef.current = visibleIngredients.length;

    const grid = ingredientsGridRef.current;
    if (!grid) return;

    if (visibleIngredients.length < prevCount) {
      gsap.set(grid.children, { clearProps: 'transform,opacity' });
      return;
    }

    if (visibleIngredients.length === prevCount) return;

    ScrollTrigger.refresh();

    const newCards = Array.from(grid.children).slice(prevCount);
    animateNewCards(newCards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleIngredients.length]);

  // Selected ingredient objects (newest first)
  const selectedIngredients = useMemo(() => {
    const items: IngredientDto[] = [];
    for (let i = selectedIngredientIds.length - 1; i >= 0; i--) {
      const ing = ingredientById.get(selectedIngredientIds[i]);
      if (ing) items.push(ing);
    }
    return items;
  }, [selectedIngredientIds, ingredientById]);

  // Switch basket list to ultra-compact chips automatically when > 6 items are selected
  const useCompactBasketChips = selectedIngredients.length > 6;

  const ingredientHistoryItems = useMemo(
    () => searchHistory.filter((item) => item.ingredientIds.length > 0).slice(0, 3),
    [searchHistory],
  );

  const handlePresetClick = (slugs: readonly string[]) => {
    const ids = slugs
      .map((s) => ingredientBySlug.get(s)?.id)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;

    if (onApplyPresetIds) {
      onApplyPresetIds(ids);
      return;
    }
    onClearAll();
    ids.forEach((id) => onToggleIngredient(id));
  };

  const copy = {
    pageTitle:
      locale === Locale.UZ
        ? 'Uyingizda nimalar bor?'
        : locale === Locale.RU
        ? 'Что у вас есть дома?'
        : "What's in your kitchen?",
    pageSub:
      locale === Locale.UZ
        ? 'Masalliqlarni tanlang yoki 1–5 ta rasm yuklang.'
        : locale === Locale.RU
        ? 'Выберите ингредиенты или загрузите 1–5 фото.'
        : 'Pick ingredients or upload 1–5 photos.',
    searchPlaceholder:
      locale === Locale.UZ
        ? 'Masalliq qidirish...'
        : locale === Locale.RU
        ? 'Поиск ингредиента...'
        : 'Search ingredients...',
    visionBtn:
      locale === Locale.UZ
        ? 'Rasmdan aniqlash'
        : locale === Locale.RU
        ? 'По фото'
        : 'Scan Photo',
    allCategory:
      locale === Locale.UZ ? 'Barchasi' : locale === Locale.RU ? 'Все' : 'All',
    suggestPrompt:
      locale === Locale.UZ
        ? "Kerakli masalliq ro'yxatda yo'qmi?"
        : locale === Locale.RU
        ? 'Не нашли нужный ингредиент?'
        : "Can't find an ingredient?",
    suggestCta:
      locale === Locale.UZ
        ? '+ Yangi masalliq taklif qilish'
        : locale === Locale.RU
        ? '+ Предложить ингредиент'
        : '+ Suggest ingredient',
    selectedTitle:
      locale === Locale.UZ
        ? 'Tanlanganlar'
        : locale === Locale.RU
        ? 'Выбранные'
        : 'Selected',
    emptyBasket:
      locale === Locale.UZ
        ? 'Masalliqlarni tanlang yoki rasm yuklang'
        : locale === Locale.RU
        ? 'Выберите ингредиенты или загрузите фото'
        : 'Select ingredients or upload a photo',
    clearAll:
      locale === Locale.UZ
        ? 'Tozalash'
        : locale === Locale.RU
        ? 'Очистить'
        : 'Clear all',
    findCta:
      locale === Locale.UZ
        ? 'Taomlarni topish'
        : locale === Locale.RU
        ? 'Найти рецепты'
        : 'Find recipes',
    historyTitle:
      locale === Locale.UZ
        ? "So'nggi qidiruvlar"
        : locale === Locale.RU
        ? 'Недавние поиски'
        : 'Recent searches',
    oneClick:
      locale === Locale.UZ ? '1-bosish' : locale === Locale.RU ? '1-клик' : '1-click',
    dishSuffix:
      locale === Locale.UZ ? 'ta taom' : locale === Locale.RU ? 'блюд' : 'dishes',
    readyBadge:
      locale === Locale.UZ ? 'AI tayyor' : locale === Locale.RU ? 'AI готов' : 'AI ready',
    notFound:
      locale === Locale.UZ
        ? `"${searchQuery}" bo'yicha masalliq topilmadi`
        : locale === Locale.RU
        ? `По запросу "${searchQuery}" ничего не найдено`
        : `No ingredients found for "${searchQuery}"`,
  };

  return (
    <div ref={rootRef} className="space-y-3.5">
      {/* COMPACT NUTRI EMERALD-TO-LEAF GRADIENT STUDIO BANNER */}
      <section className="search-reveal search-studio-hero rounded-[24px] px-5 py-4 sm:px-6 sm:py-4 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.14em] uppercase text-[#C5F36A]">
              <Sparkles className="w-3 h-3" />
              <span>
                {locale === Locale.UZ
                  ? 'AI Oshxona Qidiruvi'
                  : locale === Locale.RU
                  ? 'AI Поиск по Продуктам'
                  : 'AI Kitchen Search'}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.03em] leading-tight text-white">
                {copy.pageTitle}
              </h1>
              <p className="text-xs text-[#E5F7EC]/85 truncate">{copy.pageSub}</p>
            </div>
          </div>

          {/* Compact Translucent Glass Status & Counters */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5F36A]" />
              <span>{allIngredients.length}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-medium text-emerald-50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]" />
              <span>100% Offline AI • YOLO11 + LightGBM</span>
            </span>
          </div>
        </div>
      </section>

      {/* ALWAYS-VISIBLE STICKY LIQUID GLASS COMMAND BAR (SEARCH + VISION + QUICK FIND) */}
      <div
        ref={stickyBarRef}
        className={`search-reveal sticky top-[57px] md:top-[61px] z-20 -mx-1 px-1 py-1.5 rounded-2xl transition-all duration-300 ${
          isBarStuck ? 'backdrop-blur-md' : ''
        }`}
      >
        <div className="flex items-center gap-2">
          {/* Compact Frosted Glass Search Input */}
          <div
            className={`flex-1 rounded-2xl px-3.5 py-2 flex items-center gap-2.5 bg-gradient-to-b from-white/95 to-emerald-50/75 dark:from-[#152E24]/95 dark:to-[#0F231B]/90 backdrop-blur-xl border border-emerald-950/10 dark:border-emerald-300/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_8px_22px_-10px_rgba(6,75,56,0.16)] dark:shadow-[inset_0_1px_1px_rgba(117,227,162,0.14),0_10px_24px_-10px_rgba(0,0,0,0.5)] focus-within:ring-2 focus-within:ring-emerald-500/40 transition-shadow ${
              isBarStuck ? 'shadow-[0_14px_30px_-10px_rgba(6,75,56,0.24)]' : ''
            }`}
          >
            <Search
              className="w-4 h-4 shrink-0 text-emerald-900/55 dark:text-emerald-200/70"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={copy.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent text-sm text-emerald-950 dark:text-emerald-50 placeholder:text-emerald-900/50 dark:placeholder:text-emerald-200/55 focus:outline-none"
            />
            {searchQuery.trim() && filteredIngredients.length > 0 && (
              <kbd
                className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-950/5 dark:bg-white/10 text-emerald-900/60 dark:text-emerald-200/70 shrink-0 select-none"
                title={
                  locale === Locale.UZ
                    ? 'Enter — tezkor tanlash'
                    : locale === Locale.RU
                    ? 'Enter — быстро выбрать'
                    : 'Enter — quick select'
                }
              >
                ↵
              </kbd>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-5 h-5 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-xs transition shrink-0 text-emerald-900/70 dark:text-emerald-200/80"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Compact Vision AI Camera Pill */}
          <button
            type="button"
            onClick={() => setVisionModalOpen(true)}
            className={`liquid-glass-strong rounded-2xl px-3.5 py-2 flex items-center justify-center gap-2 text-xs sm:text-[13px] font-semibold hover:-translate-y-0.5 active:scale-[0.98] transition shrink-0 group ${
              isBarStuck ? 'shadow-[0_14px_30px_-10px_rgba(6,75,56,0.24)]' : ''
            }`}
            style={{ color: 'var(--lg-ink-primary)' }}
          >
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center text-white transition group-hover:scale-105 shadow-sm"
              style={{
                background: 'linear-gradient(135deg, #064B38 0%, #0C9560 65%, #35C978 100%)',
              }}
            >
              {isScanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="hidden sm:inline">
              {isScanning ? t('scanningPhoto') : copy.visionBtn}
            </span>
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
              style={{
                background: 'var(--lg-badge-soft-bg)',
                color: 'var(--lg-badge-soft-ink)',
              }}
            >
              {scanPhotos.length > 0 ? `${scanPhotos.length}/${MAX_SCAN_PHOTOS}` : '1–5'}
            </span>
          </button>

          {/* Compact Inline Quick-Find Button appears when sticky bar is stuck & ingredients are selected */}
          {isBarStuck && selectedIngredients.length > 0 && (
            <button
              type="button"
              disabled={isLoadingMatches}
              onClick={onFindRecipes}
              className="hidden sm:inline-flex btn-liquid-nutri rounded-2xl px-3.5 py-2 text-xs font-bold items-center gap-1.5 shrink-0"
            >
              {isLoadingMatches ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5 stroke-[2.5]" />
              )}
              <span>{copy.findCta}</span>
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                {selectedIngredients.length}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 2-COLUMN WORKSPACE: LEFT INGREDIENT GRID + RIGHT VIEWPORT-LOCKED STICKY BASKET */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (8 cols): Single-Row Category Strip + Visual Ingredient Cards */}
        <section className="search-reveal lg:col-span-8 space-y-3.5 min-w-0">
          {/* Compact Single-Row Horizontal Category Filter Strip (No 3-Row Vertical Bloat!) */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 -mx-0.5 px-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 shrink-0 whitespace-nowrap ${
                selectedCategory === null
                  ? 'pill-nutri-active'
                  : 'liquid-glass-subtle hover:opacity-85'
              }`}
              style={selectedCategory !== null ? { color: 'var(--lg-ink-secondary)' } : undefined}
            >
              {copy.allCategory}
            </button>

            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(active ? null : cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 shrink-0 whitespace-nowrap ${
                    active ? 'pill-nutri-active' : 'liquid-glass-subtle hover:opacity-85'
                  }`}
                  style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
                >
                  {getCategoryName(cat)}
                </button>
              );
            })}
          </div>

          {/* Multi-word quick-add suggestion bar (e.g., "pyoz katshka" -> 1-click add both!) */}
          {searchResult.isMultiToken && multiTokenUnselected.length > 0 && (
            <div className="liquid-glass-strong rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border border-emerald-500/25">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate font-medium" style={{ color: 'var(--lg-ink-secondary)' }}>
                  {multiTokenUnselected.map((ing) => getName(ing)).join(' + ')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleQuickAddMultiMatches}
                className="btn-liquid-nutri rounded-full px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
              >
                <Plus className="w-3 h-3 stroke-[2.6]" />
                <span>
                  {locale === Locale.UZ
                    ? `Hammasini qo'shish (${multiTokenUnselected.length})`
                    : locale === Locale.RU
                    ? `Добавить все (${multiTokenUnselected.length})`
                    : `Add all (${multiTokenUnselected.length})`}
                </span>
              </button>
            </div>
          )}

          {/* Visual Ingredient Cards Grid */}
          {visibleIngredients.length === 0 ? (
            <div
              className="liquid-glass rounded-3xl py-10 px-6 text-center space-y-2.5"
              style={{ color: 'var(--lg-ink-muted)' }}
            >
              <p className="text-sm font-medium">{copy.notFound}</p>
              <button
                type="button"
                onClick={onOpenSuggestionModal}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full transition hover:opacity-85"
                style={{
                  background: 'var(--lg-badge-soft-bg)',
                  color: 'var(--lg-badge-soft-ink)',
                }}
              >
                {copy.suggestCta}
              </button>
            </div>
          ) : (
            <div className="relative">
              <div
                ref={ingredientsScrollRef}
                className="max-h-[390px] sm:max-h-[430px] overflow-y-auto pr-1 pb-2 overscroll-contain"
              >
                <div ref={ingredientsGridRef} className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-0.5">
                  {visibleIngredients.map((ing) => {
                    const isSelected = selectedSet.has(ing.id);
                    const visual = getIngredientVisual(ing);
                    const label = getName(ing);

                    return (
                      <button
                        key={ing.id}
                        type="button"
                        onClick={(e) => {
                          pulseCard(e.currentTarget);
                          onToggleIngredient(ing.id);
                        }}
                        aria-pressed={isSelected}
                        className={`ing-card liquid-glass ${
                          isSelected ? 'is-selected' : ''
                        } rounded-[22px] p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2.5 text-center`}
                      >
                        {/* Top-right Check / Plus Glass Badge */}
                        <span
                          className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition ${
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

                        {/* Studio Ingredient Circular Medallion */}
                        <div className="ing-photo-ring w-16 h-16 sm:w-20 sm:h-20 rounded-full p-2 flex items-center justify-center overflow-hidden">
                          {visual.imageUrl ? (
                            <img
                              src={visual.imageUrl}
                              alt={label}
                              loading="lazy"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span
                              className="text-3xl sm:text-4xl leading-none select-none"
                              aria-hidden="true"
                            >
                              {visual.emoji}
                            </span>
                          )}
                        </div>

                        {/* Localized Name */}
                        <span
                          className="text-[13px] sm:text-sm font-semibold tracking-tight leading-snug line-clamp-2"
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

                {/* Invisible Infinite Scroll Sentinel inside the ingredients box (+9 on box scroll) */}
                {hasMoreIngredients && (
                  <div
                    ref={loadMoreSentinelRef}
                    aria-hidden="true"
                    className="h-3 w-full pointer-events-none"
                  />
                )}
              </div>
            </div>
          )}

          {/* Compact Suggest Ingredient Frosted Strip */}
          <div className="liquid-glass rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span style={{ color: 'var(--lg-ink-secondary)' }}>{copy.suggestPrompt}</span>
            <button
              type="button"
              onClick={onOpenSuggestionModal}
              className="font-semibold px-3 py-1 rounded-full transition hover:opacity-80"
              style={{
                background: 'var(--lg-badge-soft-bg)',
                color: 'var(--lg-badge-soft-ink)',
              }}
            >
              {copy.suggestCta}
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN (4 cols): Viewport-Locked Sticky Basket so CTA NEVER Leaves Screen! */}
        <aside className="search-reveal lg:col-span-4 lg:sticky lg:top-[122px] space-y-3">
          <div className="liquid-glass-strong rounded-[26px] flex flex-col max-h-[calc(100vh-220px)] min-h-[210px] overflow-hidden">
            {/* Subtle Nutri Gradient Accent Rim */}
            <div
              className="h-1 w-full shrink-0"
              style={{
                background: 'linear-gradient(90deg, #064B38 0%, #0C9560 52%, #72C94C 100%)',
              }}
            />

            <div className="p-4 sm:p-5 flex flex-col flex-1 min-h-0">
            {/* Pinned Basket Header */}
            <div
              className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--lg-divider)' }}
            >
              <h2
                className="text-base sm:text-lg font-bold tracking-tight flex items-center"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                <span>{copy.selectedTitle}</span>
                <span
                  ref={basketCountRef}
                  className="inline-block tabular-nums ml-1.5"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  ({selectedIngredients.length})
                </span>
              </h2>

              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums inline-flex items-center gap-1 shrink-0"
                style={{
                  background: 'var(--lg-badge-soft-bg)',
                  color: 'var(--lg-badge-soft-ink)',
                }}
              >
                <Sparkles className="w-3 h-3" />
                {hasSearched && matchedRecipesCount > 0
                  ? `${matchedRecipesCount} ${copy.dishSuffix}`
                  : copy.readyBadge}
              </span>
            </div>

            {/* Internally Scrollable Selected Items Area (Auto-compacts to chips when > 6 selected!) */}
            {selectedIngredients.length === 0 ? (
              <div className="py-6 text-center space-y-1">
                <div className="text-xl opacity-70" aria-hidden="true">
                  🥗
                </div>
                <div
                  className="text-xs font-medium px-2"
                  style={{ color: 'var(--lg-ink-muted)' }}
                >
                  {copy.emptyBasket}
                </div>
              </div>
            ) : useCompactBasketChips ? (
              <div className="flex-1 min-h-0 overflow-y-auto py-2.5 pr-1">
                <div className="flex flex-wrap gap-1.5">
                  {selectedIngredients.map((ing) => {
                    const visual = getIngredientVisual(ing);
                    const label = getName(ing);

                    return (
                      <span
                        key={ing.id}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full liquid-glass-subtle text-xs font-medium max-w-full"
                        style={{ color: 'var(--lg-ink-primary)' }}
                      >
                        <span className="w-5 h-5 rounded-full bg-white p-0.5 border border-black/5 shrink-0 overflow-hidden flex items-center justify-center">
                          {visual.imageUrl ? (
                            <img
                              src={visual.imageUrl}
                              alt={label}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-xs leading-none" aria-hidden="true">
                              {visual.emoji}
                            </span>
                          )}
                        </span>
                        <span className="truncate max-w-[115px]">{label}</span>
                        <button
                          type="button"
                          onClick={() => onToggleIngredient(ing.id)}
                          className="w-4 h-4 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/15 transition shrink-0"
                          aria-label={`Remove ${label}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                className="flex-1 min-h-0 overflow-y-auto divide-y my-1 pr-1"
                style={{ borderColor: 'var(--lg-divider)' }}
              >
                {selectedIngredients.map((ing) => {
                  const visual = getIngredientVisual(ing);
                  const label = getName(ing);

                  return (
                    <div
                      key={ing.id}
                      className="flex items-center justify-between gap-2.5 py-2 group"
                      style={{ borderColor: 'var(--lg-divider)' }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-white p-1 border border-black/5 shadow-sm shrink-0 overflow-hidden flex items-center justify-center">
                          {visual.imageUrl ? (
                            <img
                              src={visual.imageUrl}
                              alt={label}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-base leading-none" aria-hidden="true">
                              {visual.emoji}
                            </span>
                          )}
                        </div>
                        <span
                          className="text-sm font-medium truncate"
                          style={{ color: 'var(--lg-ink-primary)' }}
                        >
                          {label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleIngredient(ing.id)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0"
                        style={{ color: 'var(--lg-ink-secondary)' }}
                        aria-label={`Remove ${label}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pinned Actions Footer: ALWAYS Visible Regardless of Ingredient Count! */}
            <div
              className="shrink-0 pt-3 mt-1 border-t flex items-center gap-2"
              style={{ borderColor: 'var(--lg-divider)' }}
            >
              {selectedIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs font-semibold hover:opacity-85 transition shrink-0"
                  style={{ color: 'var(--color-secondary)' }}
                  title={copy.clearAll}
                >
                  {copy.clearAll}
                </button>
              )}

              <button
                type="button"
                disabled={selectedIngredients.length === 0 || isLoadingMatches}
                onClick={onFindRecipes}
                className="flex-1 btn-liquid-nutri disabled:opacity-45 disabled:pointer-events-none rounded-xl py-2.5 px-4 text-sm font-bold flex items-center justify-center gap-2"
              >
                {isLoadingMatches ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 stroke-[2.4]" />
                )}
                <span>{copy.findCta}</span>
              </button>
            </div>
            </div>
          </div>

          {/* COMPACT SO'NGGI QIDIRUVLAR CARD */}
          <div className="liquid-glass rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold" style={{ color: 'var(--lg-ink-secondary)' }}>
                {copy.historyTitle}
              </span>

              {isAuthenticated && ingredientHistoryItems.length > 0 && onClearHistory ? (
                confirmClearHistory ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setConfirmClearHistory(false);
                      }}
                      className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
                    >
                      {locale === Locale.UZ ? 'Ha' : locale === Locale.RU ? 'Да' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      className="text-[11px]"
                      style={{ color: 'var(--lg-ink-muted)' }}
                    >
                      {locale === Locale.UZ ? 'Yo‘q' : locale === Locale.RU ? 'Нет' : 'No'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium hover:text-red-500 transition"
                    style={{ color: 'var(--lg-ink-muted)' }}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>
                      {locale === Locale.UZ ? 'Tozalash' : locale === Locale.RU ? 'Очистить' : 'Clear'}
                    </span>
                  </button>
                )
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                  {copy.oneClick}
                </span>
              )}
            </div>

            {isAuthenticated && !historyEnabled && onEnableHistory ? (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span style={{ color: 'var(--lg-ink-muted)' }}>
                  {locale === Locale.UZ
                    ? "Tarix o'chirilgan"
                    : locale === Locale.RU
                    ? 'История выключена'
                    : 'History paused'}
                </span>
                <button
                  type="button"
                  onClick={onEnableHistory}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  {locale === Locale.UZ ? 'Yoqish' : locale === Locale.RU ? 'Включить' : 'Enable'}
                </button>
              </div>
            ) : isAuthenticated && ingredientHistoryItems.length > 0 && onRerunHistory ? (
              <div className="space-y-1">
                {ingredientHistoryItems.map((item) => {
                  const names = item.ingredientIds
                    .map((id) => {
                      const obj = ingredientById.get(id);
                      return obj ? getName(obj) : null;
                    })
                    .filter((n): n is string => Boolean(n));

                  if (names.length === 0) return null;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-1.5 rounded-xl liquid-glass-subtle px-2.5 py-1 group"
                    >
                      <button
                        type="button"
                        onClick={() => onRerunHistory(item)}
                        className="flex-1 min-w-0 text-left flex items-center gap-2"
                      >
                        <span
                          className="text-[11px] font-medium truncate"
                          style={{ color: 'var(--lg-ink-primary)' }}
                        >
                          {names.slice(0, 3).join(', ')}
                          {names.length > 3 ? ` +${names.length - 3}` : ''}
                        </span>
                        <span
                          className="text-[10px] shrink-0 inline-flex items-center gap-0.5 tabular-nums"
                          style={{ color: 'var(--lg-ink-muted)' }}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {formatRelativeTime(item.createdAt, locale)}
                        </span>
                      </button>

                      {onDeleteHistoryItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteHistoryItem(item.id)}
                          className="w-5 h-5 rounded-full flex items-center justify-center opacity-50 hover:opacity-100 hover:text-red-500 transition shrink-0"
                          aria-label="Delete history item"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handlePresetClick(preset.slugs)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full liquid-glass-subtle hover:opacity-85 active:scale-95 transition text-left"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    {preset.emoji}{' '}
                    {locale === Locale.UZ
                      ? preset.label.UZ
                      : locale === Locale.RU
                      ? preset.label.RU
                      : preset.label.EN}
                  </button>
                ))}
              </div>
            )}

            {!isAuthenticated && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold hover:underline"
                style={{ color: 'var(--color-secondary)' }}
              >
                <LogIn className="w-3 h-3" />
                <span>
                  {locale === Locale.UZ
                    ? 'Tarixni saqlash uchun kiring'
                    : locale === Locale.RU
                    ? 'Войдите для сохранения истории'
                    : 'Sign in to save history'}
                </span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* MOBILE FLOATING LIQUID GLASS FIND-RECIPES DOCK (Always Visible on < lg Screens!) */}
      {selectedIngredients.length > 0 && (
        <div
          ref={mobileDockRef}
          className="lg:hidden fixed bottom-[68px] md:bottom-4 inset-x-3 md:left-[268px] z-30 pointer-events-none"
        >
          <div className="pointer-events-auto liquid-glass-strong rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_18px_38px_-10px_rgba(6,75,56,0.34)]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shrink-0"
                style={{
                  background: 'var(--lg-badge-soft-bg)',
                  color: 'var(--lg-badge-soft-ink)',
                }}
              >
                {selectedIngredients.length}
              </span>
              <span
                className="text-xs font-semibold truncate"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {copy.selectedTitle}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClearAll}
                className="px-2.5 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold"
                style={{ color: 'var(--color-secondary)' }}
              >
                {copy.clearAll}
              </button>
              <button
                type="button"
                disabled={isLoadingMatches}
                onClick={onFindRecipes}
                className="btn-liquid-nutri rounded-xl px-4 py-1.5 text-xs font-bold flex items-center gap-1.5"
              >
                {isLoadingMatches ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>{copy.findCta}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPLE LIQUID GLASS VISION AI MODAL (1–5 REAL PHOTOS, YOLO11m) */}
      <VisionScanModal
        isOpen={visionModalOpen}
        onClose={() => setVisionModalOpen(false)}
        locale={locale}
        isScanning={isScanning}
        scanPhotos={scanPhotos}
        scanLimitWarning={scanLimitWarning}
        combinedDetections={combinedDetections}
        selectedSet={selectedSet}
        onFilesPicked={handleFilesPicked}
        onRemovePhoto={handleRemoveScanPhoto}
        onClearAllPhotos={handleClearScan}
        onToggleIngredient={onToggleIngredient}
      />
    </div>
  );
};
