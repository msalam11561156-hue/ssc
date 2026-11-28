import { StudentData } from '../types';

export function normalizeArabicDigits(val: unknown): string {
  if (val === undefined || val === null) return '';
  return String(val)
    .trim()
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/\s+/g, ' ');
}

function getSemesterKey(semester: string): string {
  if (semester === 'second' || semester === 'الفصل الدراسي الثاني') return 'second';
  if (semester === 'first' || semester === 'الفصل الدراسي الأول') return 'first';
  return semester;
}

export function getStudentSeat(student: StudentData, semester: string): string {
  const semKey = getSemesterKey(semester);
  const raw =
    student.seatNumbers?.[semester] ??
    student.seatNumbers?.[semKey] ??
    student.seatNumber ??
    '';
  return normalizeArabicDigits(raw).trim();
}

export function getStudentSecret(student: StudentData, semester: string): string {
  const semKey = getSemesterKey(semester);
  const raw =
    student.secretNumbers?.[semester] ??
    student.secretNumbers?.[semKey] ??
    student.secretNumber ??
    '';
  return normalizeArabicDigits(raw).trim();
}

/**
 * Validates that all students of the grade have complete data for:
 * 1. الاسم (Name)
 * 2. الرقم القومى (National ID - 14 digits)
 * 3. حالة القيد (Enrollment Status / Student Status)
 * 4. الديانة (Religion)
 * 5. رقم الجلوس (Seat Number)
 * 6. الرقم السري (Secret Number)
 */
export function validateAllStudentsComplete(
  students: StudentData[],
  semester: string
): boolean {
  if (!students || students.length < 10) {
    return false;
  }

  for (const student of students) {
    // 1. الاسم
    const name = (student.name || '').trim();
    if (!name) {
      return false;
    }

    // 2. الرقم القومى (14 digits)
    const cleanNid = normalizeArabicDigits(student.nationalId || '').replace(/\D/g, '');
    if (!cleanNid || cleanNid.length !== 14) {
      return false;
    }

    // 3. حالة القيد
    const enrollmentStatus = (
      student.enrollmentStatus ||
      student.studentStatus ||
      ''
    ).trim();
    if (!enrollmentStatus) {
      return false;
    }

    // 4. الديانة
    const religion = (student.religion || '').trim();
    if (!religion) {
      return false;
    }

    // 5. رقم الجلوس
    const seat = getStudentSeat(student, semester);
    if (!seat) {
      return false;
    }

    // 6. الرقم السري
    const secret = getStudentSecret(student, semester);
    if (!secret) {
      return false;
    }
  }

  return true;
}

// Alias for backwards compatibility
export const validateFirstTenStudentsComplete = validateAllStudentsComplete;
