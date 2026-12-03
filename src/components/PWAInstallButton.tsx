import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X, Monitor, CheckCircle2, HelpCircle } from 'lucide-react';
import { Language } from '../types';
import { useIsMobilePhone } from '../utils/deviceHelper';

interface PWAInstallButtonProps {
  lang?: Language;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang = 'ar', className = '' }) => {
  const { isInstalled, install, isIOS } = usePWAInstall();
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
    const success = await install();
    if (!success) {
      // If browser deferredPrompt wasn't ready, show helpful installation guide modal
      setShowModal(true);
    }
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

      {/* Installation Guide Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto" dir="rtl">
          <div className="relative w-[64vw] max-w-[64vw] h-[92vh] max-h-[92vh] bg-slate-900 border-2 border-amber-400/60 rounded-3xl shadow-2xl p-6 text-white flex flex-col items-center justify-between my-auto overflow-y-auto">
            <div className="w-full flex-1 mb-4 rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex items-center justify-center p-2">
              <img
                src="/assets/aistudio/464646__1__e699e53f.jfif"
                alt="كيفية تثبيت تطبيق SMART CONTROL"
                className="w-full h-full object-fill"
              />
            </div>

            <p className="text-sm sm:text-base font-bold text-amber-300 text-center mb-4 whitespace-nowrap overflow-hidden text-ellipsis w-full shrink-0">
              بعد تثبيت التطبيق استعرض أيقونة SMART CONTROL على سطح المكتب لفتح التطبيق بسرعة والعمل بدون انترنت
            </p>

            <button
              onClick={() => setShowModal(false)}
              className="w-1/2 py-4 px-6 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-base shadow-lg shadow-amber-500/20 transition-all cursor-pointer shrink-0"
            >
              حسنا
            </button>
          </div>
        </div>
      )}
    </>
  );
};
