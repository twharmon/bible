import type { ApparatusNote, VerseData, VerseFootnote, WordToken } from '../types';
import {
  betaCodeToUnicode,
  decodeCntrMorph,
  decodeMorphGnt,
  decodeRobinsonMorph,
  normalizeGreek,
  stripGreekPunctuation,
  transliterateGreek,
} from './greek';
import {
  decodeOshmMorph,
  extractOshbLemmaInfo,
  normalizeHebrew,
  transliterateHebrew,
} from './hebrew';

// 1. SBLGNT (MorphGNT per-book .txt)
export function parseMorphGntBook(
  bookId: number,
  rawText: string
): Record<number, VerseData[]> {
  const chapterMap = new Map<number, Map<number, WordToken[]>>();

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.trim().split(/\s+/);
    if (parts.length < 7) continue;

    const ref = parts[0]; // e.g., 030201 -> book 03, ch 02, v 01
    const chapter = parseInt(ref.slice(2, 4), 10);
    const verse = parseInt(ref.slice(4, 6), 10);
    if (Number.isNaN(chapter) || Number.isNaN(verse)) continue;

    const posTag = parts[1];
    const morphCode = parts[2];
    const surface = parts[3];
    const normalized = stripGreekPunctuation(parts[4] || surface);
    const lemma = parts[6];

    let vMap = chapterMap.get(chapter);
    if (!vMap) {
      vMap = new Map();
      chapterMap.set(chapter, vMap);
    }
    let tokens = vMap.get(verse);
    if (!tokens) {
      tokens = [];
      vMap.set(verse, tokens);
    }

    tokens.push({
      index: tokens.length,
      surface,
      normalized,
      bare: normalizeGreek(normalized),
      lemma,
      lemmaBare: normalizeGreek(lemma),
      morphCode: `${posTag} ${morphCode}`,
      morph: decodeMorphGnt(posTag, morphCode),
      translit: transliterateGreek(normalized),
      language: 'greek',
    });
  }

  return finalizeBookChapters(bookId, chapterMap);
}

// 2. Tischendorf 8th Ed. Parsed (.TSP per-book)
// Format: 1CO 1:1.1 C *PAU=LOS *PAU=LOS N-NSM 3972 *PAU=LOS ! *PAU=LOS
export function parseTischendorfBook(
  bookId: number,
  rawText: string
): Record<number, VerseData[]> {
  const chapterMap = new Map<number, Map<number, WordToken[]>>();

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 8) continue;

    // parts[1] = "1:1.1"
    const refMatch = parts[1].match(/^(\d+):(\d+)/);
    if (!refMatch) continue;
    const chapter = parseInt(refMatch[1], 10);
    const verse = parseInt(refMatch[2], 10);

    const surfaceBeta = parts[3];
    const morphCode = parts[5];
    const strongsNum = parts[6];
    const lemmaBeta = parts[7];

    const surface = betaCodeToUnicode(surfaceBeta);
    const normalized = stripGreekPunctuation(surface);
    const lemma = stripGreekPunctuation(betaCodeToUnicode(lemmaBeta));
    const parsedStrongs = /^\d+$/.test(strongsNum) ? `G${parseInt(strongsNum, 10)}` : undefined;

    let vMap = chapterMap.get(chapter);
    if (!vMap) {
      vMap = new Map();
      chapterMap.set(chapter, vMap);
    }
    let tokens = vMap.get(verse);
    if (!tokens) {
      tokens = [];
      vMap.set(verse, tokens);
    }

    tokens.push({
      index: tokens.length,
      surface,
      normalized,
      bare: normalizeGreek(normalized),
      lemma,
      lemmaBare: normalizeGreek(lemma),
      strongs: parsedStrongs,
      morphCode,
      morph: decodeRobinsonMorph(morphCode),
      translit: transliterateGreek(normalized),
      language: 'greek',
    });
  }

  return finalizeBookChapters(bookId, chapterMap);
}

