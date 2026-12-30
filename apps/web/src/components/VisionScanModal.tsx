import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { DetectedIngredientItemDto, IngredientDto, Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

gsap.registerPlugin(useGSAP);

export const MAX_SCAN_PHOTOS = 5;

export interface ScannedPhotoItem {
  id: string;
  previewUrl: string;
  status: 'scanning' | 'done' | 'error';
  detections: DetectedIngredientItemDto[];
  inferenceMs?: number;
  modelName?: string;
  error?: string;
}

interface VisionScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale: Locale;
  isScanning: boolean;
  scanPhotos: ScannedPhotoItem[];
  scanLimitWarning: boolean;
  combinedDetections: DetectedIngredientItemDto[];
  selectedSet: Set<string>;
  onFilesPicked: (files: File[]) => void;
  onRemovePhoto: (photoId: string) => void;
  onClearAllPhotos: () => void;
  onToggleIngredient: (ingredientId: string) => void;
  onFindRecipes?: () => void;
}

/**
 * Normalizes confidence values that may arrive as either 0..1 or 0..100
 * into an integer percentage in [1, 100].
 */
function formatConfidencePct(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const normalized = raw <= 1 ? raw * 100 : raw;
  return Math.max(1, Math.min(100, Math.round(normalized)));
}

function formatInferenceDuration(ms: number): string {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  return `${Math.round(ms)} ms`;
}

function getConfidenceTier(pct: number): {
  barClass: string;
  pillClass: string;
  dotClass: string;
} {
  if (pct >= 80) {
    return {
      barClass: 'bg-emerald-400',
      pillClass: 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
      dotClass: 'bg-emerald-400',
    };
  }
  if (pct >= 55) {
    return {
      barClass: 'bg-teal-400',
      pillClass: 'bg-teal-500/18 text-teal-700 dark:text-teal-300 ring-1 ring-teal-500/30',
      dotClass: 'bg-teal-400',
    };
  }
  return {
    barClass: 'bg-amber-400',
    pillClass: 'bg-amber-500/18 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30',
    dotClass: 'bg-amber-400',
  };
}

