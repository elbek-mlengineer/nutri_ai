import React, { useRef, useState } from 'react';
import { UploadCloud, FileJson, CheckCircle, AlertTriangle, Play, X } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';
import { useToast } from '../components/ToastProvider.js';

export const AdminImportsPage: React.FC = () => {
  const toast = useToast();
  const [format, setFormat] = useState<'JSON' | 'CSV'>('JSON');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [rawText, setRawText] = useState(`[
  {
    "titleUz": "Qozon Kabob",
    "titleRu": "Казан Кабоб",
    "titleEn": "Kazan Kabob",
    "descriptionUz": "Qozonda mayin qovurilgan go'sht va tillarang kartoshka.",
    "cuisine": "UZBEK",
    "difficulty": "MEDIUM",
    "prepTimeMinutes": 20,
    "cookTimeMinutes": 50,
    "baseServings": 4
  }
]`);
  const [result, setResult] = useState<any | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.csv')) {
        setFormat('CSV');
      } else if (lower.endsWith('.json')) {
        setFormat('JSON');
      }
      setSelectedFileName(file.name);
      setRawText(content);
      setResult(null);
    } catch (err: any) {
      toast.error(err.message || "Faylni o'qishda xatolik yuz berdi");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleImport = async () => {
    try {
      setIsProcessing(true);
      setResult(null);

      let parsedData: any;
      if (format === 'JSON') {
        parsedData = JSON.parse(rawText);
      } else {
        parsedData = rawText;
      }

      const fileName = selectedFileName || `import-${Date.now()}.${format.toLowerCase()}`;
      const res = await adminApi.importDataset(format, fileName, parsedData);
      setResult(res);
      toast.success(`Import yakunlandi: ${res.importedCount ?? 0} ta retsept qo'shildi`);
    } catch (err: any) {
      toast.error(err.message || 'Import qilishda xatolik yuz berdi');
    } finally {
      setIsProcessing(false);
    }
  };

  const estimatedCount = (() => {
    try {
      if (format === 'JSON') {
        const parsed = JSON.parse(rawText);
        const arr = Array.isArray(parsed) ? parsed : parsed?.recipes;
        return Array.isArray(arr) ? arr.length : null;
      }
      const lines = rawText.split('\n').filter((l) => l.trim().length > 0);
      return lines.length > 1 ? lines.length - 1 : 0;
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-white">
          Retseptlar To'plamini Import Qilish (Dataset Import)
        </h1>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
          CSV va JSON formatdagi retseptlar to'plamini tekshirish va qoralama (DRAFT) sifatida yuklash
        </p>
      </div>

      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-300">Format:</span>
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setFormat('JSON')}
                className={`px-3 py-1 rounded-lg transition ${format === 'JSON' ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs' : 'text-stone-500 dark:text-stone-400'}`}
              >
                JSON
              </button>
              <button
                onClick={() => setFormat('CSV')}
                className={`px-3 py-1 rounded-lg transition ${format === 'CSV' ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs' : 'text-stone-500 dark:text-stone-400'}`}
              >
                CSV
              </button>
            </div>
          </div>

          <span className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 font-medium">
            ⚠️ Barcha import qilingan taomlar avtomatik ravishda DRAFT holatida saqlanadi
          </span>
        </div>

        {/* File upload box */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border-2 border-dashed border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center text-sage-700 dark:text-sage-400">
              {format === 'JSON' ? <FileJson className="w-5 h-5" /> : <UploadCloud className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                {selectedFileName ? selectedFileName : 'Faylni to\'g\'ridan-to\'g\'ri yuklang (.json yoki .csv)'}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                {estimatedCount !== null
                  ? `Aniqlangan retseptlar soni: ${estimatedCount} ta`
                  : 'Katta datasetlar uchun nusxalash o\'rniga fayl tanlash tavsiya etiladi'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedFileName && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFileName(null);
                  setRawText('');
                  setResult(null);
                }}
                className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-300 transition"
                title="Tozalash"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-600 text-stone-800 dark:text-stone-200 font-bold text-xs shadow-xs transition"
            >
              <UploadCloud className="w-4 h-4 text-sage-700 dark:text-sage-400" />
              <span>Fayl tanlash</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
            {format === 'JSON' ? 'JSON Ma\'lumotlari' : 'CSV Matni'}
          </label>
          <textarea
            rows={10}
            value={rawText}
            onChange={(e) => {
              setSelectedFileName(null);
              setRawText(e.target.value);
            }}
            className="w-full p-4 rounded-2xl border border-stone-300 dark:border-stone-700 font-mono text-xs outline-none bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-sage-600"
          />
        </div>

        <button
          onClick={handleImport}
          disabled={isProcessing || !rawText.trim()}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-50 text-white font-bold text-xs shadow-md transition"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>{isProcessing ? 'Qayta ishlanmoqda...' : 'Importni boshlash'}</span>
        </button>

        {/* Result summary */}
        {result && (
          <div className="mt-6 p-5 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-white">
              {result.failedCount > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>
                {result.failedCount > 0
                  ? 'Import qisman xatolar bilan yakunlandi'
                  : 'Import muvaffaqiyatli yakunlandi!'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 font-semibold text-stone-600 dark:text-stone-300">
              <div>Jami: <span className="font-bold text-stone-900 dark:text-white">{result.totalItems}</span> ta</div>
              <div>Yuklandi: <span className="font-bold text-emerald-600 dark:text-emerald-400">{result.importedCount}</span> ta</div>
              <div>Xatolar: <span className="font-bold text-red-600 dark:text-red-400">{result.failedCount}</span> ta</div>
            </div>
            {Array.isArray(result.errors) && result.errors.length > 0 && (
              <div className="pt-2 text-[11px] text-red-700 dark:text-red-400 space-y-1 max-h-32 overflow-y-auto">
                {result.errors.slice(0, 5).map((err: string, idx: number) => (
                  <div key={idx} className="font-mono">• {err}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
