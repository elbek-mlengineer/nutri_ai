import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Globe,
  Moon,
  Sun,
  Monitor,
  Clock,
  Shield,
  Trash2,
  LogOut,
  Smartphone,
  Link2,
  Unlink,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Sparkles,
  Pencil,
  AlertTriangle,
  User as UserIcon,
  Bell,
  Mail,
  Send,
} from 'lucide-react';
import {
  AuthProvider,
  Locale,
  PRESET_AVATARS,
  Theme,
  UserDto,
  resolveUserAvatarUrl,
} from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';
import { UserAvatar } from '../components/UserAvatar.js';
import { api } from '../lib/api.js';

interface ProfilePageProps {
  user: UserDto | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onUpdatePreferences: (prefs: any) => void;
  locale: Locale;
  onChangeLocale: (loc: Locale) => void;
  theme: Theme;
  onChangeTheme: (theme: Theme) => void;
  activeSessions: any[];
  onRevokeSession: (sessionId: string) => void;
  onRevokeAllSessions: () => void;
  onLinkIdentity: (provider: AuthProvider, providerUserId: string, email?: string) => Promise<void>;
  onUnlinkIdentity: (provider: AuthProvider) => Promise<void>;
  onUserUpdated?: (user: UserDto) => void;
  onDeleteAccount: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  onOpenAuth,
  onLogout,
  onUpdatePreferences,
  locale,
  onChangeLocale,
  theme,
  onChangeTheme,
  activeSessions,
  onRevokeSession,
  onRevokeAllSessions,
  onLinkIdentity,
  onUnlinkIdentity,
  onUserUpdated,
  onDeleteAccount,
}) => {
  const t = getT(locale);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const avatarDrawerRef = useRef<HTMLDivElement | null>(null);

  const [historyEnabled, setHistoryEnabled] = useState(
    user?.preferences?.historyEnabled ?? true,
  );
  const [notifySuggestions, setNotifySuggestions] = useState(
    user?.preferences?.notifySuggestions ?? true,
  );
  const [notifyReports, setNotifyReports] = useState(
    user?.preferences?.notifyReports ?? true,
  );
  const [notifySecurity, setNotifySecurity] = useState(
    user?.preferences?.notifySecurity ?? true,
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [savingAvatarUrl, setSavingAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [linkingProvider, setLinkingProvider] = useState<AuthProvider | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [identityBusy, setIdentityBusy] = useState<AuthProvider | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [telegramLinkSession, setTelegramLinkSession] = useState<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresAt: number;
  } | null>(null);
  const [telegramConflict, setTelegramConflict] = useState<{
    telegramLabel: string;
    botUsername?: string | null;
    botUrl?: string | null;
    conflictAccount?: {
      displayName: string;
      isTelegramOnly: boolean;
    };
  } | null>(null);

  // Sync local preference toggles when user preferences refresh
  useEffect(() => {
    if (!user?.preferences) return;
    if (typeof user.preferences.historyEnabled === 'boolean') {
      setHistoryEnabled(user.preferences.historyEnabled);
    }
    if (typeof user.preferences.notifySuggestions === 'boolean') {
      setNotifySuggestions(user.preferences.notifySuggestions);
    }
    if (typeof user.preferences.notifyReports === 'boolean') {
      setNotifyReports(user.preferences.notifyReports);
    }
    if (typeof user.preferences.notifySecurity === 'boolean') {
      setNotifySecurity(user.preferences.notifySecurity);
    }
  }, [
    user?.preferences?.historyEnabled,
    user?.preferences?.notifySuggestions,
    user?.preferences?.notifyReports,
    user?.preferences?.notifySecurity,
  ]);

  const formatDeviceLabel = (raw?: string | null): string => {
    if (!raw) return t('profileWebBrowser');
    if (!raw.includes('Mozilla/') && raw.length <= 42) return raw;
    let browser = t('profileWebBrowser');
    if (/Edg\//i.test(raw)) browser = 'Edge';
    else if (/OPR\/|Opera/i.test(raw)) browser = 'Opera';
    else if (/Chrome\//i.test(raw) && !/Edg\//i.test(raw)) browser = 'Chrome';
    else if (/Firefox\//i.test(raw)) browser = 'Firefox';
    else if (/Safari\//i.test(raw) && !/Chrome\//i.test(raw)) browser = 'Safari';

    let os = '';
    if (/Windows/i.test(raw)) os = 'Windows';
    else if (/iPhone|iPad|iOS/i.test(raw)) os = 'iOS';
    else if (/Android/i.test(raw)) os = 'Android';
    else if (/Macintosh|Mac OS/i.test(raw)) os = 'macOS';
    else if (/Linux/i.test(raw)) os = 'Linux';

    return os ? `${browser} • ${os}` : browser;
  };

  // GSAP Page Entrance Choreography
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.prof-hero-reveal', {
          y: 18,
          opacity: 0,
          duration: 0.52,
          clearProps: 'transform,opacity',
        })
          .from(
            '.prof-stat-pill',
            {
              y: 10,
              opacity: 0,
              duration: 0.34,
              stagger: 0.05,
              clearProps: 'transform,opacity',
            },
            '-=0.3',
          )
          .from(
            '.prof-card-reveal',
            {
              y: 16,
              opacity: 0,
              duration: 0.42,
              stagger: 0.06,
              clearProps: 'transform,opacity',
            },
            '-=0.22',
          );
      });
    },
    { scope: rootRef, dependencies: [Boolean(user)] },
  );

  // Smooth GSAP reveal for Avatar Studio Picker
  useGSAP(
    () => {
      if (!showAvatarPicker || !avatarDrawerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          avatarDrawerRef.current,
          { y: -10, opacity: 0, scale: 0.98 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.32,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { dependencies: [showAvatarPicker] },
  );

  useEffect(() => {
    if (!telegramLinkSession) return;
    let cancelled = false;

    const checkLinkStatus = async () => {
      if (cancelled) return;
      if (Date.now() >= telegramLinkSession.expiresAt) {
        setTelegramLinkSession(null);
        setIdentityError(t('authTelegramExpired'));
        return;
      }

      try {
        const res = await api.pollTelegramBotLink(telegramLinkSession.code);
        if (cancelled) return;
        if (res.status === 'APPROVED' && res.user) {
          setTelegramLinkSession(null);
          setTelegramConflict(null);
          setIdentityError(null);
          onUserUpdated?.(res.user);
        } else if (res.status === 'CONFLICT') {
          setTelegramLinkSession(null);
          setIdentityError(null);
          setTelegramConflict({
            telegramLabel: res.telegramLabel || 'Telegram',
            botUsername: res.botUsername,
            botUrl: res.botUrl,
            conflictAccount: res.conflictAccount,
          });
        } else if (res.status === 'EXPIRED') {
          setTelegramLinkSession(null);
          setIdentityError(t('authTelegramExpired'));
        }
      } catch (err: any) {
        if (cancelled) return;
        setTelegramLinkSession(null);
        setIdentityError(err?.message || "Telegram hisobini ulab bo'lmadi");
      }
    };

    const intervalId = window.setInterval(() => {
      void checkLinkStatus();
    }, 1800);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [telegramLinkSession]);

  const handleStartTelegramBotLink = async () => {
    setIdentityError(null);
    setTelegramConflict(null);
    setLinkingProvider(null);
    try {
      setIdentityBusy(AuthProvider.TELEGRAM);
      const session = await api.initTelegramBotLink();
      setTelegramLinkSession({
        code: session.code,
        botUsername: session.botUsername,
        botUrl: session.botUrl,
        expiresAt: Date.now() + session.expiresInSeconds * 1000,
      });
      window.open(session.botUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setIdentityError(err?.message || t('authTelegramNotConfigured'));
    } finally {
      setIdentityBusy(null);
    }
  };

  const identities = user?.identities || [];
  const findIdentity = (provider: AuthProvider) =>
    identities.find((i) => i.provider === provider);

  const handleLinkSubmit = async (e: React.FormEvent, provider: AuthProvider) => {
    e.preventDefault();
    const val = linkInput.trim();
    if (!val) return;
    setIdentityError(null);
    try {
      setIdentityBusy(provider);
      await onLinkIdentity(
        provider,
        val,
        provider === AuthProvider.GOOGLE ? val : undefined,
      );
      setLinkingProvider(null);
      setLinkInput('');
    } catch (err: any) {
      setIdentityError(err.message || "Hisobni ulab bo'lmadi");
    } finally {
      setIdentityBusy(null);
    }
  };

  const handleUnlink = async (provider: AuthProvider) => {
    setIdentityError(null);
    try {
      setIdentityBusy(provider);
      await onUnlinkIdentity(provider);
    } catch (err: any) {
      setIdentityError(err.message || "Hisobni uzib bo'lmadi");
    } finally {
      setIdentityBusy(null);
    }
  };

  const toggleHistory = () => {
    const next = !historyEnabled;
    setHistoryEnabled(next);
    onUpdatePreferences({ historyEnabled: next });
  };

  const copy = {
    eyebrow:
      locale === Locale.UZ
        ? 'Nutri Shaxsiy Profil'
        : locale === Locale.RU
        ? 'Личный профиль Nutri'
        : 'Nutri Personal Account',
    statLinked:
      locale === Locale.UZ ? 'Hisob' : locale === Locale.RU ? 'Аккаунты' : 'Linked',
    statSessions:
      locale === Locale.UZ ? 'Sessiya' : locale === Locale.RU ? 'Сессии' : 'Sessions',
    changeAvatar:
      locale === Locale.UZ
        ? "Avatarni o'zgartirish"
        : locale === Locale.RU
        ? 'Сменить аватар'
        : 'Change avatar',
    hideAvatar:
      locale === Locale.UZ ? 'Yopish' : locale === Locale.RU ? 'Скрыть' : 'Close',
    pickAvatarTitle:
      locale === Locale.UZ
        ? 'Avatarni tanlang (6 ta)'
        : locale === Locale.RU
        ? 'Выберите аватар (6)'
        : 'Choose an avatar (6)',
    savingText:
      locale === Locale.UZ
        ? 'Saqlanmoqda...'
        : locale === Locale.RU
        ? 'Сохранение...'
        : 'Saving...',
    connectedAccountsTitle:
      locale === Locale.UZ
        ? 'Ulangan hisoblar'
        : locale === Locale.RU
        ? 'Связанные аккаунты'
        : 'Connected accounts',
    linkedSuffix:
      locale === Locale.UZ ? 'ta ulangan' : locale === Locale.RU ? 'связано' : 'linked',
    connectedBadge:
      locale === Locale.UZ ? 'Ulangan' : locale === Locale.RU ? 'Подключён' : 'Connected',
    notConnected:
      locale === Locale.UZ ? 'Ulanmagan' : locale === Locale.RU ? 'Не подключён' : 'Not linked',
    linkBtn: locale === Locale.UZ ? 'Ulash' : locale === Locale.RU ? 'Связать' : 'Link',
    unlinkBtn: locale === Locale.UZ ? 'Uzish' : locale === Locale.RU ? 'Отвязать' : 'Unlink',
    confirmBtn:
      locale === Locale.UZ ? 'Tasdiqlash' : locale === Locale.RU ? 'Подтвердить' : 'Confirm',
    cancelShort: locale === Locale.UZ ? 'Bekor' : locale === Locale.RU ? 'Отмена' : 'Cancel',
  };

  const renderThemeSelector = () => (
    <div className="flex flex-wrap items-center justify-between gap-2.5 py-3">
      <div className="flex items-center gap-2.5">
        <span
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: 'var(--lg-badge-soft-bg)',
            color: 'var(--lg-badge-soft-ink)',
          }}
        >
          <Moon className="w-4 h-4" />
        </span>
        <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--lg-ink-primary)' }}>
          {t('themeSetting')}
        </span>
      </div>

      <div className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass-subtle text-xs font-semibold">
        {(
          [
            { key: Theme.LIGHT, label: t('themeLight'), icon: Sun },
            { key: Theme.DARK, label: t('themeDark'), icon: Moon },
            { key: Theme.SYSTEM, label: t('themeSystem'), icon: Monitor },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = theme === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeTheme(item.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition active:scale-95 ${
                active ? 'pill-nutri-active font-bold' : 'hover:opacity-80'
              }`}
              style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // Guest View
  if (!user) {
    return (
      <div ref={rootRef} className="relative -mt-1 md:-mt-3 pb-24">
        <div className="search-ambient-bg" aria-hidden="true">
          <div className="search-ambient-orb search-orb-1" />
          <div className="search-ambient-orb search-orb-2" />
          <div className="search-ambient-orb search-orb-3" />
        </div>

        <div className="relative z-10 max-w-md mx-auto py-8 space-y-5">
          <div className="prof-hero-reveal liquid-glass-strong rounded-[30px] p-7 text-center space-y-5">
            <div
              className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-white shadow-[0_14px_30px_-8px_rgba(12,149,96,0.45)]"
              style={{
                background: 'linear-gradient(135deg, #064B38 0%, #0C9560 58%, #64BF4F 100%)',
              }}
            >
              <UserIcon className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {t('loginPrompt')}
              </h2>
              <p
                className="text-xs leading-relaxed max-w-xs mx-auto"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t('profileGuestDesc')}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full btn-liquid-nutri rounded-2xl py-3 px-4 text-sm font-bold flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('profileLoginSignupBtn')}</span>
            </button>
          </div>

          <div className="prof-card-reveal liquid-glass rounded-[26px] p-5">
            {renderThemeSelector()}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative -mt-1 md:-mt-3 pb-24">
      {/* SOFT BOTANICAL MESH BACKDROP */}
      <div className="search-ambient-bg" aria-hidden="true">
        <div className="search-ambient-orb search-orb-1" />
        <div className="search-ambient-orb search-orb-2" />
        <div className="search-ambient-orb search-orb-3" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto space-y-5">
        {/* ============================================================
             1. EDITORIAL NUTRI GRADIENT PROFILE HERO CARD
             ============================================================ */}
        <section className="prof-hero-reveal profile-hero rounded-[28px] px-6 py-7 sm:px-9 sm:py-8 text-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Glowing Avatar + User Identity */}
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setShowAvatarPicker((prev) => !prev);
                  setAvatarError(null);
                }}
                className="relative group shrink-0 rounded-full p-1 bg-gradient-to-tr from-[#C5F36A] via-[#35C978] to-white/60 shadow-[0_12px_28px_-6px_rgba(0,0,0,0.45)] hover:scale-[1.03] active:scale-95 transition focus:outline-none focus:ring-2 focus:ring-[#C5F36A]"
                title={copy.changeAvatar}
              >
                <div className="rounded-full overflow-hidden bg-white dark:bg-[#0D1117] p-0.5">
                  <UserAvatar user={user} size="lg" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white text-[#064B38] flex items-center justify-center shadow-md group-hover:scale-110 transition">
                  <Pencil className="w-3.5 h-3.5" />
                </span>
              </button>

              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-[#C5F36A]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{copy.eyebrow}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] leading-tight text-white truncate">
                  {user.displayName}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5F7EC]/90">
                  <span>
                    {user.phoneNumber || user.email || t('profileConnectedViaSocial')}
                  </span>
                  {user.phoneNumber && user.email && (
                    <>
                      <span className="opacity-50">•</span>
                      <span className="opacity-80">{user.email}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAvatarPicker((prev) => !prev);
                    setAvatarError(null);
                  }}
                  className="inline-flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-[11px] font-semibold text-white transition"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{showAvatarPicker ? copy.hideAvatar : copy.changeAvatar}</span>
                </button>
              </div>
            </div>

            {/* Right: Compact KPI Pills + Frosted Logout CTA */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="prof-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[76px]">
                <div className="text-lg font-bold tabular-nums leading-none text-[#C5F36A]">
                  {identities.length}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statLinked}
                </div>
              </div>

              <div className="prof-stat-pill px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center min-w-[76px]">
                <div className="text-lg font-bold tabular-nums leading-none text-white">
                  {activeSessions.length}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mt-1">
                  {copy.statSessions}
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="md:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white text-xs sm:text-sm font-bold hover:-translate-y-0.5 active:scale-95 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('logoutBtn')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================
             1.5 EXPANDABLE APPLE LIQUID GLASS AVATAR STUDIO PICKER
             ============================================================ */}
        {showAvatarPicker && (
          <div
            ref={avatarDrawerRef}
            className="liquid-glass-strong rounded-[26px] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs sm:text-sm font-bold"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {copy.pickAvatarTitle}
              </span>
              {savingAvatarUrl && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{copy.savingText}</span>
                </span>
              )}
            </div>

            {avatarError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{avatarError}</p>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {PRESET_AVATARS.map((preset) => {
                const currentAvatar = resolveUserAvatarUrl(
                  user.avatarUrl,
                  user.email || user.id || user.displayName,
                );
                const isSelected = currentAvatar === preset.url;
                const label =
                  locale === Locale.UZ
                    ? preset.labelUz
                    : locale === Locale.RU
                    ? preset.labelRu
                    : preset.labelEn;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!!savingAvatarUrl}
                    onClick={async () => {
                      if (isSelected) return;
                      setAvatarError(null);
                      try {
                        setSavingAvatarUrl(preset.url);
                        const updated = await api.updateAvatar(preset.url);
                        onUserUpdated?.(updated);
                      } catch (err: any) {
                        setAvatarError(err.message || 'Xatolik yuz berdi');
                      } finally {
                        setSavingAvatarUrl(null);
                      }
                    }}
                    className={`ing-card liquid-glass ${
                      isSelected ? 'is-selected' : ''
                    } rounded-2xl p-3 flex flex-col items-center gap-2 disabled:opacity-60`}
                  >
                    <div className="w-14 h-14 rounded-full bg-white p-1 shadow-sm overflow-hidden">
                      <img
                        src={preset.url}
                        alt={label}
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <span
                      className="text-[11px] font-semibold truncate max-w-full"
                      style={{
                        color: isSelected ? 'var(--color-primary)' : 'var(--lg-ink-primary)',
                      }}
                    >
                      {label}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute top-2 right-2" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
             2. 2-COLUMN APPLE LIQUID GLASS BENTO GRID
             ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (6 cols): Preferences + Active Sessions */}
          <div className="lg:col-span-6 space-y-5">
            {/* 2A. Preferences Card */}
            <section className="prof-card-reveal liquid-glass-strong rounded-[26px] overflow-hidden">
              <div
                className="h-1 w-full"
                style={{
                  background: 'linear-gradient(90deg, #064B38 0%, #0C9560 55%, #72C94C 100%)',
                }}
              />
              <div className="p-5 sm:p-6 space-y-2">
                <h3
                  className="font-bold text-xs uppercase tracking-wider mb-1"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  {t('profilePrefsHeading')}
                </h3>

                {/* Language Selector */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2.5 py-3 border-b"
                  style={{ borderColor: 'var(--lg-divider)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: 'var(--lg-badge-soft-bg)',
                        color: 'var(--lg-badge-soft-ink)',
                      }}
                    >
                      <Globe className="w-4 h-4" />
                    </span>
                    <span
                      className="text-xs sm:text-sm font-semibold"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {t('languageSetting')}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass-subtle text-xs font-semibold">
                    {(
                      [
                        { code: Locale.UZ, label: "O'zbek" },
                        { code: Locale.RU, label: 'Русский' },
                        { code: Locale.EN, label: 'English' },
                      ] as const
                    ).map((item) => {
                      const active = locale === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => onChangeLocale(item.code)}
                          className={`px-3 py-1.5 rounded-full transition active:scale-95 ${
                            active ? 'pill-nutri-active font-bold' : 'hover:opacity-80'
                          }`}
                          style={!active ? { color: 'var(--lg-ink-secondary)' } : undefined}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Theme Selector */}
                <div
                  className="border-b"
                  style={{ borderColor: 'var(--lg-divider)' }}
                >
                  {renderThemeSelector()}
                </div>

                {/* Search History Toggle */}
                <div className="flex items-center justify-between gap-3 pt-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: 'var(--lg-badge-soft-bg)',
                        color: 'var(--lg-badge-soft-ink)',
                      }}
                    >
                      <Clock className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <span
                        className="text-xs sm:text-sm font-semibold block"
                        style={{ color: 'var(--lg-ink-primary)' }}
                      >
                        {t('historySetting')}
                      </span>
                      <span
                        className="text-[11px] block leading-snug"
                        style={{ color: 'var(--lg-ink-muted)' }}
                      >
                        {t('profileHistoryDesc')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={historyEnabled}
                    onClick={toggleHistory}
                    className={`w-12 h-7 flex items-center rounded-full p-1 transition-all duration-200 shrink-0 ${
                      historyEnabled
                        ? 'justify-end shadow-[0_4px_12px_-3px_rgba(12,149,96,0.55)]'
                        : 'bg-stone-300 dark:bg-stone-700 justify-start'
                    }`}
                    style={
                      historyEnabled
                        ? {
                            background:
                              'linear-gradient(120deg, #064B38 0%, #0C9560 55%, #35C978 100%)',
                          }
                        : undefined
                    }
                  >
                    <div className="w-5 h-5 rounded-full bg-white shadow-md" />
                  </button>
                </div>

                {/* Notification Preferences Toggles */}
                <div
                  className="mt-3 pt-3 border-t space-y-3"
                  style={{ borderColor: 'var(--lg-divider)' }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: 'var(--lg-badge-soft-bg)',
                        color: 'var(--lg-badge-soft-ink)',
                      }}
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </span>
                    <span
                      className="text-xs font-bold uppercase tracking-wider"
                      style={{ color: 'var(--color-secondary)' }}
                    >
                      {locale === Locale.RU
                        ? 'Уведомления'
                        : locale === Locale.EN
                        ? 'Notifications'
                        : 'Bildirishnomalar'}
                    </span>
                  </div>

                  {(
                    [
                      {
                        key: 'notifySuggestions' as const,
                        checked: notifySuggestions,
                        setter: setNotifySuggestions,
                        label:
                          locale === Locale.RU
                            ? 'Статус предложений ингредиентов'
                            : locale === Locale.EN
                            ? 'Ingredient suggestion updates'
                            : "Masalliq takliflari holati",
                      },
                      {
                        key: 'notifyReports' as const,
                        checked: notifyReports,
                        setter: setNotifyReports,
                        label:
                          locale === Locale.RU
                            ? 'Ответы на сообщения об ошибках'
                            : locale === Locale.EN
                            ? 'Error report updates'
                            : "Xatolik xabarlari bo'yicha javoblar",
                      },
                      {
                        key: 'notifySecurity' as const,
                        checked: notifySecurity,
                        setter: setNotifySecurity,
                        label:
                          locale === Locale.RU
                            ? 'Уведомления безопасности и входа'
                            : locale === Locale.EN
                            ? 'Security & sign-in alerts'
                            : 'Xavfsizlik va kirish xabarlari',
                      },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3"
                    >
                      <span
                        className="text-xs font-medium"
                        style={{ color: 'var(--lg-ink-primary)' }}
                      >
                        {item.label}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.checked}
                        aria-label={item.label}
                        onClick={() => {
                          const nextVal = !item.checked;
                          item.setter(nextVal);
                          onUpdatePreferences({ [item.key]: nextVal });
                        }}
                        className={`w-11 h-6 flex items-center rounded-full p-0.5 transition-all duration-200 shrink-0 ${
                          item.checked
                            ? 'justify-end shadow-[0_4px_12px_-3px_rgba(12,149,96,0.5)]'
                            : 'bg-stone-300 dark:bg-stone-700 justify-start'
                        }`}
                        style={
                          item.checked
                            ? {
                                background:
                                  'linear-gradient(120deg, #064B38 0%, #0C9560 55%, #35C978 100%)',
                              }
                            : undefined
                        }
                      >
                        <div className="w-5 h-5 rounded-full bg-white shadow-md" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 2B. Security & Active Sessions Card */}
            <section className="prof-card-reveal liquid-glass rounded-[26px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="font-bold text-xs uppercase tracking-wider flex items-center gap-2"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  <Shield className="w-4 h-4" />
                  <span>{t('activeSessions')}</span>
                </h3>

                {activeSessions.length > 1 && (
                  <button
                    type="button"
                    onClick={onRevokeAllSessions}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                  >
                    {t('revokeAllSessions')}
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {activeSessions.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 liquid-glass-subtle rounded-2xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          background: 'var(--lg-badge-soft-bg)',
                          color: 'var(--lg-badge-soft-ink)',
                        }}
                      >
                        <Smartphone className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="font-semibold truncate"
                            style={{ color: 'var(--lg-ink-primary)' }}
                            title={s.deviceInfo || undefined}
                          >
                            {formatDeviceLabel(s.deviceInfo)}
                          </span>
                          {s.isCurrent && (
                            <span
                              className="px-2 py-0.5 rounded-full font-bold text-[10px]"
                              style={{
                                background: 'var(--lg-badge-soft-bg)',
                                color: 'var(--lg-badge-soft-ink)',
                              }}
                            >
                              {t('profileCurrentSession')}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[11px] tabular-nums mt-0.5"
                          style={{ color: 'var(--lg-ink-muted)' }}
                        >
                          {s.ipAddress}
                        </p>
                      </div>
                    </div>

                    {!s.isCurrent && (
                      <button
                        type="button"
                        onClick={() => onRevokeSession(s.id)}
                        className="px-3 py-1.5 rounded-full hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold text-[11px] transition shrink-0"
                      >
                        {t('revokeSession')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (6 cols): Connected Accounts + Danger Zone */}
          <div className="lg:col-span-6 space-y-5">
            {/* 2C. Connected Accounts Card */}
            <section className="prof-card-reveal liquid-glass rounded-[26px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="font-bold text-xs uppercase tracking-wider flex items-center gap-2"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  <Link2 className="w-4 h-4" />
                  <span>{copy.connectedAccountsTitle}</span>
                </h3>
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                  style={{
                    background: 'var(--lg-badge-soft-bg)',
                    color: 'var(--lg-badge-soft-ink)',
                  }}
                >
                  {identities.length} {copy.linkedSuffix}
                </span>
              </div>

              {identityError && (
                <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-300 font-medium">
                  {identityError}
                </div>
              )}

              {telegramConflict && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Bu Telegram hisobi ({telegramConflict.telegramLabel}) allaqachon boshqa profilga ulangan
                    </p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                      Oldingi ulangan hisobni o&apos;chirish uchun{' '}
                      <strong>
                        {telegramConflict.botUsername
                          ? `@${telegramConflict.botUsername}`
                          : 'Telegram bot'}
                      </strong>{' '}
                      ga{' '}
                      <code className="px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60 font-mono font-bold">
                        /delete_account
                      </code>{' '}
                      buyrug&apos;ini yuboring, tasdiqlang va keyin bu yerdan qaytadan{' '}
                      <strong>«Ulash»</strong> tugmasini bosing.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {telegramConflict.botUrl && (
                      <a
                        href={telegramConflict.botUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs transition shadow-sm"
                      >
                        <span>
                          Telegram botni ochish (@{telegramConflict.botUsername})
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setTelegramConflict(null)}
                      className="btn-liquid-frosted rounded-xl px-3.5 py-2 text-xs font-semibold"
                    >
                      {t('close')}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {(
                  [
                    {
                      provider: AuthProvider.LOCAL,
                      label:
                        locale === Locale.RU
                          ? 'Email и пароль'
                          : locale === Locale.EN
                          ? 'Email & Password'
                          : 'Email va Parol',
                      badge: <Mail className="w-4 h-4" />,
                      canLinkManually: false,
                      placeholder: '',
                    },
                    {
                      provider: AuthProvider.GOOGLE,
                      label: 'Google',
                      badge: <span className="font-extrabold text-sm">G</span>,
                      canLinkManually: true,
                      placeholder:
                        locale === Locale.RU
                          ? 'Google email (например: user@gmail.com)'
                          : locale === Locale.EN
                          ? 'Google email (e.g. user@gmail.com)'
                          : 'Google email (masalan: user@gmail.com)',
                    },
                    {
                      provider: AuthProvider.TELEGRAM,
                      label: 'Telegram',
                      badge: <Send className="w-4 h-4" />,
                      canLinkManually: true,
                      placeholder:
                        locale === Locale.RU
                          ? 'Telegram username или ID (например: @username)'
                          : locale === Locale.EN
                          ? 'Telegram username or ID (e.g. @username)'
                          : 'Telegram username yoki ID (masalan: @username)',
                    },
                  ] as const
                ).map((item) => {
                  const linked = findIdentity(item.provider);
                  const canUnlink = Boolean(linked && identities.length > 1);
                  const isBusy = identityBusy === item.provider;

                  return (
                    <div
                      key={item.provider}
                      className="p-3.5 liquid-glass-subtle rounded-2xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
                            style={
                              linked
                                ? {
                                    background:
                                      'linear-gradient(135deg, #064B38 0%, #0C9560 65%, #35C978 100%)',
                                    color: '#ffffff',
                                  }
                                : {
                                    background: 'var(--lg-badge-soft-bg)',
                                    color: 'var(--lg-badge-soft-ink)',
                                  }
                            }
                          >
                            {item.badge}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="font-bold text-sm"
                                style={{ color: 'var(--lg-ink-primary)' }}
                              >
                                {item.label}
                              </span>
                              {linked && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                  style={{
                                    background: 'var(--lg-badge-soft-bg)',
                                    color: 'var(--lg-badge-soft-ink)',
                                  }}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  {copy.connectedBadge}
                                </span>
                              )}
                            </div>
                            <p
                              className="text-[11px] truncate mt-0.5"
                              style={{ color: 'var(--lg-ink-muted)' }}
                            >
                              {linked
                                ? linked.providerEmail || linked.providerUserId
                                : copy.notConnected}
                            </p>
                          </div>
                        </div>

                        {linked ? (
                          <button
                            type="button"
                            disabled={!canUnlink || isBusy}
                            onClick={() => handleUnlink(item.provider)}
                            title={
                              !canUnlink
                                ? "Yagona kirish usulini uzib bo'lmaydi"
                                : 'Ulanishni uzish'
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass-subtle hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 font-semibold text-[11px] transition shrink-0"
                            style={{ color: 'var(--lg-ink-secondary)' }}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Unlink className="w-3 h-3" />
                            )}
                            <span>{copy.unlinkBtn}</span>
                          </button>
                        ) : item.canLinkManually ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (item.provider === AuthProvider.TELEGRAM) {
                                if (telegramLinkSession) {
                                  setTelegramLinkSession(null);
                                } else {
                                  void handleStartTelegramBotLink();
                                }
                                return;
                              }
                              setIdentityError(null);
                              setLinkingProvider(
                                linkingProvider === item.provider ? null : item.provider,
                              );
                              setLinkInput('');
                            }}
                            className="btn-liquid-nutri disabled:opacity-50 rounded-full px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Link2 className="w-3 h-3" />
                            )}
                            <span>{copy.linkBtn}</span>
                          </button>
                        ) : null}
                      </div>

                      {item.provider === AuthProvider.TELEGRAM && !linked && telegramLinkSession && (
                        <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 space-y-2.5">
                          <p
                            className="text-[11px] font-medium"
                            style={{ color: 'var(--lg-ink-secondary)' }}
                          >
                            {t('authTelegramBotDesc')}
                          </p>
                          <a
                            href={telegramLinkSession.botUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#0C9560] to-[#35C978] hover:brightness-105 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm"
                          >
                            <span>
                              {t('authTelegramOpenBotBtn')} (@{telegramLinkSession.botUsername})
                            </span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <div className="flex items-center justify-between pt-0.5">
                            <span
                              className="text-[11px] font-medium flex items-center gap-1.5"
                              style={{ color: 'var(--color-secondary)' }}
                            >
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              {t('authTelegramWaiting')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTelegramLinkSession(null)}
                              className="text-[11px] font-semibold hover:underline"
                              style={{ color: 'var(--lg-ink-muted)' }}
                            >
                              {t('cancel')}
                            </button>
                          </div>
                        </div>
                      )}

                      {item.provider !== AuthProvider.TELEGRAM &&
                        linkingProvider === item.provider &&
                        !linked && (
                          <form
                            onSubmit={(e) => handleLinkSubmit(e, item.provider)}
                            className="flex flex-col sm:flex-row gap-2 pt-1"
                          >
                            <input
                              type="text"
                              required
                              value={linkInput}
                              onChange={(e) => setLinkInput(e.target.value)}
                              placeholder={item.placeholder}
                              className="flex-1 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#0f231b]/90 border border-emerald-950/15 dark:border-emerald-300/20 text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
                              style={{ color: 'var(--lg-ink-primary)' }}
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="submit"
                                disabled={isBusy}
                                className="btn-liquid-nutri disabled:opacity-50 rounded-xl px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1"
                              >
                                {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                                <span>{copy.confirmBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setLinkingProvider(null)}
                                className="btn-liquid-frosted rounded-xl px-3 py-2 text-xs font-semibold"
                              >
                                {copy.cancelShort}
                              </button>
                            </div>
                          </form>
                        )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2D. Danger Zone Card */}
            <section className="prof-card-reveal rounded-[26px] p-5 sm:p-6 border border-rose-500/25 bg-gradient-to-br from-rose-500/10 via-white/70 to-amber-500/5 dark:from-rose-950/35 dark:via-[#121D19]/80 dark:to-rose-950/20 backdrop-blur-xl space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <h3 className="font-bold text-xs uppercase tracking-wider">
                  {t('profileDangerZone')}
                </h3>
              </div>

              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t('profileDangerDesc')}
              </p>

              {showDeleteConfirm ? (
                <div className="p-4 liquid-glass-strong rounded-2xl border-rose-500/35 space-y-3">
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {t('deleteAccountConfirm')}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onDeleteAccount}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white font-bold text-xs shadow-md transition"
                    >
                      {t('profileConfirmDeleteBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="btn-liquid-frosted rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-bold text-xs transition active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('deleteAccountBtn')}</span>
                </button>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
