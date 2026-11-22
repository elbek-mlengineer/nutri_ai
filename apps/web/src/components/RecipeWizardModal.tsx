import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, CheckCircle2, ChevronRight, ChevronLeft, Save } from 'lucide-react';
import {
  Difficulty,
  Locale,
  PrivateRecipeDto,
  PrivateRecipeInputDto,
  PrivateRecipeStatus,
} from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { getT } from '../lib/i18n.js';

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
  const [currentStage, setCurrentStage] = useState(1);

  // Form State
  const [title, setTitle] = useState(initialRecipe?.title || '');
  const [description, setDescription] = useState(initialRecipe?.description || '');
  const [prepTime, setPrepTime] = useState<number>(initialRecipe?.prepTimeMinutes || 15);
  const [cookTime, setCookTime] = useState<number>(initialRecipe?.cookTimeMinutes || 30);
  const [servings, setServings] = useState<number>(initialRecipe?.servings || 4);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialRecipe?.difficulty || Difficulty.MEDIUM);
  const [imageUrl, setImageUrl] = useState(initialRecipe?.imageUrl || '');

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

  const [autoSaveStatus, setAutoSaveStatus] = useState<string>('Saqlangan');
  const [savedId, setSavedId] = useState<string | null>(initialRecipe?.id || null);
  const [revision, setRevision] = useState<number>(initialRecipe?.revision || 1);

  // Debounced Autosave Effect
  useEffect(() => {
    if (!title.trim()) return;

    const timeout = setTimeout(async () => {
      try {
        setAutoSaveStatus('Saqlanmoqda...');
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
        setAutoSaveStatus('Avtomatik saqlandi ✓');
      } catch (err: any) {
        setAutoSaveStatus('Xatolik');
      }
    }, 1500);

    return () => clearTimeout(timeout);
  }, [title, description, prepTime, cookTime, servings, difficulty, imageUrl, ingredients, steps]);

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
      alert('Iltimos, retsept nomini kiriting');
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

    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-2xl w-full border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              {t('wizardTitle')}
            </h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-stone-500">
                Bosqich {currentStage} / 5
              </span>
              <span className="text-[11px] font-medium text-sage-600 bg-sage-50 px-2 py-0.5 rounded">
                {autoSaveStatus}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Step Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {/* Stage 1: Basic Info */}
          {currentStage === 1 && (
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                1. Asosiy ma'lumotlar
              </h3>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                  Taom nomi *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Uy sharoitida tayyorlangan Chuchvara"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                  Qisqacha tavsif
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Bu taomning o'ziga xosligi nimada?"
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Tayyorlash (daq)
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
                    Pishirish (daq)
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
                    Porsiya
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
                    Murakkablik
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm"
                  >
                    <option value={Difficulty.EASY}>Oson</option>
                    <option value={Difficulty.MEDIUM}>O'rtacha</option>
                    <option value={Difficulty.HARD}>Murakkab</option>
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
                  2. Kerakli masalliqlar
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
                      placeholder="Masalliq nomi (masalan: Piyoz)"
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
                      placeholder="Miqdori (400)"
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
                      placeholder="Birlik (g, ta)"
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
                  3. Pishirish bosqichlari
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
                        {idx + 1}-bosqich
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
                      placeholder="Ushbu bosqichda nima qilinadi?"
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
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                4. Rasm va Qo'shimcha ma'lumotlar
              </h3>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                  Taom rasmi (URL havola)
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 dark:bg-stone-800 text-sm outline-none"
                />
              </div>

              {imageUrl && (
                <div className="w-full h-40 rounded-2xl overflow-hidden border border-stone-200">
                  <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          )}

          {/* Stage 5: Preview & Finalize */}
          {currentStage === 5 && (
            <div className="space-y-4">
              <h3 className="font-bold text-sm text-stone-800 dark:text-stone-200">
                5. Ko'rib chiqish va Saqlash
              </h3>

              <div className="p-4 bg-cream-50 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700">
                <h4 className="font-bold text-base text-stone-900 dark:text-white mb-1">
                  {title || 'Nomsiz taom'}
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-400 mb-3">
                  {description || 'Tavsif berilmagan'}
                </p>

                <div className="flex gap-4 text-xs text-stone-500 mb-4 font-medium">
                  <span>⏱ {prepTime + cookTime} daqiqa</span>
                  <span>👥 {servings} porsiya</span>
                  <span>⚡ {t(difficulty.toLowerCase() as any)}</span>
                </div>

                <div className="mb-3">
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                    Masalliqlar ({ingredients.filter((i) => i.name).length}):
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
                    Bosqichlar ({steps.filter((s) => s.instruction).length}):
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
        <div className="px-6 py-4 bg-stone-50 dark:bg-stone-800/60 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <button
            onClick={() => setCurrentStage(Math.max(1, currentStage - 1))}
            disabled={currentStage === 1}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-stone-700 border border-stone-300 dark:border-stone-600 text-xs font-semibold disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Ortga</span>
          </button>

          <div className="flex items-center gap-2">
            {currentStage < 5 ? (
              <button
                onClick={() => setCurrentStage(currentStage + 1)}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold shadow-sm transition"
              >
                <span>Davom etish</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleFinalize}
                className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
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
