import { BOOK_BY_ID, BOOKS, NT_BOOKS, OT_BOOKS } from '../data/books';
import { COMMENTARY_BY_ID, LEXICON_BY_ID, VERSION_BY_ID } from '../data/catalog';
import {
  deleteLexicon,
  deleteStoredBooksForVersion,
  getLexiconEntriesByLexicon,
  getLexiconMetas,
  getStoredApparatus,
  getStoredBook,
  getStoredChapter,
  getStoredCommentary,
  listAllStoredBookKeys,
  listStoredBooksByVersion,
  listStoredChaptersByVersion,
  putLexiconEntries,
  putStoredApparatus,
  putStoredBook,
  putStoredChapter,
  putStoredCommentary,
  type StoredBookRecord,
} from '../db/storage';
import { parseSblgntApparatusXml, parseSpuriousApparatusJson } from '../parsers/apparatus';
import { parseHelloAoCommentary } from '../parsers/commentary';
import { normalizeGreek } from '../parsers/greek';
import { normalizeHebrew } from '../parsers/hebrew';
import {
  parseAbbottSmithXml,
  parseBdbXml,
  parseDodsonCsv,
  parseStepBibleTsv,
  parseStrongsJs,
} from '../parsers/lexicons';
import {
  parseByzantineBook,
  parseHelloAoChapter,
  parseMorphGntBook,
  parseOshbBook,
  parseSrgntAll,
  parseTischendorfBook,
} from '../parsers/texts';
import type {
  ApparatusNote,
  ChapterData,
  CommentaryEntry,
  LexiconEntry,
  LexiconMeta,
  VerseData,
  WordToken,
} from '../types';
import {
  fetchGzipJson,
  hydrateCompactBook,
  type CompactBookPayload,
} from './dataHydrator';

export interface LoadProgress {
  label: string;
  loaded?: number;
  total?: number;
}

const DATA_BASE = `${import.meta.env.BASE_URL}data`;
const SELF_HOSTED_BOOK_VERSIONS = new Set(['SBLGNT', 'TISCH', 'SRGNT', 'BYZ', 'OSHB', 'BSB']);

// Fast in-memory caches
const bookMemCache = new Map<string, StoredBookRecord>();
const chapterMemCache = new Map<string, ChapterData>();
const apparatusMemCache = new Map<string, ApparatusNote[]>();
const commentaryMemCache = new Map<string, CommentaryEntry[]>();
const inflightMap = new Map<string, Promise<unknown>>();

// Lexicon in-memory index per lexiconId
interface LexiconMemoryIndex {
  entries: LexiconEntry[];
  byStrongs: Map<string, LexiconEntry[]>;
  byLemmaExact: Map<string, LexiconEntry[]>;
  byLemmaBare: Map<string, LexiconEntry[]>;
}
const lexiconIndexCache = new Map<string, LexiconMemoryIndex>();

function dedup<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflightMap.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = fn().finally(() => inflightMap.delete(key));
  inflightMap.set(key, p);
  return p;
}

