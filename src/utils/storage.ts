import type { DocumentItem, ReaderPreferences } from '../types/document';

const DB_NAME = 'folio-reader-db';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';

const PREFS_KEY = 'folio_reader_prefs_v1';
const SAMPLE_META_KEY = 'folio_reader_sample_meta_v1';

export const DEFAULT_PREFS: ReaderPreferences = {
  paperTheme: 'paper',
  readingFont: 'serif',
  fontSizePx: 16,
  viewMode: 'list',
  sortBy: 'recent',
};

export interface SampleMetaOverride {
  starred?: boolean;
  lastOpenedAt?: number | null;
  name?: string;
  deleted?: boolean;
}

export function loadPreferences(): ReaderPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      paperTheme:
        parsed.paperTheme === 'paper' || parsed.paperTheme === 'crisp' || parsed.paperTheme === 'sepia'
          ? parsed.paperTheme
          : DEFAULT_PREFS.paperTheme,
      readingFont: parsed.readingFont === 'sans' || parsed.readingFont === 'serif' ? parsed.readingFont : DEFAULT_PREFS.readingFont,
      fontSizePx:
        typeof parsed.fontSizePx === 'number' && parsed.fontSizePx >= 13 && parsed.fontSizePx <= 24
          ? parsed.fontSizePx
          : DEFAULT_PREFS.fontSizePx,
      viewMode: parsed.viewMode === 'list' || parsed.viewMode === 'grid' ? parsed.viewMode : DEFAULT_PREFS.viewMode,
      sortBy:
        parsed.sortBy === 'recent' || parsed.sortBy === 'name' || parsed.sortBy === 'size' || parsed.sortBy === 'type'
          ? parsed.sortBy
          : DEFAULT_PREFS.sortBy,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSampleOverrides(): Record<string, SampleMetaOverride> {
  try {
    const raw = localStorage.getItem(SAMPLE_META_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SampleMetaOverride>;
  } catch {
    return {};
  }
}

export function saveSampleOverride(id: string, patch: SampleMetaOverride): void {
  try {
    const current = loadSampleOverrides();
    current[id] = { ...(current[id] ?? {}), ...patch };
    localStorage.setItem(SAMPLE_META_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadUploadedDocuments(): Promise<DocumentItem[]> {
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readonly');
      const store = tx.objectStore(STORE_DOCS);
      const req = store.getAll();
      req.onsuccess = () => {
        resolve(Array.isArray(req.result) ? (req.result as DocumentItem[]) : []);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveUploadedDocument(doc: DocumentItem): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readwrite');
      const store = tx.objectStore(STORE_DOCS);
      store.put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteUploadedDocument(id: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readwrite');
      const store = tx.objectStore(STORE_DOCS);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
