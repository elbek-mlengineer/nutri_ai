import {
  AdminMetricsDto,
  AdminUserDto,
  ErrorReportStatus,
  RecipeStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';

const API_BASE = 'http://localhost:4000/api/v1/admin';

class AdminApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('rf_admin_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('rf_admin_token', token);
    } else {
      localStorage.removeItem('rf_admin_token');
    }
  }

  getToken(): string | null {
    return this.token;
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

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}`;
      try {
        const errJson = await res.json();
        errorMsg = errJson.message || errorMsg;
      } catch {}
      throw new Error(errorMsg);
    }

    return res.json();
  }

  async login(email: string, password: string): Promise<{ accessToken: string; admin: AdminUserDto }> {
    const res = await this.request<{ accessToken: string; admin: AdminUserDto }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.accessToken);
    return res;
  }

  logout() {
    this.setToken(null);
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

  async updateUserStatus(id: string, status: 'ACTIVE' | 'DEACTIVATED'): Promise<any> {
    return this.request(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }
}

export const adminApi = new AdminApiClient();
