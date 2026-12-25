import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Save,
  X,
} from 'lucide-react';
import type { HostelMeta, StudentRecord } from '../types';
import {
  formatPKR,
  getStudentCurrentUnpaid,
  getStudentStatus,
  getStudentTotalArrears,
  isHighRiskDefaulter,
} from '../utils/reconciliation';

interface StudentDetailDrawerProps {
  student: StudentRecord | null;
  meta: HostelMeta;
  onClose: () => void;
  onUpdate: (updated: StudentRecord) => void;
}

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const StudentDetailDrawer: React.FC<StudentDetailDrawerProps> = ({
  student,
  meta,
  onClose,
  onUpdate,
}) => {
  const [paidThisMonth, setPaidThisMonth] = useState('0');
  const [priorArrears, setPriorArrears] = useState('0');
  const [monthsUnpaid, setMonthsUnpaid] = useState('0');
  const [notes, setNotes] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    if (!student) return;
    setPaidThisMonth(String(student.paidThisMonth));
    setPriorArrears(String(student.priorArrears));
    setMonthsUnpaid(String(student.monthsUnpaid));
    setNotes(student.notes ?? '');
    setCopiedNotice(false);
  }, [student]);

  useEffect(() => {
    if (!student) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [student, onClose]);

  if (!student) return null;

  const status = getStudentStatus(student);
  const currentUnpaid = getStudentCurrentUnpaid(student);
  const totalArrears = getStudentTotalArrears(student);
  const highRisk = isHighRiskDefaulter(student);
  const severe = totalArrears >= 70000;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const paid = Math.max(0, Number(paidThisMonth) || 0);
    const prior = Math.max(0, Number(priorArrears) || 0);
    const months = Math.max(0, Math.round(Number(monthsUnpaid) || 0));
    onUpdate({
      ...student,
      paidThisMonth: paid,
      priorArrears: prior,
      monthsUnpaid: paid >= student.monthlyFee && prior === 0 ? 0 : months,
      lastPaymentDate:
        paid > student.paidThisMonth
          ? new Date().toISOString().slice(0, 10)
          : student.lastPaymentDate,
      notes: notes.trim(),
    });
    onClose();
  };

  const applyPreset = (paid: number, prior: number, months: number, noteText: string) => {
    onUpdate({
      ...student,
      paidThisMonth: paid,
      priorArrears: prior,
      monthsUnpaid: months,
      lastPaymentDate: new Date().toISOString().slice(0, 10),
      notes: noteText,
    });
    onClose();
  };

  const handleCopyReminder = async () => {
    const text = [
      `Assalam-o-Alaikum ${student.name} (${student.id}, Room ${student.room}),`,
      '',
      `This is a polite mess fee reminder from ${meta.hostelName} for ${meta.auditMonth}.`,
      `- Monthly Fee: ${formatPKR(student.monthlyFee)}`,
      `- Paid This Month: ${formatPKR(student.paidThisMonth)}`,
      `- Prior Carried-Forward Dues: ${formatPKR(student.priorArrears)}`,
      `- Total Payable Balance: ${formatPKR(totalArrears)}`,
      '',
      `Please submit the deposit slip to Warden ${meta.wardenName} or the hostel mess office before month-end. Thank you.`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const unpaidStartIdx = Math.max(0, MONTHS.length - Math.min(6, student.monthsUnpaid));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white border-l border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className="font-mono text-slate-700">{student.id}</span>
              <span aria-hidden="true">·</span>
              <span>{student.wing} Wing</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Room {student.room}</span>
            </div>
            <h3
              id="student-drawer-title"
              className="mt-1 text-xl font-semibold tracking-tight text-slate-900"
            >
              {student.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {student.program} <span aria-hidden="true">·</span> {student.semester}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close student account drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Status Banner */}
          <div
            className={`rounded-xl border p-4 ${
              severe
                ? 'border-red-200 bg-red-50/70'
                : highRisk
                ? 'border-amber-200 bg-amber-50/70'
                : status === 'Paid'
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  severe
                    ? 'text-red-800'
                    : highRisk
                    ? 'text-amber-800'
                    : status === 'Paid'
                    ? 'text-emerald-800'
                    : 'text-slate-800'
                }`}
              >
                {status === 'Paid' ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                )}
                {severe
                  ? 'Severe Legacy Defaulter (6+ mo)'
                  : highRisk
                  ? `High-Risk Defaulter (${student.monthsUnpaid} mo unpaid)`
                  : status}
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
                {formatPKR(totalArrears)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 text-xs">
              <div>
                <div className="text-slate-500">This Month Due</div>
                <div className="font-mono font-medium tabular-nums text-slate-900">
                  {formatPKR(currentUnpaid)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Prior Arrears</div>
                <div className="font-mono font-medium tabular-nums text-slate-900">
                  {formatPKR(student.priorArrears)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Last Payment</div>
                <div className="font-mono font-medium tabular-nums text-slate-900">
                  {student.lastPaymentDate || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* 6-Month Visual Payment History */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900 mb-2">
              <span>6-Month Mess Payment Timeline</span>
              <span className="font-normal text-slate-500">
                {student.monthsUnpaid === 0
                  ? 'Current on all cycles'
                  : `${student.monthsUnpaid} month${student.monthsUnpaid === 1 ? '' : 's'} outstanding`}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {MONTHS.map((m, idx) => {
                const isUnpaidMonth =
                  student.monthsUnpaid > 0 && idx >= unpaidStartIdx;
                const isPartialDec =
                  idx === 5 &&
                  student.paidThisMonth > 0 &&
                  student.paidThisMonth < student.monthlyFee;
                return (
                  <div
                    key={m}
                    className={`rounded-lg border px-2 py-2.5 text-center ${
                      isPartialDec
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : isUnpaidMonth
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <div className="text-[11px] font-medium">{m}</div>
                    <div className="mt-1 text-[10px] font-semibold">
                      {isPartialDec ? 'Partial' : isUnpaidMonth ? 'Unpaid' : 'Paid'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick One-Click Actions */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-900">
              Quick Ledger Actions
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  applyPreset(
                    student.monthlyFee,
                    student.priorArrears,
                    student.priorArrears > 0 ? Math.max(0, student.monthsUnpaid - 1) : 0,
                    `Paid ${meta.auditMonth} mess fee (${formatPKR(student.monthlyFee)}).`
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Record Full Month ({formatPKR(student.monthlyFee)})
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(
                    Math.round(student.monthlyFee / 2),
                    student.priorArrears,
                    Math.max(1, student.monthsUnpaid),
                    `Half installment recorded (${formatPKR(student.monthlyFee / 2)}).`
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Record Half ({formatPKR(student.monthlyFee / 2)})
              </button>
              {totalArrears > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    applyPreset(
                      student.monthlyFee,
                      0,
                      0,
                      'Full arrears cleared and receipt verified.'
                    )
                  }
                  className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  Clear Full Arrears
                </button>
              )}
              {totalArrears > 0 && (
                <button
                  type="button"
                  onClick={handleCopyReminder}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  {copiedNotice ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedNotice ? 'Reminder Copied' : 'Copy Fee Reminder'}
                </button>
              )}
            </div>
          </div>

          {/* Detailed Edit Form */}
          <form
            id="student-drawer-form"
            onSubmit={handleSave}
            className="space-y-4 border-t border-slate-200 pt-5"
          >
            <div className="text-xs font-semibold text-slate-900">
              Custom Adjustment &amp; Notes
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  Paid This Mo.
                </span>
                <input
                  type="number"
                  min={0}
                  value={paidThisMonth}
                  onChange={(e) => setPaidThisMonth(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  Prior Arrears
                </span>
                <input
                  type="number"
                  min={0}
                  value={priorArrears}
                  onChange={(e) => setPriorArrears(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  Mo. Unpaid
                </span>
                <input
                  type="number"
                  min={0}
                  max={36}
                  value={monthsUnpaid}
                  onChange={(e) => setMonthsUnpaid(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">
                Warden / Mess Committee Note
              </span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Deposit challan ref, scholarship hold, installment plan..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="student-drawer-form"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Account Changes
          </button>
        </div>
      </div>
    </div>
  );
};
