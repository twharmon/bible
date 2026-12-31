import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  ApparatusNote,
  ChapterData,
  CommentaryEntry,
  LexiconEntry,
  LexiconMeta,
  VerseData,
} from '../types';

export interface StoredBookRecord {
  id: string; // `${versionId}:${bookId}`
  versionId: string;
  bookId: number;
  chapters: Record<number, VerseData[]>;
  downloadedAt: number;
  byteSize: number;
}

export interface StoredChapterRecord {
  id: string; // `${versionId}:${bookId}:${chapter}`
  versionId: string;
  bookId: number;
  chapter: number;
  verses: VerseData[];
  downloadedAt: number;
  byteSize: number;
}

export interface StoredApparatusRecord {
  id: string; // `${source}:${bookId}` or `${source}:${bookId}:${chapter}`
  source: string;
  bookId: number;
  notes: ApparatusNote[];
  downloadedAt: number;
  byteSize: number;
}

export interface StoredCommentaryRecord {
  id: string; // `${commentaryId}:${bookId}:${chapter}`
  commentaryId: string;
  bookId: number;
  chapter: number;
  entries: CommentaryEntry[];
  downloadedAt: number;
  byteSize: number;
}

interface LogosDabarDB extends DBSchema {
  books: {
    key: string;
    value: StoredBookRecord;
    indexes: {
      'by-version': string;
    };
  };
  chapters: {
    key: string;
    value: StoredChapterRecord;
    indexes: {
      'by-version': string;
    };
  };
  lexicons: {
    key: string; // `${lexiconId}:${key}`
    value: LexiconEntry & { id: string };
    indexes: {
      'by-lexicon': string;
      'by-strongs': string;
      'by-lemmaBare': string;
    };
  };
  lexiconMeta: {
    key: string; // lexiconId
    value: LexiconMeta;
  };
  apparatus: {
    key: string;
    value: StoredApparatusRecord;
  };
  commentaries: {
    key: string;
    value: StoredCommentaryRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<LogosDabarDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<LogosDabarDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LogosDabarDB>('logos-dabar-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('books')) {
          const store = db.createObjectStore('books', { keyPath: 'id' });
          store.createIndex('by-version', 'versionId');
        }
        if (!db.objectStoreNames.contains('chapters')) {
          const store = db.createObjectStore('chapters', { keyPath: 'id' });
          store.createIndex('by-version', 'versionId');
        }
        if (!db.objectStoreNames.contains('lexicons')) {
          const store = db.createObjectStore('lexicons', { keyPath: 'id' });
          store.createIndex('by-lexicon', 'lexiconId');
          store.createIndex('by-strongs', 'strongs');
          store.createIndex('by-lemmaBare', 'lemmaBare');
        }
        if (!db.objectStoreNames.contains('lexiconMeta')) {
          db.createObjectStore('lexiconMeta', { keyPath: 'lexiconId' });
        }
        if (!db.objectStoreNames.contains('apparatus')) {
          db.createObjectStore('apparatus', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('commentaries')) {
          db.createObjectStore('commentaries', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

// Book-level storage (SBLGNT, TISCH, SRGNT, BYZ, OSHB)
export async function getStoredBook(
  versionId: string,
  bookId: number
): Promise<StoredBookRecord | undefined> {
  const db = await getDb();
  return db.get('books', `${versionId}:${bookId}`);
}

export async function putStoredBook(record: StoredBookRecord): Promise<void> {
  const db = await getDb();
  await db.put('books', record);
}

export async function listStoredBooksByVersion(versionId: string): Promise<StoredBookRecord[]> {
  const db = await getDb();
  return db.getAllFromIndex('books', 'by-version', versionId);
}

export async function listAllStoredBookKeys(): Promise<{ versionId: string; bookId: number; byteSize: number }[]> {
  const db = await getDb();
  const all = await db.getAll('books');
  return all.map((r) => ({ versionId: r.versionId, bookId: r.bookId, byteSize: r.byteSize }));
}

export async function deleteStoredBooksForVersion(versionId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('books', 'readwrite');
  const keys = await tx.store.index('by-version').getAllKeys(versionId);
  for (const k of keys) {
    await tx.store.delete(k);
  }
  await tx.done;
}

// Chapter-level storage (English & HelloAO translations)
export async function getStoredChapter(
  versionId: string,
  bookId: number,
  chapter: number
): Promise<ChapterData | undefined> {
  const db = await getDb();
  const rec = await db.get('chapters', `${versionId}:${bookId}:${chapter}`);
  if (!rec) return undefined;
  return {
    versionId: rec.versionId,
    bookId: rec.bookId,
    chapter: rec.chapter,
    verses: rec.verses,
  };
}

export async function putStoredChapter(record: StoredChapterRecord): Promise<void> {
  const db = await getDb();
  await db.put('chapters', record);
}

export async function listStoredChaptersByVersion(versionId: string): Promise<StoredChapterRecord[]> {
  const db = await getDb();
  return db.getAllFromIndex('chapters', 'by-version', versionId);
}

// Lexicons
export async function putLexiconEntries(
  lexiconId: string,
  entries: LexiconEntry[],
  byteSize: number
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['lexicons', 'lexiconMeta'], 'readwrite');
  // Delete existing entries for this lexicon first
  const existingKeys = await tx.objectStore('lexicons').index('by-lexicon').getAllKeys(lexiconId);
  for (const k of existingKeys) {
    tx.objectStore('lexicons').delete(k);
  }
  for (const entry of entries) {
    tx.objectStore('lexicons').put({
      ...entry,
      id: `${lexiconId}:${entry.key}`,
    });
  }
  tx.objectStore('lexiconMeta').put({
    lexiconId,
    downloadedAt: Date.now(),
    entryCount: entries.length,
    byteSize,
  });
  await tx.done;
}

export async function getLexiconMetas(): Promise<LexiconMeta[]> {
  const db = await getDb();
  return db.getAll('lexiconMeta');
}

export async function getLexiconEntriesByLexicon(lexiconId: string): Promise<LexiconEntry[]> {
  const db = await getDb();
  return db.getAllFromIndex('lexicons', 'by-lexicon', lexiconId);
}

export async function deleteLexicon(lexiconId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['lexicons', 'lexiconMeta'], 'readwrite');
  const keys = await tx.objectStore('lexicons').index('by-lexicon').getAllKeys(lexiconId);
  for (const k of keys) {
    tx.objectStore('lexicons').delete(k);
  }
  tx.objectStore('lexiconMeta').delete(lexiconId);
  await tx.done;
}

// Apparatus
export async function getStoredApparatus(id: string): Promise<StoredApparatusRecord | undefined> {
  const db = await getDb();
  return db.get('apparatus', id);
}

export async function putStoredApparatus(record: StoredApparatusRecord): Promise<void> {
  const db = await getDb();
  await db.put('apparatus', record);
}

// Commentaries
export async function getStoredCommentary(
  commentaryId: string,
  bookId: number,
  chapter: number
): Promise<StoredCommentaryRecord | undefined> {
  const db = await getDb();
  return db.get('commentaries', `${commentaryId}:${bookId}:${chapter}`);
}

export async function putStoredCommentary(record: StoredCommentaryRecord): Promise<void> {
  const db = await getDb();
  await db.put('commentaries', record);
}

// Global stats / clear
export async function getCacheSummary(): Promise<{
  booksCount: number;
  chaptersCount: number;
  lexiconsCount: number;
  commentariesCount: number;
  apparatusCount: number;
  estimatedBytes: number;
}> {
  const db = await getDb();
  const [books, chapters, lexMetas, commentaries, apparatus] = await Promise.all([
    db.getAll('books'),
    db.getAll('chapters'),
    db.getAll('lexiconMeta'),
    db.getAll('commentaries'),
    db.getAll('apparatus'),
  ]);
  const estimatedBytes =
    books.reduce((s, x) => s + (x.byteSize || 0), 0) +
    chapters.reduce((s, x) => s + (x.byteSize || 0), 0) +
    lexMetas.reduce((s, x) => s + (x.byteSize || 0), 0) +
    commentaries.reduce((s, x) => s + (x.byteSize || 0), 0) +
    apparatus.reduce((s, x) => s + (x.byteSize || 0), 0);
  return {
    booksCount: books.length,
    chaptersCount: chapters.length,
    lexiconsCount: lexMetas.length,
    commentariesCount: commentaries.length,
    apparatusCount: apparatus.length,
    estimatedBytes,
  };
}

export async function clearAllCaches(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['books', 'chapters', 'lexicons', 'lexiconMeta', 'apparatus', 'commentaries'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('books').clear(),
    tx.objectStore('chapters').clear(),
    tx.objectStore('lexicons').clear(),
    tx.objectStore('lexiconMeta').clear(),
    tx.objectStore('apparatus').clear(),
    tx.objectStore('commentaries').clear(),
    tx.done,
  ]);
}
