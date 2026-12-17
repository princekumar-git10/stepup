import { describe, expect, it } from 'vitest';
import { getMonthRangeIST, getTodayIST, getWeekRangeIST, shiftDateIST } from './date';
import { buildAttendanceCsv } from './export';
import type { AttendanceWithStudent } from '../types';

describe('IST date utilities', () => {
  it('computes today in Asia/Kolkata even near UTC midnight', () => {
    // 2026-12-16T20:00:00Z is 2026-12-17 01:30:00 IST
    const utcNight = new Date('2026-12-16T20:00:00Z');
    expect(getTodayIST(utcNight)).toBe('2026-12-17');
  });

  it('computes exact month boundaries including leap years', () => {
    expect(getMonthRangeIST('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(getMonthRangeIST('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(getMonthRangeIST('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('computes Monday-Sunday week range', () => {
    // 2026-12-17 is Thursday -> Mon is 14, Sun is 20
    expect(getWeekRangeIST('2026-12-17')).toEqual({
      start: '2026-12-14',
      end: '2026-12-20',
    });
  });

  it('shifts dates cleanly across month boundaries', () => {
    expect(shiftDateIST('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftDateIST('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('CSV export', () => {
  it('escapes commas and quotes properly', () => {
    const rows: AttendanceWithStudent[] = [
      {
        id: '1',
        student_id: 's1',
        attendance_date: '2026-12-17',
        status: 'late',
        remarks: 'Traffic, "heavy" rain',
        marked_by: 't1',
        created_at: '',
        updated_at: '',
        student_name: 'Aarav Sharma',
        student_code: 'SUA-11-001',
        student_class: '11th',
        student_subject: 'Physics',
        student_is_active: true,
      },
    ];
    const csv = buildAttendanceCsv(rows);
    expect(csv).toContain('"Traffic, ""heavy"" rain"');
    expect(csv).toContain('Aarav Sharma');
  });
});
