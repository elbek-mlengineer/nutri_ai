import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  X,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  KeyRound,
  Smartphone,
  Link2,
} from 'lucide-react';
import { Locale, UserDto } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { NutriLogo } from './NutriLogo.js';

interface TelegramLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserDto) => void;
  locale: Locale;
}

interface BotSession {
  code: string;
  botUsername: string;
  botUrl: string;
  expiresAt: number;
}

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161-1.97 9.281c-.145.658-.537.818-1.084.508l-3-2.211-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.94z"
    />
  </svg>
);

const COPY = {
  [Locale.UZ]: {
    title: 'Nutri hisobiga kirish',
    subtitle:
      'Telegram bot orqali telefon raqamingizni yuboring — bot sizga 6 xonali kod va bir martalik kirish havolasini beradi.',
    telegramCta: 'Telegram orqali kirish',
    openingTelegram: 'Telegram ochilmoqda...',
    alreadyHaveCode: 'Allaqachon 6 xonali kodingiz bormi?',
    back: 'Orqaga',
    stepWaitingStart: 'Telegram botda «Start» tugmasini bosing',
    stepAwaitingPhone: 'Botda «📱 Telefon raqamni yuborish» tugmasini bosing',
    stepApprovedPrefix: 'Telefon raqamingiz tasdiqlandi',
    stepApprovedHint: 'Bot yuborgan 6 xonali kodni kiriting yoki bir martalik havolani bosing.',
    stepExpired: 'Sessiya muddati tugadi. Qaytadan Telegram orqali kirishni bosing.',
    otpLabel: 'Bot yuborgan 6 xonali kod',
    verifyBtn: 'Kodni tasdiqlash va kirish',
    verifying: 'Tekshirilmoqda...',
    reopenBot: 'Telegram botni ochish',
    magicLinkNote:
      'Yoki bot yuborgan bir martalik havolani bosing — hisobingiz avtomatik ochilib dashboardga o‘tadi.',
    errBotInit: "Telegram bot bilan bog'lanib bo'lmadi. Qaytadan urinib ko'ring.",
    errInvalidCode: "6 xonali kod noto'g'ri yoki muddati tugagan.",
    close: 'Yopish',
  },
  [Locale.RU]: {
    title: 'Вход в Nutri',
    subtitle:
      'Отправьте номер телефона в Telegram-боте — бот выдаст 6-значный код и одноразовую ссылку для автоматического входа.',
    telegramCta: 'Войти через Telegram',
    openingTelegram: 'Открываем Telegram...',
    alreadyHaveCode: 'Уже есть 6-значный код?',
    back: 'Назад',
    stepWaitingStart: 'Нажмите «Start» в Telegram-боте',
    stepAwaitingPhone: 'Нажмите «📱 Telefon raqamni yuborish» в боте',
    stepApprovedPrefix: 'Номер телефона подтверждён',
    stepApprovedHint: 'Введите 6-значный код из бота или перейдите по одноразовой ссылке.',
    stepExpired: 'Сессия истекла. Нажмите «Войти через Telegram» снова.',
    otpLabel: '6-значный код из бота',
    verifyBtn: 'Подтвердить и войти',
    verifying: 'Проверка...',
    reopenBot: 'Открыть Telegram-бота',
    magicLinkNote:
      'Или просто нажмите на одноразовую ссылку в боте — вход выполнится автоматически.',
    errBotInit: 'Не удалось связаться с Telegram-ботом. Попробуйте ещё раз.',
    errInvalidCode: '6-значный код неверный или срок его действия истёк.',
    close: 'Закрыть',
  },
  [Locale.EN]: {
    title: 'Sign in to Nutri',
    subtitle:
      'Share your phone number in our Telegram bot to receive a 6-digit code and a one-time automatic login link.',
    telegramCta: 'Continue with Telegram',
    openingTelegram: 'Opening Telegram...',
    alreadyHaveCode: 'Already have a 6-digit code?',
    back: 'Back',
    stepWaitingStart: 'Press "Start" in the Telegram bot',
    stepAwaitingPhone: 'Tap "Share phone number" in the Telegram bot',
    stepApprovedPrefix: 'Phone number verified',
    stepApprovedHint: 'Enter the 6-digit code from the bot or tap the one-time login link.',
    stepExpired: 'Session expired. Tap Continue with Telegram to try again.',
    otpLabel: '6-digit verification code',
    verifyBtn: 'Verify & open dashboard',
    verifying: 'Verifying...',
    reopenBot: 'Open Telegram bot',
    magicLinkNote:
      'Or tap the one-time link sent by the bot to sign in automatically and jump to your dashboard.',
    errBotInit: 'Could not reach the Telegram bot. Please try again.',
    errInvalidCode: 'The 6-digit code is invalid or expired.',
    close: 'Close',
  },
} as const;

