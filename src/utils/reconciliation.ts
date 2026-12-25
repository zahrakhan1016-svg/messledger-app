import type {
  AuditSlip,
  ComputedSlip,
  MatchStatus,
  PaymentStatus,
  ReconciliationSummary,
  StudentRecord,
} from '../types';

export function formatPKR(amount: number, showSign = false): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString('en-PK');
  if (rounded < 0) return `−PKR ${abs}`;
  if (showSign && rounded > 0) return `+PKR ${abs}`;
  return `PKR ${abs}`;
}

export function getStudentStatus(student: StudentRecord): PaymentStatus {
  const unpaidThisMonth = Math.max(0, student.monthlyFee - student.paidThisMonth);
  if (unpaidThisMonth <= 0 && student.priorArrears <= 0) return 'Paid';
  if (student.paidThisMonth > 0 && unpaidThisMonth > 0) return 'Partial';
  if (unpaidThisMonth > 0) return 'Defaulter';
  return student.priorArrears > 0 ? 'Defaulter' : 'Paid';
}

export function getStudentCurrentUnpaid(student: StudentRecord): number {
  return Math.max(0, student.monthlyFee - student.paidThisMonth);
}

export function getStudentTotalArrears(student: StudentRecord): number {
  return getStudentCurrentUnpaid(student) + Math.max(0, student.priorArrears);
}

export function isHighRiskDefaulter(student: StudentRecord): boolean {
  const total = getStudentTotalArrears(student);
  return student.monthsUnpaid >= 3 || total > 10000;
}

export function computeSlip(slip: AuditSlip): ComputedSlip {
  const reportedTotal = Math.round(slip.dispatchedQty * slip.slipRate);
  const effectiveApprovedRate =
    slip.approvedRate !== null && slip.approvedRate > 0 ? slip.approvedRate : slip.slipRate;

  if (!slip.verifiedByCook || slip.receivedQty === null) {
    return {
      ...slip,
      reportedTotal,
      verifiedSpend: 0,
      qtyVariancePkr: 0,
      rateVariancePkr: 0,
      pendingPkr: reportedTotal,
      totalVariancePkr: reportedTotal,
      qtyDiff: 0,
      rateDiff: Math.max(0, slip.slipRate - effectiveApprovedRate),
      status: 'Pending Verification',
      hasDualMismatch: false,
    };
  }

  const qtyDiff = slip.dispatchedQty - slip.receivedQty;
  const rateDiff = slip.slipRate - effectiveApprovedRate;
  const hasQtyMismatch = Math.abs(qtyDiff) > 0.001;
  const hasRateMismatch =
    slip.approvedRate !== null && slip.slipRate > slip.approvedRate + 0.01;

  // Value missing/short-weighted units at the slip billed rate (or excess delivered reduces variance)
  const qtyVariancePkr = hasQtyMismatch ? Math.round(qtyDiff * slip.slipRate) : 0;
  // Value rate overcharge strictly on actually received units so variance is never double-counted
  const rateVariancePkr = hasRateMismatch
    ? Math.round(slip.receivedQty * rateDiff)
    : 0;

  // Verified spend = received units valued at approved market rate (or slip rate if within/below approved)
  const unitRateToAllow = hasRateMismatch ? effectiveApprovedRate : slip.slipRate;
  const verifiedSpend = Math.round(slip.receivedQty * unitRateToAllow);

  let status: MatchStatus = 'Matched';
  if (hasQtyMismatch) {
    status = 'Quantity Mismatch';
  } else if (hasRateMismatch) {
    status = 'Rate Mismatch';
  }

  return {
    ...slip,
    reportedTotal,
    verifiedSpend,
    qtyVariancePkr,
    rateVariancePkr,
    pendingPkr: 0,
    totalVariancePkr: qtyVariancePkr + rateVariancePkr,
    qtyDiff,
    rateDiff,
    status,
    hasDualMismatch: hasQtyMismatch && hasRateMismatch,
  };
}

