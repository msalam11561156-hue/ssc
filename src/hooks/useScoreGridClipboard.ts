import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { formatNumberDigits, NumberLang } from '../utils/numberLangHelper';

export interface GridCoord {
  row: number;
  col: number;
}

export interface GridSelection {
  anchor: GridCoord;
  focus: GridCoord;
}

export interface NormalizedGridBounds {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
  rowCount: number;
  colCount: number;
  cellCount: number;
  isMultiCell: boolean;
}

export interface GridCellUpdate {
  row: number;
  col: number;
  value: string;
}

export function parseClipboardGrid(text: string): string[][] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const stripped = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  if (stripped === '') return [['']];
  return stripped.split('\n').map((rowStr) => rowStr.split('\t'));
}

export function formatClipboardGrid(grid: string[][]): string {
  return grid.map((row) => row.join('\t')).join('\n');
}

function computeNormalizedBounds(
  sel: GridSelection | null,
  rowCount: number,
  colCount: number
): NormalizedGridBounds | null {
  if (!sel || rowCount <= 0 || colCount <= 0) return null;
  const minRow = Math.max(0, Math.min(sel.anchor.row, sel.focus.row));
  const maxRow = Math.min(rowCount - 1, Math.max(sel.anchor.row, sel.focus.row));
  const minCol = Math.max(0, Math.min(sel.anchor.col, sel.focus.col));
  const maxCol = Math.min(colCount - 1, Math.max(sel.anchor.col, sel.focus.col));
  if (minRow > maxRow || minCol > maxCol) return null;
  const rows = maxRow - minRow + 1;
  const cols = maxCol - minCol + 1;
  return {
    minRow,
    maxRow,
    minCol,
    maxCol,
    rowCount: rows,
    colCount: cols,
    cellCount: rows * cols,
    isMultiCell: rows > 1 || cols > 1,
  };
}

interface UseScoreGridClipboardOptions {
  rowCount: number;
  colCount: number;
  isRtl?: boolean;
  tableRef: React.RefObject<HTMLTableElement | null>;
  getCellCopyValue: (row: number, col: number) => string;
  applyGridPaste: (updates: GridCellUpdate[]) => number;
  getCellElementById?: (row: number, col: number) => HTMLElement | null;
  onScrollCellIntoView?: (el: HTMLElement | null) => void;
  disabled?: boolean;
  numberLang?: NumberLang;
}

