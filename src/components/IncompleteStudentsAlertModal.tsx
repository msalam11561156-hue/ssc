import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';

interface IncompleteStudentsAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  message?: string;
  subMessage?: string;
}

export const IncompleteStudentsAlertModal: React.FC<IncompleteStudentsAlertModalProps> = ({
  isOpen,
  onClose,
  message = 'يجب تتمة بيانات الطلاب لهذا الصف الدراسي بدقة وعناية',
  subMessage = 'وألا يقل عدد الطلاب عن 10',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parts = message ? message.split(/<hr\s*\/?>/i) : [];
  const primaryMessage = parts.length > 1 ? parts[0].trim() : message;
  const secondaryMessage = parts.length > 1 ? parts[1].trim() : subMessage;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="incomplete-students-backdrop"
          {...FAST_BACKDROP_FADE}
          className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none"
          onClick={onClose}
        >
          <motion.div
            key="incomplete-students-card"
            {...FAST_MODAL_FLIP}
            className="w-full max-w-[95vw] sm:max-w-lg md:max-w-xl p-[3.5px] rounded-3xl bg-[linear-gradient(135deg,#d97706_0%,#fbbf24_20%,#fef08a_40%,#f59e0b_60%,#fde047_80%,#b45309_100%)] bg-[length:200%_auto] animate-shine shadow-[0_12px_40px_-5px_rgba(217,119,6,0.35),0_8px_16px_-6px_rgba(0,0,0,0.15)] flex flex-col"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full bg-white rounded-[21px] overflow-hidden flex flex-col">
              {/* Modal Body */}
              <div className="p-6 sm:p-7 flex flex-col items-center text-center gap-4">
                {/* Alert Icon Badge */}
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border-2 border-amber-500 flex items-center justify-center text-amber-600 shadow-inner">
                  <AlertTriangle className="w-9 h-9 stroke-[2.2]" />
                </div>

                {/* Message */}
                <div className="w-full mt-1 flex flex-col items-center justify-center gap-1.5">
                  <p className="text-sm sm:text-base md:text-lg font-black text-slate-900 whitespace-nowrap text-center px-1">
                    {primaryMessage}
                  </p>
                  {secondaryMessage && (
                    <>
                      <hr className="w-4/5 border-t-2 border-slate-200 my-1" />
                      <p className="text-sm sm:text-base md:text-lg font-black text-slate-900 whitespace-nowrap text-center px-1">
                        {secondaryMessage}
                      </p>
                    </>
                  )}
                </div>

                {/* Action Button */}
                <div className="w-full pt-3">
                  <button
                    type="button"
                    autoFocus
                    onClick={onClose}
                    className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-base sm:text-lg border-2 border-slate-900 shadow-md active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center"
                  >
                    <span>حسنا</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
