import React, { useEffect, useState } from 'react';
import {
  Languages,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  MessageSquareWarning,
  Edit3,
  X,
  Save,
} from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { useToast } from '../components/ToastProvider.js';

type TranslationFilter = 'NEEDS_REVIEW' | 'REPORTED' | 'ALL' | 'COMPLETE';
type LocaleFocus = 'ALL' | 'UZ' | 'RU' | 'EN';

interface LocaleStatus {
  titleOk: boolean;
  descriptionOk: boolean;
  stepsTranslated: number;
  totalSteps: number;
  isComplete: boolean;
}

interface TranslationStepItem {
  id: string;
  stepNumber: number;
  instructionUz: string;
  instructionRu: string;
  instructionEn: string;
}

interface TranslationQueueItem {
  id: string;
  status: string;
  cuisine: string;
  updatedAt: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz: string;
  descriptionRu: string;
  descriptionEn: string;
  steps: TranslationStepItem[];
  locales: {
    uz: LocaleStatus;
    ru: LocaleStatus;
    en: LocaleStatus;
  };
  needsReview: boolean;
  openTranslationReportsCount: number;
  openTranslationReports: Array<{
    id: string;
    description: string;
    status: string;
    createdAt: string;
  }>;
}

const LocaleBadge: React.FC<{ code: 'UZ' | 'RU' | 'EN'; status: LocaleStatus }> = ({
  code,
  status,
}) => {
  const isOk = status.isComplete;
  return (
    <span
      title={`${code}: ${status.stepsTranslated}/${status.totalSteps} bosqich tarjima qilingan`}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
        isOk
          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
      }`}
    >
      {isOk ? (
        <CheckCircle2 className="w-3 h-3 shrink-0" />
      ) : (
        <AlertTriangle className="w-3 h-3 shrink-0" />
      )}
      <span>{code}</span>
      {status.totalSteps > 0 && (
        <span className="opacity-75 font-mono text-[10px]">
          {status.stepsTranslated}/{status.totalSteps}
        </span>
      )}
    </span>
  );
};

export const AdminTranslationsPage: React.FC = () => {
  const toast = useToast();
  const [filter, setFilter] = useState<TranslationFilter>('NEEDS_REVIEW');
  const [localeFocus, setLocaleFocus] = useState<LocaleFocus>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [items, setItems] = useState<TranslationQueueItem[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    needsReview: 0,
    complete: 0,
    reported: 0,
  });

  // Editor modal state
  const [editingItem, setEditingItem] = useState<TranslationQueueItem | null>(null);
  const [titleUz, setTitleUz] = useState('');
  const [titleRu, setTitleRu] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionUz, setDescriptionUz] = useState('');
  const [descriptionRu, setDescriptionRu] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [stepsDraft, setStepsDraft] = useState<TranslationStepItem[]>([]);
  const [resolveReports, setResolveReports] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchQueue = async () => {
    try {
      setIsLoading(true);
      const res = await adminApi.listTranslations(filter, localeFocus, search);
      setItems(res.items || []);
      setSummary(res.summary || { total: 0, needsReview: 0, complete: 0, reported: 0 });
    } catch (err: any) {
      toast.error(err.message || "Tarjimalar ro'yxatini yuklab bo'lmadi");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchQueue();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [filter, localeFocus, search]);

  const openEditor = (item: TranslationQueueItem) => {
    setEditingItem(item);
    setTitleUz(item.titleUz || '');
    setTitleRu(item.titleRu || '');
    setTitleEn(item.titleEn || '');
    setDescriptionUz(item.descriptionUz || '');
    setDescriptionRu(item.descriptionRu || '');
    setDescriptionEn(item.descriptionEn || '');
    setStepsDraft(item.steps.map((s) => ({ ...s })));
    setResolveReports(item.openTranslationReportsCount > 0);
  };

  const handleStepChange = (
    stepId: string,
    field: 'instructionUz' | 'instructionRu' | 'instructionEn',
    value: string,
  ) => {
    setStepsDraft((prev) =>
      prev.map((step) => (step.id === stepId ? { ...step, [field]: value } : step)),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!titleUz.trim() || !titleRu.trim() || !titleEn.trim()) {
      toast.warning("Barcha 3 til (UZ, RU, EN) bo'yicha retsept nomi kiritilishi shart");
      return;
    }

    try {
      setIsSaving(true);
      await adminApi.updateRecipeTranslations(editingItem.id, {
        titleUz,
        titleRu,
        titleEn,
        descriptionUz,
        descriptionRu,
        descriptionEn,
        steps: stepsDraft.map((s) => ({
          id: s.id,
          instructionUz: s.instructionUz,
          instructionRu: s.instructionRu,
          instructionEn: s.instructionEn,
        })),
        resolveTranslationReports:
          editingItem.openTranslationReportsCount > 0 ? resolveReports : false,
      });
      toast.success('Retsept tarjimalari muvaffaqiyatli saqlandi');
      setEditingItem(null);
      void fetchQueue();
    } catch (err: any) {
      toast.error(err.message || "Tarjimalarni saqlab bo'lmadi");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <Languages className="w-6 h-6 text-sage-700 dark:text-sage-400" />
            <span>Tarjimalar Moderatsiyasi (UZ / RU / EN)</span>
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Retsept nomlari, tavsiflari va tayyorlash bosqichlarining uch tildagi tarjima navbati
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchQueue()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilter('NEEDS_REVIEW')}
          className={`p-4 rounded-2xl border text-left transition ${
            filter === 'NEEDS_REVIEW'
              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-400 dark:border-amber-700'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 block">
            Tekshirish kerak
          </span>
          <span className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5 block">
            {summary.needsReview}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('REPORTED')}
          className={`p-4 rounded-2xl border text-left transition ${
            filter === 'REPORTED'
              ? 'bg-red-50/70 dark:bg-red-950/30 border-red-400 dark:border-red-700'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 block">
            Tarjima xato xabarlari
          </span>
          <span className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5 block">
            {summary.reported}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('COMPLETE')}
          className={`p-4 rounded-2xl border text-left transition ${
            filter === 'COMPLETE'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 block">
            To'liq tarjima qilingan
          </span>
          <span className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5 block">
            {summary.complete}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`p-4 rounded-2xl border text-left transition ${
            filter === 'ALL'
              ? 'bg-sage-50 dark:bg-sage-950/40 border-sage-500 dark:border-sage-700'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 block">
            Jami retseptlar
          </span>
          <span className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5 block">
            {summary.total}
          </span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-stone-900 p-1 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-semibold">
            {(
              [
                { id: 'NEEDS_REVIEW', label: 'Tekshirish kerak' },
                { id: 'REPORTED', label: 'Xatolar' },
                { id: 'ALL', label: 'Barchasi' },
                { id: 'COMPLETE', label: 'Tayyor' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  filter === tab.id
                    ? 'bg-sage-700 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filter === 'NEEDS_REVIEW' && (
            <div className="flex items-center gap-1 bg-white dark:bg-stone-900 p-1 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-semibold">
              {(['ALL', 'UZ', 'RU', 'EN'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocaleFocus(loc)}
                  className={`px-2.5 py-1.5 rounded-lg transition ${
                    localeFocus === loc
                      ? 'bg-stone-800 dark:bg-stone-200 text-white dark:text-stone-900'
                      : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {loc === 'ALL' ? 'Barcha til' : loc}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Retsept nomi bo'yicha qidirish..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
          />
        </div>
      </div>

      {/* Queue List */}
      {isLoading ? (
        <div className="py-16 text-center text-stone-400">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-sage-700 mb-2" />
          <p className="text-xs">Tarjima navbati yuklanmoqda...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-stone-900 dark:text-white">
            Ushbu filtr bo'yicha retsept topilmadi
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Barcha tarjimalar ko'rib chiqilgan yoki qidiruv so'roviga mos natija yo'q.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-5 shadow-xs hover:border-sage-600/50 transition"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      {item.titleUz}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                      {item.status}
                    </span>
                    {item.openTranslationReportsCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300">
                        <MessageSquareWarning className="w-3 h-3" />
                        <span>{item.openTranslationReportsCount} ta xato xabari</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                    <p className="truncate">
                      <span className="font-bold text-stone-700 dark:text-stone-300">UZ:</span>{' '}
                      {item.titleUz || '—'}
                    </p>
                    <p className="truncate">
                      <span className="font-bold text-stone-700 dark:text-stone-300">RU:</span>{' '}
                      {item.titleRu || '—'}
                    </p>
                    <p className="truncate">
                      <span className="font-bold text-stone-700 dark:text-stone-300">EN:</span>{' '}
                      {item.titleEn || '—'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <LocaleBadge code="UZ" status={item.locales.uz} />
                    <LocaleBadge code="RU" status={item.locales.ru} />
                    <LocaleBadge code="EN" status={item.locales.en} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditor(item)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold shadow-xs transition shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Tarjimani tahrirlash</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Side-by-side Translation Editor Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-stone-900 dark:text-white truncate">
                  Tarjima tahrirlash: {editingItem.titleUz}
                </h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  UZ, RU va EN matnlarini yonma-yon tekshiring va saqlang
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition shrink-0"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
                {/* Open Translation Error Reports Banner */}
                {editingItem.openTranslationReports.length > 0 && (
                  <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-2">
                    <div className="flex items-center gap-2 text-red-700 dark:text-red-300 text-xs font-bold">
                      <MessageSquareWarning className="w-4 h-4 shrink-0" />
                      <span>
                        Foydalanuvchilardan kelgan tarjima xato xabarlari (
                        {editingItem.openTranslationReports.length})
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-red-800 dark:text-red-200 list-disc pl-5">
                      {editingItem.openTranslationReports.map((rep) => (
                        <li key={rep.id}>{rep.description}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Titles */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Retsept nomi
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        O'zbekcha (UZ) *
                      </label>
                      <input
                        type="text"
                        required
                        value={titleUz}
                        onChange={(e) => setTitleUz(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Ruscha (RU) *
                      </label>
                      <input
                        type="text"
                        required
                        value={titleRu}
                        onChange={(e) => setTitleRu(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Inglizcha (EN) *
                      </label>
                      <input
                        type="text"
                        required
                        value={titleEn}
                        onChange={(e) => setTitleEn(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Descriptions */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Qisqacha tavsif
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Tavsif (UZ)
                      </label>
                      <textarea
                        rows={3}
                        value={descriptionUz}
                        onChange={(e) => setDescriptionUz(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Tavsif (RU)
                      </label>
                      <textarea
                        rows={3}
                        value={descriptionRu}
                        onChange={(e) => setDescriptionRu(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Tavsif (EN)
                      </label>
                      <textarea
                        rows={3}
                        value={descriptionEn}
                        onChange={(e) => setDescriptionEn(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Cooking Steps */}
                {stepsDraft.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      Tayyorlash bosqichlari ({stepsDraft.length})
                    </h3>
                    <div className="space-y-4">
                      {stepsDraft.map((step) => {
                        const uzNorm = step.instructionUz.trim().toLowerCase();
                        const ruNeedsWork =
                          !step.instructionRu.trim() ||
                          step.instructionRu.trim().toLowerCase() === uzNorm;
                        const enNeedsWork =
                          !step.instructionEn.trim() ||
                          step.instructionEn.trim().toLowerCase() === uzNorm;

                        return (
                          <div
                            key={step.id}
                            className="p-3.5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-sage-700 dark:text-sage-400">
                                {step.stepNumber}-bosqich
                              </span>
                              {(ruNeedsWork || enNeedsWork) && (
                                <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                  Tarjima tekshiruvi kerak
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[10px] font-bold text-stone-500 mb-1">
                                  UZ
                                </label>
                                <textarea
                                  rows={3}
                                  value={step.instructionUz}
                                  onChange={(e) =>
                                    handleStepChange(step.id, 'instructionUz', e.target.value)
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-500 mb-1">
                                  RU {ruNeedsWork && <span className="text-amber-600">• tekshiring</span>}
                                </label>
                                <textarea
                                  rows={3}
                                  value={step.instructionRu}
                                  onChange={(e) =>
                                    handleStepChange(step.id, 'instructionRu', e.target.value)
                                  }
                                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600 ${
                                    ruNeedsWork
                                      ? 'border-amber-400 dark:border-amber-700'
                                      : 'border-stone-300 dark:border-stone-700'
                                  }`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-500 mb-1">
                                  EN {enNeedsWork && <span className="text-amber-600">• tekshiring</span>}
                                </label>
                                <textarea
                                  rows={3}
                                  value={step.instructionEn}
                                  onChange={(e) =>
                                    handleStepChange(step.id, 'instructionEn', e.target.value)
                                  }
                                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600 ${
                                    enNeedsWork
                                      ? 'border-amber-400 dark:border-amber-700'
                                      : 'border-stone-300 dark:border-stone-700'
                                  }`}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-5 sm:px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                <div>
                  {editingItem.openTranslationReportsCount > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={resolveReports}
                        onChange={(e) => setResolveReports(e.target.checked)}
                        className="rounded border-stone-300 text-sage-700 focus:ring-sage-600"
                      />
                      <span>Ochiq tarjima xato xabarlarini "Hal qilindi" deb belgilash</span>
                    </label>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold shadow transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saqlanmoqda...' : 'Tarjimalarni saqlash'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
