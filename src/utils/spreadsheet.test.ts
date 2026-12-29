import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  calculateColumnStats,
  colIndexToLetter,
  findMatchingCells,
  formatCellRef,
  parseNumericString,
  parseWorkbookBuffer,
  sortSheetDataRows,
} from './spreadsheet';
import type { SpreadsheetCell } from '../types/document';

test('colIndexToLetter and formatCellRef produce Excel coordinates', () => {
  assert.equal(colIndexToLetter(0), 'A');
  assert.equal(colIndexToLetter(25), 'Z');
  assert.equal(colIndexToLetter(26), 'AA');
  assert.equal(formatCellRef(0, 0), 'A1');
  assert.equal(formatCellRef(4, 2), 'C5');
});

test('parseWorkbookBuffer reads sheets, values, and formulas', () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Department', 'Budget', 'Spent'],
    ['Engineering', 120000, 98000],
    ['Marketing', 80000, 74500],
  ]);
  ws['D1'] = { t: 's', v: 'Remaining' };
  ws['D2'] = { t: 'n', v: 22000, f: 'B2-C2' };
  ws['!ref'] = 'A1:D3';
  XLSX.utils.book_append_sheet(wb, ws, 'Summary');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsed = parseWorkbookBuffer(out);

  assert.deepEqual(parsed.sheetNames, ['Summary']);
  assert.equal(parsed.sheets[0].rowCount, 3);
  assert.equal(parsed.sheets[0].colCount, 4);
  assert.equal(parsed.sheets[0].rows[1][0].formatted, 'Engineering');
  assert.equal(parsed.sheets[0].rows[1][3].formula, '=B2-C2');
});

test('findMatchingCells finds text and formula hits', () => {
  const rows: SpreadsheetCell[][] = [
    [
      { raw: 'Dept', formatted: 'Dept', type: 'string' },
      { raw: 'Cost', formatted: 'Cost', type: 'string' },
    ],
    [
      { raw: 'Marketing', formatted: 'Marketing', type: 'string' },
      { raw: 500, formatted: '$500', formula: '=SUM(C1:C4)', type: 'number' },
    ],
  ];

  assert.deepEqual(findMatchingCells(rows, 'market'), [{ row: 1, col: 0 }]);
  assert.deepEqual(findMatchingCells(rows, 'sum'), [{ row: 1, col: 1 }]);
});

test('sortSheetDataRows sorts numeric columns while preserving header row', () => {
  const rows: SpreadsheetCell[][] = [
    [
      { raw: 'Item', formatted: 'Item', type: 'string' },
      { raw: 'Amount', formatted: 'Amount', type: 'string' },
    ],
    [
      { raw: 'Beta', formatted: 'Beta', type: 'string' },
      { raw: 300, formatted: '$300', type: 'number' },
    ],
    [
      { raw: 'Alpha', formatted: 'Alpha', type: 'string' },
      { raw: 50, formatted: '$50', type: 'number' },
    ],
  ];

  const asc = sortSheetDataRows(rows, 1, 1, 'asc');
  assert.equal(asc[0][0].formatted, 'Item');
  assert.equal(asc[1][0].formatted, 'Alpha');

  const desc = sortSheetDataRows(rows, 1, 1, 'desc');
  assert.equal(desc[1][0].formatted, 'Beta');
});

test('calculateColumnStats computes sum, avg, min, max', () => {
  const rows: SpreadsheetCell[][] = [
    [{ raw: 'Revenue', formatted: 'Revenue', type: 'string' }],
    [{ raw: 100, formatted: '$100', type: 'number' }],
    [{ raw: 200, formatted: '$200', type: 'number' }],
    [{ raw: 300, formatted: '$300', type: 'number' }],
  ];
  const stats = calculateColumnStats(rows, 0, true);
  assert.ok(stats);
  assert.equal(stats.numericCount, 3);
  assert.equal(stats.sum, 600);
  assert.equal(stats.average, 200);
  assert.equal(stats.min, 100);
  assert.equal(stats.max, 300);
  assert.equal(parseNumericString('$1,250.50'), 1250.5);
});
