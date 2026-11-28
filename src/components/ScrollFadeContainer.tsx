import React, { useRef, useState, useEffect, useCallback } from 'react';

interface ScrollFadeContainerProps {
  children: React.ReactNode;
  className?: string;
  fadeSize?: number;
}

export const ScrollFadeContainer: React.FC<ScrollFadeContainerProps> = ({
  children,
  className = '',
  fadeSize = 44,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [fadeState, setFadeState] = useState<{
    canScrollUp: boolean;
    canScrollDown: boolean;
    effectiveFade: number;
  }>({
    canScrollUp: false,
    canScrollDown: false,
    effectiveFade: fadeSize,
  });

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const isOverflowing = scrollHeight > clientHeight + 2;
    const canScrollUp = isOverflowing && scrollTop > 2;
    const canScrollDown = isOverflowing && scrollTop + clientHeight < scrollHeight - 2;
    const effectiveFade = Math.min(fadeSize, Math.max(16, Math.floor(clientHeight * 0.16)));

    setFadeState((prev) => {
      if (
        prev.canScrollUp === canScrollUp &&
        prev.canScrollDown === canScrollDown &&
        prev.effectiveFade === effectiveFade
      ) {
        return prev;
      }
      return { canScrollUp, canScrollDown, effectiveFade };
    });
  }, [fadeSize]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateFade();
    const rafId = requestAnimationFrame(updateFade);
    const timerId = window.setTimeout(updateFade, 220);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateFade())
        : null;
    if (resizeObserver) {
      resizeObserver.observe(el);
    }

    const mutationObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => updateFade())
        : null;
    if (mutationObserver) {
      mutationObserver.observe(el, { childList: true, subtree: true });
    }

    window.addEventListener('resize', updateFade);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', updateFade);
    };
  }, [updateFade]);

  const { canScrollUp, canScrollDown, effectiveFade } = fadeState;
  const maskGradient =
    canScrollUp || canScrollDown
      ? `linear-gradient(to bottom, ${
          canScrollUp ? `transparent 0%, black ${effectiveFade}px` : 'black 0%'
        }, ${
          canScrollDown
            ? `black calc(100% - ${effectiveFade}px), transparent 100%`
            : 'black 100%'
        })`
      : undefined;

  return (
    <div
      ref={scrollRef}
      onScroll={updateFade}
      className={className}
      style={
        maskGradient
          ? {
              maskImage: maskGradient,
              WebkitMaskImage: maskGradient,
            }
          : undefined
      }
    >
      {children}
    </div>
  );
};

interface ScrollFadeMenuCardProps {
  children: React.ReactNode;
  outerClassName?: string;
  innerClassName?: string;
  fadeSize?: number;
}

export const ScrollFadeMenuCard: React.FC<ScrollFadeMenuCardProps> = ({
  children,
  outerClassName = 'bg-white rounded-[22px] relative z-10 overflow-hidden',
  innerClassName = 'p-6 flex flex-col gap-3 max-h-[80vh] overflow-y-auto custom-scrollbar',
  fadeSize = 44,
}) => {
  return (
    <div className={outerClassName}>
      <ScrollFadeContainer className={innerClassName} fadeSize={fadeSize}>
        {children}
      </ScrollFadeContainer>
    </div>
  );
};
