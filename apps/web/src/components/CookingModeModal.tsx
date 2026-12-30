import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Sun,
  Star,
} from 'lucide-react';
import { CookingSessionDto, Locale, RecipeDetailDto } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { getT } from '../lib/i18n.js';
import { useToast } from './ToastProvider.js';

interface CookingModeModalProps {
  recipe: RecipeDetailDto;
  session: CookingSessionDto;
  onClose: () => void;
  onComplete: () => void;
  onSessionUpdate?: (session: CookingSessionDto) => void;
  locale: Locale;
}

function computeInitialTimerState(
  session: CookingSessionDto,
  fallbackSeconds: number,
): { remaining: number; running: boolean; duration: number } {
  const duration = session.timerDurationSeconds ?? fallbackSeconds;

  if (session.timerIsRunning && session.timerDeadline) {
    const remaining = Math.max(
      0,
      Math.round((new Date(session.timerDeadline).getTime() - Date.now()) / 1000),
    );
    return {
      remaining,
      running: remaining > 0,
      duration,
    };
  }

  if (
    session.timerRemainingSeconds !== null &&
    session.timerRemainingSeconds !== undefined
  ) {
    return {
      remaining: Math.max(0, session.timerRemainingSeconds),
      running: false,
      duration,
    };
  }

  return {
    remaining: fallbackSeconds,
    running: false,
    duration: fallbackSeconds,
  };
}

