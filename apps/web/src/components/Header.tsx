import React, { useState, useEffect, useRef } from 'react';
import {
  Globe,
  Bell,
  Check,
  User as UserIcon,
  Sun,
  Moon,
  Search,
  X,
  ChevronDown,
} from 'lucide-react';
import { Locale, UserDto, NotificationDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { UserAvatar } from './UserAvatar.js';
import { NutriLogo } from './NutriLogo.js';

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
  showDishSearch?: boolean;
  dishSearchQuery?: string;
  onDishSearchChange?: (q: string) => void;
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
  showDishSearch = false,
  dishSearchQuery = '',
  onDishSearchChange,
}) => {
  const t = getT(locale);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLocaleMenu, setShowLocaleMenu] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const localeMenuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Close menus on outside click / Escape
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

  // Press '/' to jump directly to dish search (matches Nutri-Dashboard.html)
  useEffect(() => {
    if (!showDishSearch) return;
    const handleSlashShortcut = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (
        event.key === '/' &&
        tag !== 'INPUT' &&
        tag !== 'TEXTAREA' &&
        tag !== 'SELECT' &&
        !(event.target as HTMLElement | null)?.isContentEditable
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleSlashShortcut);
    return () => document.removeEventListener('keydown', handleSlashShortcut);
  }, [showDishSearch]);

  const firstName = currentUser?.displayName?.trim().split(/\s+/)[0] || '';
  const greetingText = firstName
    ? locale === Locale.UZ
      ? `Salom, ${firstName}!`
      : locale === Locale.RU
      ? `Привет, ${firstName}!`
      : `Hi, ${firstName}!`
    : t('tagline');

  const dishSearchPlaceholder =
    locale === Locale.UZ
      ? 'Taom nomini yozing…'
      : locale === Locale.RU
      ? 'Название блюда…'
      : 'Search recipes…';

  return (
    <header className="sticky top-0 z-20 dashboard-header-glass px-4 md:px-8 py-3 flex items-center justify-between gap-3 transition-colors">
      {/* Left: Mobile Logo / Desktop Personalized Greeting */}
      <div className="flex items-center gap-3 shrink-0 min-w-0">
        <div className="flex items-center md:hidden">
          <NutriLogo className="h-7" alt="Nutri" />
        </div>
        <div className="hidden md:block">
          <p
            className="text-base lg:text-[18px] font-bold tracking-[-0.025em] truncate"
            style={{ color: 'var(--lg-ink-primary)' }}
          >
            {greetingText}
          </p>
        </div>
      </div>

      {/* Center: Frosted Apple Liquid Glass Dish Search Bar (when on Home Dashboard) */}
      {showDishSearch && onDishSearchChange && (
        <div className="flex-1 max-w-md mx-auto">
          <label className="rounded-full px-3.5 py-2 flex items-center gap-2.5 bg-gradient-to-b from-white/95 to-emerald-50/70 dark:from-[#152E24]/95 dark:to-[#0F231B]/90 border border-emerald-950/10 dark:border-emerald-300/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_4px_14px_-6px_rgba(6,75,56,0.12)] dark:shadow-[inset_0_1px_1px_rgba(117,227,162,0.14),0_6px_18px_-6px_rgba(0,0,0,0.45)] focus-within:ring-2 focus-within:ring-emerald-500/40 focus-within:border-emerald-500/45 transition cursor-text">
            <Search
              className="w-4 h-4 shrink-0 text-emerald-900/55 dark:text-emerald-200/70"
            />
            <input
              ref={searchInputRef}
              type="text"
              inputMode="search"
              role="searchbox"
              value={dishSearchQuery}
              onChange={(e) => onDishSearchChange(e.target.value)}
              placeholder={dishSearchPlaceholder}
              aria-label={dishSearchPlaceholder}
              className="w-full min-w-0 bg-transparent text-[13.5px] text-emerald-950 dark:text-emerald-50 placeholder:text-emerald-900/50 dark:placeholder:text-emerald-200/55 focus:outline-none"
            />
            {dishSearchQuery ? (
              <button
                type="button"
                onClick={() => onDishSearchChange('')}
                className="w-5 h-5 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center transition shrink-0 text-emerald-900/70 dark:text-emerald-200/80"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd
                className="hidden sm:inline-flex items-center justify-center text-[11px] font-semibold px-1.5 py-0.5 rounded-md border border-emerald-950/15 dark:border-emerald-300/25 text-emerald-900/55 dark:text-emerald-200/65 shrink-0"
              >
                /
              </kbd>
            )}
          </label>
        </div>
      )}

      {/* Right Tools: Theme, Language, Notifications, Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="relative w-9 h-9 flex items-center justify-center rounded-full liquid-glass-subtle hover:opacity-90 active:scale-95 transition overflow-hidden"
          style={{ color: 'var(--lg-ink-primary)' }}
          aria-label={t('toggleDarkMode')}
          title={isDark ? t('themeLight') : t('themeDark')}
        >
          <Sun
            className={`theme-icon-swap w-4 h-4 absolute text-brand-accent transition-all duration-300 ease-out ${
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
            type="button"
            onClick={() => {
              setShowLocaleMenu(!showLocaleMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-1.5 px-3 h-9 rounded-full liquid-glass-subtle text-xs font-semibold hover:opacity-90 active:scale-95 transition"
            style={{ color: 'var(--lg-ink-primary)' }}
          >
            <Globe className="w-3.5 h-3.5 opacity-70" />
            <span>{locale}</span>
          </button>

          {showLocaleMenu && (
            <div className="absolute right-0 mt-2 w-36 liquid-glass-strong rounded-2xl shadow-xl py-1.5 z-40">
              {(
                [
                  { code: Locale.UZ, label: "O'zbekcha" },
                  { code: Locale.RU, label: 'Русский' },
                  { code: Locale.EN, label: 'English' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    onChangeLocale(item.code);
                    setShowLocaleMenu(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs font-medium flex items-center justify-between hover:bg-emerald-500/10 transition ${
                    locale === item.code ? 'font-bold' : ''
                  }`}
                  style={{
                    color:
                      locale === item.code ? 'var(--color-secondary)' : 'var(--lg-ink-primary)',
                  }}
                >
                  <span>{item.label}</span>
                  {locale === item.code && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowLocaleMenu(false);
            }}
            className="w-9 h-9 rounded-full liquid-glass-subtle flex items-center justify-center hover:opacity-90 active:scale-95 transition relative"
            style={{ color: 'var(--lg-ink-primary)' }}
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-culinary-terracotta text-white text-[10px] font-bold flex items-center justify-center shadow">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 liquid-glass-strong rounded-2xl shadow-2xl p-3.5 z-40 max-h-96 overflow-y-auto">
              <div
                className="flex items-center justify-between pb-2.5 mb-2.5 border-b"
                style={{ borderColor: 'var(--lg-divider)' }}
              >
                <span
                  className="font-bold text-xs"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {locale === Locale.UZ
                    ? 'Xabarlar'
                    : locale === Locale.RU
                    ? 'Уведомления'
                    : 'Notifications'}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: 'var(--color-secondary)' }}
                  >
                    {locale === Locale.UZ
                      ? "Barchasini o'qilgan qilish"
                      : locale === Locale.RU
                      ? 'Прочитать все'
                      : 'Mark all read'}
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p
                  className="text-xs py-4 text-center"
                  style={{ color: 'var(--lg-ink-muted)' }}
                >
                  {locale === Locale.UZ
                    ? "Hozircha yangi xabarlar yo'q"
                    : locale === Locale.RU
                    ? 'Пока нет новых уведомлений'
                    : 'No notifications yet'}
                </p>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-xl text-xs border transition-colors ${
                        n.isRead
                          ? 'bg-white/40 dark:bg-white/5 border-transparent'
                          : 'bg-emerald-500/10 border-emerald-500/25'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className="font-semibold leading-snug"
                            style={{ color: 'var(--lg-ink-primary)' }}
                          >
                            {locale === Locale.UZ
                              ? n.titleUz
                              : locale === Locale.RU
                              ? n.titleRu
                              : n.titleEn}
                          </p>
                          <p
                            className="mt-0.5 leading-relaxed"
                            style={{ color: 'var(--lg-ink-secondary)' }}
                          >
                            {locale === Locale.UZ
                              ? n.bodyUz
                              : locale === Locale.RU
                              ? n.bodyRu
                              : n.bodyEn}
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
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full liquid-glass-subtle hover:opacity-90 active:scale-95 transition cursor-pointer"
            title={t('navProfile')}
            aria-label={t('navProfile')}
          >
            <UserAvatar user={currentUser} size="sm" />
            <span
              className="hidden sm:inline text-xs font-semibold max-w-[110px] truncate"
              style={{ color: 'var(--lg-ink-primary)' }}
            >
              {currentUser.displayName}
            </span>
            <ChevronDown
              className="hidden sm:block w-3.5 h-3.5 opacity-60"
              style={{ color: 'var(--lg-ink-muted)' }}
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-4 h-9 rounded-full btn-liquid-nutri text-xs font-bold"
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>{t('loginPrompt')}</span>
          </button>
        )}
      </div>
    </header>
  );
};
