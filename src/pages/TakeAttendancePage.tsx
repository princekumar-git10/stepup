import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchAttendance,
  fetchStudents,
  upsertAttendanceBatch,
} from '../services/academyService';
import { motionTransition, pageVariants } from '../theme/motion';
import {
  ATTENDANCE_STATUS_META,
  DEFAULT_CLASSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type AttendanceUpsertInput,
  type Student,
} from '../types';
import { formatDisplayDateIST, getTodayIST } from '../utils/date';

const STATUS_OPTIONS: AttendanceStatus[] = ['present', 'absent', 'late', 'leave'];

export function TakeAttendancePage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [students, setStudents] = useState<Student[]>([]);
  const [dateRecords, setDateRecords] = useState<AttendanceRecord[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('11th');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST());

  // Draft state keyed by student_id: undefined means unmarked!
  const [draftStatus, setDraftStatus] = useState<Record<string, AttendanceStatus | undefined>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const isTeacher = profile?.role === 'teacher';

  const loadData = useCallback(async (date: string) => {
    setLoading(true);
    try {
      const [stuList, attList] = await Promise.all([
        fetchStudents(),
        fetchAttendance({ startDate: date, endDate: date }),
      ]);
      setStudents(stuList);
      setDateRecords(attList);

      const nextStatus: Record<string, AttendanceStatus | undefined> = {};
      const nextRemarks: Record<string, string> = {};
      for (const rec of attList) {
        nextStatus[rec.student_id] = rec.status;
        nextRemarks[rec.student_id] = rec.remarks ?? '';
      }
      setDraftStatus(nextStatus);
      setDraftRemarks(nextRemarks);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isTeacher) {
      loadData(selectedDate);
    } else {
      setLoading(false);
    }
  }, [isTeacher, selectedDate, loadData]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>(DEFAULT_CLASSES);
    for (const s of students) {
      if (s.is_active) set.add(s.class);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const activeClassStudents = useMemo(
    () =>
      students
        .filter((s) => s.is_active && s.class === selectedClass)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, selectedClass]
  );

  const existingRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of dateRecords) map.set(r.student_id, r);
    return map;
  }, [dateRecords]);

  const hasSavedAttendanceForClass = useMemo(
    () => activeClassStudents.some((s) => existingRecordMap.has(s.id)),
    [activeClassStudents, existingRecordMap]
  );

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    let unmarked = 0;

    for (const s of activeClassStudents) {
      const st = draftStatus[s.id];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late') late += 1;
      else if (st === 'leave') leave += 1;
      else unmarked += 1;
    }

    return { present, absent, late, leave, unmarked };
  }, [activeClassStudents, draftStatus]);

  if (!isTeacher) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
        <h1 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
          Read-Only Access
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Only teachers can record or edit daily attendance. As an Owner/Admin, you can view all
          attendance records in Reports.
        </p>
        <Link
          to="/reports"
          className="mt-4 inline-flex items-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)]"
        >
          Go to Reports
        </Link>
      </div>
    );
  }

  const handleMarkAllPresent = () => {
    setDraftStatus((prev) => {
      const next = { ...prev };
      for (const s of activeClassStudents) {
        next[s.id] = 'present';
      }
      return next;
    });
  };

  const handleSelectStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftStatus((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleOpenConfirm = () => {
    const markedCount = activeClassStudents.length - stats.unmarked;
    if (markedCount === 0) {
      showToast('error', 'Please mark at least one student before saving.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    if (!profile) return;
    // IMPORTANT: Only save students who have an explicit status selected.
    // Never silently mark unmarked students as present.
    const payload: AttendanceUpsertInput[] = [];
    for (const s of activeClassStudents) {
      const status = draftStatus[s.id];
      if (!status) continue;
      payload.push({
        student_id: s.id,
        attendance_date: selectedDate,
        status,
        remarks: draftRemarks[s.id] ?? '',
      });
    }

    setSaving(true);
    try {
      await upsertAttendanceBatch(payload, profile.id);
      showToast(
        'success',
        `Saved attendance for Class ${selectedClass} (${formatDisplayDateIST(selectedDate)}).`
      );
      setConfirmOpen(false);
      await loadData(selectedDate);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      transition={motionTransition}
      className="space-y-6"
    >
      {/* Header & Controls */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Take Attendance
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Select class and date, mark each active student, and save.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            {/* Class Selector */}
            <div>
              <label
                htmlFor="att-class"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Class
              </label>
              <select
                id="att-class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Selector */}
            <div>
              <label
                htmlFor="att-date"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Attendance Date (IST)
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  id="att-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            {/* Mark All Present */}
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={activeClassStudents.length === 0 || loading}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Present
            </button>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleOpenConfirm}
              disabled={activeClassStudents.length === 0 || loading}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save Attendance
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {hasSavedAttendanceForClass ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-present-border)] bg-[var(--status-present-bg)] px-2.5 py-1 font-medium text-[var(--status-present-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved attendance loaded for {formatDisplayDateIST(selectedDate)} (editing mode)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--text-secondary)]">
                New session for {formatDisplayDateIST(selectedDate)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)]">
            <span>
              Present: <strong className="text-[var(--text-primary)]">{stats.present}</strong>
            </span>
            <span>
              Absent: <strong className="text-[var(--text-primary)]">{stats.absent}</strong>
            </span>
            <span>
              Late: <strong className="text-[var(--text-primary)]">{stats.late}</strong>
            </span>
            <span>
              Leave: <strong className="text-[var(--text-primary)]">{stats.leave}</strong>
            </span>
            <span
              className={
                stats.unmarked > 0 ? 'font-semibold text-[var(--status-late-text)]' : ''
              }
            >
              Unmarked: <strong>{stats.unmarked}</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Student Roster List */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        ) : activeClassStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-muted)]">
            No active students found in Class {selectedClass}.{' '}
            <Link to="/students" className="font-medium text-[var(--text-primary)] underline">
              Add students
            </Link>{' '}
            to begin taking attendance.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {activeClassStudents.map((student) => {
              const currentStatus = draftStatus[student.id];
              const isUnmarked = currentStatus === undefined;
              const wasSaved = existingRecordMap.has(student.id);

              return (
                <div
                  key={student.id}
                  className={`flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between ${
                    isUnmarked ? 'bg-[var(--bg-surface)]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {student.full_name}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          {student.student_code}
                        </span>
                        {wasSaved && (
                          <span className="text-[11px] text-[var(--text-muted)]">· Saved</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Class {student.class} · {student.subject}
                      </div>
                    </div>

                    <div className="lg:hidden">
                      <StatusBadge variant={currentStatus ?? 'unmarked'} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    {/* 4-status button group */}
                    <div
                      className="grid grid-cols-4 gap-1.5 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1"
                      role="group"
                      aria-label={`Attendance status for ${student.full_name}`}
                    >
                      {STATUS_OPTIONS.map((statusOption) => {
                        const selected = currentStatus === statusOption;
                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() => handleSelectStatus(student.id, statusOption)}
                            className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-all ${
                              selected
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-sm'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {ATTENDANCE_STATUS_META[statusOption].label}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={draftRemarks[student.id] ?? ''}
                      onChange={(e) =>
                        setDraftRemarks((prev) => ({
                          ...prev,
                          [student.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional remark"
                      aria-label={`Remarks for ${student.full_name}`}
                      className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:w-44"
                    />

                    <div className="hidden w-24 justify-end lg:flex">
                      <StatusBadge variant={currentStatus ?? 'unmarked'} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => !saving && setConfirmOpen(false)}
        title="Confirm Attendance Submission"
        description={`Class ${selectedClass} · ${formatDisplayDateIST(selectedDate)}`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 text-center">
              <div className="text-xs text-[var(--text-muted)]">Present</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{stats.present}</div>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 text-center">
              <div className="text-xs text-[var(--text-muted)]">Absent</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{stats.absent}</div>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 text-center">
              <div className="text-xs text-[var(--text-muted)]">Late</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{stats.late}</div>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 text-center">
              <div className="text-xs text-[var(--text-muted)]">Leave</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{stats.leave}</div>
            </div>
          </div>

          {stats.unmarked > 0 && (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-late-border)] bg-[var(--status-late-bg)] p-3 text-xs text-[var(--status-late-text)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>{stats.unmarked} student(s) are still unmarked.</strong> Unmarked students
                will NOT be saved or marked present automatically.
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmOpen(false)}
              className="rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Review
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmSave}
              className="rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Confirm & Save'}
            </button>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}
