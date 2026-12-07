import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  FileDown,
  Layers,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { ControlData, Language, SchoolData, StudentData } from '../types';
import { getActiveFooterTagline } from '../utils/adFilter';
import qrCodeUrl from '../assets/images/asd11.jpg';
import {
  DigitalSaqiaInstance,
  getDefaultGradesForStage,
  getSaqiaScopedBucketKey,
  getStageDisplayLabel,
  readCommitteeCountFromSettings,
  resolveGradeWithDivision,
} from '../utils/saqiaCommitteeSync';
import {
  loadStoredStaff,
  SAQIA_OBSERVERS_STORAGE_KEY,
  SAQIA_SUPERVISORS_STORAGE_KEY,
  SaqiaStaffMember,
  SaqiaWorkDay,
} from './DigitalSaqiaStaffModal';
import {
  loadStageCommittees,
  loadStageGrades,
  SaqiaCommittee,
  SaqiaGrade,
} from './DigitalSaqiaCommitteesModal';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';
import { DigitalSaqiaStatisticsView } from './DigitalSaqiaStatisticsView';

export interface SaqiaExamScheduleItemRaw {
  id: string;
  day: string;
  date: string;
  period: string;
  fromTime?: string;
  toTime?: string;
  subject: string;
}

export interface SaqiaSessionGradeRow {
  gradeKey: string;
  gradeDisplayName: string;
  subject: string;
  timeRange: string;
  committeeRangeLabel: string;
  committeeNames: string[];
}

export interface SaqiaCommitteeRowAssignment {
  committeeId: string;
  committeeName: string;
  committeeLabel: string;
  observer1Name: string;
  observer2Name: string;
}

export interface SaqiaSupervisorBlock {
  supervisorName: string;
  startIndex: number;
  count: number;
}

export interface SaqiaReportSession {
  id: string;
  day: string;
  date: string;
  formattedDate: string;
  period: string;
  gradeRows: SaqiaSessionGradeRow[];
  committeeRows: SaqiaCommitteeRowAssignment[];
  supervisorBlocks: SaqiaSupervisorBlock[];
  securityOfficerName: string;
  standbyObservers: string[];
  standbySupervisors: string[];
}

interface StoredSaqiaDistributionState {
  signature: string;
  committeesPerSupervisor: number;
  rotationOffset: number;
  sessions: SaqiaReportSession[];
}

const DAY_SORT_ORDER: Record<string, number> = {
  السبت: 1,
  الأحد: 2,
  الاحد: 2,
  الإثنين: 3,
  الاثنين: 3,
  الثلاثاء: 4,
  الأربعاء: 5,
  الاربعاء: 5,
  الخميس: 6,
  الجمعة: 7,
};

const PERIOD_SORT_ORDER: Record<string, number> = {
  'الفترة الأولى': 1,
  'الفترة الاولى': 1,
  'الفترة الثانية': 2,
  'الفترة الثالثة': 3,
  'الفترة الرابعة': 4,
  'الفترة الخامسة': 5,
};

function normalizeDayName(day: string): SaqiaWorkDay | string {
  const trimmed = (day || '').trim();
  if (trimmed === 'الاحد') return 'الأحد';
  if (trimmed === 'الإثنين') return 'الاثنين';
  if (trimmed === 'الاربعاء') return 'الأربعاء';
  return trimmed;
}

function parseExamDateParts(rawDate: string): { day: string; month: string; year: string } | null {
  const trimmed = (rawDate || '').trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return {
      day: day.padStart(2, '0'),
      month: month.padStart(2, '0'),
      year,
    };
  }
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return {
      day: day.padStart(2, '0'),
      month: month.padStart(2, '0'),
      year,
    };
  }
  return null;
}

function formatExamDateForHeader(rawDate: string): string {
  const parts = parseExamDateParts(rawDate);
  if (parts) {
    return `\u200F${parts.day}\u200F - \u200F${parts.month}\u200F - \u200F${parts.year}`;
  }
  return (rawDate || '').trim();
}

function truncateStaffName(name: string, maxLen = 30): string {
  const trimmed = (name || '').trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen);
}

function formatTimeRangeForReport(fromTime?: string, toTime?: string): string {
  const f = (fromTime || '').trim().replace(/:/g, '.');
  const t = (toTime || '').trim().replace(/:/g, '.');
  if (f && t) return `${f} - ${t}`;
  if (f) return f;
  if (t) return t;
  return '—';
}

function resolveSignatures(
  controlData?: ControlData,
  schoolData?: SchoolData,
  stage?: string
): {
  dataOfficer: string;
  controlHead: string;
  committeeHead: string;
} {
  let dataOfficer = controlData?.dataOfficer || (schoolData as any)?.dataOfficer || '';
  let controlHead = controlData?.controlHead || (schoolData as any)?.controlHead || '';
  let committeeHead = controlData?.committeeHead || (schoolData as any)?.committeeHead || '';

  const isEmpty = (val?: string) => !val || !val.trim() || val.trim().startsWith('...');

  if (isEmpty(dataOfficer) || isEmpty(controlHead) || isEmpty(committeeHead)) {
    const keys = [
      'sheet_control_official_control_data_by_stage',
      'sheet_control_control_data_by_stage',
      'sheet_control_trial_control_data_by_stage',
    ];
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            const stageEntry = stage ? parsed[stage] : undefined;
            const fallbackEntry = parsed[''] || Object.values(parsed)[0];
            const entry = stageEntry || fallbackEntry;
            if (isEmpty(dataOfficer) && entry?.dataOfficer) dataOfficer = entry.dataOfficer;
            if (isEmpty(controlHead) && entry?.controlHead) controlHead = entry.controlHead;
            if (isEmpty(committeeHead) && entry?.committeeHead) committeeHead = entry.committeeHead;
          }
        }
      } catch {}
    }
  }

  if (isEmpty(dataOfficer)) {
    dataOfficer = localStorage.getItem('school_data_officer') || '';
  }
  if (isEmpty(controlHead)) {
    controlHead = localStorage.getItem('school_control_head') || '';
  }
  if (isEmpty(committeeHead)) {
    committeeHead = localStorage.getItem('school_committee_head') || '';
  }

  return {
    dataOfficer: dataOfficer.trim() || '................',
    controlHead: controlHead.trim() || '................',
    committeeHead: committeeHead.trim() || '................',
  };
}

function computeFooterSignaturesFontSize(
  dataOfficer: string,
  controlHead: string,
  committeeHead: string,
  targetWidth = 820
): number {
  // Base font size reduced by 20%: was 13.5px -> 10.8px
  let fontSize = 10.8;
  const minFontSize = 7.2;
  const fullText = `مسئول البيانات والمعلومات : ${dataOfficer}       رئيس الكنترول : ${controlHead}       رئيس اللجنة : ${committeeHead}`;

  if (typeof document === 'undefined') {
    const len = fullText.length;
    if (len > 150) return 7.2;
    if (len > 130) return 8.2;
    if (len > 110) return 9.4;
    return fontSize;
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return fontSize;

    ctx.font = `bold ${fontSize}px "Cairo", sans-serif`;
    while (fontSize > minFontSize && ctx.measureText(fullText).width > targetWidth) {
      fontSize -= 0.3;
      ctx.font = `bold ${fontSize}px "Cairo", sans-serif`;
    }
  } catch {
    // fallback if canvas error
  }

  return Math.round(fontSize * 10) / 10;
}

function extractCommitteeNumber(name: string, fallbackIndex: number): number {
  const match = (name || '').match(/(\d+)/);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallbackIndex + 1;
}

function extractCommitteeNumberLabel(name: string, fallbackIndex: number): string {
  const match = (name || '').match(/(\d+)/);
  if (match) return match[1];
  return (name || '').trim() || String(fallbackIndex + 1);
}

function formatCommitteeRangeLabel(committeeNames: string[]): string {
  if (committeeNames.length === 0) return '—';
  const nums = Array.from(
    new Set(
      committeeNames
        .map((name) => {
          const match = (name || '').match(/(\d+)/);
          return match ? parseInt(match[1], 10) : NaN;
        })
        .filter((n) => Number.isFinite(n))
    )
  ).sort((a, b) => a - b);

  if (nums.length === 0) {
    return `( ${committeeNames.join(' ، ')} )`;
  }

  const ranges: string[] = [];
  let start = nums[0];
  let end = nums[0];
  for (let i = 1; i < nums.length; i += 1) {
    if (nums[i] === end + 1) {
      end = nums[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start} : ${end}`);
      start = nums[i];
      end = nums[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start} : ${end}`);
  return `( ${ranges.join(' ، ')} )`;
}

function buildSemesterHeaderLabel(semester?: string): string {
  if (semester === 'retake') {
    return 'الدور الثانى 2026 - 2027';
  }
  if (semester === 'second') {
    return 'الدور الأول - الفصل الدراسي الثانى 2026 - 2027';
  }
  return 'الدور الأول - الفصل الدراسي الأول 2026 - 2027';
}

function loadGradeScheduleItems(
  gradeKey: string,
  schoolData: SchoolData
): SaqiaExamScheduleItemRaw[] {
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
          return parsed;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }
  return [];
}

