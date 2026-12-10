import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { Language, SchoolData, StudentData } from '../types';
import {
  cleanupSaqiaScopedStorage,
  DigitalSaqiaInstance,
  getDefaultGradesForStage,
  getExcludedGradesFromOtherSaqias,
  getStageBaseBucketKey,
  loadAllDigitalSaqias,
  loadDigitalSaqiasForStage,
  saveAllDigitalSaqias,
  StageDefaultGradeOption,
} from '../utils/saqiaCommitteeSync';
import { BrandHeader } from './BrandHeader';
import { ScrollFadeContainer } from './ScrollFadeContainer';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';
import { requireSystemAdminPassword } from '../utils/systemAdminPassword';

interface DigitalSaqiaSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolData: SchoolData;
  studentsDataByStage: Record<string, StudentData[]>;
  lang?: Language;
  onSelectSaqia: (saqia: DigitalSaqiaInstance) => void;
}

const RotatingSaqiaIcon: React.FC = () => (
  <div className="relative flex flex-col items-center justify-center w-8 h-8" aria-hidden="true">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-7 h-7 animate-[spin_6s_linear_infinite]"
    >
      <circle cx="12" cy="12" r="7.2" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <line x1="12" y1="4.8" x2="12" y2="19.2" />
      <line x1="4.8" y1="12" x2="19.2" y2="12" />
      <line x1="6.9" y1="6.9" x2="17.1" y2="17.1" />
      <line x1="17.1" y1="6.9" x2="6.9" y2="17.1" />
      <rect x="10.9" y="2.2" width="2.2" height="2.2" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="10.9" y="19.6" width="2.2" height="2.2" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="2.2" y="10.9" width="2.2" height="2.2" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="19.6" y="10.9" width="2.2" height="2.2" rx="0.5" fill="currentColor" stroke="none" />
      <circle cx="5.7" cy="5.7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="18.3" cy="5.7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5.7" cy="18.3" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="18.3" cy="18.3" r="1.2" fill="currentColor" stroke="none" />
    </svg>
    <svg
      viewBox="0 0 24 6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      className="w-7 h-2 -mt-0.5 text-sky-300"
    >
      <path d="M2 3.5c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.8 0 4.4-1.8 6.6 0" />
    </svg>
  </div>
);

