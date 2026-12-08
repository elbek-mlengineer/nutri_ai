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
  ChevronRight,
} from 'lucide-react';
import {
  AdminMetricsDto,
  ErrorReportStatus,
  RecipeStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';
import { adminApi } from '../lib/admin-api.js';
import type { UserStatusFilter } from './AdminUsersPage.js';

export type AdminSection =
  | 'dashboard'
  | 'recipes'
  | 'translations'
  | 'ingredients'
  | 'suggestions'
  | 'reports'
  | 'users'
  | 'admins'
  | 'imports'
  | 'audit';

export interface DashboardNavigationTarget {
  section: AdminSection;
  recipeStatus?: 'ALL' | RecipeStatus;
  suggestionStatus?: SuggestionStatus;
  reportStatus?: ErrorReportStatus;
  userStatus?: UserStatusFilter;
}

interface AdminDashboardPageProps {
  onNavigate: (target: DashboardNavigationTarget) => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigate }) => {
  const [metrics, setMetrics] = useState<AdminMetricsDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await adminApi.getDashboard();
      setMetrics(res);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Ko'rsatkichlarni yuklab bo'lmadi");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  if (isLoading && !metrics) {
    return (
      <div className="py-20 text-center text-stone-400">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-sage-700 mb-2" />
        <p className="text-xs">Ma'lumotlar yuklanmoqda...</p>
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-xs text-red-600 font-semibold">{error}</p>
        <button
          type="button"
          onClick={fetchMetrics}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 text-white text-xs font-bold hover:bg-sage-800 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Qayta urinish</span>
        </button>
      </div>
    );
  }

  if (!metrics) return null;

  const cards: Array<{
    id: string;
    label: string;
    hint: string;
    value: number;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    target: DashboardNavigationTarget;
  }> = [
    {
      id: 'all-recipes',
      label: 'Jami Retseptlar',
      hint: "Barcha retseptlarni ko'rish",
      value: metrics.totalRecipes,
      icon: BookOpen,
      color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
      target: { section: 'recipes', recipeStatus: 'ALL' },
    },
    {
      id: 'published-recipes',
      label: 'Nashr qilingan',
      hint: "Nashr qilinganlarni ko'rish",
      value: metrics.publishedRecipes,
      icon: CheckCircle,
      color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
      target: { section: 'recipes', recipeStatus: RecipeStatus.PUBLISHED },
    },
    {
      id: 'draft-recipes',
      label: 'Qoralamalar',
      hint: "Qoralamalarni ko'rish",
      value: metrics.draftRecipes,
      icon: FileText,
      color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50',
      target: { section: 'recipes', recipeStatus: RecipeStatus.DRAFT },
    },
    {
      id: 'ingredients',
      label: 'Kanonik Masalliqlar',
      hint: "Masalliqlar ro'yxati",
      value: metrics.totalIngredients,
      icon: Layers,
      color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50',
      target: { section: 'ingredients' },
    },
    {
      id: 'pending-suggestions',
      label: 'Kutilayotgan Takliflar',
      hint: 'Moderatsiya navbati',
      value: metrics.pendingSuggestions,
      icon: Sparkles,
      color: 'text-culinary-amber bg-amber-50 dark:bg-amber-950/50',
      target: { section: 'suggestions', suggestionStatus: SuggestionStatus.PENDING },
    },
    {
      id: 'pending-reports',
      label: "Ko'rib chiqilmagan Xatolar",
      hint: "Xato xabarlarini ko'rish",
      value: metrics.pendingReports,
      icon: AlertTriangle,
      color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50',
      target: { section: 'reports', reportStatus: ErrorReportStatus.PENDING },
    },
    {
      id: 'active-users',
      label: 'Faol Foydalanuvchilar',
      hint: "Foydalanuvchilar ro'yxati",
      value: metrics.totalUsers,
      icon: Users,
      color: 'text-sage-700 dark:text-sage-400 bg-sage-50 dark:bg-sage-950/50',
      target: { section: 'users', userStatus: 'ACTIVE' },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Tizim Ko'rsatkichlari (Dashboard)
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            PostgreSQL ma'lumotlar bazasining real vaqt ko'rsatkichlari — bo'limga o'tish uchun kartochkani bosing
          </p>
        </div>

        <button
          type="button"
          onClick={fetchMetrics}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onNavigate(c.target)}
              title={c.hint}
              className="group bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-sage-600/60 dark:hover:border-sage-500/60 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-4 text-left w-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-sage-600"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400 block truncate">
                  {c.label}
                </span>
                <span className="text-2xl font-extrabold text-stone-900 dark:text-white block leading-tight mt-0.5">
                  {c.value}
                </span>
                <span className="text-[11px] text-sage-700 dark:text-sage-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity block mt-0.5 truncate">
                  {c.hint}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-300 dark:text-stone-600 group-hover:text-sage-700 dark:group-hover:text-sage-400 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          );
        })}
      </div>

      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <h2 className="text-sm font-bold text-stone-900 dark:text-white mb-2">Tizim holati</h2>
        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
          Recipe Finder API operatsion holatda. Barcha kanonik taksonomiya, retsept qoralamalari, foydalanuvchilar boshqaruvi va moderatsiya navbatlari to'liq integratsiya qilingan.
        </p>
      </div>
    </div>
  );
};
