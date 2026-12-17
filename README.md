# STEP UP ACADEMY — Student Attendance Management System

A role-based Student Attendance Management Web Application built for **STEP UP ACADEMY** (CBSE Class 11th & 12th Physics) using React, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion, and **Firebase** (Firebase Authentication, Cloud Firestore, and Analytics).

## Features

- **4 Core Sections**: Dashboard, Take Attendance, Students, and Reports (with a separate Profile Menu for Account Settings & Logout).
- **Role-Based Access Control**:
  - **Teacher**: Take/edit daily attendance, Mark All Present, add/edit/deactivate students, view reports, export CSV/PDF.
  - **Owner / Admin**: Separate login credentials, read-only access to all students, attendance records, monthly analytics, and CSV/PDF report downloads.
- **Data Integrity**:
  - Deterministic Firestore document IDs (`<student_id>_<attendance_date>`) prevent duplicate daily attendance records.
  - Atomic batch upserts update existing records when revisiting a date.
  - Inactive students are excluded from new attendance sessions while retaining historical attendance.
  - Unmarked students are clearly indicated and never silently marked present.
  - All calendar dates and boundaries use `Asia/Kolkata` (IST).
- **Modular Design System**:
  - All colors, typography, radii, shadows, and status tokens live in `src/index.css`.
  - All Framer Motion variants/transitions live in `src/theme/motion.ts`.

---

## 1. Local Development

```bash
npm install
npm run dev
```

---

## 2. Firebase Setup (`stepup-32de8`)

Your Firebase Web App config is wired in `src/lib/firebase.ts`. Complete these steps in the [Firebase Console](https://console.firebase.google.com/project/stepup-32de8):

1. **Enable Authentication**:
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Google** (recommended — select a project support email and Save).
   - Optionally enable **Email/Password** as well.

2. **Create Cloud Firestore & Authorize Teacher / Owner Emails**:
   - Go to **Build → Firestore Database → Create database** (Production mode, region `asia-south1` recommended).
   - Deploy or paste the rules from `firestore.rules` into **Firestore Database → Rules**.
   - In **Firestore Database → Data**, create an `authorized_users` collection with one document per authorized Google email (Document ID = **lowercase email**):
     - Teacher document (`authorized_users/teacher-email@gmail.com`):
       ```json
       {
         "role": "teacher",
         "full_name": "Physics Faculty"
       }
       ```
     - Owner document (`authorized_users/owner-email@gmail.com`):
       ```json
       {
         "role": "owner",
         "full_name": "Academy Owner"
       }
       ```
   - When either user clicks **Continue with Google** on the login page, their `profiles/{uid}` document is automatically provisioned with their assigned role. Unauthorized Google accounts are blocked.

3. **Initialize Sample Students**:
   - Sign in as the **Teacher** account, open **Students**, and click **Load Initial 5 Students (11th & 12th)** to populate the 4 Class 11th students and 1 Class 12th student.

---

## 3. Deploying to Vercel (or Firebase Hosting)

### Vercel
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [vercel.com](https://vercel.com) (Framework preset: **Vite**, build command `npm run build`, output directory `dist`).
3. `vercel.json` is pre-configured for SPA client-side routing.
4. Share the deployed URL with the academy owner along with their own login credentials.

### Firebase Hosting (Alternative)
```bash
npm run build
firebase deploy
```
(`firebase.json` is pre-configured for Firestore rules, indexes, and Hosting SPA rewrites.)
# stepup
