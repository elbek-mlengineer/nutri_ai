import React, { useState } from 'react';
import { X, Mail, Lock, User as UserIcon, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { UserDto } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserDto) => void;
  initialMode?: 'signIn' | 'signUp';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'signIn',
}) => {
  const [mode, setMode] = useState<'signIn' | 'signUp'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Client-side validations
    if (!email.trim() || !password) {
      setError('Iltimos, barcha majburiy maydonlarni to‘ldiring');
      return;
    }

    if (mode === 'signUp') {
      if (password.length < 8) {
        setError('Parol kamida 8 ta belgidan iborat bo‘lishi kerak');
        return;
      }
      if (password !== confirmPassword) {
        setError('Kiritilgan parollar bir-biriga mos kelmadi! Iltimos, qayta tekshiring.');
        return;
      }
    }

    try {
      setIsLoading(true);
      let res;
      if (mode === 'signUp') {
        res = await api.signUp({
          email: email.trim(),
          password,
          confirmPassword,
          displayName: displayName.trim() || undefined,
        });
      } else {
        res = await api.signIn({
          email: email.trim(),
          password,
        });
      }
      onSuccess(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full border border-stone-200 dark:border-stone-800 shadow-2xl p-6 md:p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition"
          aria-label="Yopish"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Tab switchers */}
        <div className="flex bg-stone-100 dark:bg-stone-800 p-1 rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signIn');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
              mode === 'signIn'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            Kirish (Sign In)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signUp');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
              mode === 'signUp'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            Ro‘yxatdan o‘tish (Sign Up)
          </button>
        </div>

        <div className="mb-6">
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">
            {mode === 'signIn' ? 'Hisobingizga kiring' : 'Yangi hisob yarating'}
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            {mode === 'signIn'
              ? 'Email va parolingizni kiritib profilingizga kiring'
              : 'Retseptlar, sevimlilar va shaxsiy menyuni saqlash uchun ro‘yxatdan o‘ting'}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center gap-2 text-red-700 dark:text-red-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signUp' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                Ismingiz (ixtiyoriy)
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ali Valiyev"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
              Elektron pochta (Email) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="misol@pochta.uz"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
              Parol <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signUp' ? 'Kamida 8 ta belgi' : '••••••••'}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'signUp' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                Parolni takrorlang (Tasdiqlash) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Parolni qayta kiriting"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none ${
                    confirmPassword && confirmPassword !== password
                      ? 'border-red-400 bg-red-50/50 dark:bg-red-950/20'
                      : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && confirmPassword === password && (
                <p className="mt-1 text-[11px] text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Parollar mos keldi
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-md transition disabled:opacity-50"
          >
            {isLoading ? 'Iltimos, kuting...' : mode === 'signIn' ? 'Kirish' : 'Ro‘yxatdan o‘tish'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <p className="text-xs text-stone-500">
            {mode === 'signIn' ? 'Hisobingiz yo‘qmi? ' : 'Profilingiz bormi? '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signIn' ? 'signUp' : 'signIn');
                setError(null);
              }}
              className="font-bold text-sage-700 dark:text-sage-400 hover:underline"
            >
              {mode === 'signIn' ? 'Ro‘yxatdan o‘ting' : 'Kirish'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
