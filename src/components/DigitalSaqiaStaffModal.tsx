import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, FileSpreadsheet, Loader2, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { Language, SchoolData } from '../types';
import { importStaffNamesFromFile } from '../utils/importStudentsFromFile';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';
import { requireSystemAdminPassword } from '../utils/systemAdminPassword';

export type SaqiaWorkDay =
  | 'السبت'
  | 'الأحد'
  | 'الاثنين'
  | 'الثلاثاء'
  | 'الأربعاء'
  | 'الخميس'
  | 'الجمعة';

export const SAQIA_WORK_DAYS: SaqiaWorkDay[] = [
  'السبت',
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

export interface SaqiaStaffMember {
  id: string;
  name: string;
  workDays: SaqiaWorkDay[];
  prohibitedCommittees?: string[];
}

export const SAQIA_OBSERVERS_STORAGE_KEY = 'smart_control_saqia_observers_v1';
export const SAQIA_SUPERVISORS_STORAGE_KEY = 'smart_control_saqia_supervisors_v1';

export function loadStoredStaff(key: string): SaqiaStaffMember[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SaqiaStaffMember => Boolean(item && typeof item.name === 'string' && item.name.trim()))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `staff_${Date.now()}_${idx}`,
        name: item.name.trim(),
        workDays: Array.isArray(item.workDays)
          ? item.workDays.filter((d): d is SaqiaWorkDay => SAQIA_WORK_DAYS.includes(d as SaqiaWorkDay))
          : [...SAQIA_WORK_DAYS],
        prohibitedCommittees: Array.isArray(item.prohibitedCommittees)
          ? item.prohibitedCommittees.filter((c): c is string => typeof c === 'string')
          : [],
      }));
  } catch {
    return [];
  }
}

