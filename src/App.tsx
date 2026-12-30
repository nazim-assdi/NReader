import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { NReaderFiles, type IncomingReaderFile } from './native/nreaderFiles';
import { PDFDocument } from 'pdf-lib';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type {
  AppTheme,
  DocumentItem,
  LibraryFilter,
  PaperTheme,
  ReaderPreferences,
  ReadingFont,
  SortOption,
  ViewMode,
} from './types/document';
import {
  ACCEPT_ATTRIBUTE,
  countWords,
  createDocumentId,
  getCategoryForExtension,
  getFileExtension,
  isSupportedExtension,
} from './utils/fileHelpers';
import {
  deleteUploadedDocument,
  loadPreferences,
  loadUploadedDocuments,
  savePreferences,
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

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Hydrate uploaded documents from IndexedDB
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const uploaded = await loadUploadedDocuments();
      if (!cancelled) {
        setDocuments(uploaded);
        setLoadingLibrary(false);
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync global Light / Sepia theme class and mobile status bar color
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.appTheme === 'sepia') {
      root.classList.add('theme-sepia');
    } else {
      root.classList.remove('theme-sepia');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', prefs.appTheme === 'sepia' ? '#FBF6EC' : '#FFFFFF');
    }
  }, [prefs.appTheme]);

  const updatePrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const handleAppThemeChange = useCallback((appTheme: AppTheme) => {
    updatePrefs({
      appTheme,
      paperTheme: appTheme === 'sepia' ? 'sepia' : 'paper',
    });
  }, [updatePrefs]);

  const activeDoc = activeDocId ? documents.find((d) => d.id === activeDocId) ?? null : null;
  const detailsDoc = detailsDocId ? documents.find((d) => d.id === detailsDocId) ?? null : null;

  const handleOpenDocument = useCallback((doc: DocumentItem) => {
    const now = Date.now();
    setActiveDocId(doc.id);
    setDocuments((prev) =>
      prev.map((item) => (item.id === doc.id ? { ...item, lastOpenedAt: now } : item))
    );
    saveUploadedDocument({ ...doc, lastOpenedAt: now });
  }, []);

  const handleToggleStar = useCallback((id: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (!target) return prev;
      const updated: DocumentItem = { ...target, starred: !target.starred };
      saveUploadedDocument(updated);
      return prev.map((d) => (d.id === id ? updated : d));
    });
  }, []);

  const handleRename = useCallback((id: string, nextName: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (!target) return prev;
      const updated: DocumentItem = { ...target, name: nextName, updatedAt: Date.now() };
      saveUploadedDocument(updated);
      return prev.map((d) => (d.id === id ? updated : d));
    });
  }, []);

  const handleDelete = useCallback((id: string) => {
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === id);
      if (target) {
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

  const handleFilesSelected = useCallback(async (fileList: FileList | File[]) => {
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

  // Open Android's system document picker directly from the first tap.
  // Calling input.click() synchronously here preserves the native user gesture.
  const openFilePicker = useCallback(() => {
    setImportError(null);
    fileInputRef.current?.click();
  }, []);

  // Accept files opened from Android file managers (Open with / Share to NReader).
  const handleIncomingFile = useCallback(async (incoming: IncomingReaderFile) => {
    try {
      const binary = atob(incoming.dataBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      const file = new File([bytes], incoming.name || 'Imported document', {
        type: incoming.mimeType || 'application/octet-stream',
        lastModified: Date.now(),
      });
      await handleFilesSelected([file]);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Could not read the shared file.');
    }
  }, [handleFilesSelected]);

  useEffect(() => {
    if (loadingLibrary || !Capacitor.isNativePlatform()) return;
    let disposed = false;
    let fileListener: { remove: () => Promise<void> } | undefined;
    let errorListener: { remove: () => Promise<void> } | undefined;

    const connectFileEvents = async () => {
      try {
        const received = await NReaderFiles.addListener('fileReceived', (file) => {
          void handleIncomingFile(file);
        });
        const failed = await NReaderFiles.addListener('fileError', (error) => {
          setImportError(error.message);
        });
        if (disposed) {
          await received.remove();
          await failed.remove();
          return;
        }
        fileListener = received;
        errorListener = failed;
      } catch (error) {
        console.error('NReader native file listener could not start', error);
      }
    };

    void connectFileEvents();
    return () => {
      disposed = true;
      void fileListener?.remove();
      void errorListener?.remove();
    };
  }, [loadingLibrary, handleIncomingFile]);

  if (loadingLibrary) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center">
        <div className="text-center flex flex-col items-center">
          <img src="/nreader-icon.png" alt="" className="w-16 h-16 object-contain nreader-logo mb-2" />
          <div className="font-display text-xl font-bold text-[var(--text-ink)] tracking-tight">NReader</div>
          <p className="text-[10px] font-semibold tracking-[0.18em] text-[var(--text-muted)] mt-1">PRIVATE DOCUMENT WORKSPACE</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        multiple
        className="hidden"
        aria-label="Choose a PDF, Word, Excel, or text file"
        onChange={async (event) => {
          const files = event.currentTarget.files;
          if (files && files.length > 0) {
            await handleFilesSelected(files);
          }
          event.currentTarget.value = '';
        }}
      />
      {activeDoc ? (
        activeDoc.category === 'pdf' ? (
          <PdfReader
            doc={activeDoc}
            appTheme={prefs.appTheme}
            onToggleTheme={() => handleAppThemeChange(prefs.appTheme === 'sepia' ? 'light' : 'sepia')}
            onBack={() => setActiveDocId(null)}
            onToggleStar={handleToggleStar}
            onDownload={handleDownload}
          />
        ) : activeDoc.category === 'spreadsheet' ? (
          <SpreadsheetReader
            doc={activeDoc}
            appTheme={prefs.appTheme}
            onToggleTheme={() => handleAppThemeChange(prefs.appTheme === 'sepia' ? 'light' : 'sepia')}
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
          appTheme={prefs.appTheme}
          onAppThemeChange={handleAppThemeChange}
          onOpenDocument={handleOpenDocument}
          onOpenImport={openFilePicker}
          onFilesDropped={handleFilesSelected}
          onToggleStar={handleToggleStar}
          onOpenDetails={(doc) => setDetailsDocId(doc.id)}
        />
      )}

      <ImportSheet
        open={Boolean(importError)}
        onClose={() => setImportError(null)}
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
