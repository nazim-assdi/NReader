import { useEffect, useState } from 'react';
import { Download, Star, Trash2, X } from 'lucide-react';
import type { DocumentItem } from '../types/document';
import {
  formatFileSize,
  formatRelativeDate,
  getCategoryLabel,
  getDisplayFormat,
} from '../utils/fileHelpers';
import { FileTypeIcon } from './FileTypeIcon';

interface FileDetailsSheetProps {
  doc: DocumentItem | null;
  onClose: () => void;
  onOpen: (doc: DocumentItem) => void;
  onToggleStar: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
  onDelete: (id: string) => void;
  onDownload: (doc: DocumentItem) => void;
}

export function FileDetailsSheet({
  doc,
  onClose,
  onOpen,
  onToggleStar,
  onRename,
  onDelete,
  onDownload,
}: FileDetailsSheetProps) {
  const [nameInput, setNameInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (doc) {
      setNameInput(doc.name);
      setConfirmDelete(false);
    }
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [doc, onClose]);

  if (!doc) return null;

  const canDownload = Boolean(doc.data || doc.textContent || doc.htmlContent);

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned || cleaned === doc.name) return;
    onRename(doc.id, cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/35 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-details-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-[var(--bg-surface)] rounded-t-3xl sm:rounded-2xl border border-[var(--border-line)] shadow-xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-4 sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeIcon category={doc.category} extension={doc.extension} size="lg" />
            <div className="min-w-0">
              <h2
                id="file-details-title"
                className="text-base font-semibold text-[var(--text-ink)] truncate"
              >
                {doc.name}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                {getCategoryLabel(doc.category)} · {getDisplayFormat(doc.extension)} · {doc.metaSummary}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file details"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface-subtle)] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleRenameSubmit} className="mb-5">
          <label htmlFor="rename-file-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            File name
          </label>
          <div className="flex gap-2">
            <input
              id="rename-file-input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25 focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!nameInput.trim() || nameInput.trim() === doc.name}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-ink)] text-sm font-medium hover:bg-[var(--border-line)] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              Save
            </button>
          </div>
        </form>

        <dl className="grid grid-cols-2 gap-y-3 gap-x-4 py-4 border-y border-[var(--border-line)] text-sm mb-5">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Size</dt>
            <dd className="font-medium text-[var(--text-ink)] tabular-nums mt-0.5">{formatFileSize(doc.sizeBytes)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Format</dt>
            <dd className="font-medium text-[var(--text-ink)] font-mono text-xs mt-1">{getDisplayFormat(doc.extension)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Updated</dt>
            <dd className="font-medium text-[var(--text-ink)] tabular-nums mt-0.5">{formatRelativeDate(doc.updatedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Last opened</dt>
            <dd className="font-medium text-[var(--text-ink)] tabular-nums mt-0.5">
              {doc.lastOpenedAt ? formatRelativeDate(doc.lastOpenedAt) : 'Not opened yet'}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onOpen(doc);
              onClose();
            }}
            className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors"
          >
            Open File
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onToggleStar(doc.id)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-line)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Star
                className={`w-4 h-4 ${doc.starred ? 'fill-[#B45309] text-[#B45309]' : 'text-[var(--text-muted)]'}`}
              />
              <span>{doc.starred ? 'Starred' : 'Add Star'}</span>
            </button>

            <button
              type="button"
              disabled={!canDownload}
              onClick={() => onDownload(doc)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-line)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-canvas)] disabled:opacity-40 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Download</span>
            </button>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full min-h-[44px] rounded-xl text-sm font-medium text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove from Library</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 p-2 rounded-xl bg-[#FEF3F2] border border-[#FECDCA]">
              <span className="text-xs text-[#B42318] flex-1 pl-2 font-medium">Remove this file?</span>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(doc.id);
                  onClose();
                }}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-white bg-[#B42318] hover:bg-[#912018] transition-colors"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
