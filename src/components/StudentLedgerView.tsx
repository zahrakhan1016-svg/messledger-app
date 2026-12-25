import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { ReconciliationSummary, StudentRecord } from '../types';
import {
  downloadCsv,
  formatPKR,
  getStudentStatus,
  getStudentTotalArrears,
  isHighRiskDefaulter,
} from '../utils/reconciliation';

export type LedgerFilter = 'All' | 'Paid' | 'Partial' | 'Defaulter' | 'HighRisk';
export type WingFilter = StudentRecord['wing'] | 'All';

interface StudentLedgerViewProps {
  students: StudentRecord[];
  summary: ReconciliationSummary;
  monthlyFeeDefault: number;
  initialFilter?: LedgerFilter;
  initialWing?: WingFilter;
  onSelectStudent: (student: StudentRecord) => void;
  onUpdateStudent: (updated: StudentRecord) => void;
  onBulkMarkPaid: (ids: string[]) => void;
  onAddStudent: (student: StudentRecord) => void;
}

type SortField = 'id' | 'name' | 'balance' | 'monthsUnpaid';

const PAGE_SIZE = 20;

export const StudentLedgerView: React.FC<StudentLedgerViewProps> = ({
  students,
  summary,
  monthlyFeeDefault,
  initialFilter = 'All',
  initialWing = 'All',
  onSelectStudent,
  onUpdateStudent,
  onBulkMarkPaid,
  onAddStudent,
}) => {
  const [filter, setFilter] = useState<LedgerFilter>(initialFilter);
  const [wingFilter, setWingFilter] = useState<WingFilter>(initialWing);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('balance');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [copiedBulk, setCopiedBulk] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRoom, setNewRoom] = useState('');
  const [newWing, setNewWing] = useState<StudentRecord['wing']>('Fatima');
  const [newProgram, setNewProgram] = useState('BS Computer Science');
  const [newSemester, setNewSemester] = useState('4th Sem');
  const [newFee, setNewFee] = useState(String(monthlyFeeDefault));
  const [newPaid, setNewPaid] = useState('0');
  const [newPrior, setNewPrior] = useState('0');
  const [newMonths, setNewMonths] = useState('1');

  useEffect(() => {
    setFilter(initialFilter);
    setPage(1);
  }, [initialFilter]);

  useEffect(() => {
    setWingFilter(initialWing);
    setPage(1);
  }, [initialWing]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (wingFilter !== 'All' && s.wing !== wingFilter) return false;
      const status = getStudentStatus(s);
      if (filter === 'Paid' && status !== 'Paid') return false;
      if (filter === 'Partial' && status !== 'Partial') return false;
      if (filter === 'Defaulter' && status !== 'Defaulter') return false;
      if (filter === 'HighRisk' && !isHighRiskDefaulter(s)) return false;

      if (q) {
        return (
          s.id.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.room.toLowerCase().includes(q) ||
          s.wing.toLowerCase().includes(q) ||
          s.program.toLowerCase().includes(q)
        );
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'balance') {
        const diff = getStudentTotalArrears(b) - getStudentTotalArrears(a);
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
      }
      if (sortBy === 'monthsUnpaid') {
        const diff = b.monthsUnpaid - a.monthsUnpaid;
        if (diff !== 0) return diff;
        return getStudentTotalArrears(b) - getStudentTotalArrears(a);
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.id.localeCompare(b.id);
    });

    return list;
  }, [students, filter, wingFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((s) => selectedIds.has(s.id));

  const toggleSelectPage = () => {
    const next = new Set(selectedIds);
    if (allPageSelected) {
      pageRows.forEach((s) => next.delete(s.id));
    } else {
      pageRows.forEach((s) => next.add(s.id));
    }
    setSelectedIds(next);
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const exportRows = (rows: StudentRecord[], filename: string) => {
    downloadCsv(
      filename,
      [
        'ID',
        'Name',
        'Wing',
        'Room',
        'Program',
        'Semester',
        'Monthly Fee (PKR)',
        'Paid This Month (PKR)',
        'Prior Arrears (PKR)',
        'Months Unpaid',
        'Total Arrears (PKR)',
        'Status',
        'Notes',
      ],
      rows.map((s) => [
        s.id,
        s.name,
        s.wing,
        s.room,
        s.program,
        s.semester,
        s.monthlyFee,
        s.paidThisMonth,
        s.priorArrears,
        s.monthsUnpaid,
        getStudentTotalArrears(s),
        getStudentStatus(s),
        s.notes ?? '',
      ])
    );
  };

  const handleBulkCopyReminders = async () => {
    const chosen = students.filter(
      (s) => selectedIds.has(s.id) && getStudentTotalArrears(s) > 0
    );
    const lines = chosen.map(
      (s) =>
        `${s.id} | ${s.name} (${s.room}, ${s.wing} Wing) — Payable: ${formatPKR(
          getStudentTotalArrears(s)
        )}`
    );
    try {
      await navigator.clipboard.writeText(
        `IMSciences Girls Hostel — Mess Fee Reminder List\n${lines.join('\n')}`
      );
      setCopiedBulk(true);
      setTimeout(() => setCopiedBulk(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRoom.trim()) return;
    const nextNum = students.length + 1;
    const id = `IGH-${String(nextNum).padStart(3, '0')}`;
    const fee = Math.max(0, Number(newFee) || monthlyFeeDefault);
    const paid = Math.max(0, Number(newPaid) || 0);
    const prior = Math.max(0, Number(newPrior) || 0);
    const months =
      paid >= fee && prior === 0 ? 0 : Math.max(0, Math.round(Number(newMonths) || 0));
    onAddStudent({
      id,
      name: newName.trim(),
      room: newRoom.trim().toUpperCase(),
      wing: newWing,
      program: newProgram,
      semester: newSemester,
      monthlyFee: fee,
      paidThisMonth: paid,
      monthsUnpaid: months,
      priorArrears: prior,
      lastPaymentDate: paid > 0 ? new Date().toISOString().slice(0, 10) : '—',
      notes: '',
    });
    setNewName('');
    setNewRoom('');
    setNewPaid('0');
    setNewPrior('0');
    setNewMonths('1');
    setShowAddForm(false);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {summary.studentCount} residents <span aria-hidden="true">·</span>{' '}
            {summary.paidCount} paid <span aria-hidden="true">·</span>{' '}
            {summary.partialCount} partial <span aria-hidden="true">·</span>{' '}
            {summary.defaulterCount} unpaid <span aria-hidden="true">·</span>{' '}
            {summary.highRiskCount} high-risk
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Resident Fee &amp; Arrears Ledger
          </h2>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => exportRows(filtered, 'imsciences-girls-hostel-ledger.csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Resident
          </button>
        </div>
      </div>

      {/* Add Resident Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Add Resident Account</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Close add resident form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">Full Name</span>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Sana Afridi"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Wing</span>
              <select
                value={newWing}
                onChange={(e) => setNewWing(e.target.value as StudentRecord['wing'])}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Fatima">Fatima Wing</option>
                <option value="Ayesha">Ayesha Wing</option>
                <option value="Khadija">Khadija Wing</option>
                <option value="Zainab">Zainab Wing</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Room No.</span>
              <input
                required
                value={newRoom}
                onChange={(e) => setNewRoom(e.target.value)}
                placeholder="F-105"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Program</span>
              <input
                value={newProgram}
                onChange={(e) => setNewProgram(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Semester</span>
              <input
                value={newSemester}
                onChange={(e) => setNewSemester(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Monthly Fee (PKR)</span>
              <input
                type="number"
                min={0}
                value={newFee}
                onChange={(e) => setNewFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Paid Now (PKR)</span>
              <input
                type="number"
                min={0}
                value={newPaid}
                onChange={(e) => setNewPaid(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Prior Arrears</span>
              <input
                type="number"
                min={0}
                value={newPrior}
                onChange={(e) => setNewPrior(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Months Unpaid</span>
              <input
                type="number"
                min={0}
                max={24}
                value={newMonths}
                onChange={(e) => setNewMonths(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Save Resident
            </button>
          </div>
        </form>
      )}

      {/* Search & Multi-Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['All', `All (${summary.studentCount})`],
              ['Paid', `Paid (${summary.paidCount})`],
              ['Partial', `Partial (${summary.partialCount})`],
              ['Defaulter', `Defaulter (${summary.defaulterCount})`],
              ['HighRisk', `High-Risk (${summary.highRiskCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFilter(key);
                setPage(1);
              }}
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, ID, room, program..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm text-slate-900 sm:w-56"
            />
          </div>
          <select
            value={wingFilter}
            onChange={(e) => {
              setWingFilter(e.target.value as WingFilter);
              setPage(1);
            }}
            aria-label="Filter by hostel wing"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="All">All Wings</option>
            <option value="Fatima">Fatima Wing</option>
            <option value="Ayesha">Ayesha Wing</option>
            <option value="Khadija">Khadija Wing</option>
            <option value="Zainab">Zainab Wing</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortField)}
            aria-label="Sort ledger by"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="balance">Sort: Highest Arrears</option>
            <option value="monthsUnpaid">Sort: Months Unpaid</option>
            <option value="id">Sort: Student ID</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Contextual Batch Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-3 text-xs text-white">
          <span className="font-medium">
            {selectedIds.size} resident{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onBulkMarkPaid(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Mark Selected Paid
            </button>
            <button
              type="button"
              onClick={handleBulkCopyReminders}
              className="inline-flex items-center gap-1 rounded-md bg-slate-700 px-3 py-1.5 font-medium text-white hover:bg-slate-600"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copiedBulk ? 'Copied Reminders' : 'Copy Reminder List'}
            </button>
            <button
              type="button"
              onClick={() =>
                exportRows(
                  students.filter((s) => selectedIds.has(s.id)),
                  'selected-residents.csv'
                )
              }
              className="inline-flex items-center gap-1 rounded-md bg-slate-700 px-3 py-1.5 font-medium text-white hover:bg-slate-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-300 hover:text-white underline underline-offset-4 ml-1"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    aria-label="Select all residents on this page"
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="py-2.5 px-3">Resident ID &amp; Name</th>
                <th className="py-2.5 px-3">Wing / Room</th>
                <th className="py-2.5 px-3 text-right">Monthly Fee</th>
                <th className="py-2.5 px-3 text-right">Paid This Mo.</th>
                <th className="py-2.5 px-3 text-right">Mo. Unpaid</th>
                <th className="py-2.5 px-3 text-right">Total Arrears</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    No resident records match the current filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((student) => {
                  const status = getStudentStatus(student);
                  const totalArrears = getStudentTotalArrears(student);
                  const highRisk = isHighRiskDefaulter(student);
                  const severe = totalArrears >= 70000;
                  const checked = selectedIds.has(student.id);

                  return (
                    <tr
                      key={student.id}
                      onClick={() => onSelectStudent(student)}
                      className={`cursor-pointer transition-colors ${
                        checked
                          ? 'bg-slate-100/80'
                          : severe
                          ? 'bg-red-50/50 hover:bg-red-50/80'
                          : highRisk
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td
                        className="py-2.5 pl-4 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(student.id)}
                          aria-label={`Select ${student.name}`}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">
                            {student.id}
                          </span>
                          <span className="font-medium text-slate-900">
                            {student.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {student.program} <span aria-hidden="true">·</span>{' '}
                          {student.semester}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">
                          {student.wing}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {student.room}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatPKR(student.monthlyFee)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatPKR(student.paidThisMonth)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {student.monthsUnpaid}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          severe
                            ? 'text-red-700'
                            : totalArrears > 0
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {totalArrears > 0 ? formatPKR(totalArrears) : '—'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {severe ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            High-Risk Defaulter
                          </span>
                        ) : status === 'Paid' ? (
                          <span className="text-xs font-medium text-emerald-700">
                            Paid
                          </span>
                        ) : status === 'Partial' ? (
                          <span className="text-xs font-medium text-amber-700">
                            Partial
                          </span>
                        ) : (
                          <span
                            className={`text-xs font-medium ${
                              highRisk ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {highRisk ? 'Defaulter · 3+ mo' : 'Defaulter'}
                          </span>
                        )}
                      </td>
                      <td
                        className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-3">
                          {totalArrears > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStudent({
                                  ...student,
                                  paidThisMonth: student.monthlyFee,
                                  monthsUnpaid: 0,
                                  priorArrears: 0,
                                  lastPaymentDate: new Date().toISOString().slice(0, 10),
                                  notes: 'Cleared in full.',
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4"
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}{' '}
            residents
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="font-mono tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
