import React, { useState, useEffect, useRef } from 'react';
import { Globe, Bell, Check, User as UserIcon, Sun, Moon } from 'lucide-react';
import { Locale, UserDto, NotificationDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface HeaderProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  isDark: boolean;
  onToggleDarkMode: () => void;
  currentUser: UserDto | null;
  onOpenAuth: () => void;
  onGoToProfile: () => void;
  notifications: NotificationDto[];
  unreadCount: number;
  onMarkAllNotificationsRead: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  locale,
  onChangeLocale,
  isDark,
  onToggleDarkMode,
  currentUser,
  onOpenAuth,
  onGoToProfile,
  notifications,
  unreadCount,
  onMarkAllNotificationsRead,
}) => {
  const t = getT(locale);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLocaleMenu, setShowLocaleMenu] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const localeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showNotifications && !showLocaleMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (showNotifications && notificationsRef.current && !notificationsRef.current.contains(target)) {
        setShowNotifications(false);
      }
      if (showLocaleMenu && localeMenuRef.current && !localeMenuRef.current.contains(target)) {
        setShowLocaleMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNotifications(false);
        setShowLocaleMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNotifications, showLocaleMenu]);

  return (
    <header className="sticky top-0 z-20 bg-cream-100/80 dark:bg-stone-900/85 backdrop-blur-md border-b border-stone-200/60 dark:border-stone-800/80 px-4 md:px-8 py-3.5 flex items-center justify-between transition-colors">
      {/* Mobile brand title */}
      <div className="flex items-center gap-2 md:hidden">
        <span className="text-2xl">🍳</span>
        <span className="font-bold text-stone-900 dark:text-white text-base">Recipe Finder</span>
      </div>

      <div className="hidden md:block">
        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{t('tagline')}</p>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="relative w-8 h-8 flex items-center justify-center rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-amber-300 hover:bg-stone-50 dark:hover:bg-stone-700 active:scale-95 transition overflow-hidden"
          aria-label={t('toggleDarkMode')}
          title={isDark ? t('themeLight') : t('themeDark')}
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

        {/* Language selector */}
        <div className="relative" ref={localeMenuRef}>
          <button
            onClick={() => {
              setShowLocaleMenu(!showLocaleMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 transition"
          >
            <Globe className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
            <span>{locale}</span>
          </button>

          {showLocaleMenu && (
            <div className="absolute right-0 mt-1.5 w-32 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1.5 z-40">
              <button
                onClick={() => {
                  onChangeLocale(Locale.UZ);
                  setShowLocaleMenu(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 text-xs font-medium flex items-center justify-between hover:bg-stone-100 dark:hover:bg-stone-700 ${
                  locale === Locale.UZ ? 'text-sage-700 dark:text-sage-400 font-bold' : 'text-stone-700 dark:text-stone-200'
                }`}
              >
                <span>O'zbekcha</span>
                {locale === Locale.UZ && <Check className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => {
                  onChangeLocale(Locale.RU);
                  setShowLocaleMenu(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 text-xs font-medium flex items-center justify-between hover:bg-stone-100 dark:hover:bg-stone-700 ${
                  locale === Locale.RU ? 'text-sage-700 dark:text-sage-400 font-bold' : 'text-stone-700 dark:text-stone-200'
                }`}
              >
                <span>Русский</span>
                {locale === Locale.RU && <Check className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => {
                  onChangeLocale(Locale.EN);
                  setShowLocaleMenu(false);
                }}
                className={`w-full text-left px-3.5 py-1.5 text-xs font-medium flex items-center justify-between hover:bg-stone-100 dark:hover:bg-stone-700 ${
                  locale === Locale.EN ? 'text-sage-700 dark:text-sage-400 font-bold' : 'text-stone-700 dark:text-stone-200'
                }`}
              >
                <span>English</span>
                {locale === Locale.EN && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notificationsRef}>
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowLocaleMenu(false);
            }}
            className="p-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700 transition relative"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-culinary-terracotta text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-stone-900 rounded-xl shadow-xl border border-stone-200 dark:border-stone-700 p-3 z-40 max-h-96 overflow-y-auto">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-100 dark:border-stone-800">
                <span className="font-semibold text-xs text-stone-800 dark:text-stone-100">Xabarlar</span>
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllNotificationsRead}
                    className="text-[11px] font-medium text-sage-700 dark:text-emerald-400 hover:underline"
                  >
                    Barchasini o'qilgan qilish
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">Hozircha yangi xabarlar yo'q</p>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-lg text-xs border transition-colors ${
                        n.isRead
                          ? 'bg-stone-50 dark:bg-stone-800/70 border-stone-200/70 dark:border-stone-700/70'
                          : 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-700/70'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 mt-1 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-stone-900 dark:text-white leading-snug">
                            {locale === Locale.UZ ? n.titleUz : locale === Locale.RU ? n.titleRu : n.titleEn}
                          </p>
                          <p className="text-stone-600 dark:text-stone-300 mt-0.5 leading-relaxed">
                            {locale === Locale.UZ ? n.bodyUz : locale === Locale.RU ? n.bodyRu : n.bodyEn}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile / Login */}
        {currentUser ? (
          <button
            type="button"
            onClick={onGoToProfile}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl hover:bg-stone-200/70 dark:hover:bg-stone-800 transition cursor-pointer"
            title={t('navProfile')}
            aria-label={t('navProfile')}
          >
            <div className="w-8 h-8 rounded-full bg-sage-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {currentUser.displayName.charAt(0).toUpperCase()}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-stone-800 dark:text-stone-200">
              {currentUser.displayName}
            </span>
          </button>
        ) : (
          <button
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sage-700 text-white text-xs font-semibold hover:bg-sage-800 transition shadow-sm"
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>{t('loginPrompt')}</span>
          </button>
        )}
      </div>
    </header>
  );
};
