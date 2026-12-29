import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWords,
  estimateReadTime,
  filterAndSortDocuments,
  formatFileSize,
  formatRelativeDate,
  getCategoryForExtension,
  getFileExtension,
  getMostRecentDocument,
  isSafeUrl,
  isSupportedExtension,
  rowsToCsv,
  sanitizeCsvCell,
} from './fileHelpers';
import type { DocumentItem } from '../types/document';

test('getFileExtension and isSupportedExtension identify valid office formats', () => {
  assert.equal(getFileExtension('Report.PDF'), 'pdf');
  assert.equal(getFileExtension('Budget 2026.xlsx'), 'xlsx');
  assert.equal(getFileExtension('noext'), '');
  assert.equal(isSupportedExtension('docx'), true);
  assert.equal(isSupportedExtension('csv'), true);
  assert.equal(isSupportedExtension('exe'), false);
  assert.equal(getCategoryForExtension('pdf'), 'pdf');
  assert.equal(getCategoryForExtension('xlsx'), 'spreadsheet');
  assert.equal(getCategoryForExtension('csv'), 'spreadsheet');
  assert.equal(getCategoryForExtension('docx'), 'document');
  assert.equal(getCategoryForExtension('md'), 'document');
});

test('formatFileSize formats bytes cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(15_360), '15 KB');
  assert.equal(formatFileSize(2_500_000), '2.4 MB');
});

test('formatRelativeDate returns readable timestamps', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeDate(now - 20_000, now), 'Just now');
  assert.equal(formatRelativeDate(now - 5 * 60_000, now), '5m ago');
  assert.equal(formatRelativeDate(now - 3 * 3_600_000, now), '3h ago');
  assert.equal(formatRelativeDate(now - 28 * 3_600_000, now), 'Yesterday');
});

test('sanitizeCsvCell escapes quotes and guards formula injection', () => {
  assert.equal(sanitizeCsvCell('Revenue, Q4'), '"Revenue, Q4"');
  assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), '\'=SUM(A1:A5)');
  assert.equal(rowsToCsv([['Name', 'Amount'], ['Alpha', '120']]), 'Name,Amount\r\nAlpha,120');
});

test('filterAndSortDocuments filters by category, starred, and query', () => {
  const docs: DocumentItem[] = [
    {
      id: '1',
      name: 'Annual Governance Report.pdf',
      extension: 'pdf',
      category: 'pdf',
      sizeBytes: 300000,
      updatedAt: 1000,
      lastOpenedAt: 3000,
      starred: true,
      source: 'uploaded',
      metaSummary: '4 pages',
    },
    {
      id: '2',
      name: 'Q4 Financial Summary.xlsx',
      extension: 'xlsx',
      category: 'spreadsheet',
      sizeBytes: 50000,
      updatedAt: 2000,
      lastOpenedAt: null,
      starred: false,
      source: 'uploaded',
      metaSummary: '3 sheets',
    },
    {
      id: '3',
      name: 'Service Agreement.docx',
      extension: 'docx',
      category: 'document',
      sizeBytes: 120000,
      updatedAt: 1500,
      lastOpenedAt: 2500,
      starred: false,
      source: 'uploaded',
      metaSummary: '850 words',
    },
  ];

  assert.equal(filterAndSortDocuments(docs, 'spreadsheet', '', 'recent').length, 1);
  assert.equal(filterAndSortDocuments(docs, 'starred', '', 'recent')[0].id, '1');
  assert.equal(filterAndSortDocuments(docs, 'all', 'governance', 'recent')[0].id, '1');
  assert.equal(filterAndSortDocuments(docs, 'all', '', 'name')[0].id, '1');
  assert.equal(filterAndSortDocuments(docs, 'all', '', 'size')[0].id, '1');
});

test('isSafeUrl allows safe protocols and rejects javascript urls', () => {
  assert.equal(isSafeUrl('https://example.com'), true);
  assert.equal(isSafeUrl('mailto:info@example.com'), true);
  assert.equal(isSafeUrl('#section-1'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
});

test('countWords handles spacing cleanly', () => {
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('One   two\nthree'), 3);
});

test('estimateReadTime computes reading time for PDFs and docs and skips spreadsheets', () => {
  assert.equal(estimateReadTime({ category: 'document', metaSummary: '385 words' }), '2 min read');
  assert.equal(estimateReadTime({ category: 'pdf', metaSummary: '4 pages' }), '6 min read');
  assert.equal(estimateReadTime({ category: 'spreadsheet', metaSummary: '3 sheets' }), null);
});

test('getMostRecentDocument returns the latest opened document', () => {
  const docs: DocumentItem[] = [
    {
      id: 'a',
      name: 'A.pdf',
      extension: 'pdf',
      category: 'pdf',
      sizeBytes: 100,
      updatedAt: 10,
      lastOpenedAt: 200,
      starred: false,
      source: 'uploaded',
      metaSummary: '1 page',
    },
    {
      id: 'b',
      name: 'B.docx',
      extension: 'docx',
      category: 'document',
      sizeBytes: 100,
      updatedAt: 20,
      lastOpenedAt: 500,
      starred: false,
      source: 'uploaded',
      metaSummary: '100 words',
    },
    {
      id: 'c',
      name: 'C.md',
      extension: 'md',
      category: 'document',
      sizeBytes: 100,
      updatedAt: 30,
      lastOpenedAt: null,
      starred: false,
      source: 'uploaded',
      metaSummary: '50 words',
    },
  ];
  assert.equal(getMostRecentDocument(docs)?.id, 'b');
  assert.equal(getMostRecentDocument([docs[2]]), null);
});