export const TelegramLoginModal: React.FC<TelegramLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  locale,
}) => {
  const copy = COPY[locale] || COPY[Locale.UZ];
  const [step, setStep] = useState<'start' | 'verify'>('start');
  const [session, setSession] = useState<BotSession | null>(null);
  const [sessionStatus, setSessionStatus] = useState<
    'PENDING' | 'AWAITING_PHONE' | 'APPROVED' | 'CONSUMED' | 'EXPIRED'
  >('PENDING');
  const [phoneMasked, setPhoneMasked] = useState<string | undefined>(undefined);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [isStarting, setIsStarting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyingRef = useRef(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!isOpen || !backdropRef.current || !dialogRef.current) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion) return;

      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: 'power2.out' },
      );
      gsap.fromTo(
        dialogRef.current,
        { opacity: 0, y: 18, scale: 0.94 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.38,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    },
    { dependencies: [isOpen] },
  );

  // Reset modal state on open/close
  useEffect(() => {
    if (!isOpen) {
      setStep('start');
      setSession(null);
      setSessionStatus('PENDING');
      setPhoneMasked(undefined);
      setOtpDigits(['', '', '', '', '', '']);
      setIsStarting(false);
      setIsVerifying(false);
      setError(null);
      verifyingRef.current = false;
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Non-consuming status polling while modal is open on step 'verify'
  useEffect(() => {
    if (!isOpen || step !== 'verify' || !session) return;
    if (sessionStatus === 'CONSUMED' || sessionStatus === 'EXPIRED') return;

    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      if (Date.now() > session.expiresAt) {
        setSessionStatus('EXPIRED');
        return;
      }
      try {
        const res = await api.getTelegramBotSessionStatus(session.code);
        if (cancelled) return;
        setSessionStatus(res.status);
        if (res.phoneNumberMasked) {
          setPhoneMasked(res.phoneNumberMasked);
        }
        if (res.status === 'APPROVED') {
          inputRefs.current[0]?.focus();
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const timer = window.setInterval(poll, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, step, session, sessionStatus]);

  if (!isOpen) return null;

  const handleStartTelegram = async () => {
    setError(null);
    try {
      setIsStarting(true);
      const init = await api.initTelegramBotAuth();
      const nextSession: BotSession = {
        code: init.code,
        botUsername: init.botUsername,
        botUrl: init.botUrl,
        expiresAt: Date.now() + init.expiresInSeconds * 1000,
      };
      setSession(nextSession);
      setSessionStatus('PENDING');
      setPhoneMasked(undefined);
      setOtpDigits(['', '', '', '', '', '']);
      setStep('verify');

      // Redirect / open Telegram bot directly
      const opened = window.open(init.botUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        // Fallback when popups are blocked (e.g. mobile webviews)
        window.location.href = init.botUrl;
      }
    } catch (err: any) {
      setError(err?.message || copy.errBotInit);
    } finally {
      setIsStarting(false);
    }
  };

  const submitOtp = async (code: string) => {
    if (verifyingRef.current || !/^\d{6}$/.test(code)) return;
    verifyingRef.current = true;
    setError(null);
    setIsVerifying(true);
    try {
      const res = await api.verifyTelegramBotCode(code, session?.code);
      onSuccess(res.user);
      onClose();
    } catch (err: any) {
      setError(err?.message || copy.errInvalidCode);
    } finally {
      setIsVerifying(false);
      verifyingRef.current = false;
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    setError(null);

    // Handle pasting a 6-digit code
    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = digits[i] || '';
      }
      setOtpDigits(next);
      const focusIdx = Math.min(digits.length, 5);
      inputRefs.current[focusIdx]?.focus();
      const joined = next.join('');
      if (joined.length === 6) {
        void submitOtp(joined);
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = digits.slice(-1);
    setOtpDigits(next);

    if (digits && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === 6) {
      void submitOtp(joined);
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    setOtpDigits(next);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6) {
      void submitOtp(pasted);
    }
  };

  const fullCode = otpDigits.join('');

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 bg-[#0B1712]/55 dark:bg-[#040a07]/72 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
        className="liquid-glass-strong rounded-[32px] max-w-md w-full p-6 md:p-8 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center transition active:scale-95"
          style={{ color: 'var(--lg-ink-secondary)' }}
          aria-label={copy.close}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Centered Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <NutriLogo className="h-9 mb-4" alt="Nutri" />
          <h2
            className="text-xl font-bold tracking-[-0.025em]"
            style={{ color: 'var(--lg-ink-primary)' }}
          >
            {copy.title}
          </h2>
          <p
            className="text-xs mt-1.5 leading-relaxed max-w-xs"
            style={{ color: 'var(--lg-ink-secondary)' }}
          >
            {copy.subtitle}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-start gap-2 text-red-700 dark:text-red-300 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'start' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleStartTelegram}
              disabled={isStarting}
              className="w-full py-3.5 px-5 rounded-full text-white font-bold text-sm flex items-center justify-center gap-2.5 transition active:scale-[0.97] disabled:opacity-60"
              style={{
                background: 'linear-gradient(180deg, #2fb4f0 0%, #1c92d2 100%)',
                border: '1px solid rgba(255, 255, 255, 0.38)',
                boxShadow:
                  'inset 0 1.5px 1px rgba(255, 255, 255, 0.5), 0 12px 26px -6px rgba(28, 146, 210, 0.45)',
              }}
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{copy.openingTelegram}</span>
                </>
              ) : (
                <>
                  <TelegramIcon className="w-5 h-5" />
                  <span>{copy.telegramCta}</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              <div className="p-2.5 rounded-2xl liquid-glass-subtle">
                <Smartphone
                  className="w-4 h-4 mx-auto mb-1"
                  style={{ color: 'var(--accent-sage)' }}
                />
                <p
                  className="text-[11px] font-semibold leading-tight"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {locale === Locale.RU
                    ? 'Номер в боте'
                    : locale === Locale.EN
                      ? 'Share phone'
                      : 'Telefon yuborish'}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl liquid-glass-subtle">
                <KeyRound
                  className="w-4 h-4 mx-auto mb-1"
                  style={{ color: 'var(--accent-coral)' }}
                />
                <p
                  className="text-[11px] font-semibold leading-tight"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {locale === Locale.RU
                    ? '6-значный код'
                    : locale === Locale.EN
                      ? '6-digit code'
                      : '6 xonali kod'}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl liquid-glass-subtle">
                <Link2
                  className="w-4 h-4 mx-auto mb-1"
                  style={{ color: 'var(--accent-sage)' }}
                />
                <p
                  className="text-[11px] font-semibold leading-tight"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {locale === Locale.RU
                    ? 'Авто-ссылка'
                    : locale === Locale.EN
                      ? 'One-time link'
                      : '1 martalik link'}
                </p>
              </div>
            </div>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSession(null);
                  setStep('verify');
                  setTimeout(() => inputRefs.current[0]?.focus(), 50);
                }}
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent-sage)' }}
              >
                {copy.alreadyHaveCode}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Live Telegram Bot Status */}
            {session && (
              <div
                className={`p-3.5 rounded-2xl border text-xs transition-colors ${
                  sessionStatus === 'APPROVED'
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                    : sessionStatus === 'EXPIRED'
                      ? 'bg-red-500/10 border-red-500/25 text-red-700 dark:text-red-300'
                      : 'liquid-glass-subtle'
                }`}
                style={
                  sessionStatus === 'APPROVED' || sessionStatus === 'EXPIRED'
                    ? undefined
                    : { color: 'var(--lg-ink-primary)' }
                }
              >
                <div className="flex items-start gap-2.5">
                  {sessionStatus === 'APPROVED' ? (
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--accent-sage)' }}
                    />
                  ) : sessionStatus === 'EXPIRED' ? (
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  ) : (
                    <Loader2
                      className="w-4 h-4 animate-spin shrink-0 mt-0.5"
                      style={{ color: 'var(--accent-coral)' }}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold leading-snug">
                      {sessionStatus === 'APPROVED'
                        ? `${copy.stepApprovedPrefix}${phoneMasked ? ` (${phoneMasked})` : ''}`
                        : sessionStatus === 'AWAITING_PHONE'
                          ? copy.stepAwaitingPhone
                          : sessionStatus === 'EXPIRED'
                            ? copy.stepExpired
                            : copy.stepWaitingStart}
                    </p>
                    {sessionStatus === 'APPROVED' && (
                      <p className="text-[11px] opacity-85 leading-relaxed">
                        {copy.stepApprovedHint}
                      </p>
                    )}
                  </div>
                </div>

                {sessionStatus !== 'EXPIRED' && (
                  <a
                    href={session.botUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 w-full py-2 px-3 rounded-full text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
                    style={{
                      background: 'linear-gradient(180deg, #2fb4f0 0%, #1c92d2 100%)',
                    }}
                  >
                    <TelegramIcon className="w-3.5 h-3.5" />
                    <span>
                      {copy.reopenBot} (@{session.botUsername})
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            {/* 6-Digit OTP Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitOtp(fullCode);
              }}
              className="space-y-4"
            >
              <div>
                <label
                  className="block text-xs font-bold text-center mb-2.5"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.otpLabel}
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      onPaste={handlePaste}
                      aria-label={`Code digit ${idx + 1}`}
                      className="h-12 w-full text-center text-lg font-extrabold rounded-2xl liquid-glass-subtle tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-secondary transition"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isVerifying || fullCode.length !== 6}
                className="w-full py-3 px-4 rounded-full btn-liquid-coral font-bold text-xs transition disabled:opacity-45 flex items-center justify-center gap-2"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{copy.verifying}</span>
                  </>
                ) : (
                  <span>{copy.verifyBtn}</span>
                )}
              </button>
            </form>

            <p
              className="text-[11px] text-center leading-relaxed"
              style={{ color: 'var(--lg-ink-muted)' }}
            >
              {copy.magicLinkNote}
            </p>

            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setStep('start');
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold transition hover:opacity-80"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.back}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
