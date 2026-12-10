import React from 'react';
import { Copy, ClipboardPaste, Trash2, X } from 'lucide-react';
import { formatNumberDigits, NumberLang } from '../utils/numberLangHelper';
import { NormalizedGridBounds } from '../hooks/useScoreGridClipboard';
import { requireSystemAdminPassword } from '../utils/systemAdminPassword';

interface GridClipboardOverlayProps {
  normalizedSelection: NormalizedGridBounds | null;
  isMultiCellSelected: boolean;
  toastMessage: string | null;
  numberLang: NumberLang;
  onCopy: () => void;
  onPaste: () => void;
  onClear: () => void;
  onCancelSelection: () => void;
}

export const GridClipboardOverlay: React.FC<GridClipboardOverlayProps> = ({
  normalizedSelection,
  isMultiCellSelected,
  toastMessage,
  numberLang,
  onCopy,
  onPaste,
  onClear,
  onCancelSelection,
}) => {
  if (!isMultiCellSelected && !toastMessage) return null;

  return (
    <div
      data-grid-clipboard-toolbar="true"
      dir="rtl"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[95] flex flex-col items-center gap-2 pointer-events-none"
    >
      {toastMessage && (
        <div className="pointer-events-auto px-4 py-2 rounded-xl border-2 border-slate-900 bg-slate-900 text-white text-sm font-black shadow-xl">
          {toastMessage}
        </div>
      )}

      {isMultiCellSelected && normalizedSelection && (
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-xl border-2 border-slate-900 bg-white/95 backdrop-blur-sm shadow-2xl">
          <span className="text-xs sm:text-sm font-black text-slate-900 whitespace-nowrap pl-1">
            المحدد : {formatNumberDigits(normalizedSelection.cellCount, numberLang)} خلية{' '}
            <span className="text-slate-500 font-bold mr-1">
              ( {formatNumberDigits(normalizedSelection.rowCount, numberLang)} × {formatNumberDigits(normalizedSelection.colCount, numberLang)} )
            </span>
          </span>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onCopy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border-2 border-slate-900 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-colors active:scale-95"
            title="نسخ الخلايا المحددة (Ctrl+C)"
          >
            <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>نسخ</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onPaste}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border-2 border-slate-900 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black transition-colors active:scale-95"
            title="لصق في الخلايا المحددة (Ctrl+V)"
          >
            <ClipboardPaste className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>لصق</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={async () => {
              const authorized = await requireSystemAdminPassword({
                description: 'يرجى إدخال كلمة مرور مدير النظام لمسح بيانات الخلايا المحددة.',
              });
              if (!authorized) return;
              onClear();
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-slate-900 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-black transition-colors active:scale-95"
            title="مسح الخلايا المحددة (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>مسح</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onCancelSelection}
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            title="إلغاء التحديد (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
