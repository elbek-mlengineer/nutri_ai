import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Plus,
  Sparkles,
  Check,
  Camera,
  Loader2,
  AlertCircle,
  ArrowRight,
  ImagePlus,
} from 'lucide-react';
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
  const [hoveredDetectionId, setHoveredDetectionId] = useState<string | null>(null);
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
          className="px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow transition flex items-center justify-center gap-2 shrink-0"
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
        <div className="mb-5 p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50">
          <div className="flex items-center justify-between mb-3 gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex-wrap">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('scanResultTitle')}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 font-semibold text-[11px] text-emerald-700 dark:text-emerald-300">
                {scanPhotos.length}/{MAX_SCAN_PHOTOS} {t('scanPhotosCount')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearScan}
              className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg hover:bg-stone-200/50 dark:hover:bg-stone-800 transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('scanClosePreview')}</span>
            </button>
          </div>

          {scanLimitWarning && (
            <div className="mb-3 flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{t('scanMaxLimitWarning')}</span>
            </div>
          )}

          {/* Responsive layout: side-by-side when 1 photo (eliminates dead space), grid when 2+ photos */}
          <div
            className={
              scanPhotos.length === 1
                ? 'flex flex-col md:flex-row gap-4 items-start'
                : 'space-y-3'
            }
          >
            {/* Photo Grid with Interactive Normalized YOLO Bounding Boxes */}
            <div
              className={
                scanPhotos.length === 1
                  ? 'w-full md:w-72 shrink-0'
                  : `grid items-start gap-2.5 ${
                      scanPhotos.length === 2
                        ? 'grid-cols-2 sm:grid-cols-3 max-w-2xl'
                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
                    }`
              }
            >
              {scanPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative rounded-xl overflow-hidden bg-stone-900/10 border border-emerald-200/80 dark:border-emerald-800/70 shadow-xs"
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
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-900/75 hover:bg-stone-900 text-white transition z-30"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                  {photo.status === 'scanning' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/45 text-white gap-1.5 z-20">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span className="text-[10px] font-semibold">{t('scanningPhoto')}</span>
                    </div>
                  )}
                  {photo.status === 'error' && (
                    <div className="absolute inset-x-0 bottom-0 bg-rose-600/90 text-white text-[10px] px-2 py-1 truncate z-20">
                      {photo.error}
                    </div>
                  )}
                  {photo.status === 'done' &&
                    photo.detections.map((det, i) => {
                      const [x1, y1, x2, y2] = det.bbox;
                      if (det.bbox.length !== 4) return null;
                      const isHovered = hoveredDetectionId === det.ingredient.id;
                      const isDimmed = hoveredDetectionId !== null && !isHovered;
                      const showLabel = isHovered || photo.detections.length <= 2;

                      return (
                        <div
                          key={`${photo.id}-${det.ingredient.id}-${i}`}
                          role="button"
                          tabIndex={0}
                          onMouseEnter={() => setHoveredDetectionId(det.ingredient.id)}
                          onMouseLeave={() => setHoveredDetectionId(null)}
                          onClick={() => onToggleIngredient(det.ingredient.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onToggleIngredient(det.ingredient.id);
                            }
                          }}
                          style={{
                            left: `${x1 * 100}%`,
                            top: `${y1 * 100}%`,
                            width: `${Math.max(0, x2 - x1) * 100}%`,
                            height: `${Math.max(0, y2 - y1) * 100}%`,
                          }}
                          title={`${getName(det.ingredient)} (${Math.round(det.confidence)}%)`}
                          className={`absolute rounded-md cursor-pointer transition-all duration-150 ${
                            isHovered
                              ? 'border-2 border-amber-400 bg-amber-400/15 ring-2 ring-amber-400/40 z-20'
                              : isDimmed
                              ? 'border border-emerald-400/35 opacity-35 z-10'
                              : 'border-2 border-emerald-400/90 hover:border-amber-400 bg-emerald-400/5 z-10'
                          }`}
                        >
                          {showLabel && (
                            <span
                              className={`absolute ${
                                y1 < 0.14 ? 'top-0.5' : '-top-5'
                              } left-0 text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap leading-none shadow-md ${
                                isHovered
                                  ? 'bg-amber-400 text-stone-950'
                                  : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {getName(det.ingredient)} {Math.round(det.confidence)}%
                            </span>
                          )}
                        </div>
                      );
                    })}
                </div>
              ))}

              {/* Compact "+ Add more photos" card inside grid when 2..4 photos */}
              {scanPhotos.length >= 2 && scanPhotos.length < MAX_SCAN_PHOTOS && !isScanning && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 bg-white/60 dark:bg-stone-900/40 flex flex-col items-center justify-center gap-1 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold transition"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span>+ {MAX_SCAN_PHOTOS - scanPhotos.length}</span>
                </button>
              )}
            </div>

            {/* Detected Ingredients Side Panel (1 photo) or Bottom Panel (2+ photos) */}
            <div className="flex-1 min-w-0 space-y-3">
              {!isScanning && combinedDetections.length === 0 && scanPhotos.every((p) => p.status === 'done') && (
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {t('scanNoIngredients')}
                </p>
              )}

              {combinedDetections.length > 0 && (
                <>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {locale === Locale.UZ
                      ? "Masalliq ustiga olib borsangiz, rasmdagi o'rni ajralib ko'rinadi. Bosib qo'shish yoki olib tashlash mumkin:"
                      : locale === Locale.RU
                      ? 'Наведите на продукт, чтобы подсветить его на фото. Нажмите, чтобы выбрать или убрать:'
                      : 'Hover an item to highlight it on the photo. Click to select or deselect:'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {combinedDetections.map((det) => {
                      const isSelected = selectedSet.has(det.ingredient.id);
                      const isHovered = hoveredDetectionId === det.ingredient.id;
                      return (
                        <button
                          key={det.ingredient.id}
                          type="button"
                          onMouseEnter={() => setHoveredDetectionId(det.ingredient.id)}
                          onMouseLeave={() => setHoveredDetectionId(null)}
                          onClick={() => onToggleIngredient(det.ingredient.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                              : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:border-emerald-500'
                          } ${isHovered ? 'ring-2 ring-amber-400 scale-[1.02]' : ''}`}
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
                </>
              )}

              {/* Quick "Add another photo" button in side panel when 1 photo */}
              {scanPhotos.length === 1 && !isScanning && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-white/80 dark:bg-stone-900/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>
                      {locale === Locale.UZ
                        ? `Yana rasm qo'shish (${scanPhotos.length}/${MAX_SCAN_PHOTOS})`
                        : locale === Locale.RU
                        ? `Добавить ещё фото (${scanPhotos.length}/${MAX_SCAN_PHOTOS})`
                        : `Add another photo (${scanPhotos.length}/${MAX_SCAN_PHOTOS})`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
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

      {/* Category Pills (cleanly wrapped, zero awkward scrollbar or clipped labels) */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            selectedCategory === null
              ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-xs'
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                isSelected
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-xs'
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
            <p className="text-xs text-stone-500 mb-2">
              {locale === Locale.UZ
                ? `"${searchQuery}" bo'yicha masalliq topilmadi.`
                : locale === Locale.RU
                ? `Ингредиент "${searchQuery}" не найден.`
                : `No ingredient found for "${searchQuery}".`}
            </p>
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

      {/* Floating Sticky Action Bar — keeps primary CTA visible without scrolling */}
      {selectedIngredients.length > 0 && (
        <div className="fixed bottom-16 md:bottom-5 left-3 right-3 md:left-72 md:right-8 z-30 pointer-events-none">
          <div className="max-w-5xl mx-auto pointer-events-auto bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-sage-200 dark:border-sage-800/80 shadow-2xl rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center min-w-7 h-7 px-2 rounded-xl bg-sage-700 text-white text-xs font-bold shrink-0">
                {selectedIngredients.length}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  {selectedIngredients
                    .slice(0, 4)
                    .map((i) => getName(i))
                    .join(', ')}
                  {selectedIngredients.length > 4 ? ` +${selectedIngredients.length - 4}` : ''}
                </p>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-[11px] font-medium text-stone-500 hover:text-culinary-terracotta transition"
                >
                  {t('clearAll')}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onFindRecipes}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-md transition shrink-0"
            >
              <Sparkles className="w-4 h-4 text-culinary-amber" />
              <span>{t('findRecipesBtn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
