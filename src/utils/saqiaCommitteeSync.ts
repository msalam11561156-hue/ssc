import { EducationalStage, EducationType, Language, SchoolData, StudentData } from '../types';
import { translations } from '../i18n';

export interface StageDefaultGradeOption {
  gradeKey: string;
  displayName: string;
}

const GENERAL_SECONDARY_DIVISIONS = [
  'literary',
  'scientific',
  'modern_medical',
  'modern_engineering',
  'modern_business',
  'modern_arts',
];

const TECHNICAL_STAGES_LIST: EducationalStage[] = [
  'commercial_technical',
  'industrial_technical',
  'agricultural_technical',
  'hotel_technical',
];

export const COMMITTEE_SETTINGS_BY_GRADE_KEY = 'sheet_control_committee_settings_by_grade';
export const SAQIA_COMMITTEE_SETTINGS_UPDATED_EVENT = 'saqia_committee_settings_updated';

export function isTechnicalEducationContext(
  stage: EducationalStage,
  educationType: EducationType
): boolean {
  return educationType === 'technical' || TECHNICAL_STAGES_LIST.includes(stage);
}

export function getStageDisplayLabel(
  stage: EducationalStage,
  educationType: EducationType,
  lang: Language = 'ar'
): string {
  const t = translations[lang];
  if (stage === 'kindergarten') return 'رياض أطفال';
  if (stage === 'primary') return 'المرحلة الابتدائية';
  if (stage === 'middle') return 'المرحلة الإعدادية';
  if (stage === 'secondary') return 'المرحلة الثانوية - البكالوريا';
  if (stage === 'commercial_technical') return 'التعليم الفنى التجارى';
  if (stage === 'industrial_technical') return 'التعليم الفنى الصناعى';
  if (stage === 'agricultural_technical') return 'التعليم الفنى الزراعى';
  if (stage === 'hotel_technical') return 'التعليم الفنى الفندقى';
  if (educationType === 'technical') return 'مدارس التعليم الفنى';
  const stageStr: string = stage || '';
  const stageKey = stageStr ? stageStr.replace(/_([a-z])/g, (g) => g[1].toUpperCase()) : '';
  return ((t as Record<string, unknown>)[stageKey] as string) || '';
}

export function getDefaultGradesForStage(
  schoolData: SchoolData,
  lang: Language = 'ar'
): StageDefaultGradeOption[] {
  const t = translations[lang];
  const stage = schoolData.stage;
  const isTech = isTechnicalEducationContext(stage, schoolData.educationType);

  let rawGrades: string[] = [];
  let suffix = '';

  switch (stage) {
    case 'kindergarten':
      rawGrades = (t as unknown as { kgGrades: string[] }).kgGrades || [];
      break;
    case 'primary':
      rawGrades = t.primaryGrades || [];
      suffix = ' الابتدائي';
      break;
    case 'middle':
      rawGrades = t.middleGrades || [];
      suffix = ' الإعدادي';
      break;
    case 'secondary':
      rawGrades = t.secondaryGrades || [];
      suffix = ' الثانوي';
      break;
    case 'commercial_technical':
    case 'industrial_technical':
    case 'agricultural_technical':
    case 'hotel_technical':
      rawGrades = t.secondaryGrades || [];
      suffix = ' الفنى';
      break;
    default:
      if (isTech) {
        rawGrades = t.secondaryGrades || [];
        suffix = ' الفنى';
      }
      break;
  }

  return rawGrades.map((gradeKey) => ({
    gradeKey,
    displayName: suffix && !gradeKey.includes(suffix.trim()) ? `${gradeKey}${suffix}` : gradeKey,
  }));
}

