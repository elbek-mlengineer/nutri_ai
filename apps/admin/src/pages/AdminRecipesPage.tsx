import React, { useState, useEffect } from 'react';
import { BookOpen, Check, Archive, Plus, Search } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { RecipeStatus } from '@recipe-finder/contracts';

export const AdminRecipesPage: React.FC = () => {
  const [recipes, setRecipes] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const fetchRecipes = async () => {
    try {
      setIsLoading(true);
      const res = await adminApi.listRecipes(
        statusFilter === 'ALL' ? undefined : (statusFilter as RecipeStatus),
        search,
      );
      setRecipes(res);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipes();
  }, [statusFilter, search]);

  const handlePublish = async (id: string) => {
    await adminApi.publishRecipe(id);
    fetchRecipes();
  };

  const handleArchive = async (id: string) => {
    await adminApi.archiveRecipe(id);
    fetchRecipes();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900">
            Retseptlar Boshqaruvi
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Ommaviy katalog retseptlari va nashr etish holati
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200">
        <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg transition ${statusFilter === 'ALL' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'}`}
          >
            Barchasi
          </button>
          <button
            onClick={() => setStatusFilter(RecipeStatus.PUBLISHED)}
            className={`px-3 py-1.5 rounded-lg transition ${statusFilter === RecipeStatus.PUBLISHED ? 'bg-white text-emerald-600 shadow-xs' : 'text-stone-500'}`}
          >
            Nashr qilingan
          </button>
          <button
            onClick={() => setStatusFilter(RecipeStatus.DRAFT)}
            className={`px-3 py-1.5 rounded-lg transition ${statusFilter === RecipeStatus.DRAFT ? 'bg-white text-amber-600 shadow-xs' : 'text-stone-500'}`}
          >
            Qoralamalar
          </button>
          <button
            onClick={() => setStatusFilter(RecipeStatus.ARCHIVED)}
            className={`px-3 py-1.5 rounded-lg transition ${statusFilter === RecipeStatus.ARCHIVED ? 'bg-white text-stone-600 shadow-xs' : 'text-stone-500'}`}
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
            className="pl-9 pr-4 py-1.5 rounded-xl border border-stone-200 text-xs outline-none w-64"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Taom nomi (O'zbek / English)</th>
              <th className="px-4 py-3">Oshxona</th>
              <th className="px-4 py-3">Vaqt</th>
              <th className="px-4 py-3">Holati</th>
              <th className="px-4 py-3 text-right">Amallar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {recipes.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50/50">
                <td className="px-4 py-3">
                  <p className="font-bold text-stone-900">{r.titleUz}</p>
                  <p className="text-[11px] text-stone-400">{r.titleEn}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-cream-200 text-stone-700 font-medium">
                    {r.cuisine}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-stone-600">
                  {r.totalTimeMinutes} daqiqa
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      r.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : r.status === 'DRAFT'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {r.status !== 'PUBLISHED' && (
                      <button
                        onClick={() => handlePublish(r.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition"
                      >
                        Nashr qilish
                      </button>
                    )}
                    {r.status !== 'ARCHIVED' && (
                      <button
                        onClick={() => handleArchive(r.id)}
                        className="px-2.5 py-1 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600 font-semibold text-[11px] transition"
                      >
                        Arxivlash
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