async function fetchTextWithProgress(
  url: string,
  label: string,
  onProgress?: (p: LoadProgress) => void,
  signal?: AbortSignal
): Promise<{ text: string; byteSize: number }> {
  onProgress?.({ label });
  const resp = await fetch(url, { signal });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} while fetching ${label}`);
  }

  const contentLengthHeader = resp.headers.get('content-length');
  const total = contentLengthHeader ? parseInt(contentLengthHeader, 10) : undefined;

  if (!resp.body || !onProgress) {
    const text = await resp.text();
    return { text, byteSize: new TextEncoder().encode(text).byteLength };
  }

  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress({ label, loaded, total });
    }
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const text = new TextDecoder('utf-8').decode(merged);
  return { text, byteSize: loaded };
}

// ---------- CHAPTER / BOOK LAZY LOADING ----------

export async function loadChapter(
  versionId: string,
  bookId: number,
  chapter: number,
  onProgress?: (p: LoadProgress) => void
): Promise<ChapterData> {
  const version = VERSION_BY_ID.get(versionId);
  const book = BOOK_BY_ID.get(bookId);
  if (!version || !book) {
    throw new Error(`Unknown version (${versionId}) or book (${bookId})`);
  }

  if (!version.testaments.includes(book.testament)) {
    throw new Error(`${version.name} does not contain ${book.name}.`);
  }

  const chKey = `${versionId}:${bookId}:${chapter}`;
  const memCh = chapterMemCache.get(chKey);
  if (memCh) return memCh;

  // Self-hosted book-granular versions (SBLGNT, TISCH, SRGNT, BYZ, OSHB, BSB)
  if (SELF_HOSTED_BOOK_VERSIONS.has(versionId) || version.sourceType !== 'helloao') {
    const bookRecord = await loadBook(versionId, bookId, onProgress);
    const verses = bookRecord.chapters[chapter] ?? [];
    const data: ChapterData = { versionId, bookId, chapter, verses };
    chapterMemCache.set(chKey, data);
    return data;
  }

  // Chapter-granular remote English translations (HelloAO)
  return dedup(`ch:${chKey}`, async () => {
    const stored = await getStoredChapter(versionId, bookId, chapter);
    if (stored) {
      chapterMemCache.set(chKey, stored);
      return stored;
    }

    const url = `https://bible.helloao.org/api/${version.helloAoId}/${book.usfm}/${chapter}.json`;
    const { text, byteSize } = await fetchTextWithProgress(
      url,
      `Downloading ${book.name} ${chapter} (${version.shortName})...`,
      onProgress
    );
    const json = JSON.parse(text);
    const verses = parseHelloAoChapter(bookId, chapter, json);
    const data: ChapterData = { versionId, bookId, chapter, verses };

    await putStoredChapter({
      id: chKey,
      versionId,
      bookId,
      chapter,
      verses,
      downloadedAt: Date.now(),
      byteSize,
    });
    chapterMemCache.set(chKey, data);
    return data;
  });
}

