import {
  AuthProvider,
  AuthTokensDto,
  CookingSessionDto,
  CuisineType,
  DetectIngredientsResponseDto,
  Difficulty,
  IngredientCategoryDto,
  IngredientDto,
  NotificationDto,
  PrivateRecipeDto,
  PrivateRecipeInputDto,
  RecipeCardDto,
  RecipeDetailDto,
  RecipeMatchRequestDto,
  RecipeMatchResponseDto,
  UserDto,
  SignUpDto,
  SignInDto,
} from '@recipe-finder/contracts';

export interface SearchHistoryItem {
  id: string;
  ingredientIds: string[];
  filters?: {
    matchType?: 'ALL' | 'FULL' | 'PARTIAL';
    cuisine?: 'ALL' | CuisineType;
    maxTimeMinutes?: number;
    difficulty?: Difficulty;
  } | null;
  queryText?: string | null;
  createdAt: string;
}

function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return 'http://localhost:4000/api/v1';
  return raw.endsWith('/api/v1') ? raw : `${raw}/api/v1`;
}

const API_BASE = resolveApiBase();

class ApiClient {
  private token: string | null = null;
  private refreshPromise: Promise<string | null> | null = null;
  private onUnauthorizedCallback: (() => void) | null = null;

  private static readonly SKIP_REFRESH_PATHS = new Set([
    '/auth/refresh',
    '/auth/sign-in',
    '/auth/login',
    '/auth/sign-up',
    '/auth/register',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/google',
    '/auth/google/status',
    '/auth/telegram',
    '/auth/telegram/bot/init',
    '/auth/telegram/bot/poll',
    '/auth/telegram/bot/status',
    '/auth/telegram/bot/session-status',
    '/auth/telegram/bot/verify-code',
    '/auth/telegram/bot/verify-link',
    '/auth/logout',
  ]);

  constructor() {
    this.token = localStorage.getItem('rf_access_token');
  }

  onUnauthorized(cb: (() => void) | null) {
    this.onUnauthorizedCallback = cb;
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('rf_access_token', token);
    } else {
      localStorage.removeItem('rf_access_token');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private shouldSkipRefresh(endpoint: string): boolean {
    const path = endpoint.split('?')[0];
    return ApiClient.SKIP_REFRESH_PATHS.has(path);
  }

  /**
   * Single-flight access token refresh using the HttpOnly refresh_token cookie.
   * Deduplicates concurrent 401 refreshes so refresh-token rotation never triggers false replay detection.
   */
  async refreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!res.ok) {
          this.setToken(null);
          this.onUnauthorizedCallback?.();
          return null;
        }

        const data: AuthTokensDto = await res.json();
        if (!data?.accessToken) {
          this.setToken(null);
          this.onUnauthorizedCallback?.();
          return null;
        }

