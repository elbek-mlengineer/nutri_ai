import { Theme } from '@recipe-finder/contracts';

const STORAGE_KEY = 'rf_theme';
const TRANSITION_CLASS = 'theme-transition';
const TRANSITION_DURATION_MS = 420;

let transitionTimeoutId: number | null = null;

export function getStoredTheme(): Theme {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === Theme.LIGHT || raw === Theme.DARK || raw === Theme.SYSTEM) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return Theme.SYSTEM;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function resolveIsDark(theme: Theme): boolean {
  if (theme === Theme.DARK) return true;
  if (theme === Theme.LIGHT) return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function applyThemeToDocument(
  theme: Theme,
  options: { animate?: boolean } = {},
): boolean {
  const isDark = resolveIsDark(theme);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const currentlyDark = root.classList.contains('dark');
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (options.animate && currentlyDark !== isDark && !prefersReducedMotion) {
      if (transitionTimeoutId !== null) {
        window.clearTimeout(transitionTimeoutId);
      }
      root.classList.add(TRANSITION_CLASS);
      // Force style flush so browsers register the starting colors before toggling
      void window.getComputedStyle(root).backgroundColor;

      root.classList.toggle('dark', isDark);
      root.style.colorScheme = isDark ? 'dark' : 'light';

      transitionTimeoutId = window.setTimeout(() => {
        root.classList.remove(TRANSITION_CLASS);
        transitionTimeoutId = null;
      }, TRANSITION_DURATION_MS);
    } else {
      root.classList.toggle('dark', isDark);
      root.style.colorScheme = isDark ? 'dark' : 'light';
    }
  }
  return isDark;
}