export async function loadBook(
  versionId: string,
  bookId: number,
  onProgress?: (p: LoadProgress) => void,
  signal?: AbortSignal
): Promise<StoredBookRecord> {
  const version = VERSION_BY_ID.get(versionId);
  const book = BOOK_BY_ID.get(bookId);
  if (!version || !book) {
    throw new Error(`Unknown version (${versionId}) or book (${bookId})`);
  }

  const key = `${versionId}:${bookId}`;
  const mem = bookMemCache.get(key);
  if (mem) return mem;

  return dedup(`book:${key}`, async () => {
    const stored = await getStoredBook(versionId, bookId);
    if (stored) {
      bookMemCache.set(key, stored);
      return stored;
    }

    let chapters: Record<number, VerseData[]> | null = null;
    let byteSize = 0;

    // 1. Try self-hosted compact `.json.gz` first!
    if (SELF_HOSTED_BOOK_VERSIONS.has(versionId)) {
      const label = `Loading ${book.name} (${version.shortName})...`;
      try {
        onProgress?.({ label });
        const selfUrl = `${DATA_BASE}/texts/${versionId}/${bookId}.json.gz`;
        const res = await fetchGzipJson<CompactBookPayload>(
          selfUrl,
          (loaded, total) => onProgress?.({ label, loaded, total }),
          signal
        );
        chapters = hydrateCompactBook(res.data);
        byteSize = res.byteSize;
      } catch (err) {
        if (signal?.aborted) throw err;
        // Fall through to upstream fallback if self-hosted asset is missing
      }
    }

    // 2. Upstream fallback (if not self-hosted or self-hosted fetch unavailable)
    if (!chapters) {
      if (version.sourceType === 'morphgnt') {
        if (!book.morphgntFile) throw new Error(`${book.name} is not in MorphGNT SBLGNT`);
        const url = `https://raw.githubusercontent.com/morphgnt/sblgnt/master/${book.morphgntFile}`;
        const res = await fetchTextWithProgress(
          url,
          `Downloading ${book.name} (SBLGNT)...`,
          onProgress,
          signal
        );
        chapters = parseMorphGntBook(bookId, res.text);
        byteSize = res.byteSize;
      } else if (version.sourceType === 'tischendorf') {
        if (!book.tischendorfFile) throw new Error(`${book.name} is not in Tischendorf 8th`);
        const url = `https://raw.githubusercontent.com/morphgnt/tischendorf/master/text/parsed/${book.tischendorfFile}`;
        const res = await fetchTextWithProgress(
          url,
          `Downloading ${book.name} (Tischendorf 8th)...`,
          onProgress,
          signal
        );
        chapters = parseTischendorfBook(bookId, res.text);
        byteSize = res.byteSize;
      } else if (version.sourceType === 'srgnt') {
        const url = `https://raw.githubusercontent.com/Center-for-New-Testament-Restoration/SR/main/SR.tsv`;
        const res = await fetchTextWithProgress(
          url,
          `Downloading Statistical Restoration GNT (all 27 books)...`,
          onProgress,
          signal
        );
        const allBooks = parseSrgntAll(res.text);
        const avgSize = Math.round(res.byteSize / Math.max(1, allBooks.size));
        const now = Date.now();
        for (const [bid, chs] of allBooks.entries()) {
          const rec: StoredBookRecord = {
            id: `${versionId}:${bid}`,
            versionId,
            bookId: bid,
            chapters: chs,
            downloadedAt: now,
            byteSize: avgSize,
          };
          bookMemCache.set(rec.id, rec);
          await putStoredBook(rec);
        }
        const target = bookMemCache.get(key);
        if (!target) throw new Error(`Book ${book.name} not found in SRGNT`);
        return target;
      } else if (version.sourceType === 'byzantine') {
        if (!book.byzantineFile) throw new Error(`${book.name} is not in Byzantine RP2018`);
        const url = `https://raw.githubusercontent.com/byztxt/byzantine-majority-text/master/editions/rp2018/csv/accented/with-variants/${book.byzantineFile}`;
        const res = await fetchTextWithProgress(
          url,
          `Downloading ${book.name} (Byzantine RP2018)...`,
          onProgress,
          signal
        );
        const parsed = parseByzantineBook(bookId, res.text);
        chapters = parsed.chapters;
        byteSize = res.byteSize;
        const appKey = `byz-na28:${bookId}`;
        apparatusMemCache.set(appKey, parsed.apparatus);
        await putStoredApparatus({
          id: appKey,
          source: 'byz-na28',
          bookId,
          notes: parsed.apparatus,
          downloadedAt: Date.now(),
          byteSize: 0,
        });
      } else if (version.sourceType === 'oshb') {
        if (!book.morphhbFile) throw new Error(`${book.name} is not in OSHB WLC`);
        const url = `https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/${book.morphhbFile}`;
        const res = await fetchTextWithProgress(
          url,
          `Downloading ${book.name} (WLC / OSHB)...`,
          onProgress,
          signal
        );
        const parsed = parseOshbBook(bookId, res.text);
        chapters = parsed.chapters;
        byteSize = res.byteSize;
        const appKey = `masoretic-qk:${bookId}`;
        apparatusMemCache.set(appKey, parsed.apparatus);
        await putStoredApparatus({
          id: appKey,
          source: 'masoretic-qk',
          bookId,
          notes: parsed.apparatus,
          downloadedAt: Date.now(),
          byteSize: 0,
        });
      } else if (version.sourceType === 'helloao') {
        // Fallback if self-hosted BSB wasn't found: fetch chapter 1..N lazily via helloao isn't ideal for full book
        throw new Error(`${version.shortName} book ${book.name} is currently unavailable.`);
      }
    }

    const record: StoredBookRecord = {
      id: key,
      versionId,
      bookId,
      chapters: chapters ?? {},
      downloadedAt: Date.now(),
      byteSize,
    };
    await putStoredBook(record);
    bookMemCache.set(key, record);
    return record;
  });
}