function getEffectiveCommitteesForGrade(
  gradeKey: string,
  gradeDisplayName: string,
  saqiaGrades: SaqiaGrade[],
  saqiaCommittees: SaqiaCommittee[],
  schoolData: SchoolData,
  studentsDataByStage: Record<string, StudentData[]>
): { id: string; name: string }[] {
  const matchedGrade = saqiaGrades.find(
    (g) =>
      g.sourceGradeKey === gradeKey ||
      g.name.trim() === gradeDisplayName.trim() ||
      g.name.trim() === gradeKey.trim()
  );

  if (matchedGrade && saqiaCommittees.length > 0) {
    const assigned = saqiaCommittees.filter((c) => c.gradeIds.includes(matchedGrade.id));
    if (assigned.length > 0) {
      return assigned.map((c) => ({ id: c.id, name: c.name }));
    }
  }

  // Fallback to student committee settings count if Saqia committees table hasn't assigned any yet
  if (saqiaCommittees.length === 0) {
    const count = readCommitteeCountFromSettings(gradeKey, schoolData, studentsDataByStage);
    if (count > 0) {
      return Array.from({ length: count }, (_, idx) => ({
        id: `auto_comm_${idx + 1}`,
        name: `لجنة ${idx + 1}`,
      }));
    }
  }

  return [];
}

function buildSaqiaDistributionSessions(params: {
  schoolData: SchoolData;
  studentsDataByStage: Record<string, StudentData[]>;
  saqia: DigitalSaqiaInstance | null;
  lang: Language;
  observers: SaqiaStaffMember[];
  supervisors: SaqiaStaffMember[];
  saqiaGrades: SaqiaGrade[];
  saqiaCommittees: SaqiaCommittee[];
  committeesPerSupervisor: number;
  rotationOffset: number;
  previousSessions?: SaqiaReportSession[];
  defaultSecurityOfficer: string;
}): SaqiaReportSession[] {
  const {
    schoolData,
    studentsDataByStage,
    saqia,
    lang,
    observers,
    supervisors,
    saqiaGrades,
    saqiaCommittees,
    committeesPerSupervisor,
    rotationOffset,
    previousSessions = [],
    defaultSecurityOfficer,
  } = params;

  const allStageGrades = getDefaultGradesForStage(schoolData, lang);
  const targetGradeOptions =
    saqia && saqia.targetGrades.length > 0
      ? allStageGrades.filter((g) => saqia.targetGrades.includes(g.gradeKey))
      : allStageGrades;

  // Map previous security officers by session id
  const prevSecurityById = new Map<string, string>();
  previousSessions.forEach((s) => {
    if (s.securityOfficerName && s.securityOfficerName.trim()) {
      prevSecurityById.set(s.id, s.securityOfficerName.trim());
    }
  });

  // Group schedule items by (date + day + period)
  interface RawSlotItem {
    gradeKey: string;
    gradeDisplayName: string;
    item: SaqiaExamScheduleItemRaw;
    committees: { id: string; name: string }[];
  }
  const slotsMap = new Map<
    string,
    {
      id: string;
      day: string;
      date: string;
      period: string;
      items: RawSlotItem[];
    }
  >();

  targetGradeOptions.forEach((gradeOpt) => {
    const scheduleItems = loadGradeScheduleItems(gradeOpt.gradeKey, schoolData);
    if (scheduleItems.length === 0) return;

    const gradeCommittees = getEffectiveCommitteesForGrade(
      gradeOpt.gradeKey,
      gradeOpt.displayName,
      saqiaGrades,
      saqiaCommittees,
      schoolData,
      studentsDataByStage
    );

    scheduleItems.forEach((item) => {
      const normalizedDay = String(normalizeDayName(item.day || ''));
      const normalizedDate = (item.date || '').trim();
      const normalizedPeriod = (item.period || 'الفترة الأولى').trim();
      const slotKey = `${normalizedDate}__${normalizedDay}__${normalizedPeriod}`;
      if (!slotsMap.has(slotKey)) {
        slotsMap.set(slotKey, {
          id: slotKey,
          day: normalizedDay,
          date: normalizedDate,
          period: normalizedPeriod,
          items: [],
        });
      }
      slotsMap.get(slotKey)!.items.push({
        gradeKey: gradeOpt.gradeKey,
        gradeDisplayName: gradeOpt.displayName,
        item,
        committees: gradeCommittees,
      });
    });
  });

  // Sort slots chronologically
  const sortedSlots = Array.from(slotsMap.values()).sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    const dayA = DAY_SORT_ORDER[a.day] || 99;
    const dayB = DAY_SORT_ORDER[b.day] || 99;
    if (dayA !== dayB) return dayA - dayB;

    const pA = PERIOD_SORT_ORDER[a.period] || 99;
    const pB = PERIOD_SORT_ORDER[b.period] || 99;
    return pA - pB;
  });

  if (sortedSlots.length === 0) return [];

  let observerCursor =
    observers.length > 0 ? (rotationOffset * 3) % observers.length : 0;
  let supervisorCursor =
    supervisors.length > 0 ? rotationOffset % supervisors.length : 0;

  return sortedSlots.map((slot) => {
    // 1. Build Grade Summary Rows
    const gradeRows: SaqiaSessionGradeRow[] = slot.items.map((entry) => ({
      gradeKey: entry.gradeKey,
      gradeDisplayName: entry.gradeDisplayName,
      subject: (entry.item.subject || '').trim() || '—',
      timeRange: formatTimeRangeForReport(entry.item.fromTime, entry.item.toTime),
      committeeRangeLabel: formatCommitteeRangeLabel(entry.committees.map((c) => c.name)),
      committeeNames: entry.committees.map((c) => c.name),
    }));

    // 2. Merge & Deduplicate Committees across grades in this session, sorted by committee number
    const mergedCommMap = new Map<string, { id: string; name: string }>();
    slot.items.forEach((entry) => {
      entry.committees.forEach((c) => {
        if (!mergedCommMap.has(c.id)) {
          mergedCommMap.set(c.id, c);
        }
      });
    });

    const sessionCommittees = Array.from(mergedCommMap.values()).sort(
      (a, b) => extractCommitteeNumber(a.name, 0) - extractCommitteeNumber(b.name, 0)
    );

    // 3. Available staff for this day
    const dayForMatch = normalizeDayName(slot.day) as SaqiaWorkDay;
    const dayObservers = observers.filter(
      (o) => o.workDays.length === 0 || o.workDays.includes(dayForMatch)
    );
    const daySupervisors = supervisors.filter(
      (s) => s.workDays.length === 0 || s.workDays.includes(dayForMatch)
    );

    // 4. Assign Observers (Observer 1 & Observer 2 per committee, rotating sequentially)
    const usedObserverIds = new Set<string>();
    const pickNextObserver = (committeeName: string): SaqiaStaffMember | null => {
      if (dayObservers.length === 0) return null;
      const total = observers.length;

      // Pass 1: find in circular rotation starting at observerCursor among dayObservers, not used, not prohibited
      for (let step = 0; step < total; step += 1) {
        const idx = (observerCursor + step) % total;
        const candidate = observers[idx];
        const isAvailableToday = dayObservers.some((d) => d.id === candidate.id);
        if (
          isAvailableToday &&
          !usedObserverIds.has(candidate.id) &&
          !(candidate.prohibitedCommittees || []).includes(committeeName)
        ) {
          usedObserverIds.add(candidate.id);
          observerCursor = (idx + 1) % total;
          return candidate;
        }
      }

      // Pass 2: fallback ignoring prohibitedCommittees if no non-prohibited observer left
      for (let step = 0; step < total; step += 1) {
        const idx = (observerCursor + step) % total;
        const candidate = observers[idx];
        const isAvailableToday = dayObservers.some((d) => d.id === candidate.id);
        if (isAvailableToday && !usedObserverIds.has(candidate.id)) {
          usedObserverIds.add(candidate.id);
          observerCursor = (idx + 1) % total;
          return candidate;
        }
      }

      return null;
    };

    const committeeRows: SaqiaCommitteeRowAssignment[] = sessionCommittees.map((comm, idx) => {
      const obs1 = pickNextObserver(comm.name);
      const obs2 = pickNextObserver(comm.name);
      return {
        committeeId: comm.id,
        committeeName: comm.name,
        committeeLabel: extractCommitteeNumberLabel(comm.name, idx),
        observer1Name: obs1 ? obs1.name : '—',
        observer2Name: obs2 ? obs2.name : '—',
      };
    });

    // 5. Assign Supervisors in blocks of `committeesPerSupervisor` (default 5)
    const blockSize = Math.max(1, committeesPerSupervisor);
    const usedSupervisorIds = new Set<string>();
    const pickNextSupervisor = (blockCommittees: string[]): SaqiaStaffMember | null => {
      if (daySupervisors.length === 0) return null;
      const total = supervisors.length;

      for (let step = 0; step < total; step += 1) {
        const idx = (supervisorCursor + step) % total;
        const candidate = supervisors[idx];
        const isAvailableToday = daySupervisors.some((d) => d.id === candidate.id);
        const prohibited = candidate.prohibitedCommittees || [];
        const hasProhibitedInBlock = blockCommittees.some((cn) => prohibited.includes(cn));
        if (isAvailableToday && !usedSupervisorIds.has(candidate.id) && !hasProhibitedInBlock) {
          usedSupervisorIds.add(candidate.id);
          supervisorCursor = (idx + 1) % total;
          return candidate;
        }
      }

      for (let step = 0; step < total; step += 1) {
        const idx = (supervisorCursor + step) % total;
        const candidate = supervisors[idx];
        const isAvailableToday = daySupervisors.some((d) => d.id === candidate.id);
        if (isAvailableToday && !usedSupervisorIds.has(candidate.id)) {
          usedSupervisorIds.add(candidate.id);
          supervisorCursor = (idx + 1) % total;
          return candidate;
        }
      }

      return null;
    };

    const supervisorBlocks: SaqiaSupervisorBlock[] = [];
    for (let i = 0; i < sessionCommittees.length; i += blockSize) {
      const slice = sessionCommittees.slice(i, i + blockSize);
      const sup = pickNextSupervisor(slice.map((c) => c.name));
      supervisorBlocks.push({
        supervisorName: sup ? sup.name : '—',
        startIndex: i,
        count: slice.length,
      });
    }

    // 6. Standby Observers & Standby Supervisors (all remaining available staff for that day)
    const standbyObservers = dayObservers
      .filter((o) => !usedObserverIds.has(o.id))
      .map((o) => o.name);
    const standbySupervisors = daySupervisors
      .filter((s) => !usedSupervisorIds.has(s.id))
      .map((s) => s.name);

    return {
      id: slot.id,
      day: slot.day,
      date: slot.date,
      formattedDate: formatExamDateForHeader(slot.date),
      period: slot.period,
      gradeRows,
      committeeRows,
      supervisorBlocks,
      securityOfficerName: prevSecurityById.get(slot.id) || defaultSecurityOfficer || '',
      standbyObservers,
      standbySupervisors,
    };
  });
}

