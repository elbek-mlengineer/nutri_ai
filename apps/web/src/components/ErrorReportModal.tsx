import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { X, AlertTriangle, Send, CheckCircle2 } from 'lucide-react';
import { ErrorReportCategory, Locale } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { useToast } from './ToastProvider.js';

interface ErrorReportModalProps {
  recipeId?: string;
  recipeTitle?: string;
  onClose: () => void;
  locale: Locale;
}

export const ErrorReportModal: React.FC<ErrorReportModalProps> = ({
  recipeId,
  recipeTitle,
  onClose,
  locale,
}) => {
  const toast = useToast();
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [category, setCategory] = useState<ErrorReportCategory>(
    ErrorReportCategory.INGREDIENT_ISSUE,
  );
  const [description, setDescription] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const copy =
    locale === Locale.RU
      ? {
          title: 'Сообщить об ошибке',
          close: 'Закрыть',
          sent: 'Спасибо! Сообщение об ошибке отправлено администратору.',
          recipeLabel: 'Рецепт',
          catLabel: 'Категория',
          catIngredient: 'Ошибка в количестве или названии ингредиента',
          catStep: 'Неточность в шаге приготовления',
          catTranslation: 'Ошибка в переводе',
          catMatching: 'Ошибка поиска и подбора',
          catOther: 'Другое',
          descLabel: 'Описание проблемы *',
          descPlaceholder: 'Опишите ошибку подробнее...',
          submit: 'Отправить',
          err: 'Произошла ошибка',
        }
      : locale === Locale.EN
      ? {
          title: 'Report an Issue',
          close: 'Close',
          sent: 'Thank you! Your report has been sent to the admin team.',
          recipeLabel: 'Recipe',
          catLabel: 'Category',
          catIngredient: 'Ingredient amount or name issue',
          catStep: 'Unclear preparation step',
          catTranslation: 'Translation issue',
          catMatching: 'Search or matching bug',
          catOther: 'Other',
          descLabel: 'Issue description *',
          descPlaceholder: 'Describe the issue in detail...',
          submit: 'Submit',
          err: 'An error occurred',
        }
      : {
          title: 'Xatolik haqida xabar berish',
          close: 'Yopish',
          sent: 'Rahmat! Xatolik xabaringiz adminga yuborildi.',
          recipeLabel: 'Retsept',
          catLabel: 'Kategoriya',
          catIngredient: 'Masalliq miqdori yoki nomida xatolik',
          catStep: 'Tayyorlash bosqichida tushunmovchilik',
          catTranslation: 'Tarjimada noaniqlik',
          catMatching: 'Qidiruv va mos kelishdagi xato',
          catOther: 'Boshqa masala',
          descLabel: 'Muammo tavsifi *',
          descPlaceholder: 'Xatolikni batafsil tasvirlab bering...',
          submit: 'Yuborish',
          err: 'Xatolik yuz berdi',
        };

  useGSAP(
    () => {
      if (!backdropRef.current || !dialogRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
      gsap.fromTo(
        dialogRef.current,
        { opacity: 0, y: 16, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity' },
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    try {
      setIsSubmitting(true);
      await api.submitErrorReport(recipeId, category, description);
      setIsSent(true);
      toast.success(copy.sent);
      window.setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      toast.error(err.message || copy.err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="error-report-modal-title"
        className="liquid-glass-strong rounded-[28px] max-w-md w-full shadow-2xl p-6"
      >
        <div
          className="flex items-center justify-between pb-3 mb-4 border-b"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          <div className="flex items-center gap-2 text-culinary-amber">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3
              id="error-report-modal-title"
              className="font-bold text-sm"
              style={{ color: 'var(--lg-ink-primary)' }}
            >
              {copy.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center hover:opacity-80 active:scale-95 transition"
            style={{ color: 'var(--lg-ink-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSent ? (
          <div className="py-7 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-emerald-700 dark:text-emerald-300 font-bold text-sm leading-relaxed">
              {copy.sent}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {recipeTitle && (
              <p className="text-xs" style={{ color: 'var(--lg-ink-muted)' }}>
                {copy.recipeLabel}:{' '}
                <span className="font-semibold" style={{ color: 'var(--lg-ink-primary)' }}>
                  {recipeTitle}
                </span>
              </p>
            )}

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.catLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ErrorReportCategory)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <option value={ErrorReportCategory.INGREDIENT_ISSUE}>{copy.catIngredient}</option>
                <option value={ErrorReportCategory.STEP_INSTRUCTION}>{copy.catStep}</option>
                <option value={ErrorReportCategory.TRANSLATION_ERROR}>{copy.catTranslation}</option>
                <option value={ErrorReportCategory.MATCHING_BUG}>{copy.catMatching}</option>
                <option value={ErrorReportCategory.OTHER}>{copy.catOther}</option>
              </select>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.descLabel}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={copy.descPlaceholder}
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !description.trim()}
              className="w-full py-2.5 rounded-full btn-liquid-nutri disabled:opacity-40 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{copy.submit}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
