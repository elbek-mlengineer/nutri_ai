import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { Play, X, Flame, Loader2, AlertCircle, LogOut } from 'lucide-react';
import {
  AuthProvider,
  AuthTokensDto,
  CookingSessionDto,
  CookingSessionStatus,
  CuisineType,
  Difficulty,
  IngredientCategoryDto,
  IngredientDto,
  Locale,
  NotificationDto,
  PrivateRecipeDto,
  RecipeCardDto,
  RecipeDetailDto,
  SortOption,
  Theme,
  UserDto,
} from '@recipe-finder/contracts';
import { api, SearchHistoryItem } from './lib/api.js';
import {
  AppTab,
  buildRoutePath,
  extractMagicLinkToken,
  getLocalizedRecipeSlug,
  navigateToPath,
  parseLocation,
  saveLocale,
} from './lib/router.js';
import { applySeoMetadata } from './lib/seo.js';
import {
  applyThemeToDocument,
  getStoredTheme,
  resolveIsDark,
  saveTheme,
} from './lib/theme.js';
import { Navigation } from './components/Navigation.js';
import { Header } from './components/Header.js';
import { NutriLogo } from './components/NutriLogo.js';
import type { LoginIntent } from './pages/LandingPage.js';
import type { DeletedPrivateRecipeDto } from './pages/MyRecipesPage.js';

