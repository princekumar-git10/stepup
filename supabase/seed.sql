-- STEP UP ACADEMY — Initial Sample Students (4 in Class 11th, 1 in Class 12th)
-- Run this in the Supabase SQL Editor after running 001_initial_schema.sql.

INSERT INTO public.students (student_code, full_name, class, subject, guardian_contact, enrollment_date, is_active)
VALUES
  ('SUA-11-001', 'Aarav Sharma', '11th', 'Physics', '+91 98765 43210', '2026-04-01', true),
  ('SUA-11-002', 'Ananya Verma', '11th', 'Physics', '+91 98765 43211', '2026-04-01', true),
  ('SUA-11-003', 'Rohan Gupta', '11th', 'Physics', '+91 98765 43212', '2026-04-05', true),
  ('SUA-11-004', 'Priya Nair', '11th', 'Physics', '+91 98765 43213', '2026-04-10', true),
  ('SUA-12-001', 'Kabir Malhotra', '12th', 'Physics', '+91 98765 43214', '2026-04-01', true)
ON CONFLICT (student_code) DO NOTHING;
