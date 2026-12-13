import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  Heart,
  Star,
  Flame,
  BookMarked,
  X,
  UserCheck,
  UserX,
  Mail,
  Calendar,
  Shield,
  Smartphone,
  Globe,
  Sun,
  Bell,
  History,
  Sparkles,
  AlertTriangle,
  Link2,
  Lock,
  Loader2,
  Clock,
} from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { useToast } from '../components/ToastProvider.js';

export type UserStatusFilter = 'ALL' | 'ACTIVE' | 'DEACTIVATED' | 'DELETED';

export interface AdminUserListItem {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl?: string | null;
  status: 'ACTIVE' | 'DEACTIVATED' | 'DELETED';
  createdAt: string;
  _count?: {
    favorites: number;
    ratings: number;
    cookingSessions: number;
    privateRecipes: number;
  };
}

interface AdminUserDetail extends AdminUserListItem {
  hasPassword: boolean;
  updatedAt: string;
  deletedAt: string | null;
  preferences?: {
    language: string;
    theme: string;
    historyEnabled: boolean;
    notifySuggestions: boolean;
    notifyReports: boolean;
    notifySecurity: boolean;
    updatedAt: string;
  } | null;
  identities: Array<{
    id: string;
    provider: string;
    providerUserId: string;
    providerEmail: string | null;
    createdAt: string;
  }>;
  sessions: Array<{
    id: string;
    ipAddress: string;
    deviceInfo: string;
    userAgent: string;
    lastActivityAt: string;
    expiresAt: string;
    revokedAt: string | null;
    createdAt: string;
  }>;
  favorites: Array<{
    id: string;
    createdAt: string;
    recipe: { id: string; titleUz: string; titleEn: string; cuisine: string };
  }>;
  ratings: Array<{
    id: string;
    rating: number;
    updatedAt: string;
    recipe: { id: string; titleUz: string; titleEn: string };
  }>;
  privateRecipes: Array<{
    id: string;
    title: string;
    status: string;
    servings: number;
    deletedAt: string | null;
    createdAt: string;
    updatedAt: string;
    _count: { ingredients: number; steps: number };
  }>;
  cookingSessions: Array<{
    id: string;
    status: string;
    currentStep: number;
    servings: number;
    lastActivityAt: string;
    completedAt: string | null;
    createdAt: string;
    recipe: { id: string; titleUz: string };
  }>;
  searchHistories: Array<{
    id: string;
    queryText: string | null;
    ingredientIds: string[];
    filters: any;
    createdAt: string;
  }>;
  suggestions: Array<{
    id: string;
    suggestedName: string;
    categoryGuess: string | null;
    status: string;
    adminNotes: string | null;
    createdAt: string;
  }>;
  errorReports: Array<{
    id: string;
    category: string;
    description: string;
    status: string;
    adminNotes: string | null;
    createdAt: string;
    recipe: { id: string; titleUz: string } | null;
  }>;
  notifications: Array<{
    id: string;
    category: string;
    titleUz: string;
    bodyUz: string;
    isRead: boolean;
    createdAt: string;
  }>;
  _count: {
    favorites: number;
    ratings: number;
    cookingSessions: number;
    privateRecipes: number;
    sessions: number;
    identities: number;
    searchHistories: number;
    suggestions: number;
    errorReports: number;
    notifications: number;
  };
}

type DetailTab = 'overview' | 'sessions' | 'activity' | 'history';

interface AdminUsersPageProps {
  initialStatusFilter?: UserStatusFilter;
}

const STATUS_LABELS: Record<AdminUserListItem['status'], string> = {
  ACTIVE: 'Faol',
  DEACTIVATED: 'Nofaol',
  DELETED: "O'chirilgan",
};

