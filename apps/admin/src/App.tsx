import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Languages,
  Layers,
  Sparkles,
  AlertTriangle,
  Users,
  ShieldCheck,
  UploadCloud,
  History,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { adminApi } from './lib/admin-api.js';
import {
  applyThemeToDocument,
  getStoredTheme,
  resolveIsDark,
  saveTheme,
} from './lib/theme.js';
import {
  AdminRole,
  AdminUserDto,
  ErrorReportStatus,
  RecipeStatus,
  SuggestionStatus,
  Theme,
} from '@recipe-finder/contracts';
import { AdminLoginPage } from './pages/AdminLoginPage.js';
import {
  AdminDashboardPage,
  AdminSection,
  DashboardNavigationTarget,
} from './pages/AdminDashboardPage.js';
import { AdminRecipesPage } from './pages/AdminRecipesPage.js';
import { AdminTranslationsPage } from './pages/AdminTranslationsPage.js';
import { AdminIngredientsPage } from './pages/AdminIngredientsPage.js';
import { AdminSuggestionsPage } from './pages/AdminSuggestionsPage.js';
import { AdminReportsPage } from './pages/AdminReportsPage.js';
import { AdminUsersPage, UserStatusFilter } from './pages/AdminUsersPage.js';
import { AdminAdminsPage } from './pages/AdminAdminsPage.js';
import { AdminImportsPage } from './pages/AdminImportsPage.js';
import { AdminAuditLogsPage } from './pages/AdminAuditLogsPage.js';

