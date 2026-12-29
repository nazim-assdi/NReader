import * as XLSX from 'xlsx';
import type { CellCoord, ParsedSheet, ParsedWorkbook, SpreadsheetCell } from '../types/document';

export function colIndexToLetter(index: number): string {
  let col = index;
  let label = '';
  while (col >= 0) {
    label = String.fromCharCode((col % 26) + 65) + label;
    col = Math.floor(col / 26) - 1;
  }
  return label;
}

export function formatCellRef(row: number, col: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function parseWorkbookBuffer(buffer: ArrayBuffer): ParsedWorkbook {
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellFormula: true,
    cellDates: true,
    cellNF: true,
  });

  const sheets: ParsedSheet[] = workbook.SheetNames.map((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet || !worksheet['!ref']) {
      return {
        name: sheetName,
        rows: [],
        colCount: 0,
        rowCount: 0,
        colWidths: [],
      };
    }

    const range = XLSX.utils.decode_range(worksheet['!ref']);
    const maxRows = Math.min(range.e.r - range.s.r + 1, 5000);
    const maxCols = Math.min(range.e.c - range.s.c + 1, 80);

    const rows: SpreadsheetCell[][] = [];
    const colWidths: number[] = new Array(maxCols).fill(112);

    for (let r = 0; r < maxRows; r++) {
      const rowCells: SpreadsheetCell[] = [];
      for (let c = 0; c < maxCols; c++) {
        const addr = XLSX.utils.encode_cell({ r: range.s.r + r, c: range.s.c + c });
        const cell = worksheet[addr] as XLSX.CellObject | undefined;
        if (!cell) {
          rowCells.push({ raw: null, formatted: '', type: 'empty' });
          continue;
        }

        const formatted = cell.w !== undefined ? String(cell.w) : formatFallbackValue(cell.v);
        const formula = cell.f ? `=${cell.f}` : undefined;

        let type: SpreadsheetCell['type'] = 'string';
        let raw: SpreadsheetCell['raw'] = formatted;

        if (typeof cell.v === 'number') {
          type = 'number';
          raw = cell.v;
        } else if (typeof cell.v === 'boolean') {
          type = 'boolean';
          raw = cell.v;
        } else if (cell.v instanceof Date) {
          type = 'string';
          raw = formatted;
        } else if (cell.v === undefined || cell.v === null || formatted === '') {
          type = 'empty';
          raw = null;
        }

        rowCells.push({ raw, formatted, formula, type });

        const estimatedWidth = Math.min(280, Math.max(88, formatted.length * 8.4 + 26));
        if (estimatedWidth > colWidths[c]) {
          colWidths[c] = Math.round(estimatedWidth);
        }
      }
      rows.push(rowCells);
    }

    const customCols = worksheet['!cols'];
    if (Array.isArray(customCols)) {
      customCols.forEach((colInfo, idx) => {
        if (idx < maxCols && colInfo && typeof colInfo.wpx === 'number') {
          colWidths[idx] = Math.min(340, Math.max(76, Math.round(colInfo.wpx)));
        }
      });
    }

    return {
      name: sheetName,
      rows,
      colCount: maxCols,
      rowCount: maxRows,
      colWidths,
    };
  });

  return {
    sheets,
    sheetNames: workbook.SheetNames,
  };
}

function formatFallbackValue(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) {
    return v.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (typeof v === 'number') {
    return Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  return String(v);
}

export function findMatchingCells(rows: SpreadsheetCell[][], query: string): CellCoord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: CellCoord[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell.formatted.toLowerCase().includes(q) || (cell.formula && cell.formula.toLowerCase().includes(q))) {
        matches.push({ row: r, col: c });
      }
    }
  }
  return matches;
}

export type SortDirection = 'asc' | 'desc' | null;

export function sortSheetDataRows(
  rows: SpreadsheetCell[][],
  headerRowCount: number,
  colIndex: number,
  direction: SortDirection
): SpreadsheetCell[][] {
  if (!direction || colIndex < 0 || rows.length <= headerRowCount) {
    return rows;
  }

  const header = rows.slice(0, headerRowCount);
  const body = [...rows.slice(headerRowCount)];

  body.sort((a, b) => {
    const cellA = a[colIndex];
    const cellB = b[colIndex];
    const emptyA = !cellA || cellA.type === 'empty' || cellA.formatted.trim() === '';
    const emptyB = !cellB || cellB.type === 'empty' || cellB.formatted.trim() === '';
    if (emptyA && emptyB) return 0;
    if (emptyA) return 1;
    if (emptyB) return -1;

    const numA = cellA.type === 'number' ? Number(cellA.raw) : parseNumericString(cellA.formatted);
    const numB = cellB.type === 'number' ? Number(cellB.raw) : parseNumericString(cellB.formatted);

    let cmp = 0;
    if (numA !== null && numB !== null) {
      cmp = numA - numB;
    } else {
      cmp = cellA.formatted.localeCompare(cellB.formatted, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    }
    return direction === 'asc' ? cmp : -cmp;
  });

  return [...header, ...body];
}

export function parseNumericString(value: string): number | null {
  const cleaned = value.trim().replace(/[$,£€¥৳\s,]/g, '').replace(/%$/, '');
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface ColumnSummaryStats {
  nonEmptyCount: number;
  numericCount: number;
  sum: number;
  average: number;
  min: number;
  max: number;
}

export function calculateColumnStats(
  rows: SpreadsheetCell[][],
  colIndex: number,
  skipFirstRow = true
): ColumnSummaryStats | null {
  if (colIndex < 0) return null;
  const startRow = skipFirstRow && rows.length > 1 ? 1 : 0;
  let nonEmptyCount = 0;
  const nums: number[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const cell = rows[r]?.[colIndex];
    if (!cell || cell.type === 'empty' || cell.formatted.trim() === '') continue;
    nonEmptyCount++;
    const n = cell.type === 'number' ? Number(cell.raw) : parseNumericString(cell.formatted);
    if (n !== null && Number.isFinite(n)) {
      nums.push(n);
    }
  }

  if (nums.length === 0) return null;
  const sum = nums.reduce((acc, v) => acc + v, 0);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return {
    nonEmptyCount,
    numericCount: nums.length,
    sum,
    average: sum / nums.length,
    min,
    max,
  };
}
