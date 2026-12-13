import {
  AdminMetricsDto,
  AdminRole,
  AdminUserDto,
  ErrorReportStatus,
  RecipeStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';

function resolveApiOrigin(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return 'http://localhost:4000/api/v1';
  return raw.endsWith('/api/v1') ? raw : `${raw}/api/v1`;
}

const API_ORIGIN = resolveApiOrigin();
const API_BASE = `${API_ORIGIN}/admin`;
const TOKEN_KEY = 'rf_admin_token';
const ADMIN_USER_KEY = 'rf_admin_user';

class AdminApiClient {
  private token: string | null = null;
  private onUnauthorizedCallback: (() => void) | null = null;

  constructor() {
    this.token = localStorage.getItem(TOKEN_KEY);
  }

  onUnauthorized(cb: (() => void) | null) {
    this.onUnauthorizedCallback = cb;
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  getToken(): string | null {
    return this.token;
  }

  setStoredAdmin(admin: AdminUserDto | null) {
    if (admin) {
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(admin));
    } else {
      localStorage.removeItem(ADMIN_USER_KEY);
    }
  }

  getStoredAdmin(): AdminUserDto | null {
    try {
      const raw = localStorage.getItem(ADMIN_USER_KEY);
      return raw ? (JSON.parse(raw) as AdminUserDto) : null;
    } catch {
      return null;
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers || {});
    headers.set('Content-Type', 'application/json');

    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (res.status === 401 && !endpoint.startsWith('/auth/login')) {
      this.logout();
      this.onUnauthorizedCallback?.();
    }

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        errorMsg = errJson.message || errorMsg;
      } catch {}
      throw new Error(Array.isArray(errorMsg) ? errorMsg.join(', ') : errorMsg);
    }

    return res.json();
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ accessToken: string; admin: AdminUserDto }> {
    const res = await this.request<{ accessToken: string; admin: AdminUserDto }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.accessToken);
    this.setStoredAdmin(res.admin);
    return res;
  }

  async getMe(): Promise<AdminUserDto> {
    const admin = await this.request<AdminUserDto>('/auth/me');
    this.setStoredAdmin(admin);
    return admin;
  }

  async forgotPassword(email: string): Promise<{ success: boolean; token?: string }> {
    return this.request<{ success: boolean; token?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  }

  logout() {
    this.setToken(null);
    this.setStoredAdmin(null);
  }

  async getDashboard(): Promise<AdminMetricsDto> {
    return this.request<AdminMetricsDto>('/dashboard');
  }

  async listRecipes(status?: RecipeStatus, search?: string): Promise<any[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return this.request<any[]>(`/recipes?${params.toString()}`);
  }

  async createRecipe(data: any): Promise<any> {
    return this.request('/recipes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRecipe(id: string, data: any): Promise<any> {
    return this.request(`/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteRecipe(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/recipes/${id}`, { method: 'DELETE' });
  }

  async publishRecipe(id: string): Promise<any> {
    return this.request(`/recipes/${id}/publish`, { method: 'POST' });
  }

  async archiveRecipe(id: string): Promise<any> {
    return this.request(`/recipes/${id}/archive`, { method: 'POST' });
  }

  async listIngredients(): Promise<any[]> {
    return this.request<any[]>('/ingredients');
  }

  async createIngredient(data: any): Promise<any> {
    return this.request('/ingredients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async listSuggestions(status?: SuggestionStatus): Promise<any[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    return this.request<any[]>(`/suggestions?${params.toString()}`);
  }

  async moderateSuggestion(
    id: string,
    action: SuggestionStatus,
    targetIngredientId?: string,
    adminNotes?: string,
  ): Promise<any> {
    return this.request(`/suggestions/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ action, targetIngredientId, adminNotes }),
    });
  }

  async listReports(status?: ErrorReportStatus): Promise<any[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    return this.request<any[]>(`/reports?${params.toString()}`);
  }

  async updateReport(id: string, status: ErrorReportStatus, adminNotes?: string): Promise<any> {
    return this.request(`/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNotes }),
    });
  }

  async importDataset(format: 'JSON' | 'CSV', fileName: string, data: any): Promise<any> {
    return this.request('/imports', {
      method: 'POST',
      body: JSON.stringify({ format, fileName, data }),
    });
  }

  async getAuditLogs(): Promise<any[]> {
    return this.request<any[]>('/audit-logs');
  }

  async listUsers(status?: string, search?: string): Promise<any[]> {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.set('status', status);
    if (search) params.set('search', search);
    const query = params.toString();
    return this.request<any[]>(query ? `/users?${query}` : '/users');
  }

  async getUserDetails(id: string): Promise<any> {
    return this.request<any>(`/users/${id}`);
  }

  async updateUserStatus(id: string, status: 'ACTIVE' | 'DEACTIVATED'): Promise<any> {
    return this.request(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async listAdmins(): Promise<any[]> {
    return this.request<any[]>('/admins');
  }

  async createAdmin(data: {
    email: string;
    displayName: string;
    password: string;
    role: AdminRole;
  }): Promise<any> {
    return this.request('/admins', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAdmin(
    id: string,
    data: { displayName?: string; role?: AdminRole },
  ): Promise<any> {
    return this.request(`/admins/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteAdmin(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/admins/${id}`, { method: 'DELETE' });
  }

  async listTranslations(
    filter: 'ALL' | 'NEEDS_REVIEW' | 'COMPLETE' | 'REPORTED' = 'NEEDS_REVIEW',
    locale: 'ALL' | 'UZ' | 'RU' | 'EN' = 'ALL',
    search?: string,
  ): Promise<{
    summary: { total: number; needsReview: number; complete: number; reported: number };
    items: any[];
  }> {
    const params = new URLSearchParams();
    params.set('filter', filter);
    params.set('locale', locale);
    if (search?.trim()) params.set('search', search.trim());
    return this.request(`/translations?${params.toString()}`);
  }

  async updateRecipeTranslations(
    recipeId: string,
    data: {
      titleUz: string;
      titleRu: string;
      titleEn: string;
      descriptionUz?: string | null;
      descriptionRu?: string | null;
      descriptionEn?: string | null;
      steps?: Array<{
        id: string;
        instructionUz: string;
        instructionRu: string;
        instructionEn: string;
      }>;
      resolveTranslationReports?: boolean;
    },
  ): Promise<{ success: boolean; recipeId: string }> {
    return this.request(`/translations/${recipeId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async uploadImage(
    file: File,
  ): Promise<{ url: string; filename: string; size: number; mimeType: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const res = await fetch(`${API_ORIGIN}/uploads/admin/image`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (res.status === 401) {
      this.logout();
      this.onUnauthorizedCallback?.();
    }

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        errorMsg = Array.isArray(errJson.message)
          ? errJson.message.join(', ')
          : errJson.message || errorMsg;
      } catch {}
      throw new Error(errorMsg);
    }

    return res.json();
  }
}

export const adminApi = new AdminApiClient();
