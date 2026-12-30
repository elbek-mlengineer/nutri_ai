import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { X, CheckCircle2, AlertCircle, Loader2, Send } from 'lucide-react';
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

const TelegramFilledIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161-1.97 9.281c-.145.658-.537.818-1.084.508l-3-2.211-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.94z"
    />
  </svg>
);

const COPY = {
  [Locale.UZ]: {
    step1Label: 'Telegram',
    step2Label: 'Kod',
    step3Label: 'Dashboard',
    startTitle: 'Nutri hisobiga kirish',
    startSubtitle: 'Telegram bot orqali tez va xavfsiz kiring.',
    telegramCta: 'Telegram orqali kirish',
    openingTelegram: 'Telegram ochilmoqda...',
    verifyTitle: 'Telegram kodini kiriting',
    verifySubtitle: 'Botni oching, raqamingizni ulashing va 6 xonali kodni kiriting.',
    openBotBtn: 'Telegram botini ochish',
    codeValidHint: 'Kod 5 daqiqa amal qiladi',
    codeExpiredHint: 'Kod muddati tugadi — yangi kod so‘rang',
    verifyBtn: 'Kodni tasdiqlash',
    verifying: 'Tekshirilmoqda...',
    requestNewCode: 'Yangi kod so‘rash',
    requestingNewCode: 'Yangi kod yaratilmoqda...',
    footerNote: 'Bir martalik link orqali ham kirish mumkin',
    helpBtn: 'Yordam',
    helpText:
      '1) Telegram botda telefon raqamingizni ulashing. 2) Bot yuborgan 6 xonali kodni shu yerga kiriting yoki ⚡ «1 bosishda kirish» tugmasini bosing.',
    phoneVerifiedPrefix: 'Raqam tasdiqlandi',
    errBotInit: "Telegram bot bilan bog'lanib bo'lmadi. Qaytadan urinib ko'ring.",
    errInvalidCode: "6 xonali kod noto'g'ri yoki muddati tugagan.",
    close: 'Yopish',
  },
  [Locale.RU]: {
    step1Label: 'Telegram',
    step2Label: 'Код',
    step3Label: 'Кабинет',
    startTitle: 'Вход в Nutri',
    startSubtitle: 'Быстрый и безопасный вход через Telegram-бота.',
    telegramCta: 'Войти через Telegram',
    openingTelegram: 'Открываем Telegram...',
    verifyTitle: 'Введите код из Telegram',
    verifySubtitle: 'Откройте бота, поделитесь номером и введите 6-значный код.',
    openBotBtn: 'Открыть Telegram-бота',
    codeValidHint: 'Код действует 5 минут',
    codeExpiredHint: 'Срок кода истёк — запросите новый',
    verifyBtn: 'Подтвердить код',
    verifying: 'Проверка...',
    requestNewCode: 'Запросить новый код',
    requestingNewCode: 'Создаём новый код...',
    footerNote: 'Также можно войти по одноразовой ссылке',
    helpBtn: 'Помощь',
    helpText:
      '1) Отправьте номер телефона в Telegram-боте. 2) Введите 6-значный код сюда или нажмите кнопку ⚡ «Войти в 1 клик» в боте.',
    phoneVerifiedPrefix: 'Номер подтверждён',
    errBotInit: 'Не удалось связаться с Telegram-ботом. Попробуйте ещё раз.',
    errInvalidCode: '6-значный код неверный или срок его действия истёк.',
    close: 'Закрыть',
  },
  [Locale.EN]: {
    step1Label: 'Telegram',
    step2Label: 'Code',
    step3Label: 'Dashboard',
    startTitle: 'Sign in to Nutri',
    startSubtitle: 'Fast and secure sign-in with our Telegram bot.',
    telegramCta: 'Continue with Telegram',
    openingTelegram: 'Opening Telegram...',
    verifyTitle: 'Enter Telegram code',
    verifySubtitle: 'Open the bot, share your phone number, and enter the 6-digit code.',
    openBotBtn: 'Open Telegram bot',
    codeValidHint: 'Code is valid for 5 minutes',
    codeExpiredHint: 'Code expired — request a new code',
    verifyBtn: 'Verify code',
    verifying: 'Verifying...',
    requestNewCode: 'Request new code',
    requestingNewCode: 'Requesting new code...',
    footerNote: 'Or sign in with the one-time link from the bot',
    helpBtn: 'Help',
    helpText:
      '1) Share your phone number in the Telegram bot. 2) Enter the 6-digit code here or tap the ⚡ "1-click sign in" button in Telegram.',
    phoneVerifiedPrefix: 'Phone verified',
    errBotInit: 'Could not reach the Telegram bot. Please try again.',
    errInvalidCode: 'The 6-digit code is invalid or expired.',
    close: 'Close',
  },
} as const;

