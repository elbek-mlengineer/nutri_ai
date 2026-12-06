import React, { useState } from 'react';
import {
  Plus,
  BookOpen,
  Clock,
  Users,
  Edit3,
  Trash2,
  RotateCcw,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { Locale, PrivateRecipeDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

export type DeletedPrivateRecipeDto = PrivateRecipeDto & { deletedAt: string };

interface MyRecipesPageProps {
  recipes: PrivateRecipeDto[];
  deletedRecipes: DeletedPrivateRecipeDto[];
  onOpenCreateWizard: () => void;
  onEditRecipe: (recipe: PrivateRecipeDto) => void;
  onDeleteRecipe: (id: string) => Promise<void>;
  onRestoreRecipe: (id: string) => Promise<void>;
  locale: Locale;
}

function getDaysRemaining(deletedAt: string): number {
  const expiresAt = new Date(deletedAt).getTime() + 7 * 24 * 60 * 60 * 1000;
  const diffDays = Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(1, diffDays);
}

export const MyRecipesPage: React.FC<MyRecipesPageProps> = ({
  recipes,
  deletedRecipes,
  onOpenCreateWizard,
  onEditRecipe,
  onDeleteRecipe,
  onRestoreRecipe,
  locale,
}) => {
  const t = getT(locale);
  const [filter, setFilter] = useState<'ALL' | 'READY' | 'DRAFT' | 'TRASH'>('ALL');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PrivateRecipeDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const filtered = recipes.filter((r) => {
    if (filter !== 'ALL' && filter !== 'TRASH' && r.status !== filter) return false;
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filteredDeleted = deletedRecipes.filter((r) => {
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await onDeleteRecipe(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestore = async (id: string) => {
    try {
      setRestoringId(id);
      await onRestoreRecipe(id);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            {t('navMyRecipes')}
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Shaxsiy oilaviy retseptlaringiz va qoralamalar
          </p>
        </div>

        <button
          onClick={onOpenCreateWizard}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-md transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t('newRecipe')}</span>
        </button>
      </div>

      {/* Tabs and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="flex flex-wrap items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold gap-1">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'ALL'
                ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                : 'text-stone-500'
            }`}
          >
            Barchasi ({recipes.length})
          </button>
          <button
            onClick={() => setFilter('READY')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'READY'
                ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                : 'text-stone-500'
            }`}
          >
            Tayyor ({recipes.filter((r) => r.status === 'READY').length})
          </button>
          <button
            onClick={() => setFilter('DRAFT')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filter === 'DRAFT'
                ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                : 'text-stone-500'
            }`}
          >
            Qoralamalar ({recipes.filter((r) => r.status === 'DRAFT').length})
          </button>
          <button
            onClick={() => setFilter('TRASH')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1 ${
              filter === 'TRASH'
                ? 'bg-white dark:bg-stone-700 text-culinary-terracotta shadow-xs'
                : 'text-stone-500'
            }`}
          >
            <Trash2 className="w-3 h-3" />
            <span>O'chirilganlar ({deletedRecipes.length})</span>
          </button>
        </div>

        <input
          type="text"
          placeholder="Retsept nomidan qidirish..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
        />
      </div>

      {/* Trash / Restore View */}
      {filter === 'TRASH' ? (
        filteredDeleted.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-6">
            <Trash2 className="w-10 h-10 text-stone-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-stone-800 dark:text-stone-200 mb-1">
              O'chirilgan retseptlar yo'q
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              O'chirilgan shaxsiy retseptlar bu yerda 7 kun davomida saqlanadi va istalgan vaqtda qayta tiklanishi mumkin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDeleted.map((recipe) => {
              const daysLeft = getDaysRemaining(recipe.deletedAt);
              return (
                <div
                  key={recipe.id}
                  className="bg-white dark:bg-stone-900 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 shadow-sm p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        {daysLeft} kun qoldi
                      </span>
                      <span className="text-[10px] text-stone-400">
                        {new Date(recipe.deletedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-stone-900 dark:text-white mb-1 line-clamp-1">
                      {recipe.title}
                    </h3>
                    {recipe.description && (
                      <p className="text-xs text-stone-500 line-clamp-2 mb-3">
                        {recipe.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end">
                    <button
                      type="button"
                      disabled={restoringId === recipe.id}
                      onClick={() => handleRestore(recipe.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold text-xs transition"
                    >
                      {restoringId === recipe.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>Qayta tiklash</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-6">
          <BookOpen className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200 mb-1">
            {t('myRecipesEmpty')}
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mb-5">
            O'zingizning sevimli taom retseptingizni qo'shing va doimo qo'l ostingizda saqlang.
          </p>
          <button
            onClick={onOpenCreateWizard}
            className="px-5 py-2.5 rounded-xl bg-sage-700 text-white font-bold text-xs shadow-md"
          >
            {t('newRecipe')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((recipe) => (
            <div
              key={recipe.id}
              className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm p-4 flex flex-col justify-between hover:shadow-md transition"
            >
              <div>
                {recipe.imageUrl && (
                  <div className="w-full h-36 rounded-xl overflow-hidden mb-3 border border-stone-100 dark:border-stone-800 bg-stone-100 dark:bg-stone-800">
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      recipe.status === 'READY'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {recipe.status === 'READY' ? 'Tayyor' : 'Qoralama'}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    Rev: #{recipe.revision}
                  </span>
                </div>

                <h3 className="font-bold text-base text-stone-900 dark:text-white mb-1 line-clamp-1">
                  {recipe.title}
                </h3>
                {recipe.description && (
                  <p className="text-xs text-stone-500 line-clamp-2 mb-3">
                    {recipe.description}
                  </p>
                )}

                <div className="flex items-center gap-3 text-[11px] font-medium text-stone-400 mb-3">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{(recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0)} daq</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>{recipe.servings} porsiya</span>
                  </span>
                  <span>{recipe.ingredients.length} masalliq</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-stone-100 dark:border-stone-800 text-xs">
                <button
                  onClick={() => onEditRecipe(recipe)}
                  className="flex items-center gap-1 text-sage-700 dark:text-sage-400 font-bold hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Tahrirlash</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(recipe)}
                  className="text-stone-400 hover:text-culinary-terracotta p-1 transition"
                  aria-label="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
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
            <div className="flex items-center gap-2.5 text-culinary-terracotta">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Retseptni o'chirish
              </h3>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              <strong>"{deleteTarget.title}"</strong> retseptini o'chirmoqchimisiz? O'chirilgan retseptni <strong>7 kun</strong> ichida "O'chirilganlar" bo'limidan qayta tiklashingiz mumkin.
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
                <span>O'chirish</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