// Pre-download all books of a version's testament (for instant whole-testament search & offline use)
export async function downloadAllBooksForVersion(
  versionId: string,
  onProgress: (done: number, total: number, currentBook: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const version = VERSION_BY_ID.get(versionId);
  if (!version) return;

  const books =
    version.testaments.length === 2
      ? BOOKS
      : version.testaments.includes('NT')
      ? NT_BOOKS
      : OT_BOOKS;

  const existing = new Set((await listStoredBooksByVersion(versionId)).map((b) => b.bookId));
  let done = existing.size;
  onProgress(done, books.length, '');

  const remaining = books.filter((b) => !existing.has(b.id));
  const CONCURRENCY = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < remaining.length) {
      if (signal?.aborted) return;
      const b = remaining[cursor++];
      onProgress(done, books.length, b.name);
      try {
        await loadBook(versionId, b.id, undefined, signal);
      } catch (e) {
        if (signal?.aborted) return;
        console.warn(`Failed downloading ${b.name}:`, e);
      }
      done++;
      onProgress(done, books.length, b.name);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
}

export async function getAllCachedBookRecordsForVersion(
  versionId: string
): Promise<StoredBookRecord[]> {
  const records = await listStoredBooksByVersion(versionId);
  for (const r of records) {
    bookMemCache.set(r.id, r);
  }
  return records;
}

export async function getCachedChaptersForVersion(versionId: string) {
  return listStoredChaptersByVersion(versionId);
}

export async function getCachedBookIdMap(): Promise<Map<string, Set<number>>> {
  const all = await listAllStoredBookKeys();
  const map = new Map<string, Set<number>>();
  for (const item of all) {
    let set = map.get(item.versionId);
    if (!set) {
      set = new Set();
      map.set(item.versionId, set);
    }
    set.add(item.bookId);
  }
  return map;
}

export async function removeVersionBooks(versionId: string): Promise<void> {
  await deleteStoredBooksForVersion(versionId);
  for (const k of Array.from(bookMemCache.keys())) {
    if (k.startsWith(`${versionId}:`)) bookMemCache.delete(k);
  }
  for (const k of Array.from(chapterMemCache.keys())) {
    if (k.startsWith(`${versionId}:`)) chapterMemCache.delete(k);
  }
}

// ---------- LEXICONS (SELF-HOSTED GZIPPED JSON FIRST + UPSTREAM FALLBACK) ----------

function buildLexiconIndex(entries: LexiconEntry[]): LexiconMemoryIndex {
  const byStrongs = new Map<string, LexiconEntry[]>();
  const byLemmaExact = new Map<string, LexiconEntry[]>();
  const byLemmaBare = new Map<string, LexiconEntry[]>();

  for (const e of entries) {
    if (e.strongs) {
      const list = byStrongs.get(e.strongs) ?? [];
      list.push(e);
      byStrongs.set(e.strongs, list);
    }
    if (e.lemma) {
      const list = byLemmaExact.get(e.lemma) ?? [];
      list.push(e);
      byLemmaExact.set(e.lemma, list);
    }
    if (e.lemmaBare) {
      const list = byLemmaBare.get(e.lemmaBare) ?? [];
      list.push(e);
      byLemmaBare.set(e.lemmaBare, list);
    }
  }
  return { entries, byStrongs, byLemmaExact, byLemmaBare };
}

export async function ensureLexiconInMemory(lexiconId: string): Promise<LexiconMemoryIndex | null> {
  const existing = lexiconIndexCache.get(lexiconId);
  if (existing) return existing;

  return dedup(`lexmem:${lexiconId}`, async () => {
    const entries = await getLexiconEntriesByLexicon(lexiconId);
    if (entries.length === 0) return null;
    const idx = buildLexiconIndex(entries);
    lexiconIndexCache.set(lexiconId, idx);
    return idx;
  });
}

export async function downloadLexicon(
  lexiconId: string,
  onProgress?: (p: LoadProgress) => void
): Promise<LexiconMeta> {
  const info = LEXICON_BY_ID.get(lexiconId);
  if (!info) throw new Error(`Unknown lexicon: ${lexiconId}`);

  return dedup(`lexdl:${lexiconId}`, async () => {
    let entries: LexiconEntry[] | null = null;
    let totalBytes = 0;

    // 1. Try pre-parsed self-hosted `.json.gz` first!
    const label = `Downloading ${info.name}...`;
    try {
      onProgress?.({ label });
      const res = await fetchGzipJson<LexiconEntry[]>(
        `${DATA_BASE}/lexicons/${lexiconId}.json.gz`,
        (loaded, total) => onProgress?.({ label, loaded, total })
      );
      entries = res.data;
      totalBytes = res.byteSize;
    } catch {
      // Fall back to upstream source
    }

    // 2. Upstream fallback
    if (!entries) {
      if (lexiconId === 'dodson') {
        const res = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/biblicalhumanities/Dodson-Greek-Lexicon/master/dodson.csv',
          'Downloading Dodson Greek Lexicon...',
          onProgress
        );
        entries = parseDodsonCsv(res.text);
        totalBytes = res.byteSize;
      } else if (lexiconId === 'strongs-grk') {
        const res = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/openscriptures/strongs/master/greek/strongs-greek-dictionary.js',
          "Downloading Strong's Greek Dictionary...",
          onProgress
        );
        entries = parseStrongsJs(res.text, 'greek');
        totalBytes = res.byteSize;
      } else if (lexiconId === 'strongs-heb') {
        const res = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js',
          "Downloading Strong's Hebrew Dictionary...",
          onProgress
        );
        entries = parseStrongsJs(res.text, 'hebrew');
        totalBytes = res.byteSize;
      } else if (lexiconId === 'tbesg') {
        const file = encodeURIComponent(
          'TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt'
        );
        const res = await fetchTextWithProgress(
          `https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/${file}`,
          'Downloading STEPBible Greek Lexicon (TBESG)...',
          onProgress
        );
        entries = parseStepBibleTsv(res.text, 'greek');
        totalBytes = res.byteSize;
      } else if (lexiconId === 'tbesh') {
        const file = encodeURIComponent(
          'TBESH - Translators Brief lexicon of Extended Strongs for Hebrew - STEPBible.org CC BY.txt'
        );
        const res = await fetchTextWithProgress(
          `https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/${file}`,
          'Downloading STEPBible Hebrew Lexicon (TBESH)...',
          onProgress
        );
        entries = parseStepBibleTsv(res.text, 'hebrew');
        totalBytes = res.byteSize;
      } else if (lexiconId === 'abbott-smith') {
        const res = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/translatable-exegetical-tools/Abbott-Smith/master/abbott-smith.tei.xml',
          'Downloading Abbott-Smith Manual Greek Lexicon...',
          onProgress
        );
        entries = parseAbbottSmithXml(res.text);
        totalBytes = res.byteSize;
      } else if (lexiconId === 'bdb') {
        const idxRes = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/openscriptures/HebrewLexicon/master/LexicalIndex.xml',
          'Downloading BDB Lexical Index (1/2)...',
          onProgress
        );
        const bdbRes = await fetchTextWithProgress(
          'https://raw.githubusercontent.com/openscriptures/HebrewLexicon/master/BrownDriverBriggs.xml',
          'Downloading Brown-Driver-Briggs Lexicon (2/2)...',
          onProgress
        );
        entries = parseBdbXml(idxRes.text, bdbRes.text);
        totalBytes = idxRes.byteSize + bdbRes.byteSize;
      } else {
        entries = [];
      }
    }

    await putLexiconEntries(lexiconId, entries, totalBytes);
    lexiconIndexCache.set(lexiconId, buildLexiconIndex(entries));

    return {
      lexiconId,
      downloadedAt: Date.now(),
      entryCount: entries.length,
      byteSize: totalBytes,
    };
  });
}

