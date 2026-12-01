import { idbGet, idbSet } from './idbStorage';
import { isTechnicalEducationSchool } from '../i18n';

const REGISTRY_STORAGE_KEY = 'smart_control_deleted_subjects_registry';
const IDB_REGISTRY_KEY = 'smart_control_deleted_subjects_registry';

export function normalizeTechSemesterKey(semester?: string): 'first' | 'second' | undefined {
  if (!semester) return undefined;
  const s = semester.trim();
  if (s === 'second' || s === 'الفصل الدراسي الثاني' || s === 'الفصل الدراسي الثانى') {
    return 'second';
  }
  if (s === 'first' || s === 'الفصل الدراسي الأول' || s === 'الفصل الدراسي الاول') {
    return 'first';
  }
  return undefined;
}

export function resolveTechSemKey(semester?: string): 'first' | 'second' {
  return normalizeTechSemesterKey(semester) || 'first';
}

export function getTechNonTotalColsKey(stage: string, selectedGrade: string, semKey: 'first' | 'second'): string {
  return `${stage}_${selectedGrade}_tech_nontotal_cols_${semKey}`;
}

export function getTechNonTotalOverridesKey(stage: string, selectedGrade: string, semKey: 'first' | 'second'): string {
  return `${stage}_${selectedGrade}_tech_nontotal_overrides_${semKey}`;
}

export function ensureTechNonTotalMigrated(
  stage?: string,
  selectedGrade?: string,
  defaultNonTotalCols?: any[]
): void {
  if (typeof window === 'undefined' || !stage || !selectedGrade) return;
  if (!isTechnicalEducationSchool(undefined, stage)) return;
  try {
    const sharedKey = `${stage}_${selectedGrade}_assessments_custom_cols`;
    const firstKey = getTechNonTotalColsKey(stage, selectedGrade, 'first');
    const secondKey = getTechNonTotalColsKey(stage, selectedGrade, 'second');

    const savedRaw = localStorage.getItem(sharedKey);
    if (savedRaw !== null) {
      const parsed = JSON.parse(savedRaw);
      if (Array.isArray(parsed)) {
        const legacyNonAdded = parsed.filter((c: any) => c && c.isAddedToTotal === false);
        if (legacyNonAdded.length > 0) {
          const addedOnly = parsed.filter((c: any) => c && c.isAddedToTotal !== false);
          if (localStorage.getItem(firstKey) === null) {
            localStorage.setItem(
              firstKey,
              JSON.stringify(filterDeletedSubjects(legacyNonAdded, stage, selectedGrade, 'first'))
            );
          }
          if (localStorage.getItem(secondKey) === null) {
            localStorage.setItem(
              secondKey,
              JSON.stringify(filterDeletedSubjects(legacyNonAdded, stage, selectedGrade, 'second'))
            );
          }
          localStorage.setItem(sharedKey, JSON.stringify(addedOnly));
        }
      }
    }

    if (Array.isArray(defaultNonTotalCols) && defaultNonTotalCols.length > 0) {
      if (localStorage.getItem(sharedKey) !== null) {
        if (localStorage.getItem(firstKey) === null) {
          localStorage.setItem(
            firstKey,
            JSON.stringify(filterDeletedSubjects(defaultNonTotalCols, stage, selectedGrade, 'first'))
          );
        }
        if (localStorage.getItem(secondKey) === null) {
          localStorage.setItem(
            secondKey,
            JSON.stringify(filterDeletedSubjects(defaultNonTotalCols, stage, selectedGrade, 'second'))
          );
        }
      }
    }
  } catch {}
}

const TECH_LEGACY_DEFAULT_SUBJECT_KEYS = new Set([
  'arabic',
  'english',
  'technical_math',
  'technical_science',
  'tech_grade1_competency',
  'religion',
  'computer',
  'applied_math',
  'advanced_tech',
  'tech_grade2_competency',
  'practical_training',
]);

export function ensureTechDefaultSubjectsCleared(stage?: string, selectedGrade?: string): void {
  if (typeof window === 'undefined' || !stage || !selectedGrade) return;
  if (!isTechnicalEducationSchool(undefined, stage)) return;
  try {
    const flagKey = `tech_defaults_cleared_v1_${stage}_${selectedGrade}`;
    if (localStorage.getItem(flagKey) === 'true') return;

    const stripColsKey = (storageKey: string) => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((c: any) => c && !TECH_LEGACY_DEFAULT_SUBJECT_KEYS.has(c.key));
          localStorage.setItem(storageKey, JSON.stringify(filtered));
        }
      } catch {}
    };

    const stripOverridesKey = (storageKey: string) => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, any> = {};
          Object.entries(parsed).forEach(([k, v]) => {
            if (!TECH_LEGACY_DEFAULT_SUBJECT_KEYS.has(k)) {
              next[k] = v;
            }
          });
          localStorage.setItem(storageKey, JSON.stringify(next));
        }
      } catch {}
    };

    const variants = getGradeVariants(selectedGrade);
    variants.forEach((variant) => {
      stripColsKey(`${stage}_${variant}_assessments_custom_cols`);
      stripColsKey(getTechNonTotalColsKey(stage, variant, 'first'));
      stripColsKey(getTechNonTotalColsKey(stage, variant, 'second'));
      stripOverridesKey(`${stage}_${variant}_assessments_default_overrides`);
      stripOverridesKey(getTechNonTotalOverridesKey(stage, variant, 'first'));
      stripOverridesKey(getTechNonTotalOverridesKey(stage, variant, 'second'));
    });

    localStorage.setItem(flagKey, 'true');
  } catch {}
}

