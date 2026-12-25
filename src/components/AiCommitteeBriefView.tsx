import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  EyeOff,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import type {
  CommitteeBriefResponse,
  ComputedSlip,
  HostelMeta,
  ReconciliationSummary,
  StudentRecord,
} from '../types';
import {
  buildSampleCommitteeBriefPreview,
  generateCommitteeBriefWithAi,
  type AiApiError,
} from '../utils/aiClient';
import {
  buildDefaulterBuckets,
  formatPKR,
  getStudentTotalArrears,
  isHighRiskDefaulter,
} from '../utils/reconciliation';

interface AiCommitteeBriefViewProps {
  meta: HostelMeta;
  summary: ReconciliationSummary;
  students: StudentRecord[];
  computedSlips: ComputedSlip[];
  aiConfigured: boolean | null;
}

export const AiCommitteeBriefView: React.FC<AiCommitteeBriefViewProps> = ({
  meta,
  summary,
  students,
  computedSlips,
  aiConfigured,
}) => {
  const [anonymized, setAnonymized] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [report, setReport] = useState<CommitteeBriefResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setIsSamplePreview(false);

    const defaulterBuckets = buildDefaulterBuckets(students);
    const highRiskList = students
      .filter((s) => isHighRiskDefaulter(s))
      .sort((a, b) => getStudentTotalArrears(b) - getStudentTotalArrears(a))
      .slice(0, 12)
      .map((s) => ({
        id: s.id,
        displayLabel: anonymized ? s.id : `${s.id} — ${s.name}`,
        room: anonymized ? 'Redacted' : s.room,
        monthsUnpaid: s.monthsUnpaid,
        totalOwedPkr: getStudentTotalArrears(s),
      }));

    const openDisputes = computedSlips
      .filter((s) => s.status !== 'Matched')
      .map((s) => ({
        slipRef: s.slipRef,
        item: s.item,
        status: s.status,
        totalVariancePkr: s.totalVariancePkr,
        qualityNote: s.qualityNote,
      }));

    try {
      const data = await generateCommitteeBriefWithAi({
        meta,
        summary,
        anonymized,
        defaulterBuckets,
        highRiskList,
        openDisputes,
      });
      setReport(data);
    } catch (err) {
      const apiErr = err as AiApiError;
      setError(apiErr.message || 'Unable to generate monthly committee brief.');
    } finally {
      setLoading(false);
    }
  };

  const handleSamplePreview = () => {
    setError(null);
    setIsSamplePreview(true);
    setReport(
      buildSampleCommitteeBriefPreview(
        meta,
        summary,
        students,
        computedSlips,
        anonymized
      )
    );
  };

  const buildReportText = () => {
    if (!report) return '';
    return [
      report.title,
      `Period: ${report.period}`,
      `Prepared For: ${report.preparedFor}`,
      '',
      '1. EXECUTIVE OVERVIEW',
      report.executiveOverview,
      '',
      '2. FEE COLLECTION & ARREARS',
      report.feeCollectionSection,
      ...report.defaulterSummary.map(
        (b) => `- ${b.label}: ${b.count} students | ${formatPKR(b.totalOwedPkr)} (${b.note})`
      ),
      '',
      '3. VERIFIED SPENDING & 3-WAY AUDIT',
      report.spendingAndAuditSection,
      '',
      '4. OPEN DISPUTES',
      ...report.openDisputes.map(
        (d) =>
          `- ${d.slipRef} | ${d.item} | ${d.issue} | ${formatPKR(d.amountAtRiskPkr)} | ${d.recommendedAction}`
      ),
      '',
      '5. COMMITTEE RECOMMENDATIONS',
      ...report.committeeRecommendations.map((r, i) => `${i + 1}. ${r}`),
      '',
      report.closingStatement,
    ].join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard permission denied. Use Print Summary or select text manually.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4 no-print">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Monthly Governance Report <span aria-hidden="true">·</span> {meta.auditMonth}
            {aiConfigured === false && (
              <>
                {' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700">Live API key not configured</span>
              </>
            )}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Monthly Audit &amp; Committee Brief
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? 'Generating...' : 'Generate Brief'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleSamplePreview}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Preview Sample Report
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={anonymized}
            onChange={(e) => setAnonymized(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          <EyeOff className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span>Anonymize student names by ID (e.g., MS-014)</span>
        </label>

        {report && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied ? 'Copied Report' : 'Copy Report'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Summary
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2 no-print"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleSamplePreview}
            className="text-xs font-medium underline underline-offset-4 hover:text-red-950"
          >
            Load sample monthly committee brief preview instead
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-700" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Drafting committee transparency brief...
          </p>
        </div>
      )}

      {!loading && !report && (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            Ready to compile your monthly transparency brief
          </p>
          <p className="mx-auto mt-1 max-w-lg text-xs text-slate-500">
            Produces a copyable, print-ready summary covering fee collection, anonymized defaulter categories, verified kitchen spending, open 3-way disputes, and committee recommendations.
          </p>
        </div>
      )}

      {!loading && report && (
        <article className="print-container rounded-xl border border-slate-200 bg-white p-8 space-y-6">
          <header className="border-b border-slate-200 pb-5">
            {isSamplePreview && (
              <p className="mb-2 text-xs font-medium text-amber-700 no-print">
                Sample preview output (not generated by live API)
              </p>
            )}
            <p className="text-xs font-medium text-slate-500">
              {report.period} <span aria-hidden="true">·</span> {anonymized ? 'Anonymized IDs' : 'Full Names Included'}
            </p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {report.title}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Prepared for: {report.preparedFor}
            </p>
          </header>

          {/* Compact key metrics strip for print & review */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-slate-200 pb-5 print-break-avoid">
            <div>
              <div className="text-[11px] font-medium text-slate-500">Expected Fee</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatPKR(summary.expectedFee)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Cash Collected</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-700">
                {formatPKR(summary.cashCollected)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Verified Spend</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatPKR(summary.verifiedKitchenSpend)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Total Receivables</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-amber-700">
                {formatPKR(summary.totalArrears)}
              </div>
            </div>
          </div>

          <section className="space-y-2 print-break-avoid">
            <h4 className="text-sm font-semibold text-slate-900">
              1. Executive Overview
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">
              {report.executiveOverview}
            </p>
          </section>

          <section className="space-y-3 print-break-avoid">
            <h4 className="text-sm font-semibold text-slate-900">
              2. Fee Collection &amp; Defaulter Categories
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">
              {report.feeCollectionSection}
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-500">
                    <th className="py-2 pl-4 pr-3">Category</th>
                    <th className="py-2 px-3 text-right">Students</th>
                    <th className="py-2 px-3 text-right">Total Owed</th>
                    <th className="py-2 pl-3 pr-4">Recovery Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.defaulterSummary.map((b, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pl-4 pr-3 font-medium text-slate-900">
                        {b.label}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {b.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-amber-700 whitespace-nowrap">
                        {formatPKR(b.totalOwedPkr)}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-slate-600">{b.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2 print-break-avoid">
            <h4 className="text-sm font-semibold text-slate-900">
              3. Verified Spending &amp; 3-Way Slip Audit
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">
              {report.spendingAndAuditSection}
            </p>
          </section>

          <section className="space-y-3 print-break-avoid">
            <h4 className="text-sm font-semibold text-slate-900">
              4. Open Disputes &amp; Unverified Slips
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-500">
                    <th className="py-2 pl-4 pr-3">Slip Ref</th>
                    <th className="py-2 px-3">Item</th>
                    <th className="py-2 px-3">Issue</th>
                    <th className="py-2 px-3 text-right">Amount Held</th>
                    <th className="py-2 pl-3 pr-4">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.openDisputes.map((d, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pl-4 pr-3 font-mono text-slate-600 whitespace-nowrap">
                        {d.slipRef}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {d.item}
                      </td>
                      <td className="py-2.5 px-3 text-red-700 whitespace-nowrap">
                        {d.issue}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-red-700 whitespace-nowrap">
                        {formatPKR(d.amountAtRiskPkr)}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-slate-600">
                        {d.recommendedAction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2 print-break-avoid">
            <h4 className="text-sm font-semibold text-slate-900">
              5. Committee Recommendations
            </h4>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-700">
              {report.committeeRecommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </section>

          <footer className="border-t border-slate-200 pt-4 text-xs text-slate-500 print-break-avoid">
            <p>{report.closingStatement}</p>
            <div className="mt-8 grid grid-cols-3 gap-6 pt-4 text-center">
              <div className="border-t border-slate-300 pt-2">
                Provost Signature ({meta.provostName})
              </div>
              <div className="border-t border-slate-300 pt-2">
                Warden Signature ({meta.wardenName})
              </div>
              <div className="border-t border-slate-300 pt-2">
                Student Mess Committee Rep.
              </div>
            </div>
          </footer>
        </article>
      )}
    </div>
  );
};