export async function removeLexiconFromCache(lexiconId: string): Promise<void> {
  await deleteLexicon(lexiconId);
  lexiconIndexCache.delete(lexiconId);
}

export async function getDownloadedLexiconMetas(): Promise<LexiconMeta[]> {
  return getLexiconMetas();
}

export function isLexiconLoadedInMemory(lexiconId: string): boolean {
  return lexiconIndexCache.has(lexiconId);
}

export function lookupWordInLoadedLexicons(
  token: WordToken,
  enabledLexiconIds: string[]
): {
  resolvedStrongs?: string;
  primaryGloss?: string;
  resolvedLemma?: string;
  entries: Array<{ lexiconId: string; lexiconName: string; entry: LexiconEntry }>;
} {
  let strongs = token.strongs;
  const lemmaExact = token.lemma;
  const lemmaBare =
    token.language === 'greek'
      ? token.lemmaBare || normalizeGreek(token.lemma)
      : token.lemmaBare || normalizeHebrew(token.lemma);

  if (!strongs && lemmaBare) {
    for (const lexId of enabledLexiconIds) {
      const idx = lexiconIndexCache.get(lexId);
      if (!idx) continue;
      const hit = idx.byLemmaExact.get(lemmaExact)?.[0] ?? idx.byLemmaBare.get(lemmaBare)?.[0];
      if (hit?.strongs) {
        strongs = hit.strongs;
        break;
      }
    }
  }

  const results: Array<{ lexiconId: string; lexiconName: string; entry: LexiconEntry }> = [];
  let primaryGloss: string | undefined;
  let resolvedLemma: string | undefined;

  for (const lexId of enabledLexiconIds) {
    const idx = lexiconIndexCache.get(lexId);
    if (!idx) continue;

    let match: LexiconEntry | undefined;
    if (strongs) {
      const candidates = idx.byStrongs.get(strongs);
      if (candidates && candidates.length > 0) {
        match = candidates.find((c) => c.lemmaBare === lemmaBare) ?? candidates[0];
      }
    }
    if (!match && lemmaExact) {
      match = idx.byLemmaExact.get(lemmaExact)?.[0];
    }
    if (!match && lemmaBare) {
      match = idx.byLemmaBare.get(lemmaBare)?.[0];
    }

    if (match) {
      const meta = LEXICON_BY_ID.get(lexId);
      results.push({
        lexiconId: lexId,
        lexiconName: meta?.name ?? lexId,
        entry: match,
      });
      if (!primaryGloss && match.gloss) {
        primaryGloss = match.gloss;
      }
      if (!resolvedLemma && match.lemma) {
        resolvedLemma = match.lemma;
      }
    }
  }

  return {
    resolvedStrongs: strongs,
    primaryGloss,
    resolvedLemma,
    entries: results,
  };
}