function normalizeGradeKey(grade: string): string {
  return (grade || '')
    .trim()
    .replace(/ى/g, 'ي')
    .replace(/[أإآ]/g, 'ا')
    .replace(/\s+/g, ' ');
}

function getGradeVariants(selectedGrade: string): string[] {
  const g = (selectedGrade || '').trim();
  if (!g) return [];
  const variants = new Set<string>([
    selectedGrade,
    g,
    g.replace(/ي/g, 'ى'),
    g.replace(/ى/g, 'ي'),
    normalizeGradeKey(g),
  ]);
  return Array.from(variants).filter(Boolean);
}

function getRegistryEntryKey(stage: string, selectedGrade: string, techSem?: 'first' | 'second'): string {
  const base = `${stage.trim()}::${normalizeGradeKey(selectedGrade)}`;
  return techSem ? `${base}::${techSem}` : base;
}

function readRegistry(): Record<string, string[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REGISTRY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, string[]> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      if (Array.isArray(v)) {
        result[k] = Array.from(new Set(v.filter((item): item is string => typeof item === 'string' && item.length > 0)));
      }
    });
    return result;
  } catch {
    return {};
  }
}

function writeRegistry(registry: Record<string, string[]>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(registry));
  } catch {}
  idbSet(IDB_REGISTRY_KEY, registry).catch(() => {});
}

function stripKeyFromSavedCols(
  stage: string,
  selectedGrade: string,
  keyToRemove: string,
  techSem?: 'first' | 'second'
): void {
  if (typeof window === 'undefined' || !stage || !selectedGrade || !keyToRemove) return;
  const variants = getGradeVariants(selectedGrade);
  const suffixes = techSem
    ? [`tech_nontotal_cols_${techSem}`]
    : ['assessments_custom_cols', 'homeschool_assessments_custom_cols'];

  variants.forEach((variant) => {
    suffixes.forEach((suffix) => {
      const storageKey = `${stage}_${variant}_${suffix}`;
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((c: any) => c && c.key !== keyToRemove);
          if (filtered.length !== parsed.length) {
            localStorage.setItem(storageKey, JSON.stringify(filtered));
          }
        }
      } catch {}
    });
  });
}

