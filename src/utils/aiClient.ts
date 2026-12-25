import type {
  CommitteeBriefResponse,
  ComputedSlip,
  HostelMeta,
  OcrExtractResponse,
  ReconciliationSummary,
  StudentRecord,
  VarianceExplainerResponse,
} from '../types';
import {
  buildDefaulterBuckets,
  formatPKR,
  getStudentTotalArrears,
} from './reconciliation';

export interface AiApiError extends Error {
  code?: string;
  status?: number;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    const err = new Error(
      data.error || `Request failed with status ${res.status}.`
    ) as AiApiError;
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function checkAiStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export function extractReceiptWithAi(payload: {
  rawText?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<OcrExtractResponse> {
  return postJson<OcrExtractResponse>('/api/ai/ocr-extract', payload);
}

export function explainVarianceWithAi(payload: {
  meta: HostelMeta;
  summary: ReconciliationSummary;
  topDefaulters: Array<{
    id: string;
    name: string;
    room: string;
    monthsUnpaid: number;
    totalOwedPkr: number;
    notes?: string;
  }>;
  flaggedSlips: Array<{
    slipRef: string;
    item: string;
    vendor: string;
    status: string;
    dispatchedQty: number;
    receivedQty: number | null;
    unit: string;
    slipRate: number;
    approvedRate: number | null;
    reportedTotal: number;
    totalVariancePkr: number;
    qualityNote: string;
  }>;
}): Promise<VarianceExplainerResponse> {
  return postJson<VarianceExplainerResponse>('/api/ai/explain-variance', payload);
}

export function generateCommitteeBriefWithAi(payload: {
  meta: HostelMeta;
  summary: ReconciliationSummary;
  anonymized: boolean;
  defaulterBuckets: ReturnType<typeof buildDefaulterBuckets>;
  highRiskList: Array<{
    id: string;
    displayLabel: string;
    room: string;
    monthsUnpaid: number;
    totalOwedPkr: number;
  }>;
  openDisputes: Array<{
    slipRef: string;
    item: string;
    status: string;
    totalVariancePkr: number;
    qualityNote: string;
  }>;
}): Promise<CommitteeBriefResponse> {
  return postJson<CommitteeBriefResponse>('/api/ai/committee-brief', payload);
}

// Explicit, user-triggered sample previews so the UI can still be inspected
// if no GEMINI_API_KEY is configured on the server.
export function buildSampleOcrPreview(): OcrExtractResponse {
  return {
    slipRef: 'DSP-1214',
    slipDate: '2026-12-24',
    vendor: 'Khyber Wholesale Provisions',
    currency: 'PKR',
    sourceSummary: 'Sample preview extraction for IMSciences Girls Hostel dispatch slip.',
    items: [
      {
        item: 'Basmati Rice (Sella)',
        quantity: 50,
        unit: 'kg',
        unitPrice: 310,
        total: 15500,
        note: '1 sack of 50 kg',
      },
      {
        item: 'Cooking Oil (Tin 16L)',
        quantity: 2,
        unit: 'tin',
        unitPrice: 8200,
        total: 16400,
        note: 'Check approved rate (PKR 7,840/tin)',
      },
      {
        item: 'Chickpeas (Safaid Chana)',
        quantity: 25,
        unit: 'kg',
        unitPrice: 340,
        total: 8500,
        note: 'Verify net sack weight at kitchen scale',
      },
    ],
  };
}

export function buildSampleVariancePreview(
  summary: ReconciliationSummary
): VarianceExplainerResponse {
  const gap = Math.abs(summary.netCashPosition);
  return {
    headline: `${formatPKR(summary.netCashPosition)} cash position separated cleanly from ${formatPKR(summary.totalArrears)} in student receivables`,
    executiveSummary: `On paper, reported dispatch expenses (${formatPKR(summary.reportedSpend)}) exceed expected monthly mess fees (${formatPKR(summary.expectedFee)}) by ${formatPKR(summary.reportedVsExpectedGap)}. After 3-way receipt verification, verified kitchen spend is ${formatPKR(summary.verifiedKitchenSpend)}, leaving ${formatPKR(summary.totalSlipDiscrepancyPkr)} in unverified or disputed slip variances. On a strict cash basis (${formatPKR(summary.cashCollected)} collected minus ${formatPKR(summary.verifiedKitchenSpend)} verified spend), the net cash gap is ${formatPKR(summary.netCashPosition)}.`,
    gapBreakdown: [
      {
        category: 'Short-Weighted Deliveries (Qty Mismatch)',
        amountPkr: summary.qtyMismatchPkr,
        shareLabel: `${summary.reportedSpend ? Math.round((summary.qtyMismatchPkr / Math.max(1, summary.totalSlipDiscrepancyPkr)) * 100) : 0}% of slip variance`,
        explanation:
          'Items billed on provost dispatch slips where the cook confirmed a lower physical weight or count on arrival (atta, chicken, lentils, produce).',
      },
      {
        category: 'Rate Overcharges vs. Approved Tender',
        amountPkr: summary.rateMismatchPkr,
        shareLabel: `${summary.reportedSpend ? Math.round((summary.rateMismatchPkr / Math.max(1, summary.totalSlipDiscrepancyPkr)) * 100) : 0}% of slip variance`,
        explanation:
          'Delivered items billed above approved market/committee rates (cooking oil, milk, sugar, tea/spices).',
      },
      {
        category: 'Pending Cook Verification',
        amountPkr: summary.pendingVerificationPkr,
        shareLabel: `${summary.reportedSpend ? Math.round((summary.pendingVerificationPkr / Math.max(1, summary.totalSlipDiscrepancyPkr)) * 100) : 0}% of slip variance`,
        explanation:
          'Dispatch slips logged without a matching cook signature or receiving scale photo.',
      },
      {
        category: 'Verified Operational Overrun vs. Fee Pool',
        amountPkr: Math.max(0, summary.verifiedOverrunVsExpected),
        shareLabel: 'Structural cost gap',
        explanation: `Even after disallowing all disputed variances, verified kitchen spend (${formatPKR(summary.verifiedKitchenSpend)}) exceeds the expected ${formatPKR(summary.expectedFee)} fee pool, indicating the monthly per-student fee may need committee review.`,
      },
    ],
    receivablesNote: `Uncollected student arrears total ${formatPKR(summary.totalArrears)} (${formatPKR(summary.currentMonthUnpaid)} from this month plus ${formatPKR(summary.priorArrearsTotal)} carried forward from prior months across ${summary.highRiskCount} high-risk accounts). These receivables are recoverable assets owed by students — they should NEVER be conflated with missing kitchen cash (${formatPKR(gap)}).`,
    provostQuestions: [
      'Why were cooking oil, fresh milk, sugar, and tea/spices approved above the committee benchmark rates without written variation memos?',
      'Have vendor credit notes been requested for the short-weighted atta, chicken, daal, and produce deliveries?',
      'Can all future dispatch slips be issued with pre-numbered carbon copies matched to market tender rates?',
    ],
    wardenQuestions: [
      'What recovery schedule or hostel clearance holds are currently active for accounts owing PKR 70,000+ over 6 months?',
      'Do the carried-forward prior arrears include separate fine/guest-meal ledgers that should be itemized on individual student challans?',
      'When will the remaining current-month partial balances and unpaid accounts be reconciled before next month opens?',
    ],
    cookQuestions: [
      'Can tare-weight photos and signed receiving notes be uploaded immediately for the pending LPG cylinder and breakfast bakery slips?',
      'Were any spoiled produce items returned directly to the vendor driver, and was a replacement slip issued?',
      'Is the kitchen platform scale calibrated monthly in the presence of a student mess committee representative?',
    ],
    immediateActions: [
      `Hold vendor payouts on the ${summary.qtyMismatchCount} quantity-mismatch and ${summary.rateMismatchCount} rate-mismatch slips until credit notes are issued.`,
      `Require cook sign-off and photo proof on ${summary.pendingCount} pending slips (${formatPKR(summary.pendingVerificationPkr)}) within 48 hours.`,
      `Issue itemized recovery notices to the ${summary.highRiskCount} high-risk defaulter accounts representing the bulk of ${formatPKR(summary.totalArrears)} in receivables.`,
      'Schedule a joint committee pricing review comparing the current monthly fee per student against verified food cost per resident.',
    ],
  };
}

export function buildSampleCommitteeBriefPreview(
  meta: HostelMeta,
  summary: ReconciliationSummary,
  students: StudentRecord[],
  computedSlips: ComputedSlip[],
  anonymized: boolean
): CommitteeBriefResponse {
  const buckets = buildDefaulterBuckets(students);
  const disputes = computedSlips
    .filter((s) => s.status !== 'Matched')
    .map((s) => ({
      slipRef: s.slipRef,
      item: s.item,
      issue: `${s.status}${s.hasDualMismatch ? ' + Rate Mismatch' : ''}`,
      amountAtRiskPkr: s.totalVariancePkr,
      recommendedAction:
        s.status === 'Pending Verification'
          ? 'Obtain signed kitchen receiving log before disbursement.'
          : s.status === 'Quantity Mismatch'
          ? 'Request vendor credit note for short-weighted quantity.'
          : 'Adjust invoice down to approved committee rate.',
    }));

  const topTwo = students
    .filter((s) => getStudentTotalArrears(s) >= 70000)
    .map((s) => (anonymized ? s.id : `${s.id} (${s.name})`))
    .join(' and ');

  return {
    title: `${meta.hostelName} — Monthly Mess Transparency & Audit Brief`,
    period: meta.auditMonth,
    preparedFor: `Provost (${meta.provostName}), Warden (${meta.wardenName}) & Student Mess Committee`,
    executiveOverview: `For ${meta.auditMonth}, expected mess revenue across ${summary.studentCount} residents at ${formatPKR(meta.monthlyFeePerStudent)}/student was ${formatPKR(summary.expectedFee)}. Actual cash collected reached ${formatPKR(summary.cashCollected)} (${Math.round((summary.cashCollected / Math.max(1, summary.expectedFee)) * 100)}% current-month collection). Reported dispatch expenses totaled ${formatPKR(summary.reportedSpend)}, of which ${formatPKR(summary.verifiedKitchenSpend)} passed 3-way verification and ${formatPKR(summary.totalSlipDiscrepancyPkr)} remains disputed or pending verification. Separating cash flow from student receivables, the net cash position stands at ${formatPKR(summary.netCashPosition)}.`,
    feeCollectionSection: `${summary.paidCount} students paid in full, ${summary.partialCount} made partial payments, and ${summary.defaulterCount} remained unpaid for the current cycle, leaving ${formatPKR(summary.currentMonthUnpaid)} uncollected for ${meta.auditMonth}. Combined with ${formatPKR(summary.priorArrearsTotal)} in carried-forward arrears, total mess receivables stand at ${formatPKR(summary.totalArrears)}. ${topTwo ? `Two legacy 6-month accounts (${topTwo}) alone represent a disproportionate share of long-term arrears and require formal clearance review.` : ''}`,
    defaulterSummary: buckets,
    spendingAndAuditSection: `Out of ${computedSlips.length} dispatch entries totaling ${formatPKR(summary.reportedSpend)}, ${summary.matchedSlipsCount} matched both quantity and approved rate. Flagged variances total ${formatPKR(summary.totalSlipDiscrepancyPkr)}: ${formatPKR(summary.qtyMismatchPkr)} from short-weighted deliveries, ${formatPKR(summary.rateMismatchPkr)} from billing above approved market rates, and ${formatPKR(summary.pendingVerificationPkr)} awaiting cook sign-off.`,
    openDisputes: disputes,
    committeeRecommendations: [
      'Enforce mandatory dual sign-off (provost dispatch slip + cook scale receipt photo) prior to vendor cheque release.',
      'Reconcile all pending slips and issue written credit-note requests for every flagged quantity or rate variance before closing the month.',
      'Keep student receivables on a dedicated recovery schedule separate from monthly kitchen operating expenses.',
      `Review whether the ${formatPKR(meta.monthlyFeePerStudent)} monthly mess fee adequately covers verified food inflation based on actual consumption.`,
    ],
    closingStatement: `Note: Prepared from current MessLedger records${anonymized ? ' with student names anonymized by ID' : ''}. Final figures should be countersigned by the Provost, Warden, and two elected student mess committee representatives.`,
  };
}