export function resolveStrongsToLemmaBares(strongsId: string): Set<string> {
  const out = new Set<string>();
  const key = strongsId.toUpperCase();
  for (const idx of lexiconIndexCache.values()) {
    const list = idx.byStrongs.get(key);
    if (list) {
      for (const e of list) {
        if (e.lemmaBare) out.add(e.lemmaBare);
      }
    }
  }
  return out;
}

export function resolveLemmaBareToStrongs(lemmaBare: string): Set<string> {
  const out = new Set<string>();
  if (!lemmaBare) return out;
  for (const idx of lexiconIndexCache.values()) {
    const list = idx.byLemmaBare.get(lemmaBare);
    if (list) {
      for (const e of list) {
        if (e.strongs) out.add(e.strongs);
      }
    }
  }
  return out;
}

export function findLexiconMatchesByGloss(
  englishTerm: string,
  language: 'greek' | 'hebrew'
): { strongsSet: Set<string>; lemmaBareSet: Set<string>; matchedEntries: LexiconEntry[] } {
  const q = englishTerm.trim().toLowerCase();
  const strongsSet = new Set<string>();
  const lemmaBareSet = new Set<string>();
  const matchedEntries: LexiconEntry[] = [];
  if (q.length < 2) return { strongsSet, lemmaBareSet, matchedEntries };

  const wordBoundaryRe = new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');

  for (const idx of lexiconIndexCache.values()) {
    for (const e of idx.entries) {
      if (e.language !== language) continue;
      if (wordBoundaryRe.test(e.gloss)) {
        if (e.strongs) strongsSet.add(e.strongs);
        if (e.lemmaBare) lemmaBareSet.add(e.lemmaBare);
        if (matchedEntries.length < 40) matchedEntries.push(e);
      }
    }
  }
  return { strongsSet, lemmaBareSet, matchedEntries };
}

