import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sliders, Printer, X, Check, Lock, Plus, Minus } from 'lucide-react';
import { CustomControlSheetOptions } from '../utils/exportPdf';
import { formatNumberDigits } from '../utils/numberLangHelper';
import { FAST_MODAL_FLIP, FAST_BACKDROP_FADE } from '../utils/flipAnimation';

interface CustomControlSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (options: CustomControlSheetOptions) => Promise<void> | void;
  stage?: string;
  selectedGrade?: string;
  semester?: 'first' | 'second';
}

const MAX_CUSTOM_SUBJECTS = 3;

const normalizeNumericInput = (raw: string): string =>
  raw.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()).replace(/[^0-9]/g, '');

const clampCount = (val: number): number => Math.max(0, Math.min(MAX_CUSTOM_SUBJECTS, val));

export const CustomControlSheetModal: React.FC<CustomControlSheetModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  selectedGrade,
}) => {
  const includeMainData = true;
  const includeStudentData = true;
  const [addedSubjectsInput, setAddedSubjectsInput] = useState('0');
  const [nonAddedSubjectsInput, setNonAddedSubjectsInput] = useState('0');
  const [includeCommitteeNumbers, setIncludeCommitteeNumbers] = useState(true);
  const [repeatSecretNumber, setRepeatSecretNumber] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const parseClamped = (str: string): number => {
    const cleaned = normalizeNumericInput(str);
    if (!cleaned) return 0;
    const parsed = parseInt(cleaned, 10);
    return Number.isNaN(parsed) ? 0 : clampCount(parsed);
  };

  const addedSubjectsCount = parseClamped(addedSubjectsInput);
  const nonAddedSubjectsCount = parseClamped(nonAddedSubjectsInput);

  const stepAdded = (delta: number) => {
    setAddedSubjectsInput(String(clampCount(addedSubjectsCount + delta)));
  };

  const stepNonAdded = (delta: number) => {
    setNonAddedSubjectsInput(String(clampCount(nonAddedSubjectsCount + delta)));
  };

  const handleCountChange = (
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const cleaned = normalizeNumericInput(raw);
    if (cleaned === '') {
      setter('');
      return;
    }
    const lastDigitOrVal = cleaned.length > 1 ? cleaned.slice(-1) : cleaned;
    const parsed = parseInt(lastDigitOrVal, 10);
    setter(String(Number.isNaN(parsed) ? 0 : clampCount(parsed)));
  };

  const handlePrint = async () => {
    const finalAddedCount = parseClamped(addedSubjectsInput);
    const finalNonAddedCount = parseClamped(nonAddedSubjectsInput);
    setAddedSubjectsInput(String(finalAddedCount));
    setNonAddedSubjectsInput(String(finalNonAddedCount));
    try {
      setIsExporting(true);
      await onConfirm({
        includeMainData,
        includeStudentData,
        addedSubjectsCount: finalAddedCount,
        nonAddedSubjectsCount: finalNonAddedCount,
        includeAddedSubjects: finalAddedCount > 0,
        includeNonAddedSubjects: finalNonAddedCount > 0,
        includeCommitteeNumbers,
        repeatSecretNumber,
      });
      onClose();
    } catch (err) {
      console.error('Error generating custom control sheet:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="custom-control-sheet-backdrop"
          {...FAST_BACKDROP_FADE}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <motion.div
            {...FAST_MODAL_FLIP}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-black overflow-hidden text-right flex flex-col max-h-[90vh]"
            dir="rtl"
          >
            {/* رأس النافذة */}
            <div className="relative bg-gradient-to-r from-sky-700 via-indigo-700 to-sky-700 p-5 text-white flex items-center justify-between border-b border-black">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur-md shadow-inner border border-black">
                  <Sliders className="w-5 h-5 text-sky-200" />
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-wide text-white">
                    إعدادات شيت كنترول مخصص
                  </h3>
                  <p className="text-xs text-sky-200 font-medium">
                    مطابق لحقول شيت كنترول {selectedGrade ? `• ${formatNumberDigits(selectedGrade)}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 border border-black flex items-center justify-center text-white transition-all cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* جسم النافذة والخيارات */}
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="bg-sky-50 border border-black rounded-2xl p-3 text-xs text-sky-900 leading-relaxed font-bold">
                اختر البنود وعدد المواد المراد إضافتها في شيت الكنترول المخصص.
              </div>

              <div className="space-y-3">
                {/* 1. اضافة البيانات الرئيسية (مفعل تلقائياً ولا يمكن تغييره) */}
                <div
                  aria-disabled="true"
                  className="flex items-start gap-3 p-3.5 rounded-2xl border border-black bg-indigo-50/70 shadow-xs select-none cursor-not-allowed opacity-90"
                >
                  <div className="mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 bg-indigo-600 text-white border border-black">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block font-black text-sm text-slate-900">
                        اضافة البيانات الرئيسية
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-100 px-2.5 py-1.5 min-h-[29px] rounded-md border border-black shrink-0 whitespace-nowrap">
                        <Lock className="w-3 h-3" />
                        <span>مفعل تلقائياً</span>
                      </span>
                    </div>
                    <span className="block text-xs text-slate-500 font-medium mt-0.5">
                      طباعة الترويسة الرئيسية (الإدارة التعليمية، المدرسة، وعنوان الشيت والفصل الدراسي).
                    </span>
                  </div>
                </div>

                {/* 2. اضافة بيانات الطلاب الحالية (مفعل تلقائياً ولا يمكن تغييره) */}
                <div
                  aria-disabled="true"
                  className="flex items-start gap-3 p-3.5 rounded-2xl border border-black bg-indigo-50/70 shadow-xs select-none cursor-not-allowed opacity-90"
                >
                  <div className="mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 bg-indigo-600 text-white border border-black">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block font-black text-sm text-slate-900">
                        اضافة بيانات الطلاب الحالية
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-100 px-2.5 py-1.5 min-h-[29px] rounded-md border border-black shrink-0 whitespace-nowrap">
                        <Lock className="w-3 h-3" />
                        <span>مفعل تلقائياً</span>
                      </span>
                    </div>
                    <span className="block text-xs text-slate-500 font-medium mt-0.5">
                      طباعة أسماء الطلاب الحالية وأرقام الجلوس والأرقام القومية وبيانات القيد واللجان.
                    </span>
                  </div>
                </div>

                {/* 3. عدد المواد المضافة للمجموع المراد إضافتها الى الشيت */}
                <div
                  className={`flex flex-col gap-2.5 p-3.5 rounded-2xl border border-black transition-all select-none ${
                    addedSubjectsCount > 0
                      ? 'bg-emerald-50/80 shadow-xs'
                      : 'bg-slate-50'
                  }`}
                >
                  <span className="block font-black text-sm text-slate-900">
                    عدد المواد المضافة للمجموع المراد إضافتها الى الشيت
                  </span>
                  <div className="flex items-center gap-1.5" dir="ltr">
                    <button
                      type="button"
                      onClick={() => stepAdded(-1)}
                      disabled={addedSubjectsCount <= 0}
                      className="w-8 h-8 rounded-xl border border-black bg-white hover:bg-emerald-50 text-slate-900 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="تقليل عدد المواد المضافة للمجموع"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={addedSubjectsInput}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleCountChange(e.target.value, setAddedSubjectsInput)}
                      onBlur={() => setAddedSubjectsInput(String(addedSubjectsCount))}
                      className="w-14 h-8 text-center font-black text-sm text-slate-900 bg-white border border-black rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      aria-label="عدد المواد المضافة للمجموع المراد إضافتها الى الشيت"
                    />
                    <button
                      type="button"
                      onClick={() => stepAdded(1)}
                      disabled={addedSubjectsCount >= MAX_CUSTOM_SUBJECTS}
                      className="w-8 h-8 rounded-xl border border-black bg-white hover:bg-emerald-50 text-slate-900 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="زيادة عدد المواد المضافة للمجموع"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 4. عدد المواد غير المضافة للمجموع المراد إضافتها الى الشيت */}
                <div
                  className={`flex flex-col gap-2.5 p-3.5 rounded-2xl border border-black transition-all select-none ${
                    nonAddedSubjectsCount > 0
                      ? 'bg-amber-50/80 shadow-xs'
                      : 'bg-slate-50'
                  }`}
                >
                  <span className="block font-black text-sm text-slate-900">
                    عدد المواد غير المضافة للمجموع المراد إضافتها الى الشيت
                  </span>
                  <div className="flex items-center gap-1.5" dir="ltr">
                    <button
                      type="button"
                      onClick={() => stepNonAdded(-1)}
                      disabled={nonAddedSubjectsCount <= 0}
                      className="w-8 h-8 rounded-xl border border-black bg-white hover:bg-amber-50 text-slate-900 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="تقليل عدد المواد غير المضافة للمجموع"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={nonAddedSubjectsInput}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleCountChange(e.target.value, setNonAddedSubjectsInput)}
                      onBlur={() => setNonAddedSubjectsInput(String(nonAddedSubjectsCount))}
                      className="w-14 h-8 text-center font-black text-sm text-slate-900 bg-white border border-black rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      aria-label="عدد المواد غير المضافة للمجموع المراد إضافتها الى الشيت"
                    />
                    <button
                      type="button"
                      onClick={() => stepNonAdded(1)}
                      disabled={nonAddedSubjectsCount >= MAX_CUSTOM_SUBJECTS}
                      className="w-8 h-8 rounded-xl border border-black bg-white hover:bg-amber-50 text-slate-900 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="زيادة عدد المواد غير المضافة للمجموع"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 5. ادراج ارقام اللجان */}
                <label
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border border-black cursor-pointer transition-all select-none ${
                    includeCommitteeNumbers
                      ? 'bg-indigo-50/80 text-indigo-950 shadow-xs'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100/80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={includeCommitteeNumbers}
                    onChange={(e) => setIncludeCommitteeNumbers(e.target.checked)}
                    className="w-5 h-5 accent-indigo-600 rounded cursor-pointer shrink-0"
                  />
                  <div className="flex-1">
                    <span className="block font-black text-sm text-slate-900">
                      ادراج ارقام اللجان
                    </span>
                    <span className="block text-[11px] text-slate-500 font-medium mt-0.5">
                      تعبئة أرقام اللجان للطلاب داخل حقول اللجان في الشيت.
                    </span>
                  </div>
                </label>

                {/* 6. تكرار حقل الرقم السري */}
                <label
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border border-black cursor-pointer transition-all select-none ${
                    repeatSecretNumber
                      ? 'bg-sky-50/80 text-sky-950 shadow-xs'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100/80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={repeatSecretNumber}
                    onChange={(e) => setRepeatSecretNumber(e.target.checked)}
                    className="w-5 h-5 accent-sky-600 rounded cursor-pointer shrink-0"
                  />
                  <div className="flex-1">
                    <span className="block font-black text-sm text-slate-900">
                      تكرار حقل الرقم السري
                    </span>
                    <span className="block text-[11px] text-slate-500 font-medium mt-0.5">
                      إضافة حقل مكرر للرقم السري بجوار حقل الرقم السري الموجود في الشيت.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* أزرار الإجراءات */}
            <div className="p-4 bg-slate-100/90 border-t border-black flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isExporting}
                className="px-5 py-2.5 rounded-xl border border-black text-slate-900 bg-white hover:bg-slate-50 font-black text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={handlePrint}
                disabled={isExporting}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl border border-black bg-gradient-to-r from-sky-600 via-indigo-600 to-sky-600 hover:from-sky-700 hover:to-indigo-700 text-white font-black text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                <span>تصدير شيت كنترول مخصص</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