export function computeReconciliation(
  students: StudentRecord[],
  slips: AuditSlip[]
): {
  summary: ReconciliationSummary;
  computedSlips: ComputedSlip[];
} {
  let paidCount = 0;
  let partialCount = 0;
  let defaulterCount = 0;
  let highRiskCount = 0;
  let expectedFee = 0;
  let cashCollected = 0;
  let currentMonthUnpaid = 0;
  let priorArrearsTotal = 0;

  for (const s of students) {
    expectedFee += s.monthlyFee;
    cashCollected += s.paidThisMonth;
    currentMonthUnpaid += getStudentCurrentUnpaid(s);
    priorArrearsTotal += Math.max(0, s.priorArrears);
    const status = getStudentStatus(s);
    if (status === 'Paid') paidCount++;
    else if (status === 'Partial') partialCount++;
    else defaulterCount++;
    if (isHighRiskDefaulter(s)) highRiskCount++;
  }

  const computedSlips = slips.map(computeSlip);
  let reportedSpend = 0;
  let verifiedKitchenSpend = 0;
  let qtyMismatchPkr = 0;
  let rateMismatchPkr = 0;
  let pendingVerificationPkr = 0;
  let matchedSlipsCount = 0;
  let qtyMismatchCount = 0;
  let rateMismatchCount = 0;
  let pendingCount = 0;

  for (const c of computedSlips) {
    reportedSpend += c.reportedTotal;
    verifiedKitchenSpend += c.verifiedSpend;
    qtyMismatchPkr += c.qtyVariancePkr;
    rateMismatchPkr += c.rateVariancePkr;
    pendingVerificationPkr += c.pendingPkr;
    if (c.status === 'Matched') matchedSlipsCount++;
    else if (c.status === 'Quantity Mismatch') qtyMismatchCount++;
    else if (c.status === 'Rate Mismatch') rateMismatchCount++;
    else pendingCount++;
  }

  const totalArrears = currentMonthUnpaid + priorArrearsTotal;
  const totalSlipDiscrepancyPkr =
    qtyMismatchPkr + rateMismatchPkr + pendingVerificationPkr;
  const netCashPosition = cashCollected - verifiedKitchenSpend;
  const reportedVsExpectedGap = reportedSpend - expectedFee;
  const verifiedOverrunVsExpected = verifiedKitchenSpend - expectedFee;

  return {
    computedSlips,
    summary: {
      studentCount: students.length,
      paidCount,
      partialCount,
      defaulterCount,
      highRiskCount,
      expectedFee,
      cashCollected,
      currentMonthUnpaid,
      priorArrearsTotal,
      totalArrears,
      reportedSpend,
      verifiedKitchenSpend,
      qtyMismatchPkr,
      rateMismatchPkr,
      pendingVerificationPkr,
      totalSlipDiscrepancyPkr,
      netCashPosition,
      reportedVsExpectedGap,
      verifiedOverrunVsExpected,
      matchedSlipsCount,
      qtyMismatchCount,
      rateMismatchCount,
      pendingCount,
      flaggedCount: qtyMismatchCount + rateMismatchCount + pendingCount,
    },
  };
}

export function buildDefaulterBuckets(students: StudentRecord[]) {
  const buckets = [
    {
      label: 'Severe Legacy Defaulters (6+ months / PKR 70,000+)',
      count: 0,
      totalOwedPkr: 0,
      note: 'Carried-forward prior-term mess dues, guest meals, and late surcharges requiring formal warden escalation.',
    },
    {
      label: 'High-Risk Defaulters (3–5 months / > PKR 10,000)',
      count: 0,
      totalOwedPkr: 0,
      note: 'Eligible for written notice and parent/guardian fee reminder.',
    },
    {
      label: 'Multi-Month Unpaid (2 months)',
      count: 0,
      totalOwedPkr: 0,
      note: 'Follow-up recovery window before next billing cycle.',
    },
    {
      label: 'Current-Month Unpaid & Partial (1 month)',
      count: 0,
      totalOwedPkr: 0,
      note: 'Standard end-of-month collection pending.',
    },
  ];

  for (const s of students) {
    const owed = getStudentTotalArrears(s);
    if (owed <= 0) continue;
    if (owed >= 70000 || s.monthsUnpaid >= 6) {
      buckets[0].count++;
      buckets[0].totalOwedPkr += owed;
    } else if (s.monthsUnpaid >= 3 || owed > 10000) {
      buckets[1].count++;
      buckets[1].totalOwedPkr += owed;
    } else if (s.monthsUnpaid === 2) {
      buckets[2].count++;
      buckets[2].totalOwedPkr += owed;
    } else {
      buckets[3].count++;
      buckets[3].totalOwedPkr += owed;
    }
  }

  return buckets;
}

export interface WingStat {
  wing: StudentRecord['wing'];
  studentCount: number;
  expectedFee: number;
  cashCollected: number;
  unpaidCount: number;
  partialCount: number;
  highRiskCount: number;
  totalArrears: number;
  collectionPct: number;
}

export function computeWingStats(students: StudentRecord[]): WingStat[] {
  const wings: Array<StudentRecord['wing']> = ['Fatima', 'Ayesha', 'Khadija', 'Zainab'];
  return wings.map((wing) => {
    const group = students.filter((s) => s.wing === wing);
    let expectedFee = 0;
    let cashCollected = 0;
    let unpaidCount = 0;
    let partialCount = 0;
    let highRiskCount = 0;
    let totalArrears = 0;

    for (const s of group) {
      expectedFee += s.monthlyFee;
      cashCollected += s.paidThisMonth;
      const st = getStudentStatus(s);
      if (st === 'Defaulter') unpaidCount++;
      else if (st === 'Partial') partialCount++;
      if (isHighRiskDefaulter(s)) highRiskCount++;
      totalArrears += getStudentTotalArrears(s);
    }

    return {
      wing,
      studentCount: group.length,
      expectedFee,
      cashCollected,
      unpaidCount,
      partialCount,
      highRiskCount,
      totalArrears,
      collectionPct: expectedFee ? Math.round((cashCollected / expectedFee) * 100) : 0,
    };
  });
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