// ---------- TEXTUAL APPARATUS (SELF-HOSTED FIRST + UPSTREAM FALLBACK) ----------

async function loadSelfHostedApparatusBook(
  source: 'sblgnt' | 'masoretic-qk' | 'byz-na28',
  bookId: number,
  fallbackFn?: () => Promise<{ notes: ApparatusNote[]; byteSize: number }>
): Promise<ApparatusNote[]> {
  const key = `${source}:${bookId}`;
  const mem = apparatusMemCache.get(key);
  if (mem) return mem;

  return dedup(`app:${key}`, async () => {
    const stored = await getStoredApparatus(key);
    if (stored) {
      apparatusMemCache.set(key, stored.notes);
      return stored.notes;
    }

    try {
      const res = await fetchGzipJson<ApparatusNote[]>(`${DATA_BASE}/apparatus/${source}/${bookId}.json.gz`);
      apparatusMemCache.set(key, res.data);
      await putStoredApparatus({
        id: key,
        source,
        bookId,
        notes: res.data,
        downloadedAt: Date.now(),
        byteSize: res.byteSize,
      });
      return res.data;
    } catch {
      if (fallbackFn) {
        try {
          const fb = await fallbackFn();
          apparatusMemCache.set(key, fb.notes);
          await putStoredApparatus({
            id: key,
            source,
            bookId,
            notes: fb.notes,
            downloadedAt: Date.now(),
            byteSize: fb.byteSize,
          });
          return fb.notes;
        } catch {
          // ignore
        }
      }
      apparatusMemCache.set(key, []);
      return [];
    }
  });
}