export function resolveGradeWithDivision(
  baseGrade: string,
  schoolData: SchoolData
): string {
  const isTech = isTechnicalEducationContext(schoolData.stage, schoolData.educationType);
  const activeTechnicalDivision =
    isTech && schoolData.division && !GENERAL_SECONDARY_DIVISIONS.includes(schoolData.division)
      ? schoolData.division.trim()
      : '';

  const isSecondSecondary =
    !isTech &&
    schoolData.stage === 'secondary' &&
    (baseGrade === 'الصف الثاني' ||
      baseGrade.includes('الثاني') ||
      baseGrade.toLowerCase().includes('2nd'));

  const activeDivision =
    schoolData.division || (schoolData.secondarySystem === 'modern' ? 'modern_medical' : 'literary');

  if (isTech && activeTechnicalDivision) {
    return `${baseGrade}_${activeTechnicalDivision}`;
  }
  if (isSecondSecondary) {
    return `${baseGrade}_${activeDivision}`;
  }
  return baseGrade;
}

export function getCommitteeStorageKeysForGrade(
  baseGrade: string,
  schoolData: SchoolData
): {
  committeeStorageKey: string;
  legacyCommitteeStorageKey: string;
  resolvedGrade: string;
  semSuffix: 'first' | 'second';
  studentsDataKey: string;
  fallbackStudentsDataKey: string;
} {
  const resolvedGrade = resolveGradeWithDivision(baseGrade, schoolData);
  const sysSuffix =
    schoolData.systemType && schoolData.systemType !== 'regular'
      ? `_${schoolData.systemType}`
      : '';
  const committeeStorageKey = `${schoolData.stage || 'default'}_${resolvedGrade || 'default'}${sysSuffix}`;
  const legacyCommitteeStorageKey = `${schoolData.stage || 'default'}_${baseGrade || 'default'}${sysSuffix}`;
  const semSuffix: 'first' | 'second' = schoolData.semester === 'second' ? 'second' : 'first';

  const stageSystemSuffix =
    schoolData.systemType === 'homeschool'
      ? '_homeschool'
      : schoolData.systemType === 'services'
      ? '_services'
      : '';

  const studentsDataKey =
    schoolData.semester === 'retake'
      ? `${schoolData.stage}_${resolvedGrade}${stageSystemSuffix}_retake`
      : `${schoolData.stage}_${resolvedGrade}${stageSystemSuffix}_shared`;
  const fallbackStudentsDataKey =
    schoolData.semester === 'retake'
      ? `${schoolData.stage}_${baseGrade}${stageSystemSuffix}_retake`
      : `${schoolData.stage}_${baseGrade}${stageSystemSuffix}_shared`;

  return {
    committeeStorageKey,
    legacyCommitteeStorageKey,
    resolvedGrade,
    semSuffix,
    studentsDataKey,
    fallbackStudentsDataKey,
  };
}

export function getTotalStudentsForGrade(
  baseGrade: string,
  schoolData: SchoolData,
  studentsDataByStage: Record<string, StudentData[]>
): number {
  const { studentsDataKey, fallbackStudentsDataKey } = getCommitteeStorageKeysForGrade(
    baseGrade,
    schoolData
  );
  const direct = studentsDataByStage[studentsDataKey] || studentsDataByStage[fallbackStudentsDataKey];
  if (Array.isArray(direct)) {
    return direct.length;
  }
  return 0;
}

