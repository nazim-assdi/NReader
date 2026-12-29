import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FileType2,
  FolderOpen,
  LayoutGrid,
  List,
  MoreVertical,
  Plus,
  Search,
  Star,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppTheme,
  DocumentItem,
  LibraryFilter,
  SortOption,
  ViewMode,
} from '../types/document';
import {
  estimateReadTime,
  filterAndSortDocuments,
  formatFileSize,
  formatRelativeDate,
  getCategoryLabel,
  getDisplayFormat,
  getMostRecentDocument,
} from '../utils/fileHelpers';
import { FileTypeIcon } from './FileTypeIcon';

interface LibraryViewProps {
  documents: DocumentItem[];
  filter: LibraryFilter;
  onFilterChange: (next: LibraryFilter) => void;
  searchQuery: string;
  onSearchChange: (next: string) => void;
  sortBy: SortOption;
  onSortChange: (next: SortOption) => void;
  viewMode: ViewMode;
  onViewModeChange: (next: ViewMode) => void;
  appTheme: AppTheme;
  onAppThemeChange: (next: AppTheme) => void;
  onOpenDocument: (doc: DocumentItem) => void;
  onOpenImport: () => void;
  onFilesDropped: (files: FileList) => Promise<void>;
  onToggleStar: (id: string) => void;
  onOpenDetails: (doc: DocumentItem) => void;
}

const NAV_ITEMS: Array<{ id: LibraryFilter; label: string; icon: typeof FolderOpen }> = [
  { id: 'all', label: 'All Files', icon: FolderOpen },
  { id: 'pdf', label: 'PDFs', icon: FileType2 },
  { id: 'spreadsheet', label: 'Excel', icon: FileSpreadsheet },
  { id: 'document', label: 'Docs', icon: FileText },
  { id: 'starred', label: 'Starred', icon: Star },
];

const FILTER_TITLES: Record<LibraryFilter, string> = {
  all: 'All Files',
  pdf: 'PDF Files',
  spreadsheet: 'Spreadsheets',
  document: 'Documents',
  starred: 'Starred Files',
};

