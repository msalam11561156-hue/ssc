import React, { useEffect, useRef, useState } from 'react';
import { Crown } from 'lucide-react';

interface ActionMenuButtonProps {
  onClick: () => void;
  icon?: React.ReactNode;
  text: string;
  bgGradient: string;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
  title?: string;
  disableMarquee?: boolean;
  isPaidService?: boolean;
}

export const ActionMenuButton: React.FC<ActionMenuButtonProps> = ({
  onClick,
  icon,
  text: rawText,
  bgGradient,
  className = '',
  style,
  disabled = false,
  title,
  disableMarquee = false,
  isPaidService = false,
}) => {
  const text = rawText.replace(/^طباعة\s*/, '').trim();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const measurerRef = useRef<HTMLSpanElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    if (disableMarquee) {
      setIsOverflowing(false);
      return;
    }

    let isMounted = true;
    const checkOverflow = () => {
      if (!isMounted) return;
      if (buttonRef.current && measurerRef.current) {
        const availableWidth = buttonRef.current.clientWidth;
        const neededWidth = measurerRef.current.scrollWidth;
        if (availableWidth > 0) {
          setIsOverflowing(neededWidth > availableWidth - 4);
        }
      }
    };

    checkOverflow();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && buttonRef.current) {
      resizeObserver = new ResizeObserver(checkOverflow);
      resizeObserver.observe(buttonRef.current);
    }

    const timer = setTimeout(checkOverflow, 60);
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(checkOverflow).catch(() => {});
    }

    return () => {
      isMounted = false;
      resizeObserver?.disconnect();
      clearTimeout(timer);
    };
  }, [text, disableMarquee, isPaidService]);

  const isMarquee = !disableMarquee && isOverflowing;
  const crownIcon = isPaidService ? (
    <Crown className="w-4 h-4 text-amber-300 fill-amber-300/35 shrink-0 drop-shadow-sm" />
  ) : null;

  const measurerNode = !disableMarquee ? (
    <span
      ref={measurerRef}
      aria-hidden="true"
      className="invisible absolute pointer-events-none whitespace-nowrap flex items-center gap-2 px-4"
    >
      <span className="shrink-0">{icon}</span>
      <span className="font-bold text-lg tracking-wide">{text}</span>
      {crownIcon}
    </span>
  ) : null;

  if (disabled) {
    return (
      <div className="relative w-full">
        <button
          ref={buttonRef}
          type="button"
          aria-disabled="true"
          className={`relative overflow-hidden flex items-center justify-center w-full shrink-0 whitespace-nowrap bg-gradient-to-r from-slate-700 via-slate-800 to-slate-700 text-white/70 font-bold h-[54px] rounded-xl border-2 border-slate-600 shadow-sm text-lg cursor-not-allowed select-none ${className}`}
          style={style}
        >
          {measurerNode}
          {isMarquee ? (
            <div className="w-full overflow-hidden flex items-center h-full relative pointer-events-none" dir="ltr">
              <div
                className="flex w-max animate-btn-marquee-ltr marquee-continuous items-center [animation-play-state:running!important]"
                dir="rtl"
                style={{ animationPlayState: 'running' }}
              >
                <div className="flex items-center gap-2 shrink-0 px-8">
                  <span className="shrink-0">{icon}</span>
                  <span className="font-bold text-lg tracking-wide">{text}</span>
                  {crownIcon}
                </div>
                <div className="flex items-center gap-2 shrink-0 px-8" aria-hidden="true">
                  <span className="shrink-0">{icon}</span>
                  <span className="font-bold text-lg tracking-wide">{text}</span>
                  {crownIcon}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0 px-4">
              <span className="shrink-0">{icon}</span>
              <span className="font-bold text-lg tracking-wide">{text}</span>
              {crownIcon}
            </div>
          )}
        </button>
      </div>
    );
  }

  if (isMarquee) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        title={title}
        className={`group relative overflow-hidden flex items-center justify-center w-full shrink-0 whitespace-nowrap ${bgGradient} bg-[length:200%_auto] animate-shine text-white font-bold h-[54px] rounded-xl transition-all active:scale-[0.98] border border-slate-900 shadow-sm text-lg cursor-pointer select-none ${className}`}
        style={{ animationDuration: '6s', ...style }}
      >
        {measurerNode}
        <div className="w-full overflow-hidden flex items-center h-full relative" dir="ltr">
          <div className="flex w-max animate-btn-marquee-ltr items-center" dir="rtl">
            <div className="flex items-center gap-2 shrink-0 px-8">
              {icon}
              <span>{text}</span>
              {crownIcon}
            </div>
            <div className="flex items-center gap-2 shrink-0 px-8" aria-hidden="true">
              {icon}
              <span>{text}</span>
              {crownIcon}
            </div>
          </div>
        </div>
      </button>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      title={title}
      className={`relative overflow-hidden flex items-center justify-center w-full gap-2 shrink-0 whitespace-nowrap ${bgGradient} bg-[length:200%_auto] animate-shine text-white font-bold h-[54px] px-4 rounded-xl transition-all active:scale-[0.98] border border-slate-900 shadow-sm text-lg cursor-pointer ${className}`}
      style={{ animationDuration: '6s', ...style }}
    >
      {measurerNode}
      {icon}
      <span>{text}</span>
      {crownIcon}
    </button>
  );
};