// 3. CNTR Statistical Restoration Greek NT (SR.tsv — entire NT)
// Verse(40001001) \t Word \t Lemma \t ESN \t Role \t Morphology
export function parseSrgntAll(
  rawText: string
): Map<number, Record<number, VerseData[]>> {
  const booksMap = new Map<number, Map<number, Map<number, WordToken[]>>>();
  const lines = rawText.split(/\r?\n/);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 6) continue;

    const vCode = cols[0].trim(); // e.g. 40001001 -> book 40, ch 001, v 001
    if (vCode.length < 8) continue;
    const bookId = parseInt(vCode.slice(0, 2), 10);
    const chapter = parseInt(vCode.slice(2, 5), 10);
    const verse = parseInt(vCode.slice(5, 8), 10);
    if (bookId < 40 || bookId > 66) continue;

    const rawSurface = cols[1].replace(/[¶˚]/g, '').trim();
    const lemma = cols[2].trim();
    const esn = parseInt(cols[3].trim(), 10);
    const role = cols[4].trim();
    const morphCode = cols[5].trim();
    const normalized = stripGreekPunctuation(rawSurface);
    const strongs = !Number.isNaN(esn) && esn >= 10 ? `G${Math.floor(esn / 10)}` : undefined;

    let chMap = booksMap.get(bookId);
    if (!chMap) {
      chMap = new Map();
      booksMap.set(bookId, chMap);
    }
    let vMap = chMap.get(chapter);
    if (!vMap) {
      vMap = new Map();
      chMap.set(chapter, vMap);
    }
    let tokens = vMap.get(verse);
    if (!tokens) {
      tokens = [];
      vMap.set(verse, tokens);
    }

    tokens.push({
      index: tokens.length,
      surface: rawSurface,
      normalized,
      bare: normalizeGreek(normalized),
      lemma,
      lemmaBare: normalizeGreek(lemma),
      strongs,
      morphCode: `${role}:${morphCode}`,
      morph: decodeCntrMorph(role, morphCode),
      translit: transliterateGreek(normalized),
      language: 'greek',
    });
  }

  const result = new Map<number, Record<number, VerseData[]>>();
  for (const [bookId, chMap] of booksMap.entries()) {
    result.set(bookId, finalizeBookChapters(bookId, chMap));
  }
  return result;
}

// 4. Byzantine Majority Text RP2018 (CSV with inline NA28 variants)
// Parses clean surface text AND extracts Byzantine vs NA28 textual apparatus notes!
function parseCsvLines(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch !== '\r') {
        field += ch;
      }
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function parseByzantineBook(
  bookId: number,
  rawCsv: string
): { chapters: Record<number, VerseData[]>; apparatus: ApparatusNote[] } {
  const rows = parseCsvLines(rawCsv);
  const chapters: Record<number, VerseData[]> = {};
  const apparatus: ApparatusNote[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length < 3) continue;
    const chapter = parseInt(r[0], 10);
    const verse = parseInt(r[1], 10);
    const rawVerse = r[2] ?? '';
    if (Number.isNaN(chapter) || Number.isNaN(verse)) continue;

    // Extract inline {NA ... > ... } variant annotations
    const variantRe = /\{([A-Za-z0-9+]+)\s+([^}]+?)\}/g;
    let match: RegExpExecArray | null;
    while ((match = variantRe.exec(rawVerse)) !== null) {
      const witness = match[1].trim();
      const body = match[2].trim();
      const arrowParts = body.split('>').map((s) => s.trim());
      if (arrowParts.length === 2) {
        const byzReading = arrowParts[0] === '-' ? '(omits)' : arrowParts[0];
        const otherReading = arrowParts[1] === '-' ? '(omits)' : arrowParts[1];
        apparatus.push({
          source: 'byz-na28',
          sourceLabel: 'Byzantine (RP2018) vs NA28',
          bookId,
          chapter,
          verse,
          reading: byzReading,
          readingWitnesses: ['RP'],
          variants: [
            {
              marker: arrowParts[1] === '-' ? '–' : arrowParts[0] === '-' ? '+' : undefined,
              text: otherReading,
              witnesses: [witness === 'NA' ? 'NA28' : witness],
            },
          ],
          rawNote: `${byzReading} RP ] ${otherReading} ${witness}`,
        });
      }
    }

    const cleanText = rawVerse
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/¶/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const words = cleanText.split(/\s+/).filter(Boolean);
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

    if (!chapters[chapter]) chapters[chapter] = [];
    chapters[chapter].push({
      bookId,
      chapter,
      verse,
      text: cleanText,
      tokens,
    });
  }

  return { chapters, apparatus };
}