export const DigitalSaqiaSelectorModal: React.FC<DigitalSaqiaSelectorModalProps> = ({
  isOpen,
  onClose,
  schoolData,
  studentsDataByStage,
  lang = 'ar' as Language,
  onSelectSaqia,
}) => {
  const stageBucketKey = getStageBaseBucketKey(schoolData);

  const allStageGrades: StageDefaultGradeOption[] = useMemo(
    () => getDefaultGradesForStage(schoolData, lang),
    [schoolData, lang]
  );

  const [stageSaqias, setStageSaqias] = useState<DigitalSaqiaInstance[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingSaqiaId, setEditingSaqiaId] = useState<string | null>(null);
  const [saqiaNameInput, setSaqiaNameInput] = useState('');
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const refreshSaqias = () => {
    const loaded = loadDigitalSaqiasForStage(schoolData);
    setStageSaqias(loaded);
    return loaded;
  };

  useEffect(() => {
    if (!isOpen) return;
    const loaded = refreshSaqias();
    setConfirmDeleteId(null);
    setFormError(null);
    setEditingSaqiaId(null);
    setSaqiaNameInput('');
    setSelectedGrades([]);
    setMode(loaded.length === 0 ? 'create' : 'list');
  }, [isOpen, stageBucketKey]);

  const excludedGradesMap = useMemo(() => {
    if (!isOpen) return new Map<string, string>();
    return getExcludedGradesFromOtherSaqias(
      schoolData,
      mode === 'edit' && editingSaqiaId ? editingSaqiaId : undefined
    );
  }, [isOpen, schoolData, stageSaqias, mode, editingSaqiaId]);

  const availableGrades = useMemo(
    () => allStageGrades.filter((g) => !excludedGradesMap.has(g.gradeKey)),
    [allStageGrades, excludedGradesMap]
  );

  const excludedGradesList = useMemo(
    () =>
      allStageGrades
        .filter((g) => excludedGradesMap.has(g.gradeKey))
        .map((g) => ({
          ...g,
          ownerSaqiaName: excludedGradesMap.get(g.gradeKey) || '',
        })),
    [allStageGrades, excludedGradesMap]
  );

  const gradeDisplayMap = useMemo(() => {
    const map = new Map<string, string>();
    allStageGrades.forEach((g) => map.set(g.gradeKey, g.displayName));
    return map;
  }, [allStageGrades]);

  const handleOpenCreateForm = () => {
    setMode('create');
    setEditingSaqiaId(null);
    setSaqiaNameInput('');
    setSelectedGrades([]);
    setFormError(null);
    setConfirmDeleteId(null);
  };

  const handleOpenEditForm = (saqia: DigitalSaqiaInstance) => {
    setMode('edit');
    setEditingSaqiaId(saqia.id);
    setSaqiaNameInput(saqia.name);
    setSelectedGrades([...saqia.targetGrades]);
    setFormError(null);
    setConfirmDeleteId(null);
  };

  const handleToggleGrade = (gradeKey: string) => {
    setFormError(null);
    setSelectedGrades((prev) =>
      prev.includes(gradeKey) ? prev.filter((k) => k !== gradeKey) : [...prev, gradeKey]
    );
  };

  const handleToggleSelectAllAvailable = () => {
    setFormError(null);
    const availableKeys = availableGrades.map((g) => g.gradeKey);
    const allSelected =
      availableKeys.length > 0 && availableKeys.every((k) => selectedGrades.includes(k));
    setSelectedGrades(allSelected ? [] : availableKeys);
  };

  const handleDeleteSaqia = (saqiaId: string) => {
    const all = loadAllDigitalSaqias();
    const updated = all.filter((s) => s.id !== saqiaId);
    saveAllDigitalSaqias(updated);
    cleanupSaqiaScopedStorage(stageBucketKey, saqiaId);
    const remaining = refreshSaqias();
    setConfirmDeleteId(null);
    if (remaining.length === 0) {
      handleOpenCreateForm();
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = saqiaNameInput.trim();
    if (!trimmedName) {
      setFormError('يرجى إدخال اسم الساقية الرقمية أولاً.');
      return;
    }

    const duplicateName = stageSaqias.some(
      (s) =>
        s.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        (mode !== 'edit' || s.id !== editingSaqiaId)
    );
    if (duplicateName) {
      setFormError('يوجد ساقية رقمية بنفس هذا الاسم بالفعل، يرجى اختيار اسم مختلف.');
      return;
    }

    const validSelectedGrades = selectedGrades.filter((k) => !excludedGradesMap.has(k));
    if (validSelectedGrades.length === 0) {
      setFormError('يرجى اختيار صف دراسي واحد على الأقل من الصفوف المستهدفة.');
      return;
    }

    // Order selected grades according to stage order
    const orderedGrades = allStageGrades
      .map((g) => g.gradeKey)
      .filter((k) => validSelectedGrades.includes(k));
    const finalGrades = orderedGrades.length > 0 ? orderedGrades : validSelectedGrades;

    const all = loadAllDigitalSaqias();

    if (mode === 'edit' && editingSaqiaId) {
      let editedInstance: DigitalSaqiaInstance | null = null;
      const updatedAll = all.map((s) => {
        if (s.id !== editingSaqiaId) return s;
        editedInstance = {
          ...s,
          name: trimmedName,
          targetGrades: finalGrades,
        };
        return editedInstance;
      });
      saveAllDigitalSaqias(updatedAll);
      refreshSaqias();
      if (editedInstance) {
        onSelectSaqia(editedInstance);
      } else {
        setMode('list');
      }
      return;
    }

    const newSaqia: DigitalSaqiaInstance = {
      id: `saqia_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      stageBucketKey,
      targetGrades: finalGrades,
      createdAt: new Date().toISOString(),
    };

    saveAllDigitalSaqias([...all, newSaqia]);
    refreshSaqias();
    onSelectSaqia(newSaqia);
  };

  if (!isOpen) return null;

  const allAvailableSelected =
    availableGrades.length > 0 &&
    availableGrades.every((g) => selectedGrades.includes(g.gradeKey));

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" dir="rtl">
        <motion.div
          {...FAST_BACKDROP_FADE}
          className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          {...FAST_MODAL_FLIP}
          className="relative w-full max-w-5xl rounded-[34px] p-[4px] shadow-2xl z-10 overflow-hidden"
        >
          <div className="absolute inset-[-100%] animate-[spin_8s_linear_infinite] bg-[conic-gradient(from_0deg,rgba(255,255,255,0.2)_0_25%,#ffffff_45%,#ffffff_55%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] pointer-events-none" />
          <div className="relative z-10 w-full bg-[#1b1e2b] rounded-[30px] overflow-hidden border border-black/60">
            <ScrollFadeContainer className="p-5 sm:p-6 flex flex-col gap-3 max-h-[95vh] overflow-y-auto custom-scrollbar">
              <div className="scale-110 origin-center py-0.5 flex justify-center">
                <BrandHeader variant="gold" hideLine />
              </div>

              {/* Title */}
              <div className="flex flex-col items-center gap-3.5 w-full">
                <h3 className="text-[21px] sm:text-[27px] font-black text-white text-center leading-tight">
                  {mode === 'create'
                    ? 'إنشاء ساقية رقمية جديدة'
                    : mode === 'edit'
                    ? 'تعديل الساقية الرقمية'
                    : 'توزيع الملاحظين والمراقبين - الساقية الرقمية'}
                </h3>
                {!(stageSaqias.length > 0 && (mode === 'create' || mode === 'edit')) && (
                  <SaqiaStageSemesterBanner
                    schoolData={schoolData}
                    lang={lang}
                    className="mt-[7px] rounded-xl border-x border-[#92400e]/80"
                  />
                )}
                <div className="w-full h-[2px] bg-slate-700/80 rounded-full overflow-hidden">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#fbbf24,#ec4899,#03a9f4,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '4s' }}
                  />
                </div>
              </div>

              {/* MODE 1: LIST OF EXISTING SAQIAS */}
              {mode === 'list' && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="text-[14.5px] sm:text-[18px] font-black text-slate-200">
                      السواقى الرقمية المُنشأة ( {stageSaqias.length} )
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenCreateForm}
                      disabled={availableGrades.length === 0}
                      className={`px-5 py-2 rounded-2xl font-black text-[12.5px] sm:text-[14.5px] inline-flex items-center gap-1.5 border transition-all shrink-0 ${
                        availableGrades.length > 0
                          ? 'bg-gradient-to-r from-[#ec4899] to-[#db2777] hover:from-[#db2777] hover:to-[#be185d] text-white border-white/35 shadow-md cursor-pointer active:scale-95'
                          : 'bg-slate-800 text-slate-500 border-white/20 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.75} />
                      <span>إنشاء ساقية رقمية جديدة</span>
                    </button>
                  </div>

                  {availableGrades.length === 0 && stageSaqias.length > 0 && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 min-h-[46px] px-4 py-3 flex items-center justify-center gap-2 text-amber-200 text-[13px] sm:text-[14.5px] font-bold leading-snug text-center">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        تم توزيع جميع الصفوف الدراسية لهذه المرحلة على السواقى الحالية
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-2.5">
                    {stageSaqias.map((saqia) => {
                      const isConfirmingDelete = confirmDeleteId === saqia.id;
                      return (
                        <div
                          key={saqia.id}
                          className="rounded-2xl bg-[#111624] border-2 border-slate-700/90 hover:border-pink-500/70 p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-lg transition-colors"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-pink-500/20 border border-white/30 text-pink-300 flex items-center justify-center shrink-0 overflow-hidden">
                                <RotatingSaqiaIcon />
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-[16px] sm:text-[21.5px] font-black text-white leading-snug">
                                  <span>{saqia.name}</span>{' '}
                                  <span className="text-[9.5px] sm:text-[11px] font-bold text-slate-400">
                                    - تتضمن أعمال اللجان للصفوف التالية :
                                  </span>
                                </h4>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isConfirmingDelete ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSaqia(saqia.id)}
                                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-[12.5px] sm:text-[14.5px] border border-white/30 cursor-pointer transition-colors"
                                  >
                                    تأكيد الحذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-[12.5px] sm:text-[14.5px] border border-white/30 cursor-pointer transition-colors"
                                  >
                                    إلغاء
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditForm(saqia)}
                                    title="تعديل الساقية"
                                    aria-label={`تعديل ${saqia.name}`}
                                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-white/30 transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const authorized = await requireSystemAdminPassword({
                                        description: `يرجى إدخال كلمة مرور مدير النظام لحذف الساقية (${saqia.name}).`,
                                      });
                                      if (!authorized) return;
                                      setConfirmDeleteId(saqia.id);
                                    }}
                                    title="حذف الساقية"
                                    aria-label={`حذف ${saqia.name}`}
                                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-950/70 text-red-400 border border-white/30 hover:border-red-400/60 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSelectSaqia(saqia)}
                                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white font-black text-[14.5px] sm:text-[16px] inline-flex items-center gap-1.5 border border-white/35 shadow-md transition-all cursor-pointer active:scale-95"
                                  >
                                    <FolderOpen className="w-4 h-4" />
                                    <span>فتح الساقية</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Target Grades Chips */}
                          <div className="flex flex-wrap gap-2">
                            {saqia.targetGrades.map((gk) => {
                              const label = gradeDisplayMap.get(gk) || gk;
                              return (
                                <span
                                  key={gk}
                                  className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-950/80 border border-white/30 text-indigo-200 text-[12.5px] sm:text-[14.5px] font-bold"
                                >
                                  <span>{label}</span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MODE 2: CREATE / EDIT SAQIA FORM */}
              {(mode === 'create' || mode === 'edit') && (
                <form onSubmit={handleSubmitForm} className="flex flex-col gap-3.5">
                  {stageSaqias.length > 0 && (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('list');
                          setEditingSaqiaId(null);
                          setFormError(null);
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 h-[48px] sm:h-[54px] rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:from-[#0369a1] hover:to-[#1d4ed8] text-white text-[13.5px] sm:text-[15.5px] font-black border border-white/35 shadow-lg transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                      >
                        <ArrowRight className="w-4 h-4 shrink-0" />
                        <span>العودة لقائمة السواقى ( {stageSaqias.length} )</span>
                      </button>
                      <div className="flex-1 min-w-[220px]">
                        <SaqiaStageSemesterBanner
                          schoolData={schoolData}
                          lang={lang}
                          className="rounded-xl border-x border-[#92400e]/80"
                        />
                      </div>
                    </div>
                  )}

                  {/* 1. Saqia Name Input */}
                  <div className="flex flex-col gap-2 bg-[#111624] border border-slate-700/80 rounded-2xl p-4 sm:p-5">
                    <label
                      htmlFor="saqia-name-input"
                      className="text-[14.5px] sm:text-[16px] font-black text-amber-300 flex items-center gap-2"
                    >
                      <span>1. تسمية الساقية الرقمية</span>
                    </label>
                    <input
                      id="saqia-name-input"
                      type="text"
                      value={saqiaNameInput}
                      onChange={(e) => {
                        setFormError(null);
                        setSaqiaNameInput(e.target.value);
                      }}
                      placeholder="مثال : الساقية الأولى - الصفوف العليا"
                      autoFocus
                      className="w-full h-12 px-4 rounded-xl bg-[#0b0f1a] border-2 border-slate-600 focus:border-pink-500 text-white placeholder:text-slate-500 font-bold text-[14.5px] sm:text-[16px] focus:outline-none transition-colors"
                    />
                  </div>

                  {/* 2. Target Academic Grades */}
                  <div className="flex flex-col gap-3 bg-[#111624] border border-slate-700/80 rounded-2xl p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[14.5px] sm:text-[16px] font-black text-sky-300">
                        <span>2. الصفوف الدراسية المستهدفة</span>
                      </label>
                      {availableGrades.length > 1 && (
                        <button
                          type="button"
                          onClick={handleToggleSelectAllAvailable}
                          className={`inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl font-black text-[13.5px] sm:text-[15px] text-white border border-white/35 shadow-md transition-all cursor-pointer active:scale-95 ${
                            allAvailableSelected
                              ? 'bg-gradient-to-r from-[#d97706] to-[#ea580c] hover:from-[#b45309] hover:to-[#c2410c]'
                              : 'bg-gradient-to-r from-[#059669] to-[#0d9488] hover:from-[#047857] hover:to-[#0f766e]'
                          }`}
                        >
                          {allAvailableSelected ? 'إلغاء تحديد الكل' : 'تحديد كل المتاح'}
                        </button>
                      )}
                    </div>

                    {availableGrades.length === 0 ? (
                      <div className="rounded-xl bg-rose-950/40 border border-rose-500/40 p-4 text-center text-[12.5px] sm:text-[14.5px] font-bold text-rose-200">
                        لا توجد صفوف دراسية متاحة حالياً؛ جميع صفوف هذه المرحلة تم اختيارها في سواقى رقمية سابقة.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {availableGrades.map((grade) => {
                          const isChecked = selectedGrades.includes(grade.gradeKey);
                          return (
                            <button
                              key={grade.gradeKey}
                              type="button"
                              onClick={() => handleToggleGrade(grade.gradeKey)}
                              className={`flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl border-2 text-right transition-all cursor-pointer select-none ${
                                isChecked
                                  ? 'bg-pink-600/20 border-pink-500 text-white shadow-md'
                                  : 'bg-[#0b0f1a] border-slate-700 hover:border-slate-500 text-slate-200'
                              }`}
                            >
                              <span className="text-[14.5px] sm:text-[16px] font-black truncate">
                                {grade.displayName}
                              </span>

                              <span
                                className={`w-5 h-5 rounded-md flex items-center justify-center border-2 transition-colors shrink-0 ${
                                  isChecked
                                    ? 'bg-pink-500 border-pink-400 text-white'
                                    : 'bg-slate-900 border-slate-600'
                                }`}
                              >
                                {isChecked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Excluded Grades Info */}
                    {excludedGradesList.length > 0 && (
                      <div className="mt-0.5 rounded-xl bg-slate-900/90 border border-slate-700/80 p-3 flex items-center justify-center text-center">
                        <span className="text-[11px] sm:text-[12.5px] font-black text-amber-300">
                          الصفوف المستبعدة تلقائياً ( مختارة مسبقاً في سواقى أخرى )
                        </span>
                      </div>
                    )}
                  </div>

                  {formError && (
                    <div className="rounded-xl bg-rose-950/60 border border-rose-500/60 px-3.5 py-2.5 flex items-center gap-2 text-rose-200 text-[12.5px] sm:text-[14.5px] font-bold">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={availableGrades.length === 0}
                    className={`w-full py-3 px-6 rounded-2xl font-black text-[16px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xl transition-all ${
                      availableGrades.length > 0
                        ? 'bg-gradient-to-r from-[#ec4899] via-[#db2777] to-[#9333ea] hover:from-[#db2777] hover:to-[#7e22ce] text-white cursor-pointer active:scale-[0.99]'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-5 h-5" strokeWidth={2.75} />
                    <span>
                      {mode === 'edit'
                        ? 'حفظ التعديلات وفتح الساقية الرقمية'
                        : 'إنشاء وفتح الساقية الرقمية'}
                    </span>
                  </button>
                </form>
              )}

              {/* Bottom Red X Close Button */}
              <div className="relative pt-7 flex justify-center w-full shrink-0">
                <div className="absolute top-0 left-0 w-full h-[2px] bg-slate-700/70 overflow-hidden rounded-full">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#f43f5e,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '3s' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-[#ef4444] hover:bg-[#dc2626] text-white rounded-full p-3 shadow-lg border-2 border-black/40 transition-transform hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer"
                  title="إغلاق"
                  aria-label="إغلاق"
                >
                  <X className="w-7 h-7" strokeWidth={2.5} />
                </button>
              </div>
            </ScrollFadeContainer>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
