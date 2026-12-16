import React, { useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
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
  Search,
  X,
  Sparkles,
  ChefHat,
  UtensilsCrossed,
  Eye,
  ListChecks,
  CheckCircle2,
  FileEdit,
} from 'lucide-react';
import { Difficulty, Locale, PrivateRecipeDto } from '@recipe-finder/contracts';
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

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #064B38 0%, #0C9560 56%, #64BF4F 100%)',
  'linear-gradient(135deg, #053D2F 0%, #0F7E5A 54%, #35C978 100%)',
  'linear-gradient(135deg, #0A4F3C 0%, #198754 55%, #84D454 100%)',
  'linear-gradient(135deg, #083B32 0%, #0D7A62 54%, #4FD18B 100%)',
] as const;

function getCoverGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

function getDaysRemaining(deletedAt: string): number {
  const expiresAt = new Date(deletedAt).getTime() + 7 * 24 * 60 * 60 * 1000;
  const diffDays = Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(1, Math.min(7, diffDays));
}

function getDifficultyLabel(difficulty: Difficulty | null | undefined, locale: Locale): string {
  if (difficulty === Difficulty.EASY) {
    return locale === Locale.UZ ? 'Oson' : locale === Locale.RU ? 'Легко' : 'Easy';
  }
  if (difficulty === Difficulty.HARD) {
    return locale === Locale.UZ ? 'Murakkab' : locale === Locale.RU ? 'Сложно' : 'Hard';
  }
  return locale === Locale.UZ ? "O'rtacha" : locale === Locale.RU ? 'Средне' : 'Medium';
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const previewDialogRef = useRef<HTMLDivElement | null>(null);
  const deleteDialogRef = useRef<HTMLDivElement | null>(null);

  const [filter, setFilter] = useState<'ALL' | 'READY' | 'DRAFT' | 'TRASH'>('ALL');
  const [search, setSearch] = useState('');
  const [previewRecipe, setPreviewRecipe] = useState<PrivateRecipeDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrivateRecipeDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const readyCount = useMemo(
    () => recipes.filter((r) => r.status === 'READY').length,
    [recipes],
  );
  const draftCount = useMemo(
    () => recipes.filter((r) => r.status === 'DRAFT').length,
    [recipes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (filter !== 'ALL' && filter !== 'TRASH' && r.status !== filter) return false;
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !(r.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [recipes, filter, search]);

  const filteredDeleted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deletedRecipes.filter((r) => {
      if (q && !r.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [deletedRecipes, search]);

  // GSAP Page Entrance Choreography
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.myrec-hero-reveal', {
          y: 18,
          opacity: 0,
          duration: 0.52,
          clearProps: 'transform,opacity',
        })
          .from(
            '.myrec-stat-pill',
            {
              y: 10,
              opacity: 0,
              duration: 0.34,
              stagger: 0.05,
              clearProps: 'transform,opacity',
            },
            '-=0.3',
          )
          .from(
            '.myrec-toolbar-reveal',
            {
              y: 12,
              opacity: 0,
              duration: 0.36,
              clearProps: 'transform,opacity',
            },
            '-=0.22',
          );
      });
    },
    { scope: rootRef },
  );

  // GSAP Cards Cascade whenever filter changes
  const cardsSignature = useMemo(
    () => `${filter}:${filtered.map((r) => r.id).join(',')}:${filteredDeleted.map((r) => r.id).join(',')}`,
    [filter, filtered, filteredDeleted],
  );

  useGSAP(
    () => {
      if (!gridRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.myrec-card-item', {
          y: 16,
          opacity: 0,
          duration: 0.4,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      });
    },
    { scope: gridRef, dependencies: [cardsSignature] },
  );

  // GSAP Modal Entrances
  useGSAP(
    () => {
      if (!previewRecipe || !previewDialogRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          previewDialogRef.current,
          { opacity: 0, scale: 0.94, y: 16 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.32,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { dependencies: [previewRecipe?.id] },
  );

  useGSAP(
    () => {
      if (!deleteTarget || !deleteDialogRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          deleteDialogRef.current,
          { opacity: 0, scale: 0.94, y: 14 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.28,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { dependencies: [deleteTarget?.id] },
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await onDeleteRecipe(deleteTarget.id);
      if (previewRecipe?.id === deleteTarget.id) {
        setPreviewRecipe(null);
      }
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

  const handleCardPointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const copy = {
    eyebrow:
      locale === Locale.UZ
        ? 'Shaxsiy oshxona daftari'
        : locale === Locale.RU
        ? 'Личная книга рецептов'
        : 'Personal Recipe Studio',
    subtitle:
      locale === Locale.UZ
        ? 'Oilaviy retseptlaringiz, qoralamalar va sevimli mualliflik taomlaringiz bir joyda.'
        : locale === Locale.RU
        ? 'Ваши семейные рецепты, черновики и авторские блюда в одном месте.'
        : 'Your family recipes, drafts, and signature dishes kept in one private studio.',
    statTotal: locale === Locale.UZ ? 'Jami' : locale === Locale.RU ? 'Всего' : 'Total',
    statReady: locale === Locale.UZ ? 'Tayyor' : locale === Locale.RU ? 'Готовые' : 'Ready',
    statDraft: locale === Locale.UZ ? 'Qoralama' : locale === Locale.RU ? 'Черновики' : 'Drafts',
    tabAll: locale === Locale.UZ ? 'Barchasi' : locale === Locale.RU ? 'Все' : 'All',
    tabReady: locale === Locale.UZ ? 'Tayyor' : locale === Locale.RU ? 'Готовые' : 'Ready',
    tabDraft: locale === Locale.UZ ? 'Qoralamalar' : locale === Locale.RU ? 'Черновики' : 'Drafts',
    tabTrash:
      locale === Locale.UZ ? "O'chirilganlar" : locale === Locale.RU ? 'Корзина' : 'Trash',
    searchPlaceholder:
      locale === Locale.UZ
        ? 'Retsept nomidan qidirish...'
        : locale === Locale.RU
        ? 'Поиск по названию...'
        : 'Search your recipes...',
    timeUnit: locale === Locale.UZ ? 'daq' : locale === Locale.RU ? 'мин' : 'min',
    servingsUnit:
      locale === Locale.UZ ? 'porsiya' : locale === Locale.RU ? 'порц.' : 'servings',
    ingredientsUnit:
      locale === Locale.UZ ? 'masalliq' : locale === Locale.RU ? 'ингр.' : 'items',
    stepsUnit: locale === Locale.UZ ? 'qadam' : locale === Locale.RU ? 'шагов' : 'steps',
    readyBadge: locale === Locale.UZ ? 'Tayyor' : locale === Locale.RU ? 'Готов' : 'Ready',
    draftBadge: locale === Locale.UZ ? 'Qoralama' : locale === Locale.RU ? 'Черновик' : 'Draft',
    editBtn:
      locale === Locale.UZ ? 'Tahrirlash' : locale === Locale.RU ? 'Изменить' : 'Edit',
    previewBtn:
      locale === Locale.UZ ? "Ko'rish" : locale === Locale.RU ? 'Открыть' : 'View',
    restoreBtn:
      locale === Locale.UZ ? 'Qayta tiklash' : locale === Locale.RU ? 'Восстановить' : 'Restore',
    daysLeftSuffix:
      locale === Locale.UZ ? 'kun qoldi' : locale === Locale.RU ? 'дн. осталось' : 'days left',
    trashEmptyTitle:
      locale === Locale.UZ
        ? "O'chirilgan retseptlar yo'q"
        : locale === Locale.RU
        ? 'Корзина пуста'
        : 'Trash is empty',
    trashEmptySub:
      locale === Locale.UZ
        ? "O'chirilgan shaxsiy retseptlar bu yerda 7 kun davomida saqlanadi va istalgan vaqtda qayta tiklanishi mumkin."
        : locale === Locale.RU
        ? 'Удалённые рецепты хранятся здесь 7 дней и могут быть восстановлены в любой момент.'
        : 'Deleted personal recipes stay here for 7 days and can be restored anytime.',
    emptySub:
      locale === Locale.UZ
        ? "O'zingizning sevimli taom retseptingizni qo'shing va doimo qo'l ostingizda saqlang."
        : locale === Locale.RU
        ? 'Добавьте свой любимый рецепт, чтобы он всегда был под рукой.'
        : 'Create your own recipe and keep it ready whenever you step into the kitchen.',
    deleteTitle:
      locale === Locale.UZ
        ? "Retseptni o'chirish"
        : locale === Locale.RU
        ? 'Удалить рецепт'
        : 'Delete recipe',
    deleteBtn:
      locale === Locale.UZ ? "O'chirish" : locale === Locale.RU ? 'Удалить' : 'Delete',
    cancelBtn:
      locale === Locale.UZ ? 'Bekor qilish' : locale === Locale.RU ? 'Отмена' : 'Cancel',
    ingredientsHeading:
      locale === Locale.UZ ? 'Masalliqlar' : locale === Locale.RU ? 'Ингредиенты' : 'Ingredients',
    stepsHeading:
      locale === Locale.UZ
        ? 'Tayyorlash bosqichlari'
        : locale === Locale.RU
        ? 'Шаги приготовления'
        : 'Preparation steps',
  };

  return (
    <div ref={rootRef} className="relative -mt-1 md:-mt-3 pb-24">
      {/* SOFT BOTANICAL MESH BACKDROP */}
      <div className="search-ambient-bg" aria-hidden="true">
        <div className="search-ambient-orb search-orb-1" />
        <div className="search-ambient-orb search-orb-2" />
        <div className="search-ambient-orb search-orb-3" />
      </div>

      <div className="relative z-10 space-y-6">
        {/* ============================================================
             1. EDITORIAL NUTRI EMERALD-TO-LEAF GRADIENT HERO BANNER
             ============================================================ */}
        <section className="myrec-hero-reveal my-recipes-hero rounded-[28px] px-6 py-7 sm:px-9 sm:py-8 text-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-[#C5F36A]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.eyebrow}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] leading-tight text-white">
                {t('navMyRecipes')}
              </h1>
              <p className="text-xs sm:text-sm text-[#E5F7EC]/90 leading-relaxed">
                {copy.subtitle}
              </p>
            </div>

            {/* Right: Compact Translucent KPI Pills + Glowing Create CTA */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="myrec-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[72px]">
                <div className="text-lg font-bold tabular-nums leading-none text-white">
                  {recipes.length}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statTotal}
                </div>
              </div>

              <div className="myrec-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[72px]">
                <div className="text-lg font-bold tabular-nums leading-none text-[#C5F36A]">
                  {readyCount}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statReady}
                </div>
              </div>

              <div className="myrec-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[72px]">
                <div className="text-lg font-bold tabular-nums leading-none text-amber-200">
                  {draftCount}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statDraft}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenCreateWizard}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-[#DCFCE7] text-[#054533] font-bold text-sm shadow-[0_12px_28px_-8px_rgba(0,0,0,0.34)] hover:-translate-y-0.5 active:scale-[0.97] transition"
              >
                <Plus className="w-4 h-4 stroke-[2.6]" />
                <span>{t('newRecipe')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================
             2. FROSTED APPLE LIQUID GLASS FILTER & SEARCH COMMAND BAR
             ============================================================ */}
        <div className="myrec-toolbar-reveal liquid-glass-strong rounded-[22px] p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Segmented Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none p-0.5">
            {(
              [
                { key: 'ALL', label: copy.tabAll, count: recipes.length, icon: null },
                { key: 'READY', label: copy.tabReady, count: readyCount, icon: CheckCircle2 },
                { key: 'DRAFT', label: copy.tabDraft, count: draftCount, icon: FileEdit },
                { key: 'TRASH', label: copy.tabTrash, count: deletedRecipes.length, icon: Trash2 },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              const Icon = tab.icon;
              const isTrashActive = active && tab.key === 'TRASH';

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition active:scale-95 shrink-0 ${
                    isTrashActive
                      ? 'bg-gradient-to-r from-amber-600 to-rose-600 text-white shadow-md'
                      : active
                      ? 'pill-nutri-active'
                      : 'hover:bg-emerald-500/10'
                  }`}
                  style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-950/10 dark:bg-emerald-300/15'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Frosted Search Field */}
          <div className="md:w-72 shrink-0">
            <label className="rounded-full px-3.5 py-2 flex items-center gap-2 bg-gradient-to-b from-white/95 to-emerald-50/70 dark:from-[#152E24]/95 dark:to-[#0F231B]/90 border border-emerald-950/10 dark:border-emerald-300/20 focus-within:ring-2 focus-within:ring-emerald-500/40 transition cursor-text">
              <Search className="w-3.5 h-3.5 shrink-0 text-emerald-900/55 dark:text-emerald-200/70" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full min-w-0 bg-transparent text-xs text-emerald-950 dark:text-emerald-50 placeholder:text-emerald-900/50 dark:placeholder:text-emerald-200/55 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="w-4 h-4 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center shrink-0"
                  aria-label="Clear"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </label>
          </div>
        </div>

        {/* ============================================================
             3. CARDS GRID / EMPTY STATES / TRASH RESTORE VIEW
             ============================================================ */}
        <div ref={gridRef}>
          {filter === 'TRASH' ? (
            filteredDeleted.length === 0 ? (
              <div className="myrec-card-item liquid-glass rounded-[28px] py-16 px-6 text-center space-y-3">
                <div
                  className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg"
                  style={{
                    background: 'linear-gradient(135deg, rgba(245,158,11,0.18), rgba(244,63,94,0.16))',
                  }}
                >
                  <Trash2 className="w-7 h-7 text-amber-600 dark:text-amber-300" />
                </div>
                <h3
                  className="text-lg font-bold tracking-tight"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {copy.trashEmptyTitle}
                </h3>
                <p
                  className="text-xs max-w-md mx-auto leading-relaxed"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.trashEmptySub}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredDeleted.map((recipe) => {
                  const daysLeft = getDaysRemaining(recipe.deletedAt);
                  const pct = Math.round((daysLeft / 7) * 100);

                  return (
                    <article
                      key={recipe.id}
                      onMouseMove={handleCardPointerMove}
                      className="myrec-card-item my-recipe-card liquid-glass rounded-[26px] p-5 flex flex-col justify-between gap-4 border-amber-500/30 dark:border-amber-400/25"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>
                              {daysLeft} {copy.daysLeftSuffix}
                            </span>
                          </span>
                          <span
                            className="text-[11px] tabular-nums"
                            style={{ color: 'var(--lg-ink-muted)' }}
                          >
                            {new Date(recipe.deletedAt).toLocaleDateString()}
                          </span>
                        </div>

                        {/* 7-day retention progress bar */}
                        <div className="h-1.5 rounded-full bg-amber-500/15 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div>
                          <h3
                            className="text-base font-bold tracking-tight line-clamp-1"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            {recipe.title}
                          </h3>
                          {recipe.description && (
                            <p
                              className="text-xs line-clamp-2 mt-1 leading-relaxed"
                              style={{ color: 'var(--lg-ink-secondary)' }}
                            >
                              {recipe.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        className="pt-3 border-t flex items-center justify-between gap-2"
                        style={{ borderColor: 'var(--lg-divider)' }}
                      >
                        <span
                          className="text-[11px] tabular-nums"
                          style={{ color: 'var(--lg-ink-muted)' }}
                        >
                          {recipe.ingredients.length} {copy.ingredientsUnit}
                        </span>

                        <button
                          type="button"
                          disabled={restoringId === recipe.id}
                          onClick={() => handleRestore(recipe.id)}
                          className="btn-liquid-nutri disabled:opacity-50 rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          {restoringId === recipe.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>{copy.restoreBtn}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : filtered.length === 0 ? (
            <div className="myrec-card-item liquid-glass rounded-[28px] py-16 px-6 text-center space-y-4">
              <div
                className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-white shadow-[0_14px_30px_-8px_rgba(12,149,96,0.45)]"
                style={{
                  background: 'linear-gradient(135deg, #064B38 0%, #0C9560 58%, #64BF4F 100%)',
                }}
              >
                <BookOpen className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3
                  className="text-lg font-bold tracking-tight"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {t('myRecipesEmpty')}
                </h3>
                <p
                  className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.emptySub}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateWizard}
                className="btn-liquid-nutri rounded-full px-6 py-3 text-sm font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{t('newRecipe')}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filtered.map((recipe) => {
                const totalMinutes =
                  (recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0);
                const isReady = recipe.status === 'READY';
                const diffLabel = getDifficultyLabel(recipe.difficulty, locale);

                return (
                  <article
                    key={recipe.id}
                    onMouseMove={handleCardPointerMove}
                    onClick={() => setPreviewRecipe(recipe)}
                    className="myrec-card-item my-recipe-card liquid-glass rounded-[26px] flex flex-col cursor-pointer group"
                  >
                    {/* Top Editorial Visual Cover (Photo OR Velvety Nutri Botanical Gradient) */}
                    <div
                      className="relative aspect-[16/10] w-full overflow-hidden"
                      style={
                        !recipe.imageUrl
                          ? { background: getCoverGradient(recipe.id) }
                          : undefined
                      }
                    >
                      {recipe.imageUrl ? (
                        <img
                          src={recipe.imageUrl}
                          alt={recipe.title}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full relative flex items-center justify-center p-6">
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                'radial-gradient(circle at 20% 18%, rgba(197,243,106,0.28), transparent 52%), radial-gradient(circle at 82% 85%, rgba(6,75,56,0.35), transparent 58%)',
                            }}
                          />
                          <div className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-lg transition-transform duration-500 group-hover:scale-110">
                            <UtensilsCrossed className="w-7 h-7 text-white/95" />
                          </div>
                        </div>
                      )}

                      {/* Subtle Contrast Scrim */}
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15 pointer-events-none"
                        aria-hidden="true"
                      />

                      {/* Top-left Status Badge */}
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md shadow-sm ${
                          isReady
                            ? 'bg-emerald-600/90 text-white border border-emerald-300/35'
                            : 'bg-amber-500/90 text-stone-950 border border-amber-200/40'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isReady ? 'bg-[#C5F36A]' : 'bg-stone-900'
                          }`}
                        />
                        <span>{isReady ? copy.readyBadge : copy.draftBadge}</span>
                      </span>

                      {/* Top-right Steps / Revision Pill */}
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white/95 text-[10px] font-semibold tabular-nums border border-white/15">
                        {recipe.steps.length > 0
                          ? `${recipe.steps.length} ${copy.stepsUnit}`
                          : `Rev #${recipe.revision}`}
                      </span>

                      {/* Bottom-left Quick Difficulty Tag */}
                      <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-white text-[10.5px] font-semibold">
                        <ChefHat className="w-3 h-3 text-[#C5F36A]" />
                        <span>{diffLabel}</span>
                      </span>
                    </div>

                    {/* Card Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      <div className="space-y-2.5">
                        <div>
                          <h3
                            className="text-[17px] font-bold tracking-[-0.02em] leading-snug line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            {recipe.title}
                          </h3>
                          {recipe.description && (
                            <p
                              className="text-xs line-clamp-2 mt-1 leading-relaxed"
                              style={{ color: 'var(--lg-ink-secondary)' }}
                            >
                              {recipe.description}
                            </p>
                          )}
                        </div>

                        {/* Metadata Pills */}
                        <div
                          className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium"
                          style={{ color: 'var(--lg-ink-muted)' }}
                        >
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>
                              {totalMinutes} {copy.timeUnit}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle tabular-nums">
                            <Users className="w-3 h-3" />
                            <span>
                              {recipe.servings} {copy.servingsUnit}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-subtle tabular-nums">
                            <ListChecks className="w-3 h-3" />
                            <span>
                              {recipe.ingredients.length} {copy.ingredientsUnit}
                            </span>
                          </span>
                        </div>

                        {/* Preview of First 3 Ingredients */}
                        {recipe.ingredients.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {recipe.ingredients.slice(0, 3).map((ing, idx) => (
                              <span
                                key={`${recipe.id}-ing-${idx}`}
                                className="text-[10.5px] font-medium px-2 py-0.5 rounded-full truncate max-w-[120px]"
                                style={{
                                  background: 'var(--lg-badge-soft-bg)',
                                  color: 'var(--lg-badge-soft-ink)',
                                }}
                              >
                                {ing.name}
                              </span>
                            ))}
                            {recipe.ingredients.length > 3 && (
                              <span
                                className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                                style={{
                                  background: 'var(--lg-badge-soft-bg)',
                                  color: 'var(--lg-badge-soft-ink)',
                                }}
                              >
                                +{recipe.ingredients.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div
                        className="pt-3 border-t flex items-center justify-between gap-2"
                        style={{ borderColor: 'var(--lg-divider)' }}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewRecipe(recipe);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-subtle text-xs font-semibold hover:opacity-85 active:scale-95 transition"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{copy.previewBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditRecipe(recipe);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold hover:opacity-90 active:scale-95 transition"
                            style={{
                              background: 'var(--lg-badge-soft-bg)',
                              color: 'var(--lg-badge-soft-ink)',
                            }}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{copy.editBtn}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(recipe);
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-red-500/15 hover:text-red-500 transition shrink-0"
                          style={{ color: 'var(--lg-ink-muted)' }}
                          aria-label={copy.deleteBtn}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ============================================================
           APPLE LIQUID GLASS QUICK-PREVIEW MODAL
           ============================================================ */}
      {previewRecipe && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewRecipe(null)}
        >
          <div
            ref={previewDialogRef}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-strong rounded-[30px] max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col shadow-2xl"
          >
            {/* Preview Cover Header */}
            <div
              className="relative h-48 sm:h-56 w-full shrink-0 overflow-hidden"
              style={
                !previewRecipe.imageUrl
                  ? { background: getCoverGradient(previewRecipe.id) }
                  : undefined
              }
            >
              {previewRecipe.imageUrl ? (
                <img
                  src={previewRecipe.imageUrl}
                  alt={previewRecipe.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <UtensilsCrossed className="w-12 h-12 text-white/80" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

              <button
                type="button"
                onClick={() => setPreviewRecipe(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-4 left-5 right-5 text-white space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#C5F36A]">
                  <span>
                    {previewRecipe.status === 'READY' ? copy.readyBadge : copy.draftBadge}
                  </span>
                  <span>•</span>
                  <span className="tabular-nums">
                    {(previewRecipe.prepTimeMinutes || 0) + (previewRecipe.cookTimeMinutes || 0)}{' '}
                    {copy.timeUnit}
                  </span>
                  <span>•</span>
                  <span className="tabular-nums">
                    {previewRecipe.servings} {copy.servingsUnit}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {previewRecipe.title}
                </h2>
              </div>
            </div>

            {/* Scrollable Recipe Content */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {previewRecipe.description && (
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {previewRecipe.description}
                </p>
              )}

              {previewRecipe.ingredients.length > 0 && (
                <div className="space-y-2.5">
                  <h3
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--color-secondary)' }}
                  >
                    {copy.ingredientsHeading} ({previewRecipe.ingredients.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {previewRecipe.ingredients.map((ing, idx) => (
                      <div
                        key={`prev-ing-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
                      >
                        <span
                          className="font-semibold truncate"
                          style={{ color: 'var(--lg-ink-primary)' }}
                        >
                          {ing.name}
                        </span>
                        {(ing.amount || ing.unit) && (
                          <span
                            className="tabular-nums shrink-0 font-medium"
                            style={{ color: 'var(--lg-ink-muted)' }}
                          >
                            {[ing.amount, ing.unit].filter(Boolean).join(' ')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {previewRecipe.steps.length > 0 && (
                <div className="space-y-2.5">
                  <h3
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--color-secondary)' }}
                  >
                    {copy.stepsHeading} ({previewRecipe.steps.length})
                  </h3>
                  <ol className="space-y-2.5">
                    {previewRecipe.steps.map((step, idx) => (
                      <li
                        key={`prev-step-${idx}`}
                        className="flex items-start gap-3 p-3 rounded-2xl liquid-glass-subtle text-xs sm:text-sm"
                      >
                        <span className="w-6 h-6 rounded-full pill-nutri-active text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {step.stepNumber || idx + 1}
                        </span>
                        <div className="flex-1 space-y-1">
                          <p
                            className="leading-relaxed"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            {step.instruction}
                          </p>
                          {step.durationMinutes ? (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums"
                              style={{ color: 'var(--lg-ink-muted)' }}
                            >
                              <Clock className="w-3 h-3" />
                              {step.durationMinutes} {copy.timeUnit}
                            </span>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Preview Footer */}
            <div
              className="px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--lg-divider)' }}
            >
              <button
                type="button"
                onClick={() => {
                  const target = previewRecipe;
                  setPreviewRecipe(null);
                  setDeleteTarget(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{copy.deleteBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = previewRecipe;
                  setPreviewRecipe(null);
                  onEditRecipe(target);
                }}
                className="btn-liquid-nutri rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                <span>{copy.editBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
           APPLE LIQUID GLASS DELETE CONFIRMATION MODAL
           ============================================================ */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            ref={deleteDialogRef}
            className="liquid-glass-strong rounded-[28px] max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3
                className="text-base font-bold tracking-tight"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {copy.deleteTitle}
              </h3>
            </div>

            <p
              className="text-xs leading-relaxed"
              style={{ color: 'var(--lg-ink-secondary)' }}
            >
              <strong style={{ color: 'var(--lg-ink-primary)' }}>
                &ldquo;{deleteTarget.title}&rdquo;
              </strong>{' '}
              {locale === Locale.UZ
                ? 'retseptini o‘chirmoqchimisiz? O‘chirilgan retseptni 7 kun ichida "O‘chirilganlar" bo‘limidan qayta tiklashingiz mumkin.'
                : locale === Locale.RU
                ? '— удалить этот рецепт? Его можно восстановить из корзины в течение 7 дней.'
                : '— move this recipe to Trash? You can restore it anytime within 7 days.'}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="btn-liquid-frosted rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 disabled:opacity-50 text-white font-bold text-xs shadow-md transition"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{copy.deleteBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
