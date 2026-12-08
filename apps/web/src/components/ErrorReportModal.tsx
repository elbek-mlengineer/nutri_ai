import React, { useState } from 'react';
import { X, AlertTriangle, Send } from 'lucide-react';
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
  const [category, setCategory] = useState<ErrorReportCategory>(
    ErrorReportCategory.INGREDIENT_ISSUE,
  );
  const [description, setDescription] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    try {
      setIsSubmitting(true);
      await api.submitErrorReport(recipeId, category, description);
      setIsSent(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      toast.error(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 rounded-2xl max-w-md w-full border border-stone-200 dark:border-stone-800 shadow-xl p-6">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2 text-culinary-amber">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="font-bold text-sm text-stone-900 dark:text-white">
              Xatolik haqida xabar berish
            </h3>
          </div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSent ? (
          <div className="py-8 text-center text-emerald-600 font-bold text-sm">
            Rahmat! Xatolik xabaringiz adminga yuborildi.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {recipeTitle && (
              <p className="text-xs text-stone-500">
                Retsept: <span className="font-semibold text-stone-800 dark:text-stone-200">{recipeTitle}</span>
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Kategoriya
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ErrorReportCategory)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
              >
                <option value={ErrorReportCategory.INGREDIENT_ISSUE}>Masalliq miqdori yoki nomida xatolik</option>
                <option value={ErrorReportCategory.STEP_INSTRUCTION}>Tayyorlash bosqichida tushunmovchilik</option>
                <option value={ErrorReportCategory.TRANSLATION_ERROR}>Tarjimada noaniqlik</option>
                <option value={ErrorReportCategory.MATCHING_BUG}>Qidiruv va mos kelishdagi xato</option>
                <option value={ErrorReportCategory.OTHER}>Boshqa masala</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Muammo tavsifi *
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Xatolikni batafsil tasvirlab bering..."
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !description.trim()}
              className="w-full py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Yuborish</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
