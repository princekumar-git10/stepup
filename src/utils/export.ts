import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AttendanceWithStudent } from '../types';
import { ATTENDANCE_STATUS_META } from '../types';
import { formatDisplayDateIST, getTodayIST } from './date';

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
}

export function buildAttendanceCsv(rows: AttendanceWithStudent[]): string {
  const headers = [
    'Date',
    'Student ID',
    'Student Name',
    'Class',
    'Subject',
    'Attendance Status',
    'Remarks',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    lines.push(
      [
        row.attendance_date,
        row.student_code,
        row.student_name,
        row.student_class,
        row.student_subject,
        ATTENDANCE_STATUS_META[row.status].label,
        row.remarks ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadAttendanceCsv(
  rows: AttendanceWithStudent[],
  filenamePrefix = 'step-up-academy-attendance'
): void {
  const csv = buildAttendanceCsv(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${getTodayIST()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface PdfReportMetadata {
  title: string;
  periodLabel: string;
  classFilter: string;
  totalRecords: number;
  attendancePercentage: number;
}

export function downloadAttendancePdf(
  rows: AttendanceWithStudent[],
  meta: PdfReportMetadata,
  filenamePrefix = 'step-up-academy-report'
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.text('STEP UP ACADEMY', 40, 44);
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(meta.title, 40, 62);

  doc.setFontSize(9);
  doc.text(
    `Period: ${meta.periodLabel}   |   Class: ${meta.classFilter}   |   Generated: ${formatDisplayDateIST(
      getTodayIST()
    )}`,
    40,
    80
  );
  doc.text(
    `Total Records: ${meta.totalRecords}   |   Overall Attendance: ${meta.attendancePercentage}%`,
    40,
    94
  );

  autoTable(doc, {
    startY: 112,
    head: [['Date', 'Student ID', 'Student Name', 'Class', 'Status', 'Remarks']],
    body: rows.map((r) => [
      formatDisplayDateIST(r.attendance_date),
      r.student_code,
      r.student_name,
      r.student_class,
      ATTENDANCE_STATUS_META[r.status].label,
      r.remarks ?? '—',
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: 5,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filenamePrefix}-${getTodayIST()}.pdf`);
}