export function readCommitteeCountFromSettings(
  baseGrade: string,
  schoolData: SchoolData,
  studentsDataByStage: Record<string, StudentData[]>
): number {
  const {
    committeeStorageKey,
    legacyCommitteeStorageKey,
    semSuffix,
  } = getCommitteeStorageKeysForGrade(baseGrade, schoolData);
  const total = getTotalStudentsForGrade(baseGrade, schoolData, studentsDataByStage);

  try {
    const raw = localStorage.getItem(COMMITTEE_SETTINGS_BY_GRADE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const entry =
      parsed?.[`${committeeStorageKey}_${semSuffix}`] ??
      parsed?.[committeeStorageKey] ??
      parsed?.[`${legacyCommitteeStorageKey}_${semSuffix}`] ??
      parsed?.[legacyCommitteeStorageKey];

    const countPerComm =
      Number(entry?.committeeSize) >= 1 ? Number(entry.committeeSize) : 20;
    const mergeLast =
      typeof entry?.mergeLastCommittee === 'boolean' ? entry.mergeLastCommittee : false;
    const distMode = entry?.distributionMode === 'custom' ? 'custom' : 'uniform';
    const validCustom = Array.isArray(entry?.customCommitteeCounts)
      ? entry.customCommitteeCounts
          .map((v: unknown) => Number(v))
          .filter((n: number) => Number.isFinite(n) && n >= 1)
      : [];

    if (distMode === 'custom') {
      if (total === 0) {
        return validCustom.length;
      }
      if (validCustom.length > 0) {
        const customSum = validCustom.reduce((s: number, n: number) => s + n, 0);
        let acc = 0;
        let usedCommittees = 0;
        for (const c of validCustom) {
          if (acc < total) {
            usedCommittees += 1;
            acc += c;
          }
        }
        if (customSum < total) {
          usedCommittees += Math.ceil((total - customSum) / countPerComm);
        }
        return usedCommittees;
      }
      return Math.ceil(total / countPerComm);
    }

    if (total === 0) {
      return 0;
    }
    const fullComms = Math.floor(total / countPerComm);
    const hasIncLast = total > countPerComm && total % countPerComm !== 0;
    return mergeLast && hasIncLast ? fullComms : Math.ceil(total / countPerComm);
  } catch {
    if (total === 0) return 0;
    return Math.ceil(total / 20);
  }
}

export function writeCommitteeCountToSettings(
  baseGrade: string,
  targetCommitteesCount: number,
  schoolData: SchoolData,
  studentsDataByStage: Record<string, StudentData[]>
): void {
  const safeCount = Math.max(0, Math.floor(targetCommitteesCount));
  const { committeeStorageKey, semSuffix } = getCommitteeStorageKeysForGrade(
    baseGrade,
    schoolData
  );
  const total = getTotalStudentsForGrade(baseGrade, schoolData, studentsDataByStage);

  try {
    const raw = localStorage.getItem(COMMITTEE_SETTINGS_BY_GRADE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const existing =
      parsed?.[`${committeeStorageKey}_${semSuffix}`] ?? parsed?.[committeeStorageKey] ?? {};

    const prevCommitteeSize =
      Number(existing?.committeeSize) >= 1 ? Number(existing.committeeSize) : 20;
    const prevMerge =
      typeof existing?.mergeLastCommittee === 'boolean' ? existing.mergeLastCommittee : false;

    let nextCustomCounts: number[] = [];
    let nextCommitteeSize = prevCommitteeSize;

    if (safeCount === 0) {
      nextCustomCounts = [];
    } else if (total === 0) {
      nextCustomCounts = Array.from({ length: safeCount }, () => prevCommitteeSize);
    } else {
      const effectiveCount = Math.min(safeCount, total);
      const basePerCommittee = Math.floor(total / effectiveCount);
      const remainder = total % effectiveCount;
      nextCustomCounts = Array.from({ length: effectiveCount }, (_, idx) =>
        idx < remainder ? basePerCommittee + 1 : basePerCommittee
      );
      nextCommitteeSize = Math.max(1, Math.ceil(total / effectiveCount));
    }

    const prevStartCommitteeNumber =
      Number(existing?.startCommitteeNumber) >= 1
        ? Math.floor(Number(existing.startCommitteeNumber))
        : 1;

    const updatedPayload = {
      committeeSize: nextCommitteeSize,
      mergeLastCommittee: prevMerge,
      distributionMode: safeCount > 0 ? 'custom' : existing?.distributionMode || 'uniform',
      customCommitteeCounts: nextCustomCounts,
      startCommitteeNumber: prevStartCommitteeNumber,
    };

    parsed[`${committeeStorageKey}_${semSuffix}`] = updatedPayload;
    parsed[committeeStorageKey] = updatedPayload;

    localStorage.setItem(COMMITTEE_SETTINGS_BY_GRADE_KEY, JSON.stringify(parsed));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SAQIA_COMMITTEE_SETTINGS_UPDATED_EVENT, {
          detail: { committeeStorageKey, semSuffix, count: safeCount },
        })
      );
    }
  } catch {
    // Ignore localStorage quota errors
  }
}

