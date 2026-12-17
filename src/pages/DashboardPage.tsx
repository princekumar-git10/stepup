import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Users,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { fetchAttendance, fetchStudents } from '../services/academyService';
import { cardVariants, motionTransition, pageVariants } from '../theme/motion';
import type { AttendanceRecord, Student } from '../types';
import { calculateDashboardSummary } from '../utils/attendance';
import { formatDisplayDateIST, formatTodayHeaderIST, getTodayIST } from '../utils/date';

export function DashboardPage() {
  const { profile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const todayIST = getTodayIST();
  const isTeacher = profile?.role === 'teacher';

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchStudents(), fetchAttendance()])
      .then(([stuData, attData]) => {
        if (!active) return;
        setStudents(stuData);
        setAttendance(attData);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(
    () => calculateDashboardSummary(students, attendance, todayIST),
    [students, attendance, todayIST]
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-[var(--radius-xl)] bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-[var(--radius-xl)] bg-[var(--bg-subtle)]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[var(--radius-xl)] border border-[var(--status-absent-border)] bg-[var(--status-absent-bg)] p-6 text-sm text-[var(--status-absent-text)]">
        {error}
      </div>
    );
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      transition={motionTransition}
      className="space-y-6"
    >
      {/* Welcome & Quick Action Header */}
      <section className="flex flex-col justify-between gap-4 rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Calendar className="h-3.5 w-3.5" />
            <span>{formatTodayHeaderIST()}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Welcome, {profile?.full_name}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {isTeacher
              ? 'Manage daily CBSE Physics attendance and student records for STEP UP ACADEMY.'
              : 'Owner / Admin overview — monitor academy attendance, student progress, and export reports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isTeacher ? (
            <Link
              to="/attendance"
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <CheckSquare className="h-4 w-4" />
              <span>Take Attendance</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <BarChart3 className="h-4 w-4" />
              <span>View &amp; Export Reports</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </section>

      {/* Primary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div
          variants={cardVariants}
          transition={motionTransition}
          className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Total Students
            </span>
            <Users className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
            {summary.totalActiveStudents}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Active across {summary.classCounts.length} classes
          </div>
        </motion.div>

        <motion.div
          variants={cardVariants}
          transition={motionTransition}
          className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Present Today
            </span>
            <CheckCircle2 className="h-4 w-4 text-[var(--status-present-text)]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
            {summary.presentToday}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {summary.lateToday > 0 ? `+ ${summary.lateToday} late · ` : ''}
            {summary.unmarkedToday} unmarked today
          </div>
        </motion.div>

        <motion.div
          variants={cardVariants}
          transition={motionTransition}
          className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Absent Today
            </span>
            <XCircle className="h-4 w-4 text-[var(--status-absent-text)]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
            {summary.absentToday}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {summary.leaveToday} on approved leave
          </div>
        </motion.div>

        <motion.div
          variants={cardVariants}
          transition={motionTransition}
          className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Overall Attendance
            </span>
            <Clock className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-[var(--text-primary)]">
            {summary.overallAttendancePercentage}%
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Based on {attendance.length} recorded entries
          </div>
        </motion.div>
      </section>

      {/* Class-wise Counts & Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Class-wise Student Counts */}
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Class-wise Students
            </h2>
            <Link
              to="/students"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              View all
            </Link>
          </div>

          {summary.classCounts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No students enrolled yet.</p>
          ) : (
            <div className="space-y-3">
              {summary.classCounts.map((cls) => (
                <div
                  key={cls.className}
                  className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Class {cls.className}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {cls.activeCount} active
                      {cls.totalCount > cls.activeCount
                        ? ` · ${cls.totalCount - cls.activeCount} inactive`
                        : ''}
                    </div>
                  </div>
                  <div className="text-lg font-bold text-[var(--text-primary)]">
                    {cls.activeCount}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      {cls.activeCount === 1 ? 'student' : 'students'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Attendance Activity */}
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Recent Attendance Activity
            </h2>
            <Link
              to="/reports"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Full reports
            </Link>
          </div>

          {summary.recentActivity.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-default)] p-8 text-center text-sm text-[var(--text-muted)]">
              No attendance has been recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-default)]">
              {summary.recentActivity.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {item.student_name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Class {item.student_class} · {formatDisplayDateIST(item.attendance_date)}
                      {item.remarks ? ` · ${item.remarks}` : ''}
                    </div>
                  </div>
                  <StatusBadge variant={item.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}
