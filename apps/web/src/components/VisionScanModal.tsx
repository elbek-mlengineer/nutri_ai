import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { DetectedIngredientItemDto, IngredientDto, Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hoveredDetectionId, setHoveredDetectionId] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const getIngName = (ing: IngredientDto) => {
    if (locale === Locale.UZ) return ing.nameUz;
    if (locale === Locale.RU) return ing.nameRu;
    return ing.nameEn;
  };

  useGSAP(
    () => {
      if (!isOpen || !dialogRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          dialogRef.current,
          { opacity: 0, scale: 0.94, y: 18 },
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
        ? 'Avtomatik savatga qo‘shildi — ustiga bosib o‘zgartirishingiz mumkin'
        : locale === Locale.RU
        ? 'Автоматически добавлены — нажмите, чтобы изменить'
        : 'Auto-added to your basket — tap any chip to toggle',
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

  return (
    <div
      ref={modalRootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vision-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="liquid-glass-strong rounded-[32px] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-5 relative"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1.5"
              style={{
                background: 'var(--lg-badge-soft-bg)',
                color: 'var(--lg-badge-soft-ink)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              <span>YOLO11m + YOLOE-11L • 2×2 Slicing</span>
            </div>
            <h3
              id="vision-modal-title"
              className="text-xl font-bold tracking-tight"
              style={{ color: 'var(--lg-ink-primary)' }}
            >
              {copy.title}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--lg-ink-secondary)' }}>
              {copy.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center text-sm hover:opacity-80 transition shrink-0"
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

        {/* Dropzone OR Live Detection Grid */}
        {scanPhotos.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative rounded-[26px] overflow-hidden border-2 border-dashed p-6 sm:p-8 cursor-pointer transition-all ${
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
            {/* Uploaded Photos with SAHI Slicing + Interactive YOLO Bounding Boxes */}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold liquid-glass-subtle hover:opacity-85 transition"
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{copy.clearPhotos}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {scanPhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="relative rounded-2xl overflow-hidden border bg-black/85 aspect-[4/3] group"
                  style={{ borderColor: 'var(--lg-divider)' }}
                >
                  <img
                    src={photo.previewUrl}
                    alt={`Scanned photo ${index + 1}`}
                    className="w-full h-full object-contain"
                  />

                  {/* 2x2 SAHI Slicing Grid during scan */}
                  {photo.status === 'scanning' && (
                    <>
                      <div className="absolute inset-0 pointer-events-none z-10">
                        <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-emerald-400/50" />
                        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-emerald-400/50" />
                      </div>
                      <div className="scan-line absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_14px_#35C978] z-20" />
                      <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center text-white gap-1.5 z-20">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                        <span className="text-[11px] font-bold">{t('scanningPhoto')}</span>
                      </div>
                    </>
                  )}

                  {/* Real Normalized YOLO Bounding Boxes */}
                  {photo.status === 'done' &&
                    photo.detections.map((det, dIdx) => {
                      if (!det.bbox || det.bbox.length < 4) return null;
                      const [x1, y1, x2, y2] = det.bbox;
                      const left = Math.max(0, Math.min(100, x1 * 100));
                      const top = Math.max(0, Math.min(100, y1 * 100));
                      const width = Math.max(2, Math.min(100 - left, (x2 - x1) * 100));
                      const height = Math.max(2, Math.min(100 - top, (y2 - y1) * 100));
                      const isHighlighted = hoveredDetectionId === det.ingredient.id;
                      const isSel = selectedSet.has(det.ingredient.id);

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
                          className={`absolute rounded-lg border-2 transition-all ${
                            isHighlighted
                              ? 'border-lime-300 bg-lime-400/25 z-20 shadow-[0_0_16px_rgba(197,243,106,0.65)]'
                              : isSel
                              ? 'border-emerald-400 bg-emerald-500/15 z-10'
                              : 'border-white/70 bg-white/10 z-10'
                          }`}
                        >
                          <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 text-white whitespace-nowrap shadow tabular-nums">
                            {getIngName(det.ingredient)} {Math.round(det.confidence * 100)}%
                          </span>
                        </button>
                      );
                    })}

                  {/* Error overlay */}
                  {photo.status === 'error' && (
                    <div className="absolute inset-0 bg-red-950/80 flex flex-col items-center justify-center p-3 text-center text-white gap-1">
                      <AlertCircle className="w-5 h-5 text-red-300" />
                      <span className="text-[11px] font-semibold">
                        {photo.error || t('scanError')}
                      </span>
                    </div>
                  )}

                  {/* Top-left photo pill + inference time */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 z-30">
                    <span className="px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold tabular-nums backdrop-blur-md">
                      #{index + 1}
                    </span>
                    {photo.inferenceMs !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600/85 text-white text-[10px] font-semibold tabular-nums backdrop-blur-md">
                        {Math.round(photo.inferenceMs)} ms
                      </span>
                    )}
                  </div>

                  {/* Top-right remove photo button */}
                  {!isScanning && (
                    <button
                      type="button"
                      onClick={() => onRemovePhoto(photo.id)}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 hover:bg-red-600 text-white flex items-center justify-center transition z-30 backdrop-blur-md"
                      aria-label="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Combined Detected Ingredient Chips */}
            {combinedDetections.length > 0 && (
              <div
                className="liquid-glass rounded-2xl p-4 space-y-2.5"
                style={{ borderColor: 'var(--lg-divider)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    {copy.detectedLabel} ({combinedDetections.length})
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                    {copy.autoAddedHint}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {combinedDetections.map((det) => {
                    const isSel = selectedSet.has(det.ingredient.id);
                    return (
                      <button
                        key={det.ingredient.id}
                        type="button"
                        onMouseEnter={() => setHoveredDetectionId(det.ingredient.id)}
                        onMouseLeave={() => setHoveredDetectionId(null)}
                        onClick={() => onToggleIngredient(det.ingredient.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 ${
                          isSel ? 'pill-nutri-active' : 'liquid-glass-subtle'
                        }`}
                        style={!isSel ? { color: 'var(--lg-ink-primary)' } : undefined}
                      >
                        {isSel && <Check className="w-3.5 h-3.5" />}
                        <span>{getIngName(det.ingredient)}</span>
                        <span className="text-[10px] opacity-80 tabular-nums">
                          {Math.round(det.confidence * 100)}%
                        </span>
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
          className="flex items-center justify-between gap-3 pt-2 border-t"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          <button
            type="button"
            disabled={isScanning}
            onClick={() => fileInputRef.current?.click()}
            className="btn-liquid-frosted rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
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
            className="btn-liquid-nutri rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>{copy.applyDone}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
