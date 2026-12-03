import React, { useState, useEffect } from 'react';
import { Sparkles, Check, GitMerge, X, RefreshCw } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { SuggestionStatus } from '@recipe-finder/contracts';

interface AdminSuggestionsPageProps {
  initialStatusFilter?: SuggestionStatus;
}

export const AdminSuggestionsPage: React.FC<AdminSuggestionsPageProps> = ({
  initialStatusFilter = SuggestionStatus.PENDING,
}) => {
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<SuggestionStatus>(initialStatusFilter);
  const [isLoading, setIsLoading] = useState(true);
  const [mergeTargetId, setMergeTargetId] = useState<string>('');
  const [activeMergeSuggestionId, setActiveMergeSuggestionId] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const fetchSuggestions = async () => {
    try {
      setIsLoading(true);
      const [res, ings] = await Promise.all([
        adminApi.listSuggestions(statusFilter),
        adminApi.listIngredients(),
      ]);
      setSuggestions(res);
      setIngredients(ings);
      if (ings.length > 0 && !mergeTargetId) setMergeTargetId(ings[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
  }, [statusFilter]);

  const handleModerate = async (
    id: string,
    action: SuggestionStatus,
    targetId?: string,
  ) => {
    try {
      await adminApi.moderateSuggestion(id, action, targetId);
      setActiveMergeSuggestionId(null);
      fetchSuggestions();
    } catch (err: any) {
      alert(err.message || 'Xatolik');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900">
            Foydalanuvchilar Masalliq Takliflari
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Tasdiqlash, mavjud masalliqqa sinonim sifatida birlashtirish yoki rad etish
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSuggestions}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="flex items-center gap-1 bg-white p-1.5 rounded-xl border border-stone-200 text-xs font-semibold w-fit">
        <button
          onClick={() => setStatusFilter(SuggestionStatus.PENDING)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === SuggestionStatus.PENDING ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500'}`}
        >
          Kutilayotganlar
        </button>
        <button
          onClick={() => setStatusFilter(SuggestionStatus.APPROVED)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === SuggestionStatus.APPROVED ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500'}`}
        >
          Tasdiqlanganlar
        </button>
        <button
          onClick={() => setStatusFilter(SuggestionStatus.MERGED_AS_SYNONYM)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === SuggestionStatus.MERGED_AS_SYNONYM ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500'}`}
        >
          Sinonim qilinganlar
        </button>
        <button
          onClick={() => setStatusFilter(SuggestionStatus.REJECTED)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === SuggestionStatus.REJECTED ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500'}`}
        >
          Rad etilganlar
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        {suggestions.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-400">
            Ushbu holatda takliflar mavjud emas.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Taklif qilingan nom</th>
                <th className="px-4 py-3">Taxminiy kategoriya</th>
                <th className="px-4 py-3">Izoh / Muallif</th>
                <th className="px-4 py-3">Sana</th>
                <th className="px-4 py-3 text-right">Moderatsiya amali</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {suggestions.map((s) => (
                <tr key={s.id} className="hover:bg-stone-50/50">
                  <td className="px-4 py-3 font-bold text-stone-900">
                    {s.suggestedName}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {s.categoryGuess || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-stone-800">{s.notes || '—'}</p>
                    <p className="text-[10px] text-stone-400">
                      {s.user?.displayName || 'Anonim'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-stone-400 text-[11px]">
                    {new Date(s.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.status === 'PENDING' ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleModerate(s.id, SuggestionStatus.APPROVED)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Tasdiqlash</span>
                        </button>

                        <button
                          onClick={() => setActiveMergeSuggestionId(s.id)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center gap-1"
                        >
                          <GitMerge className="w-3 h-3" />
                          <span>Sinonim qilish</span>
                        </button>

                        <button
                          onClick={() => handleModerate(s.id, SuggestionStatus.REJECTED)}
                          className="px-2.5 py-1 rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-600 font-semibold text-[11px] flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Rad etish</span>
                        </button>
                      </div>
                    ) : (
                      <span className="font-bold text-[11px] text-stone-500">
                        {s.status}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Merge Modal */}
      {activeMergeSuggestionId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200">
            <h3 className="font-bold text-sm text-stone-900 mb-2">
              Kanonik masalliqqa sinonim sifatida biriktirish
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Ushbu taklif qilingan nom qaysi mavjud masalliqning sinonimi hisoblanadi?
            </p>

            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs mb-4"
            >
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.nameUz} ({ing.nameEn})
                </option>
              ))}
            </select>

            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => setActiveMergeSuggestionId(null)}
                className="px-3.5 py-1.5 rounded-xl border border-stone-300 font-semibold"
              >
                Bekor qilish
              </button>
              <button
                onClick={() => handleModerate(activeMergeSuggestionId, SuggestionStatus.MERGED_AS_SYNONYM, mergeTargetId)}
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-bold"
              >
                Birlashtirish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
