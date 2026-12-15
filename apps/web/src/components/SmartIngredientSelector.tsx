import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, X, Plus, Sparkles, Check, Camera, Loader2, AlertCircle } from 'lucide-react';
import {
  DetectedIngredientItemDto,
  IngredientCategoryDto,
  IngredientDto,
  Locale,
} from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { api } from '../lib/api.js';

const MAX_SCAN_PHOTOS = 5;

interface ScannedPhotoItem {
  id: string;
  previewUrl: string;
  status: 'scanning' | 'done' | 'error';
  detections: DetectedIngredientItemDto[];
  inferenceMs?: number;
  modelName?: string;
  error?: string;
}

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

  // YOLO Multi-Photo Scan state (up to 5 photos)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  // Deduplicated detections across all scanned photos (keeping highest confidence per ingredient)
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (fileList.length === 0) return;

    // Clean up previous preview URLs if starting a fresh batch or append if room remains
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

    // Track already-selected IDs across the async loop so duplicate detections never toggle off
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
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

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
      {/* Search Input + YOLO Photo Scan Button */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full pl-11 pr-9 py-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 dark:text-white"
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

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handlePhotoSelected}
          className="hidden"
        />
        <button
          type="button"
          disabled={isScanning}
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 shrink-0"
        >
          {isScanning ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Camera className="w-4 h-4" />
          )}
          <span>
            {isScanning
              ? t('scanningPhoto')
              : `${t('scanPhotoBtn')} (${scanPhotos.length}/${MAX_SCAN_PHOTOS})`}
          </span>
        </button>
      </div>

      {/* YOLO Multi-Photo Detection Preview & Results (up to 5 photos) */}
      {scanPhotos.length > 0 && (
        <div className="mb-5 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/60">
          <div className="flex items-center justify-between mb-2.5 gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-300 flex-wrap">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('scanResultTitle')}</span>
              <span className="font-normal text-[11px] text-indigo-600/80 dark:text-indigo-400/80">
                ({scanPhotos.length}/{MAX_SCAN_PHOTOS} {t('scanPhotosCount')})
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearScan}
              className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 flex items-center gap-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('scanClosePreview')}</span>
            </button>
          </div>

          {scanLimitWarning && (
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{t('scanMaxLimitWarning')}</span>
            </div>
          )}

          {/* Photo Grid with Normalized YOLO Bounding Boxes */}
          <div
            className={`grid items-start gap-2.5 mb-3 ${
              scanPhotos.length === 1
                ? 'grid-cols-1 max-w-xs'
                : scanPhotos.length === 2
                ? 'grid-cols-2 max-w-lg'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
            }`}
          >
            {scanPhotos.map((photo) => (
              <div
                key={photo.id}
                className="relative rounded-xl overflow-hidden bg-stone-900/10 border border-indigo-200/70 dark:border-indigo-800 group"
              >
                <img
                  src={photo.previewUrl}
                  alt="Scanned ingredients"
                  className={`w-full h-auto block ${
                    photo.status === 'scanning' ? 'opacity-60' : ''
                  }`}
                />
                {!isScanning && (
                  <button
                    type="button"
                    onClick={() => handleRemoveScanPhoto(photo.id)}
                    aria-label="Remove photo"
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-900/70 hover:bg-stone-900 text-white transition z-10"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                {photo.status === 'scanning' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/40 text-white gap-1.5">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-[10px] font-semibold">{t('scanningPhoto')}</span>
                  </div>
                )}
                {photo.status === 'error' && (
                  <div className="absolute inset-x-0 bottom-0 bg-rose-600/90 text-white text-[10px] px-2 py-1 truncate">
                    {photo.error}
                  </div>
                )}
                {photo.status === 'done' &&
                  photo.detections.map((det, i) => {
                    const [x1, y1, x2, y2] = det.bbox;
                    if (det.bbox.length !== 4) return null;
                    return (
                      <div
                        key={`${photo.id}-${det.ingredient.id}-${i}`}
                        style={{
                          left: `${x1 * 100}%`,
                          top: `${y1 * 100}%`,
                          width: `${Math.max(0, x2 - x1) * 100}%`,
                          height: `${Math.max(0, y2 - y1) * 100}%`,
                        }}
                        className="absolute border-2 border-emerald-400 rounded-sm pointer-events-none"
                      >
                        <span className="absolute -top-4 left-0 bg-emerald-500 text-white text-[9px] font-bold px-1 py-0.5 rounded-sm whitespace-nowrap leading-none shadow">
                          {getName(det.ingredient)} {Math.round(det.confidence)}%
                        </span>
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>

          {/* Combined Deduplicated Detected Ingredient Chips */}
          {!isScanning && combinedDetections.length === 0 && scanPhotos.every((p) => p.status === 'done') && (
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {t('scanNoIngredients')}
            </p>
          )}

          {combinedDetections.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {combinedDetections.map((det) => {
                const isSelected = selectedSet.has(det.ingredient.id);
                return (
                  <button
                    key={det.ingredient.id}
                    type="button"
                    onClick={() => onToggleIngredient(det.ingredient.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>{getName(det.ingredient)}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-emerald-700/80 text-emerald-50'
                          : 'bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-300'
                      }`}
                    >
                      {Math.round(det.confidence)}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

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
