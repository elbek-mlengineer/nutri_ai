import { resolveRecipeImageUrl } from '../lib/recipe-image-url.js';
import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Search,
  RefreshCw,
  X,
  Clock,
  Users,
  ChefHat,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { RecipeStatus } from '@recipe-finder/contracts';
import { RecipeFormModal } from '../components/RecipeFormModal.js';

interface AdminRecipesPageProps {
  initialStatusFilter?: 'ALL' | RecipeStatus;
}

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

const STATUS_LABELS: Record<string, string> = {
  PUBLISHED: 'Nashr qilingan',
  DRAFT: 'Qoralama',
  ARCHIVED: 'Arxivlangan',
};

export const AdminRecipesPage: React.FC<AdminRecipesPageProps> = ({
  initialStatusFilter = 'ALL',
}) => {
  const [recipes, setRecipes] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | RecipeStatus>(initialStatusFilter);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<any | null>(null);
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    recipe: any | null;
  }>({ open: false, recipe: null });
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const showToast = (type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchRecipes = async () => {
    try {
      setIsFetching(true);
      const res = await adminApi.listRecipes(
        statusFilter === 'ALL' ? undefined : statusFilter,
        debouncedSearch,
      );
      setRecipes(res);
    } catch (err: any) {
      console.error(err);
      showToast('error', err.message || "Retseptlarni yuklab bo'lmadi");
    } finally {
      setIsFetching(false);
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipes();
  }, [statusFilter, debouncedSearch]);

  const handleStatusChange = async (recipe: any, nextStatus: RecipeStatus) => {
    const id = recipe.id;
    if (updatingIds.has(id) || exitingIds.has(id)) return;

    const previousRecipes = recipes;
    const previousSelected = selectedRecipe;

    setUpdatingIds((prev) => new Set(prev).add(id));

    try {
      if (nextStatus === RecipeStatus.PUBLISHED) {
        await adminApi.publishRecipe(id);
      } else {
        await adminApi.archiveRecipe(id);
      }

      // Update status badge immediately so user sees the change
      setRecipes((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
      );
      setSelectedRecipe((prev: any | null) =>
        prev && prev.id === id ? { ...prev, status: nextStatus } : prev,
      );

      const actionLabel =
        nextStatus === RecipeStatus.PUBLISHED ? 'nashr qilindi' : 'arxivlandi';
      showToast('success', `"${recipe.titleUz}" ${actionLabel}`);

      if (statusFilter !== 'ALL' && statusFilter !== nextStatus) {
        // Gently fade out row before removing from the filtered view
        setExitingIds((prev) => new Set(prev).add(id));
        window.setTimeout(() => {
          setRecipes((prev) => prev.filter((item) => item.id !== id));
          setExitingIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }, 320);
      } else {
        // Subtle success highlight on the updated row in "ALL" view
        setHighlightedId(id);
        window.setTimeout(() => {
          setHighlightedId((curr) => (curr === id ? null : curr));
        }, 1200);
      }
    } catch (err: any) {
      setRecipes(previousRecipes);
      setSelectedRecipe(previousSelected);
      showToast(
        'error',
        err.message ||
          (nextStatus === RecipeStatus.PUBLISHED
            ? 'Nashr qilishda xatolik yuz berdi'
            : 'Arxivlashda xatolik yuz berdi'),
      );
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleRecipeSaved = (savedRecipe: any, isEdit: boolean) => {
    setFormModalState({ open: false, recipe: null });

    if (isEdit) {
      setRecipes((prev) =>
        prev.map((item) => (item.id === savedRecipe.id ? savedRecipe : item)),
      );
      setSelectedRecipe((prev: any | null) =>
        prev && prev.id === savedRecipe.id ? savedRecipe : prev,
      );
      showToast('success', `"${savedRecipe.titleUz}" yangilandi`);
    } else {
      if (statusFilter === 'ALL' || statusFilter === RecipeStatus.DRAFT) {
        setRecipes((prev) => [savedRecipe, ...prev]);
      }
      showToast('success', `"${savedRecipe.titleUz}" qoralama sifatida yaratildi`);
    }

    setHighlightedId(savedRecipe.id);
    window.setTimeout(() => {
      setHighlightedId((curr) => (curr === savedRecipe.id ? null : curr));
    }, 1200);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      setIsDeleting(true);
      await adminApi.deleteRecipe(target.id);
      setDeleteTarget(null);
      if (selectedRecipe?.id === target.id) {
        setSelectedRecipe(null);
      }
      setExitingIds((prev) => new Set(prev).add(target.id));
      window.setTimeout(() => {
        setRecipes((prev) => prev.filter((item) => item.id !== target.id));
        setExitingIds((prev) => {
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
      }, 260);
      showToast('success', `"${target.titleUz}" o'chirildi`);
    } catch (err: any) {
      showToast('error', err.message || "Retseptni o'chirishda xatolik yuz berdi");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Retseptlar Boshqaruvi
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Ommaviy katalog retseptlari va nashr etish holati
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchRecipes}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Yangilash</span>
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, recipe: null })}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Yangi Retsept</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800">
        <div className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${statusFilter === 'ALL' ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
          >
            Barchasi
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(RecipeStatus.PUBLISHED)}
            className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${statusFilter === RecipeStatus.PUBLISHED ? 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
          >
            Nashr qilingan
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(RecipeStatus.DRAFT)}
            className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${statusFilter === RecipeStatus.DRAFT ? 'bg-white dark:bg-stone-700 text-amber-600 dark:text-amber-400 shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
          >
            Qoralamalar
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(RecipeStatus.ARCHIVED)}
            className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${statusFilter === RecipeStatus.ARCHIVED ? 'bg-white dark:bg-stone-700 text-stone-600 dark:text-stone-200 shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'}`}
          >
            Arxivlangan
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Nomi bo'yicha qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white placeholder:text-stone-400 text-xs outline-none w-full sm:w-64 focus:ring-2 focus:ring-sage-600 transition"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-xs">
        {isInitialLoading ? (
          <div className="py-16 text-center text-stone-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sage-700 mb-2" />
            <p className="text-xs">Retseptlar yuklanmoqda...</p>
          </div>
        ) : recipes.length === 0 ? (
          <div className="py-14 text-center text-stone-400">
            <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs">Ushbu filtr bo'yicha retseptlar topilmadi.</p>
          </div>
        ) : (
          <div
            className={`overflow-x-auto transition-opacity duration-200 ${
              isFetching ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <table className="w-full text-left text-xs table-fixed">
              <thead className="bg-stone-50 dark:bg-stone-800/80 border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-[34%]">Taom nomi (O'zbek / English)</th>
                  <th className="px-4 py-3 w-[14%]">Oshxona</th>
                  <th className="px-4 py-3 w-[12%]">Vaqt</th>
                  <th className="px-4 py-3 w-[15%]">Holati</th>
                  <th className="px-4 py-3 w-[25%] text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {recipes.map((r) => {
                  const isUpdating = updatingIds.has(r.id);
                  const isExiting = exitingIds.has(r.id);
                  const isHighlighted = highlightedId === r.id;

                  return (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedRecipe(r)}
                      className={`cursor-pointer transition-all duration-300 ${
                        isExiting
                          ? 'opacity-0 translate-x-2 pointer-events-none bg-emerald-50/40 dark:bg-emerald-950/30'
                          : isHighlighted
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/40'
                          : 'hover:bg-stone-50/80 dark:hover:bg-stone-800/40'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {r.featuredImage ? (
                            <img
                              src={resolveRecipeImageUrl(r.featuredImage)}
                              alt={r.titleUz}
                              loading="lazy"
                              className="w-10 h-10 rounded-xl object-cover shrink-0 border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl shrink-0 border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 flex items-center justify-center text-stone-400">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-stone-900 dark:text-white truncate">{r.titleUz}</p>
                            <p className="text-[11px] text-stone-400 truncate">{r.titleEn}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium inline-block">
                          {r.cuisine}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-stone-600 dark:text-stone-300 whitespace-nowrap">
                        {r.totalTimeMinutes} daqiqa
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold transition-colors duration-300 ${
                            r.status === 'PUBLISHED'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : r.status === 'DRAFT'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {STATUS_LABELS[r.status] || r.status}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setFormModalState({ open: true, recipe: r })}
                            title="Tahrirlash"
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {r.status !== 'PUBLISHED' && (
                            <button
                              type="button"
                              disabled={isUpdating || isExiting}
                              onClick={() => handleStatusChange(r, RecipeStatus.PUBLISHED)}
                              className="inline-flex items-center justify-center gap-1 min-w-[84px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-[11px] transition"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                'Nashr qilish'
                              )}
                            </button>
                          )}
                          {r.status !== 'ARCHIVED' && (
                            <button
                              type="button"
                              disabled={isUpdating || isExiting}
                              onClick={() => handleStatusChange(r, RecipeStatus.ARCHIVED)}
                              className="inline-flex items-center justify-center gap-1 min-w-[70px] px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60 text-stone-600 dark:text-stone-300 font-semibold text-[11px] transition"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                'Arxivlash'
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            title="O'chirish"
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900 text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedRecipe(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors duration-300 ${
                      selectedRecipe.status === 'PUBLISHED'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : selectedRecipe.status === 'DRAFT'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {STATUS_LABELS[selectedRecipe.status] || selectedRecipe.status}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-semibold">
                    {selectedRecipe.cuisine}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-stone-900 dark:text-white">{selectedRecipe.titleUz}</h2>
                <p className="text-xs text-stone-400">
                  {selectedRecipe.titleRu} • {selectedRecipe.titleEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedRecipe.featuredImage ? (
              <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-800 h-48">
                <img
                  src={resolveRecipeImageUrl(selectedRecipe.featuredImage)}
                  alt={selectedRecipe.titleUz}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedRecipe;
                    setSelectedRecipe(null);
                    setFormModalState({ open: true, recipe: target });
                  }}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/65 hover:bg-black/80 text-white text-[11px] font-semibold backdrop-blur-xs transition"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Rasmni almashtirish</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const target = selectedRecipe;
                  setSelectedRecipe(null);
                  setFormModalState({ open: true, recipe: target });
                }}
                className="w-full py-5 rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-700 hover:border-sage-500 text-stone-400 hover:text-sage-700 dark:hover:text-sage-400 flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition"
              >
                <ImageIcon className="w-5 h-5" />
                <span>Rasm qo'shish (URL yoki fayl yuklash)</span>
              </button>
            )}

            {selectedRecipe.descriptionUz && (
              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-stone-50 dark:bg-stone-800/60 p-3.5 rounded-2xl border border-stone-100 dark:border-stone-800">
                {selectedRecipe.descriptionUz}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-sage-700 dark:text-sage-400 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Umumiy vaqt</p>
                  <p className="font-bold text-stone-900 dark:text-white">{selectedRecipe.totalTimeMinutes} daq</p>
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-sage-700 dark:text-sage-400 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Porsiya</p>
                  <p className="font-bold text-stone-900 dark:text-white">{selectedRecipe.baseServings} kishi</p>
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-sage-700 dark:text-sage-400 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Qiyinlik</p>
                  <p className="font-bold text-stone-900 dark:text-white">{selectedRecipe.difficulty}</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-stone-800 dark:text-stone-200 mb-2">
                Masalliqlar ({selectedRecipe.ingredients?.length || 0})
              </h3>
              {selectedRecipe.ingredients?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedRecipe.ingredients.map((item: any) => (
                    <span
                      key={item.id}
                      className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[11px] font-medium"
                    >
                      {item.ingredient?.nameUz || item.ingredientId}
                      {item.amountDisplay ? ` — ${item.amountDisplay} ${item.unit || ''}` : ''}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400">Masalliqlar biriktirilmagan.</p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-stone-800 dark:text-stone-200 mb-2">
                Tayyorlash bosqichlari ({selectedRecipe.steps?.length || 0})
              </h3>
              {selectedRecipe.steps?.length > 0 ? (
                <ol className="space-y-2 text-xs text-stone-700 dark:text-stone-300">
                  {[...selectedRecipe.steps]
                    .sort((a: any, b: any) => a.stepNumber - b.stepNumber)
                    .map((step: any) => (
                      <li
                        key={step.id}
                        className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800 flex gap-2.5"
                      >
                        <span className="w-5 h-5 rounded-full bg-sage-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {step.stepNumber}
                        </span>
                        <span>{step.instructionUz}</span>
                      </li>
                    ))}
                </ol>
              ) : (
                <p className="text-xs text-stone-400">Bosqichlar qo'shilmagan.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedRecipe)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-semibold text-xs transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>O'chirish</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedRecipe;
                    setSelectedRecipe(null);
                    setFormModalState({ open: true, recipe: target });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 font-semibold text-xs transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Tahrirlash</span>
                </button>
                {selectedRecipe.status !== 'PUBLISHED' && (
                  <button
                    type="button"
                    disabled={updatingIds.has(selectedRecipe.id)}
                    onClick={() => handleStatusChange(selectedRecipe, RecipeStatus.PUBLISHED)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs transition"
                  >
                    {updatingIds.has(selectedRecipe.id) && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Nashr qilish</span>
                  </button>
                )}
                {selectedRecipe.status !== 'ARCHIVED' && (
                  <button
                    type="button"
                    disabled={updatingIds.has(selectedRecipe.id)}
                    onClick={() => handleStatusChange(selectedRecipe, RecipeStatus.ARCHIVED)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 text-stone-700 dark:text-stone-200 font-semibold text-xs transition"
                  >
                    {updatingIds.has(selectedRecipe.id) && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Arxivlash</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedRecipe(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 font-semibold text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition"
                >
                  Yopish
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Recipe Form Modal */}
      {formModalState.open && (
        <RecipeFormModal
          recipe={formModalState.recipe}
          onClose={() => setFormModalState({ open: false, recipe: null })}
          onSaved={handleRecipeSaved}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-stone-900 dark:text-white">Retseptni o'chirish</h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              <strong>"{deleteTarget.titleUz}"</strong> retseptini butunlay o'chirmoqchimisiz? Bu amalni ortga qaytarib bo'lmaydi.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs transition"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ha, o'chirish</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Toast Notification */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-xs font-semibold ${
              toast.type === 'success'
                ? 'bg-stone-900 text-white border-stone-800'
                : 'bg-red-600 text-white border-red-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-white/70 hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
