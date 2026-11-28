import { useState, useEffect } from 'react';

/**
 * Checks whether the current device is a mobile phone (narrow screen or mobile UA, excluding tablets).
 */
export function isMobilePhoneDevice(): boolean {
  if (typeof window === 'undefined') return false;

  const ua = navigator.userAgent || '';
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  const uaDataMobile = navWithUAData.userAgentData?.mobile;

  // دعم أجهزة الآيباد الحديثة (iPadOS قد يظهر كـ Macintosh مع دعم اللمس المتعدد)
  const isIPad =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);

  const isAndroid = /Android/i.test(ua);
  const hasMobileToken = /\bMobile\b/i.test(ua);

  // أجهزة التابلت بنظام أندرويد (مثل SM-T585) تحتوي على Android بدون كلمة Mobile
  const isAndroidTablet = isAndroid && !hasMobileToken && uaDataMobile !== true;
  const isTabletDevice = isIPad || /Tablet|PlayBook|Silk/i.test(ua) || isAndroidTablet;

  if (isTabletDevice) {
    return false;
  }

  // التحقق الصريح من الهواتف المحمولة (أندرويد مع كلمة Mobile أو هواتف iPhone/غيرها)
  const isPhoneUA =
    /webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
    (isAndroid && hasMobileToken) ||
    uaDataMobile === true;

  if (isPhoneUA) {
    return true;
  }

  // استخدام البُعد الأكبر للشاشة للتمييز عند عدم وجود UA صريح، لتجنب حظر التابلت في الوضع الرأسي (< 768px)
  const screenWidth =
    typeof window.screen?.width === 'number' && window.screen.width > 0 ? window.screen.width : window.innerWidth;
  const screenHeight =
    typeof window.screen?.height === 'number' && window.screen.height > 0 ? window.screen.height : window.innerHeight;
  const maxScreenDim = Math.max(screenWidth, screenHeight, window.innerWidth, window.innerHeight);

  if (maxScreenDim >= 900) {
    return false;
  }

  return window.innerWidth < 768;
}

/**
 * React hook to reactively track whether the device is a mobile phone.
 */
export function useIsMobilePhone(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobilePhoneDevice());

  useEffect(() => {
    const handleCheck = () => {
      setIsMobile(isMobilePhoneDevice());
    };

    window.addEventListener('resize', handleCheck);
    window.addEventListener('orientationchange', handleCheck);

    return () => {
      window.removeEventListener('resize', handleCheck);
      window.removeEventListener('orientationchange', handleCheck);
    };
  }, []);

  return isMobile;
}

/**
 * Determines whether the app is currently running inside the developer preview
 * (AI Studio `ais-dev-*` host or local dev server) rather than the end-user / shared (`ais-pre-*` or production) environment.
 */
export function isDeveloperPreviewMode(): boolean {
  if (typeof window === 'undefined') return false;
  const hostname = window.location.hostname.toLowerCase();
  if (hostname.startsWith('ais-pre-')) return false;
  if (
    hostname.startsWith('ais-dev-') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1'
  ) {
    return true;
  }
  return Boolean(import.meta.env.DEV);
}

