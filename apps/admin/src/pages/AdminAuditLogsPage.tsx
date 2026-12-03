import React, { useState, useEffect } from 'react';
import { History, Shield, RefreshCw } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLogs = async () => {
    try {
      setIsLoading(true);
      const res = await adminApi.getAuditLogs();
      setLogs(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
            Tizim Audit Jurnali (Audit Logs)
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Barcha xavfsizlik va ma'muriy amallar tarixi
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yangilash</span>
        </button>
      </div>

      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="py-16 text-center text-stone-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sage-700 mb-2" />
            <p className="text-xs">Audit jurnali yuklanmoqda...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-14 text-center text-stone-400">
            <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs">Hozircha audit yozuvlari mavjud emas.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 dark:bg-stone-800/80 border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Amal</th>
                <th className="px-4 py-3">Ob'yekt turi</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">IP Manzil</th>
                <th className="px-4 py-3">Sana va vaqt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-bold font-mono text-stone-900 dark:text-white">
                    {l.action}
                  </td>
                  <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{l.entityType}</td>
                  <td className="px-4 py-3 font-medium text-stone-800 dark:text-stone-200">
                    {l.adminUser?.displayName || l.adminUser?.email || 'Tizim'}
                  </td>
                  <td className="px-4 py-3 font-mono text-stone-500 dark:text-stone-400">{l.ipAddress}</td>
                  <td className="px-4 py-3 text-stone-400 text-[11px]">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
