import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Check, Plus, Trash2 } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { applyEntityTerms } from '../i18n';
import { formatNumberDigits, NumberLang } from '../utils/numberLangHelper';
import { Language } from '../types';
import { requireSystemAdminPassword } from '../utils/systemAdminPassword';

export interface CommitteeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void;
  committeeModalSemester: 'first' | 'second';
  committeeSize: number | '';
  onCommitteeSizeChange: (val: number | '') => void;
  mergeLastCommittee: boolean;
  onMergeLastCommitteeChange: (val: boolean) => void;
  distMode: 'uniform' | 'custom';
  onDistModeChange: (val: 'uniform' | 'custom') => void;
  customCounts: (number | '')[];
  onCustomCountsChange: (val: (number | '')[]) => void;
  totalStudents: number;
  title?: string;
  stage?: string;
  selectedGrade?: string;
  lang?: Language;
  numberLang?: NumberLang;
  studentsPerCommitteeLabel?: string;
  startCommitteeNumber: number | '';
  onStartCommitteeNumberChange: (val: number | '') => void;
  startCommitteeNumberLabel?: string;
}

export const CommitteeSettingsModal: React.FC<CommitteeSettingsModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  committeeModalSemester,
  committeeSize,
  onCommitteeSizeChange,
  mergeLastCommittee,
  onMergeLastCommitteeChange,
  distMode,
  onDistModeChange,
  customCounts,
  onCustomCountsChange,
  totalStudents,
  title,
  stage,
  selectedGrade,
  lang = 'ar' as Language,
  numberLang = 'ar' as NumberLang,
  studentsPerCommitteeLabel,
  startCommitteeNumber,
  onStartCommitteeNumberChange,
  startCommitteeNumberLabel,
}) => {
  const isFirstSemModal = committeeModalSemester === 'first';
  const semName = isFirstSemModal ? 'الفصل الدراسي الأول' : 'الفصل الدراسي الثانى';

  let modalSubtitle = title || '';
  if (/الفصل\s+الدراس[يى]\s+(الأول|الثان[يى])/i.test(modalSubtitle)) {
    modalSubtitle = modalSubtitle.replace(/الفصل\s+الدراس[يى]\s+(الأول|الثان[يى])/g, semName);
  } else {
    modalSubtitle = `${stage ? `${stage} - ` : ''}${selectedGrade ? `${selectedGrade} - ` : ''}${semName} - 2026 - 2027`;
  }

  const buildUniformCustomTemplate = (): number[] => {
    const perComm = typeof committeeSize === 'number' && committeeSize >= 1 ? committeeSize : 20;
    if (totalStudents === 0) return [perComm];
    const fullComms = Math.floor(totalStudents / perComm);
    const rem = totalStudents % perComm;
    const list: number[] = [];
    for (let i = 0; i < fullComms; i++) list.push(perComm);
    if (rem > 0) {
      if (mergeLastCommittee && list.length > 0) {
        list[list.length - 1] += rem;
      } else {
        list.push(rem);
      }
    }
    return list.length > 0 ? list : [totalStudents];
  };

  const effectiveStartNum =
    typeof startCommitteeNumber === 'number' && startCommitteeNumber >= 1
      ? Math.floor(startCommitteeNumber)
      : 1;

  const getArabicCommitteeOrdinal = (idx: number): string => {
    const ordinals = [
      'الأولى',
      'الثانية',
      'الثالثة',
      'الرابعة',
      'الخامسة',
      'السادسة',
      'السابعة',
      'الثامنة',
      'التاسعة',
      'العاشرة',
      'الحادية عشرة',
      'الثانية عشرة',
      'الثالثة عشرة',
      'الرابعة عشرة',
      'الخامسة عشرة',
      'السادسة عشرة',
      'السابعة عشرة',
      'الثامنة عشرة',
      'التاسعة عشرة',
      'العشرون',
    ];
    const actualNum = effectiveStartNum + idx;
    if (effectiveStartNum === 1 && idx < ordinals.length) {
      return `اللجنة ${ordinals[idx]}`;
    }
    return `اللجنة ${formatNumberDigits(actualNum, numberLang)}`;
  };

  const allocatedSum = customCounts.reduce(
    (sum: number, val) => sum + (typeof val === 'number' && val >= 1 ? val : 0),
    0
  );
  const remainingStudents = totalStudents - allocatedSum;

  const countPerComm = typeof committeeSize === 'number' && committeeSize >= 1 ? committeeSize : 20;
  let committeesCount = 0;
  if (distMode === 'custom') {
    const validCustom = customCounts
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n >= 1);
    if (totalStudents === 0) {
      committeesCount = validCustom.length;
    } else if (validCustom.length > 0) {
      const customSum = validCustom.reduce((s, n) => s + n, 0);
      let acc = 0;
      let usedCommittees = 0;
      for (const c of validCustom) {
        if (acc < totalStudents) {
          usedCommittees++;
          acc += c;
        }
      }
      if (customSum < totalStudents) {
        usedCommittees += Math.ceil((totalStudents - customSum) / countPerComm);
      }
      committeesCount = usedCommittees;
    } else {
      committeesCount = Math.ceil(totalStudents / countPerComm);
    }
  } else {
    const fullComms = Math.floor(totalStudents / countPerComm);
    const hasIncLast = totalStudents > countPerComm && totalStudents % countPerComm !== 0;
    committeesCount =
      totalStudents === 0
        ? 0
        : mergeLastCommittee && hasIncLast
        ? fullComms
        : Math.ceil(totalStudents / countPerComm);
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          {...FAST_BACKDROP_FADE}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          onClick={onClose}
        >
          <motion.div
            {...FAST_MODAL_FLIP}
            className="relative w-full max-w-2xl max-h-[90vh] rounded-[24px] shadow-2xl overflow-hidden p-[4px] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-[-100%] animate-[spin_12s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0_30%,#ffffff_50%,#ffffff_70%,transparent_100%)] pointer-events-none" />

            <div className="relative z-10 flex flex-col w-full h-full max-h-[calc(90vh-8px)] rounded-[20px] overflow-hidden border-2 border-slate-900 bg-white">
              <div
                className={`shrink-0 bg-[length:200%_auto] animate-shine border-b-2 border-slate-900 p-5 flex flex-col items-center justify-center text-center gap-1.5 ${
                  isFirstSemModal
                    ? 'bg-[linear-gradient(to_right,#059669,#14b8a6,#0d9488,#059669)]'
                    : 'bg-[linear-gradient(to_right,#0284c7,#06b6d4,#0369a1,#0284c7)]'
                }`}
              >
                <h3 className="text-xl font-bold text-white">إعدادات اللجنة</h3>
                <p className="text-white/90 font-bold text-xs sm:text-sm leading-relaxed">
                  <span
                    style={
                      stage === 'secondary' || (title && title.includes('المرحلة الثانوية'))
                        ? { fontSize: '85%' }
                        : undefined
                    }
                    className="inline-block"
                  >
                    {formatNumberDigits(modalSubtitle, numberLang)}
                  </span>
                </p>
              </div>

              <div
                className={`flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col items-center gap-4 sm:gap-5 bg-[length:200%_auto] animate-shine ${
                  isFirstSemModal
                    ? 'bg-[linear-gradient(to_right,#ccfbf1,#d1fae5,#cffafe,#ccfbf1,#d1fae5)]'
                    : 'bg-[linear-gradient(to_right,#e0f2fe,#bae6fd,#e0f2fe,#bae6fd)]'
                }`}
              >
                {/* Mode Switcher: Uniform vs Custom per-committee */}
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white/80 backdrop-blur-sm p-2 rounded-2xl border border-black shadow-sm">
                  <button
                    type="button"
                    onClick={() => onDistModeChange('uniform')}
                    className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm border border-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      distMode === 'uniform'
                        ? isFirstSemModal
                          ? 'bg-emerald-600 text-white shadow-md ring-2 ring-black/15'
                          : 'bg-sky-600 text-white shadow-md ring-2 ring-black/15'
                        : 'bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>توزيع موحد ( عدد ثابت لكل لجنة )</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDistModeChange('custom');
                      if (customCounts.length === 0) {
                        onCustomCountsChange(buildUniformCustomTemplate());
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm border border-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      distMode === 'custom'
                        ? isFirstSemModal
                          ? 'bg-emerald-600 text-white shadow-md ring-2 ring-black/15'
                          : 'bg-sky-600 text-white shadow-md ring-2 ring-black/15'
                        : 'bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>تخصيص أعداد الطلاب فى اللجان</span>
                  </button>
                </div>

                {distMode === 'uniform' ? (
                  <>
                    <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="relative flex flex-col gap-2">
                        <label className="text-slate-800 font-bold text-center">
                          {studentsPerCommitteeLabel || 'عدد الطلاب فى اللجنة الواحدة'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={committeeSize}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              onCommitteeSizeChange('');
                            } else {
                              const num = parseInt(raw, 10);
                              if (!isNaN(num) && num >= 1) {
                                onCommitteeSizeChange(num);
                              }
                            }
                          }}
                          onBlur={() => {
                            if (committeeSize === '' || Number(committeeSize) < 1) {
                              onCommitteeSizeChange(20);
                            }
                          }}
                          className="w-full bg-white/80 backdrop-blur-sm border border-black p-4 rounded-xl text-center font-bold text-3xl text-slate-800 outline-none focus:ring-4 ring-emerald-500/40 focus:border-emerald-700 transition-all shadow-inner"
                          dir="ltr"
                        />
                      </div>

                      <div className="relative flex flex-col gap-2">
                        <label className="text-slate-800 font-bold text-center">
                          {startCommitteeNumberLabel || 'رقم بداية اللجان'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={startCommitteeNumber}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              onStartCommitteeNumberChange('');
                            } else {
                              const num = parseInt(raw, 10);
                              if (!isNaN(num) && num >= 1) {
                                onStartCommitteeNumberChange(num);
                              }
                            }
                          }}
                          onBlur={() => {
                            if (startCommitteeNumber === '' || Number(startCommitteeNumber) < 1) {
                              onStartCommitteeNumberChange(1);
                            }
                          }}
                          className="w-full bg-white/80 backdrop-blur-sm border border-black p-4 rounded-xl text-center font-bold text-3xl text-slate-800 outline-none focus:ring-4 ring-emerald-500/40 focus:border-emerald-700 transition-all shadow-inner"
                          dir="ltr"
                        />
                      </div>
                    </div>

                    <div className="w-full bg-white/85 backdrop-blur-sm border border-black rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-sm text-right">
                      <div className="text-center border-b border-slate-300 pb-2.5">
                        <p className="text-slate-900 font-black text-base sm:text-lg mb-1">
                          {applyEntityTerms('شرط تقديرى يخضع لإدارة أعمال الإمتحانات بالمدرسة')}
                        </p>
                        <p className="text-slate-700 font-bold text-[11px] sm:text-xs whitespace-nowrap leading-relaxed">
                          فى حالة عدم استيفاء عدد طلاب اللجنة الأخيرة الحد المسموح به من عدد الطلاب فى اللجنة الواحدة.
                        </p>
                      </div>

                      <label
                        onClick={() => onMergeLastCommitteeChange(true)}
                        className={`flex items-center gap-3 p-3 rounded-xl border border-black cursor-pointer transition-all select-none ${
                          mergeLastCommittee
                            ? isFirstSemModal
                              ? 'bg-emerald-50 text-emerald-950 shadow-sm ring-2 ring-emerald-500/30'
                              : 'bg-blue-50 text-blue-950 shadow-sm ring-2 ring-blue-500/30'
                            : 'bg-white/75 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={mergeLastCommittee}
                          onChange={() => onMergeLastCommitteeChange(true)}
                          className="w-5 h-5 accent-emerald-600 rounded cursor-pointer shrink-0"
                        />
                        <span className="font-bold text-xs sm:text-sm leading-snug">
                          إضافة طلاب اللجنة الأخيرة إلى اللجنة السابقة لها
                        </span>
                      </label>

                      <label
                        onClick={() => onMergeLastCommitteeChange(false)}
                        className={`flex items-center gap-3 p-3 rounded-xl border border-black cursor-pointer transition-all select-none ${
                          !mergeLastCommittee
                            ? isFirstSemModal
                              ? 'bg-emerald-50 text-emerald-950 shadow-sm ring-2 ring-emerald-500/30'
                              : 'bg-blue-50 text-blue-950 shadow-sm ring-2 ring-blue-500/30'
                            : 'bg-white/75 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={!mergeLastCommittee}
                          onChange={() => onMergeLastCommitteeChange(false)}
                          className="w-5 h-5 accent-emerald-600 rounded cursor-pointer shrink-0"
                        />
                        <span className="font-bold text-xs sm:text-sm leading-snug">
                          عدم إضافة طلاب اللجنة الأخيرة إلى اللجنة السابقة لها
                        </span>
                      </label>
                    </div>
                  </>
                ) : (
                  <div className="w-full bg-white/90 backdrop-blur-sm border border-black rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-sm">
                    {/* Start Committee Number Row */}
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-black bg-slate-50/90">
                      <label className="font-black text-sm text-slate-900">
                        {startCommitteeNumberLabel || 'رقم بداية اللجان'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={startCommitteeNumber}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            onStartCommitteeNumberChange('');
                          } else {
                            const num = parseInt(raw, 10);
                            if (!isNaN(num) && num >= 1) {
                              onStartCommitteeNumberChange(num);
                            }
                          }
                        }}
                        onBlur={() => {
                          if (startCommitteeNumber === '' || Number(startCommitteeNumber) < 1) {
                            onStartCommitteeNumberChange(1);
                          }
                        }}
                        className="w-28 h-10 bg-white border border-black rounded-xl text-center font-black text-lg text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                        dir="ltr"
                        aria-label={startCommitteeNumberLabel || 'رقم بداية اللجان'}
                      />
                    </div>

                    {/* Total / Allocated / Remaining Bar */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-100 border border-black">
                        <span className="block text-[11px] font-bold text-slate-500">إجمالى الطلاب</span>
                        <span className="block text-xl font-black text-slate-900 font-mono">
                          {formatNumberDigits(totalStudents, numberLang)}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-sky-50 border border-black">
                        <span className="block text-[11px] font-bold text-sky-700">الموزّع</span>
                        <span className="block text-xl font-black text-sky-900 font-mono">
                          {formatNumberDigits(allocatedSum, numberLang)}
                        </span>
                      </div>
                      <div
                        className={`p-2.5 rounded-xl border border-black ${
                          remainingStudents === 0
                            ? 'bg-emerald-50 text-emerald-900'
                            : remainingStudents > 0
                            ? 'bg-amber-50 text-amber-900'
                            : 'bg-rose-50 text-rose-900'
                        }`}
                      >
                        <span className="block text-[11px] font-bold">
                          {remainingStudents < 0 ? 'الزيادة' : 'المتبقى'}
                        </span>
                        <span className="block text-xl font-black font-mono">
                          {formatNumberDigits(Math.abs(remainingStudents), numberLang)}
                        </span>
                      </div>
                    </div>

                    {/* Custom Committee Rows */}
                    <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                      {customCounts.map((countVal, cIdx) => {
                        const normalizedList = customCounts.length > 0 ? customCounts : [20];
                        return (
                          <div
                            key={cIdx}
                            className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-black bg-slate-50/90 hover:bg-white transition-colors"
                          >
                            <span className="font-black text-sm text-slate-900 min-w-[115px]">
                              {getArabicCommitteeOrdinal(cIdx)}
                            </span>
                            <div className="flex items-center gap-2 flex-1 justify-end" dir="ltr">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  countVal === '' ? '' : formatNumberDigits(countVal, numberLang)
                                }
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const cleaned = e.target.value
                                    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                                    .replace(/[^0-9]/g, '');
                                  const updated = [...normalizedList];
                                  if (cleaned === '') {
                                    updated[cIdx] = '';
                                  } else {
                                    const parsed = parseInt(cleaned, 10);
                                    updated[cIdx] = Number.isNaN(parsed) ? '' : Math.max(1, parsed);
                                  }
                                  onCustomCountsChange(updated);
                                }}
                                placeholder="0"
                                className="w-24 h-10 bg-white border border-black rounded-xl text-center font-black text-lg text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                                aria-label={getArabicCommitteeOrdinal(cIdx)}
                              />
                              {normalizedList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const authorized = await requireSystemAdminPassword({
                                      description: 'يرجى إدخال كلمة مرور مدير النظام لحذف اللجنة.',
                                    });
                                    if (!authorized) return;
                                    onCustomCountsChange(
                                      normalizedList.filter((_, idx) => idx !== cIdx)
                                    );
                                  }}
                                  className="w-10 h-10 rounded-xl border border-black bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                  title="حذف اللجنة"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Actions: Add Committee & Auto-distribute */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal: number | '' =
                            remainingStudents > 0 ? remainingStudents : '';
                          onCustomCountsChange([...customCounts, nextVal]);
                        }}
                        className={`flex-1 py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm text-white border border-black shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                          isFirstSemModal
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-sky-600 hover:bg-sky-700'
                        }`}
                      >
                        <Plus className="w-4 h-4 stroke-[3]" />
                        <span>
                          {remainingStudents > 0
                            ? `إضافة لجنة (${formatNumberDigits(remainingStudents, numberLang)} متبقي)`
                            : 'إضافة لجنة جديدة'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCustomCountsChange(buildUniformCustomTemplate())}
                        className="py-2.5 px-3 rounded-xl font-black text-xs text-slate-800 bg-slate-100 hover:bg-slate-200 border border-black shadow-xs cursor-pointer transition-colors"
                      >
                        توزيع متساوٍ تلقائى
                      </button>
                    </div>

                    {/* Allocation Validation Message */}
                    {totalStudents > 0 && (
                      <div
                        className={`w-full px-3.5 py-2.5 min-h-[42px] flex items-center justify-center rounded-xl border border-black text-xs font-black text-center ${
                          remainingStudents === 0
                            ? 'bg-emerald-50 text-emerald-800'
                            : remainingStudents > 0
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        {remainingStudents === 0
                          ? `تم توزيع جميع الطلاب ( ${formatNumberDigits(totalStudents, numberLang)} ) على اللجان المخصصة بنجاح.`
                          : remainingStudents > 0
                          ? (() => {
                              const remStr = formatNumberDigits(remainingStudents, numberLang);
                              const mod100 = remainingStudents % 100;
                              if (remainingStudents === 1) {
                                return 'تبقّى طالب واحد لم يتم إدراجه فى اللجان المخصصة ( سيتم ترحيله للجنة إضافية تلقائياً ).';
                              }
                              if (remainingStudents === 2) {
                                return 'تبقّى طالبان لم يتم إدراجهما فى اللجان المخصصة ( سيتم ترحيلهما للجنة إضافية تلقائياً ).';
                              }
                              const studentWord = mod100 >= 3 && mod100 <= 10 ? 'طلاب' : 'طالب';
                              return `تبقّى ${remStr} ${studentWord} لم يتم إدراجهم فى اللجان المخصصة ( سيتم ترحيلهم للجنة إضافية تلقائياً ).`;
                            })()
                          : `مجموع أعداد الطلاب حاليا فى اللجان ( ${formatNumberDigits(allocatedSum, numberLang)} ) يتجاوز إجمالى عدد الطلاب ( ${formatNumberDigits(totalStudents, numberLang)} ) بمقدار ${formatNumberDigits(Math.abs(remainingStudents), numberLang)}.`}
                      </div>
                    )}
                  </div>
                )}

                <div className="w-full bg-white/85 backdrop-blur-sm border border-black rounded-2xl px-4 py-2.5 flex items-center justify-center gap-4 shadow-sm">
                  <div className="flex flex-col items-center text-center">
                    <span className="text-slate-800 font-black text-sm sm:text-base text-center">
                      عدد اللجان وفقا للإعدادات السابقة
                    </span>
                    {committeesCount > 0 && (
                      <span className="text-slate-600 font-bold text-xs mt-0.5">
                        {`ترقيم اللجان : من لجنة ${formatNumberDigits(effectiveStartNum, numberLang)} إلى لجنة ${formatNumberDigits(effectiveStartNum + committeesCount - 1, numberLang)}`}
                      </span>
                    )}
                  </div>
                  <div
                    className={`w-12 h-12 rounded-full border border-black shadow-md flex items-center justify-center text-white font-black text-2xl font-mono shrink-0 ${
                      isFirstSemModal
                        ? 'bg-[linear-gradient(135deg,#059669,#14b8a6,#0d9488)]'
                        : 'bg-[linear-gradient(135deg,#0284c7,#06b6d4,#0369a1)]'
                    }`}
                  >
                    {formatNumberDigits(committeesCount, numberLang)}
                  </div>
                </div>

                <div className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-amber-50/95 border border-black text-amber-900 shadow-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span className="font-black text-xs sm:text-sm text-center">
                    {`هذه الإعدادات مخصصة للصف الحالى فقط - ${isFirstSemModal ? 'الفصل الدراسى الأول' : 'الفصل الدراسى الثانى'}`}
                  </span>
                </div>
              </div>

              <div
                className={`shrink-0 bg-[length:200%_auto] animate-shine border-t-2 border-slate-900 p-4 flex justify-center items-center ${
                  isFirstSemModal
                    ? 'bg-[linear-gradient(to_right,#059669,#14b8a6,#0d9488,#059669)]'
                    : 'bg-[linear-gradient(to_right,#0284c7,#06b6d4,#0369a1,#0284c7)]'
                }`}
              >
                <button
                  type="button"
                  dir="rtl"
                  onClick={() => {
                    if (onConfirm) onConfirm();
                    onClose();
                  }}
                  className="min-w-[160px] px-8 py-3 rounded-xl font-black text-base text-slate-900 bg-white hover:bg-slate-100 transition-all border border-black shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>حسنا</span>
                  <Check className="w-5 h-5 text-emerald-600" strokeWidth={3} />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