export function LibraryView({
  documents,
  filter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  appTheme,
  onAppThemeChange,
  onOpenDocument,
  onOpenImport,
  onFilesDropped,
  onToggleStar,
  onOpenDetails,
}: LibraryViewProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [draggingOver, setDraggingOver] = useState(false);

  const counts: Record<LibraryFilter, number> = {
    all: documents.length,
    pdf: documents.filter((d) => d.category === 'pdf').length,
    spreadsheet: documents.filter((d) => d.category === 'spreadsheet').length,
    document: documents.filter((d) => d.category === 'document').length,
    starred: documents.filter((d) => d.starred).length,
  };

  const hasLibraryFiles = documents.length > 0;
  const visibleDocs = filterAndSortDocuments(documents, filter, searchQuery, sortBy);
  const recentDoc = filter === 'all' && !searchQuery ? getMostRecentDocument(documents) : null;
  const recentReadTime = recentDoc ? estimateReadTime(recentDoc) : null;

  // Smart "/" keyboard shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setDraggingOver(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    e.preventDefault();
    setDraggingOver(false);
    await onFilesDropped(e.dataTransfer.files);
  };

  return (
    <div
      className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-ink)] relative transition-colors"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Smart Drag-and-Drop Overlay */}
      {draggingOver && (
        <div className="fixed inset-0 z-50 bg-[var(--bg-canvas)]/90 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-sm w-full bg-[var(--bg-surface)] border-2 border-dashed border-[var(--accent)] rounded-2xl p-8 text-center shadow-lg">
            <Upload className="w-7 h-7 text-[var(--accent)] mx-auto mb-2.5" strokeWidth={1.85} />
            <div className="text-base font-semibold text-[var(--text-ink)]">Drop file to read</div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              PDF, XLSX, XLS, CSV, DOCX, TXT, or MD
            </p>
          </div>
        </div>
      )}

      {/* Desktop Executive Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[var(--bg-surface)] border-r border-[var(--border-line)] sticky top-0 h-screen transition-colors">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[var(--border-line)]">
          <img src="/nreader-icon.png" alt="" className="w-10 h-10 object-contain shrink-0 nreader-logo" />
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold tracking-tight text-[var(--text-ink)] leading-tight">NReader</div>
            <div className="text-[9px] font-semibold tracking-[0.18em] text-[var(--text-muted)] mt-0.5">DOCUMENT WORKSPACE</div>
          </div>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={onOpenImport}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>Open File</span>
          </button>
        </div>

        <nav aria-label="Library categories" className="px-3 flex-1 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onFilterChange(id)}
                className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-canvas)] hover:text-[var(--text-ink)]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
                    strokeWidth={active ? 2.1 : 1.8}
                  />
                  <span>{label}</span>
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {counts[id]}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border-line)] space-y-4">
          {/* Global Light / Sepia Theme Switch */}
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)] mb-2 px-1">
              Reading theme
            </div>
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-line)]"
              role="group"
              aria-label="App theme"
            >
              <button
                type="button"
                onClick={() => onAppThemeChange('light')}
                aria-pressed={appTheme === 'light'}
                className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  appTheme === 'light'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onAppThemeChange('sepia')}
                aria-pressed={appTheme === 'sepia'}
                className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  appTheme === 'sepia'
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-ink)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Sepia</span>
              </button>
            </div>
          </div>

          <div className="px-1 text-xs text-[var(--text-muted)] space-y-1">
            <div className="font-mono text-[11px] leading-relaxed">
              PDF · XLSX · XLS · CSV
              <br />
              DOCX · TXT · MD
            </div>
            <div className="pt-2 text-[11px] text-[var(--text-secondary)]">
              Developed by <span className="font-semibold text-[var(--text-ink)]">NTech</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Mobile Top Bar (52px) & Clean Desktop Top Bar */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-line)] px-4 lg:px-8 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden flex items-center gap-2 min-w-0">
              <img src="/nreader-icon.png" alt="" className="w-9 h-9 object-contain shrink-0 nreader-logo" />
              <span className="font-display text-[17px] font-bold tracking-tight text-[var(--text-ink)] whitespace-nowrap">NReader</span>
            </div>
            <h1 className="hidden lg:block text-lg font-semibold text-[var(--text-ink)] tracking-tight whitespace-nowrap shrink-0">
              {FILTER_TITLES[filter]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAppThemeChange(appTheme === 'sepia' ? 'light' : 'sepia')}
              aria-label={appTheme === 'sepia' ? 'Switch to light theme' : 'Switch to sepia theme'}
              title={appTheme === 'sepia' ? 'Light theme' : 'Sepia theme'}
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-ink)] transition-colors shrink-0"
            >
              {appTheme === 'sepia' ? (
                <Sun className="w-4 h-4 text-[var(--accent)]" />
              ) : (
                <BookOpen className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              aria-label="Open file from device"
              className="lg:hidden min-h-[40px] px-3.5 rounded-lg bg-[var(--accent)] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open File</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
              <span>{visibleDocs.length}</span>
              <span>{visibleDocs.length === 1 ? 'file' : 'files'}</span>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 lg:pt-7 pb-28 lg:pb-12 flex flex-col">
          {/* Mobile Section Title */}
          <div className="flex items-end justify-between mb-4 lg:hidden">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-[var(--text-ink)] tracking-tight">
                {FILTER_TITLES[filter]}
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Your files, clear and ready to read.</p>
            </div>
            {hasLibraryFiles && (
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {visibleDocs.length} {visibleDocs.length === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          {/* Search, Sort & View Controls (only shown once files exist) */}
          {hasLibraryFiles && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 mb-5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by name or format..."
                aria-label="Search library files"
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-line)] text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface-subtle)]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
              <div className="relative flex items-center">
                <label htmlFor="sort-select" className="sr-only">
                  Sort files
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as SortOption)}
                  className="appearance-none min-h-[44px] pl-3.5 pr-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-line)] text-xs font-medium text-[var(--text-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] cursor-pointer"
                >
                  <option value="recent">Sort: Recent</option>
                  <option value="name">Sort: Name</option>
                  <option value="size">Sort: Size</option>
                  <option value="type">Sort: Format</option>
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>

              <div
                className="flex items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-line)] rounded-xl"
                role="group"
                aria-label="View layout"
              >
                <button
                  type="button"
                  onClick={() => onViewModeChange('list')}
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('grid')}
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
            </div>
          )}

          {/* Smart Continue Reading Resume Bar */}
          {recentDoc && (
            <button
              type="button"
              onClick={() => onOpenDocument(recentDoc)}
              className="w-full text-left mb-5 bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--border-strong)] rounded-2xl p-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <FileTypeIcon category={recentDoc.category} extension={recentDoc.extension} size="md" />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--accent)]">
                    Continue reading
                  </div>
                  <div className="text-sm sm:text-[15px] font-semibold text-[var(--text-ink)] truncate mt-0.5">
                    {recentDoc.name}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
                    <span>{getDisplayFormat(recentDoc.extension)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{recentDoc.metaSummary}</span>
                    {recentReadTime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{recentReadTime}</span>
                      </>
                    )}
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline">
                      Opened {formatRelativeDate(recentDoc.lastOpenedAt ?? recentDoc.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] shrink-0 pl-2">
                <span className="hidden sm:inline">Resume</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          )}

          {/* Subtle Overview Strip (3 unified reader hubs) */}
          {hasLibraryFiles && filter === 'all' && !searchQuery && (
            <section
              aria-label="Format overview"
              className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-6"
            >
              <button
                type="button"
                onClick={() => onFilterChange('pdf')}
                className="text-left bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--border-strong)] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileType2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#B42318]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[var(--text-ink)] tabular-nums">
                    {counts.pdf}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[var(--text-ink)] truncate">PDF</div>
                <div className="hidden sm:block text-xs text-[var(--text-muted)] mt-0.5 truncate">
                  Reports &amp; forms
                </div>
              </button>

              <button
                type="button"
                onClick={() => onFilterChange('spreadsheet')}
                className="text-left bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--border-strong)] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5 text-[#0E6E3A]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[var(--text-ink)] tabular-nums">
                    {counts.spreadsheet}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[var(--text-ink)] truncate">Excel</div>
                <div className="hidden sm:block text-xs text-[var(--text-muted)] mt-0.5 truncate">
                  XLSX, XLS &amp; CSV
                </div>
              </button>

              <button
                type="button"
                onClick={() => onFilterChange('document')}
                className="text-left bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--border-strong)] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#1D4ED8]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[var(--text-ink)] tabular-nums">
                    {counts.document}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[var(--text-ink)] truncate">Documents</div>
                <div className="hidden sm:block text-xs text-[var(--text-muted)] mt-0.5 truncate">
                  DOCX, TXT &amp; MD
                </div>
              </button>
            </section>
          )}

          {/* File List / Grid */}
          <div className={`flex-1 ${!hasLibraryFiles ? 'flex flex-col justify-center' : ''}`}>
            {visibleDocs.length === 0 ? (
              !hasLibraryFiles && filter === 'all' ? (
                <div className="bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] rounded-2xl py-14 sm:py-20 px-6 text-center max-w-xl w-full mx-auto">
                  <div className="flex items-center justify-center gap-2.5 mb-5" aria-hidden="true">
                    <span className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B42318] flex items-center justify-center border border-[#FEE4E2]">
                      <FileType2 className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                    <span className="w-11 h-11 rounded-xl bg-[#ECFDF3] text-[#0E6E3A] flex items-center justify-center border border-[#D1FADF]">
                      <FileSpreadsheet className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                    <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center border border-[#DBEAFE]">
                      <FileText className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold tracking-[0.2em] text-[var(--accent)] uppercase mb-1.5">NTech · NReader</div>
                  <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-ink)] tracking-tight">
                    Your reading workspace
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-sm mx-auto leading-relaxed">
                    Open PDFs, Word documents and Excel workbooks in one focused place. On Android, choose NReader from your file manager’s Open with menu.
                  </p>
                  <div className="mt-6 flex flex-col items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenImport}
                      className="min-h-[44px] px-6 rounded-xl bg-[var(--accent)] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--accent-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Open File</span>
                    </button>
                    <p className="hidden sm:block text-xs text-[var(--text-muted)]">
                      or drag and drop files anywhere in this window
                    </p>
                  </div>
                  <div className="mt-7 pt-5 border-t border-[var(--border-cell)] font-mono text-[11px] text-[var(--text-muted)] tracking-wide">
                    PDF · XLSX · XLS · CSV · DOCX · TXT · MD
                  </div>
                </div>
              ) : (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-line)] rounded-2xl py-14 px-6 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-line)] flex items-center justify-center mx-auto mb-3.5 text-[var(--text-muted)]">
                    <FolderOpen className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <h2 className="text-base font-semibold text-[var(--text-ink)]">
                    {searchQuery
                      ? 'No matching files'
                      : filter === 'starred'
                        ? 'No starred files yet'
                        : 'No files in this view'}
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
                    {searchQuery
                      ? `Nothing matched “${searchQuery}”. Try another filename or format.`
                      : filter === 'starred'
                        ? 'Tap the star icon on any document to keep it pinned here.'
                        : 'Open a PDF, Excel workbook, or document from your device to start reading.'}
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2.5">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        className="min-h-[44px] px-4 rounded-xl border border-[var(--border-line)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] transition-colors"
                      >
                        Clear Search
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenImport}
                      className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors"
                    >
                      Open File
                    </button>
                  </div>
                </div>
              )
            ) : viewMode === 'list' ? (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-line)] rounded-2xl overflow-hidden divide-y divide-[var(--border-cell)]">
                {visibleDocs.map((doc) => {
                  const readTime = estimateReadTime(doc);
                  return (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 px-3.5 sm:px-5 py-2.5 hover:bg-[var(--bg-surface-hover)]/45 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="flex-1 min-w-0 flex items-center gap-3.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
                      >
                        <FileTypeIcon category={doc.category} extension={doc.extension} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-medium text-[var(--text-ink)] truncate">
                            {doc.name}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums">
                            {doc.starred && (
                              <Star
                                className="sm:hidden w-3 h-3 fill-[#B45309] text-[#B45309] shrink-0"
                                aria-label="Starred"
                              />
                            )}
                            <span>{getDisplayFormat(doc.extension)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{doc.metaSummary}</span>
                            {readTime && (
                              <>
                                <span className="hidden md:inline" aria-hidden="true">·</span>
                                <span className="hidden md:inline">{readTime}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatFileSize(doc.sizeBytes)}</span>
                            <span className="hidden sm:inline" aria-hidden="true">·</span>
                            <span className="hidden sm:inline">
                              {formatRelativeDate(doc.lastOpenedAt ?? doc.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleStar(doc.id)}
                          aria-label={doc.starred ? `Unstar ${doc.name}` : `Star ${doc.name}`}
                          className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--accent-soft)] transition-colors"
                        >
                          <Star
                            className={`w-[18px] h-[18px] ${
                              doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'opacity-65'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetails(doc)}
                          aria-label={`Details for ${doc.name}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--accent-soft)] transition-colors"
                        >
                          <MoreVertical className="w-[18px] h-[18px]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                {visibleDocs.map((doc) => (
                  <article
                    key={doc.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--border-strong)] rounded-2xl p-4 flex flex-col justify-between transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl"
                        aria-label={`Open ${doc.name}`}
                      >
                        <FileTypeIcon category={doc.category} extension={doc.extension} size="lg" />
                      </button>
                      <div className="flex items-center -mr-2 -mt-2">
                        <button
                          type="button"
                          onClick={() => onToggleStar(doc.id)}
                          aria-label={doc.starred ? `Unstar ${doc.name}` : `Star ${doc.name}`}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-canvas)] transition-colors"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[var(--text-muted)] opacity-65'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetails(doc)}
                          aria-label={`Details for ${doc.name}`}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
                    >
                      <h2 className="text-[15px] font-semibold text-[var(--text-ink)] line-clamp-2 leading-snug">
                        {doc.name}
                      </h2>
                      <div className="mt-2 pt-2.5 border-t border-[var(--border-cell)] text-xs text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span>{getCategoryLabel(doc.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.metaSummary}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatFileSize(doc.sizeBytes)}</span>
                      </div>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Quiet Footer Attribution (visible on mobile; desktop also shows it in sidebar) */}
          <footer className="lg:hidden mt-8 pt-4 text-center text-xs text-[var(--text-muted)]">
            Developed by <span className="font-semibold text-[var(--text-ink)]">NTech</span>
          </footer>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-line)] pb-safe transition-colors"
      >
        <div className="grid grid-cols-5 h-[56px]">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onFilterChange(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.2 : 1.75} />
                <span className={`text-[10px] tracking-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
