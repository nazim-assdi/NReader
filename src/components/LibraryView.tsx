import {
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
  X,
} from 'lucide-react';
import type {
  DocumentItem,
  LibraryFilter,
  SortOption,
  ViewMode,
} from '../types/document';
import {
  filterAndSortDocuments,
  formatFileSize,
  formatRelativeDate,
  getCategoryLabel,
  getDisplayFormat,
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
  onOpenDocument: (doc: DocumentItem) => void;
  onOpenImport: () => void;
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
  onOpenDocument,
  onOpenImport,
  onToggleStar,
  onOpenDetails,
}: LibraryViewProps) {
  const counts: Record<LibraryFilter, number> = {
    all: documents.length,
    pdf: documents.filter((d) => d.category === 'pdf').length,
    spreadsheet: documents.filter((d) => d.category === 'spreadsheet').length,
    document: documents.filter((d) => d.category === 'document').length,
    starred: documents.filter((d) => d.starred).length,
  };

  const visibleDocs = filterAndSortDocuments(documents, filter, searchQuery, sortBy);

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#111827]">
      {/* Desktop Executive Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-white border-r border-[#E2E6EC] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E2E6EC]">
          <span className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
            Folio
          </span>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={onOpenImport}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#162C49] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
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
                className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                  active
                    ? 'bg-[#EEF2F7] text-[#1E3A5F] font-semibold'
                    : 'text-[#4B5563] font-medium hover:bg-[#F6F7F9] hover:text-[#111827]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${active ? 'text-[#1E3A5F]' : 'text-[#6B7280]'}`}
                    strokeWidth={active ? 2.1 : 1.8}
                  />
                  <span>{label}</span>
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-[#1E3A5F]' : 'text-[#6B7280]'
                  }`}
                >
                  {counts[id]}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-[#E2E6EC] text-xs text-[#6B7280] space-y-1">
          <div className="font-medium text-[#4B5563]">Supported formats</div>
          <div className="font-mono text-[11px] leading-relaxed">
            PDF · XLSX · XLS · CSV
            <br />
            DOCX · TXT · MD
          </div>
          <div className="pt-2 text-[11px] text-[#6B7280]">
            Stored locally on this device.
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Mobile Top Bar (52px) & Clean Desktop Top Bar */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E6EC] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-[17px] font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
              Folio
            </span>
            <h1 className="hidden lg:block text-lg font-semibold text-[#111827] tracking-tight whitespace-nowrap shrink-0">
              {FILTER_TITLES[filter]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenImport}
              aria-label="Open file from device"
              className="lg:hidden min-h-[40px] px-3.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open File</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
              <span>{visibleDocs.length}</span>
              <span>{visibleDocs.length === 1 ? 'file' : 'files'}</span>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 lg:pt-7 pb-24 lg:pb-12">
          {/* Mobile Section Title */}
          <div className="flex items-baseline justify-between mb-3.5 lg:hidden">
            <h1 className="text-xl font-semibold text-[#111827] tracking-tight">
              {FILTER_TITLES[filter]}
            </h1>
            <span className="text-xs text-[#6B7280] tabular-nums">
              {visibleDocs.length} {visibleDocs.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {/* Search, Sort & View Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 mb-5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by name or format..."
                aria-label="Search library files"
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-white border border-[#E2E6EC] text-sm text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F1F3F6]"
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
                  className="appearance-none min-h-[44px] pl-3.5 pr-9 rounded-xl bg-white border border-[#E2E6EC] text-xs font-medium text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] cursor-pointer"
                >
                  <option value="recent">Sort: Recent</option>
                  <option value="name">Sort: Name</option>
                  <option value="size">Sort: Size</option>
                  <option value="type">Sort: Format</option>
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-[#6B7280] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>

              <div
                className="flex items-center p-1 bg-white border border-[#E2E6EC] rounded-xl"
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
                      ? 'bg-[#EEF2F7] text-[#1E3A5F]'
                      : 'text-[#6B7280] hover:text-[#111827]'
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
                      ? 'bg-[#EEF2F7] text-[#1E3A5F]'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Subtle Desktop Overview Strip (3 unified reader hubs) */}
          {filter === 'all' && !searchQuery && (
            <section
              aria-label="Format overview"
              className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-6"
            >
              <button
                type="button"
                onClick={() => onFilterChange('pdf')}
                className="text-left bg-white border border-[#E2E6EC] hover:border-[#CBD2DC] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileType2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#B42318]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[#111827] tabular-nums">
                    {counts.pdf}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#111827] truncate">PDF</div>
                <div className="hidden sm:block text-xs text-[#6B7280] mt-0.5 truncate">
                  Reports &amp; forms
                </div>
              </button>

              <button
                type="button"
                onClick={() => onFilterChange('spreadsheet')}
                className="text-left bg-white border border-[#E2E6EC] hover:border-[#CBD2DC] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5 text-[#0E6E3A]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[#111827] tabular-nums">
                    {counts.spreadsheet}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#111827] truncate">Excel</div>
                <div className="hidden sm:block text-xs text-[#6B7280] mt-0.5 truncate">
                  XLSX, XLS &amp; CSV
                </div>
              </button>

              <button
                type="button"
                onClick={() => onFilterChange('document')}
                className="text-left bg-white border border-[#E2E6EC] hover:border-[#CBD2DC] rounded-2xl p-3.5 sm:p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <div className="flex items-center justify-between mb-2">
                  <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#1D4ED8]" strokeWidth={1.85} />
                  <span className="font-mono text-sm sm:text-base font-medium text-[#111827] tabular-nums">
                    {counts.document}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#111827] truncate">Documents</div>
                <div className="hidden sm:block text-xs text-[#6B7280] mt-0.5 truncate">
                  DOCX, TXT &amp; MD
                </div>
              </button>
            </section>
          )}

          {/* File List / Grid */}
          {visibleDocs.length === 0 ? (
            <div className="bg-white border border-[#E2E6EC] rounded-2xl py-14 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9] border border-[#E2E6EC] flex items-center justify-center mx-auto mb-3.5 text-[#6B7280]">
                <FolderOpen className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <h2 className="text-base font-semibold text-[#111827]">
                {searchQuery
                  ? 'No matching files'
                  : filter === 'starred'
                    ? 'No starred files yet'
                    : 'No files in this view'}
              </h2>
              <p className="text-sm text-[#6B7280] mt-1 max-w-sm mx-auto">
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
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E6EC] bg-white text-sm font-medium text-[#111827] hover:bg-[#F6F7F9] transition-colors"
                  >
                    Clear Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="min-h-[44px] px-5 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C49] transition-colors"
                >
                  Open File
                </button>
              </div>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-white border border-[#E2E6EC] rounded-2xl overflow-hidden divide-y divide-[#EEF0F4]">
              {visibleDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-3 px-3.5 sm:px-5 py-2.5 hover:bg-[#F6F7F9]/75 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="flex-1 min-w-0 flex items-center gap-3.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-lg"
                  >
                    <FileTypeIcon category={doc.category} extension={doc.extension} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium text-[#111827] truncate">
                        {doc.name}
                      </div>
                      <div className="text-xs text-[#6B7280] mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums">
                        {doc.starred && (
                          <Star
                            className="sm:hidden w-3 h-3 fill-[#B45309] text-[#B45309] shrink-0"
                            aria-label="Starred"
                          />
                        )}
                        <span>{getDisplayFormat(doc.extension)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.metaSummary}</span>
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
                      className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#EEF2F7] transition-colors"
                    >
                      <Star
                        className={`w-[18px] h-[18px] ${
                          doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[#9CA3AF]'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetails(doc)}
                      aria-label={`Details for ${doc.name}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#6B7280] hover:text-[#111827] hover:bg-[#EEF2F7] transition-colors"
                    >
                      <MoreVertical className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
              {visibleDocs.map((doc) => (
                <article
                  key={doc.id}
                  className="bg-white border border-[#E2E6EC] hover:border-[#CBD2DC] rounded-2xl p-4 flex flex-col justify-between transition-colors"
                >
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-xl"
                      aria-label={`Open ${doc.name}`}
                    >
                      <FileTypeIcon category={doc.category} extension={doc.extension} size="lg" />
                    </button>
                    <div className="flex items-center -mr-2 -mt-2">
                      <button
                        type="button"
                        onClick={() => onToggleStar(doc.id)}
                        aria-label={doc.starred ? `Unstar ${doc.name}` : `Star ${doc.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[#F6F7F9] transition-colors"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[#9CA3AF]'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(doc)}
                        aria-label={`Details for ${doc.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B7280] hover:text-[#111827] hover:bg-[#F6F7F9] transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-lg"
                  >
                    <h2 className="text-[15px] font-semibold text-[#111827] line-clamp-2 leading-snug">
                      {doc.name}
                    </h2>
                    <div className="mt-2 pt-2.5 border-t border-[#EEF0F4] text-xs text-[#6B7280] flex items-center gap-1.5 flex-wrap tabular-nums">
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
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (60px height — combined with 52px header = 112px / 844px = 13.2% <= 15%) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E6EC] pb-safe"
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
                  active ? 'text-[#1E3A5F]' : 'text-[#6B7280] hover:text-[#111827]'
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
