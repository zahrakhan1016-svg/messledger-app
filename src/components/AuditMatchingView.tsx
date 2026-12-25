import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AuditSlip,
  ComputedSlip,
  MatchStatus,
  ReconciliationSummary,
} from '../types';
import { downloadCsv, formatPKR } from '../utils/reconciliation';

interface AuditMatchingViewProps {
  computedSlips: ComputedSlip[];
  summary: ReconciliationSummary;
  initialFilter?: MatchStatus | 'All';
  onInspectSlip: (slip: ComputedSlip) => void;
  onAddSlip: (slip: AuditSlip) => void;
  onDeleteSlip: (id: string) => void;
}

const emptyForm = {
  slipRef: '',
  slipDate: new Date().toISOString().slice(0, 10),
  vendor: '',
  item: '',
  unit: 'kg',
  dispatchedQty: '',
  slipRate: '',
  approvedRate: '',
  receivedQty: '',
  qualityNote: '',
  receiptFileRef: '',
  verifiedByCook: true,
};

export const AuditMatchingView: React.FC<AuditMatchingViewProps> = ({
  computedSlips,
  summary,
  initialFilter = 'All',
  onInspectSlip,
  onAddSlip,
  onDeleteSlip,
}) => {
  const [filter, setFilter] = useState<MatchStatus | 'All'>(initialFilter);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  React.useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filteredSlips = useMemo(() => {
    if (filter === 'All') return computedSlips;
    return computedSlips.filter((s) => s.status === filter);
  }, [computedSlips, filter]);

  const openNewForm = () => {
    const nextNum = 1201 + computedSlips.length;
    setForm({
      ...emptyForm,
      slipRef: `DSP-${nextNum}`,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dispatchedQty = Number(form.dispatchedQty);
    const slipRate = Number(form.slipRate);
    if (!form.item.trim() || !dispatchedQty || dispatchedQty <= 0 || !slipRate) {
      return;
    }

    const approvedRate =
      form.approvedRate.trim() !== '' ? Number(form.approvedRate) : null;
    const hasReceived = form.receivedQty.trim() !== '';
    const receivedQty =
      form.verifiedByCook && hasReceived ? Math.max(0, Number(form.receivedQty)) : null;

    onAddSlip({
      id: `slp-${Date.now()}`,
      slipRef: form.slipRef.trim() || `DSP-${1201 + computedSlips.length}`,
      slipDate: form.slipDate || new Date().toISOString().slice(0, 10),
      vendor: form.vendor.trim() || 'Peshawar Provision Vendor',
      item: form.item.trim(),
      unit: form.unit.trim() || 'kg',
      dispatchedQty,
      slipRate,
      approvedRate: approvedRate !== null && approvedRate > 0 ? approvedRate : null,
      receivedQty,
      qualityNote:
        form.qualityNote.trim() ||
        (receivedQty === null ? 'Awaiting cook verification.' : 'Checked on arrival.'),
      receiptFileRef:
        form.receiptFileRef.trim() ||
        (receivedQty === null ? 'Pending receipt upload' : 'Manual log'),
      verifiedByCook: form.verifiedByCook && receivedQty !== null,
    });
    setShowForm(false);
  };

  const handleExportCsv = () => {
    downloadCsv(
      'imsciences-girls-hostel-3way-audit.csv',
      [
        'Slip Ref',
        'Date',
        'Vendor',
        'Item',
        'Unit',
        'Dispatched Qty',
        'Received Qty',
        'Slip Rate (PKR)',
        'Approved Rate (PKR)',
        'Reported Total (PKR)',
        'Verified Spend (PKR)',
        'Variance (PKR)',
        'Status',
        'Quality Note',
        'Receipt Ref',
      ],
      filteredSlips.map((s) => [
        s.slipRef,
        s.slipDate,
        s.vendor,
        s.item,
        s.unit,
        s.dispatchedQty,
        s.receivedQty ?? '',
        s.slipRate,
        s.approvedRate ?? '',
        s.reportedTotal,
        s.verifiedSpend,
        s.totalVariancePkr,
        s.status,
        s.qualityNote,
        s.receiptFileRef,
      ])
    );
  };

  const renderStatus = (slip: ComputedSlip) => {
    if (slip.status === 'Matched') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Matched
        </span>
      );
    }
    if (slip.status === 'Pending Verification') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Pending Verification
        </span>
      );
    }
    if (slip.status === 'Quantity Mismatch') {
      return (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Quantity Mismatch
          </span>
          {slip.hasDualMismatch && (
            <div className="text-[11px] text-red-600">+ Rate overcharge</div>
          )}
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <Scale className="h-3.5 w-3.5" aria-hidden="true" />
        Rate Mismatch
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Reported:{' '}
            <span className="font-mono tabular-nums text-slate-800">
              {formatPKR(summary.reportedSpend)}
            </span>{' '}
            <span aria-hidden="true">·</span> Verified:{' '}
            <span className="font-mono tabular-nums text-emerald-700">
              {formatPKR(summary.verifiedKitchenSpend)}
            </span>{' '}
            <span aria-hidden="true">·</span> Held Variance:{' '}
            <span className="font-mono tabular-nums text-red-700">
              {formatPKR(summary.totalSlipDiscrepancyPkr)}
            </span>
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            3-Way Dispatch vs. Kitchen Audit
          </h2>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log Dispatch Entry
          </button>
        </div>
      </div>

      {/* Add Entry Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              New Provost Dispatch &amp; Cook Receipt Entry
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Close entry form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                1. Provost Dispatch Slip
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-slate-500">Slip Reference</span>
                  <input
                    value={form.slipRef}
                    onChange={(e) => setForm({ ...form, slipRef: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">Slip Date</span>
                  <input
                    type="date"
                    value={form.slipDate}
                    onChange={(e) => setForm({ ...form, slipDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-slate-500">Item Name</span>
                  <input
                    required
                    value={form.item}
                    onChange={(e) => setForm({ ...form, item: e.target.value })}
                    placeholder="e.g. Basmati Rice"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">Vendor</span>
                  <input
                    value={form.vendor}
                    onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                    placeholder="Qissa Khwani Grain Mart"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs text-slate-500">Dispatched Qty</span>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.dispatchedQty}
                    onChange={(e) => setForm({ ...form, dispatchedQty: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">Unit</span>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">Slip Rate (PKR)</span>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.slipRate}
                    onChange={(e) => setForm({ ...form, slipRate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  2. Cook Receipt &amp; 3. Approved Rate
                </span>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.verifiedByCook}
                    onChange={(e) =>
                      setForm({ ...form, verifiedByCook: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Verified by Cook
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-slate-500">
                    Actual Qty Received ({form.unit || 'unit'})
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!form.verifiedByCook}
                    value={form.receivedQty}
                    onChange={(e) => setForm({ ...form, receivedQty: e.target.value })}
                    placeholder={form.verifiedByCook ? 'Scale weight' : 'Pending'}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums disabled:bg-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">
                    Approved Market Rate (Optional)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.approvedRate}
                    onChange={(e) => setForm({ ...form, approvedRate: e.target.value })}
                    placeholder="Tender rate"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs text-slate-500">Quality / Receiving Note</span>
                <input
                  value={form.qualityNote}
                  onChange={(e) => setForm({ ...form, qualityNote: e.target.value })}
                  placeholder="Scale check, short weight note, or quality issue..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Photo / Receipt File Ref</span>
                <input
                  value={form.receiptFileRef}
                  onChange={(e) => setForm({ ...form, receiptFileRef: e.target.value })}
                  placeholder="e.g. KRC-1214_scale.jpg"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Save &amp; Run 3-Way Match
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['All', `All (${computedSlips.length})`],
              ['Matched', `Matched (${summary.matchedSlipsCount})`],
              ['Quantity Mismatch', `Qty Mismatch (${summary.qtyMismatchCount})`],
              ['Rate Mismatch', `Rate Mismatch (${summary.rateMismatchCount})`],
              ['Pending Verification', `Pending (${summary.pendingCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums px-2">
          Click any row to inspect &amp; adjust scale weight
        </div>
      </div>

      {/* Audit Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-5 pr-3">Slip &amp; Item</th>
                <th className="py-2.5 px-3 text-right">Dispatch Qty</th>
                <th className="py-2.5 px-3 text-right">Cook Recv.</th>
                <th className="py-2.5 px-3 text-right">Slip / Appr. Rate</th>
                <th className="py-2.5 px-3 text-right">Reported Total</th>
                <th className="py-2.5 px-3 text-right">Verified Spend</th>
                <th className="py-2.5 px-3">Audit Status</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSlips.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    No audit slips match the selected status filter.
                  </td>
                </tr>
              ) : (
                filteredSlips.map((slip) => (
                  <tr
                    key={slip.id}
                    onClick={() => onInspectSlip(slip)}
                    className={`cursor-pointer transition-colors ${
                      slip.status === 'Pending Verification'
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : slip.status !== 'Matched'
                        ? 'bg-red-50/25 hover:bg-red-50/50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">
                          {slip.slipRef}
                        </span>
                        <span className="font-medium text-slate-900">{slip.item}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {slip.vendor} <span aria-hidden="true">·</span> {slip.slipDate}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-xs">{slip.qualityNote}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap">
                      {slip.dispatchedQty} {slip.unit}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        slip.receivedQty === null
                          ? 'text-amber-700'
                          : Math.abs(slip.qtyDiff) > 0.001
                          ? 'font-semibold text-red-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {slip.receivedQty === null
                        ? 'Unlogged'
                        : `${slip.receivedQty} ${slip.unit}`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="text-slate-900">{formatPKR(slip.slipRate)}</div>
                      <div
                        className={
                          slip.approvedRate !== null && slip.slipRate > slip.approvedRate
                            ? 'text-red-700 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {slip.approvedRate !== null
                          ? `Appr: ${formatPKR(slip.approvedRate)}`
                          : 'No benchmark'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap">
                      {formatPKR(slip.reportedTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <div
                        className={
                          slip.status === 'Pending Verification'
                            ? 'text-slate-400'
                            : 'text-emerald-700 font-medium'
                        }
                      >
                        {slip.status === 'Pending Verification'
                          ? '—'
                          : formatPKR(slip.verifiedSpend)}
                      </div>
                      {slip.totalVariancePkr > 0 && (
                        <div className="text-[11px] text-red-700">
                          Var: {formatPKR(slip.totalVariancePkr)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {renderStatus(slip)}
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400 truncate max-w-[140px]">
                        {slip.receiptFileRef}
                      </div>
                    </td>
                    <td
                      className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onInspectSlip(slip)}
                          className="text-xs font-medium text-slate-900 hover:text-slate-600 underline underline-offset-4"
                        >
                          {slip.status === 'Pending Verification' ? 'Verify' : 'Inspect'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSlip(slip.id)}
                          className="text-slate-400 hover:text-red-700 transition-colors"
                          aria-label={`Delete slip ${slip.slipRef}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
