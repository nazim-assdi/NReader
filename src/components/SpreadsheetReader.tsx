import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type { AppTheme, CellCoord, DocumentItem, ParsedWorkbook } from '../types/document';
import { rowsToCsv } from '../utils/fileHelpers';
import {
  calculateColumnStats,
  colIndexToLetter,
  findMatchingCells,
  formatCellRef,
  parseWorkbookBuffer,
  sortSheetDataRows,
  type SortDirection,
} from '../utils/spreadsheet';

interface SpreadsheetReaderProps {
  doc: DocumentItem;
  appTheme: AppTheme;
  onToggleTheme: () => void;
  onBack: () => void;
  onToggleStar: (id: string) => void;
}

export function SpreadsheetReader({ doc, appTheme, onToggleTheme, onBack, onToggleStar }: SpreadsheetReaderProps) {
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [selectedCell, setSelectedCell] = useState<CellCoord>({ row: 0, col: 0 });
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [sortCol, setSortCol] = useState<number>(-1);
  const [sortDir, setSortDir] = useState<SortDirection>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setError(null);
    setActiveSheetIdx(0);
    setSelectedCell({ row: 0, col: 0 });
    setSortCol(-1);
    setSortDir(null);
    setSearchQuery('');

    if (!doc.data) {
      setError('This spreadsheet contains no readable data.');
      setWorkbook(null);
      return;
    }

    try {
      const parsed = parseWorkbookBuffer(doc.data.slice(0));
      setWorkbook(parsed);
    } catch (err) {
      setError(
        err instanceof Error ? `Unable to parse workbook: ${err.message}` : 'Unable to parse spreadsheet.'
      );
      setWorkbook(null);
    }
  }, [doc.id, doc.data]);

  const activeSheet = workbook?.sheets[activeSheetIdx] ?? null;

  const displayedRows = useMemo(() => {
    if (!activeSheet) return [];
    if (sortCol < 0 || !sortDir) return activeSheet.rows;
    return sortSheetDataRows(activeSheet.rows, 1, sortCol, sortDir);
  }, [activeSheet, sortCol, sortDir]);

  const matches = useMemo(
    () => findMatchingCells(displayedRows, searchQuery),
    [displayedRows, searchQuery]
  );

  const matchSet = useMemo(() => {
    const s = new Set<string>();
    for (const m of matches) s.add(`${m.row}:${m.col}`);
    return s;
  }, [matches]);

  useEffect(() => {
    setActiveMatchIdx(0);
    if (matches.length > 0) {
      setSelectedCell(matches[0]);
    }
  }, [searchQuery, activeSheetIdx]);

  const handleSortColumn = (colIdx: number) => {
    if (sortCol !== colIdx) {
      setSortCol(colIdx);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(-1);
      setSortDir(null);
    }
  };

  const handleSheetChange = (idx: number) => {
    setActiveSheetIdx(idx);
    setSelectedCell({ row: 0, col: 0 });
    setSortCol(-1);
    setSortDir(null);
  };

  const jumpToMatch = (delta: number) => {
    if (matches.length === 0) return;
    const nextIdx = (activeMatchIdx + delta + matches.length) % matches.length;
    setActiveMatchIdx(nextIdx);
    setSelectedCell(matches[nextIdx]);
  };

  const selectedCellObj = displayedRows[selectedCell.row]?.[selectedCell.col] ?? null;

  const colStats = useMemo(
    () => calculateColumnStats(displayedRows, selectedCell.col, true),
    [displayedRows, selectedCell.col]
  );

  const handleExportCsv = () => {
    if (!activeSheet) return;
    const csv = rowsToCsv(displayedRows.map((row) => row.map((c) => c.formatted)));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const baseName = doc.name.replace(/\.(xlsx|xls|csv)$/i, '');
    a.href = url;
    a.download = `${baseName} - ${activeSheet.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatStat = (n: number) => {
    if (Math.abs(n) >= 1000) {
      return n.toLocaleString('en-US', { maximumFractionDigits: 1 });
    }
    return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  };

  const activeMatchCoord = matches[activeMatchIdx];

  return (
    <div className="h-[100dvh] min-h-0 overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-ink)] transition-colors">
      {/* Compact Sticky Header (52px) */}
      <header className="h-[52px] shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border-line)] px-2 sm:px-4 flex items-center justify-between gap-2 z-30 transition-colors">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to library"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-ink)] hover:bg-[var(--bg-surface-subtle)] transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 pr-2">
            <h1 className="text-sm font-semibold text-[var(--text-ink)] truncate">{doc.name}</h1>
            <p className="text-[11px] text-[var(--text-muted)] leading-none mt-0.5 tabular-nums hidden sm:block">
              Excel · {workbook ? `${workbook.sheetNames.length} sheets` : doc.metaSummary}
              {activeSheet ? ` · ${activeSheet.rowCount} rows × ${activeSheet.colCount} cols` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={appTheme === 'sepia' ? 'Switch to light theme' : 'Switch to sepia theme'}
            title={appTheme === 'sepia' ? 'Light theme' : 'Sepia theme'}
            className="min-w-[40px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            {appTheme === 'sepia' ? (
              <Sun className="w-[18px] h-[18px] text-[var(--accent)]" />
            ) : (
              <BookOpen className="w-[18px] h-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => {
                const next = !prev;
                if (next) setTimeout(() => searchInputRef.current?.focus(), 60);
                return next;
              });
            }}
            aria-label="Search cells"
            aria-pressed={showSearch}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors ${
              showSearch
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!activeSheet}
            aria-label="Export active sheet as CSV"
            title="Export CSV"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-35 transition-colors"
          >
            <Download className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onToggleStar(doc.id)}
            aria-label={doc.starred ? 'Remove star' : 'Star workbook'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <Star
              className={`w-[18px] h-[18px] ${
                doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {showSearch && (
        <div className="bg-[var(--bg-surface)] border-b border-[var(--border-line)] px-3 sm:px-4 py-2 flex items-center gap-2 z-20 shrink-0 transition-colors">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cell values or formulas..."
              aria-label="Search cell values"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-line)] text-sm text-[var(--text-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)]"
            />
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            {searchQuery.trim()
              ? matches.length > 0
                ? `${activeMatchIdx + 1}/${matches.length}`
                : '0'
              : ''}
          </span>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => jumpToMatch(-1)}
            aria-label="Previous match"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => jumpToMatch(1)}
            aria-label="Next match"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowSearch(false);
            }}
            aria-label="Close cell search"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formula / Cell Inspection Bar */}
      {activeSheet && (
        <div className="bg-[var(--bg-row-alt)] border-b border-[var(--border-line)] px-3 sm:px-4 h-10 shrink-0 flex items-center gap-2.5 text-xs overflow-x-auto no-scrollbar transition-colors">
          <span
            data-testid="formula-cell-ref"
            className="font-mono font-medium text-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 rounded shrink-0 tabular-nums"
          >
            {formatCellRef(selectedCell.row, selectedCell.col)}
          </span>
          <span className="text-[var(--text-muted)] font-mono select-none shrink-0" aria-hidden="true">
            fx
          </span>
          <span
            data-testid="formula-bar-value"
            className="font-mono text-[var(--text-ink)] truncate flex-1 min-w-[120px]"
            title={selectedCellObj?.formula ?? selectedCellObj?.formatted ?? ''}
          >
            {selectedCellObj?.formula
              ? `${selectedCellObj.formula}  →  ${selectedCellObj.formatted}`
              : selectedCellObj?.formatted || '—'}
          </span>

          {colStats && (
            <div className="hidden md:flex items-center gap-3 pl-3 border-l border-[var(--border-line)] text-[11px] text-[var(--text-secondary)] font-mono tabular-nums shrink-0">
              <span>Sum {formatStat(colStats.sum)}</span>
              <span>Avg {formatStat(colStats.average)}</span>
              <span>Min {formatStat(colStats.min)}</span>
              <span>Max {formatStat(colStats.max)}</span>
            </div>
          )}
        </div>
      )}

      {/* Error State or Grid */}
      {error ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div role="alert" className="max-w-md w-full bg-[var(--bg-surface)] border border-[#FECDCA] rounded-2xl p-6 text-center">
            <p className="text-sm font-semibold text-[#B42318]">Could not open spreadsheet</p>
            <p className="text-sm text-[var(--text-muted)] mt-1.5">{error}</p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[var(--accent)] text-white text-sm font-medium"
            >
              Return to Library
            </button>
          </div>
        </div>
      ) : !activeSheet || activeSheet.rowCount === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-sm text-[var(--text-muted)]">
          This sheet is empty.
        </div>
      ) : (
        <div className="flex-1 min-h-0 min-w-0 overflow-auto folio-scroll overscroll-contain bg-[var(--bg-surface)] transition-colors">
          <table className="border-collapse text-[13px] w-max min-w-full">
            <thead className="sticky top-0 z-20">
              <tr>
                {/* Corner index cell */}
                <th
                  scope="col"
                  className="sticky left-0 z-30 w-11 min-w-[44px] h-9 bg-[var(--bg-header-cell)] border-b border-r border-[var(--border-strong)] text-[11px] font-mono font-medium text-[var(--text-muted)]"
                  aria-label="Row number"
                />
                {Array.from({ length: activeSheet.colCount }, (_, cIdx) => {
                  const isSorted = sortCol === cIdx && sortDir !== null;
                  const width = activeSheet.colWidths[cIdx] ?? 116;
                  return (
                    <th
                      key={cIdx}
                      scope="col"
                      style={{ width, minWidth: width }}
                      className="h-9 bg-[var(--bg-header-cell)] border-b border-r border-[var(--border-strong)] p-0 select-none"
                    >
                      <button
                        type="button"
                        onClick={() => handleSortColumn(cIdx)}
                        aria-label={`Sort column ${colIndexToLetter(cIdx)}`}
                        className={`w-full h-full px-2 flex items-center justify-center gap-1 text-[11px] font-mono font-medium transition-colors ${
                          isSorted
                            ? 'text-[var(--accent)] bg-[var(--bg-surface-hover)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                        }`}
                      >
                        <span>{colIndexToLetter(cIdx)}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          )
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row, rIdx) => {
                const isHeaderRow = rIdx === 0;
                return (
                  <tr
                    key={rIdx}
                    className={
                      isHeaderRow
                        ? 'bg-[var(--bg-row-alt)]'
                        : rIdx % 2 === 0
                          ? 'bg-[var(--bg-row-alt)]'
                          : 'bg-[var(--bg-surface)]'
                    }
                  >
                    <th
                      scope="row"
                      className="sticky left-0 z-10 w-11 min-w-[44px] h-9 bg-[var(--bg-header-cell)] border-b border-r border-[var(--border-line)] text-[11px] font-mono font-normal text-[var(--text-muted)] tabular-nums select-none"
                    >
                      {rIdx + 1}
                    </th>
                    {row.map((cell, cIdx) => {
                      const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                      const key = `${rIdx}:${cIdx}`;
                      const isMatch = matchSet.has(key);
                      const isActiveMatch =
                        activeMatchCoord &&
                        activeMatchCoord.row === rIdx &&
                        activeMatchCoord.col === cIdx;
                      const isRightAligned = cell.type === 'number';

                      return (
                        <td
                          key={cIdx}
                          onClick={() => setSelectedCell({ row: rIdx, col: cIdx })}
                          className={`h-9 px-2.5 border-b border-r border-[var(--border-cell)] whitespace-nowrap cursor-cell transition-colors ${
                            isRightAligned ? 'text-right font-mono tabular-nums text-[12.5px]' : 'text-left'
                          } ${isHeaderRow ? 'font-semibold text-[var(--text-ink)]' : 'text-[var(--text-ink)]'} ${
                            isActiveMatch
                              ? 'bg-[#FDE68A] ring-2 ring-inset ring-[#D97706]'
                              : isMatch
                                ? 'bg-[#FEF9C3]'
                                : isSelected
                                  ? 'bg-[var(--accent-soft)] ring-2 ring-inset ring-[var(--accent)]'
                                  : ''
                          }`}
                        >
                          {cell.formatted}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Compact Mobile Stats Strip when numeric column selected */}
      {colStats && (
        <div className="md:hidden bg-[var(--bg-row-alt)] border-t border-[var(--border-line)] px-3 py-1.5 flex items-center gap-4 text-[11px] font-mono text-[var(--text-secondary)] tabular-nums overflow-x-auto no-scrollbar shrink-0">
          <span>Sum: {formatStat(colStats.sum)}</span>
          <span>Avg: {formatStat(colStats.average)}</span>
          <span>Count: {colStats.numericCount}</span>
        </div>
      )}

      {/* Bottom Sheet Tabs (Excel style) */}
      {workbook && workbook.sheetNames.length > 0 && (
        <footer
          aria-label="Workbook sheets"
          className="shrink-0 bg-[var(--bg-canvas)] border-t border-[var(--border-line)] px-2 sm:px-4 pb-safe z-20 transition-colors"
        >
          <div className="flex items-center gap-1 h-[48px] overflow-x-auto no-scrollbar">
            {workbook.sheetNames.map((name, idx) => {
              const active = idx === activeSheetIdx;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleSheetChange(idx)}
                  aria-current={active ? 'true' : undefined}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors border ${
                    active
                      ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[#0E6E3A] font-semibold shadow-[0_1px_2px_rgba(17,24,39,0.05)]'
                      : 'bg-transparent border-transparent text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-surface)]/60 hover:text-[var(--text-ink)]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </footer>
      )}
    </div>
  );
}