const LandingPage = lazy(() =>
  import('./pages/LandingPage.js').then((m) => ({ default: m.LandingPage })),
);
const HomePage = lazy(() =>
  import('./pages/HomePage.js').then((m) => ({ default: m.HomePage })),
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage.js').then((m) => ({ default: m.SearchPage })),
);
const RecipeDetailPage = lazy(() =>
  import('./pages/RecipeDetailPage.js').then((m) => ({ default: m.RecipeDetailPage })),
);
const MyRecipesPage = lazy(() =>
  import('./pages/MyRecipesPage.js').then((m) => ({ default: m.MyRecipesPage })),
);
const FavoritesPage = lazy(() =>
  import('./pages/FavoritesPage.js').then((m) => ({ default: m.FavoritesPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage.js').then((m) => ({ default: m.ProfilePage })),
);
const CookingModeModal = lazy(() =>
  import('./components/CookingModeModal.js').then((m) => ({ default: m.CookingModeModal })),
);
const RecipeWizardModal = lazy(() =>
  import('./components/RecipeWizardModal.js').then((m) => ({ default: m.RecipeWizardModal })),
);
const ErrorReportModal = lazy(() =>
  import('./components/ErrorReportModal.js').then((m) => ({ default: m.ErrorReportModal })),
);
const SuggestionModal = lazy(() =>
  import('./components/SuggestionModal.js').then((m) => ({ default: m.SuggestionModal })),
);
const TelegramLoginModal = lazy(() =>
  import('./components/TelegramLoginModal.js').then((m) => ({ default: m.TelegramLoginModal })),
);
import { useToast } from './components/ToastProvider.js';

const RouteFallback: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center">
    <Loader2 className="w-7 h-7 animate-spin text-emerald-600 dark:text-emerald-400" />
  </div>
);

// Deduplicate one-time magic link verification across React StrictMode double-mounts
const magicLinkRequests = new Map<string, Promise<AuthTokensDto>>();
function verifyMagicTokenOnce(token: string): Promise<AuthTokensDto> {
  let promise = magicLinkRequests.get(token);
  if (!promise) {
    promise = api.verifyTelegramMagicLink(token);
    magicLinkRequests.set(token, promise);
  }
  return promise;
}

export const App: React.FC = () => {
  const toast = useToast();
  // Capture magic-link token before URL normalization
  const initialMagicToken = useMemo(() => extractMagicLinkToken(), []);
  // Parse initial browser URL so refresh / direct links stay on the right page or recipe
  const initialRoute = useMemo(() => parseLocation(window.location.pathname), []);

  // Navigation & View state
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(initialRoute.recipeSlug);
  const [locale, setLocale] = useState<Locale>(initialRoute.locale);
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(getStoredTheme()));

  // User & Auth State
  const [currentUser, setCurrentUser] = useState<UserDto | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() =>
    Boolean(initialMagicToken || api.getToken()),
  );
  const [magicLinkError, setMagicLinkError] = useState<string | null>(null);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Catalog & Ingredients State
  const [categories, setCategories] = useState<IngredientCategoryDto[]>([]);
  const [popularIngredients, setPopularIngredients] = useState<IngredientDto[]>([]);
  const [allIngredients, setAllIngredients] = useState<IngredientDto[]>([]);
  const [featuredRecipes, setFeaturedRecipes] = useState<RecipeCardDto[]>([]);

  // Search State (Preserved across recipe navigation!)
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<string[]>([]);
  const [matchTypeFilter, setMatchTypeFilter] = useState<'ALL' | 'FULL' | 'PARTIAL'>('ALL');
  const [cuisineFilter, setCuisineFilter] = useState<'ALL' | CuisineType>('ALL');
  const [maxTimeFilter, setMaxTimeFilter] = useState<number | undefined>(undefined);
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | undefined>(undefined);
  const [sortBy, setSortBy] = useState<SortOption>(SortOption.SMART);
  const [page, setPage] = useState<number>(1);
  const [isMatchingLoading, setIsMatchingLoading] = useState<boolean>(false);
  const [fullMatches, setFullMatches] = useState<RecipeCardDto[]>([]);
  const [partialMatches, setPartialMatches] = useState<RecipeCardDto[]>([]);
  const [totalFullMatches, setTotalFullMatches] = useState<number>(0);
  const [totalPartialMatches, setTotalPartialMatches] = useState<number>(0);

  // Recipe Detail & Cooking Mode State
  const [currentRecipeDetail, setCurrentRecipeDetail] = useState<RecipeDetailDto | null>(null);
  const [activeCookingSession, setActiveCookingSession] = useState<CookingSessionDto | null>(null);
  const [cookingModalSession, setCookingModalSession] = useState<CookingSessionDto | null>(null);
  const [cookingRecipeDetail, setCookingRecipeDetail] = useState<RecipeDetailDto | null>(null);
  const [showCookingModal, setShowCookingModal] = useState<boolean>(false);

  // Private Recipes (My Recipes)
  const [myRecipes, setMyRecipes] = useState<PrivateRecipeDto[]>([]);
  const [deletedMyRecipes, setDeletedMyRecipes] = useState<DeletedPrivateRecipeDto[]>([]);
  const [showWizardModal, setShowWizardModal] = useState<boolean>(false);
  const [editingPrivateRecipe, setEditingPrivateRecipe] = useState<PrivateRecipeDto | null>(null);

  // Favorites & Search History State
  const [favorites, setFavorites] = useState<RecipeCardDto[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [homeSearchQuery, setHomeSearchQuery] = useState<string>('');

  // Modals & Post-login intent
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [showSuggestionModal, setShowSuggestionModal] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const pendingLoginIntentRef = useRef<LoginIntent | null>(null);

  // Apply theme to document and listen to OS theme changes in SYSTEM mode
  const isInitialThemeMount = useRef(true);
  useEffect(() => {
    const animate = !isInitialThemeMount.current;
    isInitialThemeMount.current = false;

    setIsDark(applyThemeToDocument(theme, { animate }));
    saveTheme(theme);

    if (theme !== Theme.SYSTEM || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      setIsDark(applyThemeToDocument(Theme.SYSTEM, { animate: true }));
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const handleChangeTheme = (nextTheme: Theme) => {
    setTheme(nextTheme);
    if (currentUser) {
      api.updatePreferences({ theme: nextTheme }).catch(() => {});
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              preferences: {
                language: prev.preferences?.language ?? locale,
                theme: nextTheme,
                historyEnabled: prev.preferences?.historyEnabled ?? true,
                notifySuggestions: prev.preferences?.notifySuggestions ?? true,
                notifyReports: prev.preferences?.notifyReports ?? true,
                notifySecurity: prev.preferences?.notifySecurity ?? true,
              },
            }
          : prev,
      );
    }
  };

  const handleToggleDarkMode = () => {
    handleChangeTheme(isDark ? Theme.LIGHT : Theme.DARK);
  };

  // Sync session expiration (when refresh token is revoked/expired)
  useEffect(() => {
    api.onUnauthorized(() => {
      setCurrentUser(null);
      setFavorites([]);
      setMyRecipes([]);
      setDeletedMyRecipes([]);
      setActiveSessions([]);
      setSearchHistory([]);
      setActiveCookingSession(null);
      setShowCookingModal(false);
    });
    return () => api.onUnauthorized(null);
  }, []);

  // Initial load + one-time Telegram magic link auto-login + URL canonicalization
  useEffect(() => {
    if (!initialMagicToken && !initialRoute.hasExplicitLocale) {
      navigateToPath(
        buildRoutePath(initialRoute.locale, initialRoute.tab, initialRoute.recipeSlug, {
          authenticated: Boolean(api.getToken()),
        }),
        { replace: true },
      );
    }
    loadInitialData();
    if (!initialMagicToken && initialRoute.recipeSlug && api.getToken()) {
      handleSelectRecipe(initialRoute.recipeSlug, undefined, { skipPush: true });
    }
  }, []);

  // Cross-tab auth synchronization (e.g. magic link opened in another tab auto-unlocks this tab)
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== 'rf_access_token') return;
      if (event.newValue) {
        api.setToken(event.newValue);
        api
          .getMe()
          .then((me) => {
            setCurrentUser(me);
            setShowAuthModal(false);
            setMagicLinkError(null);
            setActiveTab('home');
            navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: true }), {
              replace: true,
            });
            loadUserPersonalData();
          })
          .catch(() => {});
      } else {
        api.setToken(null);
        setCurrentUser(null);
        navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: false }), {
          replace: true,
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [locale]);

  // Sync browser Back / Forward navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseLocation(window.location.pathname, locale);
      setLocale(parsed.locale);
      saveLocale(parsed.locale);
      if (parsed.recipeSlug) {
        handleSelectRecipe(parsed.recipeSlug, undefined, { skipPush: true });
      } else {
        setSelectedRecipeId(null);
        setCurrentRecipeDetail(null);
        setActiveTab(parsed.tab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [locale]);

  // Keep <title>, meta description, canonical, hreflang, OpenGraph & JSON-LD in sync
  useEffect(() => {
    applySeoMetadata({
      locale,
      tab: activeTab,
      recipe: selectedRecipeId ? currentRecipeDetail : null,
    });
  }, [locale, activeTab, selectedRecipeId, currentRecipeDetail]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setSelectedRecipeId(null);
    setCurrentRecipeDetail(null);
    navigateToPath(buildRoutePath(locale, tab, null, { authenticated: Boolean(currentUser) }));
  };

  const handleChangeLocale = (newLoc: Locale) => {
    setLocale(newLoc);
    saveLocale(newLoc);
    const nextSlug =
      selectedRecipeId && currentRecipeDetail
        ? getLocalizedRecipeSlug(currentRecipeDetail, newLoc)
        : selectedRecipeId;
    navigateToPath(
      buildRoutePath(newLoc, activeTab, nextSlug, { authenticated: Boolean(currentUser) }),
      { replace: true },
    );
    if (currentUser) {
      api.updatePreferences({ language: newLoc }).catch(() => {});
    }
  };

  const handleAuthenticatedUser = (user: UserDto, options?: { showWelcomeToast?: boolean }) => {
    setCurrentUser(user);
    setShowAuthModal(false);
    setMagicLinkError(null);

    const targetLocale = (user.preferences?.language as Locale) || locale;
    if (user.preferences?.language) {
      setLocale(targetLocale);
      saveLocale(targetLocale);
    }
    if (user.preferences?.theme) {
      setTheme(user.preferences.theme as Theme);
    }

    const pendingIntent = pendingLoginIntentRef.current;
    pendingLoginIntentRef.current = null;
    const targetTab: AppTab = pendingIntent?.tab ?? 'home';
    if (pendingIntent?.searchQuery) {
      setHomeSearchQuery(pendingIntent.searchQuery);
    }

    setActiveTab(targetTab);
    setSelectedRecipeId(null);
    setCurrentRecipeDetail(null);
    navigateToPath(buildRoutePath(targetLocale, targetTab, null, { authenticated: true }), {
      replace: true,
    });
    loadUserPersonalData();

    if (options?.showWelcomeToast) {
      toast.success(
        targetLocale === Locale.RU
          ? 'Добро пожаловать в Nutri!'
          : targetLocale === Locale.EN
            ? 'Welcome to your Nutri dashboard!'
            : 'Nutri dashboardga xush kelibsiz!',
      );
    }
  };

  const loadInitialData = async () => {
    // Fire public catalog fetches immediately in parallel with session/auth checks
    const catalogPromise = Promise.all([
      api.getCategories(),
      api.getPopularIngredients(),
      api.searchIngredients(),
      api.getFeaturedRecipes(),
    ])
      .then(([cats, popular, allIngs, featured]) => {
        setCategories(cats);
        setPopularIngredients(popular);
        setAllIngredients(allIngs);
        setFeaturedRecipes(featured);
      })
      .catch((err) => {
        console.error('Catalog load error:', err);
      });

    try {
      // 1. Auto-login via one-time Telegram magic link (/auth/telegram/magic?token=...)
      if (initialMagicToken) {
        try {
          const authResult = await verifyMagicTokenOnce(initialMagicToken);
          handleAuthenticatedUser(authResult.user, { showWelcomeToast: true });
        } catch (err: any) {
          setMagicLinkError(
            err?.message ||
              'Bir martalik kirish havolasi eskirgan yoki allaqachon ishlatilgan.',
          );
          navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: false }), {
            replace: true,
          });
        } finally {
          setIsAuthChecking(false);
        }
      } else if (api.getToken()) {
        // 2. Restore existing session if access token is stored
        try {
          const me = await api.getMe();
          setCurrentUser(me);
          const prefLoc = (me.preferences?.language as Locale) || initialRoute.locale;
          if (me.preferences?.language && !initialRoute.hasExplicitLocale) {
            setLocale(prefLoc);
            saveLocale(prefLoc);
          }
          if (me.preferences?.theme) {
            setTheme(me.preferences.theme as Theme);
          }
          navigateToPath(
            buildRoutePath(prefLoc, initialRoute.tab, initialRoute.recipeSlug, {
              authenticated: true,
            }),
            { replace: true },
          );
          loadUserPersonalData();
        } catch {
          api.setToken(null);
          navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: false }), {
            replace: true,
          });
        } finally {
          setIsAuthChecking(false);
        }
      } else {
        setIsAuthChecking(false);
      }

      await catalogPromise;
    } catch (err) {
      console.error('Initial load error:', err);
      setIsAuthChecking(false);
    }
  };

  const loadUserPersonalData = async () => {
    try {
      const [favs, privates, deletedPrivates, notifs, sess, history, activeCooking] = await Promise.all([
        api.getFavorites(),
        api.getMyRecipes(),
        api.getDeletedMyRecipes().catch(() => [] as DeletedPrivateRecipeDto[]),
        api.getNotifications(),
        api.getSessions(),
        api.getSearchHistory(),
        api.getActiveCookingSession().catch(() => null),
      ]);
      setFavorites(favs);
      setMyRecipes(privates);
      setDeletedMyRecipes(deletedPrivates);
      setNotifications(notifs.items);
      setUnreadCount(notifs.unreadCount);
      setActiveSessions(sess);
      setSearchHistory(history);
      setActiveCookingSession(
        activeCooking && activeCooking.status === CookingSessionStatus.ACTIVE
          ? activeCooking
          : null,
      );
    } catch (err) {
      console.error('Personal data load error:', err);
    }
  };

  // Auth Handlers
  const requireAuth = (): boolean => {
    if (!currentUser) {
      setShowAuthModal(true);
      return false;
    }
    return true;
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    setFavorites([]);
    setMyRecipes([]);
    setDeletedMyRecipes([]);
    setActiveSessions([]);
    setSearchHistory([]);
    setActiveCookingSession(null);
    setCookingRecipeDetail(null);
    setShowCookingModal(false);
    setActiveTab('home');
    setSelectedRecipeId(null);
    setCurrentRecipeDetail(null);
    navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: false }), {
      replace: true,
    });
  };

  // Ingredient Selection Handlers
  const handleToggleIngredient = (id: string) => {
    setSelectedIngredientIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleClearAllIngredients = () => {
    setSelectedIngredientIds([]);
    setFullMatches([]);
    setPartialMatches([]);
    setTotalFullMatches(0);
    setTotalPartialMatches(0);
  };

  const matchReqSeqRef = useRef(0);
  const filterDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (filterDebounceRef.current) clearTimeout(filterDebounceRef.current);
    };
  }, []);

  // Run Matching Engine (with stale-response race guard)
  const handleFindRecipes = async (
    currentPage = 1,
    override?: {
      ingredientIds?: string[];
      matchType?: 'ALL' | 'FULL' | 'PARTIAL';
      cuisine?: 'ALL' | CuisineType;
      maxTimeMinutes?: number | undefined;
      difficulty?: Difficulty | undefined;
      sort?: SortOption;
    },
  ) => {
    const activeIngredientIds = override?.ingredientIds ?? selectedIngredientIds;
    if (activeIngredientIds.length === 0) return;

    const reqSeq = ++matchReqSeqRef.current;
    const activeMatchType = override?.matchType ?? matchTypeFilter;
    const activeCuisine = override?.cuisine ?? cuisineFilter;
    const activeMaxTime =
      override && 'maxTimeMinutes' in override ? override.maxTimeMinutes : maxTimeFilter;
    const activeDifficulty =
      override && 'difficulty' in override ? override.difficulty : difficultyFilter;
    const activeSort = override?.sort ?? sortBy;

    try {
      setIsMatchingLoading(true);
      const res = await api.matchRecipes({
        ingredientIds: activeIngredientIds,
        filters: {
          matchType: activeMatchType,
          cuisine: activeCuisine,
          maxTimeMinutes: activeMaxTime,
          difficulty: activeDifficulty,
        },
        sort: activeSort,
        page: currentPage,
        limit: 6,
      });

      // Ignore superseded in-flight responses
      if (reqSeq !== matchReqSeqRef.current) return;

      if (currentPage === 1) {
        setFullMatches(res.fullMatches.items);
        setPartialMatches(res.partialMatches.items);
      } else {
        setFullMatches((prev) => [...prev, ...res.fullMatches.items]);
        setPartialMatches((prev) => [...prev, ...res.partialMatches.items]);
      }

      setTotalFullMatches(res.fullMatches.total);
      setTotalPartialMatches(res.partialMatches.total);
      setPage(currentPage);

      // Refresh search history list after a new search is logged on backend
      if (currentPage === 1 && currentUser && currentUser.preferences?.historyEnabled !== false) {
        api.getSearchHistory().then(setSearchHistory).catch(() => {});
      }
    } catch (err: any) {
      if (reqSeq === matchReqSeqRef.current) {
        toast.error(err.message || 'Qidiruvda xatolik');
      }
    } finally {
      if (reqSeq === matchReqSeqRef.current) {
        setIsMatchingLoading(false);
      }
    }
  };

  const scheduleDebouncedMatch = (override: Parameters<typeof handleFindRecipes>[1]) => {
    if (filterDebounceRef.current) clearTimeout(filterDebounceRef.current);
    filterDebounceRef.current = setTimeout(() => {
      handleFindRecipes(1, override);
    }, 180);
  };

  const handleApplyIngredientPreset = async (ids: string[]) => {
    if (ids.length === 0) return;
    setSelectedIngredientIds(ids);
    await handleFindRecipes(1, { ingredientIds: ids });
  };

  // Search History Handlers
  const handleRerunSearchHistory = async (item: SearchHistoryItem) => {
    // Dish-name search history entry -> jump to Home with prefilled search query
    if (item.queryText && item.ingredientIds.length === 0) {
      setHomeSearchQuery(item.queryText);
      handleSelectTab('home');
      return;
    }

    const nextMatchType = item.filters?.matchType || 'ALL';
    const nextCuisine = item.filters?.cuisine || 'ALL';
    const nextMaxTime = item.filters?.maxTimeMinutes;
    const nextDifficulty = item.filters?.difficulty;

    setSelectedIngredientIds(item.ingredientIds);
    setMatchTypeFilter(nextMatchType);
    setCuisineFilter(nextCuisine);
    setMaxTimeFilter(nextMaxTime);
    setDifficultyFilter(nextDifficulty);

    await handleFindRecipes(1, {
      ingredientIds: item.ingredientIds,
      matchType: nextMatchType,
      cuisine: nextCuisine,
      maxTimeMinutes: nextMaxTime,
      difficulty: nextDifficulty,
    });
  };

  const handleDeleteSearchHistoryItem = async (id: string) => {
    const prev = searchHistory;
    setSearchHistory((list) => list.filter((item) => item.id !== id));
    try {
      await api.deleteSearchHistoryItem(id);
    } catch {
      setSearchHistory(prev);
    }
  };

  const handleClearSearchHistory = async () => {
    const prev = searchHistory;
    setSearchHistory([]);
    try {
      await api.clearSearchHistory();
    } catch {
      setSearchHistory(prev);
    }
  };

  const handleUpdateUserPreferences = async (prefs: Record<string, any>) => {
    await api.updatePreferences(prefs);
    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            preferences: {
              language: prev.preferences?.language ?? locale,
              theme: prev.preferences?.theme ?? theme,
              historyEnabled: prev.preferences?.historyEnabled ?? true,
              notifySuggestions: prev.preferences?.notifySuggestions ?? true,
              notifyReports: prev.preferences?.notifyReports ?? true,
              notifySecurity: prev.preferences?.notifySecurity ?? true,
              ...prefs,
            },
          }
        : prev,
    );
  };

  // Open Recipe Detail (supports slug or UUID, syncs localized URL)
  const handleSelectRecipe = async (
    recipeSlugOrId: string,
    servings?: number,
    options?: { skipPush?: boolean },
  ) => {
    try {
      const detail = await api.getRecipe(recipeSlugOrId, servings);
      setCurrentRecipeDetail(detail);
      setSelectedRecipeId(detail.id);
      const canonicalPath = buildRoutePath(
        locale,
        activeTab,
        getLocalizedRecipeSlug(detail, locale),
      );
      if (options?.skipPush) {
        navigateToPath(canonicalPath, { replace: true });
      } else {
        navigateToPath(canonicalPath);
      }
    } catch (err: any) {
      if (options?.skipPush) {
        setSelectedRecipeId(null);
        setCurrentRecipeDetail(null);
        navigateToPath(buildRoutePath(locale, 'home'), { replace: true });
      } else {
        toast.error(err.message || 'Retseptni ochishda xatolik');
      }
    }
  };

  const handleChangeServings = async (newServings: number) => {
    if (selectedRecipeId) {
      await handleSelectRecipe(selectedRecipeId, newServings, { skipPush: true });
    }
  };

  // Derive favorite lookup set so every card across Home, Search, and Detail stays in sync
  const favoriteIdSet = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const featuredRecipesWithFav = useMemo(
    () => featuredRecipes.map((r) => ({ ...r, isFavorited: favoriteIdSet.has(r.id) })),
    [featuredRecipes, favoriteIdSet],
  );

  const fullMatchesWithFav = useMemo(
    () => fullMatches.map((r) => ({ ...r, isFavorited: favoriteIdSet.has(r.id) })),
    [fullMatches, favoriteIdSet],
  );

  const partialMatchesWithFav = useMemo(
    () => partialMatches.map((r) => ({ ...r, isFavorited: favoriteIdSet.has(r.id) })),
    [partialMatches, favoriteIdSet],
  );

  // Favorite Toggle (optimistic update + backend sync)
  const handleToggleFavorite = async (recipeId: string) => {
    if (!requireAuth()) {
      return;
    }

    const isFav = favoriteIdSet.has(recipeId);
    const previousFavorites = favorites;

    // Optimistic UI update so the heart changes immediately
    if (isFav) {
      setFavorites((prev) => prev.filter((f) => f.id !== recipeId));
    } else {
      const existingCard =
        featuredRecipes.find((r) => r.id === recipeId) ||
        fullMatches.find((r) => r.id === recipeId) ||
        partialMatches.find((r) => r.id === recipeId);
      if (existingCard) {
        setFavorites((prev) => [{ ...existingCard, isFavorited: true }, ...prev]);
      } else {
        setFavorites((prev) => [{ id: recipeId } as RecipeCardDto, ...prev]);
      }
    }

    if (currentRecipeDetail && currentRecipeDetail.id === recipeId) {
      setCurrentRecipeDetail({ ...currentRecipeDetail, isFavorited: !isFav });
    }

    try {
      if (isFav) {
        await api.removeFavorite(recipeId);
      } else {
        await api.addFavorite(recipeId);
        const updated = await api.getFavorites();
        setFavorites(updated);
      }
    } catch (err) {
      // Rollback on error
      setFavorites(previousFavorites);
      if (currentRecipeDetail && currentRecipeDetail.id === recipeId) {
        setCurrentRecipeDetail({ ...currentRecipeDetail, isFavorited: isFav });
      }
      console.error('Favorite toggle error:', err);
    }
  };

  // Rate Recipe
  const handleRateRecipe = async (recipeId: string, rating: number) => {
    if (!requireAuth()) {
      return;
    }
    const res = await api.rateRecipe(recipeId, rating);
    if (currentRecipeDetail && currentRecipeDetail.id === recipeId) {
      setCurrentRecipeDetail({
        ...currentRecipeDetail,
        userRating: rating,
        averageRating: res.averageRating,
        ratingCount: res.ratingCount,
      });
    }
  };

  // Cooking Mode
  const handleStartCooking = async () => {
    if (!currentRecipeDetail) return;
    if (!requireAuth()) {
      return;
    }
    const sess = await api.startCookingSession(currentRecipeDetail.id, currentRecipeDetail.baseServings);
    setActiveCookingSession(sess);
    setCookingModalSession(sess);
    setCookingRecipeDetail(currentRecipeDetail);
    setShowCookingModal(true);
  };

  const handleResumeCookingSession = async () => {
    if (!activeCookingSession) return;
    try {
      const detail =
        currentRecipeDetail?.id === activeCookingSession.recipeId
          ? currentRecipeDetail
          : await api.getRecipe(activeCookingSession.recipeId, activeCookingSession.servings);
      setCookingModalSession(activeCookingSession);
      setCookingRecipeDetail(detail);
      setShowCookingModal(true);
    } catch (err) {
      console.error('Resume cooking error:', err);
    }
  };

  const handleCancelCookingSession = async () => {
    if (!activeCookingSession) return;
    try {
      await api.cancelCookingSession(activeCookingSession.id);
    } catch (err) {
      console.error('Cancel cooking error:', err);
    } finally {
      setActiveCookingSession(null);
      setCookingRecipeDetail(null);
      setShowCookingModal(false);
    }
  };

  // 1. Full-screen authenticating state (magic link verification or restoring existing session)
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-brand-background text-stone-800 dark:text-stone-100 flex flex-col items-center justify-center p-6 gap-5">
        <NutriLogo className="h-10" alt="Nutri" />
        <div className="flex items-center gap-2.5 text-sm font-semibold text-stone-600 dark:text-stone-300">
          <Loader2 className="w-4 h-4 text-brand-primary animate-spin" />
          <span>
            {initialMagicToken
              ? locale === Locale.RU
                ? 'Выполняется автоматический вход через Telegram...'
                : locale === Locale.EN
                  ? 'Signing you in automatically via Telegram...'
                  : 'Telegram orqali avtomatik kirilmoqda...'
              : locale === Locale.RU
                ? 'Загрузка Nutri...'
                : locale === Locale.EN
                  ? 'Loading Nutri...'
                  : 'Nutri yuklanmoqda...'}
          </span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated visitor -> Nutri Landing Page + centered Telegram Login Modal
  if (!currentUser) {
    return (
      <>
        {magicLinkError && (
          <div className="bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 px-4 py-3">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{magicLinkError}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMagicLinkError(null);
                    setShowAuthModal(true);
                  }}
                  className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold transition"
                >
                  {locale === Locale.RU
                    ? 'Войти снова'
                    : locale === Locale.EN
                      ? 'Sign in again'
                      : 'Qaytadan kirish'}
                </button>
                <button
                  type="button"
                  onClick={() => setMagicLinkError(null)}
                  className="p-1 text-red-500 hover:text-red-700 dark:hover:text-red-200"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        <Suspense fallback={<RouteFallback />}>
          <LandingPage
            locale={locale}
            onChangeLocale={handleChangeLocale}
            isDark={isDark}
            onToggleDarkMode={handleToggleDarkMode}
            onOpenLogin={(intent) => {
              pendingLoginIntentRef.current = intent ?? null;
              setShowAuthModal(true);
            }}
            featuredRecipes={featuredRecipes}
          />
        </Suspense>

        {showAuthModal && (
          <Suspense fallback={null}>
            <TelegramLoginModal
              isOpen={showAuthModal}
              onClose={() => setShowAuthModal(false)}
              locale={locale}
              onSuccess={(user) => handleAuthenticatedUser(user, { showWelcomeToast: true })}
            />
          </Suspense>
        )}
      </>
    );
  }

  // 3. Authenticated user -> Nutri Dashboard
  return (
    <div className="min-h-screen bg-brand-background text-stone-800 dark:text-stone-100 flex flex-col md:flex-row">
      {/* 5-item Navigation */}
      <Navigation
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        locale={locale}
        onLogout={currentUser ? () => setShowLogoutConfirm(true) : undefined}
      />

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <Header
          locale={locale}
          onChangeLocale={handleChangeLocale}
          isDark={isDark}
          onToggleDarkMode={handleToggleDarkMode}
          currentUser={currentUser}
          onOpenAuth={() => setShowAuthModal(true)}
          onGoToProfile={() => handleSelectTab('profile')}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkAllNotificationsRead={async () => {
            await api.markAllNotificationsRead();
            setUnreadCount(0);
          }}
          showDishSearch={activeTab === 'home' && !selectedRecipeId}
          dishSearchQuery={homeSearchQuery}
          onDishSearchChange={setHomeSearchQuery}
        />

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          <Suspense fallback={<RouteFallback />}>
          {/* If Recipe Detail is Open */}
          {selectedRecipeId && currentRecipeDetail ? (
            <RecipeDetailPage
              recipe={currentRecipeDetail}
              onBack={() => handleSelectTab(activeTab)}
              onStartCooking={handleStartCooking}
              onToggleFavorite={handleToggleFavorite}
              onRateRecipe={handleRateRecipe}
              onOpenReportModal={() => setShowReportModal(true)}
              onChangeServings={handleChangeServings}
              locale={locale}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <HomePage
                  onGoToSearch={() => handleSelectTab('search')}
                  onGoToSearchAndFind={() => {
                    handleSelectTab('search');
                    if (selectedIngredientIds.length > 0) {
                      handleFindRecipes(1);
                    }
                  }}
                  onSelectRecipe={(id) => handleSelectRecipe(id)}
                  onToggleFavorite={handleToggleFavorite}
                  recipes={featuredRecipesWithFav}
                  allIngredients={allIngredients}
                  popularIngredients={popularIngredients}
                  selectedIngredientIds={selectedIngredientIds}
                  onToggleIngredient={handleToggleIngredient}
                  favoriteIds={favoriteIdSet}
                  searchQuery={homeSearchQuery}
                  onSearchQueryChange={setHomeSearchQuery}
                  onDishSearchComplete={() => {
                    if (currentUser && currentUser.preferences?.historyEnabled !== false) {
                      api.getSearchHistory().then(setSearchHistory).catch(() => {});
                    }
                  }}
                  locale={locale}
                />
              )}

              {activeTab === 'search' && (
                <SearchPage
                  categories={categories}
                  popularIngredients={popularIngredients}
                  allIngredients={allIngredients}
                  selectedIngredientIds={selectedIngredientIds}
                  onToggleIngredient={handleToggleIngredient}
                  onClearAll={handleClearAllIngredients}
                  onFindRecipes={() => handleFindRecipes(1)}
                  onOpenSuggestionModal={() => setShowSuggestionModal(true)}
                  fullMatches={fullMatchesWithFav}
                  partialMatches={partialMatchesWithFav}
                  totalFullMatches={totalFullMatches}
                  totalPartialMatches={totalPartialMatches}
                  isLoading={isMatchingLoading}
                  onSelectRecipe={(id) => handleSelectRecipe(id)}
                  onToggleFavorite={handleToggleFavorite}
                  locale={locale}
                  matchTypeFilter={matchTypeFilter}
                  setMatchTypeFilter={(val) => {
                    setMatchTypeFilter(val);
                    scheduleDebouncedMatch({ matchType: val });
                  }}
                  cuisineFilter={cuisineFilter}
                  setCuisineFilter={(val) => {
                    setCuisineFilter(val);
                    scheduleDebouncedMatch({ cuisine: val });
                  }}
                  maxTimeFilter={maxTimeFilter}
                  setMaxTimeFilter={(val) => {
                    setMaxTimeFilter(val);
                    scheduleDebouncedMatch({ maxTimeMinutes: val });
                  }}
                  difficultyFilter={difficultyFilter}
                  setDifficultyFilter={(val) => {
                    setDifficultyFilter(val);
                    scheduleDebouncedMatch({ difficulty: val });
                  }}
                  sortBy={sortBy}
                  setSortBy={(val) => {
                    setSortBy(val);
                    scheduleDebouncedMatch({ sort: val });
                  }}
                  onLoadMore={() => handleFindRecipes(page + 1)}
                  hasMore={fullMatches.length + partialMatches.length < totalFullMatches + totalPartialMatches}
                  isAuthenticated={!!currentUser}
                  historyEnabled={currentUser?.preferences?.historyEnabled ?? true}
                  searchHistory={searchHistory}
                  onRerunHistory={handleRerunSearchHistory}
                  onDeleteHistoryItem={handleDeleteSearchHistoryItem}
                  onClearHistory={handleClearSearchHistory}
                  onEnableHistory={() => handleUpdateUserPreferences({ historyEnabled: true })}
                  onOpenAuth={() => setShowAuthModal(true)}
                  onApplyPresetIds={handleApplyIngredientPreset}
                />
              )}

              {activeTab === 'my-recipes' && (
                <MyRecipesPage
                  recipes={myRecipes}
                  deletedRecipes={deletedMyRecipes}
                  onOpenCreateWizard={() => {
                    if (!requireAuth()) {
                      return;
                    }
                    setEditingPrivateRecipe(null);
                    setShowWizardModal(true);
                  }}
                  onEditRecipe={(recipe) => {
                    setEditingPrivateRecipe(recipe);
                    setShowWizardModal(true);
                  }}
                  onDeleteRecipe={async (id) => {
                    await api.deleteMyRecipe(id);
                    const [updated, deleted] = await Promise.all([
                      api.getMyRecipes(),
                      api.getDeletedMyRecipes(),
                    ]);
                    setMyRecipes(updated);
                    setDeletedMyRecipes(deleted);
                  }}
                  onRestoreRecipe={async (id) => {
                    await api.restoreMyRecipe(id);
                    const [updated, deleted] = await Promise.all([
                      api.getMyRecipes(),
                      api.getDeletedMyRecipes(),
                    ]);
                    setMyRecipes(updated);
                    setDeletedMyRecipes(deleted);
                  }}
                  locale={locale}
                />
              )}

              {activeTab === 'favorites' && (
                <FavoritesPage
                  favorites={favorites}
                  onSelectRecipe={(id) => handleSelectRecipe(id)}
                  onRemoveFavorite={handleToggleFavorite}
                  onBrowseRecipes={() => handleSelectTab('home')}
                  locale={locale}
                />
              )}

              {activeTab === 'profile' && (
                <ProfilePage
                  user={currentUser}
                  onOpenAuth={() => setShowAuthModal(true)}
                  onLogout={() => setShowLogoutConfirm(true)}
                  onUpdatePreferences={handleUpdateUserPreferences}
                  locale={locale}
                  onChangeLocale={handleChangeLocale}
                  theme={theme}
                  onChangeTheme={handleChangeTheme}
                  activeSessions={activeSessions}
                  onRevokeSession={async (sessId) => {
                    await api.revokeSession(sessId);
                    setActiveSessions((prev) => prev.filter((s) => s.id !== sessId));
                  }}
                  onRevokeAllSessions={async () => {
                    await api.revokeAllOtherSessions();
                    const updatedSessions = await api.getSessions();
                    setActiveSessions(updatedSessions);
                  }}
                  onLinkIdentity={async (provider: AuthProvider, providerUserId: string, email?: string) => {
                    await api.linkIdentity(provider, providerUserId, email);
                    const refreshedMe = await api.getMe();
                    setCurrentUser(refreshedMe);
                  }}
                  onUnlinkIdentity={async (provider: AuthProvider) => {
                    await api.unlinkIdentity(provider);
                    const refreshedMe = await api.getMe();
                    setCurrentUser(refreshedMe);
                  }}
                  onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
                  onDeleteAccount={async () => {
                    await api.deleteAccount();
                    api.setToken(null);
                    setCurrentUser(null);
                    setFavorites([]);
                    setMyRecipes([]);
                    navigateToPath(buildRoutePath(locale, 'home', null, { authenticated: false }), {
                      replace: true,
                    });
                  }}
                />
              )}
            </>
          )}
          </Suspense>
        </main>
      </div>

      {/* Active Cooking Session Resume Banner */}
      {activeCookingSession &&
        activeCookingSession.status === CookingSessionStatus.ACTIVE &&
        !showCookingModal && (
          <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 max-w-sm w-[calc(100%-2rem)]">
            <div className="bg-stone-900 text-white rounded-2xl p-4 shadow-2xl border border-stone-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sage-700/30 border border-sage-500/40 text-sage-400 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-sage-400 font-bold">
                    Faol pishirish sessiyasi
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {activeCookingSession.recipeTitle || 'Retsept'} • {activeCookingSession.currentStep}-bosqich
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResumeCookingSession}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sage-600 hover:bg-sage-500 text-white text-xs font-bold transition"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Davom etish</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelCookingSession}
                  title="Sessiyani bekor qilish"
                  className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Modals */}
      <Suspense fallback={null}>
      {showCookingModal && (cookingRecipeDetail || currentRecipeDetail) && (cookingModalSession || activeCookingSession) && (
        <CookingModeModal
          recipe={(cookingRecipeDetail || currentRecipeDetail)!}
          session={(cookingModalSession || activeCookingSession)!}
          onClose={() => {
            setShowCookingModal(false);
            setCookingModalSession(null);
          }}
          onSessionUpdate={(updated) => {
            setCookingModalSession(updated);
            setActiveCookingSession(
              updated.status === CookingSessionStatus.ACTIVE ? updated : null,
            );
          }}
          onComplete={async () => {
            setActiveCookingSession(null);
            setCookingModalSession(null);
            setCookingRecipeDetail(null);
            setShowCookingModal(false);
            if (currentRecipeDetail) {
              await handleSelectRecipe(currentRecipeDetail.id);
            }
          }}
          locale={locale}
        />
      )}

      {showWizardModal && (
        <RecipeWizardModal
          initialRecipe={editingPrivateRecipe}
          onClose={() => setShowWizardModal(false)}
          onSaved={async () => {
            const updated = await api.getMyRecipes();
            setMyRecipes(updated);
          }}
          locale={locale}
        />
      )}

      {showReportModal && currentRecipeDetail && (
        <ErrorReportModal
          recipeId={currentRecipeDetail.id}
          recipeTitle={
            locale === Locale.RU
              ? currentRecipeDetail.titleRu
              : locale === Locale.EN
              ? currentRecipeDetail.titleEn
              : currentRecipeDetail.titleUz
          }
          onClose={() => setShowReportModal(false)}
          locale={locale}
        />
      )}

      {showSuggestionModal && (
        <SuggestionModal onClose={() => setShowSuggestionModal(false)} locale={locale} />
      )}

      {showAuthModal && (
        <TelegramLoginModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          locale={locale}
          onSuccess={(user) => handleAuthenticatedUser(user)}
        />
      )}
      </Suspense>

      {/* Apple Liquid Glass Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !isLoggingOut && setShowLogoutConfirm(false)}
        >
          <div
            className="liquid-glass-strong rounded-[28px] max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3
                  className="text-base font-bold tracking-tight"
                  style={{ color: 'var(--lg-ink-primary)' }}
                >
                  {locale === Locale.UZ
                    ? 'Hisobdan chiqish'
                    : locale === Locale.RU
                    ? 'Выход из аккаунта'
                    : 'Sign out'}
                </h3>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: 'var(--lg-ink-muted)' }}
                >
                  {currentUser?.displayName}
                </p>
              </div>
            </div>

            <p
              className="text-xs sm:text-[13px] leading-relaxed"
              style={{ color: 'var(--lg-ink-secondary)' }}
            >
              {locale === Locale.UZ
                ? 'Hisobingizdan aniq chiqmoqchimisiz? Keyinroq Telegram orqali yana bir bosishda kirishingiz mumkin.'
                : locale === Locale.RU
                ? 'Вы уверены, что хотите выйти из аккаунта? Вы сможете снова войти через Telegram в один клик.'
                : 'Are you sure you want to sign out? You can sign back in anytime via Telegram in one click.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setShowLogoutConfirm(false)}
                className="btn-liquid-frosted rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {locale === Locale.UZ
                  ? 'Bekor qilish'
                  : locale === Locale.RU
                  ? 'Отмена'
                  : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={async () => {
                  try {
                    setIsLoggingOut(true);
                    await handleLogout();
                    setShowLogoutConfirm(false);
                  } finally {
                    setIsLoggingOut(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 disabled:opacity-50 text-white font-bold text-xs shadow-md transition active:scale-95"
              >
                {isLoggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>
                  {locale === Locale.UZ
                    ? 'Ha, chiqish'
                    : locale === Locale.RU
                    ? 'Да, выйти'
                    : 'Yes, sign out'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
