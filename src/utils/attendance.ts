import type {
  AttendanceRecord,
  AttendanceWithStudent,
  DashboardSummary,
  Student,
  StudentStats,
  StudentWithStats,
} from '../types';

/**
 * Attendance Percentage Formula:
 * Attended classes = Present + Late (since Late students attended the session).
 * Total recorded classes = Present + Absent + Late + Leave.
 * Percentage = ((Present + Late) / Total recorded classes) * 100, rounded to 1 decimal place.
 * Returns 0 when no attendance records exist yet.
 */
export function calculateAttendancePercentage(
  presentDays: number,
  lateDays: number,
  totalClasses: number
): number {
  if (totalClasses <= 0) return 0;
  const attended = presentDays + lateDays;
  return Math.round((attended / totalClasses) * 1000) / 10;
}

export function calculateStudentStats(
  studentId: string,
  records: AttendanceRecord[]
): StudentStats {
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  let leaveDays = 0;

  for (const r of records) {
    if (r.student_id !== studentId) continue;
    if (r.status === 'present') presentDays += 1;
    else if (r.status === 'absent') absentDays += 1;
    else if (r.status === 'late') lateDays += 1;
    else if (r.status === 'leave') leaveDays += 1;
  }

  const totalClasses = presentDays + absentDays + lateDays + leaveDays;
  return {
    totalClasses,
    presentDays,
    absentDays,
    lateDays,
    leaveDays,
    attendancePercentage: calculateAttendancePercentage(presentDays, lateDays, totalClasses),
  };
}

export function enrichStudentsWithStats(
  students: Student[],
  records: AttendanceRecord[]
): StudentWithStats[] {
  return students.map((student) => ({
    ...student,
    stats: calculateStudentStats(student.id, records),
  }));
}

export function joinAttendanceWithStudents(
  records: AttendanceRecord[],
  students: Student[]
): AttendanceWithStudent[] {
  const studentMap = new Map<string, Student>();
  for (const s of students) {
    studentMap.set(s.id, s);
  }

  return records.map((r) => {
    const s = studentMap.get(r.student_id);
    return {
      ...r,
      student_name: s?.full_name ?? 'Unknown Student',
      student_code: s?.student_code ?? '—',
      student_class: s?.class ?? '—',
      student_subject: s?.subject ?? '—',
      student_is_active: s?.is_active ?? false,
    };
  });
}

export function calculateDashboardSummary(
  students: Student[],
  records: AttendanceRecord[],
  todayIST: string
): DashboardSummary {
  const activeStudents = students.filter((s) => s.is_active);
  const activeIds = new Set(activeStudents.map((s) => s.id));

  const todayRecords = records.filter(
    (r) => r.attendance_date === todayIST && activeIds.has(r.student_id)
  );

  let presentToday = 0;
  let absentToday = 0;
  let lateToday = 0;
  let leaveToday = 0;

  for (const r of todayRecords) {
    if (r.status === 'present') presentToday += 1;
    else if (r.status === 'absent') absentToday += 1;
    else if (r.status === 'late') lateToday += 1;
    else if (r.status === 'leave') leaveToday += 1;
  }

  const markedToday = presentToday + absentToday + lateToday + leaveToday;
  const unmarkedToday = Math.max(0, activeStudents.length - markedToday);

  // Overall attendance percentage across all recorded attendance
  let totalPresent = 0;
  let totalLate = 0;
  for (const r of records) {
    if (r.status === 'present') totalPresent += 1;
    else if (r.status === 'late') totalLate += 1;
  }
  const overallAttendancePercentage = calculateAttendancePercentage(
    totalPresent,
    totalLate,
    records.length
  );

  // Class-wise counts (preserving 11th, 12th order first, then alphabetical)
  const classMap = new Map<string, { activeCount: number; totalCount: number }>();
  for (const s of students) {
    const entry = classMap.get(s.class) ?? { activeCount: 0, totalCount: 0 };
    entry.totalCount += 1;
    if (s.is_active) entry.activeCount += 1;
    classMap.set(s.class, entry);
  }

  const classCounts = Array.from(classMap.entries())
    .map(([className, counts]) => ({ className, ...counts }))
    .sort((a, b) => a.className.localeCompare(b.className));

  const joined = joinAttendanceWithStudents(records, students).sort((a, b) => {
    if (a.attendance_date !== b.attendance_date) {
      return b.attendance_date.localeCompare(a.attendance_date);
    }
    return b.updated_at.localeCompare(a.updated_at);
  });

  return {
    totalActiveStudents: activeStudents.length,
    presentToday,
    absentToday,
    lateToday,
    leaveToday,
    unmarkedToday,
    overallAttendancePercentage,
    classCounts,
    recentActivity: joined.slice(0, 8),
  };
}

export interface DailyTrendPoint {
  date: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  attendanceRate: number;
}

export function buildDailyTrend(records: AttendanceWithStudent[]): DailyTrendPoint[] {
  const byDate = new Map<
    string,
    { present: number; absent: number; late: number; leave: number }
  >();

  for (const r of records) {
    const bucket = byDate.get(r.attendance_date) ?? {
      present: 0,
      absent: 0,
      late: 0,
      leave: 0,
    };
    bucket[r.status] += 1;
    byDate.set(r.attendance_date, bucket);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => {
      const total = counts.present + counts.absent + counts.late + counts.leave;
      return {
        date,
        ...counts,
        attendanceRate: calculateAttendancePercentage(counts.present, counts.late, total),
      };
    });
}

export function generateNextStudentCode(students: Student[], className: string): string {
  const classPrefix = className.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'GEN';
  const prefix = `SUA-${classPrefix}-`;
  let maxNum = 0;
  for (const s of students) {
    if (s.student_code.startsWith(prefix)) {
      const num = Number.parseInt(s.student_code.slice(prefix.length), 10);
      if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}
