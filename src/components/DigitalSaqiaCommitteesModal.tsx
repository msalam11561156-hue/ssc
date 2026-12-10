import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Layers, Minus, Plus, Settings, Trash2, X } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { Language, SchoolData, StudentData } from '../types';
import {
  getDefaultGradesForStage,
  getSaqiaScopedBucketKey,
  getStageDisplayLabel,
  getTotalStudentsForGrade,
  GradeCommitteeSettingsState,
  readCommitteeCountFromSettings,
  readFullCommitteeSettingsForGrade,
  saveFullCommitteeSettingsForGrade,
  StageDefaultGradeOption,
  writeCommitteeCountToSettings,
} from '../utils/saqiaCommitteeSync';
import { CommitteeSettingsModal } from './CommitteeSettingsModal';
import { NumberLang } from '../utils/numberLangHelper';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';
import { requireSystemAdminPassword } from '../utils/systemAdminPassword';

export interface SaqiaGrade {
  id: string;
  name: string;
  sourceGradeKey?: string;
  lastSyncedCommitteeCount?: number;
}

export interface SaqiaCommittee {
  id: string;
  name: string;
  gradeIds: string[];
}

export const SAQIA_GRADES_BY_STAGE_KEY = 'smart_control_saqia_grades_by_stage_v1';
export const SAQIA_COMMITTEES_BY_STAGE_KEY = 'smart_control_saqia_committees_by_stage_v1';
export const SAQIA_GRADES_STORAGE_KEY = 'smart_control_saqia_grades_v1';
export const SAQIA_COMMITTEES_STORAGE_KEY = 'smart_control_saqia_committees_v1';

function getStageBucketKey(schoolData: SchoolData): string {
  const stagePart = schoolData.stage || 'default';
  const sysPart =
    schoolData.systemType && schoolData.systemType !== 'regular'
      ? `_${schoolData.systemType}`
      : '';
  return `${stagePart}${sysPart}`;
}

function sanitizeGradesList(raw: unknown): SaqiaGrade[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g): g is SaqiaGrade => Boolean(g && typeof g.name === 'string' && g.name.trim()))
    .map((g, idx) => ({
      id: typeof g.id === 'string' && g.id ? g.id : `grade_${Date.now()}_${idx}`,
      name: g.name.trim(),
      sourceGradeKey: typeof g.sourceGradeKey === 'string' && g.sourceGradeKey ? g.sourceGradeKey : undefined,
      lastSyncedCommitteeCount:
        typeof g.lastSyncedCommitteeCount === 'number' && Number.isFinite(g.lastSyncedCommitteeCount)
          ? g.lastSyncedCommitteeCount
          : undefined,
    }));
}

function sanitizeCommitteesList(raw: unknown): SaqiaCommittee[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is SaqiaCommittee => Boolean(c && typeof c.name === 'string' && c.name.trim()))
    .map((c, idx) => ({
      id: typeof c.id === 'string' && c.id ? c.id : `committee_${Date.now()}_${idx}`,
      name: c.name.trim(),
      gradeIds: Array.isArray(c.gradeIds)
        ? c.gradeIds.filter((gid): gid is string => typeof gid === 'string')
        : [],
    }));
}

