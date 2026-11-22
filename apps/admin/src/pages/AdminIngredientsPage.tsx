import React, { useState, useEffect } from 'react';
import { Layers, Plus, Search, Tag } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';

export const AdminIngredientsPage: React.FC = () => {
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form State
  const [nameUz, setNameUz] = useState('');
  const [nameRu, setNameRu] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [aliases, setAliases] = useState('');
  const [isStaple, setIsStaple] = useState(false);

  const fetchIngredients = async () => {
    try {
      const res = await adminApi.listIngredients();
      setIngredients(res);
      if (res.length > 0 && res[0].categoryId) {
        setCategoryId(res[0].categoryId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchIngredients();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameUz || !nameEn) return;

    try {
      await adminApi.createIngredient({
        nameUz,
        nameRu: nameRu || nameUz,
        nameEn,
        categoryId: categoryId || ingredients[0]?.categoryId,
        isStaple,
        aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean),
      });
      setShowCreateModal(false);
      setNameUz('');
      setNameRu('');
      setNameEn('');
      setAliases('');
      fetchIngredients();
    } catch (err: any) {
      alert(err.message || 'Xatolik');
    }
  };

  const filtered = ingredients.filter((ing) => {
    const q = search.toLowerCase();
    return (
      ing.nameUz.toLowerCase().includes(q) ||
      ing.nameRu.toLowerCase().includes(q) ||
      ing.nameEn.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900">
            Kanonik Masalliqlar Taksonomiyasi
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Ko'p tilli nomlar, sinonimlar va asosiy mahsulotlar
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-md transition"
        >
          <Plus className="w-4 h-4" />
          <span>Yangi Masalliq</span>
        </button>
      </div>

      <div className="bg-white p-3 rounded-2xl border border-stone-200 flex items-center justify-between">
        <div className="relative w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Masalliq qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 rounded-xl border border-stone-200 text-xs outline-none"
          />
        </div>
        <span className="text-xs text-stone-500 font-medium">
          Jami: {ingredients.length} ta
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">O'zbekcha</th>
              <th className="px-4 py-3">Русский</th>
              <th className="px-4 py-3">English</th>
              <th className="px-4 py-3">Kategoriya</th>
              <th className="px-4 py-3">Sinonimlar / Aliases</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.map((ing) => (
              <tr key={ing.id} className="hover:bg-stone-50/50">
                <td className="px-4 py-3 font-bold text-stone-900">
                  {ing.nameUz}
                  {ing.isStaple && (
                    <span className="ml-2 px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                      Staple
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-stone-700">{ing.nameRu}</td>
                <td className="px-4 py-3 text-stone-700">{ing.nameEn}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-600 font-medium">
                    {ing.category?.nameUz || 'Kategoriyasiz'}
                  </span>
                </td>
                <td className="px-4 py-3 text-[11px] text-stone-400">
                  {ing.aliases?.map((a: any) => a.alias).join(', ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200">
            <h2 className="text-base font-bold text-stone-900 mb-4">
              Yangi kanonik masalliq qo'shish
            </h2>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">O'zbekcha nomi *</label>
                <input
                  type="text"
                  required
                  value={nameUz}
                  onChange={(e) => setNameUz(e.target.value)}
                  placeholder="Masalan: Rayhon"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Русское название</label>
                <input
                  type="text"
                  value={nameRu}
                  onChange={(e) => setNameRu(e.target.value)}
                  placeholder="Базилик"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">English name *</label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="Basil"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Sinonimlar (vergul bilan)</label>
                <input
                  type="text"
                  value={aliases}
                  onChange={(e) => setAliases(e.target.value)}
                  placeholder="rayhon, rayxon, fresh basil, bazilik"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="staple"
                  checked={isStaple}
                  onChange={(e) => setIsStaple(e.target.checked)}
                />
                <label htmlFor="staple" className="font-medium text-stone-700">
                  Doimiy mavjud asosiy mahsulot (Staple)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 font-semibold"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-sage-700 text-white font-bold"
                >
                  Qo'shish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