export interface GradeCommitteeSettingsState {
  committeeSize: number | '';
  mergeLastCommittee: boolean;
  distributionMode: 'uniform' | 'custom';
  customCommitteeCounts: (number | '')[];
  startCommitteeNumber: number | '';
  semSuffix: 'first' | 'second';
}

export function readFullCommitteeSettingsForGrade(
  baseGrade: string,
  schoolData: SchoolData
): GradeCommitteeSettingsState {
  const {
    committeeStorageKey,
    legacyCommitteeStorageKey,
    semSuffix,
  } = getCommitteeStorageKeysForGrade(baseGrade, schoolData);

  const defaults: GradeCommitteeSettingsState = {
    committeeSize: 20,
    mergeLastCommittee: false,
    distributionMode: 'uniform',
    customCommitteeCounts: [],
    startCommitteeNumber: 1,
    semSuffix,
  };

  try {
    const raw = localStorage.getItem(COMMITTEE_SETTINGS_BY_GRADE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const entry =
      parsed?.[`${committeeStorageKey}_${semSuffix}`] ??
      parsed?.[committeeStorageKey] ??
      parsed?.[`${legacyCommitteeStorageKey}_${semSuffix}`] ??
      parsed?.[legacyCommitteeStorageKey];

    if (!entry) return defaults;

    const validCustom = Array.isArray(entry.customCommitteeCounts)
      ? entry.customCommitteeCounts
          .map((v: unknown) => Number(v))
          .filter((n: number) => Number.isFinite(n) && n >= 1)
      : [];

    return {
      committeeSize: Number(entry.committeeSize) >= 1 ? Number(entry.committeeSize) : 20,
      mergeLastCommittee:
        typeof entry.mergeLastCommittee === 'boolean' ? entry.mergeLastCommittee : false,
      distributionMode: entry.distributionMode === 'custom' ? 'custom' : 'uniform',
      customCommitteeCounts: validCustom,
      startCommitteeNumber:
        Number(entry.startCommitteeNumber) >= 1
          ? Math.floor(Number(entry.startCommitteeNumber))
          : 1,
      semSuffix,
    };
  } catch {
    return defaults;
  }
}

export function saveFullCommitteeSettingsForGrade(
  baseGrade: string,
  settings: Omit<GradeCommitteeSettingsState, 'semSuffix'>,
  schoolData: SchoolData
): void {
  const { committeeStorageKey, semSuffix } = getCommitteeStorageKeysForGrade(
    baseGrade,
    schoolData
  );

  try {
    const raw = localStorage.getItem(COMMITTEE_SETTINGS_BY_GRADE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const validSize =
      typeof settings.committeeSize === 'number' && settings.committeeSize >= 1
        ? settings.committeeSize
        : 20;
    const validCustom = settings.customCommitteeCounts
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n >= 1);

    const validStartCommittee =
      typeof settings.startCommitteeNumber === 'number' && settings.startCommitteeNumber >= 1
        ? Math.floor(settings.startCommitteeNumber)
        : 1;

    const payload = {
      committeeSize: validSize,
      mergeLastCommittee: settings.mergeLastCommittee,
      distributionMode: settings.distributionMode,
      customCommitteeCounts: validCustom,
      startCommitteeNumber: validStartCommittee,
    };

    parsed[`${committeeStorageKey}_${semSuffix}`] = payload;
    parsed[committeeStorageKey] = payload;
    localStorage.setItem(COMMITTEE_SETTINGS_BY_GRADE_KEY, JSON.stringify(parsed));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SAQIA_COMMITTEE_SETTINGS_UPDATED_EVENT, {
          detail: { committeeStorageKey, semSuffix },
        })
      );
    }
  } catch {
    // Ignore localStorage quota errors
  }
}

export interface DigitalSaqiaInstance {
  id: string;
  name: string;
  stageBucketKey: string;
  targetGrades: string[];
  createdAt: string;
}

