import React from 'react';
import { Language, SchoolData } from '../types';
import { getStageDisplayLabel } from '../utils/saqiaCommitteeSync';

interface SaqiaCornerRibbonProps {
  schoolData: SchoolData;
  lang?: Language;
}

export function formatSaqiaStageSemesterLabel(
  schoolData: SchoolData,
  lang: Language = 'ar' as Language,
  separator = ' • '
): string {
  const stageLabel = getStageDisplayLabel(schoolData.stage, schoolData.educationType, lang);
  const semesterLabel =
    schoolData.semester === 'second'
      ? 'الفصل الدراسي الثاني'
      : schoolData.semester === 'retake'
      ? 'الدور الثاني'
      : 'الفصل الدراسي الأول';
  return `${stageLabel ? `${stageLabel}${separator}` : ''}${semesterLabel}`;
}

export const SaqiaCornerRibbon: React.FC<SaqiaCornerRibbonProps> = ({
  schoolData,
  lang = 'ar' as Language,
}) => {
  const ribbonText = formatSaqiaStageSemesterLabel(schoolData, lang, ' • ');

  return (
    <div
      className="pointer-events-none select-none absolute top-[71px] left-[-57px] sm:top-[85px] sm:left-[-71px] w-[290px] sm:w-[350px] h-[34px] sm:h-[39px] -rotate-45 z-30 flex items-center justify-center bg-[linear-gradient(90deg,#b45309_0%,#f59e0b_20%,#fef08a_50%,#f59e0b_80%,#b45309_100%)] border-y border-[#fef08a]/90 shadow-[0_8px_20px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.6)]"
      aria-label={ribbonText}
    >
      <span className="text-[11px] sm:text-[13px] font-black text-[#1c1300] tracking-tight whitespace-nowrap drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] px-6">
        {ribbonText}
      </span>
    </div>
  );
};

interface SaqiaStageSemesterBannerProps extends SaqiaCornerRibbonProps {
  className?: string;
}

export const SaqiaStageSemesterBanner: React.FC<SaqiaStageSemesterBannerProps> = ({
  schoolData,
  lang = 'ar' as Language,
  className = '',
}) => {
  const bannerText = formatSaqiaStageSemesterLabel(schoolData, lang, ' - ');

  return (
    <div
      className={`w-full shrink-0 h-[48px] sm:h-[54px] flex items-center justify-center bg-[linear-gradient(90deg,#b45309_0%,#f59e0b_20%,#fef08a_50%,#f59e0b_80%,#b45309_100%)] border-y border-[#92400e]/80 shadow-[0_2px_8px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.65)] px-4 ${className}`}
      aria-label={bannerText}
    >
      <span className="text-sm sm:text-base font-black text-[#1c1300] tracking-tight whitespace-nowrap drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]">
        {bannerText}
      </span>
    </div>
  );
};
