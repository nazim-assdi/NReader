import type {
  DocumentCategory,
  DocumentItem,
  LibraryFilter,
  SortOption,
  SupportedExtension,
} from '../types/document';

export const SUPPORTED_EXTENSIONS: readonly SupportedExtension[] = [
  'pdf',
  'xlsx',
  'xls',
  'csv',
  'docx',
  'doc',
  'txt',
  'md',
];

export const ACCEPT_ATTRIBUTE = '.pdf,.xlsx,.xls,.csv,.docx,.doc,.txt,.md';

export function getFileExtension(filename: string): string {
  const trimmed = filename.trim();
  const dot = trimmed.lastIndexOf('.');
  if (dot <= 0 || dot === trimmed.length - 1) return '';
  return trimmed.slice(dot + 1).toLowerCase();
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext.toLowerCase());
}

export function getCategoryForExtension(ext: SupportedExtension): DocumentCategory {
  if (ext === 'pdf') return 'pdf';
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') return 'spreadsheet';
  return 'document';
}

export function getCategoryLabel(category: DocumentCategory): string {
  switch (category) {
    case 'pdf':
      return 'PDF';
    case 'spreadsheet':
      return 'Excel';
    case 'document':
      return 'Document';
  }
}

export function getDisplayFormat(ext: SupportedExtension): string {
  switch (ext) {
    case 'pdf':
      return 'PDF';
    case 'xlsx':
      return 'XLSX';
    case 'xls':
      return 'XLS';
    case 'csv':
      return 'CSV';
    case 'docx':
      return 'DOCX';
    case 'doc':
      return 'DOC';
    case 'txt':
      return 'TXT';
    case 'md':
      return 'MD';
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

export function formatRelativeDate(timestamp: number, now: number = Date.now()): string {
  const diffMs = Math.max(0, now - timestamp);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date(now).getFullYear() ? 'numeric' : undefined,
  });
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function stripExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0) return filename;
  return filename.slice(0, dot);
}

export function sanitizeCsvCell(value: string): string {
  const str = String(value ?? '');
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const guarded = needsFormulaGuard ? `'${str}` : str;
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

export function rowsToCsv(rows: string[][]): string {
  return rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\r\n');
}

export function filterAndSortDocuments(
  docs: DocumentItem[],
  filter: LibraryFilter,
  query: string,
  sortBy: SortOption
): DocumentItem[] {
  const q = query.trim().toLowerCase();

  const filtered = docs.filter((doc) => {
    if (filter === 'starred' && !doc.starred) return false;
    if (
      (filter === 'pdf' || filter === 'document' || filter === 'spreadsheet') &&
      doc.category !== filter
    ) {
      return false;
    }
    if (!q) return true;
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.extension.toLowerCase().includes(q) ||
      getCategoryLabel(doc.category).toLowerCase().includes(q) ||
      doc.metaSummary.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      case 'size':
        return b.sizeBytes - a.sizeBytes;
      case 'type': {
        const typeCmp = a.category.localeCompare(b.category);
        if (typeCmp !== 0) return typeCmp;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      }
      case 'recent':
      default: {
        const aTime = a.lastOpenedAt ?? a.updatedAt;
        const bTime = b.lastOpenedAt ?? b.updatedAt;
        return bTime - aTime;
      }
    }
  });

  return sorted;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function createDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getMostRecentDocument(docs: DocumentItem[]): DocumentItem | null {
  let latest: DocumentItem | null = null;
  for (const doc of docs) {
    if (doc.lastOpenedAt === null) continue;
    if (!latest || (latest.lastOpenedAt ?? 0) < doc.lastOpenedAt) {
      latest = doc;
    }
  }
  return latest;
}

export function estimateReadTime(doc: Pick<DocumentItem, 'category' | 'metaSummary'>): string | null {
  if (doc.category === 'spreadsheet') return null;
  const match = doc.metaSummary.replace(/,/g, '').match(/(\d+)\s+(word|page)/i);
  if (!match) return null;
  const count = Number(match[1]);
  if (!Number.isFinite(count) || count <= 0) return null;
  const unit = match[2].toLowerCase();
  const minutes = unit === 'page' ? Math.max(1, Math.round(count * 1.5)) : Math.max(1, Math.ceil(count / 200));
  return `${minutes} min read`;
}
