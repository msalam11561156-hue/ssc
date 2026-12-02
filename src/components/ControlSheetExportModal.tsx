import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { Language } from '../types';
import { FAST_MODAL_FLIP, FAST_BACKDROP_FADE } from '../utils/flipAnimation';

interface ControlSheetExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  semester?: string;
  onExportWord?: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
}

export const ControlSheetExportModal: React.FC<ControlSheetExportModalProps> = ({
  isOpen,
  onClose,
  lang,
  semester,
  onExportWord,
  onExportExcel,
  onExportPdf,
}) => {
  const isSecond = semester === 'second' || semester === 'الفصل الدراسي الثاني' || semester === 'الفصل الدراسي الثانى';
  const titleText = lang === 'ar'
    ? (isSecond ? 'تصدير شيت كنترول الفصل الدراسي الثانى' : 'تصدير شيت كنترول الفصل الدراسي الأول')
    : (isSecond ? 'Export Second Semester Control Sheet' : 'Export First Semester Control Sheet');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          {...FAST_BACKDROP_FADE}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={onClose}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          <motion.div
            {...FAST_MODAL_FLIP}
            className="relative w-full max-w-md rounded-3xl p-[6px] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Animated Gradient Border */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 15, ease: 'linear' }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] aspect-square bg-[conic-gradient(from_0deg,transparent_0_70%,#ffffff_85%,#0284c7_90%,#ffffff_95%,transparent_100%)] pointer-events-none"
            />

            <div className="bg-slate-900 text-white rounded-[20px] p-6 w-full relative z-10 border border-slate-700 shadow-xl">
              <h3 className="text-xl font-black text-center text-amber-400">
                {titleText}
              </h3>

              <div className="w-full h-[1.5px] bg-gradient-to-r from-transparent via-white/90 to-transparent my-5 shadow-[0_0_6px_rgba(255,255,255,0.4)]" />

              {/* Two Large Side-by-Side Official Program Icons (Excel & PDF) */}
              <div className="grid grid-cols-2 gap-5 max-w-[280px] sm:max-w-[300px] mx-auto">

                {/* Excel */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportExcel();
                  }}
                  className="flex items-center justify-center p-4 bg-gradient-to-b from-[#065f46]/40 via-slate-900 to-slate-950 hover:from-[#065f46]/70 hover:to-slate-900 rounded-2xl border border-emerald-500/30 hover:border-emerald-400 shadow-lg hover:shadow-[0_0_24px_rgba(16,185,129,0.45)] active:scale-95 transition-all group cursor-pointer aspect-square"
                  title="Microsoft Excel"
                  aria-label="Microsoft Excel"
                >
                  <svg
                    viewBox="0 0 80 80"
                    className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-lg group-hover:scale-110 transition-transform duration-200"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <filter id="excel-shadow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.45" floodColor="#000000" />
                      </filter>
                      <linearGradient id="excel-back-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#1f8e3d" />
                        <stop offset="60%" stopColor="#107c41" />
                        <stop offset="100%" stopColor="#0a542b" />
                      </linearGradient>
                      <linearGradient id="excel-front-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#107c41" />
                        <stop offset="100%" stopColor="#063d1c" />
                      </linearGradient>
                    </defs>
                    {/* Back Spreadsheet Plate */}
                    <rect x="22" y="8" width="50" height="64" rx="8" fill="url(#excel-back-grad)" filter="url(#excel-shadow)" />
                    {/* Spreadsheet Table Grid */}
                    <rect x="28" y="18" width="38" height="44" rx="3" fill="#ffffff" fillOpacity="0.15" />
                    <rect x="30" y="20" width="34" height="6" rx="1.5" fill="#ffffff" fillOpacity="0.45" />
                    {/* Grid rows and columns */}
                    <rect x="30" y="29" width="15" height="9" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    <rect x="49" y="29" width="15" height="9" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    <rect x="30" y="41" width="15" height="9" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    <rect x="49" y="41" width="15" height="9" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    <rect x="30" y="52" width="15" height="7" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    <rect x="49" y="52" width="15" height="7" rx="1.5" fill="#ffffff" fillOpacity="0.65" />
                    {/* Front X Badge Tile */}
                    <rect x="8" y="18" width="44" height="44" rx="9" fill="url(#excel-front-grad)" filter="url(#excel-shadow)" />
                    {/* Letter X */}
                    <path d="M16 28h6.2l5.8 10.5 5.8-10.5H40l-8.8 13.5L40.5 52H34.2L28 41 21.8 52H15.5l8.8-13.8L16 28z" fill="#ffffff" />
                  </svg>
                </button>

                {/* PDF (Adobe Acrobat) */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportPdf();
                  }}
                  className="flex items-center justify-center p-4 bg-gradient-to-b from-[#991b1b]/40 via-slate-900 to-slate-950 hover:from-[#991b1b]/70 hover:to-slate-900 rounded-2xl border border-red-500/30 hover:border-red-400 shadow-lg hover:shadow-[0_0_24px_rgba(239,68,68,0.45)] active:scale-95 transition-all group cursor-pointer aspect-square"
                  title="Adobe PDF"
                  aria-label="Adobe PDF"
                >
                  <svg
                    viewBox="0 0 80 80"
                    className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-lg group-hover:scale-110 transition-transform duration-200"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <filter id="pdf-shadow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.45" floodColor="#000000" />
                      </filter>
                      <linearGradient id="pdf-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#ff2a2a" />
                        <stop offset="50%" stopColor="#e50914" />
                        <stop offset="100%" stopColor="#b30000" />
                      </linearGradient>
                    </defs>
                    {/* Red rounded square */}
                    <rect x="8" y="8" width="64" height="64" rx="16" fill="url(#pdf-grad)" filter="url(#pdf-shadow)" />
                    {/* Adobe Acrobat ribbon curves */}
                    <g transform="translate(16, 16) scale(2)">
                      <path
                        d="M19.742 12.012c-.413-.153-1.614-.153-2.595.078-.745-.794-1.71-2.158-2.2-3.23.218-.85.421-1.939.314-2.527-.12-.682-.59-1.01-1.03-1.01-.73 0-1.008.723-1.008 1.23 0 1.163.593 2.766 1.08 3.89-.526 1.589-1.353 3.483-2 4.72-1.328.588-3.04 1.48-3.348 2.16-.27.605.062 1.23.697 1.23.895 0 2.374-1.1 3.65-2.936 1.656-.495 3.58-.96 4.79-1.147 1.05 1.225 2.07 1.547 2.61 1.547.562 0 .885-.396.885-.885 0-.687-.64-2.062-1.845-3.15zm-6.61-4.98c0-.312.12-.552.328-.552.193 0 .318.214.354.48.063.453-.11 1.266-.27 1.88-.245-.662-.412-1.376-.412-1.808zm-3.59 10.13c-.244 0-.38-.162-.38-.344 0-.375.615-.995 1.808-1.604-.76 1.255-1.234 1.948-1.428 1.948zm5.443-2.797c.604-1.182 1.245-2.756 1.662-3.985.698.91 1.485 1.865 2.146 2.495-1.224.318-2.682.833-3.808 1.49zm5.255 2.318c-.25 0-.755-.286-1.388-1.052.64-.15 1.193-.245 1.47-.245.432 0 .546.255.546.453 0 .28-.25.844-.628.844z"
                        fill="#ffffff"
                      />
                    </g>
                  </svg>
                </button>
              </div>

              <div className="w-full h-[1.5px] bg-gradient-to-r from-transparent via-white/90 to-transparent my-5 shadow-[0_0_6px_rgba(255,255,255,0.4)]" />

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-red-500 hover:bg-red-600 text-white rounded-full p-2.5 sm:p-3 shadow-lg border border-red-400/30 transition-all hover:scale-110 active:scale-95 flex items-center justify-center group cursor-pointer"
                  title={lang === 'ar' ? 'إغلاق' : 'Close'}
                  aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X className="w-6 h-6 group-hover:rotate-90 transition-transform duration-300" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