export const SAQIA_INSTANCES_STORAGE_KEY = 'smart_control_saqia_instances_v1';

export function getStageBaseBucketKey(schoolData: SchoolData): string {
  const stagePart = schoolData.stage || 'default';
  const sysPart =
    schoolData.systemType && schoolData.systemType !== 'regular'
      ? `_${schoolData.systemType}`
      : '';
  return `${stagePart}${sysPart}`;
}

export function getSaqiaScopedBucketKey(
  schoolData: SchoolData,
  saqiaId?: string
): string {
  const base = getStageBaseBucketKey(schoolData);
  return saqiaId ? `${base}__saqia_${saqiaId}` : base;
}

export function loadAllDigitalSaqias(): DigitalSaqiaInstance[] {
  try {
    const raw = localStorage.getItem(SAQIA_INSTANCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is DigitalSaqiaInstance =>
          Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim())
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        stageBucketKey: typeof item.stageBucketKey === 'string' ? item.stageBucketKey : 'default',
        targetGrades: Array.isArray(item.targetGrades)
          ? item.targetGrades.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
          : [],
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function saveAllDigitalSaqias(list: DigitalSaqiaInstance[]): void {
  try {
    localStorage.setItem(SAQIA_INSTANCES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function loadDigitalSaqiasForStage(schoolData: SchoolData): DigitalSaqiaInstance[] {
  const bucket = getStageBaseBucketKey(schoolData);
  return loadAllDigitalSaqias().filter((s) => s.stageBucketKey === bucket);
}

export function getExcludedGradesFromOtherSaqias(
  schoolData: SchoolData,
  editingSaqiaId?: string
): Map<string, string> {
  const saqias = loadDigitalSaqiasForStage(schoolData);
  const excludedMap = new Map<string, string>();
  saqias.forEach((saqia) => {
    if (editingSaqiaId && saqia.id === editingSaqiaId) return;
    saqia.targetGrades.forEach((gradeKey) => {
      if (!excludedMap.has(gradeKey)) {
        excludedMap.set(gradeKey, saqia.name);
      }
    });
  });
  return excludedMap;
}

export function getGradeExamScheduleCount(
  gradeKey: string,
  schoolData: SchoolData
): number {
  const stage = schoolData.stage || 'default';
  const semester = schoolData.semester || 'first';
  const resolvedGrade = resolveGradeWithDivision(gradeKey, schoolData);
  const keysToTry = Array.from(
    new Set([
      `sheet_control_exam_schedule_${stage}_${resolvedGrade}_${semester}`,
      `sheet_control_exam_schedule_${stage}_${gradeKey}_${semester}`,
    ])
  );
  for (const key of keysToTry) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.length;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }
  return 0;
}

export function cleanupSaqiaScopedStorage(
  stageBucketKey: string,
  saqiaId: string
): void {
  const scopedBucket = `${stageBucketKey}__saqia_${saqiaId}`;
  try {
    const gradesRaw = localStorage.getItem('smart_control_saqia_grades_by_stage_v1');
    if (gradesRaw) {
      const parsed = JSON.parse(gradesRaw);
      if (parsed && typeof parsed === 'object' && scopedBucket in parsed) {
        delete parsed[scopedBucket];
        localStorage.setItem('smart_control_saqia_grades_by_stage_v1', JSON.stringify(parsed));
      }
    }
    const commRaw = localStorage.getItem('smart_control_saqia_committees_by_stage_v1');
    if (commRaw) {
      const parsed = JSON.parse(commRaw);
      if (parsed && typeof parsed === 'object' && scopedBucket in parsed) {
        delete parsed[scopedBucket];
        localStorage.setItem('smart_control_saqia_committees_by_stage_v1', JSON.stringify(parsed));
      }
    }
    localStorage.removeItem(`smart_control_saqia_observers_v1_${saqiaId}`);
    localStorage.removeItem(`smart_control_saqia_supervisors_v1_${saqiaId}`);
    localStorage.removeItem(`smart_control_saqia_committees_seeded_${saqiaId}`);
  } catch {
    // Ignore storage errors
  }
}

