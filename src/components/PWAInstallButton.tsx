import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download } from 'lucide-react';
import { Language } from '../types';
import { useIsMobilePhone } from '../utils/deviceHelper';

interface PWAInstallButtonProps {
  lang?: Language;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang = 'ar', className = '' }) => {
  const { isInstalled, install } = usePWAInstall();
  const isMobile = useIsMobilePhone();
  const [showModal, setShowModal] = useState(false);

  // If already running as an installed standalone PWA, hide the button
  if (isInstalled) {
    return null;
  }

  // On mobile phone devices, hide the install button
  if (isMobile) {
    return null;
  }

  const buttonText = lang === 'ar' ? 'تثبيت التطبيق' : 'Install App';

  const handleClick = async () => {
    install();
    setShowModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={buttonText}
        className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 md:px-4 bg-gradient-to-r from-[#facc15] via-[#fde047] to-[#22d3ee] hover:from-[#eab308] hover:to-[#06b6d4] text-slate-950 font-black text-[11px] sm:text-xs md:text-sm border-[1.5px] border-slate-900 rounded-lg transition-all shadow-sm shrink-0 h-11 sm:h-12 md:h-14 cursor-pointer active:scale-[0.98] ${className}`}
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950 shrink-0" strokeWidth={2.5} />
        <span className="whitespace-nowrap">{buttonText}</span>
      </button>

      {/* Installation Guide Modal with quick dynamic entrance animation */}
      {showModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-hidden animate-in fade-in duration-200" dir="rtl">
          <div className="relative w-[95vw] md:w-[80vw] lg:w-[70vw] max-w-4xl bg-slate-900 border-2 border-amber-400/80 rounded-3xl shadow-2xl p-4 sm:p-5 text-white flex flex-col items-center max-h-[95vh] animate-in zoom-in-75 duration-300 ease-out">
            
            {/* Image display area fitting screen without scrollbars, balanced spacing with another 10% height increase */}
            <div className="w-full flex justify-center mb-3 mt-1 shrink-0">
              <div className="border-3 border-amber-400/90 rounded-2xl overflow-hidden shadow-xl shadow-amber-500/20 bg-slate-950 w-full flex items-center justify-center h-[56vh] sm:h-[66vh]">
                <img
                  src="/assets/aistudio/464646__1__e699e53f.jfif"
                  alt="كيفية تثبيت التطبيق"
                  className="w-full h-full object-fill block"
                />
              </div>
            </div>

            {/* Text updated with requested wording */}
            <div className="w-full bg-slate-800/90 border border-amber-400/50 rounded-xl py-2 px-3 mb-3 text-center shrink-0 shadow-md">
              <p className="text-xs sm:text-sm font-bold text-amber-300 leading-relaxed">
                بعد التثبيت استعرض أيقونة التطبيق ( SMART CONTROL ) على سطح المكتب للفتح السريع والعمل بدون إنترنت بكفاءة كاملة.
              </p>
            </div>

            {/* OK button with white border */}
            <button
              onClick={() => setShowModal(false)}
              className="w-full max-w-xs py-3 sm:py-3.5 px-6 rounded-xl border-2 border-white bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm sm:text-base shadow-lg shadow-amber-500/30 transition-all cursor-pointer shrink-0 active:scale-95"
            >
              حسنا
            </button>
          </div>
        </div>
      )}
    </>
  );
};