        this.setToken(data.accessToken);
        return data.accessToken;
      } catch {
        this.setToken(null);
        this.onUnauthorizedCallback?.();
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    isRetry = false,
  ): Promise<T> {
    const headers = new Headers(options.headers || {});
    headers.set('Content-Type', 'application/json');

    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        credentials: 'include',
        headers,
      });
    } catch {
      throw new Error(
        `API serverga ulanib bo'lmadi (${API_BASE}). Backend server ishlayotganini tekshiring.`,
      );
    }

    if (res.status === 401 && !isRetry && !this.shouldSkipRefresh(endpoint)) {
      const newToken = await this.refreshAccessToken();
      if (newToken) {
        return this.request<T>(endpoint, options, true);
      }
    }

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (Array.isArray(errJson.message)) {
          errorMsg = errJson.message.join(', ');
        } else if (errJson.message) {
          errorMsg = errJson.message;
        }
      } catch {}
      throw new Error(errorMsg);
    }

    return res.json();
  }

  // Auth
  async signUp(dto: SignUpDto): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/sign-up', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    this.setToken(res.accessToken);
    return res;
  }

  async signIn(dto: SignInDto): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/sign-in', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    this.setToken(res.accessToken);
    return res;
  }

  async forgotPassword(email: string): Promise<{ success: boolean; token?: string }> {
    return this.request<{ success: boolean; token?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(
    token: string,
    newPassword: string,
    confirmPassword?: string,
  ): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword, confirmPassword }),
    });
  }

  async getGoogleStatus(): Promise<{ configured: boolean; clientId: string | null }> {
    return this.request<{ configured: boolean; clientId: string | null }>('/auth/google/status');
  }

  async loginGoogle(idToken: string): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    this.setToken(res.accessToken);
    return res;
  }

  async loginTelegram(data: any): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/telegram', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    this.setToken(res.accessToken);
    return res;
  }

  async getTelegramBotStatus(): Promise<{ configured: boolean; botUsername: string | null }> {
    return this.request<{ configured: boolean; botUsername: string | null }>(
      '/auth/telegram/bot/status',
    );
  }

  async initTelegramBotAuth(): Promise<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresInSeconds: number;
  }> {
    return this.request('/auth/telegram/bot/init', {
      method: 'POST',
    });
  }

  async getTelegramBotSessionStatus(code: string): Promise<{
    status: 'PENDING' | 'AWAITING_PHONE' | 'APPROVED' | 'CONSUMED' | 'EXPIRED';
    phoneNumberMasked?: string;
    quickLoginApproved?: boolean;
  }> {
    return this.request('/auth/telegram/bot/session-status', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  }

  async verifyTelegramBotCode(
    otpCode: string,
    sessionCode?: string,
  ): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/telegram/bot/verify-code', {
      method: 'POST',
      body: JSON.stringify({
        otpCode,
        ...(sessionCode ? { sessionCode } : {}),
      }),
    });
    if (res.accessToken) {
      this.setToken(res.accessToken);
    }
    return res;
  }

  async verifyTelegramMagicLink(token: string): Promise<AuthTokensDto> {
    const res = await this.request<AuthTokensDto>('/auth/telegram/bot/verify-link', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    if (res.accessToken) {
      this.setToken(res.accessToken);
    }
    return res;
  }

  async pollTelegramBotAuth(code: string): Promise<{
    status: 'PENDING' | 'EXPIRED' | 'APPROVED';
    accessToken?: string;
    refreshToken?: string;
    user?: UserDto;
  }> {
    const res = await this.request<{
      status: 'PENDING' | 'EXPIRED' | 'APPROVED';
      accessToken?: string;
      refreshToken?: string;
      user?: UserDto;
    }>('/auth/telegram/bot/poll', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    if (res.status === 'APPROVED' && res.accessToken) {
      this.setToken(res.accessToken);
    }
    return res;
  }

  async initTelegramBotLink(): Promise<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresInSeconds: number;
  }> {
    return this.request('/auth/identities/telegram/bot/init', {
      method: 'POST',
    });
  }

  async pollTelegramBotLink(code: string): Promise<{
    status: 'PENDING' | 'EXPIRED' | 'APPROVED' | 'CONFLICT';
    user?: UserDto;
    telegramLabel?: string;
    botUsername?: string | null;
    botUrl?: string | null;
    conflictAccount?: {
      displayName: string;
      isTelegramOnly: boolean;
    };
  }> {
    return this.request('/auth/identities/telegram/bot/poll', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  }

  async logout(): Promise<void> {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore expired/revoked access token errors on logout so client state always clears cleanly
    } finally {
      this.setToken(null);
    }
  }

  async getMe(): Promise<UserDto> {
    return this.request<UserDto>('/auth/me');
  }

  async updatePreferences(prefs: any): Promise<any> {
    return this.request('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    });
  }

  async updateAvatar(avatarUrl: string): Promise<UserDto> {
    return this.request<UserDto>('/auth/avatar', {
      method: 'PATCH',
      body: JSON.stringify({ avatarUrl }),
    });
  }

  async getSessions(): Promise<any[]> {
    return this.request('/auth/sessions');
  }

  async revokeSession(sessionId: string): Promise<void> {
    return this.request(`/auth/sessions/${sessionId}`, { method: 'DELETE' });
  }

  async revokeAllOtherSessions(): Promise<{ success: boolean }> {
    return this.request('/auth/sessions', { method: 'DELETE' });
  }

  async linkIdentity(
    provider: AuthProvider,
    providerUserId: string,
    email?: string,
  ): Promise<{ success: boolean }> {
    return this.request('/auth/identities/link', {
      method: 'POST',
      body: JSON.stringify({ provider, providerUserId, email }),
    });
  }

  async unlinkIdentity(provider: AuthProvider): Promise<{ success: boolean }> {
    return this.request(`/auth/identities/${provider}`, { method: 'DELETE' });
  }

  async deleteAccount(): Promise<void> {
    await this.request('/auth/delete-account', { method: 'POST' });
    this.setToken(null);
  }

  // Ingredients
  async getCategories(): Promise<IngredientCategoryDto[]> {
    return this.request<IngredientCategoryDto[]>('/ingredients/categories');
  }

  async getPopularIngredients(): Promise<IngredientDto[]> {
    return this.request<IngredientDto[]>('/ingredients/popular');
  }

  async searchIngredients(query?: string, categoryId?: string): Promise<IngredientDto[]> {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (categoryId) params.set('category', categoryId);
    return this.request<IngredientDto[]>(`/ingredients?${params.toString()}`);
  }

  async submitIngredientSuggestion(suggestedName: string, categoryGuess?: string, notes?: string): Promise<any> {
    return this.request('/ingredients/suggestions', {
      method: 'POST',
      body: JSON.stringify({ suggestedName, categoryGuess, notes }),
    });
  }

  // Recipes & Matching
  async matchRecipes(dto: RecipeMatchRequestDto): Promise<RecipeMatchResponseDto> {
    return this.request<RecipeMatchResponseDto>('/recipes/match', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async getFeaturedRecipes(): Promise<RecipeCardDto[]> {
    return this.request<RecipeCardDto[]>('/recipes?limit=8');
  }

  async listRecipesByCuisine(
    cuisine: CuisineType,
    limit = 10,
    offset = 0,
  ): Promise<RecipeCardDto[]> {
    const params = new URLSearchParams();
    params.set('cuisine', cuisine);
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    return this.request<RecipeCardDto[]>(`/recipes?${params.toString()}`);
  }

  async searchRecipesByName(q: string, limit = 24): Promise<RecipeCardDto[]> {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    params.set('limit', String(limit));
    return this.request<RecipeCardDto[]>(`/recipes?${params.toString()}`);
  }

  async getRecipe(slugOrId: string, servings?: number): Promise<RecipeDetailDto> {
    const url = servings ? `/recipes/${slugOrId}?servings=${servings}` : `/recipes/${slugOrId}`;
    return this.request<RecipeDetailDto>(url);
  }

  // Favorites & Ratings
  async getFavorites(): Promise<RecipeCardDto[]> {
    return this.request<RecipeCardDto[]>('/favorites');
  }

  async addFavorite(recipeId: string): Promise<void> {
    return this.request(`/favorites/${recipeId}`, { method: 'POST' });
  }

  async removeFavorite(recipeId: string): Promise<void> {
    return this.request(`/favorites/${recipeId}`, { method: 'DELETE' });
  }

  async rateRecipe(recipeId: string, rating: number): Promise<{ averageRating: number; ratingCount: number }> {
    return this.request(`/recipes/${recipeId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    });
  }

  // Cooking Sessions
  async startCookingSession(recipeId: string, servings?: number): Promise<CookingSessionDto> {
    return this.request<CookingSessionDto>('/cooking-sessions', {
      method: 'POST',
      body: JSON.stringify({ recipeId, servings }),
    });
  }

  async getActiveCookingSession(): Promise<CookingSessionDto | null> {
    return this.request<CookingSessionDto | null>('/cooking-sessions/active');
  }

  async updateCookingProgress(sessionId: string, currentStep: number, completedSteps: number[]): Promise<CookingSessionDto> {
    return this.request<CookingSessionDto>(`/cooking-sessions/${sessionId}/progress`, {
      method: 'PATCH',
      body: JSON.stringify({ currentStep, completedSteps }),
    });
  }

  async syncCookingTimer(sessionId: string, action: 'start' | 'pause' | 'reset' | 'adjust', durationSeconds?: number, remainingSeconds?: number): Promise<CookingSessionDto> {
    return this.request<CookingSessionDto>(`/cooking-sessions/${sessionId}/timer`, {
      method: 'POST',
      body: JSON.stringify({ action, durationSeconds, remainingSeconds }),
    });
  }

  async completeCookingSession(sessionId: string): Promise<CookingSessionDto> {
    return this.request<CookingSessionDto>(`/cooking-sessions/${sessionId}/complete`, {
      method: 'POST',
    });
  }

  async cancelCookingSession(sessionId: string): Promise<CookingSessionDto> {
    return this.request<CookingSessionDto>(`/cooking-sessions/${sessionId}/cancel`, {
      method: 'POST',
    });
  }

  // My Recipes
  async getMyRecipes(status?: string, search?: string): Promise<PrivateRecipeDto[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return this.request<PrivateRecipeDto[]>(`/my-recipes?${params.toString()}`);
  }

  async getMyRecipe(id: string): Promise<PrivateRecipeDto> {
    return this.request<PrivateRecipeDto>(`/my-recipes/${id}`);
  }

  async createMyRecipe(dto: PrivateRecipeInputDto): Promise<PrivateRecipeDto> {
    return this.request<PrivateRecipeDto>('/my-recipes', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async updateMyRecipe(id: string, dto: PrivateRecipeInputDto): Promise<PrivateRecipeDto> {
    return this.request<PrivateRecipeDto>(`/my-recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  }

  async deleteMyRecipe(id: string): Promise<void> {
    return this.request(`/my-recipes/${id}`, { method: 'DELETE' });
  }

  async getDeletedMyRecipes(): Promise<(PrivateRecipeDto & { deletedAt: string })[]> {
    return this.request<(PrivateRecipeDto & { deletedAt: string })[]>('/my-recipes/deleted');
  }

  async restoreMyRecipe(id: string): Promise<{ success: boolean }> {
    return this.request(`/my-recipes/${id}/restore`, { method: 'POST' });
  }

  // Uploads
  async uploadImage(
    file: File,
    isRetry = false,
  ): Promise<{ url: string; filename: string; size: number; mimeType: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const res = await fetch(`${API_BASE}/uploads/image`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData,
    });

    if (res.status === 401 && !isRetry) {
      const newToken = await this.refreshAccessToken();
      if (newToken) {
        return this.uploadImage(file, true);
      }
    }

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (Array.isArray(errJson.message)) {
          errorMsg = errJson.message.join(', ');
        } else if (errJson.message) {
          errorMsg = errJson.message;
        }
      } catch {}
      throw new Error(errorMsg);
    }

    return res.json();
  }

  // YOLO Vision Ingredient Detection
  async detectIngredientsFromImage(file: File): Promise<DetectIngredientsResponseDto> {
    const formData = new FormData();
    formData.append('image', file);

    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const res = await fetch(`${API_BASE}/ingredients/detect-image`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData,
    });

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (Array.isArray(errJson.message)) {
          errorMsg = errJson.message.join(', ');
        } else if (errJson.message) {
          errorMsg = errJson.message;
        }
      } catch {}
      throw new Error(errorMsg);
    }

    return res.json();
  }
  async submitErrorReport(recipeId?: string, category?: string, description?: string): Promise<void> {
    return this.request('/error-reports', {
      method: 'POST',
      body: JSON.stringify({ recipeId, category, description }),
    });
  }

  // Search History
  async getSearchHistory(): Promise<SearchHistoryItem[]> {
    return this.request<SearchHistoryItem[]>('/search-history');
  }

  async deleteSearchHistoryItem(id: string): Promise<void> {
    return this.request(`/search-history/${id}`, { method: 'DELETE' });
  }

  async clearSearchHistory(): Promise<void> {
    return this.request('/search-history', { method: 'DELETE' });
  }

  // Notifications
  async getNotifications(): Promise<{ unreadCount: number; items: NotificationDto[] }> {
    return this.request('/notifications');
  }

  async markAllNotificationsRead(): Promise<void> {
    return this.request('/notifications/mark-all-read', { method: 'POST' });
  }
}

export const api = new ApiClient();
