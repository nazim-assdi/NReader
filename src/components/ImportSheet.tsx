import { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileSpreadsheet, FileText, FileType2, FolderOpen, Upload, X } from 'lucide-react';
import { ACCEPT_ATTRIBUTE } from '../utils/fileHelpers';

interface ImportSheetProps {
  open: boolean;
  onClose: () => void;
  onFilesSelected: (files: FileList) => Promise<void>;
  errorMessage: string | null;
  onClearError: () => void;
  isImporting: boolean;
}

export function ImportSheet({
  open,
  onClose,
  onFilesSelected,
  errorMessage,
  onClearError,
  isImporting,
}: ImportSheetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/35 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E6EC] shadow-xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div className="w-10 h-1 rounded-full bg-[#CBD2DC] mx-auto mb-4 sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="import-sheet-title" className="text-lg font-semibold text-[#111827] tracking-tight">
              Open File
            </h2>
            <p className="text-sm text-[#6B7280] mt-0.5">
              Files are parsed locally on your device for private reading.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close open file dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#6B7280] hover:text-[#111827] hover:bg-[#F1F3F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF3F2] border border-[#FECDCA] text-sm text-[#B42318]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMessage}</div>
            <button
              type="button"
              onClick={onClearError}
              aria-label="Dismiss error"
              className="shrink-0 p-0.5 rounded hover:bg-[#B42318]/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-7 sm:p-8 text-center transition-colors ${
            dragging ? 'border-[#1E3A5F] bg-[#EEF2F7]' : 'border-[#CBD2DC] bg-[#F6F7F9]/70'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E6EC] flex items-center justify-center mx-auto mb-3.5 text-[#1E3A5F]">
            <Upload className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <p className="text-sm font-medium text-[#111827]">
            {isImporting ? 'Reading file...' : 'Drop a file here or browse your device'}
          </p>
          <p className="text-xs text-[#6B7280] mt-1">
            Supports PDF, XLSX, XLS, CSV, DOCX, TXT, and Markdown
          </p>

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            multiple
            onChange={handleFileChange}
            className="hidden"
            aria-label="Choose document, spreadsheet, or PDF file"
          />

          <button
            type="button"
            disabled={isImporting}
            onClick={() => inputRef.current?.click()}
            className="mt-5 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C49] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
          >
            <FolderOpen className="w-4 h-4" />
            <span>{isImporting ? 'Opening...' : 'Browse Files'}</span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#E2E6EC] grid grid-cols-3 gap-3 text-left">
          <div className="flex items-start gap-2">
            <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[#111827]">Documents</div>
              <div className="text-[11px] text-[#6B7280] font-mono">DOCX, TXT, MD</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0E6E3A] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[#111827]">Spreadsheets</div>
              <div className="text-[11px] text-[#6B7280] font-mono">XLSX, XLS, CSV</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <FileType2 className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-[#111827]">PDF Files</div>
              <div className="text-[11px] text-[#6B7280] font-mono">PDF reports</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
