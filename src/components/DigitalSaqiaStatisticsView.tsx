import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, BarChart3, ClipboardList, FileDown } from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { Language, SchoolData } from '../types';
import { DigitalSaqiaInstance } from '../utils/saqiaCommitteeSync';
import { SaqiaStaffMember } from './DigitalSaqiaStaffModal';
import { SaqiaStageSemesterBanner } from './SaqiaCornerRibbon';
import { SaqiaDocumentHeader, type SaqiaReportSession } from './DigitalSaqiaReportsModal';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

const ARABIC_MONTH_NAMES = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function toArabicDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]);
}

function parseSortableDate(rawDate: string): {
  isoKey: string;
  day: number;
  month: number;
  year: number;
} | null {
  const trimmed = (rawDate || '').trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        isoKey: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        day,
        month,
        year,
      };
    }
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        isoKey: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        day,
        month,
        year,
      };
    }
  }

  return null;
}

function formatArabicMonthDate(rawDate: string): string {
  const parsed = parseSortableDate(rawDate);
  if (!parsed) return (rawDate || '').trim() || '—';
  const monthName = ARABIC_MONTH_NAMES[parsed.month - 1] || '';
  return `${toArabicDigits(parsed.day)} ${monthName} ${toArabicDigits(parsed.year)}`;
}

function buildStatsSemesterLabel(semester?: string): string {
  if (semester === 'retake') {
    return 'الدور الثانى 2026 - 2027';
  }
  if (semester === 'second') {
    return 'الدور الأول - الفصل الدراسي الثانى 2026 - 2027';
  }
  return 'الدور الأول - الفصل الدراسي الأول 2026 - 2027';
}

export interface ParticipationStatRow {
  serial: number;
  name: string;
  count: number;
}

export interface ParticipationSection {
  id: string;
  title: string;
  countColumnLabel: string;
  emptyMessage: string;
  rows: ParticipationStatRow[];
}

function sortParticipationMap(map: Map<string, number>): ParticipationStatRow[] {
  return Array.from(map.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'ar');
    })
    .map(([name, count], idx) => ({
      serial: idx + 1,
      name,
      count,
    }));
}

interface PdfPageSectionChunk {
  id: string;
  title: string;
  isContinuation: boolean;
  countColumnLabel: string;
  emptyMessage: string;
  rows: ParticipationStatRow[];
}

interface PdfPagePlan {
  pageIndex: number;
  includeHeaderAndSummary: boolean;
  chunks: PdfPageSectionChunk[];
}

