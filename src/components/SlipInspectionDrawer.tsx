import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Save,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import type { AuditSlip, ComputedSlip } from '../types';
import { computeSlip, formatPKR } from '../utils/reconciliation';

interface SlipInspectionDrawerProps {
  slip: ComputedSlip | null;
  cookName: string;
  onClose: () => void;
  onSave: (updated: AuditSlip) => void;
  onDelete: (id: string) => void;
}

export const SlipInspectionDrawer: React.FC<SlipInspectionDrawerProps> = ({
  slip,
  cookName,
  onClose,
  onSave,
  onDelete,
}) => {
  const [receivedQty, setReceivedQty] = useState<string>('');
  const [verifiedByCook, setVerifiedByCook] = useState(true);
  const [approvedRate, setApprovedRate] = useState<string>('');
  const [qualityNote, setQualityNote] = useState('');
  const [receiptFileRef, setReceiptFileRef] = useState('');

  useEffect(() => {
    if (!slip) return;
    setVerifiedByCook(slip.verifiedByCook);
    setReceivedQty(
      slip.receivedQty !== null ? String(slip.receivedQty) : String(slip.dispatchedQty)
    );
    setApprovedRate(slip.approvedRate !== null ? String(slip.approvedRate) : '');
    setQualityNote(slip.qualityNote);
    setReceiptFileRef(slip.receiptFileRef);
  }, [slip]);

  useEffect(() => {
    if (!slip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slip, onClose]);

  if (!slip) return null;

  const parsedRecv = verifiedByCook
    ? Math.max(0, Number(receivedQty) || 0)
    : null;
  const parsedApproved =
    approvedRate.trim() !== '' && Number(approvedRate) > 0
      ? Number(approvedRate)
      : null;

  const livePreview: ComputedSlip = computeSlip({
    ...slip,
    receivedQty: parsedRecv,
    approvedRate: parsedApproved,
    verifiedByCook: verifiedByCook && parsedRecv !== null,
    qualityNote,
    receiptFileRef,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: slip.id,
      slipDate: slip.slipDate,
      slipRef: slip.slipRef,
      vendor: slip.vendor,
      item: slip.item,
      unit: slip.unit,
      dispatchedQty: slip.dispatchedQty,
      slipRate: slip.slipRate,
      receivedQty: parsedRecv,
      approvedRate: parsedApproved,
      qualityNote: qualityNote.trim(),
      receiptFileRef: receiptFileRef.trim() || 'Manual verification',
      verifiedByCook: verifiedByCook && parsedRecv !== null,
    });
    onClose();
  };

  const handleApproveMatched = () => {
    onSave({
      id: slip.id,
      slipDate: slip.slipDate,
      slipRef: slip.slipRef,
      vendor: slip.vendor,
      item: slip.item,
      unit: slip.unit,
      dispatchedQty: slip.dispatchedQty,
      slipRate: slip.slipRate,
      receivedQty: slip.dispatchedQty,
      approvedRate: slip.slipRate,
      qualityNote: 'Verified and approved as matched during committee inspection.',
      receiptFileRef: receiptFileRef.trim() || 'Committee sign-off',
      verifiedByCook: true,
    });
    onClose();
  };

  const sliderMax = Math.max(slip.dispatchedQty * 1.1, 1);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slip-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white border-l border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className="font-mono text-slate-700">{slip.slipRef}</span>
              <span aria-hidden="true">·</span>
              <span>{slip.slipDate}</span>
              <span aria-hidden="true">·</span>
              <span>{slip.vendor}</span>
            </div>
            <h3
              id="slip-drawer-title"
              className="mt-1 text-xl font-semibold tracking-tight text-slate-900"
            >
              {slip.item}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close inspection drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          id="slip-inspect-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
        >
          {/* Live 3-Way Match Summary */}
          <div
            className={`rounded-xl border p-4 ${
              livePreview.status === 'Matched'
                ? 'border-emerald-200 bg-emerald-50/70'
                : livePreview.status === 'Pending Verification'
                ? 'border-amber-200 bg-amber-50/70'
                : 'border-red-200 bg-red-50/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  livePreview.status === 'Matched'
                    ? 'text-emerald-800'
                    : livePreview.status === 'Pending Verification'
                    ? 'text-amber-800'
                    : 'text-red-800'
                }`}
              >
                {livePreview.status === 'Matched' ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : livePreview.status === 'Pending Verification' ? (
                  <Clock className="h-4 w-4" aria-hidden="true" />
                ) : livePreview.status === 'Quantity Mismatch' ? (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Scale className="h-4 w-4" aria-hidden="true" />
                )}
                Live Match Result: {livePreview.status}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                Variance: {formatPKR(livePreview.totalVariancePkr)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 border-t border-slate-200/70 pt-3 text-xs">
              <div>
                <div className="text-slate-500">Provost Reported</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatPKR(livePreview.reportedTotal)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Verified Spend</div>
                <div className="font-mono font-semibold tabular-nums text-emerald-700">
                  {livePreview.status === 'Pending Verification'
                    ? '—'
                    : formatPKR(livePreview.verifiedSpend)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Qty / Rate Diff</div>
                <div className="font-mono font-semibold tabular-nums text-red-700">
                  {formatPKR(livePreview.qtyVariancePkr)} / {formatPKR(livePreview.rateVariancePkr)}
                </div>
              </div>
            </div>
          </div>

          {/* 3-Column Comparison Matrix */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                1. Provost Slip
              </div>
              <div className="mt-1.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                {slip.dispatchedQty} {slip.unit}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600">
                @ {formatPKR(slip.slipRate)}/{slip.unit}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-500">
                2. Cook Receipt
              </div>
              <div className="mt-1.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                {parsedRecv === null ? 'Pending' : `${parsedRecv} ${slip.unit}`}
              </div>
              <div className="text-xs text-slate-500">
                {verifiedByCook ? 'Scale checked' : 'Awaiting sign-off'}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                3. Market Rate
              </div>
              <div className="mt-1.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                {parsedApproved !== null ? formatPKR(parsedApproved) : '—'}
              </div>
              <div className="text-xs text-slate-500">per {slip.unit}</div>
            </div>
          </div>

          {/* Interactive Kitchen Scale Verification */}
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Interactive Kitchen Scale Check
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedByCook}
                  onChange={(e) => setVerifiedByCook(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Verified by Cook ({cookName})
              </label>
            </div>

            {verifiedByCook && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Actual Quantity Received ({slip.unit})
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={receivedQty}
                    onChange={(e) => setReceivedQty(e.target.value)}
                    className="w-24 rounded-md border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={sliderMax}
                  step={slip.dispatchedQty <= 10 ? 0.5 : 1}
                  value={Math.min(sliderMax, Number(receivedQty) || 0)}
                  onChange={(e) => setReceivedQty(e.target.value)}
                  className="w-full accent-slate-900 cursor-pointer"
                  aria-label="Adjust actual received quantity"
                />
                <div className="flex justify-between font-mono text-[10px] text-slate-400">
                  <span>0 {slip.unit}</span>
                  <span>Dispatched: {slip.dispatchedQty} {slip.unit}</span>
                </div>
              </div>
            )}

            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Approved Committee Rate (PKR per {slip.unit})
              </span>
              <input
                type="number"
                min={0}
                step="1"
                value={approvedRate}
                onChange={(e) => setApprovedRate(e.target.value)}
                placeholder="Optional benchmark market rate"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Quality / Scale Discrepancy Note
              </span>
              <textarea
                rows={3}
                value={qualityNote}
                onChange={(e) => setQualityNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Receipt Photo / File Reference
              </span>
              <input
                value={receiptFileRef}
                onChange={(e) => setReceiptFileRef(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onDelete(slip.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
            <button
              type="button"
              onClick={handleApproveMatched}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              Approve Matched
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="slip-inspect-form"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Verification
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
