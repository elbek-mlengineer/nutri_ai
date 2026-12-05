import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Shield,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  KeyRound,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AdminRole, AdminUserDto } from '@recipe-finder/contracts';
import { adminApi } from '../lib/admin-api.js';

interface AdminAdminsPageProps {
  currentAdmin: AdminUserDto;
}

interface AdminAccountItem {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  lastLoginAt: string | null;
  createdAt: string;
  _count?: {
    auditLogs: number;
    importBatches: number;
  };
}

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

export const AdminAdminsPage: React.FC<AdminAdminsPageProps> = ({ currentAdmin }) => {
  const [admins, setAdmins] = useState<AdminAccountItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>(AdminRole.ADMIN);
  const [showPassword, setShowPassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState<AdminAccountItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<AdminRole>(AdminRole.ADMIN);
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<AdminAccountItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Generated reset token modal
  const [resetTokenModal, setResetTokenModal] = useState<{
    email: string;
    token: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const showToast = (type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), type, message });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchAdmins = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const list = await adminApi.listAdmins();
      setAdmins(list);
    } catch (err: any) {
      setError(err.message || "Adminlar ro'yxatini yuklab bo'lmadi");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      showToast('error', "Barcha maydonlarni to'ldiring (parol kamida 8 belgi)");
      return;
    }

    try {
      setIsCreating(true);
      const created = await adminApi.createAdmin({
        displayName: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      });
      setAdmins((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole(AdminRole.ADMIN);
      showToast('success', `"${created.displayName}" admin qo'shildi`);
    } catch (err: any) {
      showToast('error', err.message || "Admin yaratib bo'lmadi");
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (admin: AdminAccountItem) => {
    setEditTarget(admin);
    setEditName(admin.displayName);
    setEditRole(admin.role);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editName.trim()) return;

    try {
      setIsUpdating(true);
      const updated = await adminApi.updateAdmin(editTarget.id, {
        displayName: editName.trim(),
        role: editRole,
      });
      setAdmins((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setEditTarget(null);
      showToast('success', `"${updated.displayName}" ma'lumotlari yangilandi`);
    } catch (err: any) {
      showToast('error', err.message || "Adminni yangilab bo'lmadi");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await adminApi.deleteAdmin(deleteTarget.id);
      setAdmins((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      showToast('success', `"${deleteTarget.displayName}" o'chirildi`);
      setDeleteTarget(null);
    } catch (err: any) {
      showToast('error', err.message || "Adminni o'chirib bo'lmadi");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateResetToken = async (admin: AdminAccountItem) => {
    try {
      const res = await adminApi.forgotPassword(admin.email);
      if (res.token) {
        setCopiedToken(false);
        setResetTokenModal({ email: admin.email, token: res.token });
      } else {
        showToast('success', `Parol tiklash so'rovi ${admin.email} uchun yaratildi`);
      }
    } catch (err: any) {
      showToast('error', err.message || "Tiklash tokenini yaratib bo'lmadi");
    }
  };

  const handleCopyToken = async () => {
    if (!resetTokenModal) return;
    try {
      await navigator.clipboard.writeText(resetTokenModal.token);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      showToast('error', "Nusxalab bo'lmadi");
    }
  };

  if (currentAdmin.role !== AdminRole.SUPER_ADMIN) {
    return (
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-10 text-center space-y-2">
        <Shield className="w-8 h-8 mx-auto text-stone-400" />
        <h2 className="text-sm font-bold text-stone-900 dark:text-white">Ruxsat cheklangan</h2>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Administratorlarni boshqarish faqat SUPER_ADMIN hisoblari uchun mavjud.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Administratorlar Boshqaruvi
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            SUPER_ADMIN paneli: yangi admin qo'shish, rollarni boshqarish va parol tiklash tokeni yaratish
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchAdmins}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Yangilash</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Yangi Admin</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 font-medium">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-xs">
        {isLoading && admins.length === 0 ? (
          <div className="py-16 text-center text-stone-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sage-700 mb-2" />
            <p className="text-xs">Administratorlar yuklanmoqda...</p>
          </div>
        ) : admins.length === 0 ? (
          <div className="py-14 text-center text-stone-400">
            <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs">Administratorlar topilmadi.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 dark:bg-stone-950/50 border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Faollik</th>
                  <th className="px-4 py-3">Oxirgi kirish</th>
                  <th className="px-4 py-3 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {admins.map((a) => {
                  const isSelf = a.id === currentAdmin.id || a.email === currentAdmin.email;
                  return (
                    <tr key={a.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/40 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-sage-50 dark:bg-sage-900/30 text-sage-700 dark:text-sage-400 font-bold flex items-center justify-center shrink-0 border border-sage-100 dark:border-sage-800/60">
                            {a.role === AdminRole.SUPER_ADMIN ? (
                              <ShieldCheck className="w-4 h-4" />
                            ) : (
                              <Shield className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-stone-900 dark:text-white">
                                {a.displayName}
                              </p>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-sage-100 dark:bg-sage-900/40 text-sage-800 dark:text-sage-300 text-[9px] font-bold">
                                  Siz
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-400">{a.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                            a.role === AdminRole.SUPER_ADMIN
                              ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
                              : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                          }`}
                        >
                          {a.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-stone-500 dark:text-stone-400">
                        {a._count?.auditLogs ?? 0} amal • {a._count?.importBatches ?? 0} import
                      </td>
                      <td className="px-4 py-3 text-[11px] text-stone-500 dark:text-stone-400">
                        {a.lastLoginAt
                          ? new Date(a.lastLoginAt).toLocaleString()
                          : 'Hali kirmagan'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleGenerateResetToken(a)}
                            title="Parol tiklash tokenini yaratish"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold text-[11px] transition"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Tiklash tokeni</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(a)}
                            title="Tahrirlash"
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(a)}
                              title="O'chirish"
                              className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900 text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

      {/* Create Admin Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isCreating && setShowCreateModal(false)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Yangi administrator qo'shish
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  To'liq ism *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Masalan: Azizbek Moderator"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Email manzil *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="moderator@recipefinder.uz"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Parol (kamida 8 belgi) *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Kuchli parol kiriting"
                    className="w-full pl-3 pr-9 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Rol
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AdminRole)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                >
                  <option value={AdminRole.ADMIN}>ADMIN (Standart administrator)</option>
                  <option value={AdminRole.SUPER_ADMIN}>SUPER_ADMIN (To'liq huquq)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold"
                >
                  {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Yaratish</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isUpdating && setEditTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Administratorni tahrirlash
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Email
                </label>
                <input
                  type="text"
                  disabled
                  value={editTarget.email}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-950 text-stone-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  To'liq ism *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Rol
                </label>
                <select
                  value={editRole}
                  disabled={editTarget.id === currentAdmin.id}
                  onChange={(e) => setEditRole(e.target.value as AdminRole)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white outline-none disabled:opacity-60"
                >
                  <option value={AdminRole.ADMIN}>ADMIN</option>
                  <option value={AdminRole.SUPER_ADMIN}>SUPER_ADMIN</option>
                </select>
                {editTarget.id === currentAdmin.id && (
                  <p className="text-[10px] text-stone-400 mt-1">
                    O'zingizning SUPER_ADMIN rolingizni pasaytira olmaysiz.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 font-semibold text-stone-700 dark:text-stone-200"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold"
                >
                  {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Saqlash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Admin Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-stone-900 dark:text-white">
              Administratorni o'chirish
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              <strong>{deleteTarget.displayName}</strong> ({deleteTarget.email}) hisobini o'chirmoqchimisiz?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ha, o'chirish</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Token Display Modal */}
      {resetTokenModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setResetTokenModal(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Parol tiklash tokeni (15 daqiqa)
              </h3>
              <button
                type="button"
                onClick={() => setResetTokenModal(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-300">
              <strong>{resetTokenModal.email}</strong> uchun bir martalik parol tiklash tokeni yaratildi. Uni kirish sahifasidagi <em>"Parolni unutdingizmi?"</em> bo'limida ishlatish mumkin:
            </p>
            <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 font-mono text-[11px] text-stone-800 dark:text-stone-200 break-all select-all">
              {resetTokenModal.token}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyToken}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-xs transition"
              >
                {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToken ? 'Nusxalandi!' : 'Tokenni nusxalash'}</span>
              </button>
              <button
                type="button"
                onClick={() => setResetTokenModal(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top-Center Toast */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-xs font-semibold ${
              toast.type === 'success'
                ? 'bg-stone-900 text-white border-stone-800'
                : 'bg-red-600 text-white border-red-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-white/70 hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
