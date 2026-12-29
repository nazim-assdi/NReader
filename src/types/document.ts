export type DocumentCategory = 'pdf' | 'spreadsheet' | 'document';

export type SupportedExtension = 'pdf' | 'xlsx' | 'xls' | 'csv' | 'docx' | 'doc' | 'txt' | 'md';

export type LibraryFilter = 'all' | 'document' | 'spreadsheet' | 'pdf' | 'starred';

export type SortOption = 'recent' | 'name' | 'size' | 'type';

export type ViewMode = 'list' | 'grid';

export type AppTheme = 'light' | 'sepia';

export type PaperTheme = 'paper' | 'crisp' | 'sepia';

export type ReadingFont = 'sans' | 'serif';

export interface DocumentItem {
  id: string;
  name: string;
  extension: SupportedExtension;
  category: DocumentCategory;
  sizeBytes: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  starred: boolean;
  source: 'uploaded';
  /** Secondary summary metric shown in unboxed metadata row (e.g. "4 pages", "3 sheets", "1,240 words") */
  metaSummary: string;
  /** Optional raw binary stored in memory/IndexedDB for real parsing */
  data?: ArrayBuffer;
  /** Optional pre-extracted text for plain text/markdown documents */
  textContent?: string;
  /** Optional pre-rendered HTML (already sanitized) */
  htmlContent?: string;
}

export interface SpreadsheetCell {
  raw: string | number | boolean | null;
  formatted: string;
  formula?: string;
  type: 'string' | 'number' | 'boolean' | 'empty';
}

export interface ParsedSheet {
  name: string;
  rows: SpreadsheetCell[][];
  colCount: number;
  rowCount: number;
  colWidths: number[];
}

export interface ParsedWorkbook {
  sheets: ParsedSheet[];
  sheetNames: string[];
}

export interface ReaderPreferences {
  appTheme: AppTheme;
  paperTheme: PaperTheme;
  readingFont: ReadingFont;
  fontSizePx: number;
  viewMode: ViewMode;
  sortBy: SortOption;
}

export interface TocHeading {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

export interface CellCoord {
  row: number;
  col: number;
}