export const VisionScanModal: React.FC<VisionScanModalProps> = ({
  isOpen,
  onClose,
  locale,
  isScanning,
  scanPhotos,
  scanLimitWarning,
  combinedDetections,
  selectedSet,
  onFilesPicked,
  onRemovePhoto,
  onClearAllPhotos,
  onToggleIngredient,
}) => {
  const t = getT(locale);
  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const detectionsListRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hoveredDetectionId, setHoveredDetectionId] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const getIngName = (ing: IngredientDto) => {
    if (locale === Locale.UZ) return ing.nameUz;
    if (locale === Locale.RU) return ing.nameRu;
    return ing.nameEn;
  };

  const detectionSignature = useMemo(
    () => combinedDetections.map((d) => `${d.ingredient.id}:${formatConfidencePct(d.confidence)}`).join(','),
    [combinedDetections],
  );

  // Modal entrance (Apple critically-damped smooth scale + rise)
  useGSAP(
    () => {
      if (!isOpen || !dialogRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          dialogRef.current,
          { opacity: 0, scale: 0.96, y: 14 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.34,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { scope: modalRootRef, dependencies: [isOpen] },
  );

  // Single orchestrated confidence-meter reveal when detections update
  useGSAP(
    () => {
      if (!isOpen || !detectionsListRef.current || combinedDetections.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.vision-det-card', {
          y: 10,
          opacity: 0,
          duration: 0.32,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
        gsap.from('.vision-conf-fill', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.55,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform',
        });
      });
    },
    {
      scope: detectionsListRef,
      dependencies: [isOpen, detectionSignature],
      revertOnUpdate: true,
    },
  );

  if (!isOpen) return null;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onFilesPicked(files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      onFilesPicked(files);
    }
  };

  const copy = {
    title:
      locale === Locale.UZ
        ? 'Rasmdan masalliq aniqlash'
        : locale === Locale.RU
        ? 'Определение по фото'
        : 'Detect Ingredients from Photo',
    subtitle:
      locale === Locale.UZ
        ? '1–5 tagacha muzlatgich yoki stol rasmini yuklang — 100% offline YOLO11m ishlaydi.'
        : locale === Locale.RU
        ? 'Загрузите 1–5 фото холодильника или стола — 100% офлайн YOLO11m.'
        : 'Upload 1–5 photos of your fridge or counter — powered by 100% offline YOLO11m.',
    uploadCta:
      locale === Locale.UZ
        ? 'Rasmlarni tanlang yoki shu yerga tashlang'
        : locale === Locale.RU
        ? 'Выберите фото или перетащите сюда'
        : 'Choose photos or drag & drop here',
    uploadHint:
      locale === Locale.UZ
        ? 'JPG, PNG, WEBP • 1–5 ta rasm • 2×2 SAHI kesish'
        : locale === Locale.RU
        ? 'JPG, PNG, WEBP • 1–5 фото • 2×2 SAHI нарезка'
        : 'JPG, PNG, WEBP • 1–5 images • 2×2 SAHI slicing',
    addMore:
      locale === Locale.UZ
        ? 'Yana rasm qo‘shish'
        : locale === Locale.RU
        ? 'Добавить фото'
        : 'Add more photos',
    applyDone:
      locale === Locale.UZ
        ? 'Tayyor — ro‘yxatga qaytish'
        : locale === Locale.RU
        ? 'Готово — к списку'
        : 'Done — return to basket',
    detectedLabel:
      locale === Locale.UZ
        ? 'Aniqlangan masalliqlar'
        : locale === Locale.RU
        ? 'Найденные ингредиенты'
        : 'Detected ingredients',
    autoAddedHint:
      locale === Locale.UZ
        ? 'Savatga qo‘shildi — ustiga bosib o‘zgartiring'
        : locale === Locale.RU
        ? 'Добавлены — нажмите, чтобы изменить'
        : 'Added to basket — tap any item to toggle',
    confidenceLabel:
      locale === Locale.UZ
        ? 'Aniqlik'
        : locale === Locale.RU
        ? 'Точность'
        : 'Confidence',
    clearPhotos:
      locale === Locale.UZ ? 'Tozalash' : locale === Locale.RU ? 'Очистить' : 'Clear',
    noDetections:
      locale === Locale.UZ
        ? 'Rasmdan aniq masalliq topilmadi — yorug‘roq yoki yaqinroq rasm yuklab ko‘ring.'
        : locale === Locale.RU
        ? 'Ингредиенты на фото не распознаны — попробуйте более чёткий снимок.'
        : 'No clear ingredients detected — try a brighter or closer photo.',
  };

  const canAddMore = scanPhotos.length < MAX_SCAN_PHOTOS;
  const isSinglePhoto = scanPhotos.length === 1;

  return (
    <div
      ref={modalRootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vision-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="liquid-glass-strong rounded-[28px] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 relative"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="vision-modal-title"
              className="text-xl font-bold tracking-[-0.02em]"
              style={{ color: 'var(--lg-ink-primary)' }}
            >
              {copy.title}
            </h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--lg-ink-secondary)' }}>
              {copy.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center text-sm hover:opacity-80 active:scale-95 transition shrink-0"
            style={{ color: 'var(--lg-ink-primary)' }}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleInputChange}
          className="hidden"
        />

        {/* Limit warning */}
        {scanLimitWarning && (
          <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t('scanMaxLimitWarning')}</span>
          </div>
        )}

        {/* Dropzone OR Live Detection Stage */}
        {scanPhotos.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative rounded-[22px] overflow-hidden border-2 border-dashed p-6 sm:p-8 cursor-pointer transition-all active:scale-[0.99] ${
              isDraggingOver
                ? 'border-emerald-500 bg-emerald-500/10 scale-[1.01]'
                : 'border-emerald-600/30 dark:border-emerald-400/25 bg-white/60 dark:bg-[#0f2119]/75 hover:border-emerald-500/60'
            }`}
          >
            {/* 2x2 SAHI Slicing Grid Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-emerald-500/25" />
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-emerald-500/25" />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center gap-4">
              {/* Studio Sample Trio Preview */}
              <div className="grid grid-cols-3 gap-3 w-full max-w-sm">
                {[
                  { src: '/ingredients/beef.jpg', label: "mol go'shti 96%" },
                  { src: '/ingredients/rice.jpg', label: 'guruch 94%' },
                  { src: '/ingredients/garlic.jpg', label: 'sarimsoq 91%' },
                ].map((sample) => (
                  <div
                    key={sample.label}
                    className="relative rounded-2xl p-2 bg-white border-2 border-emerald-500/75 shadow-sm flex flex-col items-center"
                  >
                    <span className="absolute -top-2 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-600 text-white tabular-nums truncate max-w-[90%]">
                      {sample.label}
                    </span>
                    <img
                      src={sample.src}
                      alt={sample.label}
                      className="w-14 h-14 sm:w-16 sm:h-16 object-contain mt-1"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold"
                  style={{
                    background: 'var(--lg-badge-soft-bg)',
                    color: 'var(--lg-badge-soft-ink)',
                  }}
                >
                  <Upload className="w-4 h-4" />
                  <span>{copy.uploadCta}</span>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                  {copy.uploadHint}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Toolbar: photo count + actions */}
            <div className="flex items-center justify-between gap-2">
              <div
                className="inline-flex items-center gap-2 text-xs font-bold"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                <Camera className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="tabular-nums">
                  {scanPhotos.length}/{MAX_SCAN_PHOTOS} {t('scanPhotosCount')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {canAddMore && !isScanning && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold liquid-glass-subtle hover:opacity-85 active:scale-95 transition"
                    style={{ color: 'var(--lg-badge-soft-ink)' }}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{copy.addMore}</span>
                  </button>
                )}
                {!isScanning && (
                  <button
                    type="button"
                    onClick={onClearAllPhotos}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 active:scale-95 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{copy.clearPhotos}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Uploaded Photos Grid (centered full-width for 1 photo, 2-col for multiple) */}
            <div className={`grid gap-3.5 ${isSinglePhoto ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {scanPhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className={`relative rounded-2xl overflow-hidden border bg-zinc-950/90 flex items-center justify-center group ${
                    isSinglePhoto ? 'min-h-[260px] max-h-[340px] p-2' : 'h-[220px] p-1.5'
                  }`}
                  style={{ borderColor: 'var(--lg-divider)' }}
                >
                  {/* Tight image-fitted stage so normalized YOLO bboxes align 1:1 with the photo */}
                  <div className="relative inline-flex items-center justify-center max-w-full max-h-full">
                    <img
                      src={photo.previewUrl}
                      alt={`Scanned photo ${index + 1}`}
                      className={`block rounded-xl w-auto h-auto max-w-full object-contain select-none ${
                        isSinglePhoto ? 'max-h-[320px]' : 'max-h-[204px]'
                      }`}
                    />

                    {/* 2x2 SAHI Slicing Grid during scan */}
                    {photo.status === 'scanning' && (
                      <>
                        <div className="absolute inset-0 pointer-events-none z-10 rounded-xl overflow-hidden">
                          <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-emerald-400/50" />
                          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-emerald-400/50" />
                        </div>
                        <div className="scan-line absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_14px_#35C978] z-20" />
                        <div className="absolute inset-0 rounded-xl bg-black/50 flex flex-col items-center justify-center text-white gap-1.5 z-20">
                          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                          <span className="text-[11px] font-bold">{t('scanningPhoto')}</span>
                        </div>
                      </>
                    )}

                    {/* Exact 1:1 Normalized YOLO Bounding Boxes */}
                    {photo.status === 'done' &&
                      photo.detections.map((det, dIdx) => {
                        if (!det.bbox || det.bbox.length < 4) return null;
                        const [x1, y1, x2, y2] = det.bbox;
                        const left = Math.max(0, Math.min(100, x1 * 100));
                        const top = Math.max(0, Math.min(100, y1 * 100));
                        const width = Math.max(3, Math.min(100 - left, (x2 - x1) * 100));
                        const height = Math.max(3, Math.min(100 - top, (y2 - y1) * 100));
                        const pct = formatConfidencePct(det.confidence);
                        const tier = getConfidenceTier(pct);
                        const isHighlighted = hoveredDetectionId === det.ingredient.id;
                        const isSel = selectedSet.has(det.ingredient.id);

                        // Keep label anchored inside the image bounds (never clipped at right/top edges)
                        const alignRight = left > 50;
                        const placeInsideTop = top < 14;

                        return (
                          <button
                            key={`${photo.id}-${det.ingredient.id}-${dIdx}`}
                            type="button"
                            onMouseEnter={() => setHoveredDetectionId(det.ingredient.id)}
                            onMouseLeave={() => setHoveredDetectionId(null)}
                            onClick={() => onToggleIngredient(det.ingredient.id)}
                            style={{
                              left: `${left}%`,
                              top: `${top}%`,
                              width: `${width}%`,
                              height: `${height}%`,
                            }}
                            className={`absolute rounded-lg border-2 transition-all duration-150 ${
                              isHighlighted
                                ? 'border-emerald-300 bg-emerald-400/20 z-30 shadow-[0_0_0_3px_rgba(52,211,153,0.28)]'
                                : isSel
                                ? 'border-emerald-400/90 bg-emerald-500/10 z-10 hover:z-20'
                                : 'border-white/75 bg-white/10 z-10 hover:z-20'
                            }`}
                          >
                            <span
                              className={`absolute ${
                                placeInsideTop ? 'top-1' : '-top-6'
                              } ${
                                alignRight ? 'right-0' : 'left-0'
                              } inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-950/85 text-white whitespace-nowrap shadow-md backdrop-blur-md ring-1 ${
                                isHighlighted ? 'ring-emerald-300/80' : 'ring-white/15'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tier.dotClass}`} />
                              <span>{getIngName(det.ingredient)}</span>
                              <span className="font-bold text-emerald-300 tabular-nums">{pct}%</span>
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  {/* Error overlay */}
                  {photo.status === 'error' && (
                    <div className="absolute inset-0 bg-red-950/85 flex flex-col items-center justify-center p-4 text-center text-white gap-1.5 z-30">
                      <AlertCircle className="w-5 h-5 text-red-300" />
                      <span className="text-xs font-semibold max-w-xs leading-relaxed">
                        {photo.error || t('scanError')}
                      </span>
                    </div>
                  )}

                  {/* Top-left photo pill + human-readable inference duration */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-30 pointer-events-none">
                    <span className="px-2 py-0.5 rounded-full bg-zinc-950/75 text-white text-[10px] font-bold tabular-nums backdrop-blur-md ring-1 ring-white/10">
                      #{index + 1}
                    </span>
                    {photo.inferenceMs !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-zinc-950/75 text-emerald-300 text-[10px] font-semibold tabular-nums backdrop-blur-md ring-1 ring-emerald-400/25">
                        {formatInferenceDuration(photo.inferenceMs)}
                      </span>
                    )}
                  </div>

                  {/* Top-right remove photo button */}
                  {!isScanning && (
                    <button
                      type="button"
                      onClick={() => onRemovePhoto(photo.id)}
                      className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-zinc-950/75 hover:bg-red-600 text-white flex items-center justify-center active:scale-90 transition z-30 backdrop-blur-md ring-1 ring-white/10"
                      aria-label="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Combined Detected Ingredient Confidence Cards */}
            {combinedDetections.length > 0 && (
              <div
                ref={detectionsListRef}
                className="liquid-glass rounded-2xl p-4 space-y-3"
                style={{ borderColor: 'var(--lg-divider)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-bold tracking-tight"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {copy.detectedLabel}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
                      style={{
                        background: 'var(--lg-badge-soft-bg)',
                        color: 'var(--lg-badge-soft-ink)',
                      }}
                    >
                      {combinedDetections.length}
                    </span>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                    {copy.autoAddedHint}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {combinedDetections.map((det) => {
                    const isSel = selectedSet.has(det.ingredient.id);
                    const isHighlighted = hoveredDetectionId === det.ingredient.id;
                    const pct = formatConfidencePct(det.confidence);
                    const tier = getConfidenceTier(pct);

                    return (
                      <button
                        key={det.ingredient.id}
                        type="button"
                        onMouseEnter={() => setHoveredDetectionId(det.ingredient.id)}
                        onMouseLeave={() => setHoveredDetectionId(null)}
                        onClick={() => onToggleIngredient(det.ingredient.id)}
                        aria-pressed={isSel}
                        className={`vision-det-card group w-full text-left rounded-2xl px-3.5 py-2.5 transition-all duration-150 active:scale-[0.98] border ${
                          isSel
                            ? 'bg-emerald-500/12 dark:bg-emerald-400/10 border-emerald-500/45'
                            : 'liquid-glass-subtle border-transparent opacity-75 hover:opacity-100'
                        } ${
                          isHighlighted ? 'ring-2 ring-emerald-400/50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                isSel
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-black/10 dark:bg-white/10 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3 stroke-[2.8]" />
                            </span>
                            <span
                              className="text-xs font-semibold truncate"
                              style={{ color: 'var(--lg-ink-primary)' }}
                            >
                              {getIngName(det.ingredient)}
                            </span>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${tier.pillClass}`}
                            title={copy.confidenceLabel}
                          >
                            {pct}%
                          </span>
                        </div>

                        {/* Precision confidence meter */}
                        <div className="mt-2 h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`vision-conf-fill h-full rounded-full ${tier.barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty detections notice after finished scanning */}
            {!isScanning &&
              scanPhotos.every((p) => p.status === 'done') &&
              combinedDetections.length === 0 && (
                <div
                  className="liquid-glass rounded-2xl p-4 text-center text-xs"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.noDetections}
                </div>
              )}
          </div>
        )}

        {/* Footer Actions */}
        <div
          className="flex items-center justify-between gap-3 pt-3 border-t"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          <button
            type="button"
            disabled={isScanning}
            onClick={() => fileInputRef.current?.click()}
            className="btn-liquid-frosted rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 active:scale-[0.98] transition-transform duration-100 disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
            <span>
              {scanPhotos.length === 0
                ? locale === Locale.UZ
                  ? 'Rasm yuklash'
                  : locale === Locale.RU
                  ? 'Загрузить фото'
                  : 'Upload photos'
                : copy.addMore}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="btn-liquid-nutri rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 active:scale-[0.98] transition-transform duration-100"
          >
            <Check className="w-4 h-4" />
            <span>{copy.applyDone}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
