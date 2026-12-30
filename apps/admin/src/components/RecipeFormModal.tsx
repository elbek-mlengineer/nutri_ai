import { isManagedRecipeImagePath, resolveRecipeImageUrl } from '../lib/recipe-image-url.js';
import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Upload,
  Loader2,
  BookOpen,
  Layers,
  ListOrdered,
} from 'lucide-react';
import { CuisineType, Difficulty } from '@recipe-finder/contracts';
import { adminApi } from '../lib/admin-api.js';

interface RecipeIngredientDraft {
  key: string;
  ingredientId: string;
  amountNumeric: string;
  amountDisplay: string;
  unit: string;
  isRequired: boolean;
  isPrimary: boolean;
  notes: string;
}

interface RecipeStepDraft {
  key: string;
  instructionUz: string;
  instructionRu: string;
  instructionEn: string;
  durationMinutes: string;
  imageUrl: string;
}

interface RecipeFormModalProps {
  recipe?: any | null;
  onClose: () => void;
  onSaved: (savedRecipe: any, isEdit: boolean) => void;
}

type FormTab = 'basic' | 'ingredients' | 'steps';

const UNIT_SUGGESTIONS = [
  'g',
  'kg',
  'ml',
  'l',
  'dona',
  'osh qoshiq',
  'choy qoshiq',
  'stakan',
  "bo'lak",
  "ta'bga ko'ra",
];

const makeKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const RecipeFormModal: React.FC<RecipeFormModalProps> = ({
  recipe,
  onClose,
  onSaved,
}) => {
  const isEdit = Boolean(recipe?.id);

  const [activeTab, setActiveTab] = useState<FormTab>('basic');
  const [canonicalIngredients, setCanonicalIngredients] = useState<any[]>([]);
  const [isLoadingIngredients, setIsLoadingIngredients] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Basic fields
  const [titleUz, setTitleUz] = useState(recipe?.titleUz || '');
  const [titleRu, setTitleRu] = useState(recipe?.titleRu || '');
  const [titleEn, setTitleEn] = useState(recipe?.titleEn || '');
  const [descriptionUz, setDescriptionUz] = useState(recipe?.descriptionUz || '');
  const [descriptionRu, setDescriptionRu] = useState(recipe?.descriptionRu || '');
  const [descriptionEn, setDescriptionEn] = useState(recipe?.descriptionEn || '');
  const [cuisine, setCuisine] = useState<CuisineType>(recipe?.cuisine || CuisineType.UZBEK);
  const [difficulty, setDifficulty] = useState<Difficulty>(
    recipe?.difficulty || Difficulty.MEDIUM,
  );
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(
    String(recipe?.prepTimeMinutes ?? 15),
  );
  const [cookTimeMinutes, setCookTimeMinutes] = useState(
    String(recipe?.cookTimeMinutes ?? 30),
  );
  const [baseServings, setBaseServings] = useState(String(recipe?.baseServings ?? 4));
  const [featuredImage, setFeaturedImage] = useState(recipe?.featuredImage || '');

  // Ingredients
  const [ingredients, setIngredients] = useState<RecipeIngredientDraft[]>(() => {
    if (recipe?.ingredients?.length) {
      return [...recipe.ingredients]
        .sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map((ing: any) => ({
          key: ing.id || makeKey(),
          ingredientId: ing.ingredientId || '',
          amountNumeric: ing.amountNumeric !== null && ing.amountNumeric !== undefined ? String(ing.amountNumeric) : '',
          amountDisplay: ing.amountDisplay || '',
          unit: ing.unit || '',
          isRequired: ing.isRequired ?? true,
          isPrimary: ing.isPrimary ?? true,
          notes: ing.notes || '',
        }));
    }
    return [];
  });

  // Steps
  const [steps, setSteps] = useState<RecipeStepDraft[]>(() => {
    if (recipe?.steps?.length) {
      return [...recipe.steps]
        .sort((a: any, b: any) => (a.stepNumber ?? 0) - (b.stepNumber ?? 0))
        .map((step: any) => ({
          key: step.id || makeKey(),
          instructionUz: step.instructionUz || '',
          instructionRu: step.instructionRu || '',
          instructionEn: step.instructionEn || '',
          durationMinutes:
            step.durationMinutes !== null && step.durationMinutes !== undefined
              ? String(step.durationMinutes)
              : '',
          imageUrl: step.imageUrl || '',
        }));
    }
    return [
      {
        key: makeKey(),
        instructionUz: '',
        instructionRu: '',
        instructionEn: '',
        durationMinutes: '',
        imageUrl: '',
      },
    ];
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setIsLoadingIngredients(true);
        const list = await adminApi.listIngredients();
        if (mounted) setCanonicalIngredients(list);
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setIsLoadingIngredients(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const addIngredient = () => {
    setIngredients((prev) => [
      ...prev,
      {
        key: makeKey(),
        ingredientId: canonicalIngredients[0]?.id || '',
        amountNumeric: '',
        amountDisplay: '',
        unit: 'g',
        isRequired: true,
        isPrimary: true,
        notes: '',
      },
    ]);
  };

  const updateIngredient = (key: string, patch: Partial<RecipeIngredientDraft>) => {
    setIngredients((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const removeIngredient = (key: string) => {
    setIngredients((prev) => prev.filter((item) => item.key !== key));
  };

  const moveIngredient = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= ingredients.length) return;
    setIngredients((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return copy;
    });
  };

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      {
        key: makeKey(),
        instructionUz: '',
        instructionRu: '',
        instructionEn: '',
        durationMinutes: '',
        imageUrl: '',
      },
    ]);
  };

  const updateStep = (key: string, patch: Partial<RecipeStepDraft>) => {
    setSteps((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const removeStep = (key: string) => {
    setSteps((prev) => prev.filter((item) => item.key !== key));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return copy;
    });
  };

  const handleUploadImage = async (
    file: File | undefined,
    target: 'featured' | string,
  ) => {
    if (!file) return;
    setError(null);
    try {
      setUploadingTarget(target);
      const uploaded = await adminApi.uploadImage(file);
      if (target === 'featured') {
        setFeaturedImage(uploaded.url);
      } else {
        updateStep(target, { imageUrl: uploaded.url });
      }
    } catch (err: any) {
      setError(err.message || "Rasmni yuklab bo'lmadi (maksimum 5MB, JPG/PNG/WebP)");
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!titleUz.trim() || !titleEn.trim()) {
      setActiveTab('basic');
      setError("O'zbekcha va Inglizcha nomlarni to'ldirish majburiy.");
      return;
    }

    const payload = {
      titleUz: titleUz.trim(),
      titleRu: (titleRu || titleUz).trim(),
      titleEn: titleEn.trim(),
      descriptionUz: descriptionUz.trim() || null,
      descriptionRu: descriptionRu.trim() || null,
      descriptionEn: descriptionEn.trim() || null,
      cuisine,
      difficulty,
      prepTimeMinutes: Math.max(0, Number(prepTimeMinutes) || 0),
      cookTimeMinutes: Math.max(0, Number(cookTimeMinutes) || 0),
      baseServings: Math.max(1, Number(baseServings) || 4),
      featuredImage: featuredImage.trim() || null,
      ingredients: ingredients
        .filter((ing) => ing.ingredientId)
        .map((ing) => ({
          ingredientId: ing.ingredientId,
          amountNumeric: ing.amountNumeric !== '' ? Number(ing.amountNumeric) : null,
          amountDisplay: ing.amountDisplay.trim() || ing.amountNumeric || null,
          unit: ing.unit.trim() || null,
          isRequired: ing.isRequired,
          isPrimary: ing.isPrimary,
          notes: ing.notes.trim() || null,
        })),
      steps: steps
        .filter((step) => step.instructionUz.trim())
        .map((step, idx) => ({
          stepNumber: idx + 1,
          instructionUz: step.instructionUz.trim(),
          instructionRu: (step.instructionRu || step.instructionUz).trim(),
          instructionEn: (step.instructionEn || step.instructionUz).trim(),
          durationMinutes: step.durationMinutes !== '' ? Number(step.durationMinutes) : null,
          imageUrl: step.imageUrl.trim() || null,
        })),
    };

    try {
      setIsSaving(true);
      const saved = isEdit
        ? await adminApi.updateRecipe(recipe.id, payload)
        : await adminApi.createRecipe(payload);
      onSaved(saved, isEdit);
    } catch (err: any) {
      setError(err.message || 'Retseptni saqlashda xatolik yuz berdi');
    } finally {
      setIsSaving(false);
    }
  };

  const totalTime =
    (Math.max(0, Number(prepTimeMinutes) || 0) +
      Math.max(0, Number(cookTimeMinutes) || 0)) ||
    0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-stone-900 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              {isEdit ? `Retseptni tahrirlash: ${recipe.titleUz}` : "Yangi retsept qo'shish"}
            </h2>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {isEdit
                ? "Asosiy ma'lumotlar, rasm, masalliqlar va tayyorlash bosqichlarini yangilang"
                : "Yangi retsept dastlab Qoralama (DRAFT) holatida saqlanadi"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/60 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'basic'
                ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs border border-stone-200 dark:border-stone-700'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Asosiy ma'lumotlar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ingredients')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'ingredients'
                ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs border border-stone-200 dark:border-stone-700'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Masalliqlar</span>
            <span className="px-1.5 py-0.5 rounded-md bg-stone-200/80 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px]">
              {ingredients.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('steps')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'steps'
                ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs border border-stone-200 dark:border-stone-700'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Tayyorlash bosqichlari</span>
            <span className="px-1.5 py-0.5 rounded-md bg-stone-200/80 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px]">
              {steps.filter((s) => s.instructionUz.trim()).length}
            </span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                {error}
              </div>
            )}

            {/* TAB 1: BASIC */}
            {activeTab === 'basic' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Nomi (O'zbekcha) *
                    </label>
                    <input
                      type="text"
                      required
                      value={titleUz}
                      onChange={(e) => setTitleUz(e.target.value)}
                      placeholder="Masalan: Toshkent palovi"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Название (Русский)
                    </label>
                    <input
                      type="text"
                      value={titleRu}
                      onChange={(e) => setTitleRu(e.target.value)}
                      placeholder="Ташкентский плов"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Title (English) *
                    </label>
                    <input
                      type="text"
                      required
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      placeholder="Tashkent Plov"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Tavsif (O'zbekcha)
                    </label>
                    <textarea
                      rows={3}
                      value={descriptionUz}
                      onChange={(e) => setDescriptionUz(e.target.value)}
                      placeholder="Taom haqida qisqacha..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Описание (Русский)
                    </label>
                    <textarea
                      rows={3}
                      value={descriptionRu}
                      onChange={(e) => setDescriptionRu(e.target.value)}
                      placeholder="Краткое описание блюда..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Description (English)
                    </label>
                    <textarea
                      rows={3}
                      value={descriptionEn}
                      onChange={(e) => setDescriptionEn(e.target.value)}
                      placeholder="Short recipe description..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Oshxona</label>
                    <select
                      value={cuisine}
                      onChange={(e) => setCuisine(e.target.value as CuisineType)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                    >
                      <option value={CuisineType.UZBEK}>O'zbek (UZBEK)</option>
                      <option value={CuisineType.INTERNATIONAL}>Xalqaro (INTERNATIONAL)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Qiyinlik</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                    >
                      <option value={Difficulty.EASY}>Oson (EASY)</option>
                      <option value={Difficulty.MEDIUM}>O'rtacha (MEDIUM)</option>
                      <option value={Difficulty.HARD}>Qiyin (HARD)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Tayyorlash (daq)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={prepTimeMinutes}
                      onChange={(e) => setPrepTimeMinutes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Pishirish (daq)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cookTimeMinutes}
                      onChange={(e) => setCookTimeMinutes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Porsiya (kishi)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={baseServings}
                      onChange={(e) => setBaseServings(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-sage-700 dark:text-sage-400" />
                      <span>Asosiy rasm (yuklash yoki URL)</span>
                    </label>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      Umumiy vaqt: <strong>{totalTime} daqiqa</strong>
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type={isManagedRecipeImagePath(featuredImage) ? "text" : "url"}
                      value={featuredImage}
                      onChange={(e) => setFeaturedImage(e.target.value)}
                      placeholder="https://images.unsplash.com/... yoki fayl yuklang"
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs cursor-pointer transition shrink-0">
                      {uploadingTarget === 'featured' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingTarget === 'featured' ? 'Yuklanmoqda...' : 'Rasm yuklash'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        disabled={uploadingTarget === 'featured'}
                        onChange={(e) => {
                          handleUploadImage(e.target.files?.[0], 'featured');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {featuredImage.trim() && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={resolveRecipeImageUrl(featuredImage)}
                        alt="Preview"
                        className="w-28 h-20 object-cover rounded-xl border border-stone-200 dark:border-stone-700 bg-white"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        Rasm ko'rinishi (yuklangan rasm avtomatik URL sifatida saqlanadi)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: INGREDIENTS */}
            {activeTab === 'ingredients' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-stone-500">
                    Kanonik masalliqlardan tanlab, miqdor va o'lchov birliklarini kiriting.
                  </p>
                  <button
                    type="button"
                    onClick={addIngredient}
                    disabled={isLoadingIngredients || canonicalIngredients.length === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Masalliq qo'shish</span>
                  </button>
                </div>

                <datalist id="recipe-unit-suggestions">
                  {UNIT_SUGGESTIONS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>

                {ingredients.length === 0 ? (
                  <div className="py-10 text-center rounded-2xl border border-dashed border-stone-300 text-stone-400">
                    <Layers className="w-7 h-7 mx-auto mb-2 opacity-40" />
                    <p>Hozircha masalliq qo'shilmagan. Yuqoridagi tugma orqali qo'shing.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {ingredients.map((ing, idx) => (
                      <div
                        key={ing.key}
                        className="p-3.5 rounded-2xl border border-stone-200 bg-stone-50/60 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                          <div className="md:col-span-4">
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Kanonik masalliq
                            </label>
                            <select
                              value={ing.ingredientId}
                              onChange={(e) =>
                                updateIngredient(ing.key, { ingredientId: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                            >
                              <option value="">Tanlang...</option>
                              {canonicalIngredients.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nameUz} ({c.nameEn})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="md:col-span-2">
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Miqdor (son)
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={ing.amountNumeric}
                              onChange={(e) =>
                                updateIngredient(ing.key, {
                                  amountNumeric: e.target.value,
                                  amountDisplay:
                                    ing.amountDisplay === '' ||
                                    ing.amountDisplay === ing.amountNumeric
                                      ? e.target.value
                                      : ing.amountDisplay,
                                })
                              }
                              placeholder="200"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white outline-none"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Birlik
                            </label>
                            <input
                              type="text"
                              list="recipe-unit-suggestions"
                              value={ing.unit}
                              onChange={(e) =>
                                updateIngredient(ing.key, { unit: e.target.value })
                              }
                              placeholder="g, dona..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white outline-none"
                            />
                          </div>

                          <div className="md:col-span-3">
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Izoh (ixtiyoriy)
                            </label>
                            <input
                              type="text"
                              value={ing.notes}
                              onChange={(e) =>
                                updateIngredient(ing.key, { notes: e.target.value })
                              }
                              placeholder="mayda to'g'ralgan"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white outline-none"
                            />
                          </div>

                          <div className="md:col-span-1 flex items-center justify-end gap-1 pt-4 md:pt-3">
                            <button
                              type="button"
                              onClick={() => moveIngredient(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 text-stone-600"
                              title="Yuqoriga"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveIngredient(idx, 1)}
                              disabled={idx === ingredients.length - 1}
                              className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 text-stone-600"
                              title="Pastga"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeIngredient(ing.key)}
                              className="p-1 rounded-lg hover:bg-red-100 text-red-500"
                              title="O'chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-5 text-[11px] text-stone-600">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ing.isRequired}
                              onChange={(e) =>
                                updateIngredient(ing.key, { isRequired: e.target.checked })
                              }
                            />
                            <span>Majburiy masalliq</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ing.isPrimary}
                              onChange={(e) =>
                                updateIngredient(ing.key, { isPrimary: e.target.checked })
                              }
                            />
                            <span>Asosiy masalliq</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: STEPS */}
            {activeTab === 'steps' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-stone-500">
                    Tayyorlash ketma-ketligini, taymer davomiyligini va bosqich rasmlarini kiriting.
                  </p>
                  <button
                    type="button"
                    onClick={addStep}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Bosqich qo'shish</span>
                  </button>
                </div>

                {steps.length === 0 ? (
                  <div className="py-10 text-center rounded-2xl border border-dashed border-stone-300 text-stone-400">
                    <ListOrdered className="w-7 h-7 mx-auto mb-2 opacity-40" />
                    <p>Hozircha tayyorlash bosqichlari yo'q.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {steps.map((step, idx) => (
                      <div
                        key={step.key}
                        className="p-4 rounded-2xl border border-stone-200 bg-stone-50/60 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-sage-700 text-white text-[11px] font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-stone-800">
                              {idx + 1}-bosqich
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveStep(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 text-stone-600"
                              title="Yuqoriga"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveStep(idx, 1)}
                              disabled={idx === steps.length - 1}
                              className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 text-stone-600"
                              title="Pastga"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeStep(step.key)}
                              className="p-1 rounded-lg hover:bg-red-100 text-red-500"
                              title="O'chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Ko'rsatma (O'zbekcha) *
                            </label>
                            <textarea
                              rows={2}
                              value={step.instructionUz}
                              onChange={(e) =>
                                updateStep(step.key, { instructionUz: e.target.value })
                              }
                              placeholder="Piyozni mayda to'g'rab qovuring..."
                              className="w-full px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Инструкция (Русский)
                            </label>
                            <textarea
                              rows={2}
                              value={step.instructionRu}
                              onChange={(e) =>
                                updateStep(step.key, { instructionRu: e.target.value })
                              }
                              placeholder="Мелко нарежьте и обжарьте лук..."
                              className="w-full px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Instruction (English)
                            </label>
                            <textarea
                              rows={2}
                              value={step.instructionEn}
                              onChange={(e) =>
                                updateStep(step.key, { instructionEn: e.target.value })
                              }
                              placeholder="Finely chop and saute the onion..."
                              className="w-full px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white outline-none focus:ring-2 focus:ring-sage-600"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-center">
                          <div>
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Davomiyligi (daqiqa, ixtiyoriy)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={step.durationMinutes}
                              onChange={(e) =>
                                updateStep(step.key, { durationMinutes: e.target.value })
                              }
                              placeholder="10"
                              className="w-full px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white outline-none"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">
                              Bosqich rasmi (URL yoki fayl yuklash, ixtiyoriy)
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="url"
                                value={step.imageUrl}
                                onChange={(e) =>
                                  updateStep(step.key, { imageUrl: e.target.value })
                                }
                                placeholder="https://..."
                                className="flex-1 px-2.5 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none"
                              />
                              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-semibold text-[11px] cursor-pointer transition shrink-0">
                                {uploadingTarget === step.key ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Upload className="w-3 h-3" />
                                )}
                                <span>Yuklash</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/gif"
                                  className="hidden"
                                  disabled={uploadingTarget === step.key}
                                  onChange={(e) => {
                                    handleUploadImage(e.target.files?.[0], step.key);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/60 flex items-center justify-between shrink-0">
            <span className="text-[11px] text-stone-500 dark:text-stone-400">
              * O'zbekcha va Inglizcha nomlar majburiy
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isEdit ? "O'zgarishlarni saqlash" : 'Retsept yaratish'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
