import React, { useState } from 'react';
import { X, Sparkles, Send } from 'lucide-react';
import { api } from '../lib/api.js';
import { useToast } from './ToastProvider.js';

interface SuggestionModalProps {
  onClose: () => void;
}

export const SuggestionModal: React.FC<SuggestionModalProps> = ({ onClose }) => {
  const toast = useToast();
  const [name, setName] = useState('');
  const [categoryGuess, setCategoryGuess] = useState('');
  const [notes, setNotes] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setIsSubmitting(true);
      await api.submitIngredientSuggestion(name, categoryGuess, notes);
      setIsSent(true);
      setTimeout(() => onClose(), 1500);
    } catch (err: any) {
      toast.error(err.message || 'Xatolik');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 rounded-2xl max-w-md w-full border border-stone-200 dark:border-stone-800 shadow-xl p-6">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2 text-sage-700">
            <Sparkles className="w-5 h-5 text-culinary-amber" />
            <h3 className="font-bold text-sm text-stone-900 dark:text-white">
              Yangi masalliq taklif qilish
            </h3>
          </div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSent ? (
          <div className="py-8 text-center text-emerald-600 font-bold text-sm">
            Rahmat! Taklifingiz moderator ko'rib chiqishi uchun yuborildi.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Masalliq nomi *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Rayhon yoki Zarchava"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Taxminiy kategoriya (ixtiyoriy)
              </label>
              <input
                type="text"
                value={categoryGuess}
                onChange={(e) => setCategoryGuess(e.target.value)}
                placeholder="Ziravorlar, Sabzavotlar..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Izoh yoki sinonimlar
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ushbu masalliq qanday taomlarda ishlatiladi?"
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 text-xs outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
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
