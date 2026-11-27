import React, { useState } from 'react';
import {
  User as UserIcon,
  Globe,
  Moon,
  Clock,
  Shield,
  Trash2,
  LogOut,
  Smartphone,
  Check,
} from 'lucide-react';
import { Locale, Theme, UserDto } from '@recipe-finder/contracts';
import { getT } from '../lib/i18n.js';

interface ProfilePageProps {
  user: UserDto | null;
  onLoginMock?: () => void;
  onOpenAuth?: () => void;
  onLogout: () => void;
  onUpdatePreferences: (prefs: any) => void;
  locale: Locale;
  onChangeLocale: (loc: Locale) => void;
  activeSessions: any[];
  onRevokeSession: (sessionId: string) => void;
  onRevokeAllSessions: () => void;
  onDeleteAccount: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  onLoginMock,
  onOpenAuth,
  onLogout,
  onUpdatePreferences,
  locale,
  onChangeLocale,
  activeSessions,
  onRevokeSession,
  onRevokeAllSessions,
  onDeleteAccount,
}) => {
  const t = getT(locale);
  const [historyEnabled, setHistoryEnabled] = useState(
    user?.preferences?.historyEnabled ?? true,
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const toggleHistory = () => {
    const next = !historyEnabled;
    setHistoryEnabled(next);
    onUpdatePreferences({ historyEnabled: next });
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-sage-100 text-sage-700 flex items-center justify-center text-3xl mx-auto shadow-sm">
          👤
        </div>
        <div>
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">
            {t('loginPrompt')}
          </h2>
          <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
            Sevimlilar, shaxsiy retseptlar va pishirish tarixi kabi barcha imkoniyatlardan foydalanish uchun hisobingizga kiring.
          </p>
        </div>

        <button
          onClick={() => {
            if (onOpenAuth) onOpenAuth();
            else if (onLoginMock) onLoginMock();
          }}
          className="w-full py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
        >
          <span>Kirish / Ro‘yxatdan o‘tish</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
          {t('profileTitle')}
        </h1>
        <p className="text-xs text-stone-500 mt-0.5">
          Shaxsiy ma'lumotlar, ilova parametrlari va xavfsizlik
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
            <p className="text-xs text-stone-500">{user.email || 'Google / Telegram orqali ulangan'}</p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 text-xs font-semibold text-stone-600 dark:text-stone-300 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t('logoutBtn')}</span>
        </button>
      </div>

      {/* 2. Preferences (Language & Theme) */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400">
          Afzalliklar va Til
        </h3>

        <div className="flex items-center justify-between py-2 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-stone-500" />
            <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {t('languageSetting')}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => onChangeLocale(Locale.UZ)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.UZ ? 'bg-white dark:bg-stone-700 text-sage-700 font-bold shadow-xs' : 'text-stone-500'
              }`}
            >
              O'zbek
            </button>
            <button
              onClick={() => onChangeLocale(Locale.RU)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.RU ? 'bg-white dark:bg-stone-700 text-sage-700 font-bold shadow-xs' : 'text-stone-500'
              }`}
            >
              Русский
            </button>
            <button
              onClick={() => onChangeLocale(Locale.EN)}
              className={`px-3 py-1 rounded-lg transition ${
                locale === Locale.EN ? 'bg-white dark:bg-stone-700 text-sage-700 font-bold shadow-xs' : 'text-stone-500'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-stone-500" />
            <div>
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">
                {t('historySetting')}
              </span>
              <span className="text-[11px] text-stone-400">
                Qidirgan masalliqlaringizni qayta foydalanish uchun eslab qolish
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

      {/* 3. Security & Active Sessions */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-sage-600" />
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
                    {s.deviceInfo || 'Veb brauzer'}
                  </span>
                  <span className="text-stone-400 ml-2">({s.ipAddress})</span>
                  {s.isCurrent && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      Hozirgi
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
        <h3 className="font-bold text-xs uppercase tracking-wider text-red-600">
          Xavfli zona (Account Management)
        </h3>
        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
          Hisobingizni o'chirish barcha shaxsiy retseptlaringizni, sevimlilaringizni va qidiruv tarixingizni qaytarib bo'lmas tarzda yo'q qiladi.
        </p>

        {showDeleteConfirm ? (
          <div className="p-4 bg-white dark:bg-stone-900 rounded-2xl border border-red-300 space-y-3">
            <p className="text-xs font-bold text-red-600">
              {t('deleteAccountConfirm')}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={onDeleteAccount}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 shadow"
              >
                Ha, butunlay o'chirilsin
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold hover:bg-stone-100"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-700 font-bold text-xs transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('deleteAccountBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
