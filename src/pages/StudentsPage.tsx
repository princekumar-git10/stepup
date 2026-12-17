import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Edit2,
  Eye,
  Plus,
  Search,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createStudent,
  fetchAttendance,
  fetchStudents,
  seedInitialStudents,
  updateStudent,
} from '../services/academyService';
import { motionTransition, pageVariants } from '../theme/motion';
import {
  DEFAULT_CLASSES,
  DEFAULT_SUBJECTS,
  type AttendanceRecord,
  type Student,
  type StudentWithStats,
} from '../types';
import { enrichStudentsWithStats } from '../utils/attendance';
import { formatDisplayDateIST, getTodayIST } from '../utils/date';

interface StudentFormState {
  full_name: string;
  class: string;
  customClass: string;
  subject: string;
  customSubject: string;
  guardian_contact: string;
  enrollment_date: string;
  student_code: string;
}

const emptyForm = (): StudentFormState => ({
  full_name: '',
  class: '11th',
  customClass: '',
  subject: 'Physics',
  customSubject: '',
  guardian_contact: '',
  enrollment_date: getTodayIST(),
  student_code: '',
});

export function StudentsPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const isTeacher = profile?.role === 'teacher';

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentWithStats | null>(null);
  const [form, setForm] = useState<StudentFormState>(emptyForm());
  const [saving, setSaving] = useState(false);

  const [profileStudent, setProfileStudent] = useState<StudentWithStats | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuList, attList] = await Promise.all([fetchStudents(), fetchAttendance()]);
      setStudents(stuList);
      setAttendance(attList);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const enrichedStudents = useMemo(
    () => enrichStudentsWithStats(students, attendance),
    [students, attendance]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>(DEFAULT_CLASSES);
    for (const s of students) set.add(s.class);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedStudents.filter((s) => {
      if (classFilter !== 'ALL' && s.class !== classFilter) return false;
      if (statusFilter === 'active' && !s.is_active) return false;
      if (statusFilter === 'inactive' && s.is_active) return false;
      if (
        q &&
        !s.full_name.toLowerCase().includes(q) &&
        !s.student_code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedStudents, classFilter, statusFilter, searchQuery]);

  // Group filtered students class-wise
  const groupedByClass = useMemo(() => {
    const map = new Map<string, StudentWithStats[]>();
    for (const s of filteredStudents) {
      const list = map.get(s.class) ?? [];
      list.push(s);
      map.set(s.class, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredStudents]);

  const profileHistory = useMemo(() => {
    if (!profileStudent) return [];
    return attendance
      .filter((r) => r.student_id === profileStudent.id)
      .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));
  }, [profileStudent, attendance]);

  const openAddModal = () => {
    setEditingStudent(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEditModal = (stu: StudentWithStats) => {
    const isKnownClass = (DEFAULT_CLASSES as readonly string[]).includes(stu.class);
    const isKnownSubject = (DEFAULT_SUBJECTS as readonly string[]).includes(stu.subject);
    setEditingStudent(stu);
    setForm({
      full_name: stu.full_name,
      class: isKnownClass ? stu.class : 'OTHER',
      customClass: isKnownClass ? '' : stu.class,
      subject: isKnownSubject ? stu.subject : 'OTHER',
      customSubject: isKnownSubject ? '' : stu.subject,
      guardian_contact: stu.guardian_contact ?? '',
      enrollment_date: stu.enrollment_date,
      student_code: stu.student_code,
    });
    setFormOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedClass = form.class === 'OTHER' ? form.customClass.trim() : form.class;
    const resolvedSubject = form.subject === 'OTHER' ? form.customSubject.trim() : form.subject;

    if (!form.full_name.trim() || !resolvedClass || !resolvedSubject) {
      showToast('error', 'Name, class, and subject are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.id, {
          full_name: form.full_name,
          class: resolvedClass,
          subject: resolvedSubject,
          guardian_contact: form.guardian_contact || null,
          enrollment_date: form.enrollment_date,
          student_code: form.student_code,
        });
        showToast('success', 'Student updated.');
      } else {
        await createStudent({
          full_name: form.full_name,
          class: resolvedClass,
          subject: resolvedSubject,
          guardian_contact: form.guardian_contact || null,
          enrollment_date: form.enrollment_date,
          student_code: form.student_code || undefined,
          is_active: true,
        });
        showToast('success', 'Student added.');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (stu: StudentWithStats) => {
    try {
      await updateStudent(stu.id, { is_active: !stu.is_active });
      showToast(
        'success',
        stu.is_active
          ? `${stu.full_name} deactivated. Historical attendance retained.`
          : `${stu.full_name} reactivated.`
      );
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update status.');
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
      {/* Header & Filters */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Students
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Class-wise directory with attendance statistics and student profiles.
            </p>
          </div>

          {isTeacher && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              Add Student
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border-default)] pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setClassFilter('ALL')}
              className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium ${
                classFilter === 'ALL'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              All Classes
            </button>
            {availableClasses.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium ${
                  classFilter === cls
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Class {cls}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or ID..."
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] py-1.5 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'active' | 'inactive' | 'all')
              }
              aria-label="Filter by active status"
              className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
              <option value="all">All Statuses</option>
            </select>
          </div>
        </div>
      </section>

      {/* Class-wise Student Tables */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-[var(--radius-xl)] bg-[var(--bg-subtle)]" />
      ) : groupedByClass.length === 0 ? (
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          <p>No students match your current filters.</p>
          {isTeacher && students.length === 0 && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await seedInitialStudents();
                  showToast('success', 'Added 5 initial students (4 in 11th, 1 in 12th).');
                  await loadData();
                } catch (err) {
                  showToast(
                    'error',
                    err instanceof Error ? err.message : 'Failed to initialize sample students.'
                  );
                }
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              Load Initial 5 Students (11th &amp; 12th)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByClass.map(([cls, list]) => (
            <section
              key={cls}
              className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-6 py-3">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Class {cls}
                </h2>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {list.length} {list.length === 1 ? 'student' : 'students'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] text-xs font-medium text-[var(--text-muted)]">
                      <th className="px-6 py-3">Student ID</th>
                      <th className="px-6 py-3">Full Name</th>
                      <th className="px-6 py-3">Subject</th>
                      <th className="px-6 py-3">Attendance</th>
                      <th className="px-6 py-3">Present / Absent / Classes</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {list.map((stu) => (
                      <tr key={stu.id} className="hover:bg-[var(--bg-canvas)]">
                        <td className="px-6 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                          {stu.student_code}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="font-medium text-[var(--text-primary)]">
                            {stu.full_name}
                          </div>
                          {stu.guardian_contact && (
                            <div className="text-xs text-[var(--text-muted)]">
                              {stu.guardian_contact}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-[var(--text-secondary)]">
                          {stu.subject}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-[var(--text-primary)]">
                          {stu.stats.attendancePercentage}%
                        </td>
                        <td className="px-6 py-3.5 text-xs text-[var(--text-secondary)]">
                          {stu.stats.presentDays}P · {stu.stats.absentDays}A ·{' '}
                          {stu.stats.totalClasses} total
                        </td>
                        <td className="px-6 py-3.5">
                          <StatusBadge variant={stu.is_active ? 'active' : 'inactive'} />
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setProfileStudent(stu)}
                              className="rounded-[var(--radius-md)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                              title="View profile & history"
                              aria-label={`View ${stu.full_name} profile`}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {isTeacher && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(stu)}
                                  className="rounded-[var(--radius-md)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                                  title="Edit student"
                                  aria-label={`Edit ${stu.full_name}`}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(stu)}
                                  className="rounded-[var(--radius-md)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                                  title={stu.is_active ? 'Deactivate student' : 'Reactivate student'}
                                  aria-label={
                                    stu.is_active
                                      ? `Deactivate ${stu.full_name}`
                                      : `Reactivate ${stu.full_name}`
                                  }
                                >
                                  {stu.is_active ? (
                                    <UserX className="h-4 w-4" />
                                  ) : (
                                    <UserCheck className="h-4 w-4" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingStudent ? 'Edit Student' : 'Add New Student'}
        description="Student records are stored persistently and linked to attendance history."
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div>
            <label
              htmlFor="stu-name"
              className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
            >
              Full Name *
            </label>
            <input
              id="stu-name"
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
              placeholder="e.g., Aarav Sharma"
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stu-class"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Class *
              </label>
              <select
                id="stu-class"
                value={form.class}
                onChange={(e) => setForm((f) => ({ ...f, class: e.target.value }))}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {DEFAULT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
                <option value="OTHER">Other / New Class</option>
              </select>
              {form.class === 'OTHER' && (
                <input
                  type="text"
                  required
                  value={form.customClass}
                  onChange={(e) => setForm((f) => ({ ...f, customClass: e.target.value }))}
                  placeholder="Enter class (e.g., 10th)"
                  className="mt-2 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-2 text-sm"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="stu-subject"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Subject *
              </label>
              <select
                id="stu-subject"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {DEFAULT_SUBJECTS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
                <option value="OTHER">Other Subject</option>
              </select>
              {form.subject === 'OTHER' && (
                <input
                  type="text"
                  required
                  value={form.customSubject}
                  onChange={(e) => setForm((f) => ({ ...f, customSubject: e.target.value }))}
                  placeholder="Enter subject"
                  className="mt-2 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-2 text-sm"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stu-guardian"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Guardian Contact (Optional)
              </label>
              <input
                id="stu-guardian"
                type="tel"
                value={form.guardian_contact}
                onChange={(e) => setForm((f) => ({ ...f, guardian_contact: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="stu-enroll"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Enrollment Date *
              </label>
              <input
                id="stu-enroll"
                type="date"
                required
                value={form.enrollment_date}
                onChange={(e) => setForm((f) => ({ ...f, enrollment_date: e.target.value }))}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="stu-code"
              className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
            >
              Student ID (Leave blank to auto-generate)
            </label>
            <input
              id="stu-code"
              type="text"
              value={form.student_code}
              onChange={(e) => setForm((f) => ({ ...f, student_code: e.target.value }))}
              placeholder="e.g., SUA-11-005"
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setFormOpen(false)}
              className="rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Profile & History Modal */}
      <Modal
        open={Boolean(profileStudent)}
        onClose={() => setProfileStudent(null)}
        title={profileStudent?.full_name ?? 'Student Profile'}
        description={
          profileStudent
            ? `${profileStudent.student_code} · Class ${profileStudent.class} · ${profileStudent.subject}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {profileStudent && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Attendance %</div>
                <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                  {profileStudent.stats.attendancePercentage}%
                </div>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Present Days</div>
                <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                  {profileStudent.stats.presentDays}
                </div>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Absent Days</div>
                <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                  {profileStudent.stats.absentDays}
                </div>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Total Classes</div>
                <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                  {profileStudent.stats.totalClasses}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-xs sm:grid-cols-3">
              <div>
                <span className="text-[var(--text-muted)]">Enrollment: </span>
                <span className="font-medium text-[var(--text-primary)]">
                  {formatDisplayDateIST(profileStudent.enrollment_date)}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Guardian: </span>
                <span className="font-medium text-[var(--text-primary)]">
                  {profileStudent.guardian_contact || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Status: </span>
                <StatusBadge variant={profileStudent.is_active ? 'active' : 'inactive'} />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                Attendance History ({profileHistory.length})
              </h3>
              {profileHistory.length === 0 ? (
                <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] p-6 text-center text-xs text-[var(--text-muted)]">
                  No attendance records yet for this student.
                </p>
              ) : (
                <div className="max-h-64 divide-y divide-[var(--border-default)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)]">
                  {profileHistory.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">
                          {formatDisplayDateIST(rec.attendance_date)}
                        </div>
                        {rec.remarks && (
                          <div className="text-xs text-[var(--text-muted)]">{rec.remarks}</div>
                        )}
                      </div>
                      <StatusBadge variant={rec.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </motion.div>
  );
}
