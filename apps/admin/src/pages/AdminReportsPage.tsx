import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { useToast } from '../components/ToastProvider.js';
import { ErrorReportStatus } from '@recipe-finder/contracts';

interface AdminReportsPageProps {
  initialStatusFilter?: ErrorReportStatus;
}

export const AdminReportsPage: React.FC<AdminReportsPageProps> = ({
  initialStatusFilter = ErrorReportStatus.PENDING,
}) => {
  const toast = useToast();
  const [reports, setReports] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<ErrorReportStatus>(initialStatusFilter);
  const [isLoading, setIsLoading] = useState(true);
  const [adminNotes, setAdminNotes] = useState<{ [id: string]: string }>({});

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const fetchReports = async () => {
    try {
      setIsLoading(true);
      const res = await adminApi.listReports(statusFilter);
      setReports(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter]);

  const handleUpdate = async (id: string, status: ErrorReportStatus) => {
    try {
      await adminApi.updateReport(id, status, adminNotes[id]);
      toast.success('Xato xabari holati yangilandi');
      fetchReports();
    } catch (err: any) {
      toast.error(err.message || 'Xatolik');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Foydalanuvchilar Xato Xabarlari
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Retseptlar, bosqichlar va tarjimalar bo'yicha bildirilgan kamchiliklar
          </p>
        </div>

        <button
          type="button"
          onClick={fetchReports}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-stone-900 p-1.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-semibold w-fit">
        <button
          onClick={() => setStatusFilter(ErrorReportStatus.PENDING)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === ErrorReportStatus.PENDING ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'}`}
        >
          Kutilayotganlar
        </button>
        <button
          onClick={() => setStatusFilter(ErrorReportStatus.IN_REVIEW)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === ErrorReportStatus.IN_REVIEW ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'}`}
        >
          Ko'rib chiqilayotganlar
        </button>
        <button
          onClick={() => setStatusFilter(ErrorReportStatus.RESOLVED)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === ErrorReportStatus.RESOLVED ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'}`}
        >
          Hal etilganlar
        </button>
        <button
          onClick={() => setStatusFilter(ErrorReportStatus.REJECTED)}
          className={`px-3 py-1.5 rounded-lg transition ${statusFilter === ErrorReportStatus.REJECTED ? 'bg-sage-700 text-white shadow-xs' : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'}`}
        >
          Rad etilganlar
        </button>
      </div>

      <div className="space-y-3">
        {reports.length === 0 ? (
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 text-center text-xs text-stone-400">
            Hozircha xabarlar yo'q.
          </div>
        ) : (
          reports.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row justify-between gap-4 text-xs"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded text-[10px]">
                    {r.category}
                  </span>
                  {r.recipe && (
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Retsept: {r.recipe.titleUz}
                    </span>
                  )}
                  <span className="text-stone-400 text-[11px] ml-auto">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-stone-700 dark:text-stone-300 text-sm leading-relaxed">
                  {r.description}
                </p>

                <p className="text-[11px] text-stone-400">
                  Yuboruvchi: {r.user?.displayName || 'Anonim foydalanuvchi'}
                </p>
              </div>

              {(r.status === 'PENDING' || r.status === 'IN_REVIEW') && (
                <div className="sm:w-64 space-y-2 border-t sm:border-t-0 sm:border-l border-stone-100 dark:border-stone-800 sm:pl-4 pt-3 sm:pt-0">
                  <input
                    type="text"
                    placeholder="Admin izohi..."
                    value={adminNotes[r.id] || ''}
                    onChange={(e) =>
                      setAdminNotes({ ...adminNotes, [r.id]: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white placeholder:text-stone-400 text-xs outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => handleUpdate(r.id, ErrorReportStatus.IN_REVIEW)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition"
                      >
                        Ko'rib chiqish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdate(r.id, ErrorReportStatus.RESOLVED)}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition"
                    >
                      Hal etildi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdate(r.id, ErrorReportStatus.REJECTED)}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold text-[11px] transition"
                    >
                      Rad etish
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
