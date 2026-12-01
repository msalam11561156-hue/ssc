import React, { useState, useRef, useLayoutEffect } from 'react';
import { motion } from 'motion/react';
import { Share2, Facebook, Star, Menu, X } from 'lucide-react';
import { Language } from '../types';
import { ShareModal } from './ShareModal';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterBannerProps {
  lang: Language;
  isFooterEnabled: boolean;
}

export const FooterBanner: React.FC<FooterBannerProps> = ({ lang, isFooterEnabled }) => {
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const updateScrollDuration = () => {
      const containerEl = containerRef.current;
      const contentEl = contentRef.current;
      if (!containerEl || !contentEl) return;

      const bottomContainerW = containerEl.clientWidth;
      const bottomContentW = contentEl.scrollWidth || contentEl.offsetWidth;
      const bottomDist = bottomContainerW + bottomContentW;
      if (bottomDist <= 0) return;

      const topEl = (document.querySelector('.animate-header-marquee') ||
        document.querySelector('.animate-splash-marquee')) as HTMLElement | null;

      let topSpeedPxPerSec = bottomContainerW >= 768 ? 70 : 46;
      if (topEl && topEl.parentElement) {
        const topContainerW = topEl.parentElement.clientWidth;
        const topContentW = topEl.scrollWidth || topEl.offsetWidth;
        const computedDur = parseFloat(window.getComputedStyle(topEl).animationDuration);
        const topDuration =
          Number.isFinite(computedDur) && computedDur > 0
            ? computedDur
            : topEl.classList.contains('animate-splash-marquee')
            ? 38
            : 40;
        const topDist = topContainerW + topContentW;
        if (topDist > 0) {
          topSpeedPxPerSec = topDist / topDuration;
        }
      }

      const matchedDuration = Math.max(10, bottomDist / topSpeedPxPerSec);
      containerEl.style.setProperty('--footer-scroll-duration', `${matchedDuration.toFixed(2)}s`);
    };

    updateScrollDuration();
    const rafId = requestAnimationFrame(updateScrollDuration);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollDuration) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    if (ro && contentRef.current) ro.observe(contentRef.current);
    window.addEventListener('resize', updateScrollDuration);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateScrollDuration).catch(() => {});
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateScrollDuration);
    };
  }, [lang, isFooterEnabled]);

  const tenSpaces = '\u00A0'.repeat(10);

  const smartControlNewsTag = (
    <>
      {tenSpaces}
      <span dir="ltr" className="inline-block text-[1.5em] leading-none align-middle">
        <span className="text-black">SMART</span>{' '}
        <span className="text-white font-black [-webkit-text-stroke:1.25px_#000000] [paint-order:stroke_fill] [stroke-linejoin:round]">CONTROL</span>{' '}
        <span className="text-red-600 font-black [-webkit-text-stroke:1.25px_#ffffff] [paint-order:stroke_fill] [stroke-linejoin:round]">NEWS</span>
      </span>
      {tenSpaces}
    </>
  );

  const bannerText = lang === 'ar' 
    ? (
      <span className="whitespace-nowrap" dir="rtl">
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          ننوه عناية سيادتكم إلى أن ترحيل وتحديث بيانات الطلاب للعام الدراسي المقبل سيتم تلقائيًا دون الحاجة إلى إعادة إدخالها مرة أخرى سيما أن خوارزميات تطبيق سمارت كنترول هى من تتولى إتمام هذا الإجراء برمجيًا تخفيفًا للأعباء وتيسيرًا على السادة القائمين على أعمال الكنترول بالمدارس المصرية.
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          <span className="font-black text-[#ffd700] animate-royal-gold-glow">حصريا</span>
          {'\u00A0\u00A0\u00A0'}إطلاق ميزة جديدة تتيح للمستخدمين فحص الأخطاء وتدقيق المحتوى تلقائياً قبل إتمام عملية الطباعة.
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          <span className="font-black text-[#ffd700] animate-royal-gold-glow">حصريا</span>
          {'\u00A0\u00A0\u00A0'}للمدارس{'\u00A0\u00A0\u00A0\u00A0\u00A0'}
          <span dir="ltr" className="inline-flex items-center justify-center relative overflow-hidden rounded-lg px-2.5 py-1.5 bg-gradient-to-br from-slate-950/85 via-indigo-950/90 to-slate-900/85 border border-amber-300/80 align-middle animate-discount-50-badge">
            <span className="text-[1.575em] leading-none font-black animate-discount-50-prism relative z-10">
              % 50
            </span>
          </span>
          {'\u00A0\u00A0\u00A0\u00A0\u00A0'}خصم عند طباعة شهادات درجات الطلاب وشهادات التقدير وعند طباعة شيت الكنترول 90 سم × 45 سم - 80 جم محررا به جميع بيانات الطلاب ودرجاتهم بجودة رفيعة وأسعار لا تقبل المنافسة ... بادر بالحجز الآن قبل انتهاء العرض{'\u00A0\u00A0\u00A0'}01098594956 - 01131097055
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          تمت اضافة ازرار جديدة الى قائمة المطبوعات والتقارير يظهر الزر الأول بعنوان أغلفة أوراق الإجابة والزر الثانى يظهر بعنوان أغلفة أوراق الأسئلة كما تم إضافة زر جديد بذات القائمة المشار إليها فى الفصل الدراسي الثانى بعنوان مستخرج رسمى لبيان درجات طالب
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          لمتابعة الاصدارات الاخرى للتطبيقات التعليمية المختلفة والمتطورة والعصرية يسعدنا إنضمامكم إلينا عبر منصات التواصل الاجتماعى المختلفة
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          تطبيق سمارت كنترول لإدارة أعمال الإمتحانات بلا حدود
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          نسعى إلى بناء جسور الثقة والمصداقية التي تقوم على المسئولية والأمانة والمهنية مدعومين بأحدث حلول الرقمنة والتكنولوجيا والابتكار لتحقيق التميز والاستدامة حفاظاً على القمة.
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          نرحب بآرائكم ومقترحاتكم البناءة التي تواكب تطلعاتكم وتدعم مسيرتنا
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          زكاة العلم نشره ... لذا نناشد السادة الزملاء الأفاضل مشاركة التطبيق عبر قنوات التواصل مع ذوي الإهتمام أو إنشاء مجموعات على تطبيق واتساب تحمل مسمى ( سمارت كنترول{'\u00A0\u00A0'}2026 - 2027{'\u00A0\u00A0'}محافظة ..... ) وموافاتنا بروابط الدعوة الخاصة بها للإنضمام إليكم وذلك لتعزيز التركيز وتيسير سبل التواصل الفعال مع المدارس المحيطة
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          الدعم الفنى{'\u00A0\u00A0\u00A0'}01098594956 - 01131097055
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          سمارت كنترول مجانى وسيبقى مجانى
        </span>
        {smartControlNewsTag}
        <span className="[text-shadow:0_2px_4px_rgba(0,0,0,0.28)]">
          ليس العلم ما حفظ ، إنما العلم ما نفع : الإمام الشافعى.
        </span>
      </span>
    )
    : (
      <span className="flex items-center gap-3 whitespace-nowrap" dir="ltr">
        To follow other educational apps releases, we are pleased to have you join us across different social media platforms - Technical Support 01098594956 - 01131097055
      </span>
    );

  // Direction logic: reversed as requested
  const scrollAnimation = lang === 'ar' ? 'animate-scroll-ltr' : 'animate-scroll-rtl';

  return (
    <>
      <div className="w-full px-2 py-1 sm:pb-2 mt-auto bg-transparent flex items-center justify-between gap-1.5 sm:gap-2 relative shrink-0 z-20" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {/* Marquee Banner */}
        <div ref={containerRef} className="flex-1 min-w-[140px] overflow-hidden [container-type:inline-size] bg-gradient-to-r from-[#1e3a8a] via-[#2563eb] to-[#3b82f6] bg-[length:200%_auto] animate-gradient-x border-[1.5px] border-slate-900 rounded-lg shadow-sm h-11 sm:h-12 md:h-14 flex items-center relative" dir="ltr">
          <style>
            {`
              @keyframes scroll-ltr {
                0% { transform: translate3d(-100%, 0, 0); }
                100% { transform: translate3d(100cqw, 0, 0); }
              }
              @keyframes scroll-rtl {
                0% { transform: translate3d(100cqw, 0, 0); }
                100% { transform: translate3d(-100%, 0, 0); }
              }
              @keyframes gradient-x {
                0%, 100% {
                  background-position: 0% 50%;
                }
                50% {
                  background-position: 100% 50%;
                }
              }
              .animate-scroll-ltr {
                animation: scroll-ltr var(--footer-scroll-duration, 165s) linear infinite;
                display: inline-block;
                width: max-content;
                will-change: transform;
                backface-visibility: hidden;
                -webkit-font-smoothing: antialiased;
                transform: translate3d(0, 0, 0);
              }
              .animate-scroll-rtl {
                animation: scroll-rtl var(--footer-scroll-duration, 40s) linear infinite;
                display: inline-block;
                width: max-content;
                will-change: transform;
                backface-visibility: hidden;
                -webkit-font-smoothing: antialiased;
                transform: translate3d(0, 0, 0);
              }
              .animate-scroll-ltr:hover,
              .animate-scroll-rtl:hover {
                animation-play-state: paused;
              }
              .animate-gradient-x {
                animation: gradient-x 4s ease infinite;
                will-change: background-position;
              }
              @keyframes royal-gold-glow {
                0%, 100% {
                  color: #ffd700;
                  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55), 0 0 6px rgba(255, 215, 0, 0.45), 0 0 14px rgba(245, 158, 11, 0.25);
                }
                50% {
                  color: #ffea75;
                  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55), 0 0 10px rgba(255, 215, 0, 0.85), 0 0 22px rgba(245, 158, 11, 0.55);
                }
              }
              .animate-royal-gold-glow {
                animation: royal-gold-glow 2.8s ease-in-out infinite;
              }
              @keyframes discount-50-badge-glow {
                0%, 100% {
                  transform: translateY(0) scale(1);
                  box-shadow: 0 0 8px rgba(251, 191, 36, 0.55), 0 0 18px rgba(56, 189, 248, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.35);
                  border-color: rgba(253, 224, 71, 0.8);
                }
                50% {
                  transform: translateY(-1px) scale(1.06);
                  box-shadow: 0 0 14px rgba(253, 224, 71, 0.95), 0 0 26px rgba(255, 255, 255, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.65);
                  border-color: rgba(255, 255, 255, 0.95);
                }
              }
              @keyframes discount-50-prism-flow {
                0% {
                  background-position: 0% 50%;
                }
                100% {
                  background-position: 240% 50%;
                }
              }
              @keyframes discount-50-light-sweep {
                0% {
                  transform: translateX(-160%) skewX(-24deg);
                  opacity: 0;
                }
                20% {
                  opacity: 0.9;
                }
                55% {
                  transform: translateX(220%) skewX(-24deg);
                  opacity: 0.9;
                }
                60%, 100% {
                  transform: translateX(220%) skewX(-24deg);
                  opacity: 0;
                }
              }
              .animate-discount-50-badge {
                animation: discount-50-badge-glow 2.4s ease-in-out infinite;
                will-change: transform, box-shadow;
              }
              .animate-discount-50-badge::after {
                content: '';
                position: absolute;
                top: -20%;
                left: 0;
                width: 45%;
                height: 140%;
                background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.65) 50%, transparent 100%);
                animation: discount-50-light-sweep 2.8s ease-in-out infinite;
                pointer-events: none;
              }
              .animate-discount-50-prism {
                background-image: linear-gradient(115deg, #fffbeb 0%, #fde047 20%, #f59e0b 38%, #ffffff 52%, #7dd3fc 68%, #fde047 84%, #fffbeb 100%);
                background-size: 240% auto;
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                -webkit-text-stroke: 0.75px rgba(2, 6, 23, 0.7);
                paint-order: stroke fill;
                filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.75)) drop-shadow(0 0 8px rgba(253, 224, 71, 0.6));
                animation: discount-50-prism-flow 2.8s linear infinite;
                will-change: background-position;
              }
            `}
          </style>
          <div ref={contentRef} className={`${scrollAnimation} whitespace-nowrap text-white font-bold text-xs sm:text-sm md:text-base px-3 sm:px-4`}>
            {bannerText}
          </div>
        </div>

        <PWAInstallButton lang={lang} />

        {/* 3-Lines Hamburger Menu Button at Bottom Left */}
        <div 
          className="relative shrink-0 order-last"
          onMouseLeave={() => setIsMenuOpen(false)}
        >
          {/* Animated border container for menu button */}
          <div className="relative p-[2px] rounded-lg overflow-hidden">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
              className="absolute inset-0 w-[200%] h-[200%] -left-1/2 -top-1/2 bg-[conic-gradient(transparent_270deg,#ffffff_360deg)]"
            />
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="relative flex items-center justify-center p-2 sm:p-3 bg-gradient-to-r from-slate-900 to-slate-800 hover:from-slate-800 hover:to-slate-700 text-white border-[1.5px] border-slate-900 rounded-lg transition-all shadow-md h-11 w-11 sm:h-12 sm:w-12 md:h-14 md:w-14 cursor-pointer group"
              title={lang === 'ar' ? 'القائمة' : 'Menu'}
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 group-hover:scale-110 transition-transform" />
            </button>
          </div>

          {/* Popup Dropdown Menu containing all 5 requested buttons */}
          {isMenuOpen && (
            <>
              {/* Invisible Backdrop */}
              <div 
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" 
                onClick={() => setIsMenuOpen(false)} 
              />
              
              {/* Dropdown Menu Popup */}
              <div 
                className="absolute bottom-16 left-0 z-50 w-auto min-w-[60px] bg-slate-900 border-2 border-slate-700 text-white rounded-2xl shadow-2xl p-2 flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200"
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                {/* 1. Facebook */}
                <a 
                  href="https://www.facebook.com/share/g/14zcsmfGSak/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-center p-3 bg-[#1877f2]/15 hover:bg-[#1877f2] text-white rounded-xl transition-all border border-[#1877f2]/30 group cursor-pointer"
                  title={lang === 'ar' ? 'جروب فيسبوك' : 'Facebook Group'}
                >
                  <Facebook className="w-6 h-6 fill-white text-white" />
                </a>

                {/* 2. Telegram */}
                <a 
                  href="https://t.me/+yyoryJeMB4g2MzU0"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-center p-3 bg-[#229ed9]/15 hover:bg-[#229ed9] text-white rounded-xl transition-all border border-[#229ed9]/30 group cursor-pointer"
                  title={lang === 'ar' ? 'قناة تليجرام' : 'Telegram Channel'}
                >
                  <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161c-.18 1.897-.962 6.502-1.359 8.627-.168.9-.5 1.201-.82 1.23-.697.064-1.228-.461-1.901-.903-1.056-.693-1.653-1.124-2.678-1.8-1.185-.781-.417-1.21.258-1.911.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635.099-.002.321.023.465.14.12.098.153.228.169.331.016.104.032.341.016.529z"/>
                  </svg>
                </a>

                {/* 3. WhatsApp */}
                <a 
                  href="https://chat.whatsapp.com/Kuz9E763ORk2bKWqd7JCt5"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-center p-3 bg-[#25d366]/15 hover:bg-[#25d366] text-white rounded-xl transition-all border border-[#25d366]/30 group cursor-pointer"
                  title={lang === 'ar' ? 'جروب واتساب' : 'WhatsApp Group'}
                >
                  <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                  </svg>
                </a>

                {/* 4. Share */}
                <button 
                  onClick={async () => {
                    setIsMenuOpen(false);
                    try {
                      if (typeof window !== 'undefined' && navigator.clipboard?.writeText) {
                        await navigator.clipboard.writeText('https://ssc2026-2027.vercel.app/');
                      }
                    } catch {}
                    setIsShareOpen(true);
                  }}
                  className="flex items-center justify-center p-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all border border-slate-700 cursor-pointer"
                  title={lang === 'ar' ? 'مشاركة التطبيق' : 'Share App'}
                >
                  <Share2 className="w-6 h-6 text-white" />
                </button>

                {/* 5. App Rating */}
                <a 
                  href="https://forms.gle/sDQTxpXb2wc5NErH6"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-center p-3 bg-amber-500/15 hover:bg-gradient-to-r hover:from-amber-500 hover:to-yellow-500 text-white rounded-xl transition-all border border-amber-500/30 group cursor-pointer"
                  title={lang === 'ar' ? 'تقييم التطبيق' : 'Rate App'}
                >
                  <Star className="w-6 h-6 fill-white text-white" />
                </a>
              </div>
            </>
          )}
        </div>
      </div>
      
      <ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} lang={lang} />
    </>
  );
};
