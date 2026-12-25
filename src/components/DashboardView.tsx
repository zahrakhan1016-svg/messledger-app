import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  AppTab,
  ComputedSlip,
  HostelMeta,
  MatchStatus,
  ReconciliationSummary,
  StudentRecord,
} from '../types';
import { computeWingStats, formatPKR } from '../utils/reconciliation';

interface DashboardViewProps {
  meta: HostelMeta;
  students: StudentRecord[];
  summary: ReconciliationSummary;
  computedSlips: ComputedSlip[];
  onNavigate: (
    tab: AppTab,
    options?: {
      auditFilter?: MatchStatus | 'All';
      ledgerFilter?: 'All' | 'Paid' | 'Partial' | 'Defaulter' | 'HighRisk';
      wingFilter?: StudentRecord['wing'] | 'All';
    }
  ) => void;
  onInspectSlip: (slip: ComputedSlip) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  meta,
  students,
  summary,
  computedSlips,
  onNavigate,
  onInspectSlip,
}) => {
  const [alertFilter, setAlertFilter] = useState<
    'All' | 'Quantity Mismatch' | 'Rate Mismatch' | 'Pending Verification'
  >('All');
  const [hoveredSlice, setHoveredSlice] = useState<'Paid' | 'Partial' | 'Defaulter' | null>(null);

  // Interactive "What-If" Reconciliation Simulator state
  const [simRecoveryPct, setSimRecoveryPct] = useState(50);
  const [simDisallowQty, setSimDisallowQty] = useState(false);
  const [simEnforceRates, setSimEnforceRates] = useState(false);
  const [simProposedFee, setSimProposedFee] = useState(meta.monthlyFeePerStudent);

  const wingStats = useMemo(() => computeWingStats(students), [students]);

  const flaggedSlips = useMemo(() => {
    const disputed = computedSlips.filter((s) => s.status !== 'Matched');
    if (alertFilter === 'All') return disputed;
    return disputed.filter((s) => s.status === alertFilter);
  }, [computedSlips, alertFilter]);

  const maxCashScale = Math.max(
    summary.expectedFee,
    summary.reportedSpend,
    summary.cashCollected,
    summary.verifiedKitchenSpend,
    1
  );

  const pct = (val: number) =>
    `${Math.min(100, Math.max(0, (Math.abs(val) / maxCashScale) * 100))}%`;

  const collectionRate = summary.expectedFee
    ? Math.round((summary.cashCollected / summary.expectedFee) * 100)
    : 0;

  // Interactive Donut SVG Geometry (r = 56, circumference = 2 * pi * 56)
  const r = 56;
  const circ = 2 * Math.PI * r;
  const totalStudents = Math.max(1, summary.studentCount);
  const paidLen = (summary.paidCount / totalStudents) * circ;
  const partialLen = (summary.partialCount / totalStudents) * circ;
  const defaulterLen = (summary.defaulterCount / totalStudents) * circ;

  // What-If Simulator Calculations
  const recoveredArrearsPkr = Math.round(
    summary.currentMonthUnpaid * (simRecoveryPct / 100)
  );
  const feeDeltaPerStudent = simProposedFee - meta.monthlyFeePerStudent;
  const extraFeePoolPkr = feeDeltaPerStudent * summary.studentCount;
  const qtyCreditNotePkr = simDisallowQty ? summary.qtyMismatchPkr : 0;
  const rateCreditNotePkr = simEnforceRates ? summary.rateMismatchPkr : 0;
  // Note: verifiedKitchenSpend already strips qty & rate variance from reportedSpend,
  // so compare against reported spend (excluding pending) OR show direct cash impact:
  const projectedCashVsVerified =
    summary.netCashPosition + recoveredArrearsPkr + extraFeePoolPkr;
  const projectedVendorRecovery = qtyCreditNotePkr + rateCreditNotePkr;
  const projectedGapVsReported =
    summary.cashCollected +
    recoveredArrearsPkr +
    extraFeePoolPkr -
    (summary.reportedSpend - summary.pendingVerificationPkr - projectedVendorRecovery);

  const resetSimulator = () => {
    setSimRecoveryPct(50);
    setSimDisallowQty(false);
    setSimEnforceRates(false);
    setSimProposedFee(meta.monthlyFeePerStudent);
  };

  return (
    <div className="space-y-6">
      {/* Contextual Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {meta.hostelName} <span aria-hidden="true">·</span> {meta.auditMonth}{' '}
            <span aria-hidden="true">·</span> {summary.studentCount} residents at{' '}
            {formatPKR(meta.monthlyFeePerStudent)}/month
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Reconciliation Dashboard
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('ai-explainer')}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Explain Gap with AI
        </button>
      </div>

      {/* 5 Interactive KPI Cards (click to drill down) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => onNavigate('ledger', { ledgerFilter: 'All', wingFilter: 'All' })}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400"
        >
          <div className="text-xs font-medium text-slate-500">Expected Mess Fee</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatPKR(summary.expectedFee)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {summary.studentCount} residents <span aria-hidden="true">·</span> view all
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledger', { ledgerFilter: 'Paid', wingFilter: 'All' })}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-400"
        >
          <div className="text-xs font-medium text-emerald-700">Cash Collected</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            {formatPKR(summary.cashCollected)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {collectionRate}% rate <span aria-hidden="true">·</span> {summary.paidCount} paid
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledger', { ledgerFilter: 'HighRisk', wingFilter: 'All' })}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-amber-400"
        >
          <div className="text-xs font-medium text-amber-700">Unpaid Arrears</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-amber-700">
            {formatPKR(summary.totalArrears)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {summary.highRiskCount} high-risk <span aria-hidden="true">·</span> drill down
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('audit', { auditFilter: 'All' })}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400"
        >
          <div className="text-xs font-medium text-slate-600">Verified Kitchen Spend</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatPKR(summary.verifiedKitchenSpend)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Of {formatPKR(summary.reportedSpend)} reported
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai-explainer')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-red-400"
        >
          <div
            className={`text-xs font-medium ${
              summary.netCashPosition >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {summary.netCashPosition >= 0 ? 'Net Cash Surplus' : 'Net Cash Deficit'}
          </div>
          <div
            className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
              summary.netCashPosition >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatPKR(summary.netCashPosition, true)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Collected minus verified spend
          </div>
        </button>
      </div>

      {/* Reconciliation Bridge */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Reconciliation Bridge
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Cash flow, student receivables, and slip variances are separated so overdue hostel dues are never confused with missing kitchen funds.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            Reported vs. Expected Gap:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatPKR(summary.reportedVsExpectedGap)}
            </strong>
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Track A */}
          <div>
            <div className="text-xs font-semibold text-slate-900">
              (a) Actual Cash Position
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Cash Collected − Verified Spend = Surplus / (Deficit)
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Cash Collected</span>
                  <span className="font-mono font-medium tabular-nums text-emerald-700">
                    {formatPKR(summary.cashCollected)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: pct(summary.cashCollected) }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">− Verified Kitchen Spend</span>
                  <span className="font-mono font-medium tabular-nums text-slate-900">
                    {formatPKR(summary.verifiedKitchenSpend)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-slate-800 transition-all duration-300"
                    style={{ width: pct(summary.verifiedKitchenSpend) }}
                  />
                </div>
              </div>
              <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  = Net Cash {summary.netCashPosition >= 0 ? 'Surplus' : 'Deficit'}
                </span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    summary.netCashPosition >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPKR(summary.netCashPosition, true)}
                </span>
              </div>
            </div>
          </div>

          {/* Track B */}
          <div className="pt-6 lg:pt-0 lg:pl-8">
            <div className="text-xs font-semibold text-slate-900">
              (b) Uncollected Arrears (Separate)
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Recoverable receivables owed by residents
            </p>
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Current-month unpaid fees</span>
                <span className="font-mono font-medium tabular-nums text-amber-700">
                  {formatPKR(summary.currentMonthUnpaid)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Prior months &amp; carry-forward</span>
                <span className="font-mono font-medium tabular-nums text-amber-700">
                  {formatPKR(summary.priorArrearsTotal)}
                </span>
              </div>
              <div className="pt-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Total Student Receivables
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-amber-700">
                  {formatPKR(summary.totalArrears)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ledger', { ledgerFilter: 'Defaulter' })}
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-slate-900 hover:text-slate-600 underline underline-offset-4"
              >
                Inspect {summary.defaulterCount + summary.partialCount} open accounts
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Track C */}
          <div className="pt-6 lg:pt-0 lg:pl-8">
            <div className="text-xs font-semibold text-slate-900">
              (c) Disputed &amp; Unverified Slips
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Reported ({formatPKR(summary.reportedSpend)}) − Verified ({formatPKR(summary.verifiedKitchenSpend)})
            </p>
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                <span className="text-slate-600">
                  Short-weighted qty ({summary.qtyMismatchCount} slips)
                </span>
                <span className="font-mono font-medium tabular-nums text-red-700">
                  {formatPKR(summary.qtyMismatchPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                <span className="text-slate-600">
                  Rate overcharges ({summary.rateMismatchCount} slips)
                </span>
                <span className="font-mono font-medium tabular-nums text-red-700">
                  {formatPKR(summary.rateMismatchPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                <span className="text-slate-600">
                  Pending verification ({summary.pendingCount} slips)
                </span>
                <span className="font-mono font-medium tabular-nums text-amber-700">
                  {formatPKR(summary.pendingVerificationPkr)}
                </span>
              </div>
              <div className="pt-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Total Variance Held Back
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-red-700">
                  {formatPKR(summary.totalSlipDiscrepancyPkr)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Charts Row: Donut Breakdown + Wing-by-Wing Drill-Down */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Donut Chart */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Fee Collection Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Hover or click a segment to filter the resident ledger
            </p>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="18"
                />
                {/* Paid */}
                <circle
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={hoveredSlice === 'Paid' ? 22 : 18}
                  strokeDasharray={`${paidLen} ${circ - paidLen}`}
                  strokeDashoffset={0}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredSlice('Paid')}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() => onNavigate('ledger', { ledgerFilter: 'Paid', wingFilter: 'All' })}
                />
                {/* Partial */}
                <circle
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={hoveredSlice === 'Partial' ? 22 : 18}
                  strokeDasharray={`${partialLen} ${circ - partialLen}`}
                  strokeDashoffset={-paidLen}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredSlice('Partial')}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() => onNavigate('ledger', { ledgerFilter: 'Partial', wingFilter: 'All' })}
                />
                {/* Defaulter */}
                <circle
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={hoveredSlice === 'Defaulter' ? 22 : 18}
                  strokeDasharray={`${defaulterLen} ${circ - defaulterLen}`}
                  strokeDashoffset={-(paidLen + partialLen)}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredSlice('Defaulter')}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() => onNavigate('ledger', { ledgerFilter: 'Defaulter', wingFilter: 'All' })}
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {hoveredSlice === 'Paid'
                    ? summary.paidCount
                    : hoveredSlice === 'Partial'
                    ? summary.partialCount
                    : hoveredSlice === 'Defaulter'
                    ? summary.defaulterCount
                    : `${collectionRate}%`}
                </span>
                <span className="text-[11px] text-slate-500">
                  {hoveredSlice ?? 'Collected'}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5 text-xs">
              {(
                [
                  {
                    key: 'Paid' as const,
                    label: 'Paid in Full',
                    count: summary.paidCount,
                    color: 'bg-emerald-600',
                    text: 'text-emerald-700',
                  },
                  {
                    key: 'Partial' as const,
                    label: 'Partial Payment',
                    count: summary.partialCount,
                    color: 'bg-amber-600',
                    text: 'text-amber-700',
                  },
                  {
                    key: 'Defaulter' as const,
                    label: 'Unpaid / Defaulter',
                    count: summary.defaulterCount,
                    color: 'bg-red-600',
                    text: 'text-red-700',
                  },
                ]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setHoveredSlice(item.key)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() =>
                    onNavigate('ledger', { ledgerFilter: item.key, wingFilter: 'All' })
                  }
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 transition-colors ${
                    hoveredSlice === item.key
                      ? 'border-slate-400 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                    <span className={`h-2.5 w-2.5 rounded-sm ${item.color}`} />
                    {item.label}
                  </span>
                  <span className={`font-mono font-semibold tabular-nums ${item.text}`}>
                    {item.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            Click any resident group to inspect payment timelines or send reminders.
          </div>
        </section>

        {/* Wing-by-Wing Collection Drill-Down */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Collection by Hostel Wing
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Compare Fatima, Ayesha, Khadija &amp; Zainab wings — click any wing to open its filtered roster
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {wingStats.map((w) => (
              <button
                key={w.wing}
                type="button"
                onClick={() =>
                  onNavigate('ledger', { ledgerFilter: 'All', wingFilter: w.wing })
                }
                className="group block w-full text-left rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-slate-400 hover:bg-slate-50/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {w.wing} Wing
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">
                      {w.studentCount} residents
                    </span>
                    {w.highRiskCount > 0 && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-red-700">
                          {w.highRiskCount} high-risk
                        </span>
                      </>
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-slate-700">
                    <span className="font-semibold text-emerald-700">
                      {formatPKR(w.cashCollected)}
                    </span>{' '}
                    <span className="text-slate-400">/ {formatPKR(w.expectedFee)}</span>{' '}
                    <span className="ml-1 font-semibold text-slate-900">
                      ({w.collectionPct}%)
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      w.collectionPct >= 85
                        ? 'bg-emerald-600'
                        : w.collectionPct >= 75
                        ? 'bg-amber-600'
                        : 'bg-red-600'
                    }`}
                    style={{ width: `${w.collectionPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {w.unpaidCount} unpaid, {w.partialCount} partial · Arrears:{' '}
                    <span className="font-mono tabular-nums text-amber-700">
                      {formatPKR(w.totalArrears)}
                    </span>
                  </span>
                  <span className="font-medium text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                    Open wing <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Interactive "What-If" Reconciliation Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-slate-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Interactive Recovery &amp; Fee Simulator
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Test how collecting arrears, enforcing vendor credit notes, or revising the monthly fee changes the balance live.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetSimulator}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Sliders
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">
                  Current-Month Arrears Recovery Rate
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {simRecoveryPct}% ({formatPKR(recoveredArrearsPkr)})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={simRecoveryPct}
                onChange={(e) => setSimRecoveryPct(Number(e.target.value))}
                className="w-full accent-slate-900 cursor-pointer"
                aria-label="Arrears recovery percentage"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">
                  Proposed Monthly Mess Fee (per student)
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatPKR(simProposedFee)}{' '}
                  {extraFeePoolPkr > 0 && (
                    <span className="text-emerald-700">
                      (+{formatPKR(extraFeePoolPkr)} pool)
                    </span>
                  )}
                </span>
              </div>
              <input
                type="range"
                min={meta.monthlyFeePerStudent}
                max={meta.monthlyFeePerStudent + 1500}
                step={50}
                value={simProposedFee}
                onChange={(e) => setSimProposedFee(Number(e.target.value))}
                className="w-full accent-slate-900 cursor-pointer"
                aria-label="Proposed monthly mess fee"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>Current: {formatPKR(meta.monthlyFeePerStudent)}</span>
                <span>{formatPKR(meta.monthlyFeePerStudent + 1500)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={simDisallowQty}
                  onChange={(e) => setSimDisallowQty(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Claim Qty Shortfall Credits (+{formatPKR(summary.qtyMismatchPkr)})
              </label>
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={simEnforceRates}
                  onChange={(e) => setSimEnforceRates(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Cap at Approved Rates (+{formatPKR(summary.rateMismatchPkr)})
              </label>
            </div>
          </div>

          {/* Live Simulated Outcome */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Projected Cash Position (vs. Verified Spend)
              </div>
              <div
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  projectedCashVsVerified >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatPKR(projectedCashVsVerified, true)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Baseline: <span className="font-mono">{formatPKR(summary.netCashPosition, true)}</span>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Arrears collected</span>
                <span className="font-mono font-medium tabular-nums text-emerald-700">
                  +{formatPKR(recoveredArrearsPkr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Fee revision pool impact</span>
                <span className="font-mono font-medium tabular-nums text-emerald-700">
                  +{formatPKR(extraFeePoolPkr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Vendor credit notes claimed</span>
                <span className="font-mono font-medium tabular-nums text-emerald-700">
                  +{formatPKR(projectedVendorRecovery)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                <span>Vs. Reported (excl. pending)</span>
                <span
                  className={`font-mono tabular-nums ${
                    projectedGapVsReported >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPKR(projectedGapVsReported, true)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Disputed / Flagged Deliveries Panel */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Disputed &amp; Flagged Deliveries
              </h3>
              <span className="text-xs font-medium text-red-700 font-mono tabular-nums">
                {summary.flaggedCount} flagged
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any row to open the interactive 3-way receipt inspection drawer
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['All', 'All Flagged'],
                ['Quantity Mismatch', 'Qty Mismatch'],
                ['Rate Mismatch', 'Rate Mismatch'],
                ['Pending Verification', 'Pending'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAlertFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  alertFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {flaggedSlips.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                No flagged slips in this category
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-3">Slip Ref</th>
                  <th className="py-2.5 px-3">Item &amp; Vendor</th>
                  <th className="py-2.5 px-3">Issue</th>
                  <th className="py-2.5 px-3 text-right">Reported</th>
                  <th className="py-2.5 px-3 text-right">Variance</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flaggedSlips.map((slip) => (
                  <tr
                    key={slip.id}
                    onClick={() => onInspectSlip(slip)}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {slip.slipRef}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{slip.item}</div>
                      <div className="text-xs text-slate-500">
                        {slip.vendor} <span aria-hidden="true">·</span> {slip.slipDate}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {slip.status === 'Pending Verification' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Pending Verification
                        </span>
                      ) : slip.status === 'Quantity Mismatch' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Qty Mismatch (−{Math.abs(slip.qtyDiff)} {slip.unit})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                          Rate Mismatch (+{formatPKR(slip.rateDiff)}/{slip.unit})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {formatPKR(slip.reportedTotal)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        slip.status === 'Pending Verification'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {formatPKR(slip.totalVariancePkr)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <span className="text-xs font-medium text-slate-900 underline underline-offset-4">
                        Inspect
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
