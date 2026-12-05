import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ShieldAlert,
  Sun,
  Moon,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
} from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { AdminUserDto } from '@recipe-finder/contracts';

interface AdminLoginPageProps {
  onLoginSuccess: (admin: AdminUserDto) => void;
  isDark?: boolean;
  onToggleDarkMode?: () => void;
}

type AuthMode = 'login' | 'forgot' | 'reset';

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onLoginSuccess,
  isDark = false,
  onToggleDarkMode,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('admin@recipefinder.uz');
  const [password, setPassword] = useState('RecipeFinder2026!SecureAdmin');
  const [resetToken, setResetToken] = useState('');
  const [devIssuedToken, setDevIssuedToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      setIsLoading(true);
      const res = await adminApi.login(email, password);
      onLoginSuccess(res.admin);
    } catch (err: any) {
      setError(err.message || 'Kirishda xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setDevIssuedToken(null);
    try {
      setIsLoading(true);
      const res = await adminApi.forgotPassword(email);
      if (res.token) {
        setDevIssuedToken(res.token);
        setResetToken(res.token);
        setSuccessMsg(
          'Tiklash tokeni yaratildi (15 daqiqa amal qiladi). Quyidagi token orqali yangi parol o\'rnatishingiz mumkin.',
        );
      } else {
        setSuccessMsg(
          "Agar ushbu email tizimda mavjud bo'lsa, parolni tiklash ko'rsatmasi yuborildi.",
        );
      }
    } catch (err: any) {
      setError(err.message || "So'rovni bajarib bo'lmadi");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (newPassword.length < 8) {
      setError("Yangi parol kamida 8 ta belgidan iborat bo'lishi kerak");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Parollar bir-biriga mos kelmadi');
      return;
    }

    try {
      setIsLoading(true);
      await adminApi.resetPassword(resetToken.trim(), newPassword);
      setPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setResetToken('');
      setDevIssuedToken(null);
      setMode('login');
      setSuccessMsg('Parol muvaffaqiyatli yangilandi! Endi yangi parol bilan tizimga kiring.');
    } catch (err: any) {
      setError(err.message || "Parolni tiklab bo'lmadi (token noto'g'ri yoki eskirgan)");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyDevToken = async () => {
    if (!devIssuedToken) return;
    try {
      await navigator.clipboard.writeText(devIssuedToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex items-center justify-center p-4 relative transition-colors">
      {onToggleDarkMode && (
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="absolute top-5 right-5 w-9 h-9 flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-amber-300 hover:bg-stone-50 dark:hover:bg-stone-800 active:scale-95 shadow-sm transition overflow-hidden"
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
      )}

      <div className="bg-white dark:bg-stone-900 rounded-3xl p-8 max-w-md w-full shadow-xl border border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sage-700 text-white font-bold text-2xl flex items-center justify-center shadow-md">
            🛡️
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 dark:text-white">
              {mode === 'login'
                ? 'Admin Portal'
                : mode === 'forgot'
                ? 'Parolni tiklash'
                : "Yangi parol o'rnatish"}
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {mode === 'login'
                ? 'Recipe Finder boshqaruv paneli'
                : mode === 'forgot'
                ? 'Administrator hisobingiz uchun tiklash tokeni oling'
                : 'Tiklash tokeni va yangi parolni kiriting'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center gap-2 text-red-700 dark:text-red-400 text-xs font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@recipefinder.uz"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Parol (Argon2id himoyalangan)
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-[11px] font-semibold text-sage-700 dark:text-sage-400 hover:underline"
                >
                  Parolni unutdingizmi?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition shadow-md"
            >
              {isLoading ? 'Tekshirilmoqda...' : 'Tizimga kirish'}
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@recipefinder.uz"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition shadow-md"
              >
                {isLoading ? 'Yuborilmoqda...' : 'Tiklash tokenini olish'}
              </button>
            </form>

            {devIssuedToken && (
              <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-700 dark:text-stone-300">
                    Tiklash tokeni (Dev):
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDevToken}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-700 dark:text-sage-400 hover:underline"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Nusxalandi' : 'Nusxalash'}</span>
                  </button>
                </div>
                <p className="font-mono text-[10px] text-stone-600 dark:text-stone-300 break-all select-all">
                  {devIssuedToken}
                </p>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="w-full py-2 rounded-xl bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-white font-bold text-xs transition"
                >
                  Yangi parol o'rnatishga o'tish
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1 text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kirishga qaytish</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="text-sage-700 dark:text-sage-400 font-semibold hover:underline"
              >
                Tokenim bor →
              </button>
            </div>
          </div>
        )}

        {/* RESET PASSWORD FORM */}
        {mode === 'reset' && (
          <div className="space-y-4">
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Tiklash tokeni *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Tokenni kiriting..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Yangi parol (kamida 8 belgi) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Yangi parolni tasdiqlang *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-xs focus:ring-2 focus:ring-sage-600 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition shadow-md"
              >
                {isLoading ? 'Yangilanmoqda...' : 'Parolni yangilash'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kirishga qaytish</span>
            </button>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800 text-center">
          <p className="text-[11px] text-stone-400">
            Dastlabki hisob: <span className="font-mono text-stone-600 dark:text-stone-300">admin@recipefinder.uz</span>
          </p>
        </div>
      </div>
    </div>
  );
};