export function useScoreGridClipboard({
  rowCount,
  colCount,
  isRtl = true,
  tableRef,
  getCellCopyValue,
  applyGridPaste,
  getCellElementById,
  onScrollCellIntoView,
  disabled = false,
  numberLang = 'ar',
}: UseScoreGridClipboardOptions) {
  const [selection, setSelectionState] = useState<GridSelection | null>(null);
  const selectionRef = useRef<GridSelection | null>(null);
  const [copiedBounds, setCopiedBounds] = useState<NormalizedGridBounds | null>(null);
  const copiedBoundsRef = useRef<NormalizedGridBounds | null>(null);
  const internalClipboardRef = useRef<string | null>(null);
  const inlineEditingCellRef = useRef<GridCoord | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const rowCountRef = useRef(rowCount);
  rowCountRef.current = rowCount;
  const colCountRef = useRef(colCount);
  colCountRef.current = colCount;
  const getCellCopyValueRef = useRef(getCellCopyValue);
  getCellCopyValueRef.current = getCellCopyValue;
  const applyGridPasteRef = useRef(applyGridPaste);
  applyGridPasteRef.current = applyGridPaste;
  const getCellElementByIdRef = useRef(getCellElementById);
  getCellElementByIdRef.current = getCellElementById;
  const onScrollCellIntoViewRef = useRef(onScrollCellIntoView);
  onScrollCellIntoViewRef.current = onScrollCellIntoView;

  const setSelection = useCallback((next: GridSelection | null) => {
    selectionRef.current = next;
    setSelectionState(next);
  }, []);

  const updateCopiedBounds = useCallback((next: NormalizedGridBounds | null) => {
    copiedBoundsRef.current = next;
    setCopiedBounds(next);
  }, []);

  const getCurrentBounds = useCallback((): NormalizedGridBounds | null => {
    return computeNormalizedBounds(selectionRef.current, rowCountRef.current, colCountRef.current);
  }, []);

  const focusCellElement = useCallback((row: number, col: number, selectText = true) => {
    const el = getCellElementByIdRef.current?.(row, col) ?? null;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    if (selectText && el instanceof HTMLInputElement && !el.readOnly) {
      try {
        el.select();
      } catch {}
    }
    onScrollCellIntoViewRef.current?.(el);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Clamp or clear selection when table dimensions shrink
  useEffect(() => {
    const cur = selectionRef.current;
    if (!cur) return;
    if (rowCount <= 0 || colCount <= 0) {
      setSelection(null);
      updateCopiedBounds(null);
      return;
    }
    const maxR = rowCount - 1;
    const maxC = colCount - 1;
    const clampedAnchor = {
      row: Math.max(0, Math.min(maxR, cur.anchor.row)),
      col: Math.max(0, Math.min(maxC, cur.anchor.col)),
    };
    const clampedFocus = {
      row: Math.max(0, Math.min(maxR, cur.focus.row)),
      col: Math.max(0, Math.min(maxC, cur.focus.col)),
    };
    if (
      clampedAnchor.row !== cur.anchor.row ||
      clampedAnchor.col !== cur.anchor.col ||
      clampedFocus.row !== cur.focus.row ||
      clampedFocus.col !== cur.focus.col
    ) {
      setSelection({ anchor: clampedAnchor, focus: clampedFocus });
    }
  }, [rowCount, colCount, setSelection, updateCopiedBounds]);

  const normalizedSelection: NormalizedGridBounds | null = useMemo(
    () => computeNormalizedBounds(selection, rowCount, colCount),
    [selection, rowCount, colCount]
  );

  const isCellSelected = useCallback(
    (row: number, col: number): boolean => {
      if (!normalizedSelection || !normalizedSelection.isMultiCell) return false;
      return (
        row >= normalizedSelection.minRow &&
        row <= normalizedSelection.maxRow &&
        col >= normalizedSelection.minCol &&
        col <= normalizedSelection.maxCol
      );
    },
    [normalizedSelection]
  );

  const getCellSelectionStyle = useCallback(
    (row: number, col: number, borderColor = '#1d4ed8'): React.CSSProperties | undefined => {
      const style: React.CSSProperties = {};

      if (normalizedSelection?.isMultiCell) {
        const { minRow, maxRow, minCol, maxCol } = normalizedSelection;
        if (row >= minRow && row <= maxRow && col >= minCol && col <= maxCol) {
          const shadows: string[] = [];
          if (row === minRow) shadows.push(`inset 0 2.5px 0 0 ${borderColor}`);
          if (row === maxRow) shadows.push(`inset 0 -2.5px 0 0 ${borderColor}`);
          if (col === minCol) {
            shadows.push(isRtl ? `inset -2.5px 0 0 0 ${borderColor}` : `inset 2.5px 0 0 0 ${borderColor}`);
          }
          if (col === maxCol) {
            shadows.push(isRtl ? `inset 2.5px 0 0 0 ${borderColor}` : `inset -2.5px 0 0 0 ${borderColor}`);
          }
          if (shadows.length > 0) {
            style.boxShadow = shadows.join(', ');
          }
        }
      }

      if (copiedBounds) {
        const { minRow, maxRow, minCol, maxCol } = copiedBounds;
        if (row >= minRow && row <= maxRow && col >= minCol && col <= maxCol) {
          const images: string[] = [];
          const positions: string[] = [];
          const sizes: string[] = [];
          const repeats: string[] = [];
          const dashColor = '#059669';

          if (row === minRow) {
            images.push(`repeating-linear-gradient(to right, ${dashColor} 0 6px, transparent 6px 10px)`);
            positions.push('0 0');
            sizes.push('100% 2.5px');
            repeats.push('no-repeat');
          }
          if (row === maxRow) {
            images.push(`repeating-linear-gradient(to right, ${dashColor} 0 6px, transparent 6px 10px)`);
            positions.push('0 100%');
            sizes.push('100% 2.5px');
            repeats.push('no-repeat');
          }
          const isLeftEdge = isRtl ? col === maxCol : col === minCol;
          const isRightEdge = isRtl ? col === minCol : col === maxCol;
          if (isLeftEdge) {
            images.push(`repeating-linear-gradient(to bottom, ${dashColor} 0 6px, transparent 6px 10px)`);
            positions.push('0 0');
            sizes.push('2.5px 100%');
            repeats.push('no-repeat');
          }
          if (isRightEdge) {
            images.push(`repeating-linear-gradient(to bottom, ${dashColor} 0 6px, transparent 6px 10px)`);
            positions.push('100% 0');
            sizes.push('2.5px 100%');
            repeats.push('no-repeat');
          }

          if (images.length > 0) {
            style.backgroundImage = images.join(', ');
            style.backgroundPosition = positions.join(', ');
            style.backgroundSize = sizes.join(', ');
            style.backgroundRepeat = repeats.join(', ');
          }
        }
      }

      return Object.keys(style).length > 0 ? style : undefined;
    },
    [normalizedSelection, copiedBounds, isRtl]
  );

  const isCellSelectionAnchor = useCallback(
    (row: number, col: number): boolean => {
      if (!normalizedSelection || !normalizedSelection.isMultiCell || !selection) return false;
      return selection.anchor.row === row && selection.anchor.col === col;
    },
    [normalizedSelection, selection]
  );

  const clearSelection = useCallback(() => {
    isDraggingRef.current = false;
    inlineEditingCellRef.current = null;
    setIsDragging(false);
    setSelection(null);
  }, [setSelection]);

  const setSingleCellSelection = useCallback(
    (row: number, col: number) => {
      inlineEditingCellRef.current = null;
      setSelection({ anchor: { row, col }, focus: { row, col } });
    },
    [setSelection]
  );

  const buildSelectedTsv = useCallback((bounds: NormalizedGridBounds): string => {
    const matrix: string[][] = [];
    for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
      const rowVals: string[] = [];
      for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
        rowVals.push(getCellCopyValueRef.current(r, c));
      }
      matrix.push(rowVals);
    }
    return formatClipboardGrid(matrix);
  }, []);

  const writeTextToClipboardSyncFirst = useCallback(async (text: string): Promise<boolean> => {
    let copiedSync = false;
    try {
      const prevActive = document.activeElement as HTMLElement | null;
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      copiedSync = document.execCommand('copy');
      document.body.removeChild(ta);
      if (prevActive && typeof prevActive.focus === 'function') {
        try {
          prevActive.focus({ preventScroll: true });
        } catch {
          prevActive.focus();
        }
      }
    } catch {
      copiedSync = false;
    }

    if (copiedSync) {
      return true;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Ignored; internal clipboard remains active
    }
    return false;
  }, []);

  const copySelectedRange = useCallback(async (): Promise<boolean> => {
    const bounds = getCurrentBounds();
    if (!bounds) return false;
    const tsv = buildSelectedTsv(bounds);
    internalClipboardRef.current = tsv;
    updateCopiedBounds(bounds);
    await writeTextToClipboardSyncFirst(tsv);
    showToast(
      bounds.isMultiCell
        ? `تم نسخ ${formatNumberDigits(bounds.cellCount, numberLang)} خلية`
        : 'تم نسخ الخلية'
    );
    return true;
  }, [getCurrentBounds, buildSelectedTsv, updateCopiedBounds, writeTextToClipboardSyncFirst, showToast, numberLang]);

  const clearSelectedRange = useCallback(() => {
    const bounds = getCurrentBounds();
    if (!bounds) return 0;
    const updates: GridCellUpdate[] = [];
    for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
      for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
        updates.push({ row: r, col: c, value: '' });
      }
    }
    const count = applyGridPasteRef.current(updates);
    updateCopiedBounds(null);
    if (count > 0) {
      showToast(`تم مسح ${formatNumberDigits(count, numberLang)} خلية`);
    }
    return count;
  }, [getCurrentBounds, updateCopiedBounds, showToast, numberLang]);

  const pasteFromClipboardText = useCallback(
    (text: string, fallbackStart?: GridCoord): boolean => {
      if (disabled || rowCount <= 0 || colCount <= 0) return false;
      const grid = parseClipboardGrid(text);
      if (grid.length === 0) return false;

      const bounds = getCurrentBounds();
      const updates: GridCellUpdate[] = [];
      let startRow = 0;
      let startCol = 0;
      let endRow = 0;
      let endCol = 0;

      if (bounds?.isMultiCell) {
        // Strict Excel-safe range paste:
        // 1. NEVER repeat/tile values if copied grid is smaller than the selected range.
        // 2. Clip strictly to [bounds.minRow..bounds.maxRow] x [bounds.minCol..bounds.maxCol]
        //    and ignore any copied rows/columns exceeding the selected range.
        startRow = bounds.minRow;
        startCol = bounds.minCol;
        endRow = startRow;
        endCol = startCol;

        const maxAllowedRows = Math.min(grid.length, bounds.rowCount);
        for (let rOff = 0; rOff < maxAllowedRows; rOff++) {
          const targetR = startRow + rOff;
          if (targetR >= rowCount || targetR > bounds.maxRow) break;
          const rowCells = grid[rOff];
          const maxAllowedCols = Math.min(rowCells.length, bounds.colCount);
          for (let cOff = 0; cOff < maxAllowedCols; cOff++) {
            const targetC = startCol + cOff;
            if (targetC >= colCount || targetC > bounds.maxCol) break;
            updates.push({ row: targetR, col: targetC, value: rowCells[cOff] });
            endRow = Math.max(endRow, targetR);
            endCol = Math.max(endCol, targetC);
          }
        }
      } else {
        // Single active cell origin: paste 1:1 from active cell within table limits,
        // ignoring anything past the end of rows/columns.
        const origin = fallbackStart || bounds?.anchor || { row: 0, col: 0 };
        startRow = Math.max(0, Math.min(rowCount - 1, origin.row));
        startCol = Math.max(0, Math.min(colCount - 1, origin.col));
        endRow = startRow;
        endCol = startCol;

        for (let rOff = 0; rOff < grid.length; rOff++) {
          const targetR = startRow + rOff;
          if (targetR >= rowCount) break;
          const rowCells = grid[rOff];
          for (let cOff = 0; cOff < rowCells.length; cOff++) {
            const targetC = startCol + cOff;
            if (targetC >= colCount) break;
            updates.push({ row: targetR, col: targetC, value: rowCells[cOff] });
            endRow = Math.max(endRow, targetR);
            endCol = Math.max(endCol, targetC);
          }
        }
      }

      if (updates.length === 0) return false;
      inlineEditingCellRef.current = null;
      const appliedCount = applyGridPasteRef.current(updates);
      const nextSelection = {
        anchor: { row: startRow, col: startCol },
        focus: { row: endRow, col: endCol },
      };
      setSelection(nextSelection);

      const pastedMulti = endRow > startRow || endCol > startCol;
      if (pastedMulti) {
        if (tableRef.current) {
          try {
            tableRef.current.focus({ preventScroll: true });
          } catch {
            tableRef.current.focus();
          }
        }
      } else {
        window.requestAnimationFrame(() => focusCellElement(startRow, startCol, true));
      }

      const ignoredExcess =
        bounds?.isMultiCell &&
        (grid.length > bounds.rowCount || grid.some((r) => r.length > bounds.colCount));

      if (appliedCount > 0) {
        if (ignoredExcess) {
          showToast(
            `تم لصق ${formatNumberDigits(appliedCount, numberLang)} خلية داخل النطاق المحدد وتجاهل الزائد`
          );
        } else {
          showToast(
            appliedCount > 1
              ? `تم لصق ${formatNumberDigits(appliedCount, numberLang)} خلية`
              : 'تم لصق الدرجة'
          );
        }
      }
      return true;
    },
    [disabled, rowCount, colCount, getCurrentBounds, setSelection, tableRef, focusCellElement, showToast, numberLang]
  );

  const handleToolbarPaste = useCallback(async () => {
    let textFromSystem: string | null = null;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const read = await navigator.clipboard.readText();
        if (read !== undefined && read !== null && read !== '') {
          textFromSystem = read;
        }
      }
    } catch {
      // Permission denied or unsupported inside iframe — fallback to internal clipboard
    }

    const textToPaste = textFromSystem !== null ? textFromSystem : internalClipboardRef.current;
    if (textToPaste !== null && textToPaste !== '') {
      if (textFromSystem !== null && textFromSystem !== internalClipboardRef.current) {
        updateCopiedBounds(null);
      }
      pasteFromClipboardText(textToPaste);
      return;
    }
    showToast('اضغط Ctrl+V للصق من الحافظة');
  }, [pasteFromClipboardText, updateCopiedBounds, showToast]);

  const updateDragFocusTo = useCallback(
    (row: number, col: number) => {
      if (!isDraggingRef.current || disabled) return;
      const current = selectionRef.current;
      if (!current) return;
      const clampedRow = Math.max(0, Math.min(rowCountRef.current - 1, row));
      const clampedCol = Math.max(0, Math.min(colCountRef.current - 1, col));
      if (clampedRow !== current.anchor.row || clampedCol !== current.anchor.col) {
        try {
          window.getSelection()?.removeAllRanges();
        } catch {}
      }
      if (clampedRow !== current.focus.row || clampedCol !== current.focus.col) {
        setSelection({ anchor: current.anchor, focus: { row: clampedRow, col: clampedCol } });
      }
    },
    [disabled, setSelection]
  );

  const handleCellMouseDown = useCallback(
    (e: React.MouseEvent, row: number, col: number) => {
      if (disabled || e.button !== 0) return;
      const targetEl = e.target as HTMLElement | null;
      const isSelectEl = targetEl?.tagName === 'SELECT';

      if (e.shiftKey && selectionRef.current) {
        e.preventDefault();
        inlineEditingCellRef.current = null;
        setSelection({ anchor: selectionRef.current.anchor, focus: { row, col } });
        if (tableRef.current) {
          try {
            tableRef.current.focus({ preventScroll: true });
          } catch {
            tableRef.current.focus();
          }
        }
        return;
      }

      // Double-click inside the active input enters inline caret editing mode (like Excel)
      if (
        e.detail >= 2 &&
        targetEl instanceof HTMLInputElement &&
        !targetEl.readOnly &&
        document.activeElement === targetEl
      ) {
        inlineEditingCellRef.current = { row, col };
        isDraggingRef.current = false;
        setIsDragging(false);
        return;
      }

      inlineEditingCellRef.current = null;
      if (!isSelectEl) {
        // Prevent browser text-drag inside <input> so multi-cell dragging works identically to Excel
        e.preventDefault();
      }
      isDraggingRef.current = true;
      setIsDragging(true);
      setSelection({ anchor: { row, col }, focus: { row, col } });
    },
    [disabled, setSelection, tableRef]
  );

  const handleCellMouseEnter = useCallback(
    (row: number, col: number) => {
      updateDragFocusTo(row, col);
    },
    [updateDragFocusTo]
  );

  const handleCellFocus = useCallback(
    (row: number, col: number) => {
      if (isDraggingRef.current) return;
      const bounds = getCurrentBounds();
      if (bounds?.isMultiCell) return;
      setSelection({ anchor: { row, col }, focus: { row, col } });
    },
    [getCurrentBounds, setSelection]
  );

  const handleCellPaste = useCallback(
    (e: React.ClipboardEvent, row: number, col: number) => {
      if (disabled) return;
      const text = e.clipboardData.getData('text/plain') || e.clipboardData.getData('text');
      if (text === undefined || text === null || text === '') return;

      const grid = parseClipboardGrid(text);
      const isMultiPaste = grid.length > 1 || (grid.length === 1 && grid[0].length > 1);
      const targetEl = e.target as HTMLElement | null;
      const isSelectEl = targetEl?.tagName === 'SELECT';
      const hasMultiSelection = Boolean(getCurrentBounds()?.isMultiCell);

      // Only allow native partial-text paste inside <input> when user explicitly double-clicked into inline editing
      // AND is pasting a single value with a partial caret selection.
      const isInlineEditingThisCell =
        inlineEditingCellRef.current?.row === row && inlineEditingCellRef.current?.col === col;
      if (isInlineEditingThisCell && !isMultiPaste && !hasMultiSelection && !isSelectEl) {
        return;
      }

      e.preventDefault();
      if (text !== internalClipboardRef.current) {
        updateCopiedBounds(null);
      }
      internalClipboardRef.current = text;
      pasteFromClipboardText(text, { row, col });
    },
    [disabled, getCurrentBounds, pasteFromClipboardText, updateCopiedBounds]
  );

  const handleGridKeyDown = useCallback(
    (e: React.KeyboardEvent, row: number, col: number): boolean => {
      if (disabled) return false;
      const bounds = getCurrentBounds();

      if (e.key === 'F2' && e.target instanceof HTMLInputElement && !e.target.readOnly) {
        inlineEditingCellRef.current = { row, col };
        return false;
      }

      if (e.key === 'Escape') {
        if (copiedBoundsRef.current) {
          e.preventDefault();
          updateCopiedBounds(null);
          return true;
        }
        if (bounds?.isMultiCell) {
          e.preventDefault();
          setSelection({ anchor: { row, col }, focus: { row, col } });
          focusCellElement(row, col, true);
          return true;
        }
      }

      if (e.shiftKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        inlineEditingCellRef.current = null;
        const base = selectionRef.current || { anchor: { row, col }, focus: { row, col } };
        let nextRow = base.focus.row;
        let nextCol = base.focus.col;

        if (e.key === 'ArrowDown') nextRow = Math.min(rowCount - 1, nextRow + 1);
        else if (e.key === 'ArrowUp') nextRow = Math.max(0, nextRow - 1);
        else if (e.key === 'ArrowLeft') {
          nextCol = isRtl ? Math.min(colCount - 1, nextCol + 1) : Math.max(0, nextCol - 1);
        } else if (e.key === 'ArrowRight') {
          nextCol = isRtl ? Math.max(0, nextCol - 1) : Math.min(colCount - 1, nextCol + 1);
        }

        const nextSel = { anchor: base.anchor, focus: { row: nextRow, col: nextCol } };
        setSelection(nextSel);
        const edgeEl = getCellElementByIdRef.current?.(nextRow, nextCol) ?? null;
        if (edgeEl) {
          onScrollCellIntoViewRef.current?.(edgeEl);
        }
        if ((nextRow !== base.anchor.row || nextCol !== base.anchor.col) && tableRef.current) {
          try {
            tableRef.current.focus({ preventScroll: true });
          } catch {
            tableRef.current.focus();
          }
        }
        return true;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && bounds?.isMultiCell) {
        e.preventDefault();
        clearSelectedRange();
        return true;
      }

      if (e.key === 'Delete' && !(e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        clearSelectedRange();
        return true;
      }

      return false;
    },
    [disabled, rowCount, colCount, isRtl, getCurrentBounds, setSelection, updateCopiedBounds, focusCellElement, clearSelectedRange, tableRef]
  );

  // Global mouse, drag-track, & Excel clipboard event synchronization
  useEffect(() => {
    const isElementAllowed = (el: EventTarget | HTMLElement | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return true;
      if (el.closest('.fixed')) return false;
      const tag = el.tagName;
      const isFormEl = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
      if (isFormEl && tableRef.current && !tableRef.current.contains(el)) {
        return false;
      }
      return true;
    };

    const handleTableInput = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && tableRef.current?.contains(target)) {
        updateCopiedBounds(null);
      }
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || disabled) return;
      const targetEl = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null) || (e.target as HTMLElement | null);
      const cellEl = targetEl?.closest('[data-grid-row][data-grid-col]') as HTMLElement | null;
      if (!cellEl) return;
      if (tableRef.current && !tableRef.current.contains(cellEl)) return;
      const rAttr = cellEl.getAttribute('data-grid-row');
      const cAttr = cellEl.getAttribute('data-grid-col');
      if (rAttr === null || cAttr === null) return;
      const r = parseInt(rAttr, 10);
      const c = parseInt(cAttr, 10);
      if (!isNaN(r) && !isNaN(c)) {
        updateDragFocusTo(r, c);
      }
    };

    const handleWindowMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      const bounds = getCurrentBounds();
      if (!bounds) return;

      if (bounds.isMultiCell) {
        try {
          window.getSelection()?.removeAllRanges();
        } catch {}
        if (tableRef.current) {
          try {
            tableRef.current.focus({ preventScroll: true });
          } catch {
            tableRef.current.focus();
          }
        }
      } else {
        focusCellElement(bounds.minRow, bounds.minCol, true);
      }
    };

    const handleWindowMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-grid-clipboard-toolbar="true"]')) return;
      if (target.closest('[data-system-admin-modal="true"]')) return;
      if (tableRef.current && tableRef.current.contains(target)) return;
      inlineEditingCellRef.current = null;
      if (selectionRef.current) {
        setSelection(null);
      }
    };

    const handleDocumentCopy = (e: ClipboardEvent) => {
      if (disabled) return;
      const bounds = getCurrentBounds();
      if (!bounds) return;
      const active = document.activeElement as HTMLElement | null;
      if (!isElementAllowed(active)) return;
      if (!active || (tableRef.current && !tableRef.current.contains(active))) return;

      // If user explicitly entered inline editing and highlighted a partial substring, allow native copy
      if (
        !bounds.isMultiCell &&
        inlineEditingCellRef.current &&
        active instanceof HTMLInputElement &&
        active.selectionStart !== null &&
        active.selectionEnd !== null &&
        active.selectionEnd - active.selectionStart > 0 &&
        active.selectionEnd - active.selectionStart < active.value.length
      ) {
        return;
      }

      e.preventDefault();
      const tsv = buildSelectedTsv(bounds);
      internalClipboardRef.current = tsv;
      updateCopiedBounds(bounds);
      e.clipboardData?.setData('text/plain', tsv);
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(tsv).catch(() => {});
        }
      } catch {}
      showToast(
        bounds.isMultiCell
          ? `تم نسخ ${formatNumberDigits(bounds.cellCount, numberLang)} خلية`
          : 'تم نسخ الخلية'
      );
    };

    const handleDocumentCut = (e: ClipboardEvent) => {
      if (disabled) return;
      const bounds = getCurrentBounds();
      if (!bounds) return;
      const active = document.activeElement as HTMLElement | null;
      if (!isElementAllowed(active)) return;
      if (!active || (tableRef.current && !tableRef.current.contains(active))) return;

      e.preventDefault();
      const tsv = buildSelectedTsv(bounds);
      internalClipboardRef.current = tsv;
      updateCopiedBounds(null);
      e.clipboardData?.setData('text/plain', tsv);
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(tsv).catch(() => {});
        }
      } catch {}
      const updates: GridCellUpdate[] = [];
      for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
        for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
          updates.push({ row: r, col: c, value: '' });
        }
      }
      const cleared = applyGridPasteRef.current(updates);
      showToast(
        bounds.isMultiCell
          ? `تم قص ${formatNumberDigits(cleared || bounds.cellCount, numberLang)} خلية`
          : 'تم قص الخلية'
      );
    };

    const handleDocumentPaste = (e: ClipboardEvent) => {
      if (disabled || e.defaultPrevented) return;
      const active = document.activeElement as HTMLElement | null;
      if (!isElementAllowed(active)) return;
      if (
        active &&
        tableRef.current?.contains(active) &&
        (active.tagName === 'INPUT' || active.tagName === 'SELECT')
      ) {
        return;
      }
      const curSel = selectionRef.current;
      if (!curSel) return;
      const text =
        e.clipboardData?.getData('text/plain') ||
        e.clipboardData?.getData('text') ||
        internalClipboardRef.current ||
        '';
      if (text === '') return;
      e.preventDefault();
      if (text !== internalClipboardRef.current) {
        updateCopiedBounds(null);
      }
      internalClipboardRef.current = text;
      pasteFromClipboardText(text, curSel.anchor);
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const active = document.activeElement as HTMLElement | null;
      if (!isElementAllowed(active)) return;
      const isTableContainerFocused = active === tableRef.current;

      const bounds = getCurrentBounds();

      if (e.key === 'Escape') {
        if (copiedBoundsRef.current) {
          e.preventDefault();
          updateCopiedBounds(null);
          return;
        }
        if (bounds?.isMultiCell) {
          e.preventDefault();
          setSelection({
            anchor: { row: bounds.minRow, col: bounds.minCol },
            focus: { row: bounds.minRow, col: bounds.minCol },
          });
          focusCellElement(bounds.minRow, bounds.minCol, true);
          return;
        }
      }

      if (!isTableContainerFocused) return;
      const base = selectionRef.current;
      if (!base) return;

      if (e.shiftKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        let nextRow = base.focus.row;
        let nextCol = base.focus.col;
        if (e.key === 'ArrowDown') nextRow = Math.min(rowCountRef.current - 1, nextRow + 1);
        else if (e.key === 'ArrowUp') nextRow = Math.max(0, nextRow - 1);
        else if (e.key === 'ArrowLeft') {
          nextCol = isRtl ? Math.min(colCountRef.current - 1, nextCol + 1) : Math.max(0, nextCol - 1);
        } else if (e.key === 'ArrowRight') {
          nextCol = isRtl ? Math.max(0, nextCol - 1) : Math.min(colCountRef.current - 1, nextCol + 1);
        }
        setSelection({ anchor: base.anchor, focus: { row: nextRow, col: nextCol } });
        const edgeEl = getCellElementByIdRef.current?.(nextRow, nextCol) ?? null;
        if (edgeEl) {
          onScrollCellIntoViewRef.current?.(edgeEl);
        }
        return;
      }

      if (!e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab'].includes(e.key)) {
        e.preventDefault();
        let nextRow = base.anchor.row;
        let nextCol = base.anchor.col;
        if (e.key === 'ArrowDown' || e.key === 'Enter') nextRow = Math.min(rowCountRef.current - 1, nextRow + 1);
        else if (e.key === 'ArrowUp') nextRow = Math.max(0, nextRow - 1);
        else if (e.key === 'ArrowLeft') {
          nextCol = isRtl ? Math.min(colCountRef.current - 1, nextCol + 1) : Math.max(0, nextCol - 1);
        } else if (e.key === 'ArrowRight') {
          nextCol = isRtl ? Math.max(0, nextCol - 1) : Math.min(colCountRef.current - 1, nextCol + 1);
        } else if (e.key === 'Tab') {
          if (nextCol < colCountRef.current - 1) nextCol += 1;
          else if (nextRow < rowCountRef.current - 1) {
            nextRow += 1;
            nextCol = 0;
          }
        }
        setSelection({ anchor: { row: nextRow, col: nextCol }, focus: { row: nextRow, col: nextCol } });
        focusCellElement(nextRow, nextCol, true);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        clearSelectedRange();
      }
    };

    const tableEl = tableRef.current;
    tableEl?.addEventListener('input', handleTableInput);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('mousedown', handleWindowMouseDown);
    document.addEventListener('copy', handleDocumentCopy);
    document.addEventListener('cut', handleDocumentCut);
    document.addEventListener('paste', handleDocumentPaste);
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      tableEl?.removeEventListener('input', handleTableInput);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('mousedown', handleWindowMouseDown);
      document.removeEventListener('copy', handleDocumentCopy);
      document.removeEventListener('cut', handleDocumentCut);
      document.removeEventListener('paste', handleDocumentPaste);
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [
    disabled,
    isRtl,
    tableRef,
    getCurrentBounds,
    updateDragFocusTo,
    buildSelectedTsv,
    pasteFromClipboardText,
    clearSelectedRange,
    setSelection,
    updateCopiedBounds,
    focusCellElement,
    showToast,
    numberLang,
  ]);

  return {
    selection,
    normalizedSelection,
    copiedBounds,
    isMultiCellSelected: Boolean(normalizedSelection?.isMultiCell),
    isDragging,
    toastMessage,
    isCellSelected,
    getCellSelectionStyle,
    isCellSelectionAnchor,
    clearSelection,
    setSingleCellSelection,
    copySelectedRange,
    clearSelectedRange,
    handleToolbarPaste,
    pasteFromClipboardText,
    handleCellMouseDown,
    handleCellMouseEnter,
    handleCellFocus,
    handleCellPaste,
    handleGridKeyDown,
  };
}