export function loadStageGrades(bucketKey: string): SaqiaGrade[] {
  try {
    const byStageRaw = localStorage.getItem(SAQIA_GRADES_BY_STAGE_KEY);
    if (byStageRaw) {
      const parsed = JSON.parse(byStageRaw);
      if (parsed && Array.isArray(parsed[bucketKey])) {
        return sanitizeGradesList(parsed[bucketKey]);
      }
    }
    if (!bucketKey.includes('__saqia_')) {
      const legacyRaw = localStorage.getItem(SAQIA_GRADES_STORAGE_KEY);
      if (legacyRaw) {
        return sanitizeGradesList(JSON.parse(legacyRaw));
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

export function loadStageCommittees(bucketKey: string): SaqiaCommittee[] {
  try {
    const byStageRaw = localStorage.getItem(SAQIA_COMMITTEES_BY_STAGE_KEY);
    if (byStageRaw) {
      const parsed = JSON.parse(byStageRaw);
      if (parsed && Array.isArray(parsed[bucketKey])) {
        return sanitizeCommitteesList(parsed[bucketKey]);
      }
    }
    if (!bucketKey.includes('__saqia_')) {
      const legacyRaw = localStorage.getItem(SAQIA_COMMITTEES_STORAGE_KEY);
      if (legacyRaw) {
        return sanitizeCommitteesList(JSON.parse(legacyRaw));
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function saveStageData(
  bucketKey: string,
  grades: SaqiaGrade[],
  committees: SaqiaCommittee[]
) {
  try {
    const gradesByStageRaw = localStorage.getItem(SAQIA_GRADES_BY_STAGE_KEY);
    const gradesMap = gradesByStageRaw ? JSON.parse(gradesByStageRaw) : {};
    gradesMap[bucketKey] = grades;
    localStorage.setItem(SAQIA_GRADES_BY_STAGE_KEY, JSON.stringify(gradesMap));
    if (!bucketKey.includes('__saqia_')) {
      localStorage.setItem(SAQIA_GRADES_STORAGE_KEY, JSON.stringify(grades));
    }

    const commByStageRaw = localStorage.getItem(SAQIA_COMMITTEES_BY_STAGE_KEY);
    const commMap = commByStageRaw ? JSON.parse(commByStageRaw) : {};
    commMap[bucketKey] = committees;
    localStorage.setItem(SAQIA_COMMITTEES_BY_STAGE_KEY, JSON.stringify(commMap));
    if (!bucketKey.includes('__saqia_')) {
      localStorage.setItem(SAQIA_COMMITTEES_STORAGE_KEY, JSON.stringify(committees));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function getNextCommitteeNumber(committees: SaqiaCommittee[]): number {
  let maxNum = 0;
  committees.forEach((c) => {
    const match = c.name.match(/(\d+)\s*$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return Math.max(maxNum, committees.length) + 1;
}

function ensureCommitteeCount(
  existing: SaqiaCommittee[],
  requiredCount: number,
  defaultGradeIdsForNew: string[] = []
): SaqiaCommittee[] {
  if (requiredCount <= existing.length) return existing;
  const startNum = getNextCommitteeNumber(existing);
  const needed = requiredCount - existing.length;
  const baseTime = Date.now();
  const additions: SaqiaCommittee[] = [];
  for (let i = 0; i < needed; i += 1) {
    additions.push({
      id: `committee_${baseTime}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      name: `لجنة ${startNum + i}`,
      gradeIds: [...defaultGradeIdsForNew],
    });
  }
  return [...existing, ...additions];
}

interface DigitalSaqiaCommitteesModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolData: SchoolData;
  selectedGrade?: string;
  studentsDataByStage: Record<string, StudentData[]>;
  lang?: Language;
  saqiaId?: string;
  saqiaName?: string;
  allowedGradeKeys?: string[];
}

export const DigitalSaqiaCommitteesModal: React.FC<DigitalSaqiaCommitteesModalProps> = ({
  isOpen,
  onClose,
  schoolData,
  selectedGrade,
  studentsDataByStage,
  lang = 'ar' as Language,
  saqiaId,
  saqiaName,
  allowedGradeKeys,
}) => {
  const bucketKey = getSaqiaScopedBucketKey(schoolData, saqiaId);
  const stageLabel = getStageDisplayLabel(schoolData.stage, schoolData.educationType, lang);
  const defaultStageGrades: StageDefaultGradeOption[] = useMemo(() => {
    const all = getDefaultGradesForStage(schoolData, lang);
    if (Array.isArray(allowedGradeKeys) && allowedGradeKeys.length > 0) {
      return all.filter((g) => allowedGradeKeys.includes(g.gradeKey));
    }
    return all;
  }, [schoolData, lang, allowedGradeKeys]);

  const [grades, setGrades] = useState<SaqiaGrade[]>(() => loadStageGrades(bucketKey));
  const [committees, setCommittees] = useState<SaqiaCommittee[]>(() =>
    loadStageCommittees(bucketKey)
  );
  const [selectedStageGradeKey, setSelectedStageGradeKey] = useState<string>('');
  const [focusedSettingsGradeKey, setFocusedSettingsGradeKey] = useState<string>('');
  const [customGradeInput, setCustomGradeInput] = useState('');
  const [isCustomInputMode, setIsCustomInputMode] = useState(false);
  const [settingsModalState, setSettingsModalState] = useState<
    (GradeCommitteeSettingsState & {
      isOpen: boolean;
      gradeKey: string;
      gradeDisplayName: string;
    }) | null
  >(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll distribution table to the bottom whenever modal opens or committee count changes so the last committee is always visible
  useEffect(() => {
    if (!isOpen || committees.length === 0) return;
    const scrollToBottom = () => {
      if (tableScrollRef.current) {
        tableScrollRef.current.scrollTop = tableScrollRef.current.scrollHeight;
      }
    };
    const raf = requestAnimationFrame(scrollToBottom);
    const timer = window.setTimeout(scrollToBottom, 60);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [isOpen, committees.length]);

  // Sync on open or when stage/Saqia changes: load scoped records, seed target grades if new Saqia, & pull latest Committee Settings counts
  useEffect(() => {
    if (!isOpen) return;

    let loadedGrades = loadStageGrades(bucketKey);
    let workingCommittees = loadStageCommittees(bucketKey);

    // Filter out grades excluded by Saqia targetGrades when scoped to a Saqia
    if (Array.isArray(allowedGradeKeys) && allowedGradeKeys.length > 0) {
      const allowedSet = new Set(allowedGradeKeys);
      const removedGradeIds = new Set(
        loadedGrades
          .filter((g) => g.sourceGradeKey && !allowedSet.has(g.sourceGradeKey))
          .map((g) => g.id)
      );
      if (removedGradeIds.size > 0) {
        loadedGrades = loadedGrades.filter((g) => !removedGradeIds.has(g.id));
        workingCommittees = workingCommittees.map((c) => ({
          ...c,
          gradeIds: c.gradeIds.filter((id) => !removedGradeIds.has(id)),
        }));
      }
    }

    // Auto-seed target grades on first open of a newly created Saqia
    if (saqiaId && loadedGrades.length === 0 && defaultStageGrades.length > 0) {
      const seedFlagKey = `smart_control_saqia_committees_seeded_${saqiaId}`;
      let alreadySeeded = false;
      try {
        alreadySeeded = localStorage.getItem(seedFlagKey) === '1';
      } catch {
        alreadySeeded = false;
      }
      if (!alreadySeeded) {
        const baseTs = Date.now();
        defaultStageGrades.forEach((opt, idx) => {
          const defaultCount = readCommitteeCountFromSettings(
            opt.gradeKey,
            schoolData,
            studentsDataByStage
          );
          const seededGrade: SaqiaGrade = {
            id: `grade_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
            name: opt.displayName,
            sourceGradeKey: opt.gradeKey,
            lastSyncedCommitteeCount: defaultCount,
          };
          loadedGrades.push(seededGrade);
          if (defaultCount > 0) {
            workingCommittees = ensureCommitteeCount(workingCommittees, defaultCount);
            workingCommittees = workingCommittees.map((comm, cIdx) =>
              cIdx < defaultCount
                ? { ...comm, gradeIds: [...comm.gradeIds, seededGrade.id] }
                : comm
            );
          }
        });
        try {
          localStorage.setItem(seedFlagKey, '1');
        } catch {
          // Ignore storage errors
        }
      }
    }

    // Match existing grades without sourceGradeKey to stage defaults if possible, and pull settings updates
    const syncedGrades = loadedGrades.map((g) => {
      const matchedOpt = defaultStageGrades.find(
        (opt) =>
          opt.gradeKey === g.sourceGradeKey ||
          opt.gradeKey === g.name ||
          opt.displayName === g.name
      );
      const resolvedSourceKey = g.sourceGradeKey || matchedOpt?.gradeKey;
      if (!resolvedSourceKey) return g;

      const settingsCount = readCommitteeCountFromSettings(
        resolvedSourceKey,
        schoolData,
        studentsDataByStage
      );

      if (settingsCount !== g.lastSyncedCommitteeCount && settingsCount > 0) {
        workingCommittees = ensureCommitteeCount(workingCommittees, settingsCount);
        workingCommittees = workingCommittees.map((comm, idx) => {
          const shouldCheck = idx < settingsCount;
          const hasGrade = comm.gradeIds.includes(g.id);
          if (shouldCheck && !hasGrade) {
            return { ...comm, gradeIds: [...comm.gradeIds, g.id] };
          }
          if (!shouldCheck && hasGrade) {
            return { ...comm, gradeIds: comm.gradeIds.filter((id) => id !== g.id) };
          }
          return comm;
        });
      }

      return {
        ...g,
        sourceGradeKey: resolvedSourceKey,
        lastSyncedCommitteeCount: settingsCount,
      };
    });

    setGrades(syncedGrades);
    setCommittees(workingCommittees);
    saveStageData(bucketKey, syncedGrades, workingCommittees);

    // Default dropdown to placeholder 'اختر الصف الدراسي' on modal load
    setSelectedStageGradeKey('');
    setFocusedSettingsGradeKey('');
    setIsCustomInputMode(defaultStageGrades.length === 0);
  }, [isOpen, bucketKey, saqiaId, allowedGradeKeys, defaultStageGrades, schoolData, studentsDataByStage]);

  // Persist grades & committees for current stage/Saqia bucket
  useEffect(() => {
    if (!isOpen) return;
    saveStageData(bucketKey, grades, committees);
  }, [isOpen, bucketKey, grades, committees]);

  const syncAllGradesToCommitteeSettings = (
    nextGrades: SaqiaGrade[],
    nextCommittees: SaqiaCommittee[]
  ): SaqiaGrade[] => {
    return nextGrades.map((g) => {
      if (!g.sourceGradeKey) return g;
      const assignedCount = nextCommittees.filter((c) => c.gradeIds.includes(g.id)).length;
      if (assignedCount !== g.lastSyncedCommitteeCount) {
        writeCommitteeCountToSettings(
          g.sourceGradeKey,
          assignedCount,
          schoolData,
          studentsDataByStage
        );
        return { ...g, lastSyncedCommitteeCount: assignedCount };
      }
      return g;
    });
  };

  const handleSelectStageDropdownChange = (val: string) => {
    if (val === '__custom__') {
      setSelectedStageGradeKey('__custom__');
      setIsCustomInputMode(true);
      return;
    }
    setIsCustomInputMode(false);
    setSelectedStageGradeKey(val);
    if (val) {
      setFocusedSettingsGradeKey(val);
    }
  };

  const handleAddGrade = () => {
    if (!isCustomInputMode && selectedStageGradeKey && selectedStageGradeKey !== '__custom__') {
      const option = defaultStageGrades.find((o) => o.gradeKey === selectedStageGradeKey);
      if (!option) return;

      const exists = grades.some(
        (g) => g.sourceGradeKey === option.gradeKey || g.name.trim() === option.displayName
      );
      if (exists) return;

      const defaultCount = readCommitteeCountFromSettings(
        option.gradeKey,
        schoolData,
        studentsDataByStage
      );

      const newGrade: SaqiaGrade = {
        id: `grade_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: option.displayName,
        sourceGradeKey: option.gradeKey,
        lastSyncedCommitteeCount: defaultCount,
      };

      const nextGrades = [...grades, newGrade];
      let nextCommittees = committees;

      if (defaultCount > 0) {
        nextCommittees = ensureCommitteeCount(nextCommittees, defaultCount);
        nextCommittees = nextCommittees.map((comm, idx) =>
          idx < defaultCount ? { ...comm, gradeIds: [...comm.gradeIds, newGrade.id] } : comm
        );
      }

      setGrades(nextGrades);
      setCommittees(nextCommittees);
      setFocusedSettingsGradeKey(option.gradeKey);
      setSelectedStageGradeKey('');
      return;
    }

    const trimmed = customGradeInput.trim();
    if (!trimmed) return;
    if (grades.some((g) => g.name.trim() === trimmed)) {
      setCustomGradeInput('');
      return;
    }

    const newGrade: SaqiaGrade = {
      id: `grade_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
    };
    setGrades((prev) => [...prev, newGrade]);
    setCustomGradeInput('');
  };

  const handleDeleteGrade = async (gradeId: string) => {
    const authorized = await requireSystemAdminPassword({
      description: 'يرجى إدخال كلمة مرور مدير النظام لحذف الصف الدراسي.',
    });
    if (!authorized) return;
    const nextGrades = grades.filter((g) => g.id !== gradeId);
    const nextCommittees = committees
      .map((c) => ({
        ...c,
        gradeIds: c.gradeIds.filter((id) => id !== gradeId),
      }))
      .filter((c, idx) => {
        const wasUsedOnlyByDeleted =
          committees[idx].gradeIds.includes(gradeId) && c.gradeIds.length === 0;
        return !wasUsedOnlyByDeleted;
      });
    setGrades(nextGrades);
    setCommittees(nextCommittees);
  };

  const handleSetGradeCommitteeCount = (gradeId: string, desiredCount: number) => {
    const safeCount = Math.max(0, Math.min(200, Math.floor(desiredCount)));
    let nextCommittees = ensureCommitteeCount(committees, safeCount);

    nextCommittees = nextCommittees
      .map((comm, idx) => {
        const shouldCheck = idx < safeCount;
        const hasGrade = comm.gradeIds.includes(gradeId);
        if (shouldCheck && !hasGrade) {
          return { ...comm, gradeIds: [...comm.gradeIds, gradeId] };
        }
        if (!shouldCheck && hasGrade) {
          return { ...comm, gradeIds: comm.gradeIds.filter((id) => id !== gradeId) };
        }
        return comm;
      })
      .filter((comm, idx) => {
        const prev = committees[idx];
        if (!prev) return comm.gradeIds.length > 0;
        const wasUsedOnlyByThis = prev.gradeIds.includes(gradeId) && comm.gradeIds.length === 0;
        return !wasUsedOnlyByThis;
      });

    const syncedGrades = syncAllGradesToCommitteeSettings(grades, nextCommittees);
    setCommittees(nextCommittees);
    setGrades(syncedGrades);

    const updatedGrade = syncedGrades.find((g) => g.id === gradeId);
    if (updatedGrade?.sourceGradeKey) {
      setFocusedSettingsGradeKey(updatedGrade.sourceGradeKey);
    }
  };

  const resolvedSettingsGradeKey = useMemo(() => {
    if (
      focusedSettingsGradeKey &&
      focusedSettingsGradeKey !== '__custom__' &&
      (defaultStageGrades.some((o) => o.gradeKey === focusedSettingsGradeKey) ||
        grades.some((g) => g.sourceGradeKey === focusedSettingsGradeKey) ||
        focusedSettingsGradeKey === selectedGrade)
    ) {
      return focusedSettingsGradeKey;
    }
    if (selectedStageGradeKey && selectedStageGradeKey !== '__custom__') {
      return selectedStageGradeKey;
    }
    const firstGradeWithSource = grades.find((g) => g.sourceGradeKey)?.sourceGradeKey;
    if (firstGradeWithSource) return firstGradeWithSource;
    if (selectedGrade) return selectedGrade;
    return defaultStageGrades[0]?.gradeKey || '';
  }, [focusedSettingsGradeKey, selectedStageGradeKey, grades, selectedGrade, defaultStageGrades]);

  const resolvedSettingsGradeDisplay = useMemo(() => {
    if (!resolvedSettingsGradeKey) return '';
    const opt = defaultStageGrades.find((o) => o.gradeKey === resolvedSettingsGradeKey);
    if (opt) return opt.displayName;
    const gr = grades.find((g) => g.sourceGradeKey === resolvedSettingsGradeKey);
    if (gr) return gr.name;
    return resolvedSettingsGradeKey;
  }, [resolvedSettingsGradeKey, defaultStageGrades, grades]);

  const handleOpenCommitteeSettingsForGrade = (override?: {
    gradeKey: string;
    displayName: string;
  }) => {
    const targetKey = override?.gradeKey || resolvedSettingsGradeKey;
    if (!targetKey) return;
    setFocusedSettingsGradeKey(targetKey);
    const loaded = readFullCommitteeSettingsForGrade(targetKey, schoolData);
    setSettingsModalState({
      ...loaded,
      isOpen: true,
      gradeKey: targetKey,
      gradeDisplayName:
        override?.displayName ||
        (targetKey === resolvedSettingsGradeKey ? resolvedSettingsGradeDisplay : '') ||
        targetKey,
    });
  };

  const updateSettingsModalAndSave = (
    updater: (
      prev: GradeCommitteeSettingsState & {
        isOpen: boolean;
        gradeKey: string;
        gradeDisplayName: string;
      }
    ) => GradeCommitteeSettingsState & {
      isOpen: boolean;
      gradeKey: string;
      gradeDisplayName: string;
    }
  ) => {
    setSettingsModalState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveFullCommitteeSettingsForGrade(
        next.gradeKey,
        {
          committeeSize: next.committeeSize,
          mergeLastCommittee: next.mergeLastCommittee,
          distributionMode: next.distributionMode,
          customCommitteeCounts: next.customCommitteeCounts,
          startCommitteeNumber: next.startCommitteeNumber,
        },
        schoolData
      );
      return next;
    });
  };

  const handleCloseCommitteeSettingsModal = () => {
    if (!settingsModalState) return;
    const targetGradeKey = settingsModalState.gradeKey;
    const normalizedSize =
      typeof settingsModalState.committeeSize === 'number' && settingsModalState.committeeSize >= 1
        ? settingsModalState.committeeSize
        : 20;
    const normalizedStart =
      typeof settingsModalState.startCommitteeNumber === 'number' &&
      settingsModalState.startCommitteeNumber >= 1
        ? Math.floor(settingsModalState.startCommitteeNumber)
        : 1;

    saveFullCommitteeSettingsForGrade(
      targetGradeKey,
      {
        committeeSize: normalizedSize,
        mergeLastCommittee: settingsModalState.mergeLastCommittee,
        distributionMode: settingsModalState.distributionMode,
        customCommitteeCounts: settingsModalState.customCommitteeCounts,
        startCommitteeNumber: normalizedStart,
      },
      schoolData
    );

    const updatedCount = readCommitteeCountFromSettings(
      targetGradeKey,
      schoolData,
      studentsDataByStage
    );

    const matchingGrade = grades.find(
      (g) => (g.sourceGradeKey || g.name) === targetGradeKey
    );
    if (matchingGrade) {
      let nextCommittees = committees;
      if (updatedCount > 0) {
        nextCommittees = ensureCommitteeCount(nextCommittees, updatedCount);
      }
      nextCommittees = nextCommittees
        .map((comm, idx) => {
          const shouldCheck = idx < updatedCount;
          const hasGrade = comm.gradeIds.includes(matchingGrade.id);
          if (shouldCheck && !hasGrade) {
            return { ...comm, gradeIds: [...comm.gradeIds, matchingGrade.id] };
          }
          if (!shouldCheck && hasGrade) {
            return { ...comm, gradeIds: comm.gradeIds.filter((id) => id !== matchingGrade.id) };
          }
          return comm;
        })
        .filter((comm, idx) => {
          const prev = committees[idx];
          if (!prev) return comm.gradeIds.length > 0;
          const wasUsedOnlyByThis =
            prev.gradeIds.includes(matchingGrade.id) && comm.gradeIds.length === 0;
          return !wasUsedOnlyByThis;
        });

      setCommittees(nextCommittees);
      setGrades((prevGrades) =>
        prevGrades.map((g) =>
          g.id === matchingGrade.id ? { ...g, lastSyncedCommitteeCount: updatedCount } : g
        )
      );
    }

    setSettingsModalState(null);
  };

  const handleDeleteCommittee = async (committeeId: string) => {
    const authorized = await requireSystemAdminPassword({
      description: 'يرجى إدخال كلمة مرور مدير النظام لحذف اللجنة.',
    });
    if (!authorized) return;
    const nextCommittees = committees.filter((c) => c.id !== committeeId);
    const syncedGrades = syncAllGradesToCommitteeSettings(grades, nextCommittees);
    setCommittees(nextCommittees);
    setGrades(syncedGrades);
  };

  const handleToggleCommitteeGrade = (committeeId: string, gradeId: string) => {
    const nextCommittees = committees.map((c) => {
      if (c.id !== committeeId) return c;
      const exists = c.gradeIds.includes(gradeId);
      return {
        ...c,
        gradeIds: exists ? c.gradeIds.filter((id) => id !== gradeId) : [...c.gradeIds, gradeId],
      };
    });
    const syncedGrades = syncAllGradesToCommitteeSettings(grades, nextCommittees);
    setCommittees(nextCommittees);
    setGrades(syncedGrades);
  };

  const handleToggleAllForGrade = (gradeId: string) => {
    if (committees.length === 0) return;
    const allChecked = committees.every((c) => c.gradeIds.includes(gradeId));
    const nextCommittees = committees.map((c) => {
      if (allChecked) {
        return { ...c, gradeIds: c.gradeIds.filter((id) => id !== gradeId) };
      }
      return c.gradeIds.includes(gradeId) ? c : { ...c, gradeIds: [...c.gradeIds, gradeId] };
    });
    const syncedGrades = syncAllGradesToCommitteeSettings(grades, nextCommittees);
    setCommittees(nextCommittees);
    setGrades(syncedGrades);
  };

  const dropdownSettingsGradeKey =
    !isCustomInputMode && selectedStageGradeKey && selectedStageGradeKey !== '__custom__'
      ? selectedStageGradeKey
      : isCustomInputMode && customGradeInput.trim()
      ? customGradeInput.trim()
      : '';

  const dropdownSettingsGradeDisplay = useMemo(() => {
    if (!dropdownSettingsGradeKey) return '';
    const opt = defaultStageGrades.find((o) => o.gradeKey === dropdownSettingsGradeKey);
    if (opt) return opt.displayName;
    const gr = grades.find((g) => (g.sourceGradeKey || g.name) === dropdownSettingsGradeKey);
    return gr ? gr.name : dropdownSettingsGradeKey;
  }, [dropdownSettingsGradeKey, defaultStageGrades, grades]);

  const canSubmitAddGrade =
    (!isCustomInputMode &&
      Boolean(selectedStageGradeKey) &&
      selectedStageGradeKey !== '__custom__' &&
      !grades.some((g) => g.sourceGradeKey === selectedStageGradeKey)) ||
    (isCustomInputMode && Boolean(customGradeInput.trim()));

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5" dir="rtl">
          <motion.div
            {...FAST_BACKDROP_FADE}
            className="absolute inset-0 bg-[rgba(15,23,42,0.72)] backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            {...FAST_MODAL_FLIP}
            className="relative w-full max-w-[95vw] xl:max-w-7xl rounded-[26px] p-[4px] shadow-2xl z-10 overflow-hidden"
          >
            <div className="absolute inset-[-100%] animate-[spin_10s_linear_infinite] bg-[conic-gradient(from_0deg,rgba(255,255,255,0.22)_0_25%,#ffffff_45%,#ffffff_55%,rgba(255,255,255,0.22)_75%,rgba(255,255,255,0.22)_100%)] pointer-events-none" />

            <div className="relative z-10 w-full h-[92vh] max-h-[92vh] bg-[#f1f5f9] rounded-[22px] overflow-hidden border-2 border-[#0f172a] flex flex-col">
              {/* Top Professional Header */}
              <div className="bg-[linear-gradient(135deg,#1e1b4b_0%,#4c1d95_50%,#0f172a_100%)] px-5 pt-3 pb-[18px] flex flex-col items-center justify-center gap-0.5 shrink-0">
                <div className="flex items-center justify-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[linear-gradient(135deg,#8b5cf6,#673ab7)] text-[#ffffff] flex items-center justify-center border border-[rgba(255,255,255,0.3)] shadow-md shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-[#ffffff] tracking-wide">
                    اللجان والصفوف - {saqiaName || 'الساقية الرقمية'}
                  </h2>
                </div>
              </div>
              <SaqiaStageSemesterBanner schoolData={schoolData} lang={lang} />

              {/* Main Content Area */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5 pe-6 sm:pe-7 bg-[linear-gradient(180deg,#f5f3ff_0%,#eef2ff_50%,#f1f5f9_100%)] flex flex-col gap-4">
                {/* Card 1: Academic Grades (Full Width: Stage Default Dropdown + Committee Settings Button + Added Grades) */}
                <div className="bg-[#ffffff] border-2 border-[#673ab7] rounded-2xl overflow-hidden shadow-md flex flex-col shrink-0">
                  <div className="px-4 py-2.5 border-b-2 border-[#8b5cf6] bg-[linear-gradient(135deg,#ede9fe,#ddd6fe)] text-center">
                    <h3 className="text-base sm:text-lg font-black text-[#4c1d95]">
                      1. الصفوف الدراسية
                    </h3>
                  </div>

                  <div className="p-3.5 sm:p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap md:flex-nowrap items-center gap-2.5">
                      {defaultStageGrades.length > 0 && !isCustomInputMode ? (
                        <select
                          value={selectedStageGradeKey}
                          onChange={(e) => handleSelectStageDropdownChange(e.target.value)}
                          className="appearance-none flex-1 min-w-[210px] h-11 bg-[#faf5ff] border-[1.5px] border-[#8b5cf6] rounded-xl px-4 text-sm sm:text-base font-bold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#673ab7] cursor-pointer"
                        >
                          <option value="">اختر الصف الدراسي</option>
                          {defaultStageGrades.map((opt) => {
                            const alreadyAdded = grades.some(
                              (g) => g.sourceGradeKey === opt.gradeKey
                            );
                            const commCount = readCommitteeCountFromSettings(
                              opt.gradeKey,
                              schoolData,
                              studentsDataByStage
                            );
                            return (
                              <option
                                key={opt.gradeKey}
                                value={opt.gradeKey}
                                disabled={alreadyAdded}
                              >
                                {opt.displayName}
                                {commCount > 0 ? ` - ${commCount} لجنة` : ''}
                                {alreadyAdded ? ' - مضاف' : ''}
                              </option>
                            );
                          })}
                          <option value="__custom__">+ إدخال صف آخر يدوياً...</option>
                        </select>
                      ) : (
                        <div className="flex-1 min-w-[210px] flex items-center gap-2">
                          <input
                            type="text"
                            value={customGradeInput}
                            onChange={(e) => setCustomGradeInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddGrade();
                              }
                            }}
                            placeholder="مثال : الصف الأول الإعدادي"
                            className="w-full h-11 bg-[#faf5ff] border-[1.5px] border-[#8b5cf6] rounded-xl px-4 text-sm sm:text-base font-bold text-[#0f172a] placeholder-[#94a3b8] text-right focus:outline-none focus:ring-2 focus:ring-[#673ab7]"
                          />
                          {defaultStageGrades.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomInputMode(false);
                                setSelectedStageGradeKey('');
                              }}
                              className="px-2.5 h-11 rounded-xl bg-[#ede9fe] hover:bg-[#ddd6fe] text-[#4c1d95] font-bold text-xs border border-[#a78bfa] whitespace-nowrap cursor-pointer shrink-0"
                            >
                              القائمة
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleOpenCommitteeSettingsForGrade(
                            dropdownSettingsGradeKey
                              ? {
                                  gradeKey: dropdownSettingsGradeKey,
                                  displayName: dropdownSettingsGradeDisplay,
                                }
                              : undefined
                          )
                        }
                        disabled={!dropdownSettingsGradeKey}
                        className={`h-11 px-4 rounded-xl border-[1.5px] font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm whitespace-nowrap shrink-0 ${
                          dropdownSettingsGradeKey
                            ? 'bg-[linear-gradient(135deg,#e0f2fe,#bae6fd)] hover:bg-[linear-gradient(135deg,#bae6fd,#7dd3fc)] text-[#0c4a6e] border-[#0284c7] cursor-pointer active:scale-95'
                            : 'bg-[#f1f5f9] text-[#94a3b8] border-[#cbd5e1] cursor-not-allowed'
                        }`}
                      >
                        <Settings className="w-4 h-4 text-[#0284c7]" strokeWidth={2.5} />
                        <span>إعدادات اللجنة لهذا الصف</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleAddGrade}
                        disabled={!canSubmitAddGrade}
                        aria-label="إضافة صف دراسي"
                        title="إضافة الصف بعدد لجانه الافتراضي"
                        className={`h-11 px-5 rounded-xl flex items-center justify-center gap-1.5 border shadow-sm transition-all shrink-0 font-black text-xs sm:text-sm ${
                          canSubmitAddGrade
                            ? 'bg-[linear-gradient(135deg,#673ab7,#4f46e5)] hover:bg-[linear-gradient(135deg,#5e35b1,#4338ca)] text-[#ffffff] border-[#3730a3] cursor-pointer active:scale-95'
                            : 'bg-[rgba(103,58,183,0.45)] text-[#ffffff] border-[rgba(55,48,163,0.25)] cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-5 h-5" strokeWidth={2.75} />
                        <span>إضافة</span>
                      </button>
                    </div>

                    {/* Decorative Separator Line */}
                    <div className="w-full py-0.5 flex items-center justify-center" aria-hidden="true">
                      <div className="w-full h-[2px] rounded-full bg-[linear-gradient(90deg,rgba(139,92,246,0.08)_0%,#8b5cf6_28%,#0284c7_50%,#8b5cf6_72%,rgba(139,92,246,0.08)_100%)]" />
                    </div>

                    {grades.length === 0 ? (
                      <div className="flex items-center justify-center py-3 px-3 rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] text-xs font-bold text-[#64748b] text-center">
                        اختر الصف من القائمة واضغط «إضافة» لإدراجه بعدد لجانه الافتراضي، أو اضبط عددها عبر «إعدادات اللجنة لهذا الصف»
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 py-0.5 pe-4 sm:pe-5 max-h-[152px] overflow-y-auto custom-scrollbar">
                        {grades.map((grade) => {
                          const assignedCount = committees.filter((c) =>
                            c.gradeIds.includes(grade.id)
                          ).length;
                          const settingsKeyForRow = grade.sourceGradeKey || grade.name;
                          const isFocusedTarget =
                            settingsKeyForRow === resolvedSettingsGradeKey;
                          return (
                            <div
                              key={grade.id}
                              onClick={() => {
                                setFocusedSettingsGradeKey(settingsKeyForRow);
                              }}
                              className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border-[1.5px] text-[#1e1b4b] shadow-sm transition-colors cursor-pointer ${
                                isFocusedTarget
                                  ? 'bg-[linear-gradient(135deg,#e0e7ff,#c7d2fe)] border-[#4f46e5]'
                                  : 'bg-[linear-gradient(135deg,#eef2ff,#e0e7ff)] border-[#818cf8]'
                              }`}
                            >
                              <span className="text-xs sm:text-sm font-black truncate">
                                {grade.name}
                              </span>

                              <div
                                className="flex flex-wrap items-center gap-2 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {/* Editable Committee Count for this grade (syncs with Committee Settings & Table) */}
                                <div
                                  className="h-[38px] flex items-center gap-1.5 bg-[#ffffff] border border-[#a5b4fc] rounded-lg px-2"
                                  title="تغيير عدد اللجان لهذا الصف (ينعكس مباشرة في إعدادات اللجنة)"
                                >
                                  <span className="text-xs font-bold text-[#4338ca] px-1">
                                    اللجان
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetGradeCommitteeCount(
                                        grade.id,
                                        Math.max(0, assignedCount - 1)
                                      )
                                    }
                                    aria-label={`تقليل عدد لجان ${grade.name}`}
                                    className="w-7 h-7 rounded bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#1e1b4b] flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    max={200}
                                    value={assignedCount}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10);
                                      if (!Number.isNaN(val)) {
                                        handleSetGradeCommitteeCount(grade.id, val);
                                      }
                                    }}
                                    aria-label={`عدد لجان ${grade.name}`}
                                    className="w-11 h-7 text-center text-xs sm:text-sm font-black text-[#0f172a] tabular-nums bg-transparent focus:outline-none"
                                    dir="ltr"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSetGradeCommitteeCount(grade.id, assignedCount + 1)
                                    }
                                    aria-label={`زيادة عدد لجان ${grade.name}`}
                                    className="w-7 h-7 rounded bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#1e1b4b] flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenCommitteeSettingsForGrade({
                                      gradeKey: settingsKeyForRow,
                                      displayName: grade.name,
                                    })
                                  }
                                  className="h-[38px] px-3 rounded-lg bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0c4a6e] border border-[#0284c7] font-black text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                                >
                                  <Settings className="w-4 h-4 text-[#0284c7]" strokeWidth={2.5} />
                                  <span>إعدادات اللجنة لهذا الصف</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteGrade(grade.id)}
                                  title={`حذف ${grade.name}`}
                                  aria-label={`حذف ${grade.name}`}
                                  className="h-[38px] w-[38px] flex items-center justify-center rounded-lg bg-[#fef2f2] text-[#dc2626] hover:bg-[#fee2e2] hover:text-[#b91c1c] transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-[21px] h-[21px]" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 2: Distribution Table */}
                <div className="flex-1 min-h-[260px] bg-[#ffffff] border-2 border-[#0f766e] rounded-2xl overflow-hidden shadow-md flex flex-col">
                  <div className="px-5 py-2.5 border-b-2 border-[#14b8a6] bg-[linear-gradient(135deg,#ccfbf1,#99f6e4)] flex items-center justify-center text-center shrink-0">
                    <h3 className="text-base sm:text-lg font-black text-[#115e59] tabular-nums">
                      2. توزيع الصفوف على اللجان - إجمالي اللجان : {committees.length}
                    </h3>
                  </div>

                  <div className="flex-1 min-h-0 p-3.5 sm:p-4 flex flex-col">
                    {committees.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 border-2 border-dashed border-[#cbd5e1] rounded-xl bg-[#f8fafc]">
                        <Layers className="w-10 h-10 text-[#0284c7] mb-2" />
                        <p className="text-sm font-bold text-[#475569]">لم يتم إنشاء لجان بعد</p>
                        <p className="text-xs text-[#64748b] mt-1">
                          أضف الصفوف من القسم (1) أعلاه ليتم إنشاء اللجان وتوزيعها تلقائياً
                        </p>
                      </div>
                    ) : (
                      <div
                        ref={tableScrollRef}
                        className="flex-1 min-h-0 overflow-auto custom-scrollbar pe-4 sm:pe-5 pb-2"
                      >
                        <div className="rounded-xl border-[1.5px] border-[#0f172a] overflow-clip min-w-full w-max">
                          <table className="w-full border-collapse text-center">
                            <thead className="sticky top-0 z-10 bg-[linear-gradient(135deg,#1e293b,#334155)] text-[#ffffff]">
                              <tr>
                                <th className="sticky right-0 z-20 bg-[#1e293b] py-3 px-3 text-xs sm:text-sm font-black border-b-2 border-[#0f172a] text-right whitespace-nowrap w-24">
                                  اللجنة
                                </th>

                                {grades.length === 0 ? (
                                  <th className="py-3 px-3 text-xs sm:text-sm font-bold border-b-2 border-[#0f172a] text-[#cbd5e1]">
                                    أضف الصفوف الدراسية من القسم (1) ليتم التوزيع عليها
                                  </th>
                                ) : (
                                  grades.map((grade) => {
                                    const checkedCount = committees.filter((c) =>
                                      c.gradeIds.includes(grade.id)
                                    ).length;
                                    const allChecked =
                                      committees.length > 0 && checkedCount === committees.length;
                                    return (
                                      <th
                                        key={grade.id}
                                        className="py-3 px-2.5 sm:px-3 text-xs sm:text-sm font-black border-b-2 border-[#0f172a] whitespace-nowrap"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleToggleAllForGrade(grade.id)}
                                          title={
                                            allChecked
                                              ? `إلغاء تحديد جميع اللجان لـ ${grade.name}`
                                              : `تحديد جميع اللجان لـ ${grade.name}`
                                          }
                                          className="inline-flex items-center justify-center gap-2 px-2 py-1 rounded-lg hover:bg-[rgba(255,255,255,0.14)] transition-colors cursor-pointer tabular-nums"
                                        >
                                          <span>{grade.name}</span>
                                          <span className="text-[14px] font-black text-[#93c5fd] leading-none">
                                            {`( ${checkedCount} )`}
                                          </span>
                                        </button>
                                      </th>
                                    );
                                  })
                                )}

                                <th className="sticky left-0 z-20 bg-[#334155] py-3 px-3 text-xs sm:text-sm font-black border-b-2 border-[#0f172a] whitespace-nowrap w-20">
                                  إجراءات
                                </th>
                              </tr>
                            </thead>

                            <tbody>
                              {committees.map((committee, idx) => (
                                <tr
                                  key={committee.id}
                                  className={`group border-b border-[#e2e8f0] last:border-b-0 transition-colors ${
                                    idx % 2 === 0
                                      ? 'bg-[#ffffff] hover:bg-[#eef2ff]'
                                      : 'bg-[#f8fafc] hover:bg-[#eef2ff]'
                                  }`}
                                >
                                  <td
                                    className={`sticky right-0 z-[5] py-2.5 px-3 text-xs sm:text-sm font-black text-[#0f172a] text-right whitespace-nowrap tabular-nums ${
                                      idx % 2 === 0
                                        ? 'bg-[#ffffff] group-hover:bg-[#eef2ff]'
                                        : 'bg-[#f8fafc] group-hover:bg-[#eef2ff]'
                                    }`}
                                  >
                                    {committee.name}
                                  </td>

                                  {grades.length === 0 ? (
                                    <td className="py-2.5 px-3 text-xs font-semibold text-[#94a3b8]">
                                      —
                                    </td>
                                  ) : (
                                    grades.map((grade) => {
                                      const isAssigned = committee.gradeIds.includes(grade.id);
                                      return (
                                        <td key={grade.id} className="py-2.5 px-2.5 sm:px-3">
                                          <div className="flex items-center justify-center">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleCommitteeGrade(committee.id, grade.id)
                                              }
                                              aria-label={`${committee.name} - ${grade.name}`}
                                              className={`w-5 h-5 rounded flex items-center justify-center border-[1.5px] transition-all cursor-pointer ${
                                                isAssigned
                                                  ? 'bg-[#2563eb] border-[#1d4ed8] text-[#ffffff] shadow-sm'
                                                  : 'bg-[#ffffff] border-[#94a3b8] hover:border-[#2563eb]'
                                              }`}
                                            >
                                              {isAssigned && (
                                                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                                              )}
                                            </button>
                                          </div>
                                        </td>
                                      );
                                    })
                                  )}

                                  <td
                                    className={`sticky left-0 z-[5] py-2.5 px-3 ${
                                      idx % 2 === 0
                                        ? 'bg-[#ffffff] group-hover:bg-[#eef2ff]'
                                        : 'bg-[#f8fafc] group-hover:bg-[#eef2ff]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-center">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCommittee(committee.id)}
                                        title={`حذف ${committee.name}`}
                                        aria-label={`حذف ${committee.name}`}
                                        className="p-2 rounded-lg bg-[#fef2f2] text-[#dc2626] hover:bg-[#fee2e2] hover:text-[#b91c1c] transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-6 h-6" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Footer with Centered Red X Close Button */}
              <div className="relative bg-[#1b1e2b] border-t-2 border-[#0f172a] px-5 py-3 flex flex-col items-center justify-center shrink-0">
                <div className="w-full max-w-md h-[2px] bg-[#334155] rounded-full overflow-hidden mb-2.5">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#a855f7,#38bdf8,#a855f7,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '3s' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق"
                  title="إغلاق"
                  className="bg-[#ef4444] hover:bg-[#dc2626] text-[#ffffff] rounded-full p-2.5 shadow-lg border-2 border-[rgba(0,0,0,0.45)] transition-transform hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-6 h-6" strokeWidth={2.75} />
                </button>
              </div>
            </div>
          </motion.div>

          {settingsModalState && (
            <CommitteeSettingsModal
              isOpen={settingsModalState.isOpen}
              onClose={handleCloseCommitteeSettingsModal}
              committeeModalSemester={settingsModalState.semSuffix}
              committeeSize={settingsModalState.committeeSize}
              onCommitteeSizeChange={(val) =>
                updateSettingsModalAndSave((prev) => ({ ...prev, committeeSize: val }))
              }
              mergeLastCommittee={settingsModalState.mergeLastCommittee}
              onMergeLastCommitteeChange={(val) =>
                updateSettingsModalAndSave((prev) => ({ ...prev, mergeLastCommittee: val }))
              }
              distMode={settingsModalState.distributionMode}
              onDistModeChange={(val) =>
                updateSettingsModalAndSave((prev) => ({ ...prev, distributionMode: val }))
              }
              customCounts={settingsModalState.customCommitteeCounts}
              onCustomCountsChange={(val) =>
                updateSettingsModalAndSave((prev) => ({ ...prev, customCommitteeCounts: val }))
              }
              startCommitteeNumber={settingsModalState.startCommitteeNumber}
              onStartCommitteeNumberChange={(val) =>
                updateSettingsModalAndSave((prev) => ({ ...prev, startCommitteeNumber: val }))
              }
              totalStudents={getTotalStudentsForGrade(
                settingsModalState.gradeKey,
                schoolData,
                studentsDataByStage
              )}
              title={`${stageLabel ? `${stageLabel} - ` : ''}${settingsModalState.gradeDisplayName} - ${
                settingsModalState.semSuffix === 'second'
                  ? 'الفصل الدراسي الثانى'
                  : 'الفصل الدراسي الأول'
              } - 2026 - 2027`}
              stage={schoolData.stage}
              selectedGrade={settingsModalState.gradeDisplayName}
              lang={lang}
              numberLang={
                (typeof window !== 'undefined' &&
                localStorage.getItem('sheet_control_number_lang') === 'en'
                  ? 'en'
                  : 'ar') as NumberLang
              }
            />
          )}
        </div>
      )}
    </AnimatePresence>
  );
};
