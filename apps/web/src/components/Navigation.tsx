import React from 'react';
import { Home, Search, BookOpen, Heart, User } from 'lucide-react';
import { Locale } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface NavigationProps {
  activeTab: 'home' | 'search' | 'my-recipes' | 'favorites' | 'profile';
  onSelectTab: (tab: 'home' | 'search' | 'my-recipes' | 'favorites' | 'profile') => void;
  locale: Locale;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onSelectTab, locale }) => {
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
      {/* Desktop Sidebar (Left) */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 p-4 shrink-0 fixed top-0 bottom-0 left-0 z-20">
        <div className="flex items-center gap-3 px-3 py-4 mb-6">
          <div className="w-10 h-10 rounded-xl bg-sage-700 flex items-center justify-center text-white font-bold text-xl shadow-sm">
            🍳
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight text-stone-900 dark:text-white">Recipe Finder</h1>
            <p className="text-xs text-stone-500">Smart Kitchen AI</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-3.5 px-3.5 py-3 rounded-xl font-medium text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-sage-700 text-white shadow-sm'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-stone-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 bg-cream-200 dark:bg-stone-800 rounded-xl text-xs text-stone-600 dark:text-stone-400">
          <p className="font-semibold text-stone-800 dark:text-stone-200 mb-1">
            Recipe Finder v{__APP_VERSION__}
          </p>
          <p>Uzbek & International Kitchens</p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 z-30 flex items-center justify-around py-2 px-1 shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg text-[11px] font-medium transition-all ${
                isActive
                  ? 'text-sage-700 dark:text-sage-500'
                  : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-300'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
