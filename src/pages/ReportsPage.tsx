import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../context/ToastContext';
import { fetchAttendance, fetchStudents } from '../services/academyService';
import { motionTransition, pageVariants } from '../theme/motion';
import {
  ATTENDANCE_STATUS_META,
  DEFAULT_CLASSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type Student,
} from '../types';
import {
  buildDailyTrend,
  calculateAttendancePercentage,
  enrichStudentsWithStats,
  joinAttendanceWithStudents,
} from '../utils/attendance';
import {
  formatDisplayDateIST,
  getCurrentMonthIST,
  getMonthRangeIST,
  getTodayIST,
  getWeekRangeIST,
} from '../utils/date';
import { downloadAttendanceCsv, downloadAttendancePdf } from '../utils/export';

type PeriodPreset = 'daily' | 'weekly' | 'monthly' | 'custom';

export function ReportsPage() {
  const { showToast } = useToast();

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const today = getTodayIST();
  const [preset, setPreset] = useState<PeriodPreset>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthIST());
  const [startDate, setStartDate] = useState<string>(() => getMonthRangeIST(getCurrentMonthIST()).start);
  const [endDate, setEndDate] = useState<string>(() => getMonthRangeIST(getCurrentMonthIST()).end);

  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [studentFilter, setStudentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'ALL'>('ALL');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuList, attList] = await Promise.all([fetchStudents(), fetchAttendance()]);
      setStudents(stuList);
      setAttendance(attList);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const applyPreset = (nextPreset: PeriodPreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'daily') {
      setStartDate(today);
      setEndDate(today);
    } else if (nextPreset === 'weekly') {
      const range = getWeekRangeIST(today);
      setStartDate(range.start);
      setEndDate(range.end);
    } else if (nextPreset === 'monthly') {
      const range = getMonthRangeIST(selectedMonth);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  const handleMonthChange = (ym: string) => {
    setSelectedMonth(ym);
    setPreset('monthly');
    const range = getMonthRangeIST(ym);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const availableClasses = useMemo(() => {
    const set = new Set<string>(DEFAULT_CLASSES);
    for (const s of students) set.add(s.class);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const joinedRecords = useMemo(
    () => joinAttendanceWithStudents(attendance, students),
    [attendance, students]
  );

  const filteredRecords = useMemo(() => {
    return joinedRecords
      .filter((r) => {
        if (startDate && r.attendance_date < startDate) return false;
        if (endDate && r.attendance_date > endDate) return false;
        if (classFilter !== 'ALL' && r.student_class !== classFilter) return false;
        if (studentFilter !== 'ALL' && r.student_id !== studentFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.attendance_date !== b.attendance_date) {
          return b.attendance_date.localeCompare(a.attendance_date);
        }
        return a.student_name.localeCompare(b.student_name);
      });
  }, [joinedRecords, startDate, endDate, classFilter, studentFilter, statusFilter]);

  const metrics = useMemo(() => {
    const uniqueDates = new Set<string>();
    let present = 0;
    let late = 0;
    let absent = 0;

    for (const r of filteredRecords) {
      uniqueDates.add(r.attendance_date);
      if (r.status === 'present') present += 1;
      else if (r.status === 'late') late += 1;
      else if (r.status === 'absent') absent += 1;
    }

    const total = filteredRecords.length;
    const pct = calculateAttendancePercentage(present, late, total);

    return {
      classesConducted: uniqueDates.size,
      totalRecords: total,
      attendedCount: present + late,
      absentCount: absent,
      attendancePercentage: pct,
    };
  }, [filteredRecords]);

  // Student-wise summary within the filtered date & class range
  const studentWiseSummary = useMemo(() => {
    const dateAndClassRecords = attendance.filter((r) => {
      if (startDate && r.attendance_date < startDate) return false;
      if (endDate && r.attendance_date > endDate) return false;
      return true;
    });
    const scopedStudents =
      classFilter === 'ALL' ? students : students.filter((s) => s.class === classFilter);
    return enrichStudentsWithStats(scopedStudents, dateAndClassRecords);
  }, [attendance, students, startDate, endDate, classFilter]);

  const frequentlyAbsentStudents = useMemo(
    () =>
      studentWiseSummary
        .filter((s) => s.stats.totalClasses > 0 && (s.stats.attendancePercentage < 75 || s.stats.absentDays >= 2))
        .sort((a, b) => a.stats.attendancePercentage - b.stats.attendancePercentage),
    [studentWiseSummary]
  );

  const trendData = useMemo(() => buildDailyTrend(filteredRecords), [filteredRecords]);

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      showToast('error', 'No records to export for the selected filters.');
      return;
    }
    downloadAttendanceCsv(filteredRecords);
    showToast('success', `Exported ${filteredRecords.length} records to CSV.`);
  };

  const handleExportPdf = () => {
    if (filteredRecords.length === 0) {
      showToast('error', 'No records to export for the selected filters.');
      return;
    }
    downloadAttendancePdf(filteredRecords, {
      title: `Attendance Report (${preset.toUpperCase()})`,
      periodLabel: `${formatDisplayDateIST(startDate)} – ${formatDisplayDateIST(endDate)}`,
      classFilter: classFilter === 'ALL' ? 'All Classes' : `Class ${classFilter}`,
      totalRecords: metrics.totalRecords,
      attendancePercentage: metrics.attendancePercentage,
    });
    showToast('success', 'PDF report downloaded.');
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      transition={motionTransition}
      className="space-y-6"
    >
      {/* Header & Export Actions */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Reports &amp; Analytics
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Daily, weekly, monthly, class-wise, and student-wise attendance insights.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)]"
            >
              <FileText className="h-4 w-4" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Period Presets & Filters */}
        <div className="mt-5 space-y-4 border-t border-[var(--border-default)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['daily', 'weekly', 'monthly', 'custom'] as PeriodPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium capitalize ${
                  preset === p
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {p}
              </button>
            ))}

            {preset === 'monthly' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                aria-label="Select month"
                className="ml-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                From Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setPreset('custom');
                  setStartDate(e.target.value);
                }}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                To Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setPreset('custom');
                  setEndDate(e.target.value);
                }}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Class
              </label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-1.5 text-sm"
              >
                <option value="ALL">All Classes</option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Student
              </label>
              <select
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-1.5 text-sm"
              >
                <option value="ALL">All Students</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.class})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AttendanceStatus | 'ALL')}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-1.5 text-sm"
              >
                <option value="ALL">All Statuses</option>
                {(['present', 'absent', 'late', 'leave'] as AttendanceStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {ATTENDANCE_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Classes Conducted
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {metrics.classesConducted}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">Unique session dates</div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Total Student Attendance
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {metrics.attendedCount} / {metrics.totalRecords}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">Present + Late entries</div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Attendance Percentage
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {metrics.attendancePercentage}%
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">For selected period &amp; filters</div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Frequently Absent
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {frequentlyAbsentStudents.length}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Below 75% or ≥ 2 absences
          </div>
        </div>
      </section>

      {/* Trend Visualization & Frequently Absent */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-[var(--text-primary)]">
            Attendance Trend
          </h2>
          {trendData.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-default)] text-sm text-[var(--text-muted)]">
              No attendance data for this date range.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val: string) => formatDisplayDateIST(val)}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    labelFormatter={(val) => formatDisplayDateIST(String(val))}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="present" name="Present" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="late" name="Late" fill="#64748b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="absent" name="Absent" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Frequently Absent Students */}
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
          <h2 className="mb-4 text-base font-semibold text-[var(--text-primary)]">
            Attention Needed
          </h2>
          {frequentlyAbsentStudents.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-default)] p-6 text-center text-xs text-[var(--text-muted)]">
              All students maintain healthy attendance in this period.
            </div>
          ) : (
            <div className="space-y-3">
              {frequentlyAbsentStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--status-absent-border)] bg-[var(--status-absent-bg)] px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--status-absent-text)]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {stu.full_name}
                    </div>
                    <div className="text-xs text-[var(--status-absent-text)] opacity-85">
                      Class {stu.class} · {stu.stats.absentDays} absent
                    </div>
                  </div>
                  <div className="text-sm font-bold text-[var(--status-absent-text)]">
                    {stu.stats.attendancePercentage}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Student-wise Breakdown */}
      <section className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        <div className="border-b border-[var(--border-default)] px-6 py-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Student-wise Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-muted)]">
                <th className="px-6 py-3">Student</th>
                <th className="px-6 py-3">Class</th>
                <th className="px-6 py-3">Present</th>
                <th className="px-6 py-3">Late</th>
                <th className="px-6 py-3">Absent</th>
                <th className="px-6 py-3">Leave</th>
                <th className="px-6 py-3">Classes</th>
                <th className="px-6 py-3">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {studentWiseSummary.map((stu) => (
                <tr key={stu.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-6 py-3 font-medium text-[var(--text-primary)]">
                    {stu.full_name}
                    <span className="ml-2 font-mono text-xs text-[var(--text-muted)]">
                      {stu.student_code}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-[var(--text-secondary)]">Class {stu.class}</td>
                  <td className="px-6 py-3">{stu.stats.presentDays}</td>
                  <td className="px-6 py-3">{stu.stats.lateDays}</td>
                  <td className="px-6 py-3">{stu.stats.absentDays}</td>
                  <td className="px-6 py-3">{stu.stats.leaveDays}</td>
                  <td className="px-6 py-3">{stu.stats.totalClasses}</td>
                  <td className="px-6 py-3 font-semibold text-[var(--text-primary)]">
                    {stu.stats.attendancePercentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Attendance Table: Date | Student Name | Class | Attendance Status */}
      <section className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-6 py-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Attendance Records ({filteredRecords.length})
          </h2>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">Loading...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            No attendance records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Student Name</th>
                  <th className="px-6 py-3">Class</th>
                  <th className="px-6 py-3">Attendance Status</th>
                  <th className="px-6 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-6 py-3 text-[var(--text-secondary)]">
                      {formatDisplayDateIST(row.attendance_date)}
                    </td>
                    <td className="px-6 py-3 font-medium text-[var(--text-primary)]">
                      {row.student_name}
                    </td>
                    <td className="px-6 py-3 text-[var(--text-secondary)]">
                      Class {row.student_class}
                    </td>
                    <td className="px-6 py-3">
                      <StatusBadge variant={row.status} />
                    </td>
                    <td className="px-6 py-3 text-xs text-[var(--text-muted)]">
                      {row.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </motion.div>
  );
}
