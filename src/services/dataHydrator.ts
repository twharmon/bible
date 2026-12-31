import {
  decodeCntrMorph,
  decodeMorphGnt,
  decodeRobinsonMorph,
  normalizeGreek,
  stripGreekPunctuation,
  transliterateGreek,
} from '../parsers/greek';
import {
  decodeOshmMorph,
  extractOshbLemmaInfo,
  normalizeHebrew,
  transliterateHebrew,
} from '../parsers/hebrew';
import type { VerseData, WordToken } from '../types';

export type CompactGreekToken = [
  surface: string,
  normalized: string,
  lemma: string,
  morphCode: string,
  strongs?: string,
];

export interface CompactOshbFlags {
  j?: string; // trailingJoiner (maqqef)
  k?: 1; // isKetiv
  q?: string; // qereSurface
  qm?: string; // qereMorphCode
}

export type CompactOshbToken = [
  rawSurface: string,
  lemmaAttr: string,
  morphAttr: string,
  flags?: CompactOshbFlags,
];

export interface CompactBookPayload {
  v: string; // versionId
  b: number; // bookId
  f: 'morphgnt' | 'tischendorf' | 'srgnt' | 'byzantine' | 'oshb' | 'plain';
  // chapterNum -> array of [verseNum, tokensOrText]
  c: Record<string, Array<[number, CompactGreekToken[] | CompactOshbToken[] | string]>>;
}

export function hydrateCompactBook(payload: CompactBookPayload): Record<number, VerseData[]> {
  const chapters: Record<number, VerseData[]> = {};
  const bookId = payload.b;

  for (const [chKey, verseEntries] of Object.entries(payload.c)) {
    const chapter = parseInt(chKey, 10);
    const verses: VerseData[] = [];

    for (const [verseNum, body] of verseEntries) {
      if (payload.f === 'plain') {
        const text = body as string;
        const words = text.split(/\s+/).filter(Boolean);
        const tokens: WordToken[] = words.map((w, idx) => {
          const bare = w.toLowerCase().replace(/[^a-z0-9'-]/gi, '');
          return {
            index: idx,
            surface: w,
            normalized: bare,
            bare,
            lemma: bare,
            lemmaBare: bare,
            language: 'english',
          };
        });
        verses.push({ bookId, chapter, verse: verseNum, text, tokens });
      } else if (payload.f === 'byzantine') {
        const text = body as string;
        const words = text.split(/\s+/).filter(Boolean);
        const tokens: WordToken[] = words.map((w, idx) => {
          const norm = stripGreekPunctuation(w);
          return {
            index: idx,
            surface: w,
            normalized: norm,
            bare: normalizeGreek(norm),
            lemma: norm,
            lemmaBare: normalizeGreek(norm),
            translit: transliterateGreek(norm),
            language: 'greek',
          };
        });
        verses.push({ bookId, chapter, verse: verseNum, text, tokens });
      } else if (payload.f === 'oshb') {
        const rawTokens = body as CompactOshbToken[];
        const tokens: WordToken[] = rawTokens.map(([rawSurface, lemmaAttr, morphAttr, flags], idx) => {
          const { strongs, strongsSub, prefixLemmas } = extractOshbLemmaInfo(lemmaAttr);
          const hebrewParts = rawSurface.split('/');
          const cleanSurface = rawSurface.replace(/\//g, '');
          const bare = normalizeHebrew(cleanSurface);
          const trailingJoiner = flags?.j;
          const displaySurface = trailingJoiner ? `${cleanSurface}${trailingJoiner}` : cleanSurface;

          return {
            index: idx,
            surface: displaySurface,
            normalized: cleanSurface,
            bare,
            lemma: strongs ?? bare,
            lemmaBare: bare,
            strongs,
            strongsSub,
            morphCode: morphAttr,
            morph: decodeOshmMorph(morphAttr),
            translit: transliterateHebrew(cleanSurface),
            language: 'hebrew',
            hebrewParts: hebrewParts.length > 1 ? hebrewParts : undefined,
            prefixLemmas: prefixLemmas.length ? prefixLemmas : undefined,
            isKetiv: Boolean(flags?.k),
            qereSurface: flags?.q,
            qereMorphCode: flags?.qm,
            trailingJoiner,
          };
        });
        const fullText = tokens
          .map((t) => (t.trailingJoiner ? t.surface : `${t.surface} `))
          .join('')
          .trim();
        verses.push({ bookId, chapter, verse: verseNum, text: fullText, tokens });
      } else {
        // Greek morph: morphgnt | tischendorf | srgnt
        const rawTokens = body as CompactGreekToken[];
        const tokens: WordToken[] = rawTokens.map(
          ([surface, normalized, lemma, morphCode, strongs], idx) => {
            let morph;
            if (payload.f === 'morphgnt') {
              const spaceIdx = morphCode.indexOf(' ');
              const posTag = spaceIdx >= 0 ? morphCode.slice(0, spaceIdx) : morphCode;
              const code = spaceIdx >= 0 ? morphCode.slice(spaceIdx + 1) : '';
              morph = decodeMorphGnt(posTag, code);
            } else if (payload.f === 'tischendorf') {
              morph = decodeRobinsonMorph(morphCode);
            } else {
              const colonIdx = morphCode.indexOf(':');
              const role = colonIdx >= 0 ? morphCode.slice(0, colonIdx) : '';
              const code = colonIdx >= 0 ? morphCode.slice(colonIdx + 1) : morphCode;
              morph = decodeCntrMorph(role, code);
            }

            return {
              index: idx,
              surface,
              normalized,
              bare: normalizeGreek(normalized),
              lemma,
              lemmaBare: normalizeGreek(lemma),
              strongs: strongs || undefined,
              morphCode,
              morph,
              translit: transliterateGreek(normalized),
              language: 'greek',
            };
          }
        );
        verses.push({
          bookId,
          chapter,
          verse: verseNum,
          text: tokens.map((t) => t.surface).join(' '),
          tokens,
        });
      }
    }

    chapters[chapter] = verses;
  }

  return chapters;
}

// Fetch a `.json.gz` asset and transparently decompress with native DecompressionStream
// (Also gracefully handles servers that already auto-decompressed gzip or serve plain JSON!)
export async function fetchGzipJson<T>(
  url: string,
  onProgress?: (loaded: number, total?: number) => void,
  signal?: AbortSignal
): Promise<{ data: T; byteSize: number }> {
  const resp = await fetch(url, { signal });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${url}`);
  }

  const contentLength = resp.headers.get('content-length');
  const total = contentLength ? parseInt(contentLength, 10) : undefined;

  let bytes: Uint8Array;
  if (resp.body && onProgress) {
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onProgress(loaded, total);
      }
    }
    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
  } else {
    bytes = new Uint8Array(await resp.arrayBuffer());
    onProgress?.(bytes.byteLength, total);
  }

  // Check gzip magic header: 0x1f 0x8b
  let text: string;
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const ds = new DecompressionStream('gzip');
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy]).stream().pipeThrough(ds);
    text = await new Response(stream).text();
  } else {
    text = new TextDecoder('utf-8').decode(bytes);
  }

  return { data: JSON.parse(text) as T, byteSize: bytes.byteLength };
}