function buildInputSignature(params: {
  saqia: DigitalSaqiaInstance | null;
  schoolData: SchoolData;
  observers: SaqiaStaffMember[];
  supervisors: SaqiaStaffMember[];
  saqiaGrades: SaqiaGrade[];
  saqiaCommittees: SaqiaCommittee[];
  committeesPerSupervisor: number;
  lang: Language;
}): string {
  const {
    saqia,
    schoolData,
    observers,
    supervisors,
    saqiaGrades,
    saqiaCommittees,
    committeesPerSupervisor,
    lang,
  } = params;
  const allGrades = getDefaultGradesForStage(schoolData, lang);
  const targetKeys =
    saqia && saqia.targetGrades.length > 0
      ? saqia.targetGrades
      : allGrades.map((g) => g.gradeKey);
  const schedulesSnapshot = targetKeys.map((gk) => ({
    gk,
    items: loadGradeScheduleItems(gk, schoolData),
  }));
  return JSON.stringify({
    saqiaId: saqia?.id || 'default',
    targetKeys,
    semester: schoolData.semester || 'first',
    committeesPerSupervisor,
    observers: observers.map((o) => ({ n: o.name, d: o.workDays, p: o.prohibitedCommittees })),
    supervisors: supervisors.map((s) => ({ n: s.name, d: s.workDays, p: s.prohibitedCommittees })),
    saqiaGrades,
    saqiaCommittees,
    schedulesSnapshot,
  });
}

interface SwapModalTarget {
  sessionId: string;
  type: 'supervisor' | 'observer1' | 'observer2' | 'security';
  blockStartIndex?: number;
  committeeId?: string;
  committeeLabel?: string;
  currentName: string;
}

interface SaqiaReportSheetProps {
  session: SaqiaReportSession;
  schoolData: SchoolData;
  controlData?: ControlData;
  activeSaqia?: DigitalSaqiaInstance | null;
  lang?: Language;
  interactive?: boolean;
  onCellClick?: (target: SwapModalTarget) => void;
}

export function buildSaqiaStageGradesSubheader(
  schoolData: SchoolData,
  activeSaqia: DigitalSaqiaInstance | null,
  lang: Language = 'ar' as Language
): string {
  const stageLabel = getStageDisplayLabel(schoolData.stage, schoolData.educationType, lang);
  const allStageGrades = getDefaultGradesForStage(schoolData, lang);
  const gradeMap = new Map(
    allStageGrades.map((g) => [g.gradeKey, stageLabel ? g.gradeKey : g.displayName])
  );
  const targetKeys =
    activeSaqia && activeSaqia.targetGrades.length > 0 ? activeSaqia.targetGrades : [];
  const gradeNames = targetKeys
    .map((gk) => {
      const base = gradeMap.get(gk) || gk;
      return stageLabel
        ? base.replace(/\s+(?:الابتدائ[يى]|الإعداد[يى]|الاعداد[يى]|الثانو[يى]|الفن[يى])$/, '').trim()
        : base;
    })
    .filter(Boolean);
  const gradesLabel = gradeNames.join(' ، ');
  return [stageLabel, gradesLabel].filter(Boolean).join(' - ');
}

export const SaqiaDocumentHeader: React.FC<{
  schoolData: SchoolData;
  activeSaqia: DigitalSaqiaInstance | null;
  lang?: Language;
  semesterHeader: string;
}> = ({ schoolData, activeSaqia, lang = 'ar' as Language, semesterHeader }) => {
  const stageGradesText = useMemo(
    () => buildSaqiaStageGradesSubheader(schoolData, activeSaqia, lang),
    [schoolData, activeSaqia, lang]
  );

  return (
    <div className="w-full mb-3" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-black text-black">
        <span>{schoolData.schoolName?.trim() || 'المدرسة'}</span>
        <span>{semesterHeader}</span>
      </div>
      <hr className="w-full border-t-[1.5px] border-slate-900 my-1.5" />
      {stageGradesText && (
        <div className="w-full flex justify-end text-left text-[11px] sm:text-xs font-extrabold text-slate-800">
          <span>{stageGradesText}</span>
        </div>
      )}
    </div>
  );
};

