import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  AttendanceRecord,
  AttendanceUpsertInput,
  Student,
  StudentInput,
} from '../types';
import { generateNextStudentCode } from '../utils/attendance';

const studentsCol = collection(db, 'students');
const attendanceCol = collection(db, 'attendance');

export async function fetchStudents(): Promise<Student[]> {
  const snap = await getDocs(studentsCol);
  const list: Student[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      student_code: String(data.student_code ?? ''),
      full_name: String(data.full_name ?? ''),
      class: String(data.class ?? ''),
      subject: String(data.subject ?? 'Physics'),
      guardian_contact: data.guardian_contact ? String(data.guardian_contact) : null,
      enrollment_date: String(data.enrollment_date ?? ''),
      is_active: Boolean(data.is_active),
      created_at: String(data.created_at ?? ''),
      updated_at: String(data.updated_at ?? ''),
    };
  });

  return list.sort((a, b) => {
    if (a.class !== b.class) return a.class.localeCompare(b.class);
    return a.full_name.localeCompare(b.full_name);
  });
}

export async function createStudent(input: StudentInput): Promise<Student> {
  let studentCode = input.student_code?.trim();
  if (!studentCode) {
    const existing = await fetchStudents();
    studentCode = generateNextStudentCode(existing, input.class);
  }

  const now = new Date().toISOString();
  const payload = {
    student_code: studentCode,
    full_name: input.full_name.trim(),
    class: input.class.trim(),
    subject: input.subject.trim() || 'Physics',
    guardian_contact: input.guardian_contact?.trim() || null,
    enrollment_date: input.enrollment_date,
    is_active: input.is_active ?? true,
    created_at: now,
    updated_at: now,
  };

  const ref = await addDoc(studentsCol, payload);
  return { id: ref.id, ...payload };
}

export async function updateStudent(
  id: string,
  updates: Partial<StudentInput>
): Promise<void> {
  const payload: Record<string, string | boolean | null> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.student_code !== undefined) payload.student_code = updates.student_code.trim();
  if (updates.full_name !== undefined) payload.full_name = updates.full_name.trim();
  if (updates.class !== undefined) payload.class = updates.class.trim();
  if (updates.subject !== undefined) payload.subject = updates.subject.trim();
  if (updates.guardian_contact !== undefined) {
    payload.guardian_contact = updates.guardian_contact?.trim() || null;
  }
  if (updates.enrollment_date !== undefined) payload.enrollment_date = updates.enrollment_date;
  if (updates.is_active !== undefined) payload.is_active = updates.is_active;

  await updateDoc(doc(db, 'students', id), payload);
}

export async function seedInitialStudents(): Promise<void> {
  const existing = await fetchStudents();
  if (existing.length > 0) return;

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const initialStudents = [
    {
      student_code: 'SUA-11-001',
      full_name: 'Aarav Sharma',
      class: '11th',
      subject: 'Physics',
      guardian_contact: '+91 98765 43210',
      enrollment_date: '2026-04-01',
      is_active: true,
    },
    {
      student_code: 'SUA-11-002',
      full_name: 'Ananya Verma',
      class: '11th',
      subject: 'Physics',
      guardian_contact: '+91 98765 43211',
      enrollment_date: '2026-04-01',
      is_active: true,
    },
    {
      student_code: 'SUA-11-003',
      full_name: 'Rohan Gupta',
      class: '11th',
      subject: 'Physics',
      guardian_contact: '+91 98765 43212',
      enrollment_date: '2026-04-05',
      is_active: true,
    },
    {
      student_code: 'SUA-11-004',
      full_name: 'Priya Nair',
      class: '11th',
      subject: 'Physics',
      guardian_contact: '+91 98765 43213',
      enrollment_date: '2026-04-10',
      is_active: true,
    },
    {
      student_code: 'SUA-12-001',
      full_name: 'Kabir Malhotra',
      class: '12th',
      subject: 'Physics',
      guardian_contact: '+91 98765 43214',
      enrollment_date: '2026-04-01',
      is_active: true,
    },
  ];

  for (const stu of initialStudents) {
    const ref = doc(studentsCol);
    batch.set(ref, {
      ...stu,
      created_at: now,
      updated_at: now,
    });
  }

  await batch.commit();
}

export async function fetchAttendance(filters?: {
  startDate?: string;
  endDate?: string;
  studentId?: string;
}): Promise<AttendanceRecord[]> {
  const constraints: QueryConstraint[] = [];
  if (filters?.studentId) {
    constraints.push(where('student_id', '==', filters.studentId));
  }
  if (filters?.startDate && filters?.endDate && filters.startDate === filters.endDate) {
    constraints.push(where('attendance_date', '==', filters.startDate));
  } else {
    if (filters?.startDate) {
      constraints.push(where('attendance_date', '>=', filters.startDate));
    }
    if (filters?.endDate) {
      constraints.push(where('attendance_date', '<=', filters.endDate));
    }
  }

  const q = constraints.length > 0 ? query(attendanceCol, ...constraints) : attendanceCol;
  const snap = await getDocs(q);

  const records: AttendanceRecord[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      student_id: String(data.student_id ?? ''),
      attendance_date: String(data.attendance_date ?? ''),
      status: data.status as AttendanceRecord['status'],
      remarks: data.remarks ? String(data.remarks) : null,
      marked_by: data.marked_by ? String(data.marked_by) : null,
      created_at: String(data.created_at ?? ''),
      updated_at: String(data.updated_at ?? ''),
    };
  });

  return records.sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));
}

/**
 * Atomically upserts attendance records using deterministic document IDs
 * `<student_id>_<attendance_date>` to guarantee zero duplicate records.
 */
export async function upsertAttendanceBatch(
  inputs: AttendanceUpsertInput[],
  markedBy: string
): Promise<void> {
  if (inputs.length === 0) return;

  const now = new Date().toISOString();
  const batch = writeBatch(db);

  for (const item of inputs) {
    const docId = `${item.student_id}_${item.attendance_date}`;
    const ref = doc(db, 'attendance', docId);
    batch.set(
      ref,
      {
        student_id: item.student_id,
        attendance_date: item.attendance_date,
        status: item.status,
        remarks: item.remarks?.trim() || null,
        marked_by: markedBy,
        updated_at: now,
        created_at: now,
      },
      { merge: true }
    );
  }

  await batch.commit();
}
