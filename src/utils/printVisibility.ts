const normalizeWordsInput = (val: string): string =>
  val
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .trim();

const extractArabicWords = (val: string): string[] =>
  normalizeWordsInput(val)
    .split(/[\s\-_/\\.,،؛:()[\]{}"'«»]+/)
    .filter(Boolean);

export function shouldHidePrintButtons(
  administration?: string,
  schoolName?: string
): boolean {
  let admin = administration;
  let school = schoolName;

  if ((admin === undefined || school === undefined) && typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('sheet_control_school_data');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (admin === undefined && typeof parsed?.administration === 'string') {
          admin = parsed.administration;
        }
        if (school === undefined && typeof parsed?.schoolName === 'string') {
          school = parsed.schoolName;
        }
      }
    } catch {
      // Ignore localStorage parse errors
    }
  }

  const adminWords = extractArabicWords(admin || '');
  const schoolWords = extractArabicWords(school || '');

  return adminWords.includes('السلام') && schoolWords.includes('طاهر');
}
