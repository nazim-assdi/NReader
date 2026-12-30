import { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import {
  ArrowLeft,
  Check,
  Copy,
  List,
  Loader2,
  Minus,
  Plus,
  Printer,
  Search,
  Star,
  Type,
  X,
} from 'lucide-react';
import type {
  DocumentItem,
  PaperTheme,
  ReadingFont,
  TocHeading,
} from '../types/document';
import { isSafeUrl, slugifyHeading } from '../utils/fileHelpers';
import {
  extractMarkdownToc,
  parseMarkdownBlocks,
  tokenizeInline,
  type InlineToken,
  type MarkdownBlock,
} from '../utils/markdown';

interface DocumentReaderProps {
  doc: DocumentItem;
  paperTheme: PaperTheme;
  readingFont: ReadingFont;
  fontSizePx: number;
  onPaperThemeChange: (next: PaperTheme) => void;
  onReadingFontChange: (next: ReadingFont) => void;
  onFontSizeChange: (next: number) => void;
  onBack: () => void;
  onToggleStar: (id: string) => void;
}

const PAPER_STYLES: Record<PaperTheme, { outer: string; card: string; text: string; muted: string }> = {
  paper: {
    outer: 'bg-[#F4F5F7]',
    card: 'bg-[#FFFFFF] border-[#E2E6EC]',
    text: 'text-[#18202C]',
    muted: 'text-[#6B7280]',
  },
  crisp: {
    outer: 'bg-[#FFFFFF]',
    card: 'bg-[#FFFFFF] border-transparent sm:border-[#EEF0F4]',
    text: 'text-[#0F172A]',
    muted: 'text-[#64748B]',
  },
  sepia: {
    outer: 'bg-[#EFE9DC]',
    card: 'bg-[#FAF6EE] border-[#E2D9C5]',
    text: 'text-[#2C241B]',
    muted: 'text-[#6D604E]',
  },
};

function renderHighlightedText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="folio-hit">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function renderInlineTokens(tokens: InlineToken[], query: string) {
  return tokens.map((tok, i) => {
    switch (tok.type) {
      case 'bold':
        return <strong key={i}>{renderHighlightedText(tok.value, query)}</strong>;
      case 'italic':
        return <em key={i}>{renderHighlightedText(tok.value, query)}</em>;
      case 'code':
        return <code key={i}>{renderHighlightedText(tok.value, query)}</code>;
      case 'link':
        return isSafeUrl(tok.href) ? (
          <a key={i} href={tok.href} target="_blank" rel="noopener noreferrer">
            {renderHighlightedText(tok.text, query)}
          </a>
        ) : (
          <span key={i}>{renderHighlightedText(tok.text, query)}</span>
        );
      case 'text':
      default:
        return <span key={i}>{renderHighlightedText(tok.value, query)}</span>;
    }
  });
}

function renderMarkdownBlock(block: MarkdownBlock, idx: number, query: string) {
  switch (block.type) {
    case 'heading': {
      const content = renderInlineTokens(tokenizeInline(block.text), query);
      if (block.level === 1) return <h1 key={idx} id={block.id}>{content}</h1>;
      if (block.level === 2) return <h2 key={idx} id={block.id}>{content}</h2>;
      return <h3 key={idx} id={block.id}>{content}</h3>;
    }
    case 'paragraph':
      return <p key={idx}>{renderInlineTokens(tokenizeInline(block.text), query)}</p>;
    case 'blockquote':
      return <blockquote key={idx}>{renderInlineTokens(tokenizeInline(block.text), query)}</blockquote>;
    case 'hr':
      return <hr key={idx} />;
    case 'code':
      return (
        <pre key={idx}>
          <code>{block.content}</code>
        </pre>
      );
    case 'list':
      return block.ordered ? (
        <ol key={idx}>
          {block.items.map((item, j) => (
            <li key={j}>{renderInlineTokens(tokenizeInline(item), query)}</li>
          ))}
        </ol>
      ) : (
        <ul key={idx}>
          {block.items.map((item, j) => (
            <li key={j}>{renderInlineTokens(tokenizeInline(item), query)}</li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <table key={idx}>
          <thead>
            <tr>
              {block.headers.map((h, j) => (
                <th key={j}>{renderInlineTokens(tokenizeInline(h), query)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx}>{renderInlineTokens(tokenizeInline(cell), query)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}

export function DocumentReader({
  doc,
  paperTheme,
  readingFont,
  fontSizePx,
  onPaperThemeChange,
  onReadingFontChange,
  onFontSizeChange,
  onBack,
  onToggleStar,
}: DocumentReaderProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sanitizedHtml, setSanitizedHtml] = useState<string | null>(null);
  const [htmlToc, setHtmlToc] = useState<TocHeading[]>([]);
  const [plainText, setPlainText] = useState<string>('');
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadDoc() {
      setError(null);
      setSanitizedHtml(null);
      setHtmlToc([]);
      setPlainText('');

      // Pre-populated HTML content
      if (doc.htmlContent) {
        const clean = DOMPurify.sanitize(doc.htmlContent);
        const { htmlWithIds, toc } = extractHtmlHeadings(clean);
        if (!cancelled) {
          setSanitizedHtml(htmlWithIds);
          setHtmlToc(toc);
          setPlainText(doc.textContent ?? '');
        }
        return;
      }

      // Text or Markdown content
      if (doc.extension === 'md' || doc.extension === 'txt') {
        let text = doc.textContent ?? '';
        if (!text && doc.data) {
          text = new TextDecoder('utf-8').decode(doc.data.slice(0));
        }
        if (!cancelled) {
          setPlainText(text);
        }
        return;
      }

      // Real DOCX / DOC binary parsed via mammoth
      if (doc.data) {
        setLoading(true);
        try {
          const result = await mammoth.convertToHtml({ arrayBuffer: doc.data.slice(0) });
          const clean = DOMPurify.sanitize(result.value);
          const { htmlWithIds, toc } = extractHtmlHeadings(clean);
          const tmp = new DOMParser().parseFromString(clean, 'text/html');
          if (!cancelled) {
            setSanitizedHtml(htmlWithIds);
            setHtmlToc(toc);
            setPlainText(tmp.body.textContent ?? '');
          }
        } catch (err) {
          if (!cancelled) {
            setError(
              err instanceof Error
                ? `Unable to parse document: ${err.message}. For legacy .doc files, please convert to .docx.`
                : 'Unable to open document file.'
            );
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      } else {
        setError('This document has no readable content.');
      }
    }

    loadDoc();
    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.data, doc.htmlContent, doc.textContent, doc.extension]);

  const markdownBlocks = useMemo(() => {
    if (doc.extension !== 'md' || sanitizedHtml) return [];
    return parseMarkdownBlocks(plainText);
  }, [doc.extension, plainText, sanitizedHtml]);

  const toc: TocHeading[] = useMemo(() => {
    if (sanitizedHtml) return htmlToc;
    if (doc.extension === 'md') return extractMarkdownToc(markdownBlocks);
    return [];
  }, [sanitizedHtml, htmlToc, doc.extension, markdownBlocks]);

  const matchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !plainText) return 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hits = plainText.match(new RegExp(escaped, 'gi'));
    return hits ? hits.length : 0;
  }, [searchQuery, plainText]);

  const highlightedHtml = useMemo(() => {
    if (!sanitizedHtml) return null;
    const q = searchQuery.trim();
    if (!q) return sanitizedHtml;
    const parser = new DOMParser();
    const parsed = parser.parseFromString(sanitizedHtml, 'text/html');
    const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    const lowerQ = q.toLowerCase();
    nodes.forEach((node) => {
      const val = node.nodeValue ?? '';
      if (!val.toLowerCase().includes(lowerQ)) return;
      const frag = parsed.createDocumentFragment();
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const parts = val.split(new RegExp(`(${escaped})`, 'gi'));
      parts.forEach((part) => {
        if (part.toLowerCase() === lowerQ) {
          const mark = parsed.createElement('mark');
          mark.className = 'folio-hit';
          mark.textContent = part;
          frag.appendChild(mark);
        } else if (part) {
          frag.appendChild(parsed.createTextNode(part));
        }
      });
      node.parentNode?.replaceChild(frag, node);
    });
    return parsed.body.innerHTML;
  }, [sanitizedHtml, searchQuery]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setShowToc(false);
  };

  const theme = PAPER_STYLES[paperTheme];
  const fontFamilyClass = readingFont === 'serif' ? 'font-serif' : 'font-sans';

  return (
    <div className={`h-[100dvh] min-h-0 overflow-hidden flex flex-col ${theme.outer} text-[#111827] transition-colors`}>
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
              Document · {doc.metaSummary}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {toc.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowToc((p) => !p);
                setShowSettings(false);
              }}
              aria-label="Table of contents"
              aria-pressed={showToc}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors ${
                showToc
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
              }`}
            >
              <List className="w-[18px] h-[18px]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => {
                const next = !prev;
                if (next) setTimeout(() => searchInputRef.current?.focus(), 60);
                return next;
              });
            }}
            aria-label="Search document"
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
            onClick={() => {
              setShowSettings((p) => !p);
              setShowToc(false);
            }}
            aria-label="Display settings"
            aria-pressed={showSettings}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors ${
              showSettings
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
          >
            <Type className="w-[18px] h-[18px]" />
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
              placeholder="Find text in document..."
              aria-label="Find text in document"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-line)] text-sm text-[var(--text-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)]"
            />
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            {searchQuery.trim() ? `${matchCount} ${matchCount === 1 ? 'hit' : 'hits'}` : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowSearch(false);
            }}
            aria-label="Close document search"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Typography / Reading Settings Bar */}
      {showSettings && (
        <div
          role="region"
          aria-label="Reading display settings"
          className="bg-[var(--bg-surface)] border-b border-[var(--border-line)] px-4 py-3 z-20 shrink-0 transition-colors"
        >
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Font Family */}
            <div className="flex items-center p-1 bg-[var(--bg-surface-subtle)] rounded-lg">
              <button
                type="button"
                onClick={() => onReadingFontChange('serif')}
                className={`px-3 py-1.5 rounded-md text-xs font-serif font-medium transition-colors ${
                  readingFont === 'serif' ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Serif
              </button>
              <button
                type="button"
                onClick={() => onReadingFontChange('sans')}
                className={`px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors ${
                  readingFont === 'sans' ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Sans
              </button>
            </div>

            {/* Font Size Stepper */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={fontSizePx <= 13}
                onClick={() => onFontSizeChange(Math.max(13, fontSizePx - 1))}
                aria-label="Decrease font size"
                className="w-9 h-9 rounded-lg border border-[var(--border-line)] flex items-center justify-center text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] disabled:opacity-35"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-11 text-center text-xs font-mono text-[var(--text-ink)] tabular-nums">
                {fontSizePx}px
              </span>
              <button
                type="button"
                disabled={fontSizePx >= 24}
                onClick={() => onFontSizeChange(Math.min(24, fontSizePx + 1))}
                aria-label="Increase font size"
                className="w-9 h-9 rounded-lg border border-[var(--border-line)] flex items-center justify-center text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] disabled:opacity-35"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Paper Theme */}
            <div className="flex items-center gap-1.5">
              {(['paper', 'crisp', 'sepia'] as PaperTheme[]).map((t) => {
                const labels: Record<PaperTheme, string> = {
                  paper: 'Paper',
                  crisp: 'Crisp',
                  sepia: 'Sepia',
                };
                const swatches: Record<PaperTheme, string> = {
                  paper: 'bg-[#F4F5F7]',
                  crisp: 'bg-white',
                  sepia: 'bg-[#F2E9D5]',
                };
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onPaperThemeChange(t)}
                    aria-pressed={paperTheme === t}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                      paperTheme === t
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full border border-[var(--border-strong)] ${swatches[t]}`} aria-hidden="true" />
                    <span>{labels[t]}</span>
                  </button>
                );
              })}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#0E6E3A]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Reader Body */}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden relative">
        {/* Table of Contents Drawer */}
        {showToc && toc.length > 0 && (
          <aside
            aria-label="Table of contents"
            className="absolute inset-y-0 left-0 z-20 w-72 max-w-[82vw] sm:static sm:w-64 bg-[var(--bg-surface)] border-r border-[var(--border-line)] shadow-lg sm:shadow-none flex flex-col overflow-y-auto p-4 folio-scroll"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-[var(--text-secondary)]">Contents</h2>
              <button
                type="button"
                onClick={() => setShowToc(false)}
                aria-label="Close table of contents"
                className="sm:hidden p-1 rounded-lg hover:bg-[var(--bg-surface-subtle)]"
              >
                <X className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
            <nav className="space-y-0.5">
              {toc.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => scrollToHeading(h.id)}
                  className={`w-full text-left py-2 px-2.5 rounded-lg text-xs hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-ink)] transition-colors leading-snug ${
                    h.level === 3 ? 'pl-6 text-[var(--text-muted)]' : h.level === 2 ? 'pl-3.5 font-medium' : 'font-semibold'
                  }`}
                >
                  {h.text}
                </button>
              ))}
            </nav>
          </aside>
        )}

        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 min-w-0 overflow-auto folio-scroll overscroll-contain px-3 sm:px-6 py-4 sm:py-8"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-2.5 text-[#4B5563]">
              <Loader2 className="w-6 h-6 animate-spin text-[#1E3A5F]" />
              <span className="text-sm font-medium">Opening document...</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="max-w-md mx-auto bg-white border border-[#FECDCA] rounded-2xl p-6 text-center my-10"
            >
              <p className="text-sm font-semibold text-[#B42318]">Could not open document</p>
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
            <article
              data-testid="document-paper"
              data-theme={paperTheme}
              data-font={readingFont}
              data-font-size={fontSizePx}
              style={{ fontSize: `${fontSizePx}px` }}
              className={`max-w-3xl mx-auto border rounded-2xl sm:rounded-xl px-5 sm:px-11 py-7 sm:py-12 shadow-[0_1px_6px_rgba(17,24,39,0.04)] folio-prose transition-colors ${theme.card} ${theme.text} ${fontFamilyClass}`}
            >
              {highlightedHtml !== null ? (
                <div dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
              ) : doc.extension === 'md' ? (
                <div>{markdownBlocks.map((b, i) => renderMarkdownBlock(b, i, searchQuery))}</div>
              ) : (
                <div className="whitespace-pre-wrap break-words font-sans">
                  {plainText.split(/\n{2,}/).map((para, i) => (
                    <p key={i}>{renderHighlightedText(para, searchQuery)}</p>
                  ))}
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}

function extractHtmlHeadings(sanitizedHtml: string): { htmlWithIds: string; toc: TocHeading[] } {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(sanitizedHtml, 'text/html');
  const toc: TocHeading[] = [];
  const used = new Map<string, number>();

  parsed.querySelectorAll('h1, h2, h3').forEach((el) => {
    const text = (el.textContent ?? '').trim();
    if (!text) return;
    let id = el.getAttribute('id') || slugifyHeading(text) || 'section';
    const count = used.get(id) ?? 0;
    used.set(id, count + 1);
    if (count > 0) id = `${id}-${count}`;
    el.setAttribute('id', id);
    const level = Number(el.tagName.slice(1)) as 1 | 2 | 3;
    toc.push({ id, level, text });
  });

  return { htmlWithIds: parsed.body.innerHTML, toc };
}
