import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { X, Sparkles, Send, CheckCircle2 } from 'lucide-react';
import { Locale } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { useToast } from './ToastProvider.js';

interface SuggestionModalProps {
  onClose: () => void;
  locale?: Locale;
}

export const SuggestionModal: React.FC<SuggestionModalProps> = ({
  onClose,
  locale = Locale.UZ,
}) => {
  const toast = useToast();
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [name, setName] = useState('');
  const [categoryGuess, setCategoryGuess] = useState('');
  const [notes, setNotes] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const copy =
    locale === Locale.RU
      ? {
          title: 'Предложить новый ингредиент',
          close: 'Закрыть',
          sent: 'Спасибо! Ваше предложение отправлено на проверку модератору.',
          nameLabel: 'Название ингредиента *',
          namePlaceholder: 'Например: Базилик или Куркума',
          catLabel: 'Примерная категория (необязательно)',
          catPlaceholder: 'Специи, Овощи...',
          notesLabel: 'Комментарий или синонимы',
          notesPlaceholder: 'В каких блюдах используется этот ингредиент?',
          submit: 'Отправить',
          err: 'Ошибка отправки',
        }
      : locale === Locale.EN
      ? {
          title: 'Suggest a New Ingredient',
          close: 'Close',
          sent: 'Thank you! Your suggestion has been sent for moderator review.',
          nameLabel: 'Ingredient name *',
          namePlaceholder: 'e.g. Basil or Turmeric',
          catLabel: 'Approximate category (optional)',
          catPlaceholder: 'Spices, Vegetables...',
          notesLabel: 'Notes or synonyms',
          notesPlaceholder: 'Which dishes use this ingredient?',
          submit: 'Submit',
          err: 'Submission error',
        }
      : {
          title: 'Yangi masalliq taklif qilish',
          close: 'Yopish',
          sent: "Rahmat! Taklifingiz moderator ko'rib chiqishi uchun yuborildi.",
          nameLabel: 'Masalliq nomi *',
          namePlaceholder: 'Masalan: Rayhon yoki Zarchava',
          catLabel: 'Taxminiy kategoriya (ixtiyoriy)',
          catPlaceholder: 'Ziravorlar, Sabzavotlar...',
          notesLabel: 'Izoh yoki sinonimlar',
          notesPlaceholder: 'Ushbu masalliq qanday taomlarda ishlatiladi?',
          submit: 'Yuborish',
          err: 'Xatolik',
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
    if (!name.trim()) return;

    try {
      setIsSubmitting(true);
      await api.submitIngredientSuggestion(name, categoryGuess, notes);
      setIsSent(true);
      toast.success(copy.sent);
      window.setTimeout(() => onClose(), 1200);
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
        aria-labelledby="suggestion-modal-title"
        className="liquid-glass-strong rounded-[28px] max-w-md w-full shadow-2xl p-6"
      >
        <div
          className="flex items-center justify-between pb-3 mb-4 border-b"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-culinary-amber shrink-0" />
            <h3
              id="suggestion-modal-title"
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
            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.nameLabel}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.namePlaceholder}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.catLabel}
              </label>
              <input
                type="text"
                value={categoryGuess}
                onChange={(e) => setCategoryGuess(e.target.value)}
                placeholder={copy.catPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.notesLabel}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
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
