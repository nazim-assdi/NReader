import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  PanelLeft,
  RotateCw,
  Search,
  Star,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AppTheme, DocumentItem } from '../types/document';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface PdfReaderProps {
  doc: DocumentItem;
  appTheme: AppTheme;
  onToggleTheme: () => void;
  onBack: () => void;
  onToggleStar: (id: string) => void;
  onDownload: (doc: DocumentItem) => void;
}

interface SearchHit {
  pageNumber: number;
  snippet: string;
}

export function PdfReader({ doc, appTheme, onToggleTheme, onBack, onToggleStar, onDownload }: PdfReaderProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [activeHitIdx, setActiveHitIdx] = useState(0);
  const [searching, setSearching] = useState(false);
  const [pageTexts, setPageTexts] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportContainerRef = useRef<HTMLDivElement>(null);
  const pageCardRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load PDF document from copied ArrayBuffer so original stays undetached
  useEffect(() => {
    let cancelled = false;
    let loadedTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      setSearchHits([]);
      setPageTexts([]);

      if (!doc.data) {
        setError('This PDF file contains no readable binary data.');
        setLoading(false);
        return;
      }

      try {
        const copy = new Uint8Array(doc.data.slice(0));
        loadedTask = pdfjsLib.getDocument({ data: copy });
        const proxy = await loadedTask.promise;
        if (cancelled) {
          loadedTask.destroy().catch(() => {});
          return;
        }
        setPdfDoc(proxy);
        setNumPages(proxy.numPages);
        setCurrentPage(1);
        setPageInput('1');
        setZoom(1);
        setRotation(0);

        // Extract plain text lazily for search
        const extracted: string[] = [];
        for (let p = 1; p <= proxy.numPages; p++) {
          const page = await proxy.getPage(p);
          const content = await page.getTextContent();
          const line = content.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          extracted.push(line);
        }
        if (!cancelled) {
          setPageTexts(extracted);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? `Unable to open PDF: ${err.message}` : 'Unable to open PDF file.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (loadedTask) {
        loadedTask.destroy().catch(() => {});
      }
    };
  }, [doc.id, doc.data]);

  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !viewportContainerRef.current) return;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    setRendering(true);
    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1, rotation });

      const containerWidth = Math.max(280, viewportContainerRef.current.clientWidth - 28);
      const fitScale = Math.min(containerWidth / baseViewport.width, 1.5);
      const targetScale = fitScale * zoom;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const viewport = page.getViewport({ scale: targetScale * dpr, rotation });
      const displayViewport = page.getViewport({ scale: targetScale, rotation });

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(displayViewport.width)}px`;
      canvas.style.height = `${Math.floor(displayViewport.height)}px`;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const task = page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      const msg = err instanceof Error ? err.name : '';
      if (msg !== 'RenderingCancelledException') {
        console.error(err);
      }
    } finally {
      setRendering(false);
    }
  }, [pdfDoc, currentPage, zoom, rotation]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  // Mobile two-finger pinch zoom. One-finger gestures remain native scroll/pan.
  useEffect(() => {
    const viewport = viewportContainerRef.current;
    if (!viewport) return;

    let startDistance = 0;
    let startZoom = 1;
    let nextZoom = 1;

    const distance = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      startDistance = distance(event.touches);
      startZoom = zoom;
      nextZoom = zoom;
      event.preventDefault();
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || startDistance <= 0) return;
      event.preventDefault();
      const scale = distance(event.touches) / startDistance;
      nextZoom = Math.max(0.5, Math.min(3.2, startZoom * scale));
      if (pageCardRef.current) {
        pageCardRef.current.style.transform = `scale(${nextZoom / startZoom})`;
        pageCardRef.current.style.transformOrigin = 'center top';
      }
    };

    const finishPinch = () => {
      if (startDistance <= 0) return;
      const finalZoom = Math.round(nextZoom * 100) / 100;
      startDistance = 0;
      if (pageCardRef.current) {
        pageCardRef.current.style.transform = '';
        pageCardRef.current.style.transformOrigin = '';
      }
      if (finalZoom !== startZoom) setZoom(finalZoom);
    };

    viewport.addEventListener('touchstart', handleTouchStart, { passive: false });
    viewport.addEventListener('touchmove', handleTouchMove, { passive: false });
    viewport.addEventListener('touchend', finishPinch, { passive: true });
    viewport.addEventListener('touchcancel', finishPinch, { passive: true });

    return () => {
      viewport.removeEventListener('touchstart', handleTouchStart);
      viewport.removeEventListener('touchmove', handleTouchMove);
      viewport.removeEventListener('touchend', finishPinch);
      viewport.removeEventListener('touchcancel', finishPinch);
    };
  }, [zoom]);

  // Re-render smoothly on viewport resize
  useEffect(() => {
    if (!viewportContainerRef.current) return;
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        renderPage();
      }, 120);
    });
    observer.observe(viewportContainerRef.current);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [renderPage]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setCurrentPage((p) => Math.min(numPages, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setCurrentPage((p) => Math.max(1, p - 1));
      } else if (e.key === 'Escape' && showSearch) {
        setShowSearch(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [numPages, showSearch]);

  // Search across extracted page text
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setSearchHits([]);
      setActiveHitIdx(0);
      setSearching(false);
      return;
    }
    setSearching(true);
    const hits: SearchHit[] = [];
    pageTexts.forEach((txt, idx) => {
      const lower = txt.toLowerCase();
      const pos = lower.indexOf(q);
      if (pos !== -1) {
        const start = Math.max(0, pos - 28);
        const end = Math.min(txt.length, pos + q.length + 42);
        const snippet = `${start > 0 ? '…' : ''}${txt.slice(start, end)}${end < txt.length ? '…' : ''}`;
        hits.push({ pageNumber: idx + 1, snippet });
      }
    });
    setSearchHits(hits);
    setActiveHitIdx(0);
    if (hits.length > 0) {
      setCurrentPage(hits[0].pageNumber);
    }
    setSearching(false);
  }, [searchQuery, pageTexts]);

  const jumpToHit = (delta: number) => {
    if (searchHits.length === 0) return;
    const nextIdx = (activeHitIdx + delta + searchHits.length) % searchHits.length;
    setActiveHitIdx(nextIdx);
    setCurrentPage(searchHits[nextIdx].pageNumber);
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= numPages) {
      setCurrentPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  return (
    <div className="h-[100dvh] min-h-0 overflow-hidden flex flex-col bg-[var(--bg-reader-well)] text-[var(--text-ink)] transition-colors">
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
              PDF · {numPages > 0 ? `${numPages} pages` : doc.metaSummary}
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
            aria-label="Search inside PDF"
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
            onClick={() => setShowThumbnails((prev) => !prev)}
            aria-label="Toggle page list"
            aria-pressed={showThumbnails}
            className={`hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl transition-colors ${
              showThumbnails
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
          >
            <PanelLeft className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate page 90 degrees"
            className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <RotateCw className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onToggleStar(doc.id)}
            aria-label={doc.starred ? 'Remove star' : 'Star document'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <Star
              className={`w-[18px] h-[18px] ${
                doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[var(--text-secondary)]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onDownload(doc)}
            aria-label="Download PDF"
            className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <Download className="w-[18px] h-[18px]" />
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
              placeholder="Find text in PDF..."
              aria-label="Find text in PDF"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-line)] text-sm text-[var(--text-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)]"
            />
          </div>

          <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums whitespace-nowrap">
            {searching
              ? '...'
              : searchQuery.trim()
                ? searchHits.length > 0
                  ? `${activeHitIdx + 1}/${searchHits.length} pg`
                  : '0 hits'
                : ''}
          </span>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={searchHits.length === 0}
              onClick={() => jumpToHit(-1)}
              aria-label="Previous matching page"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={searchHits.length === 0}
              onClick={() => jumpToHit(1)}
              aria-label="Next matching page"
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
              aria-label="Close search"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Canvas + Optional Page List */}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
        {showThumbnails && numPages > 0 && (
          <aside
            aria-label="PDF pages"
            className="hidden sm:flex w-44 shrink-0 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-line)] overflow-y-auto p-2.5 gap-1.5 folio-scroll"
          >
            {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => {
              const active = pageNum === currentPage;
              const isHit = searchHits.some((h) => h.pageNumber === pageNum);
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-colors flex items-center justify-between ${
                    active
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)] font-semibold'
                      : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="tabular-nums">Page {pageNum}</span>
                  {isHit && (
                    <span className="text-[10px] font-medium text-[#B45309]">Match</span>
                  )}
                </button>
              );
            })}
          </aside>
        )}

        <div
          ref={viewportContainerRef}
          className="pdf-viewport flex-1 min-h-0 min-w-0 overflow-auto folio-scroll overscroll-contain"
          style={{ touchAction: 'pan-x pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center text-[#4B5563] gap-2.5 py-16">
              <Loader2 className="w-6 h-6 animate-spin text-[#1E3A5F]" />
              <span className="text-sm font-medium">Rendering PDF...</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="max-w-md w-full bg-white border border-[#FECDCA] rounded-2xl p-6 text-center my-12"
            >
              <p className="text-sm font-semibold text-[#B42318]">Could not display PDF</p>
              <p className="text-sm text-[#6B7280] mt-1.5">{error}</p>
              <button
                type="button"
                onClick={onBack}
                className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium"
              >
                Return to Library
              </button>
            </div>
          ) : (
            <div className="pdf-page-stage">
              <div
                ref={pageCardRef}
                style={{ backgroundColor: 'var(--pdf-paper-bg)' }}
                className="relative shrink-0 shadow-[0_2px_16px_rgba(44,34,23,0.10)] rounded-sm border border-[var(--border-strong)] overflow-hidden transition-colors"
              >
              <canvas
                ref={canvasRef}
                data-testid="pdf-canvas"
                data-page={currentPage}
                data-total-pages={numPages}
                data-zoom={Math.round(zoom * 100)}
                data-rotation={rotation}
                className={`block ${appTheme === 'sepia' ? 'mix-blend-multiply opacity-95' : ''}`}
              />
              {rendering && (
                <div className="absolute inset-0 bg-white/30 pointer-events-none flex items-start justify-end p-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                </div>
              )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Sticky Bottom Control Bar (54px) */}
      {!loading && !error && numPages > 0 && (
        <footer className="shrink-0 bg-[var(--bg-surface)] border-t border-[var(--border-line)] px-2 sm:px-4 pb-safe z-20 transition-colors">
          <div className="h-[52px] max-w-4xl mx-auto flex items-center justify-between gap-2">
            {/* Pagination Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-ink)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                <label htmlFor="pdf-page-input" className="sr-only">
                  Page number
                </label>
                <input
                  id="pdf-page-input"
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={handlePageJumpSubmit}
                  className="w-10 h-8 text-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-ink)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                />
                <span className="whitespace-nowrap">of {numPages}</span>
              </form>

              <button
                type="button"
                disabled={currentPage >= numPages}
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-ink)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={zoom <= 0.5}
                onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.2) * 10) / 10))}
                aria-label="Zoom out"
                className="min-w-[40px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30 transition-colors"
              >
                <ZoomOut className="w-[18px] h-[18px]" />
              </button>

              <span className="min-w-[42px] text-center text-xs font-mono text-[var(--text-ink)] tabular-nums">
                {Math.round(zoom * 100)}%
              </span>

              <button
                type="button"
                disabled={zoom >= 3.2}
                onClick={() => setZoom((z) => Math.min(3.2, Math.round((z + 0.2) * 10) / 10))}
                aria-label="Zoom in"
                className="min-w-[40px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30 transition-colors"
              >
                <ZoomIn className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Fit to width"
                title="Fit width"
                className="flex min-w-[38px] min-h-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                aria-label="Rotate page"
                className="sm:hidden min-w-[40px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
              >
                <RotateCw className="w-[17px] h-[17px]" />
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