function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [isStarting, setIsStarting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyingRef = useRef(false);
  const hasAutoFocusedOnApproveRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  const onCloseRef = useRef(onClose);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const stepPanelRef = useRef<HTMLDivElement>(null);
  const otpRowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onCloseRef.current = onClose;
  }, [onSuccess, onClose]);

  // Modal materialize entrance animation (Apple spring-like power3.out)
  useGSAP(
    () => {
      if (!isOpen || !backdropRef.current || !dialogRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.22, ease: 'power2.out' },
      );
      gsap.fromTo(
        dialogRef.current,
        { opacity: 0, y: 18, scale: 0.95 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.36,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    },
    { dependencies: [isOpen] },
  );

  // Smooth step transition when switching from Step 1 (Telegram) -> Step 2 (6-digit Code)
  const { contextSafe } = useGSAP(
    () => {
      if (!isOpen || !stepPanelRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      gsap.fromTo(
        stepPanelRef.current,
        { opacity: 0, x: step === 'verify' ? 22 : -22 },
        {
          opacity: 1,
          x: 0,
          duration: 0.34,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    },
    { dependencies: [step, isOpen], scope: dialogRef },
  );

  const shakeOtpRow = contextSafe(() => {
    if (!otpRowRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      otpRowRef.current,
      { x: 0 },
      {
        keyframes: [{ x: -7 }, { x: 7 }, { x: -5 }, { x: 5 }, { x: 0 }],
        duration: 0.34,
        ease: 'power2.out',
        clearProps: 'transform',
      },
    );
  });

  // Reset modal state on close
  useEffect(() => {
    if (!isOpen) {
      setStep('start');
      setSession(null);
      setSessionStatus('PENDING');
      setPhoneMasked(undefined);
      setOtpDigits(['', '', '', '', '', '']);
      setSecondsLeft(300);
      setIsStarting(false);
      setIsVerifying(false);
      setShowHelp(false);
      setError(null);
      verifyingRef.current = false;
      hasAutoFocusedOnApproveRef.current = false;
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

  // Live 5-minute countdown timer while on Step 2
  useEffect(() => {
    if (!isOpen || step !== 'verify' || !session) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setSessionStatus('EXPIRED');
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, step, session]);

  // Non-consuming status polling while on Step 2:
  // - shows masked phone confirmation when shared
  // - auto-logs in immediately when the user taps "⚡ 1 bosishda kirish ↗" in Telegram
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
        if (res.status === 'APPROVED' && res.quickLoginApproved && !verifyingRef.current) {
          verifyingRef.current = true;
          setIsVerifying(true);
          try {
            const loginRes = await api.pollTelegramBotAuth(session.code);
            if (!cancelled && loginRes.status === 'APPROVED' && loginRes.user) {
              onSuccessRef.current(loginRes.user);
              onCloseRef.current();
              return;
            }
          } catch (err: any) {
            if (!cancelled) {
              setError(err?.message || copy.errInvalidCode);
            }
          } finally {
            if (!cancelled) {
              setIsVerifying(false);
            }
            verifyingRef.current = false;
          }
          return;
        }
        if (res.status === 'APPROVED' && !hasAutoFocusedOnApproveRef.current) {
          hasAutoFocusedOnApproveRef.current = true;
          const activeEl = document.activeElement;
          const alreadyFocusedInOtp = inputRefs.current.some((el) => el && el === activeEl);
          if (!alreadyFocusedInOtp) {
            inputRefs.current[0]?.focus();
          }
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const timer = window.setInterval(poll, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, step, session, sessionStatus, copy.errInvalidCode]);

  if (!isOpen) return null;

  const startTelegramSession = async () => {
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
      setSecondsLeft(init.expiresInSeconds);
      hasAutoFocusedOnApproveRef.current = false;
      setStep('verify');

      // Open Telegram bot in a new tab/app while keeping this tab on Step 2 (6-digit code entry)
      window.open(init.botUrl, '_blank', 'noopener,noreferrer');

      window.setTimeout(() => inputRefs.current[0]?.focus(), 140);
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
      shakeOtpRow();
    } finally {
      setIsVerifying(false);
      verifyingRef.current = false;
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    setError(null);

    // Handle full 6-digit autofill / multi-digit paste cleanly without wiping when overwriting a single digit
    if (digits.length >= 6) {
      const next = Array.from({ length: 6 }, (_, i) => digits[i] || '');
      setOtpDigits(next);
      inputRefs.current[5]?.focus();
      void submitOtp(next.join(''));
      return;
    }

    const prevDigit = otpDigits[index];
    let singleDigit = '';
    if (digits.length === 1) {
      singleDigit = digits;
    } else if (digits.length > 1) {
      // User typed a new digit while a digit was already in this box
      if (prevDigit && digits.startsWith(prevDigit)) {
        singleDigit = digits.slice(1, 2);
      } else if (prevDigit && digits.endsWith(prevDigit)) {
        singleDigit = digits.slice(0, 1);
      } else {
        singleDigit = digits.slice(-1);
      }
    }

    const next = [...otpDigits];
    next[index] = singleDigit;
    setOtpDigits(next);

    if (singleDigit && index < 5) {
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
  const isExpired = sessionStatus === 'EXPIRED' || secondsLeft === 0;
  const activeStepNumber = step === 'start' ? 1 : 2;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 bg-[#0D1117]/55 dark:bg-[#010409]/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={step === 'start' ? copy.startTitle : copy.verifyTitle}
        className="liquid-glass-strong rounded-[30px] max-w-[430px] w-full p-6 sm:p-7 relative"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center transition active:scale-95"
          style={{ color: 'var(--lg-ink-secondary)' }}
          aria-label={copy.close}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top 3-Segment Step Progress Bar (Telegram -> Kod -> Dashboard) */}
        <div className="grid grid-cols-3 gap-2 pr-8 mb-6" aria-hidden="true">
          {[
            { num: 1, label: copy.step1Label },
            { num: 2, label: copy.step2Label },
            { num: 3, label: copy.step3Label },
          ].map((item) => {
            const active = item.num <= activeStepNumber;
            return (
              <div key={item.num} className="space-y-1.5">
                <div className="h-1 rounded-full overflow-hidden bg-black/10 dark:bg-white/12">
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{
                      width: active ? '100%' : '0%',
                      background: 'var(--gradient-primary)',
                    }}
                  />
                </div>
                <span
                  className="block text-[11px] font-semibold tracking-tight transition-colors"
                  style={{
                    color: active ? 'var(--accent-nutri)' : 'var(--lg-ink-muted)',
                  }}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Step Content Container */}
        <div ref={stepPanelRef}>
          {step === 'start' ? (
            /* =====================================================
               STEP 1: ONLY "Telegram orqali kirish"
               ===================================================== */
            <div className="flex flex-col items-center text-center pt-2 pb-2">
              <NutriLogo className="h-9 mb-4" alt="Nutri" />

              <h2
                className="text-2xl font-bold tracking-[-0.025em]"
                style={{ color: 'var(--lg-ink-primary)' }}
              >
                {copy.startTitle}
              </h2>

              <p
                className="text-[13px] mt-1.5 mb-6 leading-relaxed max-w-xs"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {copy.startSubtitle}
              </p>

              {error && (
                <div className="w-full mb-4 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-start gap-2 text-left text-red-700 dark:text-red-300 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={startTelegramSession}
                disabled={isStarting}
                className="w-full py-3.5 px-5 rounded-full btn-liquid-nutri font-bold text-sm flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{copy.openingTelegram}</span>
                  </>
                ) : (
                  <>
                    <TelegramFilledIcon className="w-5 h-5" />
                    <span>{copy.telegramCta}</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* =====================================================
               STEP 2: 6-DIGIT CODE ENTRY (matching user's reference)
               ===================================================== */
            <div className="space-y-4">
              {/* Left-aligned Title & Subtitle */}
              <div className="space-y-1.5">
                <h2
                  className="text-2xl font-bold tracking-[-0.03em] leading-tight"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {copy.verifyTitle}
                </h2>
                <p
                  className="text-[13px] leading-relaxed"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {copy.verifySubtitle}
                </p>

                {/* Live subtle badge when phone has been shared in bot */}
                {sessionStatus === 'APPROVED' && phoneMasked && (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold mt-1"
                    style={{
                      background: 'var(--accent-nutri-soft)',
                      color: 'var(--accent-nutri)',
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {copy.phoneVerifiedPrefix} ({phoneMasked})
                    </span>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-start gap-2 text-red-700 dark:text-red-300 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Soft Full-Width "Telegram botini ochish" Button */}
              {session && (
                <a
                  href={session.botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-2xl liquid-glass-subtle hover:brightness-98 dark:hover:brightness-110 border border-[#0C9560]/20 dark:border-[#75E3A2]/20 font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
                  style={{ color: 'var(--accent-nutri)' }}
                >
                  <Send className="w-4 h-4" strokeWidth={2.1} />
                  <span>{copy.openBotBtn}</span>
                </a>
              )}

              {/* 6-Digit OTP Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitOtp(fullCode);
                }}
                className="space-y-4"
              >
                <div>
                  <div ref={otpRowRef} className="grid grid-cols-6 gap-2 sm:gap-2.5">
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
                        placeholder="·"
                        value={digit}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                        onPaste={handlePaste}
                        aria-label={`Code digit ${idx + 1}`}
                        className="h-14 w-full text-center text-xl font-bold rounded-2xl bg-[#064B38]/[0.05] dark:bg-white/[0.08] border border-transparent focus:border-[#0C9560] dark:focus:border-[#75E3A2] focus:bg-white/92 dark:focus:bg-white/[0.12] focus:outline-none focus:ring-4 focus:ring-[#0C9560]/20 dark:focus:ring-[#75E3A2]/25 placeholder:text-[#527367]/60 dark:placeholder:text-[#84a896]/60 tabular-nums transition"
                        style={{ color: 'var(--lg-ink-primary)' }}
                      />
                    ))}
                  </div>

                  {/* Validity & Live 5-Minute Countdown Row */}
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <span
                      className={isExpired ? 'text-red-500 font-medium' : ''}
                      style={isExpired ? undefined : { color: 'var(--lg-ink-muted)' }}
                    >
                      {isExpired ? copy.codeExpiredHint : copy.codeValidHint}
                    </span>
                    {!isExpired && (
                      <span
                        className="tabular-nums font-semibold"
                        style={{ color: 'var(--lg-ink-secondary)' }}
                      >
                        {formatSeconds(secondsLeft)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Primary Submit Button ("Kodni tasdiqlash") */}
                <button
                  type="submit"
                  disabled={isVerifying || fullCode.length !== 6 || isExpired}
                  className="w-full py-3.5 px-4 rounded-2xl btn-liquid-nutri font-bold text-sm disabled:opacity-45 flex items-center justify-center gap-2"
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

              {/* Secondary Text Action ("Yangi kod so‘rash") */}
              <div className="text-center">
                <button
                  type="button"
                  onClick={startTelegramSession}
                  disabled={isStarting}
                  className="text-[13px] font-semibold transition hover:opacity-80 disabled:opacity-50 inline-flex items-center gap-1.5"
                  style={{ color: 'var(--accent-nutri)' }}
                >
                  {isStarting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isStarting ? copy.requestingNewCode : copy.requestNewCode}</span>
                </button>
              </div>

              {/* Clean Bottom Divider + Footer Row */}
              <div className="pt-3.5 border-t border-[#064B38]/10 dark:border-white/10">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--lg-ink-muted)' }}>{copy.footerNote}</span>
                  <button
                    type="button"
                    onClick={() => setShowHelp((prev) => !prev)}
                    className="font-semibold shrink-0 hover:underline"
                    style={{ color: 'var(--accent-nutri)' }}
                  >
                    {copy.helpBtn}
                  </button>
                </div>

                {showHelp && (
                  <p
                    className="mt-2.5 p-3 rounded-2xl liquid-glass-subtle text-[11px] leading-relaxed"
                    style={{ color: 'var(--lg-ink-secondary)' }}
                  >
                    {copy.helpText}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