export const AdminUsersPage: React.FC<AdminUsersPageProps> = ({
  initialStatusFilter = 'ALL',
}) => {
  const toast = useToast();
  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>(initialStatusFilter);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(null);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await adminApi.listUsers();
      setUsers(res);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Foydalanuvchilar ro'yxatini yuklab bo'lmadi");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openUserDetails = async (user: AdminUserListItem) => {
    setSelectedUser(user);
    setUserDetail(null);
    setDetailError(null);
    setDetailTab('overview');
    setIsDetailLoading(true);
    try {
      const full = await adminApi.getUserDetails(user.id);
      setUserDetail(full);
    } catch (err: any) {
      setDetailError(err.message || "Foydalanuvchi ma'lumotlarini yuklab bo'lmadi");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const closeUserDetails = () => {
    setSelectedUser(null);
    setUserDetail(null);
    setDetailError(null);
  };

  const counts = useMemo(() => {
    return {
      ALL: users.length,
      ACTIVE: users.filter((u) => u.status === 'ACTIVE').length,
      DEACTIVATED: users.filter((u) => u.status === 'DEACTIVATED').length,
      DELETED: users.filter((u) => u.status === 'DELETED').length,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, statusFilter, search]);

  const handleToggleStatus = async (user: AdminUserListItem) => {
    if (user.status === 'DELETED') return;
    const nextStatus = user.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE';
    try {
      setUpdatingId(user.id);
      const updated = await adminApi.updateUserStatus(user.id, nextStatus);
      setUsers((prev) => prev.map((item) => (item.id === user.id ? updated : item)));
      if (selectedUser?.id === user.id) {
        setSelectedUser(updated);
      }
      if (userDetail?.id === user.id) {
        setUserDetail((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      }
      toast.success(
        nextStatus === 'ACTIVE'
          ? 'Foydalanuvchi faollashtirildi'
          : 'Foydalanuvchi vaqtincha bloklandi',
      );
    } catch (err: any) {
      toast.error(err.message || "Foydalanuvchi holatini yangilab bo'lmadi");
    } finally {
      setUpdatingId(null);
    }
  };

  const getSessionStatus = (s: AdminUserDetail['sessions'][number]) => {
    if (s.revokedAt) {
      return {
        label: 'Tugatilgan',
        cls: 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-400',
      };
    }
    if (new Date(s.expiresAt).getTime() < Date.now()) {
      return {
        label: "Muddati o'tgan",
        cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
      };
    }
    return {
      label: 'Faol',
      cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Foydalanuvchilar Boshqaruvi
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Ro'yxatdan o'tgan foydalanuvchilar, ularning holati va tizimdagi faolligi
          </p>
        </div>

        <button
          onClick={fetchUsers}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800">
        <div className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
          {(
            [
              { id: 'ALL', label: 'Barchasi', activeClass: 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs' },
              { id: 'ACTIVE', label: 'Faol', activeClass: 'bg-white dark:bg-stone-700 text-emerald-600 dark:text-emerald-400 shadow-xs' },
              { id: 'DEACTIVATED', label: 'Nofaol', activeClass: 'bg-white dark:bg-stone-700 text-amber-600 dark:text-amber-400 shadow-xs' },
              { id: 'DELETED', label: "O'chirilgan", activeClass: 'bg-white dark:bg-stone-700 text-red-600 dark:text-red-400 shadow-xs' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                statusFilter === tab.id ? tab.activeClass : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-stone-200/70 dark:bg-stone-900/70 text-stone-700 dark:text-stone-300">
                {counts[tab.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Ism yoki email bo'yicha qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white placeholder:text-stone-400 text-xs outline-none w-full sm:w-64 focus:ring-2 focus:ring-sage-600"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 font-medium">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="py-16 text-center text-stone-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sage-700 mb-2" />
            <p className="text-xs">Foydalanuvchilar yuklanmoqda...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-14 text-center text-stone-400">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs">Ushbu filtr bo'yicha foydalanuvchilar topilmadi.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 dark:bg-stone-800/80 border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Foydalanuvchi</th>
                  <th className="px-4 py-3">Holati</th>
                  <th className="px-4 py-3">Faollik</th>
                  <th className="px-4 py-3">Ro'yxatdan o'tgan</th>
                  <th className="px-4 py-3 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredUsers.map((u) => {
                  const initials = (u.displayName || 'U').slice(0, 2).toUpperCase();
                  return (
                    <tr
                      key={u.id}
                      onClick={() => openUserDetails(u)}
                      className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.displayName}
                              className="w-9 h-9 rounded-xl object-cover shrink-0 border border-stone-200 dark:border-stone-700"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-sage-50 dark:bg-sage-950/60 text-sage-700 dark:text-sage-400 font-bold flex items-center justify-center shrink-0 border border-sage-100 dark:border-sage-800">
                              {initials}
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-stone-900 dark:text-white">{u.displayName}</p>
                            <p className="text-[11px] text-stone-400">
                              {u.email || 'Email kiritilmagan'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : u.status === 'DEACTIVATED'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                          }`}
                        >
                          {STATUS_LABELS[u.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-600 dark:text-stone-300">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800" title="Sevimli retseptlar">
                            <Heart className="w-3 h-3 text-rose-500" />
                            {u._count?.favorites ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800" title="Baholar">
                            <Star className="w-3 h-3 text-amber-500" />
                            {u._count?.ratings ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800" title="Pishirish sessiyalari">
                            <Flame className="w-3 h-3 text-orange-500" />
                            {u._count?.cookingSessions ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800" title="Shaxsiy retseptlar">
                            <BookMarked className="w-3 h-3 text-sage-700 dark:text-sage-400" />
                            {u._count?.privateRecipes ?? 0}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-stone-500 dark:text-stone-400 text-[11px]">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openUserDetails(u)}
                            className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 font-semibold text-[11px] transition"
                          >
                            Batafsil
                          </button>
                          {u.status !== 'DELETED' && (
                            <button
                              type="button"
                              disabled={updatingId === u.id}
                              onClick={() => handleToggleStatus(u)}
                              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition disabled:opacity-50 ${
                                u.status === 'ACTIVE'
                                  ? 'border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              {updatingId === u.id
                                ? '...'
                                : u.status === 'ACTIVE'
                                ? 'Faolsizlantirish'
                                : 'Faollashtirish'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full User Detail Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeUserDetails}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3.5">
                {selectedUser.avatarUrl ? (
                  <img
                    src={selectedUser.avatarUrl}
                    alt={selectedUser.displayName}
                    className="w-12 h-12 rounded-2xl object-cover border border-stone-200 dark:border-stone-700"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-sage-50 dark:bg-sage-950/60 text-sage-700 dark:text-sage-400 font-extrabold text-base flex items-center justify-center border border-sage-100 dark:border-sage-800">
                    {(selectedUser.displayName || 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-stone-900 dark:text-white">
                      {selectedUser.displayName}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        selectedUser.status === 'ACTIVE'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : selectedUser.status === 'DEACTIVATED'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                      }`}
                    >
                      {STATUS_LABELS[selectedUser.status]}
                    </span>
                    {userDetail && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-semibold">
                        <Lock className="w-2.5 h-2.5" />
                        {userDetail.hasPassword ? 'Parol o‘rnatilgan' : 'Parolsiz (OAuth)'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {selectedUser.email || 'Email kiritilmagan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeUserDetails}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-6 pt-3 pb-2 border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 flex flex-wrap items-center gap-1.5 shrink-0 text-xs font-semibold">
              {(
                [
                  { id: 'overview', label: 'Umumiy' },
                  {
                    id: 'sessions',
                    label: `Sessiyalar${userDetail ? ` (${userDetail._count.sessions})` : ''}`,
                  },
                  {
                    id: 'activity',
                    label: `Faollik${
                      userDetail
                        ? ` (${
                            userDetail._count.favorites +
                            userDetail._count.ratings +
                            userDetail._count.privateRecipes +
                            userDetail._count.cookingSessions
                          })`
                        : ''
                    }`,
                  },
                  {
                    id: 'history',
                    label: `Tarix va murojaatlar${
                      userDetail
                        ? ` (${
                            userDetail._count.searchHistories +
                            userDetail._count.suggestions +
                            userDetail._count.errorReports +
                            userDetail._count.notifications
                          })`
                        : ''
                    }`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl transition ${
                    detailTab === tab.id
                      ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs border border-stone-200 dark:border-stone-700'
                      : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {isDetailLoading ? (
                <div className="py-16 text-center text-stone-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-sage-700 mb-2" />
                  <p>Barcha ma'lumotlar yuklanmoqda...</p>
                </div>
              ) : detailError ? (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400">
                  {detailError}
                </div>
              ) : userDetail ? (
                <>
                  {/* TAB 1: OVERVIEW */}
                  {detailTab === 'overview' && (
                    <div className="space-y-5">
                      {/* Core Profile */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-stone-50 dark:bg-stone-800/50 p-4 rounded-2xl border border-stone-100 dark:border-stone-800">
                        <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                          <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          <span className="truncate">
                            {userDetail.email || 'Email kiritilmagan'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                          <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          <span>
                            Ro'yxatdan o'tgan: {new Date(userDetail.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                          <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          <span>
                            Oxirgi yangilanish: {new Date(userDetail.updatedAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-stone-400 break-all">
                          ID: {userDetail.id}
                        </div>
                        {userDetail.deletedAt && (
                          <div className="sm:col-span-2 text-red-600 dark:text-red-400 font-semibold">
                            O'chirilgan sana: {new Date(userDetail.deletedAt).toLocaleString()}
                          </div>
                        )}
                      </div>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { label: 'Sevimlilar', val: userDetail._count.favorites, icon: Heart, cls: 'text-rose-500' },
                          { label: 'Baholar', val: userDetail._count.ratings, icon: Star, cls: 'text-amber-500' },
                          { label: 'Pishirish', val: userDetail._count.cookingSessions, icon: Flame, cls: 'text-orange-500' },
                          { label: 'Shaxsiy retsept', val: userDetail._count.privateRecipes, icon: BookMarked, cls: 'text-sage-700 dark:text-sage-400' },
                          { label: 'Sessiyalar', val: userDetail._count.sessions, icon: Smartphone, cls: 'text-blue-500' },
                          { label: 'Qidiruv tarixi', val: userDetail._count.searchHistories, icon: History, cls: 'text-indigo-500' },
                          { label: 'Takliflar', val: userDetail._count.suggestions, icon: Sparkles, cls: 'text-amber-600' },
                          { label: 'Xato xabarlari', val: userDetail._count.errorReports, icon: AlertTriangle, cls: 'text-red-500' },
                        ].map((stat) => {
                          const Icon = stat.icon;
                          return (
                            <div
                              key={stat.label}
                              className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2.5"
                            >
                              <Icon className={`w-4 h-4 shrink-0 ${stat.cls}`} />
                              <div>
                                <p className="text-[10px] text-stone-500 dark:text-stone-400">
                                  {stat.label}
                                </p>
                                <p className="font-extrabold text-stone-900 dark:text-white text-sm">
                                  {stat.val}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Preferences */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-sage-700 dark:text-sage-400" />
                          <span>Sozlamalar (Preferences)</span>
                        </h3>
                        {userDetail.preferences ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl border border-stone-200 dark:border-stone-800">
                            <div>
                              <span className="text-[10px] text-stone-400 block">Til</span>
                              <span className="font-bold text-stone-900 dark:text-white">
                                {userDetail.preferences.language}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-stone-400 block flex items-center gap-1">
                                <Sun className="w-3 h-3" /> Mavzu
                              </span>
                              <span className="font-bold text-stone-900 dark:text-white">
                                {userDetail.preferences.theme}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-stone-400 block">Qidiruv tarixi</span>
                              <span className="font-bold text-stone-900 dark:text-white">
                                {userDetail.preferences.historyEnabled ? 'Yoqilgan' : "O'chirilgan"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-stone-400 block">Taklif xabarlari</span>
                              <span className="font-semibold text-stone-700 dark:text-stone-300">
                                {userDetail.preferences.notifySuggestions ? 'Ha' : "Yo'q"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-stone-400 block">Xato hisobotlari</span>
                              <span className="font-semibold text-stone-700 dark:text-stone-300">
                                {userDetail.preferences.notifyReports ? 'Ha' : "Yo'q"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-stone-400 block">Xavfsizlik xabarlari</span>
                              <span className="font-semibold text-stone-700 dark:text-stone-300">
                                {userDetail.preferences.notifySecurity ? 'Ha' : "Yo'q"}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-stone-400">Sozlamalar hali yaratilmagan.</p>
                        )}
                      </div>

                      {/* Linked Identities */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-sage-700 dark:text-sage-400" />
                          <span>Ulangan hisoblar ({userDetail.identities.length})</span>
                        </h3>
                        {userDetail.identities.length === 0 ? (
                          <p className="text-stone-400">Ulangan provayderlar topilmadi.</p>
                        ) : (
                          <div className="space-y-2">
                            {userDetail.identities.map((idn) => (
                              <div
                                key={idn.id}
                                className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="px-2 py-0.5 rounded bg-sage-100 dark:bg-sage-900/50 text-sage-800 dark:text-sage-300 font-bold text-[10px] font-mono">
                                    {idn.provider}
                                  </span>
                                  <span className="text-stone-700 dark:text-stone-200 font-medium truncate">
                                    {idn.providerEmail || idn.providerUserId}
                                  </span>
                                </div>
                                <span className="text-[10px] text-stone-400 shrink-0">
                                  {new Date(idn.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: SESSIONS */}
                  {detailTab === 'sessions' && (
                    <div className="space-y-2.5">
                      <h3 className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-sage-700 dark:text-sage-400" />
                        <span>Qurilma sessiyalari (oxirgi {userDetail.sessions.length} ta)</span>
                      </h3>
                      {userDetail.sessions.length === 0 ? (
                        <p className="text-stone-400 py-8 text-center">Sessiyalar topilmadi.</p>
                      ) : (
                        userDetail.sessions.map((s) => {
                          const st = getSessionStatus(s);
                          return (
                            <div
                              key={s.id}
                              className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Smartphone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                  <span className="font-bold text-stone-900 dark:text-white truncate">
                                    {s.deviceInfo || 'Brauzer'}
                                  </span>
                                  <span className="font-mono text-[11px] text-stone-500">
                                    ({s.ipAddress})
                                  </span>
                                </div>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${st.cls}`}>
                                  {st.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-400 truncate">{s.userAgent}</p>
                              <div className="flex flex-wrap gap-3 text-[10px] text-stone-500 pt-1">
                                <span>Oxirgi faollik: {new Date(s.lastActivityAt).toLocaleString()}</span>
                                <span>Yaratilgan: {new Date(s.createdAt).toLocaleString()}</span>
                                {s.revokedAt && (
                                  <span className="text-red-500">
                                    Tugatilgan: {new Date(s.revokedAt).toLocaleString()}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* TAB 3: ACTIVITY */}
                  {detailTab === 'activity' && (
                    <div className="space-y-5">
                      {/* Favorites */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Heart className="w-3.5 h-3.5 text-rose-500" />
                          <span>Sevimli retseptlar ({userDetail._count.favorites})</span>
                        </h3>
                        {userDetail.favorites.length === 0 ? (
                          <p className="text-stone-400">Sevimli retseptlar yo'q.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {userDetail.favorites.map((fav) => (
                              <span
                                key={fav.id}
                                className="px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[11px] font-medium"
                              >
                                {fav.recipe.titleUz}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Ratings */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Star className="w-3.5 h-3.5 text-amber-500" />
                          <span>Bergan baholari ({userDetail._count.ratings})</span>
                        </h3>
                        {userDetail.ratings.length === 0 ? (
                          <p className="text-stone-400">Hali baho bermagan.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.ratings.map((rt) => (
                              <div
                                key={rt.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between"
                              >
                                <span className="font-semibold text-stone-800 dark:text-stone-200">
                                  {rt.recipe.titleUz}
                                </span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">
                                  {'★'.repeat(rt.rating)} ({rt.rating}/5)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Private Recipes */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <BookMarked className="w-3.5 h-3.5 text-sage-700 dark:text-sage-400" />
                          <span>Shaxsiy retseptlari ({userDetail._count.privateRecipes})</span>
                        </h3>
                        {userDetail.privateRecipes.length === 0 ? (
                          <p className="text-stone-400">Shaxsiy retseptlar yaratmagan.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.privateRecipes.map((pr) => (
                              <div
                                key={pr.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-semibold text-stone-900 dark:text-white">
                                    {pr.title}
                                  </span>
                                  <span className="text-[10px] text-stone-400 ml-2">
                                    {pr._count.ingredients} masalliq • {pr._count.steps} bosqich
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {pr.deletedAt && (
                                    <span className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-bold">
                                      Savatda
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px] font-bold">
                                    {pr.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Cooking Sessions */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-orange-500" />
                          <span>Pishirish sessiyalari ({userDetail._count.cookingSessions})</span>
                        </h3>
                        {userDetail.cookingSessions.length === 0 ? (
                          <p className="text-stone-400">Pishirish sessiyalari yo'q.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.cookingSessions.map((cs) => (
                              <div
                                key={cs.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-semibold text-stone-900 dark:text-white">
                                    {cs.recipe.titleUz}
                                  </span>
                                  <span className="text-[10px] text-stone-400 ml-2">
                                    {cs.currentStep}-bosqich • {cs.servings} porsiya
                                  </span>
                                </div>
                                <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px] font-bold">
                                  {cs.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: HISTORY & FEEDBACK */}
                  {detailTab === 'history' && (
                    <div className="space-y-5">
                      {/* Search History */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Qidiruv tarixi ({userDetail._count.searchHistories})</span>
                        </h3>
                        {userDetail.searchHistories.length === 0 ? (
                          <p className="text-stone-400">Qidiruv tarixi bo'sh.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.searchHistories.map((sh) => (
                              <div
                                key={sh.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2"
                              >
                                <span className="text-stone-700 dark:text-stone-200 font-medium">
                                  {sh.queryText
                                    ? `"${sh.queryText}"`
                                    : `${Array.isArray(sh.ingredientIds) ? sh.ingredientIds.length : 0} ta masalliq bo'yicha qidiruv`}
                                </span>
                                <span className="text-[10px] text-stone-400 shrink-0">
                                  {new Date(sh.createdAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Suggestions */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>Masalliq takliflari ({userDetail._count.suggestions})</span>
                        </h3>
                        {userDetail.suggestions.length === 0 ? (
                          <p className="text-stone-400">Taklif yubormagan.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.suggestions.map((sg) => (
                              <div
                                key={sg.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-semibold text-stone-900 dark:text-white">
                                    {sg.suggestedName}
                                  </span>
                                  {sg.categoryGuess && (
                                    <span className="text-[10px] text-stone-400 ml-2">
                                      ({sg.categoryGuess})
                                    </span>
                                  )}
                                </div>
                                <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px] font-bold">
                                  {sg.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Error Reports */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                          <span>Xato xabarlari ({userDetail._count.errorReports})</span>
                        </h3>
                        {userDetail.errorReports.length === 0 ? (
                          <p className="text-stone-400">Xato xabari yubormagan.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.errorReports.map((er) => (
                              <div
                                key={er.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-red-600 dark:text-red-400 text-[10px]">
                                    {er.category}
                                    {er.recipe ? ` • ${er.recipe.titleUz}` : ''}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-[10px] font-bold">
                                    {er.status}
                                  </span>
                                </div>
                                <p className="text-stone-700 dark:text-stone-300">{er.description}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Notifications */}
                      <div>
                        <h3 className="font-bold text-stone-800 dark:text-stone-200 mb-2 flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-sage-700 dark:text-sage-400" />
                          <span>Bildirishnomalar ({userDetail._count.notifications})</span>
                        </h3>
                        {userDetail.notifications.length === 0 ? (
                          <p className="text-stone-400">Bildirishnomalar yo'q.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {userDetail.notifications.map((nf) => (
                              <div
                                key={nf.id}
                                className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex items-start justify-between gap-2"
                              >
                                <div>
                                  <p className="font-semibold text-stone-900 dark:text-white">
                                    {nf.titleUz}
                                  </p>
                                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                                    {nf.bodyUz}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    nf.isRead
                                      ? 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {nf.isRead ? "O'qilgan" : 'Yangi'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 flex justify-end gap-2 shrink-0">
              {selectedUser.status !== 'DELETED' && (
                <button
                  type="button"
                  disabled={updatingId === selectedUser.id}
                  onClick={() => handleToggleStatus(selectedUser)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition disabled:opacity-50 ${
                    selectedUser.status === 'ACTIVE'
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {selectedUser.status === 'ACTIVE' ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>Faolsizlantirish</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Faollashtirish</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={closeUserDetails}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 font-semibold text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