function buildPdfPagePlans(sections: ParticipationSection[]): PdfPagePlan[] {
  const PAGE_BUDGET = 1140;
  const HEADER_AND_SUMMARY_HEIGHT = 270;
  const TABLE_CHROME_HEIGHT = 96;
  const ROW_HEIGHT = 38;
  const EMPTY_ROW_HEIGHT = 48;

  const pages: PdfPagePlan[] = [];
  let currentPage: PdfPagePlan = {
    pageIndex: 0,
    includeHeaderAndSummary: true,
    chunks: [],
  };
  let usedHeight = HEADER_AND_SUMMARY_HEIGHT;

  const startNewPage = () => {
    pages.push(currentPage);
    currentPage = {
      pageIndex: pages.length,
      includeHeaderAndSummary: false,
      chunks: [],
    };
    usedHeight = 30;
  };

  sections.forEach((section) => {
    if (section.rows.length === 0) {
      const needed = TABLE_CHROME_HEIGHT + EMPTY_ROW_HEIGHT;
      if (usedHeight + needed > PAGE_BUDGET && currentPage.chunks.length > 0) {
        startNewPage();
      }
      currentPage.chunks.push({
        id: `${section.id}_empty`,
        title: section.title,
        isContinuation: false,
        countColumnLabel: section.countColumnLabel,
        emptyMessage: section.emptyMessage,
        rows: [],
      });
      usedHeight += needed + 18;
      return;
    }

    let cursor = 0;
    let isContinuation = false;

    while (cursor < section.rows.length) {
      const remainingBudget = PAGE_BUDGET - usedHeight - TABLE_CHROME_HEIGHT;
      const maxRowsHere = Math.floor(remainingBudget / ROW_HEIGHT);

      if (maxRowsHere < 4) {
        startNewPage();
        continue;
      }

      const sliceCount = Math.min(maxRowsHere, section.rows.length - cursor);
      const slice = section.rows.slice(cursor, cursor + sliceCount);

      currentPage.chunks.push({
        id: `${section.id}_${cursor}`,
        title: section.title,
        isContinuation,
        countColumnLabel: section.countColumnLabel,
        emptyMessage: section.emptyMessage,
        rows: slice,
      });

      usedHeight += TABLE_CHROME_HEIGHT + slice.length * ROW_HEIGHT + 20;
      cursor += sliceCount;
      isContinuation = true;

      if (cursor < section.rows.length) {
        startNewPage();
      }
    }
  });

  if (currentPage.includeHeaderAndSummary || currentPage.chunks.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

interface DigitalSaqiaStatisticsViewProps {
  schoolData: SchoolData;
  lang: Language;
  activeSaqia: DigitalSaqiaInstance | null;
  sessions: SaqiaReportSession[];
  observers: SaqiaStaffMember[];
  supervisors: SaqiaStaffMember[];
  onBack: () => void;
}

export const DigitalSaqiaStatisticsView: React.FC<DigitalSaqiaStatisticsViewProps> = ({
  schoolData,
  lang,
  activeSaqia,
  sessions,
  observers,
  supervisors,
  onBack,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const pdfContainerRef = useRef<HTMLDivElement | null>(null);

  const semesterHeader = useMemo(
    () => buildStatsSemesterLabel(schoolData.semester),
    [schoolData.semester]
  );

  const summary = useMemo(() => {
    const sortableDates = sessions
      .map((s) => ({ raw: s.date, parsed: parseSortableDate(s.date) }))
      .filter((d): d is { raw: string; parsed: NonNullable<ReturnType<typeof parseSortableDate>> } =>
        Boolean(d.parsed)
      )
      .sort((a, b) => a.parsed.isoKey.localeCompare(b.parsed.isoKey));

    const startDate =
      sortableDates.length > 0
        ? formatArabicMonthDate(sortableDates[0].raw)
        : sessions[0]?.date
        ? formatArabicMonthDate(sessions[0].date)
        : '—';

    const endDate =
      sortableDates.length > 0
        ? formatArabicMonthDate(sortableDates[sortableDates.length - 1].raw)
        : sessions.length > 0 && sessions[sessions.length - 1].date
        ? formatArabicMonthDate(sessions[sessions.length - 1].date)
        : '—';

    const uniqueSubjects = new Set<string>();
    const uniqueCommittees = new Set<string>();
    const uniqueDays = new Set<string>();

    sessions.forEach((sess) => {
      const dayKey = (sess.date || sess.day || '').trim();
      if (dayKey) uniqueDays.add(dayKey);

      sess.gradeRows.forEach((gr) => {
        const subj = (gr.subject || '').trim();
        if (subj && subj !== '—') {
          uniqueSubjects.add(subj);
        }
      });

      sess.committeeRows.forEach((cr) => {
        const cKey = (cr.committeeId || cr.committeeName || '').trim();
        if (cKey) uniqueCommittees.add(cKey);
      });
    });

    return {
      startDate,
      endDate,
      subjectsCount: uniqueSubjects.size,
      committeesCount: uniqueCommittees.size,
      examDaysCount: uniqueDays.size,
      periodsCount: sessions.length,
      observersCount: observers.length,
      supervisorsCount: supervisors.length,
    };
  }, [sessions, observers, supervisors]);

  const sections: ParticipationSection[] = useMemo(() => {
    const obsMap = new Map<string, number>();
    observers.forEach((o) => {
      const name = o.name.trim();
      if (name) obsMap.set(name, 0);
    });

    const supMap = new Map<string, number>();
    supervisors.forEach((s) => {
      const name = s.name.trim();
      if (name) supMap.set(name, 0);
    });

    const secMap = new Map<string, number>();
    const standbyObsMap = new Map<string, number>();
    const standbySupMap = new Map<string, number>();

    sessions.forEach((sess) => {
      sess.committeeRows.forEach((row) => {
        const o1 = (row.observer1Name || '').trim();
        if (o1 && o1 !== '—') {
          obsMap.set(o1, (obsMap.get(o1) || 0) + 1);
        }
        const o2 = (row.observer2Name || '').trim();
        if (o2 && o2 !== '—') {
          obsMap.set(o2, (obsMap.get(o2) || 0) + 1);
        }
      });

      sess.supervisorBlocks.forEach((blk) => {
        const sup = (blk.supervisorName || '').trim();
        if (sup && sup !== '—') {
          supMap.set(sup, (supMap.get(sup) || 0) + 1);
        }
      });

      const sec = (sess.securityOfficerName || '').trim();
      if (sec && sec !== '—') {
        secMap.set(sec, (secMap.get(sec) || 0) + 1);
      }

      sess.standbyObservers.forEach((nameRaw) => {
        const name = (nameRaw || '').trim();
        if (name && name !== '—') {
          standbyObsMap.set(name, (standbyObsMap.get(name) || 0) + 1);
        }
      });

      sess.standbySupervisors.forEach((nameRaw) => {
        const name = (nameRaw || '').trim();
        if (name && name !== '—') {
          standbySupMap.set(name, (standbySupMap.get(name) || 0) + 1);
        }
      });
    });

    return [
      {
        id: 'observers_active',
        title: 'إحصائيات المشاركة في أعمال الملاحظة',
        countColumnLabel: 'مرات المشاركة',
        emptyMessage: 'لا توجد مشاركات مسجلة في أعمال الملاحظة بعد',
        rows: sortParticipationMap(obsMap),
      },
      {
        id: 'supervisors_active',
        title: 'إحصائيات المشاركة في أعمال المراقبة',
        countColumnLabel: 'مرات المشاركة',
        emptyMessage: 'لا توجد مشاركات مسجلة في أعمال المراقبة بعد',
        rows: sortParticipationMap(supMap),
      },
      {
        id: 'security_active',
        title: 'إحصائيات المشاركة في أعمال أمن اللجان',
        countColumnLabel: 'مرات المشاركة',
        emptyMessage: 'لم يتم تحديد مسئول أمن لجان في الفترات بعد',
        rows: sortParticipationMap(secMap),
      },
      {
        id: 'observers_standby',
        title: 'إحصائيات الاحتياطيين في اعمال الملاحظة',
        countColumnLabel: 'مرات المشاركة - احتياطيا',
        emptyMessage: 'لا يوجد ملاحظون احتياطي في الفترات',
        rows: sortParticipationMap(standbyObsMap),
      },
      {
        id: 'supervisors_standby',
        title: 'إحصائيات الاحتياطيين في اعمال المراقبة',
        countColumnLabel: 'مرات المشاركة - احتياطيا',
        emptyMessage: 'لا يوجد مراقبون احتياطي في الفترات',
        rows: sortParticipationMap(standbySupMap),
      },
    ];
  }, [sessions, observers, supervisors]);

  const pdfPages = useMemo(() => buildPdfPagePlans(sections), [sections]);

  const handleExportPdf = async () => {
    const container = pdfContainerRef.current;
    if (!container) return;
    setIsExportingPdf(true);

    await new Promise((r) => setTimeout(r, 140));

    try {
      const pageNodes = Array.from<HTMLElement>(
        container.querySelectorAll('.saqia-stats-pdf-page')
      );
      if (pageNodes.length === 0) return;

      const pdf = new jsPDF('portrait', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableW = pageW - margin * 2;
      const printableH = pageH - margin * 2;

      let fontEmbedCSS: string | undefined;
      try {
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          const fontCssUrl =
            'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap';
          const res = await fetch(fontCssUrl, { mode: 'cors' });
          if (res.ok) {
            let cssText = await res.text();
            const urlMatches = Array.from(cssText.matchAll(/url\((https:\/\/[^)]+)\)/g));
            const uniqueUrls = Array.from(new Set(urlMatches.map((m) => m[1])));
            const replacements = await Promise.all(
              uniqueUrls.map(async (u) => {
                try {
                  const fontRes = await fetch(u, { mode: 'cors' });
                  if (!fontRes.ok) return [u, ''] as const;
                  const blob = await fontRes.blob();
                  const dataUrl = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () =>
                      resolve(typeof reader.result === 'string' ? reader.result : '');
                    reader.onerror = () => resolve('');
                    reader.readAsDataURL(blob);
                  });
                  return [u, dataUrl] as const;
                } catch {
                  return [u, ''] as const;
                }
              })
            );
            for (const [origUrl, dataUrl] of replacements) {
              if (dataUrl) {
                cssText = cssText.split(origUrl).join(dataUrl);
              }
            }
            if (cssText.includes('data:')) {
              fontEmbedCSS = cssText;
            }
          }
        }
      } catch {
        fontEmbedCSS = undefined;
      }

      let isFirst = true;
      for (const node of pageNodes) {
        const dataUrl = await toPng(node, {
          quality: 0.98,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
        });
        const imgProps = pdf.getImageProperties(dataUrl);
        const scaledH = (imgProps.height * printableW) / imgProps.width;

        if (!isFirst) {
          pdf.addPage();
        }
        isFirst = false;

        if (scaledH <= printableH) {
          pdf.addImage(dataUrl, 'PNG', margin, margin, printableW, scaledH);
        } else {
          const fitScale = printableH / scaledH;
          const fitW = printableW * fitScale;
          const offsetX = margin + (printableW - fitW) / 2;
          pdf.addImage(dataUrl, 'PNG', offsetX, margin, fitW, printableH);
        }
      }

      const safeSaqiaName = (activeSaqia?.name || 'الساقية_الرقمية').replace(
        /[/\\?%*:|"<>]/g,
        '_'
      );
      pdf.save(`إحصائيات_${safeSaqiaName}.pdf`);
    } catch (err) {
      console.error('Statistics PDF export failed:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const renderGeneralStatsTable = () => (
    <div className="mb-7">
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="w-5 h-5 text-purple-700 shrink-0" />
        <h2 className="text-base sm:text-lg font-black text-slate-900">إحصائيات عامة</h2>
      </div>

      <div className="rounded-xl border-[1.5px] border-black overflow-hidden bg-white">
        <table className="w-full border-collapse text-center text-xs sm:text-sm">
          <tbody>
            <tr className="bg-[#e2e8f0] font-black text-slate-900">
              <th className="py-2.5 px-3 border-b border-l border-black w-1/4">بداية الامتحانات</th>
              <th className="py-2.5 px-3 border-b border-l border-black w-1/4">نهاية الامتحانات</th>
              <th className="py-2.5 px-3 border-b border-l border-black w-1/4">المواد الدراسية</th>
              <th className="py-2.5 px-3 border-b border-black w-1/4">اللجان</th>
            </tr>
            <tr className="bg-white font-black text-black tabular-nums">
              <td className="py-3 px-3 border-b border-l border-black">{summary.startDate}</td>
              <td className="py-3 px-3 border-b border-l border-black">{summary.endDate}</td>
              <td className="py-3 px-3 border-b border-l border-black">{summary.subjectsCount}</td>
              <td className="py-3 px-3 border-b border-black">{summary.committeesCount}</td>
            </tr>
            <tr className="bg-[#e2e8f0] font-black text-slate-900">
              <th className="py-2.5 px-3 border-b border-l border-black">ايام الامتحانات الفعلية</th>
              <th className="py-2.5 px-3 border-b border-l border-black">الفترات</th>
              <th className="py-2.5 px-3 border-b border-l border-black">الملاحظين</th>
              <th className="py-2.5 px-3 border-b border-black">المراقبين</th>
            </tr>
            <tr className="bg-white font-black text-black tabular-nums">
              <td className="py-3 px-3 border-l border-black">{summary.examDaysCount}</td>
              <td className="py-3 px-3 border-l border-black">{summary.periodsCount}</td>
              <td className="py-3 px-3 border-l border-black">{summary.observersCount}</td>
              <td className="py-3 px-3">{summary.supervisorsCount}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden" dir="rtl">
      {/* Top Gradient Header Bar with ONLY 2 buttons: تصدير PDF and عودة */}
      <div className="w-full shrink-0 bg-[linear-gradient(90deg,#fde047_0%,#fef08a_28%,#a7f3d0_62%,#22d3ee_100%)] border-b-2 border-black shadow-md px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 h-[44px] bg-white/95 backdrop-blur-sm border-2 border-black/80 rounded-xl px-4 shadow-sm">
          <BarChart3 className="w-4 h-4 text-purple-700 shrink-0" />
          <span className="text-sm sm:text-base font-black text-slate-900 whitespace-nowrap">
            إحصائيات الساقية{activeSaqia?.name ? ` - ${activeSaqia.name}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="h-[44px] px-5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-black text-sm sm:text-base flex items-center gap-1.5 border-2 border-black/80 shadow-md cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>{isExportingPdf ? 'جار التصدير...' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm sm:text-base flex items-center gap-1.5 border-2 border-black/80 shadow-md cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span>عودة</span>
          </button>
        </div>
      </div>

      <SaqiaStageSemesterBanner schoolData={schoolData} lang={lang} />

      {/* Main Scrollable Statistics Document Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-6 bg-[#e2e8f0]">
        <div className="w-full max-w-[960px] mx-auto bg-white rounded-[18px] px-4 py-5 sm:px-8 sm:py-7 text-black shadow-sm flex flex-col gap-2">
          {/* Document Header */}
          <SaqiaDocumentHeader
            schoolData={schoolData}
            activeSaqia={activeSaqia}
            lang={lang}
            semesterHeader={semesterHeader}
          />

          {/* 1. إحصائيات عامة */}
          {renderGeneralStatsTable()}

          {/* 2..6 Participation Tables */}
          <div className="flex flex-col gap-7">
            {sections.map((section) => (
              <section key={section.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-center gap-2">
                  <ClipboardList className="w-5 h-5 text-indigo-700 shrink-0" />
                  <h3 className="text-base sm:text-lg font-black text-slate-900 text-center">
                    {section.title}
                  </h3>
                </div>

                <div className="rounded-xl border-[1.5px] border-black overflow-hidden bg-white shadow-xs">
                  <div className="max-h-[340px] overflow-y-auto custom-scrollbar">
                    <table className="w-full border-collapse text-center text-xs sm:text-sm">
                      <thead className="sticky top-0 z-10 bg-[#eef2ff] text-black font-black">
                        <tr>
                          <th className="py-3 px-3 w-[14%] border-b border-l border-black">م</th>
                          <th className="py-3 px-4 w-[58%] border-b border-l border-black">الاسم</th>
                          <th className="py-3 px-3 w-[28%] border-b border-black">{section.countColumnLabel}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={3}
                              className="py-6 px-4 text-xs sm:text-sm font-bold text-slate-500 text-center"
                            >
                              {section.emptyMessage}
                            </td>
                          </tr>
                        ) : (
                          section.rows.map((row, idx) => {
                            const isLast = idx === section.rows.length - 1;
                            return (
                              <tr
                                key={`${section.id}_${row.name}_${row.serial}`}
                                className={idx % 2 === 1 ? 'bg-slate-50/75' : 'bg-white'}
                              >
                                <td
                                  className={`py-2.5 px-3 font-bold text-black tabular-nums border-l border-black ${
                                    isLast ? '' : 'border-b border-black'
                                  }`}
                                >
                                  {row.serial}
                                </td>
                                <td
                                  className={`py-2.5 px-4 font-bold text-black border-l border-black ${
                                    isLast ? '' : 'border-b border-black'
                                  }`}
                                >
                                  {row.name}
                                </td>
                                <td
                                  className={`py-2.5 px-3 tabular-nums ${
                                    isLast ? '' : 'border-b border-black'
                                  }`}
                                >
                                  <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full bg-emerald-100/80 text-emerald-800 font-black text-xs">
                                    {row.count}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {/* Off-screen Paginated A4 PDF Export Container */}
      <div
        ref={pdfContainerRef}
        className="fixed left-[-99999px] top-0 w-[920px] pointer-events-none opacity-0"
        aria-hidden="true"
      >
        {pdfPages.map((page, pIdx) => (
          <div
            key={`stats_pdf_page_${page.pageIndex}`}
            dir="rtl"
            className="saqia-stats-pdf-page w-[920px] bg-white px-7 py-6 text-black"
          >
            <div className="px-2 py-1 bg-white">
              {/* Header */}
              <SaqiaDocumentHeader
                schoolData={schoolData}
                activeSaqia={activeSaqia}
                lang={lang}
                semesterHeader={semesterHeader}
              />

              {page.includeHeaderAndSummary && renderGeneralStatsTable()}

              <div className="flex flex-col gap-5">
                {page.chunks.map((chunk) => (
                  <div key={chunk.id} className="flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-2">
                      <ClipboardList className="w-4 h-4 text-indigo-700 shrink-0" />
                      <h3 className="text-base font-black text-slate-900 text-center">
                        {chunk.isContinuation ? `تتمة - ${chunk.title}` : chunk.title}
                      </h3>
                    </div>

                    <div className="rounded-xl border-[1.5px] border-black overflow-hidden bg-white">
                      <table className="w-full border-collapse text-center text-xs">
                        <thead className="bg-[#eef2ff] text-black font-black">
                          <tr>
                            <th className="py-2.5 px-3 w-[14%] border-b border-l border-black">م</th>
                            <th className="py-2.5 px-4 w-[58%] border-b border-l border-black">الاسم</th>
                            <th className="py-2.5 px-3 w-[28%] border-b border-black">{chunk.countColumnLabel}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {chunk.rows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={3}
                                className="py-4 px-4 text-xs font-bold text-slate-500 text-center"
                              >
                                {chunk.emptyMessage}
                              </td>
                            </tr>
                          ) : (
                            chunk.rows.map((row, idx) => {
                              const isLast = idx === chunk.rows.length - 1;
                              return (
                                <tr
                                  key={`${chunk.id}_${row.serial}`}
                                  className={idx % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'}
                                >
                                  <td
                                    className={`py-2 px-3 font-bold text-black tabular-nums border-l border-black ${
                                      isLast ? '' : 'border-b border-black'
                                    }`}
                                  >
                                    {row.serial}
                                  </td>
                                  <td
                                    className={`py-2 px-4 font-bold text-black border-l border-black ${
                                      isLast ? '' : 'border-b border-black'
                                    }`}
                                  >
                                    {row.name}
                                  </td>
                                  <td
                                    className={`py-2 px-3 tabular-nums ${
                                      isLast ? '' : 'border-b border-black'
                                    }`}
                                  >
                                    <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">
                                      {row.count}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-2 border-t border-slate-200 text-center text-[11px] font-bold text-slate-500 tabular-nums">
                صفحة {pIdx + 1} من {pdfPages.length}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
