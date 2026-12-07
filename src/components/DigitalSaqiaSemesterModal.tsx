import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Calendar, CheckCircle2, Circle, Lock, X } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import { Language, SchoolData } from '../types';
import { BrandHeader } from './BrandHeader';
import { ScrollFadeContainer } from './ScrollFadeContainer';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';

interface DigitalSaqiaSemesterModalProps {
  isOpen: boolean;
  schoolData: SchoolData;
  lang?: Language;
  onContinue: (semester: 'first' | 'second') => void;
  onCancel: () => void;
}

export const DigitalSaqiaSemesterModal: React.FC<DigitalSaqiaSemesterModalProps> = ({
  isOpen,
  schoolData,
  lang = 'ar' as Language,
  onContinue,
  onCancel,
}) => {
  const [selectedSemester, setSelectedSemester] = useState<'first' | 'second'>(
    schoolData.semester === 'second' ? 'second' : 'first'
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedSemester(schoolData.semester === 'second' ? 'second' : 'first');
    }
  }, [isOpen, schoolData.semester]);

  if (!isOpen) return null;

  const previewSchoolData: SchoolData = {
    ...schoolData,
    semester: selectedSemester,
  };

  const options: Array<{
    id: 'first' | 'second' | 'retake';
    label: string;
    disabled?: boolean;
  }> = [
    { id: 'first', label: 'الفصل الدراسي الأول' },
    { id: 'second', label: 'الفصل الدراسي الثاني' },
    { id: 'retake', label: 'الدور الثاني', disabled: true },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue(selectedSemester);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" dir="rtl">
        <motion.div
          {...FAST_BACKDROP_FADE}
          className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
          onClick={onCancel}
        />
        <motion.div
          {...FAST_MODAL_FLIP}
          className="relative w-full max-w-2xl rounded-[32px] p-[4px] shadow-2xl z-10 overflow-hidden"
        >
          <div className="absolute inset-[-100%] animate-[spin_8s_linear_infinite] bg-[conic-gradient(from_0deg,rgba(255,255,255,0.2)_0_25%,#ffffff_45%,#ffffff_55%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] pointer-events-none" />
          <div className="relative z-10 w-full bg-[#1b1e2b] rounded-[28px] overflow-hidden border border-black/60">
            <ScrollFadeContainer className="p-6 sm:p-8 flex flex-col gap-5 max-h-[92vh] overflow-y-auto custom-scrollbar">
              <div className="scale-110 origin-center py-0.5 flex justify-center">
                <BrandHeader variant="gold" hideLine />
              </div>

              <div className="flex flex-col items-center gap-4 w-full">
                <h3 className="text-xl sm:text-2xl font-black text-white text-center flex items-center justify-center gap-2.5">
                  <Calendar className="w-6 h-6 text-amber-400 shrink-0" />
                  <span>توزيع الملاحظين والمراقبين - الساقية الرقمية</span>
                </h3>
                <SaqiaStageSemesterBanner
                  schoolData={previewSchoolData}
                  lang={lang}
                  className="mt-2 rounded-xl border-x border-[#92400e]/80"
                />
                <div className="w-full h-[2px] bg-slate-700/80 rounded-full overflow-hidden">
                  <div
                    className="w-full h-full bg-[linear-gradient(90deg,transparent,#fbbf24,#ec4899,#03a9f4,transparent)] bg-[length:200%_auto] animate-shine"
                    style={{ animationDuration: '4s' }}
                  />
                </div>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-3">
                  {options.map((opt) => {
                    const isDisabled = Boolean(opt.disabled);
                    const isSelected = !isDisabled && selectedSemester === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => {
                          if (!isDisabled && (opt.id === 'first' || opt.id === 'second')) {
                            setSelectedSemester(opt.id);
                          }
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-5 py-4 rounded-2xl border-2 text-right transition-all ${
                          isDisabled
                            ? 'bg-slate-900/50 border-slate-700/60 text-slate-500 cursor-not-allowed opacity-55'
                            : isSelected
                            ? 'bg-pink-600/20 border-pink-400 text-white shadow-lg cursor-pointer'
                            : 'bg-[#111624] border-slate-700 hover:border-white/40 text-slate-200 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {isDisabled ? (
                            <Lock className="w-5 h-5 text-slate-500 shrink-0" />
                          ) : isSelected ? (
                            <CheckCircle2 className="w-6 h-6 text-pink-400 shrink-0" />
                          ) : (
                            <Circle className="w-6 h-6 text-slate-500 shrink-0" />
                          )}
                          <span className="text-base sm:text-lg font-black">{opt.label}</span>
                        </div>

                        {isDisabled && (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 shrink-0">
                            غير مفعل
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="relative pt-4 flex items-center gap-3 w-full">
                  <button
                    type="submit"
                    className="flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 border border-white/35 shadow-lg transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <span>متابعة</span>
                    <ArrowLeft className="w-5 h-5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="flex-1 py-3.5 px-6 rounded-2xl bg-[#ef4444] hover:bg-[#dc2626] text-white font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 border border-white/30 shadow-lg transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <X className="w-5 h-5 shrink-0" strokeWidth={2.5} />
                    <span>إلغاء</span>
                  </button>
                </div>
              </form>
            </ScrollFadeContainer>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
