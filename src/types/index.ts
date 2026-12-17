export type UserRole = 'teacher' | 'owner';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Student {
  id: string;
  student_code: string;
  full_name: string;
  class: string;
  subject: string;
  guardian_contact: string | null;
  enrollment_date: string; // YYYY-MM-DD (Asia/Kolkata)
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentInput {
  student_code?: string;
  full_name: string;
  class: string;
  subject: string;
  guardian_contact?: string | null;
  enrollment_date: string;
  is_active?: boolean;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  attendance_date: string; // YYYY-MM-DD (Asia/Kolkata)
  status: AttendanceStatus;
  remarks: string | null;
  marked_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceUpsertInput {
  student_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  remarks?: string | null;
}

export interface StudentStats {
  totalClasses: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  leaveDays: number;
  attendancePercentage: number;
}

export interface StudentWithStats extends Student {
  stats: StudentStats;
}

export interface AttendanceWithStudent extends AttendanceRecord {
  student_name: string;
  student_code: string;
  student_class: string;
  student_subject: string;
  student_is_active: boolean;
}

export interface DashboardSummary {
  totalActiveStudents: number;
  presentToday: number;
  absentToday: number;
  lateToday: number;
  leaveToday: number;
  unmarkedToday: number;
  overallAttendancePercentage: number;
  classCounts: Array<{ className: string; activeCount: number; totalCount: number }>;
  recentActivity: AttendanceWithStudent[];
}

export const DEFAULT_CLASSES = ['11th', '12th'] as const;
export const DEFAULT_SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology'] as const;

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; shortLabel: string; description: string }
> = {
  present: {
    label: 'Present',
    shortLabel: 'P',
    description: 'Attended class on time',
  },
  absent: {
    label: 'Absent',
    shortLabel: 'A',
    description: 'Did not attend class',
  },
  late: {
    label: 'Late',
    shortLabel: 'L',
    description: 'Attended class but arrived late',
  },
  leave: {
    label: 'Leave',
    shortLabel: 'Lv',
    description: 'Approved absence / leave',
  },
};
