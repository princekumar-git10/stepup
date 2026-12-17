-- STEP UP ACADEMY — Initial Database Schema & Row Level Security
-- Timezone convention: Dates (enrollment_date, attendance_date) represent
-- calendar dates in the academy's local timezone (Asia/Kolkata).

-- Enable pgcrypto if not already enabled (for gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) > 0),
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('teacher', 'owner')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. STUDENTS TABLE
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) > 0),
  class text NOT NULL CHECK (char_length(trim(class)) > 0),
  subject text NOT NULL DEFAULT 'Physics' CHECK (char_length(trim(subject)) > 0),
  guardian_contact text,
  enrollment_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. ATTENDANCE TABLE
CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'leave')),
  remarks text,
  marked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_student_date_unique UNIQUE (student_id, attendance_date)
);

-- INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_students_class_active
  ON public.students (class, is_active);

CREATE INDEX IF NOT EXISTS idx_attendance_date
  ON public.attendance (attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date
  ON public.attendance (student_id, attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_status
  ON public.attendance (status);

-- UPDATED_AT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_updated_at ON public.attendance;
CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- SECURITY HELPER: Current authenticated user's role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- PROFILES POLICIES
-- Authenticated teachers & owners can view profiles (e.g., to display marked_by)
CREATE POLICY "Authenticated academy users can view profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR public.get_my_role() IN ('teacher', 'owner')
  );

-- Users can update only their own non-role profile fields (prevents privilege escalation)
CREATE POLICY "Users can update own profile without changing role"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- STUDENTS POLICIES
-- Both Teacher and Owner can view students
CREATE POLICY "Authenticated academy users can view students"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() IN ('teacher', 'owner'));

-- Only Teacher can insert, update, or delete students (Owner is read-only)
CREATE POLICY "Teachers can insert students"
  ON public.students
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'teacher');

CREATE POLICY "Teachers can update students"
  ON public.students
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'teacher')
  WITH CHECK (public.get_my_role() = 'teacher');

CREATE POLICY "Teachers can delete students"
  ON public.students
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'teacher');

-- ATTENDANCE POLICIES
-- Both Teacher and Owner can view attendance
CREATE POLICY "Authenticated academy users can view attendance"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() IN ('teacher', 'owner'));

-- Only Teacher can insert, update, or delete attendance (Owner is read-only)
CREATE POLICY "Teachers can insert attendance"
  ON public.attendance
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'teacher');

CREATE POLICY "Teachers can update attendance"
  ON public.attendance
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'teacher')
  WITH CHECK (public.get_my_role() = 'teacher');

CREATE POLICY "Teachers can delete attendance"
  ON public.attendance
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'teacher');