function saveStoredStaff(key: string, list: SaqiaStaffMember[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

interface DigitalSaqiaStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  saqiaId?: string;
  saqiaName?: string;
  saqiaBucketKey?: string;
  schoolData?: SchoolData;
  lang?: Language;
}

export const DigitalSaqiaStaffModal: React.FC<DigitalSaqiaStaffModalProps> = ({
  isOpen,
  onClose,
  saqiaId,
  saqiaName,
  saqiaBucketKey,
  schoolData,
  lang = 'ar' as Language,
}) => {
  const observersStorageKey = saqiaId
    ? `${SAQIA_OBSERVERS_STORAGE_KEY}_${saqiaId}`
    : SAQIA_OBSERVERS_STORAGE_KEY;
  const supervisorsStorageKey = saqiaId
    ? `${SAQIA_SUPERVISORS_STORAGE_KEY}_${saqiaId}`
    : SAQIA_SUPERVISORS_STORAGE_KEY;

  const [activeTab, setActiveTab] = useState<'observers' | 'supervisors'>('observers');
  const [observers, setObservers] = useState<SaqiaStaffMember[]>(() => loadStoredStaff(observersStorageKey));
  const [supervisors, setSupervisors] = useState<SaqiaStaffMember[]>(() => loadStoredStaff(supervisorsStorageKey));
  const [bulkInput, setBulkInput] = useState('');
  const [isImportingFile, setIsImportingFile] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingTarget, setEditingTarget] = useState<{
    role: 'observers' | 'supervisors';
    id: string;
    name: string;
    workDays: SaqiaWorkDay[];
    prohibitedCommittees: string[];
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setObservers(loadStoredStaff(observersStorageKey));
      setSupervisors(loadStoredStaff(supervisorsStorageKey));
      setImportFeedback(null);
    }
  }, [isOpen, observersStorageKey, supervisorsStorageKey]);

  useEffect(() => {
    if (!isOpen) return;
    saveStoredStaff(observersStorageKey, observers);
  }, [isOpen, observersStorageKey, observers]);

  useEffect(() => {
    if (!isOpen) return;
    saveStoredStaff(supervisorsStorageKey, supervisors);
  }, [isOpen, supervisorsStorageKey, supervisors]);

  const currentList = activeTab === 'observers' ? observers : supervisors;
  const setCurrentList = activeTab === 'observers' ? setObservers : setSupervisors;

  const handleBulkAdd = () => {
    const lines = bulkInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length === 0) return;

    setCurrentList((prev) => {
      const existingNames = new Set(prev.map((p) => p.name.trim()));
      const additions: SaqiaStaffMember[] = [];
      const baseTime = Date.now();
      lines.forEach((name, idx) => {
        if (!existingNames.has(name)) {
          existingNames.add(name);
          additions.push({
            id: `${activeTab}_${baseTime}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
            name,
            workDays: [...SAQIA_WORK_DAYS],
            prohibitedCommittees: [],
          });
        }
      });
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
    setBulkInput('');
    setImportFeedback(null);
  };

  const handleImportStaffFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsImportingFile(true);
    setImportFeedback(null);

    try {
      const result = await importStaffNamesFromFile(file);
      if (result.error || result.names.length === 0) {
        setImportFeedback({
          type: 'error',
          message: result.error || 'لم يتم العثور على أسماء صالحة داخل الملف.',
        });
        return;
      }

      const existingLines = bulkInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const existingSet = new Set(existingLines);
      const merged = [...existingLines];
      let addedCount = 0;

      for (const name of result.names) {
        if (!existingSet.has(name)) {
          existingSet.add(name);
          merged.push(name);
          addedCount++;
        }
      }

      setBulkInput(merged.join('\n'));
      setImportFeedback({
        type: 'success',
        message:
          existingLines.length > 0
            ? `تم جلب ${result.names.length} اسم ( أُضيف ${addedCount} جديد ) - راجع الأسماء ثم اضغط اضافة`
            : `تم جلب ${result.names.length} اسم - راجع الأسماء ثم اضغط اضافة`,
      });
    } finally {
      setIsImportingFile(false);
    }
  };

  const handleDeleteMember = async (id: string) => {
    const authorized = await requireSystemAdminPassword({
      description: 'يرجى إدخال كلمة مرور مدير النظام لحذف هذا العضو.',
    });
    if (!authorized) return;
    setCurrentList((prev) => prev.filter((item) => item.id !== id));
  };

  const handleOpenEdit = (member: SaqiaStaffMember) => {
    setEditingTarget({
      role: activeTab,
      id: member.id,
      name: member.name,
      workDays: [...member.workDays],
      prohibitedCommittees: Array.isArray(member.prohibitedCommittees)
        ? [...member.prohibitedCommittees]
        : [],
    });
  };

  const handleToggleWorkDay = (day: SaqiaWorkDay) => {
    setEditingTarget((prev) => {
      if (!prev) return prev;
      const exists = prev.workDays.includes(day);
      const nextDays = exists
        ? prev.workDays.filter((d) => d !== day)
        : SAQIA_WORK_DAYS.filter((d) => d === day || prev.workDays.includes(d));
      return { ...prev, workDays: nextDays };
    });
  };

  const handleSaveEdit = () => {
    if (!editingTarget) return;
    const trimmedName = editingTarget.name.trim();
    if (!trimmedName) return;

    const updater = (prev: SaqiaStaffMember[]) =>
      prev.map((item) =>
        item.id === editingTarget.id
          ? {
              ...item,
              name: trimmedName,
              workDays: [...editingTarget.workDays],
              prohibitedCommittees: [...editingTarget.prohibitedCommittees],
            }
          : item
      );

    if (editingTarget.role === 'observers') {
      setObservers(updater);
    } else {
      setSupervisors(updater);
    }
    setEditingTarget(null);
  };

  const isObserversTab = activeTab === 'observers';
  const isEditingObserver = editingTarget?.role === 'observers';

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
            className="relative w-full max-w-6xl rounded-[26px] p-[4px] shadow-2xl z-10 overflow-hidden"
          >
            <div className="absolute inset-[-100%] animate-[spin_10s_linear_infinite] bg-[conic-gradient(from_0deg,rgba(255,255,255,0.22)_0_25%,#ffffff_45%,#ffffff_55%,rgba(255,255,255,0.22)_75%,rgba(255,255,255,0.22)_100%)] pointer-events-none" />

            <div className="relative z-10 w-full max-h-[92vh] bg-[#f1f5f9] rounded-[22px] overflow-hidden border-2 border-[#0f172a] flex flex-col">
              {/* Top Professional Header (Centered Title, No Top X) */}
              <div className="bg-[linear-gradient(135deg,#1e1b4b_0%,#312e81_50%,#0f172a_100%)] px-5 pt-3 pb-[18px] flex items-center justify-center gap-3 shrink-0">
                <div className="w-9 h-9 rounded-xl bg-[linear-gradient(135deg,#ffb300,#ff6f00)] text-[#000000] flex items-center justify-center border border-[rgba(0,0,0,0.35)] shadow-md shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-[#ffffff] tracking-wide">
                  الملاحظين والمراقبين - {saqiaName || 'الساقية الرقمية'}
                </h2>
              </div>
              {schoolData && <SaqiaStageSemesterBanner schoolData={schoolData} lang={lang} />}

              {/* Colored Tabs Header */}
              <div className="bg-[linear-gradient(to_bottom,#ffffff,#eef2ff)] border-b-2 border-[#cbd5e1] px-4 py-3 flex items-center justify-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('observers');
                    setBulkInput('');
                    setImportFeedback(null);
                  }}
                  className={`px-7 py-2 rounded-xl text-sm sm:text-base font-black border-[1.5px] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isObserversTab
                      ? 'bg-[linear-gradient(135deg,#f59e0b,#ea580c)] text-[#ffffff] border-[#9a3412] shadow-md'
                      : 'bg-[#ffffff] text-[#475569] border-[#cbd5e1] hover:border-[#f59e0b] hover:text-[#b45309] hover:bg-[#fffbeb]'
                  }`}
                >
                  الملاحظين
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('supervisors');
                    setBulkInput('');
                    setImportFeedback(null);
                  }}
                  className={`px-7 py-2 rounded-xl text-sm sm:text-base font-black border-[1.5px] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    !isObserversTab
                      ? 'bg-[linear-gradient(135deg,#4f46e5,#6d28d9)] text-[#ffffff] border-[#3730a3] shadow-md'
                      : 'bg-[#ffffff] text-[#475569] border-[#cbd5e1] hover:border-[#4f46e5] hover:text-[#4338ca] hover:bg-[#eef2ff]'
                  }`}
                >
                  المراقبين
                </button>
              </div>

              {/* Main Content Area */}
              <div
                className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5 ${
                  isObserversTab
                    ? 'bg-[linear-gradient(180deg,#fffbeb_0%,#f1f5f9_100%)]'
                    : 'bg-[linear-gradient(180deg,#eef2ff_0%,#f1f5f9_100%)]'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Right Card: Bulk Input Box */}
                  <div
                    className={`lg:col-span-4 bg-[#ffffff] border-2 rounded-2xl overflow-hidden shadow-md flex flex-col ${
                      isObserversTab ? 'border-[#d97706]' : 'border-[#4f46e5]'
                    }`}
                  >
                    <div
                      className={`px-4 py-3 border-b-2 text-center ${
                        isObserversTab
                          ? 'bg-[linear-gradient(135deg,#fef3c7,#fde68a)] border-[#f59e0b]'
                          : 'bg-[linear-gradient(135deg,#e0e7ff,#c7d2fe)] border-[#6366f1]'
                      }`}
                    >
                      <h3
                        className={`text-lg font-black ${
                          isObserversTab ? 'text-[#78350f]' : 'text-[#1e1b4b]'
                        }`}
                      >
                        {isObserversTab ? 'الملاحظين' : 'المراقبين'}
                      </h3>
                    </div>

                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="text-center space-y-1.5">
                        <p className="text-xs sm:text-sm font-bold text-[#475569]">
                          كل اسم في سطر منفصل
                        </p>
                        <p className="text-xs font-semibold text-[#64748b]">
                          يمكنك النسخ من ملف خارجى واللصق هنا
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-0.5">
                          <span className="text-xs font-bold text-[#64748b]">أو</span>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xls,.csv,.ods,.docx,.doc,.txt"
                            onChange={handleImportStaffFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isImportingFile}
                            onClick={() => fileInputRef.current?.click()}
                            title="جلب الأسماء من ملف Excel أو Word أو نصي"
                            className="h-9 px-3.5 rounded-xl bg-[linear-gradient(135deg,#059669,#0d9488)] hover:bg-[linear-gradient(135deg,#047857,#0f766e)] disabled:opacity-60 text-[#ffffff] font-black text-xs sm:text-sm border border-[#065f46] shadow-sm transition-all active:scale-95 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {isImportingFile ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            ) : (
                              <FileSpreadsheet className="w-4 h-4 shrink-0" />
                            )}
                            <span>{isImportingFile ? 'جاري الاستيراد...' : 'استيراد من ملف'}</span>
                          </button>
                        </div>
                      </div>

                      {importFeedback && (
                        <div
                          className={`px-3 py-2 rounded-xl border text-xs font-bold leading-relaxed text-center ${
                            importFeedback.type === 'success'
                              ? 'bg-[#ecfdf5] border-[#059669] text-[#065f46]'
                              : 'bg-[#fef2f2] border-[#dc2626] text-[#991b1b]'
                          }`}
                        >
                          {importFeedback.message}
                        </div>
                      )}

                      <textarea
                        value={bulkInput}
                        onChange={(e) => setBulkInput(e.target.value)}
                        rows={8}
                        placeholder={
                          isObserversTab
                            ? 'أحمد محمد\nمحمود علي\nسارة أحمد...'
                            : 'أحمد محمد\nمحمود علي\nسيد حسن...'
                        }
                        className={`w-full flex-1 min-h-[180px] border-[1.5px] rounded-xl p-3.5 text-sm font-semibold text-[#0f172a] placeholder-[#94a3b8] placeholder:text-center focus:outline-none focus:ring-2 resize-none leading-7 ${
                          isObserversTab
                            ? 'bg-[#fffdf7] border-[#f59e0b] focus:ring-[#d97706]'
                            : 'bg-[#f8faff] border-[#6366f1] focus:ring-[#4f46e5]'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={handleBulkAdd}
                        disabled={!bulkInput.trim()}
                        className={`w-full py-3 px-4 rounded-xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all border shadow-sm whitespace-nowrap ${
                          bulkInput.trim()
                            ? isObserversTab
                              ? 'bg-[linear-gradient(135deg,#f59e0b,#ea580c)] hover:bg-[linear-gradient(135deg,#d97706,#c2410c)] text-[#ffffff] border-[#9a3412] cursor-pointer active:scale-[0.99]'
                              : 'bg-[linear-gradient(135deg,#4f46e5,#6d28d9)] hover:bg-[linear-gradient(135deg,#4338ca,#5b21b6)] text-[#ffffff] border-[#3730a3] cursor-pointer active:scale-[0.99]'
                            : isObserversTab
                              ? 'bg-[rgba(245,158,11,0.55)] text-[#ffffff] border-[rgba(180,83,9,0.3)] cursor-not-allowed'
                              : 'bg-[rgba(79,70,229,0.55)] text-[#ffffff] border-[rgba(55,48,163,0.3)] cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-5 h-5" strokeWidth={2.5} />
                        <span>
                          {isObserversTab ? 'اضافة لقائمة الملاحظين' : 'اضافة لقائمة المراقبين'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Left Card: Staff List Grid */}
                  <div
                    className={`lg:col-span-8 bg-[#ffffff] border-2 rounded-2xl overflow-hidden shadow-md flex flex-col min-h-[380px] ${
                      isObserversTab ? 'border-[#0f766e]' : 'border-[#0369a1]'
                    }`}
                  >
                    <div
                      className={`px-5 py-3 border-b-2 flex items-center justify-center shrink-0 ${
                        isObserversTab
                          ? 'bg-[linear-gradient(135deg,#ccfbf1,#99f6e4)] border-[#14b8a6]'
                          : 'bg-[linear-gradient(135deg,#e0f2fe,#bae6fd)] border-[#0ea5e9]'
                      }`}
                    >
                      <h3
                        className={`text-lg font-black text-center tabular-nums ${
                          isObserversTab ? 'text-[#115e59]' : 'text-[#0c4a6e]'
                        }`}
                      >
                        {isObserversTab
                          ? `قائمة الملاحظين ( ${currentList.length} )`
                          : `قائمة المراقبين ( ${currentList.length} )`}
                      </h3>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col">
                      {currentList.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 border-2 border-dashed border-[#cbd5e1] rounded-xl bg-[#f8fafc]">
                          <Users
                            className={`w-10 h-10 mb-2 ${
                              isObserversTab ? 'text-[#f59e0b]' : 'text-[#4f46e5]'
                            }`}
                          />
                          <p className="text-sm font-bold text-[#475569]">
                            {isObserversTab
                              ? 'لا توجد أسماء في قائمة الملاحظين حالياً'
                              : 'لا توجد أسماء في قائمة المراقبين حالياً'}
                          </p>
                          <p className="text-xs text-[#64748b] mt-1">
                            أضف الأسماء من الصندوق المجاور ليتم إدراجها هنا فوراً
                          </p>
                        </div>
                      ) : (
                        <div className="flex-1 max-h-[420px] overflow-y-auto custom-scrollbar pl-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                            {currentList.map((member, index) => (
                              <div
                                key={member.id}
                                className={`flex items-center justify-between gap-2 border-[1.5px] rounded-xl px-3 py-2 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.06)] ${
                                  isObserversTab
                                    ? 'bg-[#fffdf7] hover:bg-[#fef3c7] border-[#fcd34d] hover:border-[#d97706]'
                                    : 'bg-[#f8faff] hover:bg-[#e0e7ff] border-[#a5b4fc] hover:border-[#4f46e5]'
                                }`}
                              >
                                <span
                                  title={member.name}
                                  className="text-xs sm:text-sm font-bold text-[#0f172a] truncate flex-1 text-right tabular-nums"
                                >
                                  <span
                                    className={`font-black ${
                                      isObserversTab ? 'text-[#b45309]' : 'text-[#4338ca]'
                                    }`}
                                  >
                                    {index + 1}.
                                  </span>{' '}
                                  {member.name}
                                </span>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMember(member.id)}
                                    title="حذف"
                                    aria-label={`حذف ${member.name}`}
                                    className="p-1.5 rounded-lg bg-[#fef2f2] text-[#dc2626] hover:bg-[#fee2e2] hover:text-[#b91c1c] transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(member)}
                                    title="تعديل"
                                    aria-label={`تعديل ${member.name}`}
                                    className="p-1.5 rounded-lg bg-[#eff6ff] text-[#2563eb] hover:bg-[#dbeafe] hover:text-[#1d4ed8] transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Footer with Centered Red X Close Button */}
              <div className="relative bg-[#1b1e2b] border-t-2 border-[#0f172a] px-5 py-3 flex flex-col items-center justify-center shrink-0">
                <div className="w-full max-w-md h-[2px] bg-[#334155] rounded-full overflow-hidden mb-2.5">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#f43f5e,#fbbf24,#f43f5e,transparent)] bg-[length:200%_auto] animate-shine"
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

          {/* Edit Member Sub-Modal (Richly Colored) */}
          <AnimatePresence>
            {editingTarget && (
              <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" dir="rtl">
                <motion.div
                  {...FAST_BACKDROP_FADE}
                  className="absolute inset-0 bg-[rgba(15,23,42,0.65)] backdrop-blur-sm"
                  onClick={() => setEditingTarget(null)}
                />
                <motion.div
                  {...FAST_MODAL_FLIP}
                  className="relative w-full max-w-md bg-[#ffffff] rounded-2xl border-2 border-[#0f172a] shadow-2xl z-10 overflow-hidden"
                >
                  {/* Colored Header */}
                  <div
                    className={`px-5 py-3.5 border-b-2 flex items-center justify-center gap-2.5 ${
                      isEditingObserver
                        ? 'bg-[linear-gradient(135deg,#d97706,#ea580c)] border-[#9a3412]'
                        : 'bg-[linear-gradient(135deg,#4f46e5,#6d28d9)] border-[#3730a3]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.2)] text-[#ffffff] flex items-center justify-center border border-[rgba(255,255,255,0.3)] shrink-0">
                      <Pencil className="w-4 h-4" />
                    </div>
                    <h4 className="text-base sm:text-lg font-black text-[#ffffff]">
                      {isEditingObserver ? 'تعديل بيانات الملاحظ' : 'تعديل بيانات المراقب'}
                    </h4>
                  </div>

                  {/* Tinted Body */}
                  <div
                    className={`p-5 flex flex-col gap-4 ${
                      isEditingObserver
                        ? 'bg-[linear-gradient(180deg,#fffdf7_0%,#fef9ec_100%)]'
                        : 'bg-[linear-gradient(180deg,#f8faff_0%,#eef2ff_100%)]'
                    }`}
                  >
                    <div className="flex flex-col gap-1.5">
                      <label
                        className={`text-sm font-black ${
                          isEditingObserver ? 'text-[#92400e]' : 'text-[#312e81]'
                        }`}
                      >
                        {isEditingObserver ? 'اسم الملاحظ' : 'اسم المراقب'}
                      </label>
                      <input
                        type="text"
                        value={editingTarget.name}
                        onChange={(e) =>
                          setEditingTarget((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEdit();
                          }
                        }}
                        className={`w-full bg-[#ffffff] border-[1.5px] rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-bold text-[#0f172a] focus:outline-none focus:ring-2 ${
                          isEditingObserver
                            ? 'border-[#f59e0b] focus:ring-[#d97706]'
                            : 'border-[#6366f1] focus:ring-[#4f46e5]'
                        }`}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label
                        className={`text-sm font-black ${
                          isEditingObserver ? 'text-[#92400e]' : 'text-[#312e81]'
                        }`}
                      >
                        أيام العمل ( إلغاء التحديد يعني عدم التواجد )
                      </label>
                      <div
                        className={`rounded-xl border-[1.5px] bg-[#ffffff] p-3.5 grid grid-cols-2 gap-x-4 gap-y-2 shadow-sm ${
                          isEditingObserver ? 'border-[#fcd34d]' : 'border-[#c7d2fe]'
                        }`}
                      >
                        {SAQIA_WORK_DAYS.map((day) => {
                          const isChecked = editingTarget.workDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => handleToggleWorkDay(day)}
                              className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-right transition-colors cursor-pointer select-none ${
                                isChecked
                                  ? 'bg-[#eff6ff] border-[#93c5fd] text-[#1e3a8a]'
                                  : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b] hover:bg-[#f1f5f9]'
                              }`}
                            >
                              <span className="text-sm font-bold">{day}</span>
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                  isChecked
                                    ? 'bg-[#2563eb] border-[#1d4ed8] text-[#ffffff]'
                                    : 'bg-[#ffffff] border-[#94a3b8]'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label
                        className={`text-sm font-black ${
                          isEditingObserver ? 'text-[#92400e]' : 'text-[#312e81]'
                        }`}
                      >
                        اللجان الممنوع توزيعه للعمل بها
                      </label>
                      <div
                        className={`rounded-xl border-[1.5px] bg-[#ffffff] p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-2 shadow-sm max-h-44 overflow-y-auto custom-scrollbar ${
                          isEditingObserver ? 'border-[#fcd34d]' : 'border-[#c7d2fe]'
                        }`}
                      >
                        {(() => {
                          const resolvedBucketKey = saqiaBucketKey || (() => {
                            try {
                              const raw = localStorage.getItem('smart_control_school_data');
                              if (raw) {
                                const parsed = JSON.parse(raw);
                                const stagePart = parsed.stage || 'default';
                                const sysPart = parsed.systemType && parsed.systemType !== 'regular' ? `_${parsed.systemType}` : '';
                                return `${stagePart}${sysPart}`;
                              }
                            } catch {
                              // ignore
                            }
                            return 'default';
                          })();

                          let maxComms = 10;
                          try {
                            const byStageRaw = localStorage.getItem('smart_control_saqia_committees_by_stage_v1');
                            if (byStageRaw) {
                              const parsed = JSON.parse(byStageRaw);
                              if (parsed && Array.isArray(parsed[resolvedBucketKey]) && parsed[resolvedBucketKey].length > 0) {
                                maxComms = Math.max(maxComms, parsed[resolvedBucketKey].length);
                              }
                            }
                            if (!resolvedBucketKey.includes('__saqia_')) {
                              const legacyRaw = localStorage.getItem('smart_control_saqia_committees_v1');
                              if (legacyRaw) {
                                const parsed = JSON.parse(legacyRaw);
                                if (Array.isArray(parsed) && parsed.length > 0) {
                                  maxComms = Math.max(maxComms, parsed.length);
                                }
                              }
                            }
                          } catch {
                            // ignore
                          }

                          const committeeOptions = Array.from({ length: maxComms }, (_, idx) => `لجنة ${idx + 1}`);

                          return committeeOptions.map((commName) => {
                            const isChecked = editingTarget.prohibitedCommittees.includes(commName);
                            return (
                              <button
                                key={commName}
                                type="button"
                                onClick={() => {
                                  setEditingTarget((prev) => {
                                    if (!prev) return prev;
                                    const exists = prev.prohibitedCommittees.includes(commName);
                                    const nextList = exists
                                      ? prev.prohibitedCommittees.filter((c) => c !== commName)
                                      : [...prev.prohibitedCommittees, commName];
                                    return { ...prev, prohibitedCommittees: nextList };
                                  });
                                }}
                                className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-right transition-colors cursor-pointer select-none ${
                                  isChecked
                                    ? 'bg-[#fef2f2] border-[#fca5a5] text-[#991b1b]'
                                    : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b] hover:bg-[#f1f5f9]'
                                }`}
                              >
                                <span className="text-xs sm:text-sm font-bold truncate">{commName}</span>
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                    isChecked
                                      ? 'bg-[#dc2626] border-[#b91c1c] text-[#ffffff]'
                                      : 'bg-[#ffffff] border-[#94a3b8]'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                                </span>
                              </button>
                            );
                          });
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingTarget(null)}
                        className="px-5 py-2.5 rounded-xl bg-[#fef2f2] hover:bg-[#fee2e2] text-[#b91c1c] font-black text-sm border-[1.5px] border-[#ef4444] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        disabled={!editingTarget.name.trim()}
                        className={`px-6 py-2.5 rounded-xl font-black text-sm border shadow-sm transition-colors whitespace-nowrap ${
                          editingTarget.name.trim()
                            ? 'bg-[linear-gradient(135deg,#059669,#10b981)] hover:bg-[linear-gradient(135deg,#047857,#059669)] text-[#ffffff] border-[#065f46] cursor-pointer'
                            : 'bg-[rgba(5,150,105,0.55)] text-[#ffffff] border-[rgba(6,95,70,0.3)] cursor-not-allowed'
                        }`}
                      >
                        حفظ التعديلات
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
};
