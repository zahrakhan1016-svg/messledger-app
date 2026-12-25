import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileBarChart2,
  FileSearch,
  LayoutDashboard,
  Menu,
  Printer,
  RotateCcw,
  ScanText,
  Scale,
  Sliders,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { AiCommitteeBriefView } from './components/AiCommitteeBriefView';
import { AiExplainerView } from './components/AiExplainerView';
import { AiOcrView } from './components/AiOcrView';
import { AuditMatchingView } from './components/AuditMatchingView';
import { DashboardView } from './components/DashboardView';
import { SlipInspectionDrawer } from './components/SlipInspectionDrawer';
import { StudentDetailDrawer } from './components/StudentDetailDrawer';
import {
  StudentLedgerView,
  type LedgerFilter,
  type WingFilter,
} from './components/StudentLedgerView';
import { createDemoState } from './data/demoData';
import type {
  AppState,
  AppTab,
  AuditSlip,
  ComputedSlip,
  HostelMeta,
  MatchStatus,
  StudentRecord,
} from './types';
import { checkAiStatus } from './utils/aiClient';
import { computeReconciliation } from './utils/reconciliation';

const STORAGE_KEY = 'messledger_imsciences_girls_v3';

function loadInitialState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoState();
    const parsed = JSON.parse(raw) as AppState;
    if (
      parsed &&
      parsed.meta &&
      Array.isArray(parsed.students) &&
      Array.isArray(parsed.slips) &&
      parsed.students.every((s) => Boolean(s.wing))
    ) {
      return parsed;
    }
  } catch {
    // Fallback cleanly to fresh IMSciences Girls Hostel demo data
  }
  return createDemoState();
}

const CORE_NAV: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ledger', label: 'Resident Ledger', icon: Users },
  { id: 'audit', label: '3-Way Audit', icon: Scale },
];

