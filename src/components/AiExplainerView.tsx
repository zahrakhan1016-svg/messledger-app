import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import type {
  ComputedSlip,
  HostelMeta,
  ReconciliationSummary,
  StudentRecord,
  VarianceExplainerResponse,
} from '../types';
import {
  buildSampleVariancePreview,
  explainVarianceWithAi,
  type AiApiError,
} from '../utils/aiClient';
import { formatPKR, getStudentTotalArrears } from '../utils/reconciliation';

interface AiExplainerViewProps {
  meta: HostelMeta;
  summary: ReconciliationSummary;
  students: StudentRecord[];
  computedSlips: ComputedSlip[];
  aiConfigured: boolean | null;
}

export const AiExplainerView: React.FC<AiExplainerViewProps> = ({
  meta,
  summary,
  students,
  computedSlips,
  aiConfigured,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [result, setResult] = useState<VarianceExplainerResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setIsSamplePreview(false);

    const topDefaulters = [...students]
      .filter((s) => getStudentTotalArrears(s) > 0)
      .sort((a, b) => getStudentTotalArrears(b) - getStudentTotalArrears(a))
      .slice(0, 10)
      .map((s) => ({
        id: s.id,
        name: s.name,
        room: s.room,
        monthsUnpaid: s.monthsUnpaid,
        totalOwedPkr: getStudentTotalArrears(s),
        notes: s.notes,
      }));

    const flaggedSlips = computedSlips
      .filter((s) => s.status !== 'Matched')
      .map((s) => ({
        slipRef: s.slipRef,
        item: s.item,
        vendor: s.vendor,
        status: s.status,
        dispatchedQty: s.dispatchedQty,
        receivedQty: s.receivedQty,
        unit: s.unit,
        slipRate: s.slipRate,
        approvedRate: s.approvedRate,
        reportedTotal: s.reportedTotal,
        totalVariancePkr: s.totalVariancePkr,
        qualityNote: s.qualityNote,
      }));

    try {
      const data = await explainVarianceWithAi({
        meta,
        summary,
        topDefaulters,
        flaggedSlips,
      });
      setResult(data);
    } catch (err) {
      const apiErr = err as AiApiError;
      setError(apiErr.message || 'Unable to generate variance explanation.');
    } finally {
      setLoading(false);
    }
  };

  const handleSamplePreview = () => {
    setError(null);
    setIsSamplePreview(true);
    setResult(buildSampleVariancePreview(summary));
  };

  const buildPlainText = () => {
    if (!result) return '';
    return [
      `${meta.hostelName} — Variance & Mismatch Analysis (${meta.auditMonth})`,
      '',
      result.headline,
      result.executiveSummary,
      '',
      'GAP BREAKDOWN:',
      ...result.gapBreakdown.map(
        (g) => `- ${g.category}: ${formatPKR(g.amountPkr)} (${g.shareLabel}) — ${g.explanation}`
      ),
      '',
      `RECEIVABLES NOTE: ${result.receivablesNote}`,
      '',
      'FOLLOW-UP QUESTIONS FOR PROVOST:',
      ...result.provostQuestions.map((q) => `- ${q}`),
      '',
      'FOLLOW-UP QUESTIONS FOR WARDEN:',
      ...result.wardenQuestions.map((q) => `- ${q}`),
      '',
      'FOLLOW-UP QUESTIONS FOR COOK:',
      ...result.cookQuestions.map((q) => `- ${q}`),
      '',
      'IMMEDIATE ACTIONS:',
      ...result.immediateActions.map((a) => `- ${a}`),
    ].join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard access was denied. Please copy manually.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4 no-print">
        <div>
          <p className="text-xs font-medium text-slate-500">
            AI Audit Analysis <span aria-hidden="true">·</span> Current Gap:{' '}
            <span className="font-mono tabular-nums text-red-700">
              {formatPKR(summary.netCashPosition, true)}
            </span>
            {aiConfigured === false && (
              <>
                {' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700">Live API key not configured</span>
              </>
            )}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            AI Variance &amp; Mismatch Explainer
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? 'Analyzing...' : 'Explain Current Gap'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleSamplePreview}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Preview Sample Output
          </button>
        </div>
      </div>

      {/* Live Snapshot Context Strip */}
      <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 no-print">
        <div>
          <div className="text-xs text-slate-500">Reported Gap vs Fee</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
            {formatPKR(summary.reportedVsExpectedGap)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Short-Weighted Qty</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-red-700">
            {formatPKR(summary.qtyMismatchPkr)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Rate Overcharges</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-red-700">
            {formatPKR(summary.rateMismatchPkr)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Uncollected Arrears</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-amber-700">
            {formatPKR(summary.totalArrears)}
          </div>
        </div>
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
            Load sample variance explanation preview instead
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-700" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Reconciling arrears, short-weights, and rate variances...
          </p>
        </div>
      )}

      {!loading && !result && (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            Generate a plain-language audit explanation
          </p>
          <p className="mx-auto mt-1 max-w-lg text-xs text-slate-500">
            Analyzes your live ledger, student arrears, and flagged dispatch slips to separate uncollected receivables from actual cash deficits and vendor variances — plus targeted follow-up questions for the Provost, Warden, and Cook.
          </p>
        </div>
      )}

      {!loading && result && (
        <article className="print-container rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              {isSamplePreview && (
                <p className="mb-1 text-xs font-medium text-amber-700">
                  Sample preview output (not generated by live API)
                </p>
              )}
              <h3 className="text-lg font-semibold text-slate-900">
                {result.headline}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
                {result.executiveSummary}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 no-print">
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
                {copied ? 'Copied' : 'Copy Analysis'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print
              </button>
            </div>
          </div>

          {/* Gap Breakdown Table */}
          <div className="print-break-avoid">
            <h4 className="text-xs font-semibold text-slate-900 mb-3">
              Exact Gap Breakdown
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pl-4 pr-3">Component</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Share</th>
                    <th className="py-2.5 pl-3 pr-4">Audit Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.gapBreakdown.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pl-4 pr-3 font-medium text-slate-900 whitespace-nowrap">
                        {item.category}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatPKR(item.amountPkr)}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {item.shareLabel}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs text-slate-600 leading-relaxed">
                        {item.explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Receivables Distinction */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 print-break-avoid">
            <div className="text-xs font-semibold text-amber-900">
              Separating Student Receivables from Missing Money
            </div>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
              {result.receivablesNote}
            </p>
          </div>

          {/* Stakeholder Follow-Up Questions */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 pt-2 border-t border-slate-200 print-break-avoid">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Questions for Provost ({meta.provostName})
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 list-disc pl-4">
                {result.provostQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Questions for Warden ({meta.wardenName})
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 list-disc pl-4">
                {result.wardenQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Questions for Cook ({meta.cookHeadName})
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 list-disc pl-4">
                {result.cookQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Immediate Actions */}
          <div className="border-t border-slate-200 pt-4 print-break-avoid">
            <h4 className="text-xs font-semibold text-slate-900">
              Recommended Immediate Actions
            </h4>
            <ol className="mt-2 space-y-1.5 text-xs text-slate-700 list-decimal pl-5">
              {result.immediateActions.map((act, i) => (
                <li key={i}>{act}</li>
              ))}
            </ol>
          </div>
        </article>
      )}
    </div>
  );
};