export async function loadChapterApparatus(
  bookId: number,
  chapter: number
): Promise<ApparatusNote[]> {
  const book = BOOK_BY_ID.get(bookId);
  if (!book) return [];

  const notes: ApparatusNote[] = [];

  if (book.testament === 'NT') {
    // 1. SBLGNT Critical Apparatus (self-hosted per-book .json.gz, fallback to Faithlife XML)
    const sblNotes = await loadSelfHostedApparatusBook('sblgnt', bookId, async () => {
      if (!book.sblgntAppFile) return { notes: [], byteSize: 0 };
      const url = `https://raw.githubusercontent.com/Faithlife/SBLGNT/master/data/sblgntapp/xml/${book.sblgntAppFile}`;
      const { text, byteSize } = await fetchTextWithProgress(url, 'SBLGNT Apparatus');
      return { notes: parseSblgntApparatusXml(bookId, text), byteSize };
    });
    for (const n of sblNotes) {
      if (n.chapter === chapter) notes.push(n);
    }

    // 2. Tischendorf Disputed / Spurious Passages (per-chapter from helloao)
    const spurKey = `tisch-spurious:${bookId}:${chapter}`;
    let spurNotes = apparatusMemCache.get(spurKey);
    if (!spurNotes) {
      spurNotes = await dedup(`app:${spurKey}`, async () => {
        const stored = await getStoredApparatus(spurKey);
        if (stored) {
          apparatusMemCache.set(spurKey, stored.notes);
          return stored.notes;
        }
        try {
          const resp = await fetch(
            `https://bible.helloao.org/api/c/spurious/${book.usfm}/${chapter}.json`
          );
          if (!resp.ok) {
            apparatusMemCache.set(spurKey, []);
            return [];
          }
          const text = await resp.text();
          const parsed = parseSpuriousApparatusJson(bookId, chapter, JSON.parse(text));
          apparatusMemCache.set(spurKey, parsed);
          await putStoredApparatus({
            id: spurKey,
            source: 'tisch-spurious',
            bookId,
            notes: parsed,
            downloadedAt: Date.now(),
            byteSize: new TextEncoder().encode(text).byteLength,
          });
          return parsed;
        } catch {
          apparatusMemCache.set(spurKey, []);
          return [];
        }
      });
    }
    notes.push(...spurNotes);

    // 3. Any cached Byzantine RP2018 vs NA28 variants (already loaded if user opened Byzantine)
    const byzKey = `byz-na28:${bookId}`;
    const byzCached = apparatusMemCache.get(byzKey) ?? (await getStoredApparatus(byzKey))?.notes;
    if (byzCached) {
      apparatusMemCache.set(byzKey, byzCached);
      for (const n of byzCached) {
        if (n.chapter === chapter) notes.push(n);
      }
    }
  } else {
    // Old Testament: Masoretic Qere / Ketiv apparatus (self-hosted per-book .json.gz!)
    const qkNotes = await loadSelfHostedApparatusBook('masoretic-qk', bookId);
    for (const n of qkNotes) {
      if (n.chapter === chapter) notes.push(n);
    }
  }

  return notes.sort((a, b) => a.verse - b.verse);
}

// ---------- COMMENTARIES (LAZY PER-CHAPTER VIA HELLOAO) ----------

export async function loadChapterCommentaries(
  commentaryIds: string[],
  bookId: number,
  chapter: number
): Promise<CommentaryEntry[]> {
  const book = BOOK_BY_ID.get(bookId);
  if (!book || commentaryIds.length === 0) return [];

  const validIds = commentaryIds.filter((cid) => {
    const info = COMMENTARY_BY_ID.get(cid);
    return info && info.testaments.includes(book.testament);
  });

  const chunks = await Promise.all(
    validIds.map(async (cid) => {
      const key = `${cid}:${bookId}:${chapter}`;
      const mem = commentaryMemCache.get(key);
      if (mem) return mem;

      return dedup(`comm:${key}`, async () => {
        const stored = await getStoredCommentary(cid, bookId, chapter);
        if (stored) {
          commentaryMemCache.set(key, stored.entries);
          return stored.entries;
        }
        try {
          const resp = await fetch(
            `https://bible.helloao.org/api/c/${cid}/${book.usfm}/${chapter}.json`
          );
          if (!resp.ok) {
            commentaryMemCache.set(key, []);
            return [];
          }
          const text = await resp.text();
          const entries = parseHelloAoCommentary(cid, bookId, chapter, JSON.parse(text));
          commentaryMemCache.set(key, entries);
          await putStoredCommentary({
            id: key,
            commentaryId: cid,
            bookId,
            chapter,
            entries,
            downloadedAt: Date.now(),
            byteSize: new TextEncoder().encode(text).byteLength,
          });
          return entries;
        } catch {
          commentaryMemCache.set(key, []);
          return [];
        }
      });
    })
  );

  return chunks.flat();
}

export function clearMemoryCaches(): void {
  bookMemCache.clear();
  chapterMemCache.clear();
  apparatusMemCache.clear();
  commentaryMemCache.clear();
  lexiconIndexCache.clear();
}