const AI_NAV: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ai-ocr', label: 'Receipt OCR', icon: ScanText },
  { id: 'ai-explainer', label: 'Variance Explainer', icon: FileSearch },
  { id: 'ai-brief', label: 'Committee Brief', icon: FileBarChart2 },
];

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: 'Reconciliation Dashboard',
  ledger: 'Resident Fee & Arrears Ledger',
  audit: '3-Way Audit Matching',
  'ai-ocr': 'Receipt & Slip OCR Extractor',
  'ai-explainer': 'AI Variance Explainer',
  'ai-brief': 'Monthly Committee Brief',
};

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [auditFilter, setAuditFilter] = useState<MatchStatus | 'All'>('All');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('All');
  const [wingFilter, setWingFilter] = useState<WingFilter>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  // Slide-over inspection drawers
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [inspectingSlipId, setInspectingSlipId] = useState<string | null>(null);

  // Hostel Settings modal
  const [showSettings, setShowSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<HostelMeta>(state.meta);

  // Toast with Undo capability
  const [toast, setToast] = useState<{ message: string; canUndo: boolean } | null>(null);
  const undoSnapshotRef = useRef<AppState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  useEffect(() => {
    checkAiStatus().then(setAiConfigured);
  }, []);

  const showToast = (message: string, previousState?: AppState) => {
    if (previousState) {
      undoSnapshotRef.current = previousState;
    } else {
      undoSnapshotRef.current = null;
    }
    setToast({ message, canUndo: Boolean(previousState) });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      undoSnapshotRef.current = null;
    }, 4500);
  };

  const handleUndo = () => {
    if (!undoSnapshotRef.current) return;
    setState(undoSnapshotRef.current);
    undoSnapshotRef.current = null;
    setToast({ message: 'Last change undone.', canUndo: false });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  };

  // Global Ctrl+Z / Cmd+Z shortcut when undo snapshot is active
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && undoSnapshotRef.current) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { summary, computedSlips } = useMemo(
    () => computeReconciliation(state.students, state.slips),
    [state.students, state.slips]
  );

  const selectedStudent = useMemo(
    () => state.students.find((s) => s.id === selectedStudentId) ?? null,
    [state.students, selectedStudentId]
  );

  const inspectingSlip = useMemo<ComputedSlip | null>(
    () => computedSlips.find((s) => s.id === inspectingSlipId) ?? null,
    [computedSlips, inspectingSlipId]
  );

  const handleNavigate = (
    tab: AppTab,
    options?: {
      auditFilter?: MatchStatus | 'All';
      ledgerFilter?: LedgerFilter;
      wingFilter?: WingFilter;
    }
  ) => {
    if (options?.auditFilter) setAuditFilter(options.auditFilter);
    else if (tab === 'audit') setAuditFilter('All');

    if (options?.ledgerFilter) setLedgerFilter(options.ledgerFilter);
    else if (tab === 'ledger' && !options) setLedgerFilter('All');

    if (options?.wingFilter) setWingFilter(options.wingFilter);
    else if (tab === 'ledger' && !options) setWingFilter('All');

    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleResetDemo = () => {
    const prev = state;
    const fresh = createDemoState();
    setState(fresh);
    setAuditFilter('All');
    setLedgerFilter('All');
    setWingFilter('All');
    setSelectedStudentId(null);
    setInspectingSlipId(null);
    showToast('Restored IMSciences Girls Hostel demo dataset.', prev);
  };

  const handleUpdateStudent = (updated: StudentRecord) => {
    const prev = state;
    setState((cur) => ({
      ...cur,
      students: cur.students.map((s) => (s.id === updated.id ? updated : s)),
    }));
    showToast(`Updated account for ${updated.name} (${updated.id}).`, prev);
  };

  const handleBulkMarkPaid = (ids: string[]) => {
    const idSet = new Set(ids);
    const prev = state;
    const today = new Date().toISOString().slice(0, 10);
    setState((cur) => ({
      ...cur,
      students: cur.students.map((s) =>
        idSet.has(s.id)
          ? {
              ...s,
              paidThisMonth: s.monthlyFee,
              monthsUnpaid: 0,
              priorArrears: 0,
              lastPaymentDate: today,
              notes: 'Cleared via batch ledger update.',
            }
          : s
      ),
    }));
    showToast(`Marked ${ids.length} resident${ids.length === 1 ? '' : 's'} as paid.`, prev);
  };

  const handleAddStudent = (student: StudentRecord) => {
    const prev = state;
    setState((cur) => ({
      ...cur,
      students: [student, ...cur.students],
    }));
    showToast(`Added ${student.name} (${student.id}) to ${student.wing} Wing.`, prev);
  };

  const handleAddSlip = (slip: AuditSlip) => {
    const prev = state;
    setState((cur) => ({
      ...cur,
      slips: [slip, ...cur.slips],
    }));
    showToast(`Logged ${slip.slipRef} (${slip.item}).`, prev);
  };

  const handleUpdateSlip = (slip: AuditSlip) => {
    const prev = state;
    setState((cur) => ({
      ...cur,
      slips: cur.slips.map((s) => (s.id === slip.id ? slip : s)),
    }));
    showToast(`Saved verification for ${slip.slipRef}.`, prev);
  };

  const handleDeleteSlip = (id: string) => {
    const prev = state;
    const target = state.slips.find((s) => s.id === id);
    setState((cur) => ({
      ...cur,
      slips: cur.slips.filter((s) => s.id !== id),
    }));
    showToast(`Removed ${target?.slipRef ?? 'slip'} from audit log.`, prev);
  };

  const handleImportSlips = (slips: AuditSlip[]) => {
    const prev = state;
    setState((cur) => ({
      ...cur,
      slips: [...slips, ...cur.slips],
    }));
    showToast(`Imported ${slips.length} item${slips.length === 1 ? '' : 's'} into 3-way audit.`, prev);
  };

  const openSettings = () => {
    setSettingsDraft(state.meta);
    setShowSettings(true);
  };

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setState((cur) => ({
      ...cur,
      meta: {
        ...settingsDraft,
        monthlyFeePerStudent: Math.max(100, Number(settingsDraft.monthlyFeePerStudent) || 5750),
      },
    }));
    setShowSettings(false);
    showToast('Hostel audit settings saved.');
  };

  const renderNavItems = (items: typeof CORE_NAV) =>
    items.map(({ id, label, icon: Icon }) => {
      const isActive = activeTab === id;
      return (
        <button
          key={id}
          type="button"
          onClick={() => handleNavigate(id)}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {label}
          </span>
          {id === 'audit' && summary.flaggedCount > 0 && (
            <span
              className={`font-mono text-[11px] tabular-nums ${
                isActive ? 'text-slate-200' : 'text-red-700'
              }`}
            >
              {summary.flaggedCount}
            </span>
          )}
          {id === 'ledger' && summary.highRiskCount > 0 && (
            <span
              className={`font-mono text-[11px] tabular-nums ${
                isActive ? 'text-slate-200' : 'text-amber-700'
              }`}
            >
              {summary.highRiskCount}
            </span>
          )}
        </button>
      );
    });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white no-print">
        <div className="flex h-16 items-center px-6 border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            MessLedger
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Main Navigation">
          <div className="space-y-1">
            <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
              Reconciliation
            </div>
            {renderNavItems(CORE_NAV)}
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
              AI Audit Tools
            </div>
            {renderNavItems(AI_NAV)}
          </div>
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">
                {state.meta.hostelName}
              </div>
              <div className="text-[11px] text-slate-500">
                {state.meta.auditMonth} <span aria-hidden="true">·</span> {summary.studentCount} residents
              </div>
            </div>
            <button
              type="button"
              onClick={openSettings}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 shrink-0"
              aria-label="Edit hostel details"
              title="Edit hostel settings"
            >
              <Sliders className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Load / Reset Demo Data
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-64 flex-col bg-white border-r border-slate-200">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                MessLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-500 hover:text-slate-900"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
              <div className="space-y-1">
                <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
                  Reconciliation
                </div>
                {renderNavItems(CORE_NAV)}
              </div>
              <div className="space-y-1">
                <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
                  AI Audit Tools
                </div>
                {renderNavItems(AI_NAV)}
              </div>
            </nav>
            <div className="border-t border-slate-200 p-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettings();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                Hostel Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  handleResetDemo();
                  setMobileMenuOpen(false);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Load / Reset Demo Data
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">IMSciences Girls Hostel</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-medium text-slate-900">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Summary
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              meta={state.meta}
              students={state.students}
              summary={summary}
              computedSlips={computedSlips}
              onNavigate={handleNavigate}
              onInspectSlip={(slip) => setInspectingSlipId(slip.id)}
            />
          )}
          {activeTab === 'ledger' && (
            <StudentLedgerView
              students={state.students}
              summary={summary}
              monthlyFeeDefault={state.meta.monthlyFeePerStudent}
              initialFilter={ledgerFilter}
              initialWing={wingFilter}
              onSelectStudent={(s) => setSelectedStudentId(s.id)}
              onUpdateStudent={handleUpdateStudent}
              onBulkMarkPaid={handleBulkMarkPaid}
              onAddStudent={handleAddStudent}
            />
          )}
          {activeTab === 'audit' && (
            <AuditMatchingView
              computedSlips={computedSlips}
              summary={summary}
              initialFilter={auditFilter}
              onInspectSlip={(slip) => setInspectingSlipId(slip.id)}
              onAddSlip={handleAddSlip}
              onDeleteSlip={handleDeleteSlip}
            />
          )}
          {activeTab === 'ai-ocr' && (
            <AiOcrView
              aiConfigured={aiConfigured}
              onImportSlips={handleImportSlips}
            />
          )}
          {activeTab === 'ai-explainer' && (
            <AiExplainerView
              meta={state.meta}
              summary={summary}
              students={state.students}
              computedSlips={computedSlips}
              aiConfigured={aiConfigured}
            />
          )}
          {activeTab === 'ai-brief' && (
            <AiCommitteeBriefView
              meta={state.meta}
              summary={summary}
              students={state.students}
              computedSlips={computedSlips}
              aiConfigured={aiConfigured}
            />
          )}
        </main>
      </div>

      {/* Interactive Student Account Drawer */}
      <StudentDetailDrawer
        student={selectedStudent}
        meta={state.meta}
        onClose={() => setSelectedStudentId(null)}
        onUpdate={handleUpdateStudent}
      />

      {/* Interactive 3-Way Slip Inspection Drawer */}
      <SlipInspectionDrawer
        slip={inspectingSlip}
        cookName={state.meta.cookHeadName}
        onClose={() => setInspectingSlipId(null)}
        onSave={handleUpdateSlip}
        onDelete={handleDeleteSlip}
      />

      {/* Hostel Settings Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hostel-settings-title"
          onClick={() => setShowSettings(false)}
        >
          <form
            onSubmit={saveSettings}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="hostel-settings-title" className="text-base font-semibold text-slate-900">
                Hostel Audit Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="text-slate-400 hover:text-slate-800"
                aria-label="Close settings"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Hostel Name</span>
              <input
                value={settingsDraft.hostelName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, hostelName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Audit Month</span>
                <input
                  value={settingsDraft.auditMonth}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, auditMonth: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Default Fee (PKR)</span>
                <input
                  type="number"
                  min={100}
                  value={settingsDraft.monthlyFeePerStudent}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      monthlyFeePerStudent: Number(e.target.value) || 5750,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Provost</span>
                <input
                  value={settingsDraft.provostName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, provostName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Warden</span>
                <input
                  value={settingsDraft.wardenName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, wardenName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Head Cook</span>
                <input
                  value={settingsDraft.cookHeadName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, cookHeadName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Save Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Undo-Capable Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg no-print"
        >
          <span>{toast.message}</span>
          {toast.canUndo && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-600"
            >
              <Undo2 className="h-3 w-3" aria-hidden="true" />
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
