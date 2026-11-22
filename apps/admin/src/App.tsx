import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Sparkles,
  AlertTriangle,
  UploadCloud,
  History,
  LogOut,
  Shield,
} from 'lucide-react';
import { adminApi } from './lib/admin-api.js';
import { AdminUserDto } from '@recipe-finder/contracts';
import { AdminLoginPage } from './pages/AdminLoginPage.js';
import { AdminDashboardPage } from './pages/AdminDashboardPage.js';
import { AdminRecipesPage } from './pages/AdminRecipesPage.js';
import { AdminIngredientsPage } from './pages/AdminIngredientsPage.js';
import { AdminSuggestionsPage } from './pages/AdminSuggestionsPage.js';
import { AdminReportsPage } from './pages/AdminReportsPage.js';
import { AdminImportsPage } from './pages/AdminImportsPage.js';
import { AdminAuditLogsPage } from './pages/AdminAuditLogsPage.js';

export const App: React.FC = () => {
  const [currentAdmin, setCurrentAdmin] = useState<AdminUserDto | null>(() => {
    const token = adminApi.getToken();
    if (token) {
      return {
        id: 'admin-id',
        email: 'admin@recipefinder.uz',
        displayName: 'Recipe Finder Superadmin',
        role: 'SUPER_ADMIN' as any,
      };
    }
    return null;
  });

  const [activeSection, setActiveSection] = useState<
    'dashboard' | 'recipes' | 'ingredients' | 'suggestions' | 'reports' | 'imports' | 'audit'
  >('dashboard');

  const handleLogout = () => {
    adminApi.logout();
    setCurrentAdmin(null);
  };

  if (!currentAdmin) {
    return <AdminLoginPage onLoginSuccess={setCurrentAdmin} />;
  }

  const navItems = [
    { id: 'dashboard', label: 'Boshqaruv paneli', icon: LayoutDashboard },
    { id: 'recipes', label: 'Retseptlar', icon: BookOpen },
    { id: 'ingredients', label: 'Kanonik Masalliqlar', icon: Layers },
    { id: 'suggestions', label: 'Masalliq Takliflari', icon: Sparkles },
    { id: 'reports', label: 'Xato Xabarlari', icon: AlertTriangle },
    { id: 'imports', label: 'Dataset Import', icon: UploadCloud },
    { id: 'audit', label: 'Audit Jurnali', icon: History },
  ] as const;

  return (
    <div className="min-h-screen bg-stone-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-stone-900 text-stone-200 p-4 flex flex-col justify-between shrink-0 fixed top-0 bottom-0 left-0 z-20">
        <div>
          <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-stone-800">
            <div className="w-9 h-9 rounded-xl bg-sage-700 text-white font-bold flex items-center justify-center text-lg shadow">
              🛡️
            </div>
            <div>
              <h1 className="font-bold text-sm text-white leading-tight">Admin Console</h1>
              <p className="text-[11px] text-stone-400">Recipe Finder Core</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition ${
                    isActive
                      ? 'bg-sage-700 text-white font-bold shadow-sm'
                      : 'text-stone-400 hover:bg-stone-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 bg-stone-800/80 rounded-2xl flex items-center justify-between border border-stone-700/60">
          <div className="space-y-0.5">
            <p className="font-bold text-xs text-white line-clamp-1">{currentAdmin.displayName}</p>
            <p className="text-[10px] text-sage-400 font-mono">{currentAdmin.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 text-stone-400 hover:text-red-400 transition"
            title="Chiqish"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content View */}
      <div className="flex-1 pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-stone-200 px-8 py-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
            Recipe Finder Control Center
          </span>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-medium text-stone-600">Database Connected</span>
          </div>
        </header>

        <main className="p-8 max-w-6xl w-full mx-auto">
          {activeSection === 'dashboard' && <AdminDashboardPage />}
          {activeSection === 'recipes' && <AdminRecipesPage />}
          {activeSection === 'ingredients' && <AdminIngredientsPage />}
          {activeSection === 'suggestions' && <AdminSuggestionsPage />}
          {activeSection === 'reports' && <AdminReportsPage />}
          {activeSection === 'imports' && <AdminImportsPage />}
          {activeSection === 'audit' && <AdminAuditLogsPage />}
        </main>
      </div>
    </div>
  );
};
