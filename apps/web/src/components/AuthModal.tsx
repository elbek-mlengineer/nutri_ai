import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
  Copy,
  Check,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { Locale, UserDto } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { getT } from '../lib/i18n.js';
import { useToast } from './ToastProvider.js';
import { NutriLogo } from './NutriLogo.js';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserDto) => void;
  initialMode?: 'signIn' | 'signUp';
  locale: Locale;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, string | number>,
          ) => void;
        };
      };
    };
  }
}

interface TelegramBotSessionState {
  code: string;
  botUsername: string;
  botUrl: string;
  expiresAt: number;
}

const ENV_GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const INITIAL_GOOGLE_CLIENT_ID =
  ENV_GOOGLE_CLIENT_ID && ENV_GOOGLE_CLIENT_ID !== 'mock-google-client-id'
    ? ENV_GOOGLE_CLIENT_ID
    : null;

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#26A5E4"
      d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161-1.97 9.281c-.145.658-.537.818-1.084.508l-3-2.211-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.94z"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'signIn',
  locale,
}) => {
  const t = getT(locale);
  const toast = useToast();
  const [mode, setMode] = useState<'signIn' | 'signUp' | 'forgot' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [devIssuedToken, setDevIssuedToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'telegram' | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null>(INITIAL_GOOGLE_CLIENT_ID);
  const [googleWidgetReady, setGoogleWidgetReady] = useState(false);
  const [telegramBotSession, setTelegramBotSession] = useState<TelegramBotSessionState | null>(null);

  const googleBtnContainerRef = useRef<HTMLDivElement | null>(null);
  const hasRealGoogleClient = Boolean(googleClientId);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setInfoMessage(null);
    setDevIssuedToken(null);
    setTelegramBotSession(null);
  }, [initialMode, isOpen]);

  // Auto-discover GOOGLE_CLIENT_ID from backend when VITE_GOOGLE_CLIENT_ID is not set separately
  useEffect(() => {
    if (!isOpen || googleClientId) return;
    let cancelled = false;

    api
      .getGoogleStatus()
      .then((res) => {
        if (!cancelled && res.configured && res.clientId) {
          setGoogleClientId(res.clientId);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isOpen, googleClientId]);

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    try {
      setSocialLoading('google');
      const res = await api.loginGoogle(idToken);
      toast.success(t('authGoogleSuccess'));
      onSuccess(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || t('authErrGeneric'));
    } finally {
      setSocialLoading(null);
    }
  };

  // Mount real Google Identity Services button when Google Client ID is configured
  useEffect(() => {
    const isPasswordRecovery = mode === 'forgot' || mode === 'reset';
    if (!isOpen || !googleClientId || isPasswordRecovery) {
      setGoogleWidgetReady(false);
      return;
    }

    let cancelled = false;

    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnContainerRef.current) return;
      googleBtnContainerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (response.credential) {
            void handleGoogleToken(response.credential);
          }
        },
      });
      const isDarkTheme = document.documentElement.classList.contains('dark');
      window.google.accounts.id.renderButton(googleBtnContainerRef.current, {
        theme: isDarkTheme ? 'filled_black' : 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
      });
      setGoogleWidgetReady(true);
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', initGoogle);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', initGoogle);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    script.onerror = () => {
      if (!cancelled) setError(t('authGoogleScriptError'));
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [isOpen, googleClientId, mode]);

  // Poll Telegram Bot Deep-Link auth session until approved or expired
  useEffect(() => {
    if (!isOpen || !telegramBotSession) return;

    let cancelled = false;

    const checkStatus = async () => {
      if (cancelled) return;
      if (Date.now() >= telegramBotSession.expiresAt) {
        setTelegramBotSession(null);
        setError(t('authTelegramExpired'));
        return;
      }

      try {
        const res = await api.pollTelegramBotAuth(telegramBotSession.code);
        if (cancelled) return;

        if (res.status === 'APPROVED' && res.user) {
          setTelegramBotSession(null);
          toast.success(t('authTelegramSuccess'));
          onSuccess(res.user);
          onClose();
        } else if (res.status === 'EXPIRED') {
          setTelegramBotSession(null);
          setError(t('authTelegramExpired'));
        }
      } catch {
        // Transient network error — keep polling until expiration
      }
    };

    const intervalId = window.setInterval(() => {
      void checkStatus();
    }, 1800);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [isOpen, telegramBotSession]);

  if (!isOpen) return null;

  const handleFallbackGoogleClick = async () => {
    setError(null);
    try {
      const status = await api.getGoogleStatus();
      if (status.configured && status.clientId) {
        setGoogleClientId(status.clientId);
        return;
      }
    } catch {
      // Fall through to configuration error message
    }
    setError(t('authGoogleNotConfigured'));
  };

  const handleStartTelegramBotAuth = async () => {
    setError(null);
    setInfoMessage(null);
    try {
      setSocialLoading('telegram');
      const session = await api.initTelegramBotAuth();
      setTelegramBotSession({
        code: session.code,
        botUsername: session.botUsername,
        botUrl: session.botUrl,
        expiresAt: Date.now() + session.expiresInSeconds * 1000,
      });
      // Open Telegram bot in a new tab/app immediately
      window.open(session.botUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setError(err?.message || t('authTelegramNotConfigured'));
    } finally {
      setSocialLoading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError(t('authErrRequired'));
        return;
      }
      try {
        setIsLoading(true);
        setDevIssuedToken(null);
        const res = await api.forgotPassword(email.trim());
        if (res.token) {
          setDevIssuedToken(res.token);
          setResetToken(res.token);
          setInfoMessage(t('authForgotDevTokenHint'));
        } else {
          setInfoMessage(t('authForgotSentGeneric'));
        }
      } catch (err: any) {
        setError(err.message || t('authErrGeneric'));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!resetToken.trim() || !password) {
        setError(t('authErrRequired'));
        return;
      }
      if (password.length < 8) {
        setError(t('authErrMinPass'));
        return;
      }
      if (password !== confirmPassword) {
        setError(t('authErrPassMismatch'));
        return;
      }
      try {
        setIsLoading(true);
        await api.resetPassword(resetToken.trim(), password, confirmPassword);
        setConfirmPassword('');
        setResetToken('');
        setDevIssuedToken(null);
        setMode('signIn');
        setInfoMessage(t('authResetSuccess'));
        toast.success(t('authResetSuccess'));
      } catch (err: any) {
        setError(err.message || t('authErrGeneric'));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Client-side validations
    if (!email.trim() || !password) {
      setError(t('authErrRequired'));
      return;
    }

    if (mode === 'signUp') {
      if (password.length < 8) {
        setError(t('authErrMinPass'));
        return;
      }
      if (password !== confirmPassword) {
        setError(t('authErrPassMismatch'));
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
      setError(err.message || t('authErrGeneric'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyToken = async () => {
    if (!devIssuedToken) return;
    try {
      await navigator.clipboard.writeText(devIssuedToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 1800);
    } catch {}
  };

  const isPasswordRecoveryMode = mode === 'forgot' || mode === 'reset';
  const isBusy = isLoading || socialLoading !== null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto border border-stone-200 dark:border-stone-800 shadow-2xl p-6 md:p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition"
          aria-label={t('close')}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <NutriLogo className="h-7" alt="Nutri" />
        </div>

        {/* Tab switchers (hidden in forgot/reset recovery views) */}
        {!isPasswordRecoveryMode ? (
          <div className="flex bg-stone-100 dark:bg-stone-800 p-1 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signIn');
                setError(null);
                setInfoMessage(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
                mode === 'signIn'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
              }`}
            >
              {t('authTabSignIn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signUp');
                setError(null);
                setInfoMessage(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
                mode === 'signUp'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
              }`}
            >
              {t('authTabSignUp')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('signIn');
              setError(null);
              setInfoMessage(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 mb-5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('authBackToSignIn')}</span>
          </button>
        )}

        <div className="mb-6">
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">
            {mode === 'signIn'
              ? t('authSignInTitle')
              : mode === 'signUp'
                ? t('authSignUpTitle')
                : mode === 'forgot'
                  ? t('authForgotTitle')
                  : t('authResetTitle')}
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            {mode === 'signIn'
              ? t('authSignInSub')
              : mode === 'signUp'
                ? t('authSignUpSub')
                : mode === 'forgot'
                  ? t('authForgotSub')
                  : t('authResetSub')}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center gap-2 text-red-700 dark:text-red-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mb-5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-2 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
            {devIssuedToken && mode === 'forgot' && (
              <div className="pt-1 space-y-2">
                <div className="flex items-center gap-2 bg-white/80 dark:bg-stone-900/80 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                  <code className="text-[11px] font-mono truncate flex-1 text-stone-800 dark:text-stone-200">
                    {devIssuedToken}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition shrink-0"
                  >
                    {copiedToken ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedToken ? t('authCopiedToken') : t('authCopyToken')}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
                >
                  {t('authResetTitle')} →
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signUp' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {t('authNameLabel')}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t('authNamePlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {t('authEmailLabel')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('authEmailPlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {t('authResetTokenLabel')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder={t('authResetTokenPlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-mono text-stone-900 dark:text-white focus:ring-2 focus:ring-sage-600 outline-none"
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  {mode === 'reset' ? t('authNewPasswordLabel') : t('authPasswordLabel')}{' '}
                  <span className="text-red-500">*</span>
                </label>
                {mode === 'signIn' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setInfoMessage(null);
                      setDevIssuedToken(null);
                    }}
                    className="text-[11px] font-semibold text-sage-700 dark:text-sage-400 hover:underline"
                  >
                    {t('authForgotPasswordLink')}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signUp' || mode === 'reset'
                      ? t('authPasswordMinPlaceholder')
                      : '••••••••'
                  }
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
          )}

          {(mode === 'signUp' || mode === 'reset') && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                {t('authConfirmPasswordLabel')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('authConfirmPasswordPlaceholder')}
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
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('authPasswordsMatch')}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-md transition disabled:opacity-50"
          >
            {isLoading
              ? t('authPleaseWait')
              : mode === 'signIn'
                ? t('authSignInBtn')
                : mode === 'signUp'
                  ? t('authSignUpBtn')
                  : mode === 'forgot'
                    ? t('authForgotBtn')
                    : t('authResetBtn')}
          </button>
        </form>

        {mode === 'forgot' && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setInfoMessage(null);
                setPassword('');
                setConfirmPassword('');
              }}
              className="text-xs font-semibold text-sage-700 dark:text-sage-400 hover:underline"
            >
              {t('authHaveResetToken')}
            </button>
          </div>
        )}

        {/* Social Auth Divider & Buttons (only in signIn / signUp) */}
        {!isPasswordRecoveryMode && (
          <>
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-200 dark:border-stone-800" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white dark:bg-stone-900 px-3 text-[11px] font-medium text-stone-400 uppercase tracking-wider">
                  {t('authOrContinueWith')}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {hasRealGoogleClient ? (
                <div className="flex flex-col items-center">
                  <div ref={googleBtnContainerRef} className="min-h-[40px] flex items-center justify-center" />
                  {!googleWidgetReady && (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-2 opacity-60"
                    >
                      <GoogleIcon />
                      <span>{t('authPleaseWait')}</span>
                    </button>
                  )}
                </div>
              ) : null}

              {telegramBotSession ? (
                <div className="p-4 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <TelegramIcon className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-stone-900 dark:text-white">
                        {t('authTelegramBotTitle')}
                      </p>
                      <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-0.5">
                        {t('authTelegramBotDesc')}
                      </p>
                    </div>
                  </div>

                  <a
                    href={telegramBotSession.botUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm"
                  >
                    <TelegramIcon className="w-4 h-4 brightness-0 invert" />
                    <span>
                      {t('authTelegramOpenBotBtn')} (@{telegramBotSession.botUsername})
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-sky-700 dark:text-sky-300 font-medium flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {t('authTelegramWaiting')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTelegramBotSession(null)}
                      className="text-[11px] font-semibold text-stone-500 hover:text-stone-700 dark:hover:text-stone-300"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`grid gap-2.5 ${
                    !hasRealGoogleClient ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {!hasRealGoogleClient && (
                    <button
                      type="button"
                      onClick={handleFallbackGoogleClick}
                      disabled={isBusy}
                      className="w-full py-2.5 px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700/80 text-stone-800 dark:text-stone-100 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                    >
                      <GoogleIcon />
                      <span>{socialLoading === 'google' ? t('authPleaseWait') : t('authContinueGoogle')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleStartTelegramBotAuth}
                    disabled={isBusy}
                    className="w-full py-2.5 px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-sky-50/70 dark:hover:bg-sky-950/30 hover:border-sky-300 dark:hover:border-sky-800 text-stone-800 dark:text-stone-100 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    <TelegramIcon />
                    <span>{socialLoading === 'telegram' ? t('authPleaseWait') : t('authContinueTelegram')}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 text-center">
              <p className="text-xs text-stone-500">
                {mode === 'signIn' ? `${t('authNoAccount')} ` : `${t('authHaveAccount')} `}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'signIn' ? 'signUp' : 'signIn');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className="font-bold text-sage-700 dark:text-sage-400 hover:underline"
                >
                  {mode === 'signIn' ? t('authSwitchToSignUp') : t('authSwitchToSignIn')}
                </button>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