export const App: React.FC = () => {
  const [currentAdmin, setCurrentAdmin] = useState<AdminUserDto | null>(() => {
    const token = adminApi.getToken();
    if (!token) return null;
    return (
      adminApi.getStoredAdmin() || {
        id: 'admin-id',
        email: 'admin@recipefinder.uz',
        displayName: 'Recipe Finder Superadmin',
        role: AdminRole.SUPER_ADMIN,
      }
    );
  });

  useEffect(() => {
    adminApi.onUnauthorized(() => {
      setCurrentAdmin(null);
      setActiveSection('dashboard');
    });
    return () => adminApi.onUnauthorized(null);
  }, []);

  useEffect(() => {
    if (!adminApi.getToken()) return;
    let active = true;
    adminApi
      .getMe()
      .then((me) => {
        if (active) setCurrentAdmin(me);
      })
      .catch((err) => {
        console.error(err);
        if (active && !adminApi.getToken()) {
          setCurrentAdmin(null);
        }
      });
    return () => {
      active = false;
    };
  }, [currentAdmin?.id]);

  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [recipeStatusFilter, setRecipeStatusFilter] = useState<'ALL' | RecipeStatus>('ALL');
  const [suggestionStatusFilter, setSuggestionStatusFilter] = useState<SuggestionStatus>(
    SuggestionStatus.PENDING,
  );
  const [reportStatusFilter, setReportStatusFilter] = useState<ErrorReportStatus>(
    ErrorReportStatus.PENDING,
  );
  const [userStatusFilter, setUserStatusFilter] = useState<UserStatusFilter>('ALL');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(getStoredTheme()));

  const isInitialThemeMount = useRef(true);
  useEffect(() => {
    const animate = !isInitialThemeMount.current;
    isInitialThemeMount.current = false;

    setIsDark(applyThemeToDocument(theme, { animate }));
    saveTheme(theme);

    if (theme !== Theme.SYSTEM || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      setIsDark(applyThemeToDocument(Theme.SYSTEM, { animate: true }));
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isMobileMenuOpen]);

  const handleToggleDarkMode = () => {
    setTheme(isDark ? Theme.LIGHT : Theme.DARK);
  };

  const handleLogout = () => {
    adminApi.logout();
    setCurrentAdmin(null);
  };

  const handleDashboardNavigate = (target: DashboardNavigationTarget) => {
    if (target.recipeStatus !== undefined) {
      setRecipeStatusFilter(target.recipeStatus);
    }
    if (target.suggestionStatus !== undefined) {
      setSuggestionStatusFilter(target.suggestionStatus);
    }
    if (target.reportStatus !== undefined) {
      setReportStatusFilter(target.reportStatus);
    }
    if (target.userStatus !== undefined) {
      setUserStatusFilter(target.userStatus);
    }
    setActiveSection(target.section);
    setIsMobileMenuOpen(false);
  };

  const handleSidebarSelect = (section: AdminSection) => {
    if (section === 'recipes') setRecipeStatusFilter('ALL');
    if (section === 'users') setUserStatusFilter('ALL');
    if (section === 'suggestions') setSuggestionStatusFilter(SuggestionStatus.PENDING);
    if (section === 'reports') setReportStatusFilter(ErrorReportStatus.PENDING);
    setActiveSection(section);
    setIsMobileMenuOpen(false);
  };

  if (!currentAdmin) {
    return (
      <AdminLoginPage
        onLoginSuccess={setCurrentAdmin}
        isDark={isDark}
        onToggleDarkMode={handleToggleDarkMode}
      />
    );
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Boshqaruv paneli', icon: LayoutDashboard },
    { id: 'recipes', label: 'Retseptlar', icon: BookOpen },
    { id: 'translations', label: 'Tarjimalar', icon: Languages },
    { id: 'ingredients', label: 'Kanonik Masalliqlar', icon: Layers },
    { id: 'suggestions', label: 'Masalliq Takliflari', icon: Sparkles },
    { id: 'reports', label: 'Xato Xabarlari', icon: AlertTriangle },
    { id: 'users', label: 'Foydalanuvchilar', icon: Users },
    ...(currentAdmin.role === AdminRole.SUPER_ADMIN
      ? [{ id: 'admins' as const, label: 'Adminlar', icon: ShieldCheck }]
      : []),
    { id: 'imports', label: 'Dataset Import', icon: UploadCloud },
    { id: 'audit', label: 'Audit Jurnali', icon: History },
  ];

  const activeNavLabel = navItems.find((item) => item.id === activeSection)?.label || 'Admin Console';

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex transition-colors">
      {/* Mobile Sidebar Backdrop */}
      {isMobileMenuOpen && (
        <div
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar / Mobile Drawer */}
      <aside
        className={`w-64 bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 p-4 flex flex-col justify-between shrink-0 fixed inset-y-0 left-0 z-40 transform transition-transform duration-200 ease-out lg:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-center justify-between gap-2 px-3 py-4 mb-4 border-b border-stone-200 dark:border-stone-800 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sage-700 text-white font-bold flex items-center justify-center text-lg shadow shrink-0">
                🛡️
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-sm text-stone-900 dark:text-white leading-tight truncate">
                  Admin Console
                </h1>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  Recipe Finder Core
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              aria-label="Menyuni yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="space-y-1 overflow-y-auto pr-0.5 flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSidebarSelect(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition ${
                    isActive
                      ? 'bg-sage-700 text-white font-bold shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 p-3 bg-stone-50 dark:bg-stone-800/80 rounded-2xl flex items-center justify-between border border-stone-200 dark:border-stone-700/60 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <p className="font-bold text-xs text-stone-900 dark:text-white line-clamp-1">{currentAdmin.displayName}</p>
            <p className="text-[10px] text-sage-700 dark:text-sage-400 font-mono">{currentAdmin.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition shrink-0"
            title="Chiqish"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content View */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/80 dark:bg-stone-900/85 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 transition shrink-0"
              aria-label="Menyuni ochish"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider truncate">
              <span className="lg:hidden text-stone-800 dark:text-stone-100 normal-case font-bold text-sm tracking-normal">
                {activeNavLabel}
              </span>
              <span className="hidden lg:inline">Recipe Finder Control Center</span>
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleToggleDarkMode}
              className="relative w-8 h-8 flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-amber-300 hover:bg-stone-50 dark:hover:bg-stone-700 active:scale-95 transition overflow-hidden"
              aria-label="Mavzuni almashtirish"
              title={isDark ? "Yorug' rejim" : "Qorong'i rejim"}
            >
              <Sun
                className={`theme-icon-swap w-4 h-4 absolute transition-all duration-300 ease-out ${
                  isDark
                    ? 'opacity-100 rotate-0 scale-100'
                    : 'opacity-0 -rotate-90 scale-50 pointer-events-none'
                }`}
              />
              <Moon
                className={`theme-icon-swap w-4 h-4 absolute transition-all duration-300 ease-out ${
                  isDark
                    ? 'opacity-0 rotate-90 scale-50 pointer-events-none'
                    : 'opacity-100 rotate-0 scale-100'
                }`}
              />
            </button>
            <div className="flex items-center gap-2" title="Database Connected">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="hidden sm:inline text-xs font-medium text-stone-600 dark:text-stone-300">
                Database Connected
              </span>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <AdminDashboardPage onNavigate={handleDashboardNavigate} />
          )}
          {activeSection === 'recipes' && (
            <AdminRecipesPage initialStatusFilter={recipeStatusFilter} />
          )}
          {activeSection === 'translations' && <AdminTranslationsPage />}
          {activeSection === 'ingredients' && <AdminIngredientsPage />}
          {activeSection === 'suggestions' && (
            <AdminSuggestionsPage initialStatusFilter={suggestionStatusFilter} />
          )}
          {activeSection === 'reports' && (
            <AdminReportsPage initialStatusFilter={reportStatusFilter} />
          )}
          {activeSection === 'users' && (
            <AdminUsersPage initialStatusFilter={userStatusFilter} />
          )}
          {activeSection === 'admins' && (
            <AdminAdminsPage currentAdmin={currentAdmin} />
          )}
          {activeSection === 'imports' && <AdminImportsPage />}
          {activeSection === 'audit' && <AdminAuditLogsPage />}
        </main>
      </div>
    </div>
  );
};
