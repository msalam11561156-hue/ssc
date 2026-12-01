import { StudentData } from '../types';

export interface SortCriterion {
  id: string;
  direction: 'asc' | 'desc';
}

/**
 * Sort a list of students based on user-defined sort criteria.
 * Supported criteria:
 * - alphabetical / name: Student name
 * - gender: Student gender
 * - status: Enrollment status (حالة القيد)
 * - enrollmentType: Enrollment type (نوعية القيد)
 * - religion: Religion (الديانة)
 * - seatNumber: Seat number for current semester or overall (رقم الجلوس)
 * - secretNumber: Secret number for current semester or overall (الرقم السري)
 * - default: Original natural ordering
 */
export function sortStudents(
  students: StudentData[],
  sortBy: SortCriterion[] = [],
  targetSem: string = 'first',
  lang: string = 'ar'
): StudentData[] {
  if (!students || students.length === 0) return [];
  if (!sortBy || sortBy.length === 0) return [...students];

  const activeCriteria = sortBy.filter(c => c && c.id && c.id !== 'default');
  if (activeCriteria.length === 0) return [...students];

  return [...students].sort((a, b) => {
    for (const criteria of activeCriteria) {
      const modifier = criteria.direction === 'desc' ? -1 : 1;

      if (criteria.id === 'alphabetical' || criteria.id === 'name') {
        const nameA = a.name || '';
        const nameB = b.name || '';
        const cmp = nameA.localeCompare(nameB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'gender') {
        const valA = a.gender || '';
        const valB = b.gender || '';
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'status' || criteria.id === 'studentStatus') {
        const valA = a.studentStatus ? (a.studentStatus === 'دمج' ? 'دمج' : 'عادى') : (a.enrollmentStatus || '');
        const valB = b.studentStatus ? (b.studentStatus === 'دمج' ? 'دمج' : 'عادى') : (b.enrollmentStatus || '');
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'exemptionStatus') {
        const valA = a.exemptionStatus || '';
        const valB = b.exemptionStatus || '';
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'enrollmentType') {
        const valA = a.enrollmentType || '';
        const valB = b.enrollmentType || '';
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'religion') {
        const valA = a.religion || '';
        const valB = b.religion || '';
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en');
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'seatNumber') {
        const valA = (a.seatNumbers?.[targetSem] || (targetSem === 'first' ? a.seatNumber : '') || a.seatNumber || '').toString();
        const valB = (b.seatNumbers?.[targetSem] || (targetSem === 'first' ? b.seatNumber : '') || b.seatNumber || '').toString();
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en', { numeric: true });
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'secretNumber') {
        const isSecondSem = targetSem === 'second' || targetSem === 'الفصل الدراسي الثاني';
        const isFirstSem = targetSem === 'first' || targetSem === 'الفصل الدراسي الأول';
        const extractSecret = (st: StudentData): string => {
          const raw = isSecondSem
            ? st.secretNumbers?.['second'] || st.secretNumbers?.['الفصل الدراسي الثاني'] || st.secretNumbers?.[targetSem]
            : isFirstSem
            ? st.secretNumbers?.['first'] || st.secretNumbers?.['الفصل الدراسي الأول'] || st.secretNumbers?.[targetSem]
            : st.secretNumbers?.[targetSem];
          return String(raw || st.secretNumber || '').trim();
        };
        const normalizeDigits = (s: string) =>
          s
            .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
            .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
        const valA = normalizeDigits(extractSecret(a));
        const valB = normalizeDigits(extractSecret(b));
        if (!valA && valB) return 1;
        if (valA && !valB) return -1;
        if (!valA && !valB) continue;
        const numA = /^\d+(?:\.\d+)?$/.test(valA) ? Number(valA) : NaN;
        const numB = /^\d+(?:\.\d+)?$/.test(valB) ? Number(valB) : NaN;
        if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
          return (numA - numB) * modifier;
        }
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en', { numeric: true });
        if (cmp !== 0) return cmp * modifier;
      } else if (criteria.id === 'studentClass' || criteria.id === 'class') {
        const valA = (a.studentClass || '').toString();
        const valB = (b.studentClass || '').toString();
        const cmp = valA.localeCompare(valB, lang === 'ar' ? 'ar' : 'en', { numeric: true });
        if (cmp !== 0) return cmp * modifier;
      }
    }
    return 0;
  });
}
