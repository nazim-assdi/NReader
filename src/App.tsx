import { useCallback, useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type {
  DocumentItem,
  LibraryFilter,
  PaperTheme,
  ReaderPreferences,
  ReadingFont,
  SortOption,
  ViewMode,
} from './types/document';
import {
  countWords,
  createDocumentId,
  getCategoryForExtension,
  getFileExtension,
  isSupportedExtension,
} from './utils/fileHelpers';
import { createSampleDocuments } from './utils/sampleDocuments';
import {
  deleteUploadedDocument,
  loadPreferences,
  loadSampleOverrides,
  loadUploadedDocuments,
  savePreferences,
  saveSampleOverride,
  saveUploadedDocument,
} from './utils/storage';
import { LibraryView } from './components/LibraryView';
import { ImportSheet } from './components/ImportSheet';
import { FileDetailsSheet } from './components/FileDetailsSheet';
import { PdfReader } from './components/PdfReader';
import { SpreadsheetReader } from './components/SpreadsheetReader';
import { DocumentReader } from './components/DocumentReader';

export default function App() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [detailsDocId, setDetailsDocId] = useState<string | null>(null);

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [prefs, setPrefs] = useState<ReaderPreferences>(() => loadPreferences());

  const [importOpen, setImportOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Hydrate sample documents + IndexedDB uploaded documents
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [samples, uploaded] = await Promise.all([
        createSampleDocuments(),
        loadUploadedDocuments(),
      ]);
      const overrides = loadSampleOverrides();

      const mergedSamples = samples
        .filter((s) => !overrides[s.id]?.deleted)
        .map((s) => {
          const ov = overrides[s.id];
          if (!ov) return s;
          return {
            ...s,
            starred: ov.starred ?? s.starred,
            lastOpenedAt: ov.lastOpenedAt !== undefined ? ov.lastOpenedAt : s.lastOpenedAt,
            name: ov.name ?? s.name,
          };
        });

      if (!cancelled) {
        setDocuments([...uploaded, ...mergedSamples]);
        setLoadingLibrary(false);
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const activeDoc = activeDocId ? documents.find((d) => d.id === activeDocId) ?? null : null;
  const detailsDoc = detailsDocId ? documents.find((d) => d.id === detailsDocId) ?? null : null;

  const handleOpenDocument = useCallback((doc: DocumentItem) => {
    const now = Date.now();
    setActiveDocId(doc.id);
    setDocuments((prev) =>
      prev.map((item) => (item.id === doc.id ? { ...item, lastOpenedAt: now } : item))
    );
    if (doc.source === 'sample') {
      saveSampleOverride(doc.id, { lastOpenedAt: now });
    } else {
      saveUploadedDocument({ ...doc, lastOpenedAt: now });
    }
  }, []);

  const handleToggleStar = useCallback((id: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (!target) return prev;
      const updated: DocumentItem = { ...target, starred: !target.starred };
      if (target.source === 'sample') {
        saveSampleOverride(id, { starred: updated.starred });
      } else {
        saveUploadedDocument(updated);
      }
      return prev.map((d) => (d.id === id ? updated : d));
    });
  }, []);

  const handleRename = useCallback((id: string, nextName: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (!target) return prev;
      const updated: DocumentItem = { ...target, name: nextName, updatedAt: Date.now() };
      if (target.source === 'sample') {
        saveSampleOverride(id, { name: nextName });
      } else {
        saveUploadedDocument(updated);
      }
      return prev.map((d) => (d.id === id ? updated : d));
    });
  }, []);

  const handleDelete = useCallback((id: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (target?.source === 'sample') {
        saveSampleOverride(id, { deleted: true });
      } else if (target) {
        deleteUploadedDocument(id);
      }
      return prev.filter((d) => d.id !== id);
    });
    if (activeDocId === id) setActiveDocId(null);
  }, [activeDocId]);

  const handleDownload = useCallback((doc: DocumentItem) => {
    let blob: Blob | null = null;
    if (doc.data) {
      blob = new Blob([doc.data.slice(0)]);
    } else if (doc.extension === 'md' || doc.extension === 'txt') {
      blob = new Blob([doc.textContent ?? ''], { type: 'text/plain;charset=utf-8' });
    } else if (doc.htmlContent) {
      blob = new Blob([doc.htmlContent], { type: 'text/html;charset=utf-8' });
    }
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.extension === 'docx' && !doc.data ? `${doc.name}.html` : doc.name;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleFilesSelected = useCallback(async (fileList: FileList) => {
    setImportError(null);
    setIsImporting(true);
    const added: DocumentItem[] = [];
    const unsupported: string[] = [];

    try {
      for (const file of Array.from(fileList)) {
        const ext = getFileExtension(file.name);
        if (!isSupportedExtension(ext)) {
          unsupported.push(file.name);
          continue;
        }

        const buffer = await file.arrayBuffer();
        const category = getCategoryForExtension(ext);
        let metaSummary = ext.toUpperCase();
        let textContent: string | undefined;

        if (ext === 'pdf') {
          try {
            const pdf = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
            const pages = pdf.getPageCount();
            metaSummary = `${pages} ${pages === 1 ? 'page' : 'pages'}`;
          } catch {
            metaSummary = 'PDF document';
          }
        } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
          try {
            const wb = XLSX.read(buffer.slice(0), { type: 'array', bookSheets: true });
            const count = wb.SheetNames.length;
            metaSummary = ext === 'csv' ? '1 sheet' : `${count} ${count === 1 ? 'sheet' : 'sheets'}`;
          } catch {
            metaSummary = ext.toUpperCase();
          }
        } else if (ext === 'md' || ext === 'txt') {
          textContent = new TextDecoder('utf-8').decode(buffer.slice(0));
          const words = countWords(textContent);
          metaSummary = `${words.toLocaleString('en-US')} ${words === 1 ? 'word' : 'words'}`;
        } else if (ext === 'docx') {
          try {
            const extracted = await mammoth.extractRawText({ arrayBuffer: buffer.slice(0) });
            const words = countWords(extracted.value);
            metaSummary = `${words.toLocaleString('en-US')} ${words === 1 ? 'word' : 'words'}`;
          } catch {
            metaSummary = 'Word document';
          }
        }

        const docItem: DocumentItem = {
          id: createDocumentId(),
          name: file.name,
          extension: ext,
          category,
          sizeBytes: file.size,
          updatedAt: file.lastModified || Date.now(),
          lastOpenedAt: Date.now(),
          starred: false,
          source: 'uploaded',
          metaSummary,
          data: buffer,
          textContent,
        };

        await saveUploadedDocument(docItem);
        added.push(docItem);
      }

      if (added.length > 0) {
        setDocuments((prev) => [...added, ...prev]);
        if (unsupported.length === 0) {
          setImportOpen(false);
          if (added.length === 1) {
            setActiveDocId(added[0].id);
          }
        }
      }

      if (unsupported.length > 0) {
        setImportError(
          `Unsupported file format: ${unsupported.join(', ')}. Please select a PDF, XLSX, XLS, CSV, DOCX, TXT, or MD file.`
        );
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? `Failed to read file: ${err.message}` : 'Failed to read selected file.'
      );
    } finally {
      setIsImporting(false);
    }
  }, []);

  if (loadingLibrary) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <div className="text-center">
          <div className="font-display text-xl font-bold text-[#111827] tracking-tight">Folio</div>
          <p className="text-xs text-[#6B7280] mt-1">Loading library...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {activeDoc ? (
        activeDoc.category === 'pdf' ? (
          <PdfReader
            doc={activeDoc}
            onBack={() => setActiveDocId(null)}
            onToggleStar={handleToggleStar}
            onDownload={handleDownload}
          />
        ) : activeDoc.category === 'spreadsheet' ? (
          <SpreadsheetReader
            doc={activeDoc}
            onBack={() => setActiveDocId(null)}
            onToggleStar={handleToggleStar}
          />
        ) : (
          <DocumentReader
            doc={activeDoc}
            paperTheme={prefs.paperTheme}
            readingFont={prefs.readingFont}
            fontSizePx={prefs.fontSizePx}
            onPaperThemeChange={(paperTheme: PaperTheme) => updatePrefs({ paperTheme })}
            onReadingFontChange={(readingFont: ReadingFont) => updatePrefs({ readingFont })}
            onFontSizeChange={(fontSizePx: number) => updatePrefs({ fontSizePx })}
            onBack={() => setActiveDocId(null)}
            onToggleStar={handleToggleStar}
          />
        )
      ) : (
        <LibraryView
          documents={documents}
          filter={filter}
          onFilterChange={setFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={prefs.sortBy}
          onSortChange={(sortBy: SortOption) => updatePrefs({ sortBy })}
          viewMode={prefs.viewMode}
          onViewModeChange={(viewMode: ViewMode) => updatePrefs({ viewMode })}
          onOpenDocument={handleOpenDocument}
          onOpenImport={() => {
            setImportError(null);
            setImportOpen(true);
          }}
          onToggleStar={handleToggleStar}
          onOpenDetails={(doc) => setDetailsDocId(doc.id)}
        />
      )}

      <ImportSheet
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportError(null);
        }}
        onFilesSelected={handleFilesSelected}
        errorMessage={importError}
        onClearError={() => setImportError(null)}
        isImporting={isImporting}
      />

      <FileDetailsSheet
        doc={detailsDoc}
        onClose={() => setDetailsDocId(null)}
        onOpen={handleOpenDocument}
        onToggleStar={handleToggleStar}
        onRename={handleRename}
        onDelete={handleDelete}
        onDownload={handleDownload}
      />
    </>
  );
}
