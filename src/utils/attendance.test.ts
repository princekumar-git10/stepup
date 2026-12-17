import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Student } from '../types';
import {
  calculateAttendancePercentage,
  calculateDashboardSummary,
  calculateStudentStats,
  generateNextStudentCode,
} from './attendance';

const sampleStudents: Student[] = [
  {
    id: 's1',
    student_code: 'SUA-11-001',
    full_name: 'Aarav Sharma',
    class: '11th',
    subject: 'Physics',
    guardian_contact: null,
    enrollment_date: '2026-04-01',
    is_active: true,
    created_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
  },
  {
    id: 's2',
    student_code: 'SUA-11-002',
    full_name: 'Ananya Verma',
    class: '11th',
    subject: 'Physics',
    guardian_contact: null,
    enrollment_date: '2026-04-01',
    is_active: false, // inactive student
    created_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
  },
  {
    id: 's3',
    student_code: 'SUA-12-001',
    full_name: 'Kabir Malhotra',
    class: '12th',
    subject: 'Physics',
    guardian_contact: null,
    enrollment_date: '2026-04-01',
    is_active: true,
    created_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
  },
];

const sampleRecords: AttendanceRecord[] = [
  {
    id: 'a1',
    student_id: 's1',
    attendance_date: '2026-12-17',
    status: 'present',
    remarks: null,
    marked_by: 't1',
    created_at: '2026-12-17T05:00:00Z',
    updated_at: '2026-12-17T05:00:00Z',
  },
  {
    id: 'a2',
    student_id: 's1',
    attendance_date: '2026-12-16',
    status: 'late',
    remarks: null,
    marked_by: 't1',
    created_at: '2026-12-16T05:00:00Z',
    updated_at: '2026-12-16T05:00:00Z',
  },
  {
    id: 'a3',
    student_id: 's1',
    attendance_date: '2026-12-15',
    status: 'absent',
    remarks: null,
    marked_by: 't1',
    created_at: '2026-12-15T05:00:00Z',
    updated_at: '2026-12-15T05:00:00Z',
  },
  {
    id: 'a4',
    student_id: 's3',
    attendance_date: '2026-12-17',
    status: 'absent',
    remarks: null,
    marked_by: 't1',
    created_at: '2026-12-17T05:00:00Z',
    updated_at: '2026-12-17T05:00:00Z',
  },
];

describe('attendance business logic', () => {
  it('calculates attendance percentage with Present + Late as attended', () => {
    expect(calculateAttendancePercentage(0, 0, 0)).toBe(0);
    expect(calculateAttendancePercentage(2, 1, 4)).toBe(75);
    expect(calculateAttendancePercentage(1, 1, 3)).toBe(66.7);
  });

  it('computes individual student stats accurately', () => {
    const stats = calculateStudentStats('s1', sampleRecords);
    expect(stats.totalClasses).toBe(3);
    expect(stats.presentDays).toBe(1);
    expect(stats.lateDays).toBe(1);
    expect(stats.absentDays).toBe(1);
    expect(stats.leaveDays).toBe(0);
    expect(stats.attendancePercentage).toBe(66.7);
  });

  it('calculates dashboard summary excluding inactive students from active counts', () => {
    const summary = calculateDashboardSummary(sampleStudents, sampleRecords, '2026-12-17');
    expect(summary.totalActiveStudents).toBe(2);
    expect(summary.presentToday).toBe(1);
    expect(summary.absentToday).toBe(1);
    expect(summary.unmarkedToday).toBe(0);
    // 2 attended (1 present + 1 late) out of 4 total records = 50%
    expect(summary.overallAttendancePercentage).toBe(50);
  });

  it('generates sequential student codes per class', () => {
    expect(generateNextStudentCode(sampleStudents, '11th')).toBe('SUA-11TH-001'.replace('11TH', '11TH'));
    // Using '11th' -> classPrefix '11TH' or '11'
    const code = generateNextStudentCode(
      [
        {
          ...sampleStudents[0],
          student_code: 'SUA-11TH-002',
        },
      ],
      '11th'
    );
    expect(code).toBe('SUA-11TH-003');
  });
});
