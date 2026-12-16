import React from 'react';
import { Home, Search, BookOpen, Heart, User, LogOut } from 'lucide-react';
import { Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { NutriLogo } from './NutriLogo.js';

interface NavigationProps {
  activeTab: 'home' | 'search' | 'my-recipes' | 'favorites' | 'profile';
  onSelectTab: (tab: 'home' | 'search' | 'my-recipes' | 'favorites' | 'profile') => void;
  locale: Locale;
  onLogout?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  locale,
  onLogout,
}) => {
  const t = getT(locale);

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'search', label: t('navSearch'), icon: Search },
    { id: 'my-recipes', label: t('navMyRecipes'), icon: BookOpen },
    { id: 'favorites', label: t('navFavorites'), icon: Heart },
    { id: 'profile', label: t('navProfile'), icon: User },
  ] as const;

  return (
    <>
      {/* Desktop Frosted Apple Liquid Glass Sidebar */}
      <aside className="hidden md:flex flex-col w-64 dashboard-sidebar-glass px-4 py-5 shrink-0 fixed top-0 bottom-0 left-0 z-30 transition-colors">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="px-3 pt-1 pb-5 mb-4 text-left group"
        >
          <NutriLogo className="h-9 transition-transform duration-300 group-hover:scale-[1.02]" alt="Nutri" />
          <p
            className="text-[12px] font-medium mt-1.5 tracking-wide"
            style={{ color: 'var(--lg-ink-muted)' }}
          >
            Smart Kitchen AI
          </p>
        </button>

        <nav className="flex flex-col gap-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[14.5px] transition-all duration-200 active:scale-[0.98] ${
                  isActive
                    ? 'pill-nutri-active font-semibold'
                    : 'font-medium text-stone-600 dark:text-stone-300 hover:bg-emerald-900/[0.06] dark:hover:bg-emerald-300/[0.08] hover:text-emerald-900 dark:hover:text-emerald-200'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    isActive ? 'stroke-[2.2]' : 'opacity-75'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div
          className="pt-3 mt-3 border-t space-y-2.5"
          style={{ borderColor: 'var(--lg-divider)' }}
        >
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-semibold liquid-glass-subtle hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/30 active:scale-[0.98] transition-all duration-200 group"
              style={{ color: 'var(--lg-ink-secondary)' }}
            >
              <span className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">
                <LogOut className="w-4 h-4" />
              </span>
              <span className="truncate">{t('logoutBtn')}</span>
            </button>
          )}

          <div className="px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--lg-ink-primary)' }}>
                Nutri v{__APP_VERSION__}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.85)]" />
            </div>
            <p className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
              Uzbek &amp; International AI
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Frosted Liquid Glass Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-[#0D1E17]/95 backdrop-blur-2xl border-t border-emerald-950/10 dark:border-emerald-300/15 z-30 flex items-center justify-around py-1.5 px-1 shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl text-[11px] font-medium transition-all active:scale-95 ${
                isActive
                  ? 'text-brand-primary font-semibold'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4px]' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
