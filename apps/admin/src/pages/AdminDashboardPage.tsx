import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle,
  FileText,
  Layers,
  Sparkles,
  AlertTriangle,
  Users,
  RefreshCw,
} from 'lucide-react';
import { AdminMetricsDto } from '@recipe-finder/contracts';
import { adminApi } from '../lib/admin-api.js';

export const AdminDashboardPage: React.FC = () => {
  const [metrics, setMetrics] = useState<AdminMetricsDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMetrics = async () => {
    try {
      setIsLoading(true);
      const res = await adminApi.getDashboard();
      setMetrics(res);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  if (isLoading || !metrics) {
    return (
      <div className="py-20 text-center text-stone-400">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-sage-700 mb-2" />
        <p className="text-xs">Ma'lumotlar yuklanmoqda...</p>
      </div>
    );
  }

  const cards = [
    { label: 'Jami Retseptlar', value: metrics.totalRecipes, icon: BookOpen, color: 'text-blue-600 bg-blue-50' },
    { label: 'Nashr qilingan', value: metrics.publishedRecipes, icon: CheckCircle, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Qoralamalar', value: metrics.draftRecipes, icon: FileText, color: 'text-amber-600 bg-amber-50' },
    { label: 'Kanonik Masalliqlar', value: metrics.totalIngredients, icon: Layers, color: 'text-purple-600 bg-purple-50' },
    { label: 'Kutilayotgan Takliflar', value: metrics.pendingSuggestions, icon: Sparkles, color: 'text-culinary-amber bg-amber-50' },
    { label: 'Ko\'rib chiqilmagan Xatolar', value: metrics.pendingReports, icon: AlertTriangle, color: 'text-red-600 bg-red-50' },
    { label: 'Faol Foydalanuvchilar', value: metrics.totalUsers, icon: Users, color: 'text-sage-700 bg-sage-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900">
            Tizim Ko'rsatkichlari (Dashboard)
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            PostgreSQL ma'lumotlar bazasining real vaqt ko'rsatkichlari
          </p>
        </div>

        <button
          onClick={fetchMetrics}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-medium text-stone-500 block">{c.label}</span>
                <span className="text-2xl font-extrabold text-stone-900">{c.value}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs">
        <h2 className="text-sm font-bold text-stone-900 mb-2">Tizim holati</h2>
        <p className="text-xs text-stone-600 leading-relaxed">
          Recipe Finder API operatsion holatda. Barcha kanonik taksonomiya, retsept qoralamalari va moderatsiya navbatlari to'liq integratsiya qilingan.
        </p>
      </div>
    </div>
  );
};