export const SaqiaOfficialFooter: React.FC<{
  schoolData: SchoolData;
  controlData?: ControlData;
}> = ({ schoolData, controlData }) => {
  const signatures = useMemo(
    () => resolveSignatures(controlData, schoolData, schoolData?.stage),
    [controlData, schoolData]
  );
  const taglineText = useMemo(
    () => getActiveFooterTagline(undefined, schoolData?.stage),
    [schoolData?.stage]
  );

  const signaturesRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(820);

  useEffect(() => {
    if (!signaturesRef.current) return;
    const el = signaturesRef.current;
    const update = () => {
      if (el.offsetWidth > 0) {
        setContainerWidth(el.offsetWidth);
      }
    };
    update();
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const signaturesFontSize = useMemo(
    () =>
      computeFooterSignaturesFontSize(
        signatures.dataOfficer,
        signatures.controlHead,
        signatures.committeeHead,
        Math.max(280, containerWidth - 16)
      ),
    [signatures, containerWidth]
  );

  return (
    <div className="mt-3.5 pt-0.5 w-full" dir="rtl">
      <hr className="w-full border-t-[1.5px] border-slate-900 my-1.5" />
      <div className="flex items-center gap-2.5 sm:gap-3 w-full">
        {/* QR Code on the right */}
        <div className="shrink-0 flex items-center justify-center">
          <img
            src={qrCodeUrl}
            alt="QR Code"
            className="w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] shrink-0 object-contain rounded-md border border-slate-300 bg-white shadow-2xs"
            loading="eager"
          />
        </div>

        {/* Two lines on the left of QR Code */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          {/* Line 1: Signatures */}
          <div
            ref={signaturesRef}
            className="flex flex-nowrap whitespace-nowrap items-center justify-between gap-2 sm:gap-4 font-black text-black px-1 py-0.5 select-none w-full overflow-hidden"
            style={{ fontSize: `${signaturesFontSize}px` }}
          >
            <div className="flex items-center gap-1 shrink truncate">
              <span className="shrink-0">مسئول البيانات والمعلومات :</span>
              <span className="font-extrabold text-slate-900 truncate">{signatures.dataOfficer}</span>
            </div>
            <div className="flex items-center gap-1 shrink truncate">
              <span className="shrink-0">رئيس الكنترول :</span>
              <span className="font-extrabold text-slate-900 truncate">{signatures.controlHead}</span>
            </div>
            <div className="flex items-center gap-1 shrink truncate">
              <span className="shrink-0">رئيس اللجنة :</span>
              <span className="font-extrabold text-slate-900 truncate">{signatures.committeeHead}</span>
            </div>
          </div>

          {/* Divider between the two lines */}
          <hr className="w-full border-t border-slate-400 my-1" />

          {/* Line 2: Tagline */}
          <div className="text-center text-[8.5px] sm:text-[9.5px] font-bold text-slate-700 py-0.5 tracking-wide select-none whitespace-nowrap truncate">
            {taglineText}
          </div>
        </div>
      </div>
    </div>
  );
};

const SaqiaReportSheet: React.FC<SaqiaReportSheetProps> = ({
  session,
  schoolData,
  controlData,
  activeSaqia = null,
  lang = 'ar' as Language,
  interactive = false,
  onCellClick,
}) => {
  const semesterHeader = buildSemesterHeaderLabel(schoolData.semester);
  const dateParts = useMemo(() => parseExamDateParts(session.date), [session.date]);
  const datePeriodTitle = [
    session.day,
    session.formattedDate,
    session.period ? `- ${session.period}` : '',
  ]
    .filter(Boolean)
    .join('  ');

  const supervisorAtRow = useMemo(() => {
    const map = new Map<number, { name: string; count: number; startIndex: number }>();
    session.supervisorBlocks.forEach((blk) => {
      map.set(blk.startIndex, {
        name: blk.supervisorName,
        count: blk.count,
        startIndex: blk.startIndex,
      });
    });
    return map;
  }, [session.supervisorBlocks]);

  const standbyObsRowCount = Math.max(1, Math.ceil(session.standbyObservers.length / 2));
  const standbySupRowCount = Math.max(1, Math.ceil(session.standbySupervisors.length / 2));

  return (
    <div
      dir="rtl"
      className="saqia-print-page w-full max-w-[920px] mx-auto bg-white rounded-[18px] px-4 py-5 sm:px-7 sm:py-6 text-black shadow-sm"
    >
      {/* Top School, Semester & Stage/Grades Header */}
      <SaqiaDocumentHeader
        schoolData={schoolData}
        activeSaqia={activeSaqia}
        lang={lang}
        semesterHeader={semesterHeader}
      />

      {/* Centered Maroon Day / Date / Period Heading */}
      <h2
        dir="rtl"
        className="flex flex-wrap items-center justify-center gap-2 text-base sm:text-lg font-black text-[#881337] mb-2.5 tracking-wide text-center"
      >
        <span>{session.day}</span>
        {dateParts ? (
          <div dir="rtl" className="inline-flex items-center gap-1 font-mono">
            <span>{dateParts.day}</span>
            <span>-</span>
            <span>{dateParts.month}</span>
            <span>-</span>
            <span>{dateParts.year}</span>
          </div>
        ) : session.formattedDate ? (
          <span>{session.formattedDate}</span>
        ) : null}
        {session.period && <span> - {session.period}</span>}
      </h2>

      {/* Session Summary Table: التوقيت | الصف الدراسي | المادة | أرقام اللجان */}
      <div className="rounded-xl border-[1.5px] border-black overflow-hidden mb-5">
        <table className="w-full border-collapse text-center text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#fdf2f4] font-black text-black border-b border-black">
              <th className="py-2 px-2.5 border-l border-black w-[18%]">التوقيت</th>
              <th className="py-2 px-2.5 border-l border-black w-[28%]">الصف الدراسي</th>
              <th className="py-2 px-2.5 border-l border-black w-[30%]">المادة</th>
              <th className="py-2 px-2.5 w-[24%]">أرقام اللجان</th>
            </tr>
          </thead>
          <tbody>
            {session.gradeRows.map((row, rIdx) => {
              const isLast = rIdx === session.gradeRows.length - 1;
              return (
                <tr key={`${row.gradeKey}_${rIdx}`} className="font-bold text-black">
                  <td
                    dir="ltr"
                    className={`py-2 px-2.5 border-l border-black tabular-nums ${
                      isLast ? '' : 'border-b border-black'
                    }`}
                  >
                    {row.timeRange}
                  </td>
                  <td
                    className={`py-2 px-2.5 border-l border-black ${
                      isLast ? '' : 'border-b border-black'
                    }`}
                  >
                    {row.gradeDisplayName}
                  </td>
                  <td
                    className={`py-2 px-2.5 border-l border-black ${
                      isLast ? '' : 'border-b border-black'
                    }`}
                  >
                    {row.subject}
                  </td>
                  <td
                    dir="ltr"
                    className={`py-2 px-2.5 font-black tabular-nums ${
                      isLast ? '' : 'border-b border-black'
                    }`}
                  >
                    {row.committeeRangeLabel}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Section 1: Observers & Supervisors Table */}
      <h3 className="text-center text-sm sm:text-base font-black text-[#881337] mb-2">
        ملاحظى ومراقبى لجان الامتحانات - {datePeriodTitle}
      </h3>

      {/* Interactive Guidance Hint Banner (Screen Only) */}
      {interactive && (
        <div className="no-print w-full mb-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-50 via-yellow-100 to-amber-50 border-2 border-amber-400 shadow-sm flex items-center justify-center gap-2.5 text-xs sm:text-sm md:text-base font-black text-amber-950 text-center select-none">
          <span className="text-base sm:text-xl shrink-0">💡</span>
          <span>تلميح : انقر على أي خلية ( ملاحظ - مراقب ) في الجدول لتعديل الاسم أو استبداله فوراً</span>
        </div>
      )}

      {session.committeeRows.length === 0 ? (
        <div className="rounded-xl border-[1.5px] border-black p-4 text-center text-xs sm:text-sm font-bold text-slate-600 mb-5">
          لم يتم ربط لجان بالصفوف الدراسية لهذه الفترة بعد (يرجى الضبط من نافذة اللجان والصفوف).
        </div>
      ) : (
        <div className="rounded-xl border-[1.5px] border-black overflow-hidden mb-5">
          <table className="w-full border-collapse text-center text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-[#fdf2f4] font-black text-black border-b border-black">
                <th className="py-2 px-2 border-l border-black w-[7%]">اللجنة</th>
                <th className="py-2 px-2 border-l border-black w-[23%]">المراقب</th>
                <th className="py-2 px-2 border-l border-black w-[23%]">الملاحظ الأول</th>
                <th className="py-2 px-2 border-l border-black w-[12%]">التوقيع</th>
                <th className="py-2 px-2 border-l border-black w-[23%]">الملاحظ الثاني</th>
                <th className="py-2 px-2 w-[12%]">التوقيع</th>
              </tr>
            </thead>
            <tbody>
              {session.committeeRows.map((row, idx) => {
                const totalRows = session.committeeRows.length;
                const isLastRow = idx === totalRows - 1;
                const supBlock = supervisorAtRow.get(idx);
                const supTouchesBottom = supBlock
                  ? supBlock.startIndex + supBlock.count >= totalRows
                  : false;

                return (
                  <tr key={row.committeeId} className="text-black">
                    {/* اللجنة */}
                    <td
                      className={`py-2 px-1.5 border-l border-black font-black tabular-nums ${
                        isLastRow ? '' : 'border-b border-black'
                      }`}
                    >
                      {row.committeeLabel}
                    </td>

                    {/* المراقب (with rowSpan) */}
                    {supBlock && (
                      <td
                        rowSpan={supBlock.count}
                        onClick={
                          interactive && onCellClick
                            ? () =>
                                onCellClick({
                                  sessionId: session.id,
                                  type: 'supervisor',
                                  blockStartIndex: supBlock.startIndex,
                                  currentName: supBlock.name === '—' ? '' : supBlock.name,
                                })
                            : undefined
                        }
                        className={`py-2.5 px-2 border-l border-black align-middle ${
                          supTouchesBottom ? '' : 'border-b border-black'
                        } ${
                          interactive
                            ? 'cursor-pointer hover:bg-amber-100/90 hover:ring-2 hover:ring-amber-400/80 transition-all'
                            : ''
                        }`}
                      >
                        <div className="font-bold text-black leading-snug whitespace-nowrap truncate">
                          {truncateStaffName(supBlock.name)}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-700 mt-1.5">
                          التوقيع : ........................
                        </div>
                      </td>
                    )}

                    {/* الملاحظ الأول */}
                    <td
                      onClick={
                        interactive && onCellClick
                          ? () =>
                              onCellClick({
                                sessionId: session.id,
                                type: 'observer1',
                                committeeId: row.committeeId,
                                committeeLabel: row.committeeLabel,
                                currentName: row.observer1Name === '—' ? '' : row.observer1Name,
                              })
                          : undefined
                      }
                      className={`py-2 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLastRow ? '' : 'border-b border-black'
                      } ${
                        interactive
                          ? 'cursor-pointer hover:bg-sky-100/90 hover:ring-2 hover:ring-sky-400/80 transition-all'
                          : ''
                      }`}
                    >
                      {truncateStaffName(row.observer1Name)}
                    </td>

                    {/* توقيع الملاحظ الأول */}
                    <td
                      className={`py-2 px-2 border-l border-black ${
                        isLastRow ? '' : 'border-b border-black'
                      }`}
                    />

                    {/* الملاحظ الثاني */}
                    <td
                      onClick={
                        interactive && onCellClick
                          ? () =>
                              onCellClick({
                                sessionId: session.id,
                                type: 'observer2',
                                committeeId: row.committeeId,
                                committeeLabel: row.committeeLabel,
                                currentName: row.observer2Name === '—' ? '' : row.observer2Name,
                              })
                          : undefined
                      }
                      className={`py-2 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLastRow ? '' : 'border-b border-black'
                      } ${
                        interactive
                          ? 'cursor-pointer hover:bg-sky-100/90 hover:ring-2 hover:ring-sky-400/80 transition-all'
                          : ''
                      }`}
                    >
                      {truncateStaffName(row.observer2Name)}
                    </td>

                    {/* توقيع الملاحظ الثاني */}
                    <td className={`py-2 px-2 ${isLastRow ? '' : 'border-b border-black'}`} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Section 2: Security Officer */}
      <h3 className="text-center text-sm sm:text-base font-black text-[#881337] mb-2">
        مسئول أمن لجان الامتحانات - {datePeriodTitle}
      </h3>
      <div className="rounded-xl border-[1.5px] border-black overflow-hidden mb-5">
        <table className="w-full border-collapse text-center text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#fdf2f4] font-black text-black border-b border-black">
              <th className="py-2 px-3 border-l border-black w-[75%]">الاسم</th>
              <th className="py-2 px-3 w-[25%]">التوقيع</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td
                onClick={
                  interactive && onCellClick
                    ? () =>
                        onCellClick({
                          sessionId: session.id,
                          type: 'security',
                          currentName: session.securityOfficerName || '',
                        })
                    : undefined
                }
                className={`py-2.5 px-3 border-l border-black font-bold ${
                  interactive
                    ? 'cursor-pointer hover:bg-emerald-100/90 hover:ring-2 hover:ring-emerald-400/80 transition-all'
                    : ''
                }`}
              >
                {session.securityOfficerName?.trim() ? (
                  <span>{session.securityOfficerName}</span>
                ) : interactive ? (
                  <span className="text-slate-400 text-xs font-semibold no-print">
                    انقر لتحديد مسئول الأمن...
                  </span>
                ) : (
                  <span className="text-slate-400">........................................</span>
                )}
              </td>
              <td className="py-2.5 px-3" />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 3: Standby Observers (2-column pairs: odd right, even left) */}
      <h3 className="text-center text-sm sm:text-base font-black text-[#881337] mb-2">
        احتياطى ملاحظى لجان الامتحانات - {datePeriodTitle}
      </h3>
      <div className="rounded-xl border-[1.5px] border-black overflow-hidden mb-5">
        <table className="w-full border-collapse text-center text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#fdf2f4] font-black text-black border-b border-black">
              <th className="py-1.5 px-1.5 border-l border-black w-[6%]">م</th>
              <th className="py-1.5 px-2 border-l border-black w-[30%]">الاسم</th>
              <th className="py-1.5 px-2 border-l border-black w-[14%]">التوقيع</th>
              <th className="py-1.5 px-1.5 border-l border-black w-[6%]">م</th>
              <th className="py-1.5 px-2 border-l border-black w-[30%]">الاسم</th>
              <th className="py-1.5 px-2 w-[14%]">التوقيع</th>
            </tr>
          </thead>
          <tbody>
            {session.standbyObservers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-2.5 px-3 text-xs font-bold text-slate-500">
                  لا يوجد ملاحظون احتياطي في هذه الفترة
                </td>
              </tr>
            ) : (
              Array.from({ length: standbyObsRowCount }, (_, rIdx) => {
                const rightIdx = rIdx * 2;
                const leftIdx = rIdx * 2 + 1;
                const rightName = session.standbyObservers[rightIdx] || '';
                const leftName = session.standbyObservers[leftIdx] || '';
                const isLast = rIdx === standbyObsRowCount - 1;
                return (
                  <tr key={`standby_obs_${rIdx}`} className="text-black">
                    <td
                      className={`py-1.5 px-1.5 border-l border-black font-bold tabular-nums ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {rightName ? rightIdx + 1 : ''}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {truncateStaffName(rightName)}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    />
                    <td
                      className={`py-1.5 px-1.5 border-l border-black font-bold tabular-nums ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {leftName ? leftIdx + 1 : ''}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {truncateStaffName(leftName)}
                    </td>
                    <td className={`py-1.5 px-2 ${isLast ? '' : 'border-b border-black'}`} />
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Section 4: Standby Supervisors (2-column pairs: odd right, even left) */}
      <h3 className="text-center text-sm sm:text-base font-black text-[#881337] mb-2">
        احتياطى مراقبى لجان الامتحانات - {datePeriodTitle}
      </h3>
      <div className="rounded-xl border-[1.5px] border-black overflow-hidden">
        <table className="w-full border-collapse text-center text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#fdf2f4] font-black text-black border-b border-black">
              <th className="py-1.5 px-1.5 border-l border-black w-[6%]">م</th>
              <th className="py-1.5 px-2 border-l border-black w-[30%]">الاسم</th>
              <th className="py-1.5 px-2 border-l border-black w-[14%]">التوقيع</th>
              <th className="py-1.5 px-1.5 border-l border-black w-[6%]">م</th>
              <th className="py-1.5 px-2 border-l border-black w-[30%]">الاسم</th>
              <th className="py-1.5 px-2 w-[14%]">التوقيع</th>
            </tr>
          </thead>
          <tbody>
            {session.standbySupervisors.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-2.5 px-3 text-xs font-bold text-slate-500">
                  لا يوجد مراقبون احتياطي في هذه الفترة
                </td>
              </tr>
            ) : (
              Array.from({ length: standbySupRowCount }, (_, rIdx) => {
                const rightIdx = rIdx * 2;
                const leftIdx = rIdx * 2 + 1;
                const rightName = session.standbySupervisors[rightIdx] || '';
                const leftName = session.standbySupervisors[leftIdx] || '';
                const isLast = rIdx === standbySupRowCount - 1;
                return (
                  <tr key={`standby_sup_${rIdx}`} className="text-black">
                    <td
                      className={`py-1.5 px-1.5 border-l border-black font-bold tabular-nums ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {rightName ? rightIdx + 1 : ''}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {truncateStaffName(rightName)}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    />
                    <td
                      className={`py-1.5 px-1.5 border-l border-black font-bold tabular-nums ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {leftName ? leftIdx + 1 : ''}
                    </td>
                    <td
                      className={`py-1.5 px-2 border-l border-black font-semibold whitespace-nowrap truncate ${
                        isLast ? '' : 'border-b border-black'
                      }`}
                    >
                      {truncateStaffName(leftName)}
                    </td>
                    <td className={`py-1.5 px-2 ${isLast ? '' : 'border-b border-black'}`} />
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Official Bottom Footer: QR Code, Signatures & Tagline */}
      <SaqiaOfficialFooter schoolData={schoolData} controlData={controlData} />
    </div>
  );
};

interface DigitalSaqiaReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolData: SchoolData;
  controlData?: ControlData;
  studentsDataByStage?: Record<string, StudentData[]>;
  lang?: Language;
  activeSaqia: DigitalSaqiaInstance | null;
  onOpenExamSchedule?: () => void;
  onOpenCommittees?: () => void;
  onOpenStaff?: () => void;
}

export const DigitalSaqiaReportsModal: React.FC<DigitalSaqiaReportsModalProps> = ({
  isOpen,
  onClose,
  schoolData,
  controlData,
  studentsDataByStage = {},
  lang = 'ar' as Language,
  activeSaqia,
  onOpenExamSchedule,
  onOpenCommittees,
  onOpenStaff,
}) => {
  const saqiaId = activeSaqia?.id;
  const saqiaBucketKey = getSaqiaScopedBucketKey(schoolData, saqiaId);
  const semester = schoolData.semester || 'first';

  const storageKey = `smart_control_saqia_distribution_v2_${saqiaId || saqiaBucketKey}_${semester}`;
  const defaultSecurityKey = `smart_control_saqia_security_default_${saqiaId || saqiaBucketKey}`;

  const [observers, setObservers] = useState<SaqiaStaffMember[]>([]);
  const [supervisors, setSupervisors] = useState<SaqiaStaffMember[]>([]);
  const [sessions, setSessions] = useState<SaqiaReportSession[]>([]);
  const [activeSessionIdx, setActiveSessionIdx] = useState(0);
  const [committeesPerSupervisor, setCommitteesPerSupervisor] = useState<number>(5);
  const [rotationOffset, setRotationOffset] = useState<number>(0);
  const [defaultSecurityOfficer, setDefaultSecurityOfficer] = useState<string>(() => {
    try {
      return localStorage.getItem(defaultSecurityKey) || '';
    } catch {
      return '';
    }
  });
  const [printMode, setPrintMode] = useState<'current' | 'all'>('current');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [swapTarget, setSwapTarget] = useState<SwapModalTarget | null>(null);
  const [customSwapName, setCustomSwapName] = useState('');
  const [applySecurityToAll, setApplySecurityToAll] = useState(true);
  const [showStatisticsView, setShowStatisticsView] = useState(false);

  const pdfExportContainerRef = useRef<HTMLDivElement | null>(null);
  const [printPortalSessions, setPrintPortalSessions] = useState<SaqiaReportSession[] | null>(null);

  const saveState = (
    nextSessions: SaqiaReportSession[],
    nextSignature: string,
    nextCommsPerSup: number,
    nextOffset: number
  ) => {
    try {
      const payload: StoredSaqiaDistributionState = {
        signature: nextSignature,
        committeesPerSupervisor: nextCommsPerSup,
        rotationOffset: nextOffset,
        sessions: nextSessions,
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  };

  // Load & build or restore Saqia distribution on modal open
  useEffect(() => {
    if (!isOpen) return;
    setShowStatisticsView(false);

    const obsKey = saqiaId ? `${SAQIA_OBSERVERS_STORAGE_KEY}_${saqiaId}` : SAQIA_OBSERVERS_STORAGE_KEY;
    const supKey = saqiaId ? `${SAQIA_SUPERVISORS_STORAGE_KEY}_${saqiaId}` : SAQIA_SUPERVISORS_STORAGE_KEY;
    const loadedObservers = loadStoredStaff(obsKey);
    const loadedSupervisors = loadStoredStaff(supKey);
    const loadedGrades = loadStageGrades(saqiaBucketKey);
    const loadedCommittees = loadStageCommittees(saqiaBucketKey);

    setObservers(loadedObservers);
    setSupervisors(loadedSupervisors);

    let savedSec = '';
    try {
      savedSec = localStorage.getItem(defaultSecurityKey) || '';
      setDefaultSecurityOfficer(savedSec);
    } catch {
      // Ignore
    }

    let stored: StoredSaqiaDistributionState | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        stored = JSON.parse(raw);
      }
    } catch {
      stored = null;
    }

    const commsPerSup = stored?.committeesPerSupervisor || 5;
    const offset = stored?.rotationOffset || 0;
    setCommitteesPerSupervisor(commsPerSup);
    setRotationOffset(offset);

    const currentSignature = buildInputSignature({
      saqia: activeSaqia,
      schoolData,
      observers: loadedObservers,
      supervisors: loadedSupervisors,
      saqiaGrades: loadedGrades,
      saqiaCommittees: loadedCommittees,
      committeesPerSupervisor: commsPerSup,
      lang,
    });

    if (stored && stored.signature === currentSignature && Array.isArray(stored.sessions)) {
      setSessions(stored.sessions);
      setActiveSessionIdx((prev) => Math.min(prev, Math.max(0, stored!.sessions.length - 1)));
      return;
    }

    const generated = buildSaqiaDistributionSessions({
      schoolData,
      studentsDataByStage,
      saqia: activeSaqia,
      lang,
      observers: loadedObservers,
      supervisors: loadedSupervisors,
      saqiaGrades: loadedGrades,
      saqiaCommittees: loadedCommittees,
      committeesPerSupervisor: commsPerSup,
      rotationOffset: offset,
      previousSessions: stored?.sessions || [],
      defaultSecurityOfficer: savedSec,
    });

    setSessions(generated);
    setActiveSessionIdx(0);
    saveState(generated, currentSignature, commsPerSup, offset);
  }, [isOpen, saqiaId, saqiaBucketKey, semester]);

  const regenerateDistribution = (
    nextCommsPerSup = committeesPerSupervisor,
    nextOffset = rotationOffset,
    preservePreviousSecurity = true
  ) => {
    const obsKey = saqiaId ? `${SAQIA_OBSERVERS_STORAGE_KEY}_${saqiaId}` : SAQIA_OBSERVERS_STORAGE_KEY;
    const supKey = saqiaId ? `${SAQIA_SUPERVISORS_STORAGE_KEY}_${saqiaId}` : SAQIA_SUPERVISORS_STORAGE_KEY;
    const loadedObservers = loadStoredStaff(obsKey);
    const loadedSupervisors = loadStoredStaff(supKey);
    const loadedGrades = loadStageGrades(saqiaBucketKey);
    const loadedCommittees = loadStageCommittees(saqiaBucketKey);

    setObservers(loadedObservers);
    setSupervisors(loadedSupervisors);

    const generated = buildSaqiaDistributionSessions({
      schoolData,
      studentsDataByStage,
      saqia: activeSaqia,
      lang,
      observers: loadedObservers,
      supervisors: loadedSupervisors,
      saqiaGrades: loadedGrades,
      saqiaCommittees: loadedCommittees,
      committeesPerSupervisor: nextCommsPerSup,
      rotationOffset: nextOffset,
      previousSessions: preservePreviousSecurity ? sessions : [],
      defaultSecurityOfficer,
    });

    const sig = buildInputSignature({
      saqia: activeSaqia,
      schoolData,
      observers: loadedObservers,
      supervisors: loadedSupervisors,
      saqiaGrades: loadedGrades,
      saqiaCommittees: loadedCommittees,
      committeesPerSupervisor: nextCommsPerSup,
      lang,
    });

    setSessions(generated);
    saveState(generated, sig, nextCommsPerSup, nextOffset);
  };

  const handleRotateSaqia = () => {
    const nextOffset = rotationOffset + 1;
    setRotationOffset(nextOffset);
    regenerateDistribution(committeesPerSupervisor, nextOffset, true);
  };

  const handleChangeCommitteesPerSupervisor = (val: number) => {
    setCommitteesPerSupervisor(val);
    regenerateDistribution(val, rotationOffset, true);
  };

  const persistUpdatedSessions = (updated: SaqiaReportSession[]) => {
    setSessions(updated);
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed.sessions = updated;
      localStorage.setItem(storageKey, JSON.stringify(parsed));
    } catch {
      // Ignore storage errors
    }
  };

  const handleOpenSwap = (target: SwapModalTarget) => {
    setSwapTarget(target);
    setCustomSwapName(target.currentName);
    setApplySecurityToAll(target.type === 'security');
  };

  const handleApplySwap = (chosenName: string) => {
    if (!swapTarget) return;
    const cleanName = chosenName.trim();

    if (swapTarget.type === 'security') {
      if (applySecurityToAll) {
        setDefaultSecurityOfficer(cleanName);
        try {
          localStorage.setItem(defaultSecurityKey, cleanName);
        } catch {
          // Ignore
        }
      }
      const updated = sessions.map((sess) => {
        if (!applySecurityToAll && sess.id !== swapTarget.sessionId) return sess;
        return { ...sess, securityOfficerName: cleanName };
      });
      persistUpdatedSessions(updated);
      setSwapTarget(null);
      return;
    }

    const finalName = cleanName || '—';
    const updated = sessions.map((sess) => {
      if (sess.id !== swapTarget.sessionId) return sess;

      if (swapTarget.type === 'supervisor' && swapTarget.blockStartIndex !== undefined) {
        const nextBlocks = sess.supervisorBlocks.map((blk) =>
          blk.startIndex === swapTarget.blockStartIndex
            ? { ...blk, supervisorName: finalName }
            : blk
        );
        const assignedSupNames = new Set(
          nextBlocks.map((b) => b.supervisorName).filter((n) => n && n !== '—')
        );
        const dayMatch = normalizeDayName(sess.day) as SaqiaWorkDay;
        const nextStandbySups = supervisors
          .filter(
            (s) =>
              (s.workDays.length === 0 || s.workDays.includes(dayMatch)) &&
              !assignedSupNames.has(s.name)
          )
          .map((s) => s.name);

        return {
          ...sess,
          supervisorBlocks: nextBlocks,
          standbySupervisors: nextStandbySups,
        };
      }

      if (
        (swapTarget.type === 'observer1' || swapTarget.type === 'observer2') &&
        swapTarget.committeeId
      ) {
        const nextCommittees = sess.committeeRows.map((row) => {
          if (row.committeeId !== swapTarget.committeeId) return row;
          return swapTarget.type === 'observer1'
            ? { ...row, observer1Name: finalName }
            : { ...row, observer2Name: finalName };
        });
        const assignedObsNames = new Set<string>();
        nextCommittees.forEach((c) => {
          if (c.observer1Name && c.observer1Name !== '—') assignedObsNames.add(c.observer1Name);
          if (c.observer2Name && c.observer2Name !== '—') assignedObsNames.add(c.observer2Name);
        });
        const dayMatch = normalizeDayName(sess.day) as SaqiaWorkDay;
        const nextStandbyObs = observers
          .filter(
            (o) =>
              (o.workDays.length === 0 || o.workDays.includes(dayMatch)) &&
              !assignedObsNames.has(o.name)
          )
          .map((o) => o.name);

        return {
          ...sess,
          committeeRows: nextCommittees,
          standbyObservers: nextStandbyObs,
        };
      }

      return sess;
    });

    persistUpdatedSessions(updated);
    setSwapTarget(null);
  };

  const activeSession = sessions[activeSessionIdx] || null;

  // Trigger clean native A4 print via body portal
  const handlePrint = (mode: 'current' | 'all') => {
    const targetSessions = mode === 'all' ? sessions : activeSession ? [activeSession] : [];
    if (targetSessions.length === 0) return;

    setPrintPortalSessions(targetSessions);
    document.body.classList.add('saqia-printing');

    const cleanup = () => {
      document.body.classList.remove('saqia-printing');
      setPrintPortalSessions(null);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  // Trigger multi-page A4 PDF download
  const handleExportPdf = async (mode: 'current' | 'all') => {
    const container = pdfExportContainerRef.current;
    if (!container) return;
    const prevMode = printMode;
    setIsExportingPdf(true);
    setPrintMode(mode);

    // Wait a tick for DOM to render all selected pages in hidden PDF container
    await new Promise((r) => setTimeout(r, 150));

    try {
      const pageNodes = Array.from<HTMLElement>(
        container.querySelectorAll('.saqia-pdf-capture-target')
      );
      if (pageNodes.length === 0) return;

      const pdf = new jsPDF('portrait', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableW = pageW - margin * 2;
      const printableH = pageH - margin * 2;

      let fontEmbedCSS: string | undefined;
      try {
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          const fontCssUrl =
            'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap';
          const res = await fetch(fontCssUrl, { mode: 'cors' });
          if (res.ok) {
            let cssText = await res.text();
            const urlMatches = Array.from(cssText.matchAll(/url\((https:\/\/[^)]+)\)/g));
            const uniqueUrls = Array.from(new Set(urlMatches.map((m) => m[1])));
            const replacements = await Promise.all(
              uniqueUrls.map(async (u) => {
                try {
                  const fontRes = await fetch(u, { mode: 'cors' });
                  if (!fontRes.ok) return [u, ''] as const;
                  const blob = await fontRes.blob();
                  const dataUrl = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () =>
                      resolve(typeof reader.result === 'string' ? reader.result : '');
                    reader.onerror = () => resolve('');
                    reader.readAsDataURL(blob);
                  });
                  return [u, dataUrl] as const;
                } catch {
                  return [u, ''] as const;
                }
              })
            );
            for (const [origUrl, dataUrl] of replacements) {
              if (dataUrl) {
                cssText = cssText.split(origUrl).join(dataUrl);
              }
            }
            if (cssText.includes('data:')) {
              fontEmbedCSS = cssText;
            }
          }
        }
      } catch {
        fontEmbedCSS = undefined;
      }

      let isFirstPdfPage = true;
      for (const node of pageNodes) {
        const dataUrl = await toPng(node, {
          quality: 0.98,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
        });
        const imgProps = pdf.getImageProperties(dataUrl);
        const scaledH = (imgProps.height * printableW) / imgProps.width;

        if (!isFirstPdfPage) {
          pdf.addPage();
        }
        isFirstPdfPage = false;

        if (scaledH <= printableH) {
          pdf.addImage(dataUrl, 'PNG', margin, margin, printableW, scaledH);
        } else {
          // Fit proportionally onto single A4 if slightly taller, or slice if very tall
          const fitScale = printableH / scaledH;
          const fitW = printableW * fitScale;
          const offsetX = margin + (printableW - fitW) / 2;
          pdf.addImage(dataUrl, 'PNG', offsetX, margin, fitW, printableH);
        }
      }

      const safeSaqiaName = (activeSaqia?.name || 'الساقية_الرقمية').replace(
        /[/\\?%*:|"<>]/g,
        '_'
      );
      pdf.save(`كشوف_${safeSaqiaName}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      handlePrint(mode);
    } finally {
      setPrintMode(prevMode);
      setIsExportingPdf(false);
    }
  };

  // Ensure a portal container exists on document.body when printing
  const printPortalElement = useMemo(() => {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('saqia-print-portal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'saqia-print-portal';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    return el;
  }, []);

  if (!isOpen) return null;

  const missingObservers = observers.length === 0;
  const missingSupervisors = supervisors.length === 0;
  const missingCommittees = sessions.some((s) => s.committeeRows.length === 0);

  return (
    <>
      <AnimatePresence>
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#f1f5f9] overflow-hidden no-print"
          dir="rtl"
        >
          {showStatisticsView ? (
            <DigitalSaqiaStatisticsView
              schoolData={schoolData}
              controlData={controlData}
              lang={lang}
              activeSaqia={activeSaqia}
              sessions={sessions}
              observers={observers}
              supervisors={supervisors}
              onBack={() => setShowStatisticsView(false)}
            />
          ) : (
            <>
              {/* Top Gradient Header Bar matching attachment style */}
              <div className="w-full shrink-0 bg-[linear-gradient(90deg,#fde047_0%,#fef08a_28%,#a7f3d0_62%,#22d3ee_100%)] border-b-2 border-black shadow-md px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            {/* Right: Active Saqia Info & Session Navigator */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 h-[44px] bg-white/95 backdrop-blur-sm border-2 border-black/80 rounded-xl px-4 shadow-sm">
                <Layers className="w-4 h-4 text-[#881337] shrink-0" />
                <div className="flex flex-col leading-tight">
                  <span className="text-sm sm:text-base font-black text-slate-900">
                    {activeSaqia?.name || 'تقارير الساقية الرقمية'}
                  </span>
                </div>
              </div>

              {sessions.length > 0 && (
                <div className="flex items-center h-[44px] bg-white/95 border-2 border-black/80 rounded-xl shadow-sm overflow-hidden">
                  <select
                    value={activeSessionIdx}
                    onChange={(e) => setActiveSessionIdx(Number(e.target.value))}
                    className="appearance-none h-full px-4 bg-transparent text-sm sm:text-base font-black text-slate-900 focus:outline-none cursor-pointer text-center"
                  >
                    {sessions.map((s, idx) => (
                      <option key={s.id} value={idx}>
                        {s.day}{s.formattedDate ? ` ${s.formattedDate}` : ''} - {s.period}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {sessions.length > 0 && (
                <label className="flex items-center gap-1.5 h-[44px] bg-white/95 border-2 border-black/80 rounded-xl px-4 shadow-sm text-sm sm:text-base font-black text-slate-900 cursor-pointer">
                  <span>عدد اللجان لكل مراقب =</span>
                  <select
                    value={committeesPerSupervisor}
                    onChange={(e) => handleChangeCommitteesPerSupervisor(Number(e.target.value))}
                    className="appearance-none bg-transparent font-black text-[#881337] focus:outline-none cursor-pointer px-0.5 text-center"
                  >
                    {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {/* Left: Rotation, Print, PDF, Close Actions */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {sessions.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleRotateSaqia}
                    title="إعادة تدوير الساقية بين الملاحظين والمراقبين"
                    className="h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm sm:text-base flex items-center gap-1.5 border-2 border-black/80 shadow-md cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-4 h-4 shrink-0" />
                    <span>تدوير الساقية</span>
                  </button>


                  <button
                    type="button"
                    onClick={() => handleExportPdf(sessions.length > 1 ? 'all' : 'current')}
                    disabled={isExportingPdf}
                    className="h-[44px] px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-black text-sm sm:text-base flex items-center gap-1.5 border-2 border-black/80 shadow-md cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    <span>{isExportingPdf ? 'جار التصدير...' : 'تصدير PDF'}</span>
                  </button>
                </>
              )}

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setShowStatisticsView(true)}
                  title="إحصائيات الساقية"
                  className="h-[44px] px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-sm sm:text-base flex items-center gap-1.5 border-2 border-black/80 shadow-md cursor-pointer transition-colors"
                >
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>إحصائيات</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  title="إغلاق"
                  aria-label="إغلاق"
                  className="h-[44px] min-w-[44px] px-3 flex items-center justify-center rounded-xl bg-red-600 hover:bg-red-700 text-white border-2 border-black/80 shadow-md cursor-pointer transition-transform active:scale-95"
                >
                  <X className="w-5 h-5" strokeWidth={2.75} />
                </button>
                </div>
              </div>
            </div>
          <SaqiaStageSemesterBanner schoolData={schoolData} lang={lang} />

          {/* Main Report Sheet Viewport */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-6 bg-[#e2e8f0]">
            {sessions.length === 0 ? (
              <div className="max-w-3xl mx-auto mt-10 bg-white rounded-3xl border-2 border-black p-7 text-center shadow-xl flex flex-col items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <h3 className="text-base sm:text-lg lg:text-xl font-black text-slate-900 sm:whitespace-nowrap">
                  لا توجد جداول امتحانات للصفوف المستهدفة في هذه الساقية
                </h3>
                <p className="text-sm font-semibold text-slate-600 leading-relaxed">
                  لتوليد كشوف الساقية الرقمية لـ ( {activeSaqia?.name || 'الساقية الحالية'} )
                  <br />
                  يرجى إدخال جدول الامتحانات للصفوف المستهدفة أولاً وضبط اللجان وأسماء الملاحظين والمراقبين.
                </p>
                <hr className="w-full border-t border-slate-200 my-1" />
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {onOpenExamSchedule && (
                    <button
                      type="button"
                      onClick={onOpenExamSchedule}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-[#03a9f4] hover:bg-[#0284c7] text-white font-black text-sm sm:text-base border-2 border-black/80 cursor-pointer shadow-md transition-all active:scale-95"
                    >
                      جدول الامتحانات
                    </button>
                  )}
                  {onOpenCommittees && (
                    <button
                      type="button"
                      onClick={onOpenCommittees}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-[#673ab7] hover:bg-[#5e35b1] text-white font-black text-sm sm:text-base border-2 border-black/80 cursor-pointer shadow-md transition-all active:scale-95"
                    >
                      اللجان والصفوف
                    </button>
                  )}
                  {onOpenStaff && (
                    <button
                      type="button"
                      onClick={onOpenStaff}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-[#ff9800] hover:bg-[#f57c00] text-black font-black text-sm sm:text-base border-2 border-black/80 cursor-pointer shadow-md transition-all active:scale-95"
                    >
                      الملاحظين والمراقبين
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                {/* Missing Data Guidance Banner (Screen Only) */}
                {(missingObservers || missingSupervisors || missingCommittees) && (
                  <div className="w-full max-w-[920px] rounded-2xl bg-amber-50 border-2 border-amber-400 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-bold text-amber-950 shadow-sm">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {missingCommittees
                          ? 'بعض الصفوف لم يتم ربط لجان بها في ( اللجان والصفوف ).'
                          : missingObservers || missingSupervisors
                          ? 'يرجى استكمال إدخال أسماء الملاحظين والمراقبين في هذه الساقية.'
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {missingCommittees && onOpenCommittees && (
                        <button
                          type="button"
                          onClick={onOpenCommittees}
                          className="h-[44px] px-4 rounded-xl bg-[#673ab7] hover:bg-[#5e35b1] text-white text-sm sm:text-base font-black border-2 border-black/80 shadow-sm cursor-pointer transition-all active:scale-95"
                        >
                          ضبط اللجان
                        </button>
                      )}
                      {(missingObservers || missingSupervisors) && onOpenStaff && (
                        <button
                          type="button"
                          onClick={onOpenStaff}
                          className="h-[44px] px-4 rounded-xl bg-[#ff9800] hover:bg-[#f57c00] text-black text-sm sm:text-base font-black border-2 border-black/80 shadow-sm cursor-pointer transition-all active:scale-95"
                        >
                          إضافة الأسماء
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {activeSession && (
                  <SaqiaReportSheet
                    session={activeSession}
                    schoolData={schoolData}
                    controlData={controlData}
                    activeSaqia={activeSaqia}
                    lang={lang}
                    interactive
                    onCellClick={handleOpenSwap}
                  />
                )}
              </div>
            )}
          </div>

          {/* Off-screen PDF capture container */}
          <div
            ref={pdfExportContainerRef}
            className="fixed left-[-99999px] top-0 w-[920px] pointer-events-none opacity-0"
            aria-hidden="true"
          >
            {(printMode === 'all' ? sessions : activeSession ? [activeSession] : []).map(
              (sess) => (
                <div key={`pdf_${sess.id}`} className="saqia-pdf-capture-target p-2 bg-white">
                  <SaqiaReportSheet
                    session={sess}
                    schoolData={schoolData}
                    controlData={controlData}
                    activeSaqia={activeSaqia}
                    lang={lang}
                  />
                </div>
              )
            )}
          </div>
            </>
          )}

          {/* Interactive Swap / Edit Staff Modal */}
          <AnimatePresence>
            {swapTarget && (
              <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" dir="rtl">
                <motion.div
                  {...FAST_BACKDROP_FADE}
                  className="absolute inset-0 bg-slate-950/70 backdrop-blur-md"
                  onClick={() => setSwapTarget(null)}
                />
                <motion.div
                  {...FAST_MODAL_FLIP}
                  className={`relative w-full max-w-lg max-h-[92vh] flex flex-col bg-gradient-to-b from-slate-50 via-white to-slate-50 rounded-3xl border-2 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] z-10 overflow-hidden ${
                    swapTarget.type === 'security'
                      ? 'border-emerald-500'
                      : swapTarget.type === 'supervisor'
                      ? 'border-amber-500'
                      : 'border-indigo-500'
                  }`}
                >
                  {/* Executive Gradient Header (No Top X) */}
                  <div
                    className={`px-5 py-4 text-white flex items-center justify-center border-b-2 shrink-0 ${
                      swapTarget.type === 'security'
                        ? 'bg-gradient-to-r from-[#0b1329] via-[#064e3b] to-[#0f172a] border-emerald-400'
                        : swapTarget.type === 'supervisor'
                        ? 'bg-gradient-to-r from-[#0b1329] via-[#451a03] to-[#1c1917] border-amber-400'
                        : 'bg-gradient-to-r from-[#0b1329] via-[#1e1b4b] to-[#172554] border-amber-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-amber-500/10 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                        {swapTarget.type === 'security' ? (
                          <Shield className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Users className="w-5 h-5 text-amber-300" />
                        )}
                      </div>
                      <div className="flex flex-col">
                        <h4 className="font-black text-sm sm:text-base text-amber-100 flex items-center gap-2">
                          <span>
                            {swapTarget.type === 'security'
                              ? 'تحديد - تعديل مسئول أمن اللجان'
                              : swapTarget.type === 'supervisor'
                              ? 'تعديل - استبدال المراقب'
                              : `تعديل - استبدال ${
                                  swapTarget.type === 'observer1' ? 'الملاحظ الأول' : 'الملاحظ الثاني'
                                } ( لجنة ${swapTarget.committeeLabel} )`}
                          </span>
                        </h4>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex flex-col gap-3.5 overflow-y-auto custom-scrollbar">
                    {/* Input card */}
                    <div className="bg-white rounded-2xl border-2 border-indigo-400 p-3.5 shadow-xs flex flex-col gap-2">
                      <input
                        type="text"
                        value={customSwapName}
                        onChange={(e) => setCustomSwapName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplySwap(customSwapName);
                          }
                        }}
                        placeholder="اكتب الاسم أو اختر مباشرة من القائمة أدناه..."
                        className="w-full h-11 px-3.5 rounded-xl border-2 border-sky-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-100 bg-slate-50/50 focus:bg-white text-sm sm:text-base font-black text-slate-900 focus:outline-none shadow-inner transition-all placeholder:text-slate-400 placeholder:font-normal"
                        autoFocus
                      />
                    </div>

                    {swapTarget.type === 'security' && (
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs sm:text-sm font-black text-emerald-950 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={applySecurityToAll}
                          onChange={(e) => setApplySecurityToAll(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>تعيين كمسئول أمن افتراضي لجميع فترات هذه الساقية</span>
                      </label>
                    )}

                    {/* Quick Pick from Saqia Staff */}
                    {(() => {
                      const pool =
                        swapTarget.type === 'supervisor'
                          ? supervisors
                          : swapTarget.type === 'security'
                          ? [...observers, ...supervisors]
                          : observers;
                      if (pool.length === 0) return null;
                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-xs sm:text-sm font-black text-slate-800">
                              اختيار سريع من قائمة الساقية :
                            </span>
                            <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 border-[1.5px] border-indigo-400 px-2.5 py-0.5 rounded-full">
                              {pool.length} عضو متاح
                            </span>
                          </div>
                          <div className="max-h-[312px] overflow-y-auto custom-scrollbar border-2 border-indigo-400 rounded-2xl p-2 flex flex-col gap-1.5 bg-indigo-50/20 shadow-xs">
                            {pool.map((member) => {
                              const isCurrent = member.name === swapTarget.currentName;
                              return (
                                <button
                                  key={member.id}
                                  type="button"
                                  onClick={() => handleApplySwap(member.name)}
                                  className={`group w-full px-3.5 py-2.5 rounded-xl text-right text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-between ${
                                    isCurrent
                                      ? 'bg-gradient-to-r from-amber-100/90 via-amber-50 to-white text-amber-950 font-black border-2 border-amber-500 shadow-xs'
                                      : 'bg-white text-slate-800 border-[1.5px] border-sky-300 hover:border-indigo-500 hover:bg-gradient-to-r hover:from-indigo-50/80 hover:via-sky-50/50 hover:to-white hover:text-indigo-950'
                                  }`}
                                >
                                  <span>{member.name}</span>
                                  {isCurrent ? (
                                    <span className="text-[10px] font-black bg-amber-200 text-amber-900 px-2 py-0.5 rounded-md border border-amber-400">
                                      الاسم الحالي
                                    </span>
                                  ) : (
                                    <span className="text-[11px] font-black text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                      اختيار ↵
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Footer buttons */}
                    <div className="flex items-center justify-end gap-2.5 pt-3 border-t-2 border-indigo-200/80 mt-1">
                      <button
                        type="button"
                        onClick={() => setSwapTarget(null)}
                        className="h-11 px-5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 font-black text-xs sm:text-sm border-2 border-rose-400 cursor-pointer transition-all shadow-xs"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplySwap(customSwapName)}
                        className="h-11 px-6 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs sm:text-sm border-2 border-emerald-400 shadow-md hover:shadow-lg cursor-pointer transition-all flex items-center gap-2 active:scale-95"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>حفظ التعديل</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </AnimatePresence>

      {/* Clean A4 Print Portal */}
      {printPortalSessions &&
        printPortalElement &&
        createPortal(
          <div className="flex flex-col gap-6 bg-white">
            {printPortalSessions.map((sess) => (
              <SaqiaReportSheet
                key={`print_${sess.id}`}
                session={sess}
                schoolData={schoolData}
                controlData={controlData}
                activeSaqia={activeSaqia}
                lang={lang}
              />
            ))}
          </div>,
          printPortalElement
        )}
    </>
  );
};
