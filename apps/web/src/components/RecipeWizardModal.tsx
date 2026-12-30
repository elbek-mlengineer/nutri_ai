import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Save,
  Upload,
  Link2,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Difficulty,
  Locale,
  PrivateRecipeDto,
  PrivateRecipeInputDto,
  PrivateRecipeStatus,
} from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { getT } from '../lib/i18n.js';
import { useToast } from './ToastProvider.js';

interface RecipeWizardModalProps {
  initialRecipe?: PrivateRecipeDto | null;
  onClose: () => void;
  onSaved: () => void;
  locale: Locale;
}

export const RecipeWizardModal: React.FC<RecipeWizardModalProps> = ({
  initialRecipe,
  onClose,
  onSaved,
  locale,
}) => {
  const t = getT(locale);
  const toast = useToast();
  const [currentStage, setCurrentStage] = useState(1);

  // Form State
  const [title, setTitle] = useState(initialRecipe?.title || '');
  const [description, setDescription] = useState(initialRecipe?.description || '');
  const [prepTime, setPrepTime] = useState<number>(initialRecipe?.prepTimeMinutes || 15);
  const [cookTime, setCookTime] = useState<number>(initialRecipe?.cookTimeMinutes || 30);
  const [servings, setServings] = useState<number>(initialRecipe?.servings || 4);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialRecipe?.difficulty || Difficulty.MEDIUM);
  const [imageUrl, setImageUrl] = useState(initialRecipe?.imageUrl || '');
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageFileSelect = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError(t('wizardUploadFormatErr'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError(t('wizardUploadSizeErr'));
      return;
    }

    try {
      setUploadingImage(true);
      const uploaded = await api.uploadImage(file);
      setImageUrl(uploaded.url);
    } catch (err: any) {
      setUploadError(err.message || t('wizardUploadGenericErr'));
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const [ingredients, setIngredients] = useState<
    { name: string; amount: string; unit: string; displayOrder: number }[]
  >(
    initialRecipe?.ingredients?.length
      ? initialRecipe.ingredients
      : [{ name: '', amount: '', unit: '', displayOrder: 1 }],
  );

  const [steps, setSteps] = useState<
    { stepNumber: number; instruction: string; durationMinutes?: number | null }[]
  >(
    initialRecipe?.steps?.length
      ? initialRecipe.steps
      : [{ stepNumber: 1, instruction: '', durationMinutes: 5 }],
  );

  const [autoSaveStatus, setAutoSaveStatus] = useState<string>(() => t('wizardSaved'));
  const [savedId, setSavedId] = useState<string | null>(initialRecipe?.id || null);
  const [revision, setRevision] = useState<number>(initialRecipe?.revision || 1);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const storageKey = `rf_private_recipe_draft:${initialRecipe?.id || 'new'}`;
  const isFirstRenderRef = useRef(true);
  const currentStageRef = useRef(currentStage);
  currentStageRef.current = currentStage;
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!backdropRef.current || !dialogRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
      gsap.fromTo(
        dialogRef.current,
        { opacity: 0, y: 18, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
    },
    { scope: backdropRef },
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  interface LocalDraftSnapshot {
    title: string;
    description: string;
    prepTime: number;
    cookTime: number;
    servings: number;
    difficulty: Difficulty;
    imageUrl: string;
    ingredients: { name: string; amount: string; unit: string; displayOrder: number }[];
    steps: { stepNumber: number; instruction: string; durationMinutes?: number | null }[];
    currentStage: number;
    savedId: string | null;
    revision: number;
    updatedAt: number;
  }

  const [recoverableDraft, setRecoverableDraft] = useState<LocalDraftSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LocalDraftSnapshot;
      const hasContent =
        Boolean(parsed.title?.trim()) ||
        Boolean(parsed.description?.trim()) ||
        Boolean(parsed.imageUrl?.trim()) ||
        Boolean(parsed.ingredients?.some((i) => i.name.trim())) ||
        Boolean(parsed.steps?.some((s) => s.instruction.trim()));
      if (!hasContent) return null;
      if (initialRecipe?.updatedAt) {
        const serverTs = new Date(initialRecipe.updatedAt).getTime();
        if (!Number.isNaN(serverTs) && parsed.updatedAt <= serverTs) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const clearLocalDraft = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
  };

  const handleRestoreDraft = () => {
    if (!recoverableDraft) return;
    setTitle(recoverableDraft.title || '');
    setDescription(recoverableDraft.description || '');
    setPrepTime(recoverableDraft.prepTime || 15);
    setCookTime(recoverableDraft.cookTime || 30);
    setServings(recoverableDraft.servings || 4);
    setDifficulty(recoverableDraft.difficulty || Difficulty.MEDIUM);
    setImageUrl(recoverableDraft.imageUrl || '');
    if (recoverableDraft.ingredients?.length) {
      setIngredients(recoverableDraft.ingredients);
    }
    if (recoverableDraft.steps?.length) {
      setSteps(recoverableDraft.steps);
    }
    if (recoverableDraft.currentStage >= 1 && recoverableDraft.currentStage <= 5) {
      setCurrentStage(recoverableDraft.currentStage);
    }
    if (recoverableDraft.savedId && !savedId) {
      setSavedId(recoverableDraft.savedId);
    }
    if (recoverableDraft.revision) {
      setRevision(recoverableDraft.revision);
    }
    setRecoverableDraft(null);
    setAutoSaveStatus(t('wizardRestored'));
  };

  const handleDismissDraft = () => {
    clearLocalDraft();
    setRecoverableDraft(null);
  };

  // Instant Local Backup + Debounced Server Autosave Effect
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const hasContent =
      Boolean(title.trim()) ||
      Boolean(description.trim()) ||
      Boolean(imageUrl.trim()) ||
      ingredients.some((i) => i.name.trim().length > 0) ||
      steps.some((s) => s.instruction.trim().length > 0);

    if (!hasContent) {
      clearLocalDraft();
      setHasUnsavedChanges(false);
      return;
    }

    // 1. Immediately save to localStorage so accidental refresh never loses work
    const snapshot: LocalDraftSnapshot = {
      title,
      description,
      prepTime,
      cookTime,
      servings,
      difficulty,
      imageUrl,
      ingredients,
      steps,
      currentStage: currentStageRef.current,
      savedId,
      revision,
      updatedAt: Date.now(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {}

    setHasUnsavedChanges(true);
    setAutoSaveStatus(title.trim() ? t('wizardSavedLocalPending') : t('wizardSavedLocal'));

    // 2. Debounced server sync (requires title)
    if (!title.trim()) return;

    const timeout = setTimeout(async () => {
      try {
        setAutoSaveStatus(t('wizardSaving'));
        const payload: PrivateRecipeInputDto = {
          title,
          description,
          prepTimeMinutes: Number(prepTime),
          cookTimeMinutes: Number(cookTime),
          servings: Number(servings),
          difficulty,
          imageUrl,
          ingredients: ingredients.filter((i) => i.name.trim().length > 0),
          steps: steps.filter((s) => s.instruction.trim().length > 0),
          status: PrivateRecipeStatus.DRAFT,
          revision,
        };

        if (savedId) {
          const res = await api.updateMyRecipe(savedId, payload);
          setRevision(res.revision);
        } else {
          const res = await api.createMyRecipe(payload);
          setSavedId(res.id);
          setRevision(res.revision);
        }
        clearLocalDraft();
        setHasUnsavedChanges(false);
        setAutoSaveStatus(t('wizardSavedServer'));
      } catch (err: any) {
        setAutoSaveStatus(t('wizardSavedOffline'));
      }
    }, 1500);

    return () => clearTimeout(timeout);
  }, [title, description, prepTime, cookTime, servings, difficulty, imageUrl, ingredients, steps]);

  // Warn before accidental browser refresh / tab close when unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges && !uploadingImage) return;
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges, uploadingImage]);

  const addIngredientRow = () => {
    setIngredients([
      ...ingredients,
      { name: '', amount: '', unit: '', displayOrder: ingredients.length + 1 },
    ]);
  };

  const removeIngredientRow = (index: number) => {
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  const addStepRow = () => {
    setSteps([
      ...steps,
      { stepNumber: steps.length + 1, instruction: '', durationMinutes: 5 },
    ]);
  };

  const removeStepRow = (index: number) => {
    setSteps(steps.filter((_, i) => i !== index));
  };

  const handleFinalize = async () => {
    if (!title.trim()) {
      toast.warning(t('wizardNameRequiredAlert'));
      return;
    }

    const payload: PrivateRecipeInputDto = {
      title,
      description,
      prepTimeMinutes: Number(prepTime),
      cookTimeMinutes: Number(cookTime),
      servings: Number(servings),
      difficulty,
      imageUrl,
      ingredients: ingredients.filter((i) => i.name.trim().length > 0),
      steps: steps.filter((s) => s.instruction.trim().length > 0),
      status: PrivateRecipeStatus.READY,
      revision,
    };

    if (savedId) {
      await api.updateMyRecipe(savedId, payload);
    } else {
      await api.createMyRecipe(payload);
    }

    clearLocalDraft();
    setHasUnsavedChanges(false);
    onSaved();
    onClose();
  };

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-wizard-title"
        className="liquid-glass-strong rounded-[30px] max-w-2xl w-full shadow-2xl overflow-hidden my-6"
      >
        {/* Header with Nutri Emerald Gradient Progress Bar */}
        <div
          className="px-6 pt-5 pb-4 border-b space-y-3"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          {/* 5-step Apple Gradient Progress Strip */}
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((step) => (
              <div
                key={step}
                className="h-1.5 rounded-full overflow-hidden bg-emerald-950/10 dark:bg-emerald-300/15"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: step <= currentStage ? '100%' : '0%',
                    background: 'var(--gradient-primary)',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="recipe-wizard-title"
                className="text-base sm:text-lg font-bold tracking-tight"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {initialRecipe ? t('wizardEditTitle') : t('wizardTitle')}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className="text-xs font-medium tabular-nums"
                  style={{ color: 'var(--lg-ink-muted)' }}
                >
                  {t('wizardStageOf')} {currentStage} / 5
                </span>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    background: 'var(--lg-badge-soft-bg)',
                    color: 'var(--lg-badge-soft-ink)',
                  }}
                >
                  {autoSaveStatus}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center hover:opacity-80 transition shrink-0"
              style={{ color: 'var(--lg-ink-primary)' }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Wizard Step Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {recoverableDraft && (
            <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  {t('wizardDraftFoundTitle')}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                  {recoverableDraft.title ? `"${recoverableDraft.title}" — ` : ''}
                  {t('wizardStageOf')} {recoverableDraft.currentStage} — {t('wizardDraftStoppedAt')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
                >
                  {t('wizardRestoreBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleDismissDraft}
                  className="px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

          {/* Stage 1: Basic Info */}
          {currentStage === 1 && (
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                1. {t('wizardStep1')}
              </h3>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                  {t('wizardDishNameLabel')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('wizardDishNamePlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                  {t('wizardDescLabel')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('wizardDescPlaceholder')}
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    {t('wizardPrepMinLabel')}
                  </label>
                  <input
                    type="number"
                    value={prepTime}
                    onChange={(e) => setPrepTime(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    {t('wizardCookMinLabel')}
                  </label>
                  <input
                    type="number"
                    value={cookTime}
                    onChange={(e) => setCookTime(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    {t('wizardServingsLabel')}
                  </label>
                  <input
                    type="number"
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    {t('difficulty')}
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm"
                  >
                    <option value={Difficulty.EASY}>{t('easy')}</option>
                    <option value={Difficulty.MEDIUM}>{t('medium')}</option>
                    <option value={Difficulty.HARD}>{t('hard')}</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Stage 2: Ingredients */}
          {currentStage === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                  2. {t('wizardStep2')}
                </h3>
                <button
                  onClick={addIngredientRow}
                  className="text-xs font-semibold text-sage-700 hover:text-sage-800 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('addIngredientRow')}</span>
                </button>
              </div>

              <div className="space-y-2">
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder={t('wizardIngNamePlaceholder')}
                      value={ing.name}
                      onChange={(e) => {
                        const copy = [...ingredients];
                        copy[idx].name = e.target.value;
                        setIngredients(copy);
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-xs"
                    />
                    <input
                      type="text"
                      placeholder={t('wizardIngAmountPlaceholder')}
                      value={ing.amount}
                      onChange={(e) => {
                        const copy = [...ingredients];
                        copy[idx].amount = e.target.value;
                        setIngredients(copy);
                      }}
                      className="w-24 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-xs"
                    />
                    <input
                      type="text"
                      placeholder={t('wizardIngUnitPlaceholder')}
                      value={ing.unit}
                      onChange={(e) => {
                        const copy = [...ingredients];
                        copy[idx].unit = e.target.value;
                        setIngredients(copy);
                      }}
                      className="w-20 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-xs"
                    />
                    {ingredients.length > 1 && (
                      <button
                        onClick={() => removeIngredientRow(idx)}
                        className="p-2 text-stone-400 hover:text-culinary-terracotta"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 3: Steps */}
          {currentStage === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                  3. {t('wizardStep3')}
                </h3>
                <button
                  onClick={addStepRow}
                  className="text-xs font-semibold text-sage-700 hover:text-sage-800 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('addStepRow')}</span>
                </button>
              </div>

              <div className="space-y-3">
                {steps.map((st, idx) => (
                  <div key={idx} className="p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl border border-stone-200 dark:border-stone-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        {locale === Locale.EN ? `${t('wizardStepNum')} ${idx + 1}` : `${idx + 1}-${t('wizardStepNum')}`}
                      </span>
                      {steps.length > 1 && (
                        <button
                          onClick={() => removeStepRow(idx)}
                          className="text-stone-400 hover:text-culinary-terracotta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      value={st.instruction}
                      onChange={(e) => {
                        const copy = [...steps];
                        copy[idx].instruction = e.target.value;
                        setSteps(copy);
                      }}
                      placeholder={t('wizardStepPlaceholder')}
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-xs outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage 4: Media & Additional */}
          {currentStage === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                  {t('wizardMediaTitle')}
                </h3>
                <span className="text-[11px] text-stone-400">{t('wizardOptionalBadge')}</span>
              </div>

              {/* Mode switcher: Device upload vs URL */}
              <div className="inline-flex items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('upload');
                    setUploadError(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    imageMode === 'upload'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                      : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('wizardUploadFromDevice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('url');
                    setUploadError(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    imageMode === 'url'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                      : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{t('wizardUrlLink')}</span>
                </button>
              </div>

              {imageMode === 'upload' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleImageFileSelect(e.target.files?.[0])}
                    className="hidden"
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !uploadingImage && fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !uploadingImage) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      handleImageFileSelect(file);
                    }}
                    className={`w-full rounded-2xl border-2 border-dashed p-6 text-center transition cursor-pointer ${
                      isDragging
                        ? 'border-sage-600 bg-sage-50/70 dark:bg-sage-900/20'
                        : 'border-stone-300 dark:border-stone-700 hover:border-sage-500 bg-stone-50/60 dark:bg-stone-800/40'
                    }`}
                  >
                    {uploadingImage ? (
                      <div className="flex flex-col items-center gap-2 py-2">
                        <Loader2 className="w-7 h-7 text-sage-700 animate-spin" />
                        <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {t('wizardUploading')}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="w-11 h-11 rounded-full bg-sage-100 dark:bg-sage-900/40 flex items-center justify-center text-sage-700 dark:text-sage-400 mb-1">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                          {t('wizardDropzoneTitle')}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {t('wizardDropzoneHint')}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    {t('wizardImageUrlLabel')}
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm outline-none"
                  />
                </div>
              )}

              {uploadError && (
                <p className="text-xs font-medium text-culinary-terracotta bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3 py-2">
                  {uploadError}
                </p>
              )}

              {imageUrl && (
                <div className="relative w-full h-48 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800">
                  <img src={imageUrl} alt={title || t('wizardUntitledDish')} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-900/75 hover:bg-stone-900 text-white text-xs font-semibold shadow-sm transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('wizardRemoveImage')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Stage 5: Preview & Finalize */}
          {currentStage === 5 && (
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                {t('wizardPreviewTitle')}
              </h3>

              <div className="p-4 bg-cream-50 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700">
                {imageUrl && (
                  <div className="w-full h-40 rounded-xl overflow-hidden mb-3 border border-stone-200 dark:border-stone-700">
                    <img src={imageUrl} alt={title || t('wizardUntitledDish')} className="w-full h-full object-cover" />
                  </div>
                )}
                <h4 className="font-bold text-base text-stone-900 dark:text-white mb-1">
                  {title || t('wizardUntitledDish')}
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-400 mb-3">
                  {description || t('wizardNoDescription')}
                </p>

                <div className="flex gap-4 text-xs text-stone-500 mb-4 font-medium">
                  <span>⏱ {prepTime + cookTime} {t('wizardMinutesUnit')}</span>
                  <span>👥 {servings} {t('wizardServingsUnit')}</span>
                  <span>⚡ {t(difficulty.toLowerCase() as any)}</span>
                </div>

                <div className="mb-3">
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    {t('wizardStep2')} ({ingredients.filter((i) => i.name).length}):
                  </span>
                  <ul className="text-xs text-stone-600 dark:text-stone-400 list-disc list-inside">
                    {ingredients.filter((i) => i.name).map((ing, idx) => (
                      <li key={idx}>
                        {ing.name} — {ing.amount} {ing.unit}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    {t('wizardStep3')} ({steps.filter((s) => s.instruction).length}):
                  </span>
                  <ol className="text-xs text-stone-600 dark:text-stone-400 list-decimal list-inside space-y-1">
                    {steps.filter((s) => s.instruction).map((st, idx) => (
                      <li key={idx}>{st.instruction}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div
          className="px-6 py-4 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          <button
            type="button"
            onClick={() => setCurrentStage(Math.max(1, currentStage - 1))}
            disabled={currentStage === 1}
            className="btn-liquid-frosted rounded-full px-4 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-35 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t('wizardBackBtn')}</span>
          </button>

          <div className="flex items-center gap-2">
            {currentStage < 5 ? (
              <button
                type="button"
                onClick={() => setCurrentStage(currentStage + 1)}
                className="btn-liquid-nutri rounded-full px-5 py-2.5 text-xs font-bold flex items-center gap-1.5"
              >
                <span>{t('wizardNextBtn')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalize}
                className="btn-liquid-nutri rounded-full px-6 py-2.5 text-xs font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('finalizeRecipe')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
