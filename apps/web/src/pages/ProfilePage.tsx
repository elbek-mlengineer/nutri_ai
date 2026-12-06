import React, { useState } from 'react';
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
} from 'lucide-react';
import { AuthProvider, Locale, Theme, UserDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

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
  onDeleteAccount,
}) => {
  const t = getT(locale);
  const [historyEnabled, setHistoryEnabled] = useState(
    user?.preferences?.historyEnabled ?? true,
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [linkingProvider, setLinkingProvider] = useState<AuthProvider | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [identityBusy, setIdentityBusy] = useState<AuthProvider | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);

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

  const renderThemeSelector = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="flex items-center gap-2">
        <Moon className="w-4 h-4 text-stone-500 dark:text-stone-400" />
        <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
          {t('themeSetting')}
        </span>
      </div>

      <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
        <button
          type="button"
          onClick={() => onChangeTheme(Theme.LIGHT)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition ${
            theme === Theme.LIGHT
              ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
          <span>{t('themeLight')}</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTheme(Theme.DARK)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition ${
            theme === Theme.DARK
              ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
          <span>{t('themeDark')}</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTheme(Theme.SYSTEM)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition ${
            theme === Theme.SYSTEM
              ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>{t('themeSystem')}</span>
        </button>
      </div>
    </div>
  );

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-12 space-y-6">
        <div className="text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-sage-100 dark:bg-sage-950/60 text-sage-700 dark:text-sage-300 flex items-center justify-center text-3xl mx-auto shadow-sm border border-sage-200 dark:border-sage-800">
            👤
          </div>
          <div>
            <h2 className="text-xl font-bold text-stone-900 dark:text-white">
              {t('loginPrompt')}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
              {t('profileGuestDesc')}
            </p>
          </div>

          <button
            onClick={onOpenAuth}
            className="w-full py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
          >
            <span>{t('profileLoginSignupBtn')}</span>
          </button>
        </div>

        {/* Allow theme & language configuration even before sign-in */}
        <div className="bg-white dark:bg-stone-900 rounded-3xl p-5 border border-stone-200 dark:border-stone-800 shadow-sm space-y-2">
          {renderThemeSelector()}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
          {t('profileTitle')}
        </h1>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
          {t('profileSubtitle')}
        </p>
      </div>

      {/* 1. Personal Information */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sage-700 text-white font-bold text-xl flex items-center justify-center shadow-md">
            {user.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-bold text-base text-stone-900 dark:text-white">
              {user.displayName}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">{user.email || t('profileConnectedViaSocial')}</p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-600 dark:text-stone-300 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t('logoutBtn')}</span>
        </button>
      </div>

      {/* 2. Preferences (Language & Theme) */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400">
          {t('profilePrefsHeading')}
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-stone-500 dark:text-stone-400" />
            <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {t('languageSetting')}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => onChangeLocale(Locale.UZ)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.UZ ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs' : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              O'zbek
            </button>
            <button
              onClick={() => onChangeLocale(Locale.RU)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.RU ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs' : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              Русский
            </button>
            <button
              onClick={() => onChangeLocale(Locale.EN)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.EN ? 'bg-white dark:bg-stone-700 text-sage-700 dark:text-sage-400 font-bold shadow-xs' : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="border-b border-stone-100 dark:border-stone-800 pb-2">
          {renderThemeSelector()}
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-stone-500 dark:text-stone-400" />
            <div>
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">
                {t('historySetting')}
              </span>
              <span className="text-[11px] text-stone-400">
                {t('profileHistoryDesc')}
              </span>
            </div>
          </div>

          <button
            onClick={toggleHistory}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition duration-200 ${
              historyEnabled ? 'bg-sage-600 justify-end' : 'bg-stone-300 dark:bg-stone-700 justify-start'
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-white shadow-md transform" />
          </button>
        </div>
      </div>

      {/* 2.5 Connected Accounts */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-sage-600 dark:text-sage-400" />
            <span>Ulangan hisoblar</span>
          </h3>
          <span className="text-[11px] text-stone-400">
            {identities.length} ta ulangan
          </span>
        </div>

        {identityError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 font-medium">
            {identityError}
          </div>
        )}

        <div className="space-y-2.5">
          {(
            [
              {
                provider: AuthProvider.LOCAL,
                label: 'Email va Parol',
                badge: '✉️',
                canLinkManually: false,
                placeholder: '',
              },
              {
                provider: AuthProvider.GOOGLE,
                label: 'Google',
                badge: 'G',
                canLinkManually: true,
                placeholder: 'Google email (masalan: user@gmail.com)',
              },
              {
                provider: AuthProvider.TELEGRAM,
                label: 'Telegram',
                badge: '✈️',
                canLinkManually: true,
                placeholder: 'Telegram username yoki ID (masalan: @username)',
              },
            ] as const
          ).map((item) => {
            const linked = findIdentity(item.provider);
            const canUnlink = Boolean(linked && identities.length > 1);
            const isBusy = identityBusy === item.provider;

            return (
              <div
                key={item.provider}
                className="p-3.5 bg-stone-50 dark:bg-stone-800/50 rounded-2xl border border-stone-100 dark:border-stone-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center font-bold text-sm shrink-0">
                      {item.badge}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-stone-900 dark:text-white">
                          {item.label}
                        </span>
                        {linked && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Ulangan
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-400 truncate">
                        {linked
                          ? linked.providerEmail || linked.providerUserId
                          : 'Ulanmagan'}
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
                          : "Ulanishni uzish"
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-40 text-stone-600 dark:text-stone-300 font-semibold text-[11px] transition shrink-0"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Unlink className="w-3 h-3" />
                      )}
                      <span>Uzish</span>
                    </button>
                  ) : item.canLinkManually ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIdentityError(null);
                        setLinkingProvider(
                          linkingProvider === item.provider ? null : item.provider,
                        );
                        setLinkInput('');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-[11px] transition shrink-0"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>Ulash</span>
                    </button>
                  ) : null}
                </div>

                {linkingProvider === item.provider && !linked && (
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
                      className="flex-1 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-sage-600"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold text-xs"
                      >
                        {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>Tasdiqlash</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkingProvider(null)}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300"
                      >
                        Bekor
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Security & Active Sessions */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-sage-600 dark:text-sage-400" />
            <span>{t('activeSessions')}</span>
          </h3>

          {activeSessions.length > 1 && (
            <button
              onClick={onRevokeAllSessions}
              className="text-xs text-culinary-terracotta hover:underline font-semibold"
            >
              {t('revokeAllSessions')}
            </button>
          )}
        </div>

        <div className="space-y-2">
          {activeSessions.map((s) => (
            <div
              key={s.id}
              className="p-3 bg-stone-50 dark:bg-stone-800/50 rounded-xl flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-3">
                <Smartphone className="w-4 h-4 text-stone-400" />
                <div>
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    {s.deviceInfo || t('profileWebBrowser')}
                  </span>
                  <span className="text-stone-400 ml-2">({s.ipAddress})</span>
                  {s.isCurrent && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                      {t('profileCurrentSession')}
                    </span>
                  )}
                </div>
              </div>

              {!s.isCurrent && (
                <button
                  onClick={() => onRevokeSession(s.id)}
                  className="text-stone-400 hover:text-culinary-terracotta font-medium"
                >
                  {t('revokeSession')}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 4. Privacy & Account Deletion */}
      <div className="bg-red-50/40 dark:bg-red-950/20 rounded-3xl p-6 border border-red-200 dark:border-red-900/40 space-y-3">
        <h3 className="font-bold text-xs uppercase tracking-wider text-red-600 dark:text-red-400">
          {t('profileDangerZone')}
        </h3>
        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
          {t('profileDangerDesc')}
        </p>

        {showDeleteConfirm ? (
          <div className="p-4 bg-white dark:bg-stone-900 rounded-2xl border border-red-300 dark:border-red-900 space-y-3">
            <p className="text-xs font-bold text-red-600 dark:text-red-400">
              {t('deleteAccountConfirm')}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={onDeleteAccount}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 shadow"
              >
                {t('profileConfirmDeleteBtn')}
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-700 dark:text-red-400 font-bold text-xs transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('deleteAccountBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