function stripKeysFromAllSavedCols(
  stage: string,
  gradeVariant: string,
  keysToRemove: string[],
  techSem?: 'first' | 'second'
): void {
  if (typeof window === 'undefined' || !stage || !gradeVariant || keysToRemove.length === 0) return;
  const removeSet = new Set(keysToRemove);
  const suffixes = techSem
    ? [`tech_nontotal_cols_${techSem}`]
    : ['assessments_custom_cols', 'homeschool_assessments_custom_cols'];

  suffixes.forEach((suffix) => {
    const storageKey = `${stage}_${gradeVariant}_${suffix}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter((c: any) => c && !removeSet.has(c.key));
        if (filtered.length !== parsed.length) {
          localStorage.setItem(storageKey, JSON.stringify(filtered));
        }
      }
    } catch {}
  });
}

function readSemOnlyDeletedKeys(stage: string, selectedGrade: string, semKey: 'first' | 'second'): string[] {
  const merged = new Set<string>();
  try {
    const variants = getGradeVariants(selectedGrade);
    variants.forEach((variant) => {
      const raw = localStorage.getItem(`${stage}_${variant}_deleted_subjects_${semKey}`);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => {
              if (typeof k === 'string' && k) merged.add(k);
            });
          }
        } catch {}
      }
    });

    const registry = readRegistry();
    const entryKey = getRegistryEntryKey(stage, selectedGrade, semKey);
    const regList = registry[entryKey];
    if (Array.isArray(regList)) {
      regList.forEach((k) => {
        if (typeof k === 'string' && k) merged.add(k);
      });
    }
  } catch {
    return Array.from(merged);
  }
  return Array.from(merged);
}

export function getDeletedSubjectKeys(stage?: string, selectedGrade?: string, semester?: string): string[] {
  if (typeof window === 'undefined' || !stage || !selectedGrade) return [];
  const merged = new Set<string>();

  try {
    const variants = getGradeVariants(selectedGrade);
    variants.forEach((variant) => {
      const raw = localStorage.getItem(`${stage}_${variant}_deleted_subjects`);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => {
              if (typeof k === 'string' && k) merged.add(k);
            });
          }
        } catch {}
      }
    });

    const registry = readRegistry();
    const entryKey = getRegistryEntryKey(stage, selectedGrade);
    const regList = registry[entryKey];
    if (Array.isArray(regList)) {
      regList.forEach((k) => {
        if (typeof k === 'string' && k) merged.add(k);
      });
    }

    if (isTechnicalEducationSchool(undefined, stage)) {
      const semKey = normalizeTechSemesterKey(semester);
      if (semKey) {
        readSemOnlyDeletedKeys(stage, selectedGrade, semKey).forEach((k) => merged.add(k));
      }
    }
  } catch {
    return Array.from(merged);
  }

  return Array.from(merged);
}

export function filterDeletedSubjects<T extends { key: string }>(
  cols: T[],
  stage?: string,
  selectedGrade?: string,
  semester?: string
): T[] {
  if (!Array.isArray(cols)) return [];
  if (!stage || !selectedGrade) return cols;
  const deletedKeys = getDeletedSubjectKeys(stage, selectedGrade, semester);
  if (deletedKeys.length === 0) return cols;
  const deletedSet = new Set(deletedKeys);
  return cols.filter((c) => c && !deletedSet.has(c.key));
}

export function markSubjectDeleted(
  stage: string,
  selectedGrade: string,
  key: string,
  semester?: string,
  isAddedToTotal?: boolean
): void {
  if (typeof window === 'undefined' || !stage || !selectedGrade || !key) return;
  try {
    const isTech = isTechnicalEducationSchool(undefined, stage);
    const semKey = isTech ? normalizeTechSemesterKey(semester) : undefined;

    if (isTech && semKey && isAddedToTotal === false) {
      ensureTechNonTotalMigrated(stage, selectedGrade);
      const currentSem = readSemOnlyDeletedKeys(stage, selectedGrade, semKey);
      const nextSem = currentSem.includes(key) ? currentSem : [...currentSem, key];

      const variants = getGradeVariants(selectedGrade);
      variants.forEach((variant) => {
        const storageKey = `${stage}_${variant}_deleted_subjects_${semKey}`;
        if (variant === selectedGrade || localStorage.getItem(storageKey) !== null) {
          localStorage.setItem(storageKey, JSON.stringify(nextSem));
        }
      });

      const registry = readRegistry();
      const entryKey = getRegistryEntryKey(stage, selectedGrade, semKey);
      registry[entryKey] = nextSem;
      writeRegistry(registry);

      stripKeyFromSavedCols(stage, selectedGrade, key, semKey);
      return;
    }

    const current = getDeletedSubjectKeys(stage, selectedGrade);
    const next = current.includes(key) ? current : [...current, key];

    const variants = getGradeVariants(selectedGrade);
    variants.forEach((variant) => {
      const storageKey = `${stage}_${variant}_deleted_subjects`;
      if (variant === selectedGrade || localStorage.getItem(storageKey) !== null) {
        localStorage.setItem(storageKey, JSON.stringify(next));
      }
    });

    const registry = readRegistry();
    const entryKey = getRegistryEntryKey(stage, selectedGrade);
    registry[entryKey] = next;
    writeRegistry(registry);

    // Synchronously remove from any saved subject column lists so immediate restarts stay in sync
    stripKeyFromSavedCols(stage, selectedGrade, key);
  } catch {}
}

export function clearDeletedSubjects(stage?: string, selectedGrade?: string, semester?: string): void {
  if (typeof window === 'undefined' || !stage || !selectedGrade) return;
  try {
    const variants = getGradeVariants(selectedGrade);
    variants.forEach((variant) => {
      localStorage.removeItem(`${stage}_${variant}_deleted_subjects`);
    });

    const registry = readRegistry();
    const entryKey = getRegistryEntryKey(stage, selectedGrade);
    let registryChanged = false;
    if (entryKey in registry) {
      delete registry[entryKey];
      registryChanged = true;
    }

    if (isTechnicalEducationSchool(undefined, stage)) {
      const semKey = normalizeTechSemesterKey(semester);
      const semsToClear: Array<'first' | 'second'> = semKey ? [semKey] : ['first', 'second'];
      semsToClear.forEach((sk) => {
        variants.forEach((variant) => {
          localStorage.removeItem(`${stage}_${variant}_deleted_subjects_${sk}`);
        });
        const semEntryKey = getRegistryEntryKey(stage, selectedGrade, sk);
        if (semEntryKey in registry) {
          delete registry[semEntryKey];
          registryChanged = true;
        }
      });
    }

    if (registryChanged) {
      writeRegistry(registry);
    }
  } catch {}
}

/**
 * مزامنة واسترجاع قائمة المواد المحذوفة من IndexedDB و localStorage عند تشغيل التطبيق أو تحديثه
 * لضمان بقاء المواد المحذوفة محذوفة عبر إعادة التشغيل وتحديثات المطور ما لم يضغط المستخدم على استعادة الافتراضية.
 */
export async function hydrateDeletedSubjectsFromStorage(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const localRegistry = readRegistry();
    const idbRegistryRaw = await idbGet(IDB_REGISTRY_KEY);
    const idbRegistry: Record<string, string[]> =
      idbRegistryRaw && typeof idbRegistryRaw === 'object' && !Array.isArray(idbRegistryRaw)
        ? idbRegistryRaw
        : {};

    const mergedRegistry: Record<string, string[]> = {};
    const addKeys = (entryKey: string, keys: unknown) => {
      if (!Array.isArray(keys)) return;
      const set = new Set<string>(mergedRegistry[entryKey] || []);
      keys.forEach((k) => {
        if (typeof k === 'string' && k) set.add(k);
      });
      if (set.size > 0) {
        mergedRegistry[entryKey] = Array.from(set);
      }
    };

    Object.entries(idbRegistry).forEach(([k, v]) => addKeys(k, v));
    Object.entries(localRegistry).forEach(([k, v]) => addKeys(k, v));

    // Also scan all per-grade *_deleted_subjects(_first|_second) keys in localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const lsKey = localStorage.key(i);
      if (!lsKey) continue;
      if (lsKey.endsWith('_deleted_subjects_first') || lsKey.endsWith('_deleted_subjects_second')) {
        const semKey: 'first' | 'second' = lsKey.endsWith('_deleted_subjects_first') ? 'first' : 'second';
        const suffixLen = `_deleted_subjects_${semKey}`.length;
        const prefix = lsKey.slice(0, -suffixLen);
        const underscoreIdx = prefix.indexOf('_');
        if (underscoreIdx > 0) {
          const st = prefix.slice(0, underscoreIdx);
          const gr = prefix.slice(underscoreIdx + 1);
          try {
            const parsed = JSON.parse(localStorage.getItem(lsKey) || '[]');
            addKeys(getRegistryEntryKey(st, gr, semKey), parsed);
          } catch {}
        }
      } else if (lsKey.endsWith('_deleted_subjects')) {
        const prefix = lsKey.slice(0, -'_deleted_subjects'.length);
        const underscoreIdx = prefix.indexOf('_');
        if (underscoreIdx > 0) {
          const st = prefix.slice(0, underscoreIdx);
          const gr = prefix.slice(underscoreIdx + 1);
          try {
            const parsed = JSON.parse(localStorage.getItem(lsKey) || '[]');
            addKeys(getRegistryEntryKey(st, gr), parsed);
          } catch {}
        }
      }
    }

    if (Object.keys(mergedRegistry).length > 0) {
      localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(mergedRegistry));
      idbSet(IDB_REGISTRY_KEY, mergedRegistry).catch(() => {});

      // Ensure per-grade localStorage keys & saved columns also match the merged registry
      Object.entries(mergedRegistry).forEach(([entryKey, keys]) => {
        const parts = entryKey.split('::');
        if (parts.length < 2 || !parts[0]) return;
        const st = parts[0];
        const normGrade = parts[1];
        const semKey = parts[2] === 'first' || parts[2] === 'second' ? parts[2] : undefined;
        const variants = getGradeVariants(normGrade);
        variants.forEach((variant) => {
          const perGradeKey = semKey
            ? `${st}_${variant}_deleted_subjects_${semKey}`
            : `${st}_${variant}_deleted_subjects`;
          const existingRaw = localStorage.getItem(perGradeKey);
          if (existingRaw !== null || variant === normGrade) {
            try {
              const existingParsed = existingRaw ? JSON.parse(existingRaw) : [];
              const mergedList = Array.from(
                new Set([
                  ...(Array.isArray(existingParsed) ? existingParsed : []),
                  ...keys,
                ])
              );
              localStorage.setItem(perGradeKey, JSON.stringify(mergedList));
            } catch {
              localStorage.setItem(perGradeKey, JSON.stringify(keys));
            }
          }
          stripKeysFromAllSavedCols(st, variant, keys, semKey);
        });
      });

      window.dispatchEvent(new CustomEvent('deleted-subjects-hydrated'));
    }
  } catch (err) {
    console.warn('[DeletedSubjects] Hydration warning:', err);
  }
}
