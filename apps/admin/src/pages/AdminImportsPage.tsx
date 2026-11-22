import React, { useState } from 'react';
import { UploadCloud, FileJson, CheckCircle, AlertTriangle, Play } from 'lucide-react';
import { adminApi } from '../lib/admin-api.js';

export const AdminImportsPage: React.FC = () => {
  const [format, setFormat] = useState<'JSON' | 'CSV'>('JSON');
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

      const res = await adminApi.importDataset(format, `import-${Date.now()}.${format.toLowerCase()}`, parsedData);
      setResult(res);
    } catch (err: any) {
      alert(err.message || 'Import qilishda xatolik yuz berdi');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-stone-900">
          Retseptlar To'plamini Import Qilish (Dataset Import)
        </h1>
        <p className="text-xs text-stone-500 mt-0.5">
          CSV va JSON formatdagi retseptlar to'plamini tekshirish va qoralama (DRAFT) sifatida yuklash
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-stone-700">Format:</span>
            <div className="flex items-center bg-stone-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setFormat('JSON')}
                className={`px-3 py-1 rounded-lg transition ${format === 'JSON' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'}`}
              >
                JSON
              </button>
              <button
                onClick={() => setFormat('CSV')}
                className={`px-3 py-1 rounded-lg transition ${format === 'CSV' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'}`}
              >
                CSV
              </button>
            </div>
          </div>

          <span className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 font-medium">
            ⚠️ Barcha import qilingan taomlar avtomatik ravishda DRAFT holatida saqlanadi
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            {format === 'JSON' ? 'JSON Ma\'lumotlari' : 'CSV Matni'}
          </label>
          <textarea
            rows={10}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full p-4 rounded-2xl border border-stone-300 font-mono text-xs outline-none bg-stone-50 focus:bg-white focus:ring-2 focus:ring-sage-600"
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
          <div className="mt-6 p-5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-stone-900">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Import muvaffaqiyatli yakunlandi!</span>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 font-semibold text-stone-600">
              <div>Jami: <span className="font-bold text-stone-900">{result.totalItems}</span> ta</div>
              <div>Yuklandi: <span className="font-bold text-emerald-600">{result.importedCount}</span> ta</div>
              <div>Xatolar: <span className="font-bold text-red-600">{result.failedCount}</span> ta</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