// 5. OSHB / WLC Hebrew Old Testament (OSIS XML from openscriptures/morphhb)
// Also extracts authentic Masoretic Qere / Ketiv textual apparatus!
export function parseOshbBook(
  bookId: number,
  rawXml: string
): { chapters: Record<number, VerseData[]>; apparatus: ApparatusNote[] } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const chapters: Record<number, VerseData[]> = {};
  const apparatus: ApparatusNote[] = [];

  const verseEls = doc.getElementsByTagNameNS('*', 'verse');
  for (let vi = 0; vi < verseEls.length; vi++) {
    const vEl = verseEls[vi];
    const osisID = vEl.getAttribute('osisID'); // e.g., "Gen.1.1"
    if (!osisID) continue;
    const idParts = osisID.split('.');
    if (idParts.length < 3) continue;
    const chapter = parseInt(idParts[1], 10);
    const verse = parseInt(idParts[2], 10);
    if (Number.isNaN(chapter) || Number.isNaN(verse)) continue;

    const tokens: WordToken[] = [];
    const children = Array.from(vEl.childNodes);

    for (let ci = 0; ci < children.length; ci++) {
      const node = children[ci];
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as Element;
      const tag = el.localName;

      if (tag === 'w') {
        const rawSurface = (el.textContent ?? '').trim();
        if (!rawSurface) continue;
        const lemmaAttr = el.getAttribute('lemma') ?? '';
        const morphAttr = el.getAttribute('morph') ?? '';
        const wordType = el.getAttribute('type') ?? '';
        const { strongs, strongsSub, prefixLemmas } = extractOshbLemmaInfo(lemmaAttr);
        const hebrewParts = rawSurface.split('/');
        const cleanSurface = rawSurface.replace(/\//g, '');
        const bare = normalizeHebrew(cleanSurface);
        const morph = decodeOshmMorph(morphAttr);

        // Check following siblings for maqqef (<seg type="x-maqqef">־</seg>) or Qere variant (<note type="variant">)
        let trailingJoiner: string | undefined;
        let qereSurface: string | undefined;
        let qereMorphCode: string | undefined;

        let sibling = el.nextElementSibling;
        while (sibling && sibling.localName !== 'w') {
          if (sibling.localName === 'seg' && sibling.getAttribute('type') === 'x-maqqef') {
            trailingJoiner = '־';
          } else if (sibling.localName === 'note' && sibling.getAttribute('type') === 'variant') {
            const rdgs = Array.from(sibling.getElementsByTagNameNS('*', 'rdg'));
            const qereRdg = rdgs.find((r) => r.getAttribute('type') === 'x-qere');
            if (qereRdg) {
              const qereWs = Array.from(qereRdg.getElementsByTagNameNS('*', 'w'));
              if (qereWs.length > 0) {
                qereSurface = qereWs
                  .map((w) => (w.textContent ?? '').replace(/\//g, '').trim())
                  .filter(Boolean)
                  .join(' ');
                qereMorphCode = qereWs[0].getAttribute('morph') ?? undefined;
                apparatus.push({
                  source: 'masoretic-qk',
                  sourceLabel: 'Masoretic Qere / Ketiv',
                  bookId,
                  chapter,
                  verse,
                  reading: cleanSurface,
                  readingWitnesses: ['Ketiv'],
                  variants: [
                    {
                      text: qereSurface,
                      witnesses: ['Qere'],
                    },
                  ],
                  rawNote: `Ketiv (written): ${cleanSurface} ] Qere (read): ${qereSurface}`,
                  explanation: `The consonantal Leningrad Codex writes ${cleanSurface} (Ketiv), while the Masoretic marginal note directs reading ${qereSurface} (Qere).`,
                });
              }
            }
          }
          sibling = sibling.nextElementSibling;
        }

        const displaySurface = trailingJoiner ? `${cleanSurface}${trailingJoiner}` : cleanSurface;
        tokens.push({
          index: tokens.length,
          surface: displaySurface,
          normalized: cleanSurface,
          bare,
          lemma: strongs ?? bare,
          lemmaBare: bare,
          strongs,
          strongsSub,
          morphCode: morphAttr,
          morph,
          translit: transliterateHebrew(cleanSurface),
          language: 'hebrew',
          hebrewParts: hebrewParts.length > 1 ? hebrewParts : undefined,
          prefixLemmas: prefixLemmas.length ? prefixLemmas : undefined,
          isKetiv: wordType === 'x-ketiv',
          qereSurface,
          qereMorphCode,
          trailingJoiner,
        });
      }
    }

    const fullText = tokens
      .map((t) => (t.trailingJoiner ? t.surface : `${t.surface} `))
      .join('')
      .trim();

    if (!chapters[chapter]) chapters[chapter] = [];
    chapters[chapter].push({
      bookId,
      chapter,
      verse,
      text: fullText,
      tokens,
    });
  }

  return { chapters, apparatus };
}

// 6. HelloAO Free Use Bible API JSON (BSB, LEB, NET, WEB, KJV, ASV, YLT, LSV, JPS, MSB)
interface HelloAoChapterResponse {
  chapter: {
    number: number;
    content: Array<{
      type: string;
      number?: number;
      content?: Array<string | { text?: string; poem?: number; noteId?: number; lineBreak?: boolean; wordsOfJesus?: boolean }>;
    }>;
    footnotes?: Array<{
      noteId: number;
      caller?: string;
      text: string;
      reference?: { chapter: number; verse: number };
    }>;
  };
}

export function parseHelloAoChapter(
  bookId: number,
  chapter: number,
  json: HelloAoChapterResponse
): VerseData[] {
  const footnotesById = new Map<number, VerseFootnote>();
  for (const fn of json.chapter.footnotes ?? []) {
    footnotesById.set(fn.noteId, {
      id: fn.noteId,
      caller: fn.caller,
      text: fn.text,
    });
  }

  const verses: VerseData[] = [];
  let pendingHeading: string | undefined;

  for (const item of json.chapter.content ?? []) {
    if (item.type === 'heading' && Array.isArray(item.content)) {
      pendingHeading = item.content
        .map((c) => (typeof c === 'string' ? c : c.text ?? ''))
        .join(' ')
        .trim();
      continue;
    }

    if (item.type === 'verse' && typeof item.number === 'number') {
      const textParts: string[] = [];
      const poetryLines: { text: string; indent: number }[] = [];
      const verseFootnotes: VerseFootnote[] = [];
      let isPoetry = false;

      for (const piece of item.content ?? []) {
        if (typeof piece === 'string') {
          textParts.push(piece);
        } else if (piece && typeof piece === 'object') {
          if (typeof piece.noteId === 'number') {
            const fn = footnotesById.get(piece.noteId);
            if (fn) verseFootnotes.push(fn);
          } else if (piece.text) {
            textParts.push(piece.text);
            if (typeof piece.poem === 'number') {
              isPoetry = true;
              poetryLines.push({ text: piece.text, indent: piece.poem });
            }
          }
        }
      }

      const fullText = textParts
        .join(' ')
        .replace(/\s+([.,;:!?])/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();

      const words = fullText.split(/\s+/).filter(Boolean);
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

      verses.push({
        bookId,
        chapter,
        verse: item.number,
        text: fullText,
        tokens,
        heading: pendingHeading,
        isPoetry: isPoetry && poetryLines.length > 0,
        poetryLines: isPoetry ? poetryLines : undefined,
        footnotes: verseFootnotes.length ? verseFootnotes : undefined,
      });
      pendingHeading = undefined;
    }
  }

  return verses;
}

function finalizeBookChapters(
  bookId: number,
  chapterMap: Map<number, Map<number, WordToken[]>>
): Record<number, VerseData[]> {
  const result: Record<number, VerseData[]> = {};
  const sortedChapters = Array.from(chapterMap.keys()).sort((a, b) => a - b);
  for (const ch of sortedChapters) {
    const vMap = chapterMap.get(ch)!;
    const sortedVerses = Array.from(vMap.keys()).sort((a, b) => a - b);
    result[ch] = sortedVerses.map((v) => {
      const tokens = vMap.get(v)!;
      return {
        bookId,
        chapter: ch,
        verse: v,
        text: tokens.map((t) => t.surface).join(' '),
        tokens,
      };
    });
  }
  return result;
}
