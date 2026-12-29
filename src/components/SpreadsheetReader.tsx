import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { CellCoord, DocumentItem, ParsedWorkbook } from '../types/document';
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
  onBack: () => void;
  onToggleStar: (id: string) => void;
}

export function SpreadsheetReader({ doc, onBack, onToggleStar }: SpreadsheetReaderProps) {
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
    <div className="h-screen flex flex-col bg-[#F6F7F9] text-[#111827]">
      {/* Compact Sticky Header (52px) */}
      <header className="h-[52px] shrink-0 bg-white border-b border-[#E2E6EC] px-2 sm:px-4 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to library"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#111827] hover:bg-[#F1F3F6] transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 pr-2">
            <h1 className="text-sm font-semibold text-[#111827] truncate">{doc.name}</h1>
            <p className="text-[11px] text-[#6B7280] leading-none mt-0.5 tabular-nums hidden sm:block">
              Excel · {workbook ? `${workbook.sheetNames.length} sheets` : doc.metaSummary}
              {activeSheet ? ` · ${activeSheet.rowCount} rows × ${activeSheet.colCount} cols` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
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
              showSearch ? 'bg-[#EEF2F7] text-[#1E3A5F]' : 'text-[#4B5563] hover:bg-[#F1F3F6]'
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
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#F1F3F6] disabled:opacity-35 transition-colors"
          >
            <Download className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onToggleStar(doc.id)}
            aria-label={doc.starred ? 'Remove star' : 'Star workbook'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#F1F3F6] transition-colors"
          >
            <Star
              className={`w-[18px] h-[18px] ${
                doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[#4B5563]'
              }`}
            />
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {showSearch && (
        <div className="bg-white border-b border-[#E2E6EC] px-3 sm:px-4 py-2 flex items-center gap-2 z-20 shrink-0">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cell values or formulas..."
              aria-label="Search cell values"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F6F7F9] border border-[#E2E6EC] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>
          <span className="text-xs font-mono text-[#6B7280] tabular-nums whitespace-nowrap">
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
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F1F3F6] disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => jumpToMatch(1)}
            aria-label="Next match"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F1F3F6] disabled:opacity-35"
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
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F1F3F6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formula / Cell Inspection Bar */}
      {activeSheet && (
        <div className="bg-[#FAFBFD] border-b border-[#E2E6EC] px-3 sm:px-4 h-10 shrink-0 flex items-center gap-2.5 text-xs overflow-x-auto no-scrollbar">
          <span
            data-testid="formula-cell-ref"
            className="font-mono font-medium text-[#1E3A5F] bg-[#EEF2F7] px-2 py-0.5 rounded shrink-0 tabular-nums"
          >
            {formatCellRef(selectedCell.row, selectedCell.col)}
          </span>
          <span className="text-[#6B7280] font-mono select-none shrink-0" aria-hidden="true">
            fx
          </span>
          <span
            data-testid="formula-bar-value"
            className="font-mono text-[#111827] truncate flex-1 min-w-[120px]"
            title={selectedCellObj?.formula ?? selectedCellObj?.formatted ?? ''}
          >
            {selectedCellObj?.formula
              ? `${selectedCellObj.formula}  →  ${selectedCellObj.formatted}`
              : selectedCellObj?.formatted || '—'}
          </span>

          {colStats && (
            <div className="hidden md:flex items-center gap-3 pl-3 border-l border-[#E2E6EC] text-[11px] text-[#4B5563] font-mono tabular-nums shrink-0">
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
          <div role="alert" className="max-w-md w-full bg-white border border-[#FECDCA] rounded-2xl p-6 text-center">
            <p className="text-sm font-semibold text-[#B42318]">Could not open spreadsheet</p>
            <p className="text-sm text-[#6B7280] mt-1.5">{error}</p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium"
            >
              Return to Library
            </button>
          </div>
        </div>
      ) : !activeSheet || activeSheet.rowCount === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#6B7280]">
          This sheet is empty.
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto folio-scroll bg-white">
          <table className="border-collapse text-[13px] w-max min-w-full">
            <thead className="sticky top-0 z-20">
              <tr>
                {/* Corner index cell */}
                <th
                  scope="col"
                  className="sticky left-0 z-30 w-11 min-w-[44px] h-9 bg-[#F1F3F6] border-b border-r border-[#CBD2DC] text-[11px] font-mono font-medium text-[#6B7280]"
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
                      className="h-9 bg-[#F1F3F6] border-b border-r border-[#CBD2DC] p-0 select-none"
                    >
                      <button
                        type="button"
                        onClick={() => handleSortColumn(cIdx)}
                        aria-label={`Sort column ${colIndexToLetter(cIdx)}`}
                        className={`w-full h-full px-2 flex items-center justify-center gap-1 text-[11px] font-mono font-medium transition-colors ${
                          isSorted
                            ? 'text-[#1E3A5F] bg-[#E5ECF4]'
                            : 'text-[#4B5563] hover:bg-[#E7EBF0]'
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
                        ? 'bg-[#F8FAFC]'
                        : rIdx % 2 === 0
                          ? 'bg-[#FCFDFE]'
                          : 'bg-white'
                    }
                  >
                    <th
                      scope="row"
                      className="sticky left-0 z-10 w-11 min-w-[44px] h-9 bg-[#F6F7F9] border-b border-r border-[#E2E6EC] text-[11px] font-mono font-normal text-[#6B7280] tabular-nums select-none"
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
                          className={`h-9 px-2.5 border-b border-r border-[#E8ECF2] whitespace-nowrap cursor-cell transition-colors ${
                            isRightAligned ? 'text-right font-mono tabular-nums text-[12.5px]' : 'text-left'
                          } ${isHeaderRow ? 'font-semibold text-[#111827]' : 'text-[#1F2937]'} ${
                            isActiveMatch
                              ? 'bg-[#FDE68A] ring-2 ring-inset ring-[#D97706]'
                              : isMatch
                                ? 'bg-[#FEF9C3]'
                                : isSelected
                                  ? 'bg-[#EEF2F7] ring-2 ring-inset ring-[#1E3A5F]'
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
        <div className="md:hidden bg-[#FAFBFD] border-t border-[#E2E6EC] px-3 py-1.5 flex items-center gap-4 text-[11px] font-mono text-[#4B5563] tabular-nums overflow-x-auto no-scrollbar shrink-0">
          <span>Sum: {formatStat(colStats.sum)}</span>
          <span>Avg: {formatStat(colStats.average)}</span>
          <span>Count: {colStats.numericCount}</span>
        </div>
      )}

      {/* Bottom Sheet Tabs (Excel style) */}
      {workbook && workbook.sheetNames.length > 0 && (
        <footer
          aria-label="Workbook sheets"
          className="shrink-0 bg-[#F6F7F9] border-t border-[#E2E6EC] px-2 sm:px-4 pb-safe z-20"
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
                      ? 'bg-white border-[#CBD2DC] text-[#0E6E3A] font-semibold shadow-[0_1px_2px_rgba(17,24,39,0.05)]'
                      : 'bg-transparent border-transparent text-[#4B5563] font-medium hover:bg-white/60 hover:text-[#111827]'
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
