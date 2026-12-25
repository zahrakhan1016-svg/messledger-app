export type PaymentStatus = 'Paid' | 'Partial' | 'Defaulter';

export interface StudentRecord {
  id: string;
  name: string;
  room: string;
  wing: 'Fatima' | 'Ayesha' | 'Khadija' | 'Zainab';
  program: string;
  semester: string;
  monthlyFee: number;
  paidThisMonth: number;
  monthsUnpaid: number;
  /** Carry-forward balance from prior months, late fines, or legacy guest-meal dues */
  priorArrears: number;
  lastPaymentDate: string;
  notes?: string;
}

export type MatchStatus =
  | 'Matched'
  | 'Quantity Mismatch'
  | 'Rate Mismatch'
  | 'Pending Verification';

export interface AuditSlip {
  id: string;
  slipDate: string;
  slipRef: string;
  vendor: string;
  item: string;
  unit: string;
  dispatchedQty: number;
  slipRate: number;
  /** Actual quantity confirmed by the cook. Null when not yet verified/logged. */
  receivedQty: number | null;
  /** Optional approved market rate per unit for comparison */
  approvedRate: number | null;
  qualityNote: string;
  receiptFileRef: string;
  verifiedByCook: boolean;
}

export interface ComputedSlip extends AuditSlip {
  reportedTotal: number;
  verifiedSpend: number;
  qtyVariancePkr: number;
  rateVariancePkr: number;
  pendingPkr: number;
  totalVariancePkr: number;
  qtyDiff: number;
  rateDiff: number;
  status: MatchStatus;
  hasDualMismatch: boolean;
}

export interface HostelMeta {
  hostelName: string;
  auditMonth: string;
  monthlyFeePerStudent: number;
  provostName: string;
  wardenName: string;
  cookHeadName: string;
}

export interface ReconciliationSummary {
  studentCount: number;
  paidCount: number;
  partialCount: number;
  defaulterCount: number;
  highRiskCount: number;
  expectedFee: number;
  cashCollected: number;
  currentMonthUnpaid: number;
  priorArrearsTotal: number;
  totalArrears: number;
  reportedSpend: number;
  verifiedKitchenSpend: number;
  qtyMismatchPkr: number;
  rateMismatchPkr: number;
  pendingVerificationPkr: number;
  totalSlipDiscrepancyPkr: number;
  netCashPosition: number;
  reportedVsExpectedGap: number;
  verifiedOverrunVsExpected: number;
  matchedSlipsCount: number;
  qtyMismatchCount: number;
  rateMismatchCount: number;
  pendingCount: number;
  flaggedCount: number;
}

export interface ExtractedLineItem {
  item: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  note?: string;
}

export interface OcrExtractResponse {
  slipRef: string;
  slipDate: string;
  vendor: string;
  items: ExtractedLineItem[];
  currency: string;
  sourceSummary: string;
}

export interface VarianceExplainerResponse {
  headline: string;
  executiveSummary: string;
  gapBreakdown: Array<{
    category: string;
    amountPkr: number;
    shareLabel: string;
    explanation: string;
  }>;
  receivablesNote: string;
  provostQuestions: string[];
  wardenQuestions: string[];
  cookQuestions: string[];
  immediateActions: string[];
}

export interface CommitteeBriefResponse {
  title: string;
  period: string;
  preparedFor: string;
  executiveOverview: string;
  feeCollectionSection: string;
  defaulterSummary: Array<{
    label: string;
    count: number;
    totalOwedPkr: number;
    note: string;
  }>;
  spendingAndAuditSection: string;
  openDisputes: Array<{
    slipRef: string;
    item: string;
    issue: string;
    amountAtRiskPkr: number;
    recommendedAction: string;
  }>;
  committeeRecommendations: string[];
  closingStatement: string;
}

export type AppTab =
  | 'dashboard'
  | 'ledger'
  | 'audit'
  | 'ai-ocr'
  | 'ai-explainer'
  | 'ai-brief';

export interface AppState {
  meta: HostelMeta;
  students: StudentRecord[];
  slips: AuditSlip[];
}
