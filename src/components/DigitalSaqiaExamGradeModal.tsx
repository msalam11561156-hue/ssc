import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, X } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { Language, SchoolData } from '../types';
import {
  getDefaultGradesForStage,
  getGradeExamScheduleCount,
  getStageDisplayLabel,
} from '../utils/saqiaCommitteeSync';
import { BrandHeader } from './BrandHeader';
import { ScrollFadeContainer } from './ScrollFadeContainer';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';

interface DigitalSaqiaExamGradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolData: SchoolData;
  lang?: Language;
  allowedGradeKeys?: string[];
  saqiaName?: string;
  onSelectGrade: (gradeKey: string) => void;
}

export const DigitalSaqiaExamGradeModal: React.FC<DigitalSaqiaExamGradeModalProps> = ({
  isOpen,
  onClose,
  schoolData,
  lang = 'ar' as Language,
  allowedGradeKeys,
  saqiaName,
  onSelectGrade,
}) => {
  if (!isOpen) return null;

  const stageLabel = getStageDisplayLabel(schoolData.stage, schoolData.educationType, lang);
  const allGrades = getDefaultGradesForStage(schoolData, lang);
  const grades =
    Array.isArray(allowedGradeKeys) && allowedGradeKeys.length > 0
      ? allGrades.filter((g) => allowedGradeKeys.includes(g.gradeKey))
      : allGrades;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
        <motion.div
          {...FAST_BACKDROP_FADE}
          className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          {...FAST_MODAL_FLIP}
          className="relative w-full max-w-2xl rounded-[26px] p-[4px] shadow-2xl z-10 overflow-hidden"
        >
          <div className="absolute inset-[-100%] animate-[spin_8s_linear_infinite] bg-[conic-gradient(from_0deg,rgba(255,255,255,0.2)_0_25%,#ffffff_45%,#ffffff_55%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] pointer-events-none" />
          <div className="relative z-10 w-full bg-[#1b1e2b] rounded-[22px] overflow-hidden border border-black/60">
            <ScrollFadeContainer className="p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
              <BrandHeader variant="gold" hideLine />

              <div className="flex flex-col items-center gap-3 w-full">
                <h3 className="text-base sm:text-lg font-black text-white text-center">
                  {stageLabel} - اختر الصف الدراسي
                </h3>
                <SaqiaStageSemesterBanner
                  schoolData={schoolData}
                  lang={lang}
                  className="mt-1.5 rounded-xl border-x border-[#92400e]/80"
                />
                {saqiaName && (
                  <p className="text-xs font-black text-amber-300 text-center">
                    {saqiaName}
                  </p>
                )}
                <div className="w-full h-[2px] bg-slate-700/80 rounded-full overflow-hidden mt-1">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#03a9f4,#fbbf24,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '4s' }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {grades.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700 text-center text-sm font-bold text-slate-300">
                    لا توجد صفوف دراسية مستهدفة في هذه الساقية حالياً.
                  </div>
                ) : (
                  grades.map((g) => {
                    const scheduleCount = getGradeExamScheduleCount(g.gradeKey, schoolData);
                    return (
                      <button
                        key={g.gradeKey}
                        type="button"
                        onClick={() => {
                          onSelectGrade(g.gradeKey);
                        }}
                        className="w-full flex items-center justify-between px-5 py-3.5 bg-[#0f172a] hover:bg-[#1e293b] border-2 border-slate-700 hover:border-[#03a9f4] rounded-2xl text-white font-black text-base sm:text-lg transition-all duration-200 cursor-pointer shadow-md group"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-3 h-3 rounded-full bg-[#03a9f4] group-hover:scale-125 transition-transform" />
                          <span>{g.displayName}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                              scheduleCount > 0
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {scheduleCount > 0 ? `${scheduleCount} مادة` : 'بدون جدول'}
                          </span>
                          <Calendar className="w-5 h-5 text-slate-400 group-hover:text-[#03a9f4] transition-colors" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="relative pt-4 flex justify-center w-full shrink-0">
                <div className="absolute top-0 left-0 w-full h-[2px] bg-slate-700/70 overflow-hidden rounded-full">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#f43f5e,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '3s' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-[#ef4444] hover:bg-[#dc2626] text-white rounded-full p-3.5 shadow-lg border-2 border-black/40 transition-transform hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer"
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
