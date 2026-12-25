import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Import,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AuditSlip,
  ExtractedLineItem,
  OcrExtractResponse,
} from '../types';
import {
  buildSampleOcrPreview,
  extractReceiptWithAi,
  type AiApiError,
} from '../utils/aiClient';
import { formatPKR } from '../utils/reconciliation';

interface AiOcrViewProps {
  aiConfigured: boolean | null;
  onImportSlips: (slips: AuditSlip[]) => void;
}

const SAMPLE_SLIP_TEXT = `Khyber Wholesale Provisions — Dispatch Slip #DSP-1214
Date: 24-Dec-2026
Hostel: IMSciences Girls Hostel, Hayatabad Peshawar

1. Basmati Rice (Sella) - 50 kg @ Rs 310/kg = 15,500
2. Cooking Oil Tin 16L - 2 tins @ Rs 8,200 = 16,400
3. Safaid Chana (Chickpeas) - 25 kg @ Rs 340/kg = 8,500

Total Bill: PKR 40,400
Received at Gate: Pending kitchen check`;

export const AiOcrView: React.FC<AiOcrViewProps> = ({
  aiConfigured,
  onImportSlips,
}) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileMime, setFileMime] = useState('');
  const [fileBase64, setFileBase64] = useState('');
  const [targetLog, setTargetLog] = useState<'dispatch' | 'kitchen'>('dispatch');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [result, setResult] = useState<OcrExtractResponse | null>(null);
  const [importedMsg, setImportedMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB limit. Please upload a smaller image or PDF.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Unsupported file format. Upload a JPG, PNG, WebP image, or PDF.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setFileName(file.name);
      setFileMime(file.type);
      setFileBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const clearFile = () => {
    setFileName('');
    setFileMime('');
    setFileBase64('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExtract = async () => {
    if (!rawText.trim() && !fileBase64) {
      setError('Paste raw slip text or upload a receipt image/PDF first.');
      return;
    }
    setLoading(true);
    setError(null);
    setImportedMsg(null);
    setIsSamplePreview(false);

    try {
      const extracted = await extractReceiptWithAi({
        rawText: rawText.trim() || undefined,
        fileBase64: fileBase64 || undefined,
        mimeType: fileMime || undefined,
        fileName: fileName || undefined,
      });
      setResult(extracted);
    } catch (err) {
      const apiErr = err as AiApiError;
      setError(apiErr.message || 'Unable to extract receipt items.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSamplePreview = () => {
    setError(null);
    setImportedMsg(null);
    setIsSamplePreview(true);
    setResult(buildSampleOcrPreview());
  };

  const updateLineItem = (
    idx: number,
    field: keyof ExtractedLineItem,
    value: string
  ) => {
    if (!result) return;
    const items = result.items.map((row, i) => {
      if (i !== idx) return row;
      const next = { ...row };
      if (field === 'item' || field === 'unit' || field === 'note') {
        next[field] = value;
      } else {
        const num = Math.max(0, Number(value) || 0);
        next[field] = num;
        if (field === 'quantity' || field === 'unitPrice') {
          next.total = Math.round(next.quantity * next.unitPrice);
        }
      }
      return next;
    });
    setResult({ ...result, items });
  };

  const removeLineItem = (idx: number) => {
    if (!result) return;
    setResult({ ...result, items: result.items.filter((_, i) => i !== idx) });
  };

  const handleImport = () => {
    if (!result || result.items.length === 0) return;
    const baseRef = result.slipRef || `OCR-${Date.now().toString().slice(-4)}`;
    const date = result.slipDate || new Date().toISOString().slice(0, 10);
    const slips: AuditSlip[] = result.items.map((line, i) => ({
      id: `ocr-${Date.now()}-${i}`,
      slipDate: date,
      slipRef: result.items.length > 1 ? `${baseRef}-${i + 1}` : baseRef,
      vendor: result.vendor || 'Extracted Vendor',
      item: line.item,
      unit: line.unit || 'unit',
      dispatchedQty: line.quantity,
      slipRate: line.unitPrice,
      receivedQty: targetLog === 'kitchen' ? line.quantity : null,
      approvedRate: null,
      qualityNote:
        line.note ||
        (targetLog === 'kitchen'
          ? 'Imported as cook-received kitchen log.'
          : 'Imported from OCR extraction; awaiting cook verification.'),
      receiptFileRef: fileName || 'Pasted slip text (OCR)',
      verifiedByCook: targetLog === 'kitchen',
    }));

    onImportSlips(slips);
    setImportedMsg(
      `Imported ${slips.length} line item${slips.length === 1 ? '' : 's'} into the 3-Way Audit Log as ${
        targetLog === 'kitchen' ? 'Cook Kitchen Receipts' : 'Provost Dispatch Slips'
      }.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-medium text-slate-500">
          AI Extraction Tool <span aria-hidden="true">·</span> Structured Line-Item Import
          {aiConfigured === false && (
            <>
              {' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-700">Live API key not configured</span>
            </>
          )}
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Receipt &amp; Slip OCR Extractor
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* Input Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Source Slip or Receipt
            </h3>
            <button
              type="button"
              onClick={() => {
                setRawText(SAMPLE_SLIP_TEXT);
                setError(null);
              }}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4"
            >
              Paste sample slip
            </button>
          </div>

          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste raw dispatch slip text, WhatsApp delivery message, or typed bill lines (e.g. 50 kg Basmati Rice @ 310/kg)..."
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs leading-relaxed text-slate-800"
          />

          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-700">
                {fileName ? fileName : 'Upload receipt photo or PDF (optional)'}
              </div>
              <div className="text-[11px] text-slate-500">
                JPG, PNG, WebP, or PDF <span aria-hidden="true">·</span> max 5 MB
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              {fileName && (
                <button
                  type="button"
                  onClick={clearFile}
                  className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-500 hover:text-slate-900"
                  aria-label="Remove uploaded file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Choose File
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={handleExtract}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {loading ? 'Extracting...' : 'Extract Line Items'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleLoadSamplePreview}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Preview Sample Output
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={handleLoadSamplePreview}
                className="font-medium underline underline-offset-4 hover:text-red-900"
              >
                Load sample extraction preview instead
              </button>
            </div>
          )}
        </section>

        {/* Extracted Preview & One-Click Import Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Extracted Line Items
              </h3>
              {result && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {result.slipRef || 'No ref'} <span aria-hidden="true">·</span>{' '}
                  {result.vendor || 'Unknown vendor'}{' '}
                  {result.slipDate ? (
                    <>
                      <span aria-hidden="true">·</span> {result.slipDate}
                    </>
                  ) : null}
                  {isSamplePreview && (
                    <>
                      {' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="text-amber-700 font-medium">Sample preview</span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

          {!result ? (
            <div className="py-14 text-center text-sm text-slate-500">
              Extracted line items will appear here for review before importing into the 3-Way Audit Log.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-2 font-medium">Item</th>
                      <th className="py-2 px-1 font-medium text-right">Qty</th>
                      <th className="py-2 px-1 font-medium">Unit</th>
                      <th className="py-2 px-1 font-medium text-right">Rate</th>
                      <th className="py-2 pl-2 font-medium text-right">Total</th>
                      <th className="py-2 pl-1 w-6" aria-label="Remove row" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.items.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-2">
                          <input
                            value={row.item}
                            onChange={(e) => updateLineItem(idx, 'item', e.target.value)}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            value={row.quantity}
                            onChange={(e) =>
                              updateLineItem(idx, 'quantity', e.target.value)
                            }
                            className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <input
                            value={row.unit}
                            onChange={(e) => updateLineItem(idx, 'unit', e.target.value)}
                            className="w-14 rounded border border-slate-200 px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            value={row.unitPrice}
                            onChange={(e) =>
                              updateLineItem(idx, 'unitPrice', e.target.value)
                            }
                            className="w-20 rounded border border-slate-200 px-1.5 py-1 text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatPKR(row.total)}
                        </td>
                        <td className="py-2 pl-1 text-right">
                          <button
                            type="button"
                            onClick={() => removeLineItem(idx)}
                            className="text-slate-400 hover:text-red-700"
                            aria-label={`Remove ${row.item}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setTargetLog('dispatch')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      targetLog === 'dispatch'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Import as Dispatch Slip
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetLog('kitchen')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      targetLog === 'kitchen'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Import as Kitchen Receipt
                  </button>
                </div>

                <button
                  type="button"
                  disabled={result.items.length === 0}
                  onClick={handleImport}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <Import className="h-3.5 w-3.5" aria-hidden="true" />
                  Import {result.items.length} Item{result.items.length === 1 ? '' : 's'}
                </button>
              </div>

              {importedMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{importedMsg}</span>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