export const CookingModeModal: React.FC<CookingModeModalProps> = ({
  recipe,
  session: initialSession,
  onClose,
  onComplete,
  onSessionUpdate,
  locale,
}) => {
  const t = getT(locale);
  const toast = useToast();
  const steps = recipe.steps || [];
  const initialStepIndex = Math.min(
    Math.max(0, (initialSession.currentStep || 1) - 1),
    Math.max(0, steps.length - 1),
  );
  const initialFallbackSeconds = (steps[initialStepIndex]?.durationMinutes || 5) * 60;
  const initialTimer = computeInitialTimerState(initialSession, initialFallbackSeconds);

  const [currentStepIndex, setCurrentStepIndex] = useState(initialStepIndex);
  const [completedSteps, setCompletedSteps] = useState<number[]>(
    initialSession.completedSteps || [],
  );
  const [isCompleted, setIsCompleted] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockObj, setWakeLockObj] = useState<any>(null);

  // Server-synced timer state
  const [timerDuration, setTimerDuration] = useState(initialTimer.duration);
  const [timerSeconds, setTimerSeconds] = useState(initialTimer.remaining);
  const [isTimerRunning, setIsTimerRunning] = useState(initialTimer.running);
  const [timerDeadlineMs, setTimerDeadlineMs] = useState<number | null>(
    initialSession.timerIsRunning && initialSession.timerDeadline
      ? new Date(initialSession.timerDeadline).getTime()
      : null,
  );

  const isFirstStepEffect = useRef(true);
  const currentStep = steps[currentStepIndex];

  // Screen Wake Lock API
  const toggleWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        if (!wakeLockActive) {
          const lock = await (navigator as any).wakeLock.request('screen');
          setWakeLockObj(lock);
          setWakeLockActive(true);
        } else if (wakeLockObj) {
          await wakeLockObj.release();
          setWakeLockObj(null);
          setWakeLockActive(false);
        }
      } catch (err) {
        console.warn('Wake Lock request failed:', err);
      }
    } else {
      toast.warning(t('wakeLockUnsupported'));
    }
  };

  // Release wake lock on unmount
  useEffect(() => {
    return () => {
      if (wakeLockObj) {
        wakeLockObj.release().catch(() => {});
      }
    };
  }, [wakeLockObj]);

  const syncTimerWithServer = async (
    action: 'start' | 'pause' | 'reset' | 'adjust',
    durationSeconds: number,
    remainingSeconds: number,
  ) => {
    try {
      const updated = await api.syncCookingTimer(
        initialSession.id,
        action,
        durationSeconds,
        remainingSeconds,
      );
      onSessionUpdate?.(updated);
      if (updated.timerIsRunning && updated.timerDeadline) {
        setTimerDeadlineMs(new Date(updated.timerDeadline).getTime());
      } else {
        setTimerDeadlineMs(null);
      }
    } catch (err) {
      console.error('Timer sync failed:', err);
    }
  };

  // Reset step timer only when user navigates to a different step (not on initial resume)
  useEffect(() => {
    if (isFirstStepEffect.current) {
      isFirstStepEffect.current = false;
      return;
    }
    if (currentStep?.durationMinutes) {
      const nextDur = currentStep.durationMinutes * 60;
      setTimerDuration(nextDur);
      setTimerSeconds(nextDur);
      setIsTimerRunning(false);
      setTimerDeadlineMs(null);
      syncTimerWithServer('reset', nextDur, nextDur);
    }
  }, [currentStepIndex]);

  const playChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } catch {}
  };

  // Accurate deadline-based countdown tick
  useEffect(() => {
    if (!isTimerRunning) return;

    const interval = window.setInterval(() => {
      if (timerDeadlineMs) {
        const nextRem = Math.max(0, Math.round((timerDeadlineMs - Date.now()) / 1000));
        setTimerSeconds(nextRem);
        if (nextRem <= 0) {
          setIsTimerRunning(false);
          setTimerDeadlineMs(null);
          playChime();
          syncTimerWithServer('pause', timerDuration, 0);
        }
      } else {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            playChime();
            syncTimerWithServer('pause', timerDuration, 0);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isTimerRunning, timerDeadlineMs, timerDuration]);

  const handleToggleTimer = () => {
    if (isTimerRunning) {
      setIsTimerRunning(false);
      setTimerDeadlineMs(null);
      syncTimerWithServer('pause', timerDuration, timerSeconds);
    } else {
      const startSeconds = timerSeconds > 0 ? timerSeconds : timerDuration || 300;
      const dur = Math.max(timerDuration, startSeconds);
      setTimerDuration(dur);
      setTimerSeconds(startSeconds);
      setTimerDeadlineMs(Date.now() + startSeconds * 1000);
      setIsTimerRunning(true);
      syncTimerWithServer('start', dur, startSeconds);
    }
  };

  const handleAdjustTimer = (deltaSeconds: number) => {
    const nextSeconds = Math.max(0, timerSeconds + deltaSeconds);
    const nextDuration = Math.max(timerDuration, nextSeconds);
    setTimerDuration(nextDuration);
    setTimerSeconds(nextSeconds);
    if (isTimerRunning) {
      if (nextSeconds <= 0) {
        setIsTimerRunning(false);
        setTimerDeadlineMs(null);
        syncTimerWithServer('pause', nextDuration, 0);
      } else {
        setTimerDeadlineMs(Date.now() + nextSeconds * 1000);
        syncTimerWithServer('adjust', nextDuration, nextSeconds);
      }
    } else {
      syncTimerWithServer('adjust', nextDuration, nextSeconds);
    }
  };

  const handleResetTimer = () => {
    const defaultSec = (currentStep?.durationMinutes || 5) * 60;
    setIsTimerRunning(false);
    setTimerDeadlineMs(null);
    setTimerDuration(defaultSec);
    setTimerSeconds(defaultSec);
    syncTimerWithServer('reset', defaultSec, defaultSec);
  };

  const toggleStepDone = async (stepNum: number) => {
    let next: number[];
    if (completedSteps.includes(stepNum)) {
      next = completedSteps.filter((s) => s !== stepNum);
    } else {
      next = [...completedSteps, stepNum];
    }
    setCompletedSteps(next);
    const updated = await api.updateCookingProgress(initialSession.id, currentStepIndex + 1, next);
    onSessionUpdate?.(updated);
  };

  const handleNext = async () => {
    if (currentStepIndex < steps.length - 1) {
      const nextIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextIdx);
      const updated = await api.updateCookingProgress(
        initialSession.id,
        nextIdx + 1,
        completedSteps,
      );
      onSessionUpdate?.(updated);
    } else {
      const updated = await api.completeCookingSession(initialSession.id);
      onSessionUpdate?.(updated);
      setIsCompleted(true);
      toast.success(t('cookingCompletedTitle'));
    }
  };

  const handlePrev = async () => {
    if (currentStepIndex > 0) {
      const prevIdx = currentStepIndex - 1;
      setCurrentStepIndex(prevIdx);
      const updated = await api.updateCookingProgress(
        initialSession.id,
        prevIdx + 1,
        completedSteps,
      );
      onSessionUpdate?.(updated);
    }
  };

  const handleRate = async (stars: number) => {
    setRating(stars);
    await api.rateRecipe(recipe.id, stars);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const getStepText = (s: any) => {
    if (locale === Locale.UZ) return s.instructionUz;
    if (locale === Locale.RU) return s.instructionRu;
    return s.instructionEn;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kitchen Cooking Mode"
      className="fixed inset-0 z-50 bg-stone-900 text-white flex flex-col justify-between overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="px-6 py-4 bg-stone-800/90 border-b border-stone-700 flex items-center justify-between shrink-0">
        <div>
          <span className="text-xs uppercase tracking-wider text-sage-400 font-bold">
            Kitchen Cooking Mode
          </span>
          <h2 className="font-bold text-base md:text-lg text-white line-clamp-1">
            {locale === Locale.UZ ? recipe.titleUz : locale === Locale.RU ? recipe.titleRu : recipe.titleEn}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Wake lock button */}
          <button
            onClick={toggleWakeLock}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              wakeLockActive ? 'bg-culinary-amber text-stone-950 font-bold' : 'bg-stone-700 hover:bg-stone-600 text-stone-200'
            }`}
            title={t('keepScreenAwake')}
          >
            <Sun className="w-4 h-4" />
            <span className="hidden sm:inline">
              {wakeLockActive ? t('screenAwakeActive') : t('keepScreenAwake')}
            </span>
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-300"
            aria-label="Exit Cooking Mode"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Body */}
      {!isCompleted ? (
        <div className="flex-1 max-w-3xl w-full mx-auto p-6 md:p-10 flex flex-col justify-center">
          {/* Progress bar */}
          <div className="w-full bg-stone-800 rounded-full h-2 mb-6 overflow-hidden">
            <div
              className="bg-sage-500 h-full transition-all duration-300"
              style={{ width: `${steps.length ? ((currentStepIndex + 1) / steps.length) * 100 : 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-bold text-sage-400 uppercase tracking-wider">
              {t('stepOf')} {currentStepIndex + 1} / {steps.length}
            </span>

            <button
              onClick={() => toggleStepDone(currentStepIndex + 1)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                completedSteps.includes(currentStepIndex + 1)
                  ? 'bg-sage-700 text-white'
                  : 'bg-stone-800 text-stone-400 hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('markStepDone')}</span>
            </button>
          </div>

          {/* Large readable instruction card */}
          <div className="bg-stone-800/80 rounded-3xl p-6 md:p-10 border border-stone-700 shadow-xl mb-6">
            <p className="text-xl md:text-3xl leading-relaxed font-medium text-stone-100">
              {currentStep ? getStepText(currentStep) : 'Bosqich topilmadi'}
            </p>
          </div>

          {/* Server-Synced Step Timer */}
          <div className="bg-stone-800/50 rounded-2xl p-4 border border-stone-700/60 flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <Clock className={`w-6 h-6 ${isTimerRunning ? 'text-emerald-400 animate-pulse' : 'text-culinary-amber'}`} />
              <div>
                <span className="text-xs text-stone-400 block font-medium">
                  Taymer {isTimerRunning ? '(faol • sinxronlangan)' : ''}
                </span>
                <span className="text-2xl font-mono font-bold text-white tracking-wider">
                  {formatTimer(timerSeconds)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAdjustTimer(-60)}
                className="px-2.5 py-1.5 rounded bg-stone-700 text-xs font-semibold hover:bg-stone-600"
              >
                -1m
              </button>
              <button
                onClick={() => handleAdjustTimer(60)}
                className="px-2.5 py-1.5 rounded bg-stone-700 text-xs font-semibold hover:bg-stone-600"
              >
                +1m
              </button>
              <button
                onClick={handleToggleTimer}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-600 text-white font-bold text-xs shadow-md transition"
              >
                {isTimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isTimerRunning ? t('timerPause') : t('timerStart')}</span>
              </button>
              <button
                onClick={handleResetTimer}
                className="p-2 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-300"
                title={t('timerReset')}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Celebratory Completion Screen */
        <div className="flex-1 max-w-lg w-full mx-auto p-6 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-4xl mb-4 border border-emerald-500/40">
            🎉
          </div>
          <h3 className="text-2xl md:text-3xl font-bold text-white mb-2">
            {t('cookingCompletedTitle')}
          </h3>
          <p className="text-stone-400 text-sm mb-6">
            {t('cookingCompletedSub')}
          </p>

          {/* Optional Star Rating */}
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase text-stone-400 mb-2">
              {t('rateRecipe')}
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRate(star)}
                  className="p-1.5 transition hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 ${
                      rating && rating >= star
                        ? 'fill-culinary-amber text-culinary-amber'
                        : 'text-stone-600 hover:text-stone-400'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col w-full gap-3">
            <button
              onClick={() => {
                onComplete();
                onClose();
              }}
              className="w-full py-3.5 bg-sage-700 hover:bg-sage-600 text-white font-bold rounded-xl text-sm transition shadow-lg"
            >
              {t('backToRecipe')}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Step Navigation Bar */}
      {!isCompleted && (
        <div className="px-6 py-4 bg-stone-800/90 border-t border-stone-700 flex items-center justify-between shrink-0">
          <button
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-stone-700 text-white text-sm font-bold disabled:opacity-40 hover:bg-stone-600 transition"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{t('prevStep')}</span>
          </button>

          <button
            onClick={handleNext}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-600 hover:bg-sage-500 text-white text-sm font-bold shadow-lg transition"
          >
            <span>{currentStepIndex === steps.length - 1 ? t('finishCooking') : t('nextStep')}</span>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
