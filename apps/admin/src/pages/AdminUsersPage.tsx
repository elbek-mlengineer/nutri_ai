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
} from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { useToast } from '../components/ToastProvider.js';

export type UserStatusFilter = 'ALL' | 'ACTIVE' | 'DEACTIVATED' | 'DELETED';

export interface AdminUserListItem {
  id: string;
  displayName: string;
  email: string | null;
  status: 'ACTIVE' | 'DEACTIVATED' | 'DELETED';
  createdAt: string;
  _count?: {
    favorites: number;
    ratings: number;
    cookingSessions: number;
    privateRecipes: number;
  };
}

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
                      onClick={() => setSelectedUser(u)}
                      className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-sage-50 dark:bg-sage-950/60 text-sage-700 dark:text-sage-400 font-bold flex items-center justify-center shrink-0 border border-sage-100 dark:border-sage-800">
                            {initials}
                          </div>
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
                            onClick={() => setSelectedUser(u)}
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

      {/* User Detail Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-sage-50 dark:bg-sage-950/60 text-sage-700 dark:text-sage-400 font-extrabold text-base flex items-center justify-center border border-sage-100 dark:border-sage-800">
                  {(selectedUser.displayName || 'U').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-bold text-stone-900 dark:text-white">
                    {selectedUser.displayName}
                  </h2>
                  <span
                    className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                      selectedUser.status === 'ACTIVE'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : selectedUser.status === 'DEACTIVATED'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                    }`}
                  >
                    {STATUS_LABELS[selectedUser.status]}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs bg-stone-50 dark:bg-stone-800/60 p-4 rounded-2xl border border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                <Mail className="w-3.5 h-3.5 text-stone-400" />
                <span>{selectedUser.email || 'Email kiritilmagan'}</span>
              </div>
              <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                <Calendar className="w-3.5 h-3.5 text-stone-400" />
                <span>
                  Ro'yxatdan o'tgan: {new Date(selectedUser.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="text-[11px] font-mono text-stone-400 pt-1 break-all">
                ID: {selectedUser.id}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2.5">
                <Heart className="w-4 h-4 text-rose-500 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Sevimlilar</p>
                  <p className="font-extrabold text-stone-900 dark:text-white text-sm">
                    {selectedUser._count?.favorites ?? 0}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2.5">
                <Star className="w-4 h-4 text-amber-500 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Baholar</p>
                  <p className="font-extrabold text-stone-900 dark:text-white text-sm">
                    {selectedUser._count?.ratings ?? 0}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2.5">
                <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Pishirish sessiyalari</p>
                  <p className="font-extrabold text-stone-900 dark:text-white text-sm">
                    {selectedUser._count?.cookingSessions ?? 0}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center gap-2.5">
                <BookMarked className="w-4 h-4 text-sage-700 dark:text-sage-400 shrink-0" />
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Shaxsiy retseptlar</p>
                  <p className="font-extrabold text-stone-900 dark:text-white text-sm">
                    {selectedUser._count?.privateRecipes ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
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
                onClick={() => setSelectedUser(null)}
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
