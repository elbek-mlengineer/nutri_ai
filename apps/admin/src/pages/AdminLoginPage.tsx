import React, { useState } from 'react';
import { Lock, Mail, ShieldAlert, Sun, Moon } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { AdminUserDto } from '@recipe-finder/contracts';

interface AdminLoginPageProps {
  onLoginSuccess: (admin: AdminUserDto) => void;
  isDark?: boolean;
  onToggleDarkMode?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onLoginSuccess,
  isDark = false,
  onToggleDarkMode,
}) => {
  const [email, setEmail] = useState('admin@recipefinder.uz');
  const [password, setPassword] = useState('RecipeFinder2026!SecureAdmin');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
            <h1 className="text-xl font-extrabold text-stone-900 dark:text-white">Admin Portal</h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">Recipe Finder boshqaruv paneli</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center gap-2 text-red-700 dark:text-red-400 text-xs font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
              Parol (Argon2id himoyalangan)
            </label>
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

        <div className="mt-6 pt-4 border-t border-stone-100 dark:border-stone-800 text-center">
          <p className="text-[11px] text-stone-400">
            Dastlabki hisob: <span className="font-mono text-stone-600 dark:text-stone-300">admin@recipefinder.uz</span>
          </p>
        </div>
      </div>
    </div>
  );
};
