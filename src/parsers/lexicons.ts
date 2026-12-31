import type { LexiconEntry } from '../types';
import { betaCodeToUnicode, normalizeGreek, transliterateGreek } from './greek';
import { normalizeHebrew, transliterateHebrew } from './hebrew';

// Safe minimal HTML sanitizer for STEPBible / lexicon markup
export function cleanLexiconHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<BR\s*\/?>/gi, '\n')
    .replace(/<ref=['"]?([^'">]+)['"]?>([\s\S]*?)<\/ref>/gi, '<span class="ref-link" data-ref="$1">$2</span>')
    .replace(/<\/?(?!b|strong|i|em|span\b)[a-z][^>]*>/gi, '')
    .replace(/__(\d+)\./g, '\n$1.')
    .replace(/__\(([a-z])\)/g, '\n  ($1)')
    .replace(/__([IVX]+)\./g, '\n$1.')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeStrongsId(raw: string, prefix: 'G' | 'H'): string | undefined {
  const m = raw.trim().match(/^[GH]?0*(\d+)/i);
  if (!m) return undefined;
  return `${prefix}${parseInt(m[1], 10)}`;
}

// 1. Dodson Greek-English Lexicon (dodson.csv — tab-separated quoted fields)
export function parseDodsonCsv(rawText: string): LexiconEntry[] {
  const entries: LexiconEntry[] = [];
  const lines = rawText.split(/\r?\n/);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split('\t').map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
    if (cols.length < 4) continue;

    const strongs = normalizeStrongsId(cols[0], 'G');
    const betaWord = cols[2];
    const brief = cols[3];
    const longer = cols[4] ?? brief;

    const unicodeFull = betaCodeToUnicode(betaWord);
    // Primary headword is before the first comma (e.g. "ἀβαρής, ές" -> "ἀβαρής")
    const headword = unicodeFull.split(',')[0].trim();
    const lemmaBare = normalizeGreek(headword);
    if (!lemmaBare && !strongs) continue;

    entries.push({
      lexiconId: 'dodson',
      key: strongs ?? `${lemmaBare}-${i}`,
      strongs,
      lemma: headword,
      lemmaBare,
      translit: transliterateGreek(headword),
      gloss: brief || longer,
      definition: longer || brief,
      language: 'greek',
    });
  }

  return entries;
}

// 2. OpenScriptures Strong's Greek / Hebrew JS Dictionaries
export function parseStrongsJs(
  rawText: string,
  language: 'greek' | 'hebrew'
): LexiconEntry[] {
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}') + 1;
  if (start === -1 || end <= start) return [];

  const dict = JSON.parse(rawText.slice(start, end)) as Record<
    string,
    {
      lemma?: string;
      translit?: string;
      xlit?: string;
      pron?: string;
      derivation?: string;
      strongs_def?: string;
      kjv_def?: string;
    }
  >;

  const prefix = language === 'greek' ? 'G' : 'H';
  const lexiconId = language === 'greek' ? 'strongs-grk' : 'strongs-heb';
  const entries: LexiconEntry[] = [];

  for (const [sid, val] of Object.entries(dict)) {
    const strongs = normalizeStrongsId(sid, prefix);
    const lemma = (val.lemma ?? '').trim();
    const lemmaBare = language === 'greek' ? normalizeGreek(lemma) : normalizeHebrew(lemma);
    const strongsDef = (val.strongs_def ?? '').trim();
    const kjvDef = (val.kjv_def ?? '').trim();

    // Extract concise gloss from strongs_def or kjv_def
    const firstClause = (strongsDef || kjvDef)
      .replace(/^properly,?\s*/i, '')
      .replace(/^i\.e\.\s*/i, '')
      .split(/[;.\n]/)[0]
      .trim();

    entries.push({
      lexiconId,
      key: strongs ?? sid,
      strongs,
      lemma,
      lemmaBare,
      translit: val.translit || val.xlit || (language === 'greek' ? transliterateGreek(lemma) : transliterateHebrew(lemma)),
      pronunciation: val.pron,
      gloss: firstClause.slice(0, 90),
      definition: strongsDef || kjvDef,
      derivation: val.derivation,
      kjvUsage: kjvDef,
      language,
    });
  }

  return entries;
}

// 3. STEPBible Extended Strong's (TBESG Greek & TBESH Hebrew TSV)
export function parseStepBibleTsv(
  rawText: string,
  language: 'greek' | 'hebrew'
): LexiconEntry[] {
  const prefix = language === 'greek' ? 'G' : 'H';
  const lexiconId = language === 'greek' ? 'tbesg' : 'tbesh';
  const lineStartRe = language === 'greek' ? /^G\d{4}/ : /^H\d{4}/;
  const entries: LexiconEntry[] = [];
  const lines = rawText.split(/\r?\n/);

  // Deduplicate by eStrong keeping primary entry (preferring ones whose dStrong ends with "=")
  const byKey = new Map<string, LexiconEntry>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!lineStartRe.test(line)) continue;
    const cols = line.split('\t');
    if (cols.length < 7) continue;

    const eStrong = cols[0].trim(); // e.g. G0025 or H0430
    const dStrong = cols[1].trim();
    const origWord = cols[3].trim();
    const translit = cols[4].trim();
    const morph = cols[5].trim();
    const gloss = cols[6].trim();
    const meaning = cols[7] ? cleanLexiconHtml(cols[7]) : gloss;

    const strongs = normalizeStrongsId(eStrong, prefix);
    const headword = origWord.split(',')[0].trim();
    const lemmaBare = language === 'greek' ? normalizeGreek(headword) : normalizeHebrew(headword);

    // Build a unique key per dStrong subentry, but prefer base Strong's if primary
    const isPrimary = dStrong.includes('=') && !dStrong.includes('a Part of') && !dStrong.includes('a Meaning of');
    const subKey = `${eStrong}_${i}`;
    const entry: LexiconEntry = {
      lexiconId,
      key: isPrimary && strongs && !byKey.has(strongs) ? strongs : subKey,
      strongs,
      strongsExtended: dStrong.split(/\s+/)[0],
      lemma: headword,
      lemmaBare,
      translit,
      pos: morph,
      gloss,
      definition: meaning,
      language,
    };

    if (strongs) {
      const existing = byKey.get(strongs);
      if (!existing) {
        byKey.set(strongs, entry);
      } else if (isPrimary && !existing.definition) {
        byKey.set(strongs, entry);
      } else if (entry.gloss && !existing.definition.includes(entry.gloss)) {
        // Append distinct secondary sense succinctly to avoid bloating IndexedDB with 20k subentries
        if (existing.definition.length < 1800 && entry.definition.length < 400) {
          existing.definition += `\n• ${entry.gloss}: ${entry.definition}`;
        }
      }
    } else {
      entries.push(entry);
    }
  }

  for (const e of byKey.values()) {
    entries.push(e);
  }
  return entries;
}

// 4. Abbott-Smith Manual Greek Lexicon (abbott-smith.tei.xml)
export function parseAbbottSmithXml(rawXml: string): LexiconEntry[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const entryEls = doc.getElementsByTagNameNS('*', 'entry');
  const entries: LexiconEntry[] = [];

  for (let i = 0; i < entryEls.length; i++) {
    const el = entryEls[i];
    const nAttr = el.getAttribute('n') ?? ''; // e.g., "ἀγαπάω|G25"
    const [headRaw, strongsRaw] = nAttr.split('|');
    const orthEl = el.getElementsByTagNameNS('*', 'orth')[0];
    const lemma = (headRaw || orthEl?.textContent || '').split(',')[0].trim();
    const strongs = strongsRaw ? normalizeStrongsId(strongsRaw, 'G') : undefined;
    const lemmaBare = normalizeGreek(lemma);
    if (!lemmaBare && !strongs) continue;

    // Collect <gloss> tags for concise summary
    const glossEls = el.getElementsByTagNameNS('*', 'gloss');
    const glossList: string[] = [];
    for (let g = 0; g < Math.min(glossEls.length, 5); g++) {
      const gt = (glossEls[g].textContent ?? '').trim();
      if (gt && !glossList.includes(gt)) glossList.push(gt);
    }

    // NT occurrence count
    const noteEls = el.getElementsByTagNameNS('*', 'note');
    let occurrences: number | undefined;
    for (let ni = 0; ni < noteEls.length; ni++) {
      if (noteEls[ni].getAttribute('type') === 'occurrencesNT') {
        const parsed = parseInt((noteEls[ni].textContent ?? '').trim(), 10);
        if (!Number.isNaN(parsed)) occurrences = parsed;
      }
    }

    // Format senses cleanly
    const formText = (el.getElementsByTagNameNS('*', 'form')[0]?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const topSenses: string[] = [];
    for (const child of Array.from(el.children)) {
      if (child.localName === 'sense') {
        topSenses.push(formatTeiNode(child));
      }
    }

    const definition = [formText, ...topSenses]
      .filter(Boolean)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    entries.push({
      lexiconId: 'abbott-smith',
      key: strongs ? `${strongs}-${lemmaBare}` : `${lemmaBare}-${i}`,
      strongs,
      lemma,
      lemmaBare,
      translit: transliterateGreek(lemma),
      gloss: glossList.join(', ') || definition.slice(0, 80),
      definition,
      occurrences,
      language: 'greek',
    });
  }

  return entries;
}

function formatTeiNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\s+/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  const tag = el.localName;
  const inner = Array.from(el.childNodes).map(formatTeiNode).join('');

  if (tag === 'sense') {
    const n = el.getAttribute('n');
    return `${n ? `\n<b>${n}</b> ` : ''}${inner.trim()}`;
  }
  if (tag === 'gloss') return `<b>${inner.trim()}</b>`;
  if (tag === 'emph') return `<i>${inner.trim()}</i>`;
  if (tag === 'ref') {
    const osis = el.getAttribute('osisRef') ?? inner.trim();
    return `<span class="ref-link" data-ref="${osis}">${inner.trim()}</span>`;
  }
  if (tag === 'note' && el.getAttribute('type') === 'occurrencesNT') return '';
  return inner;
}

// 5. Brown-Driver-Briggs (BDB) Hebrew Lexicon (openscriptures/HebrewLexicon)
// Joins LexicalIndex.xml (strongs -> bdbId) with BrownDriverBriggs.xml (bdbId -> full entry)
export function parseBdbXml(lexicalIndexXml: string, bdbXml: string): LexiconEntry[] {
  const parser = new DOMParser();
  const idxDoc = parser.parseFromString(lexicalIndexXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const bdbDoc = parser.parseFromString(bdbXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');

  // Map bdbId -> { strongs, lemma, translit, def, pos }
  interface IdxMeta {
    strongs?: string;
    lemma: string;
    translit?: string;
    def?: string;
    pos?: string;
  }
  const bdbToMeta = new Map<string, IdxMeta[]>();

  const idxEntries = idxDoc.getElementsByTagNameNS('*', 'entry');
  for (let i = 0; i < idxEntries.length; i++) {
    const el = idxEntries[i];
    const xref = el.getElementsByTagNameNS('*', 'xref')[0];
    const bdbId = xref?.getAttribute('bdb');
    if (!bdbId) continue;

    const strongAttr = xref?.getAttribute('strong');
    const strongs = strongAttr ? normalizeStrongsId(strongAttr, 'H') : undefined;
    const wEl = el.getElementsByTagNameNS('*', 'w')[0];
    const lemma = (wEl?.textContent ?? '').trim();
    const translit = wEl?.getAttribute('xlit') ?? undefined;
    const def = el.getElementsByTagNameNS('*', 'def')[0]?.textContent?.trim();
    const pos = el.getElementsByTagNameNS('*', 'pos')[0]?.textContent?.trim();

    const list = bdbToMeta.get(bdbId) ?? [];
    list.push({ strongs, lemma, translit, def, pos });
    bdbToMeta.set(bdbId, list);
  }

  const entries: LexiconEntry[] = [];
  const bdbEntries = bdbDoc.getElementsByTagNameNS('*', 'entry');

  for (let i = 0; i < bdbEntries.length; i++) {
    const el = bdbEntries[i];
    const bdbId = el.getAttribute('id') ?? '';
    const metas = bdbToMeta.get(bdbId);
    const firstW = el.getElementsByTagNameNS('*', 'w')[0]?.textContent?.trim() ?? '';

    const defEls = el.getElementsByTagNameNS('*', 'def');
    const defs: string[] = [];
    for (let d = 0; d < Math.min(defEls.length, 5); d++) {
      const t = (defEls[d].textContent ?? '').trim();
      if (t && !defs.includes(t)) defs.push(t);
    }

    const formatted = formatBdbNode(el).replace(/\s+/g, ' ').replace(/\n\s+/g, '\n').trim();

    if (metas && metas.length > 0) {
      for (const m of metas) {
        const lemma = m.lemma || firstW;
        const lemmaBare = normalizeHebrew(lemma);
        entries.push({
          lexiconId: 'bdb',
          key: `${bdbId}:${m.strongs ?? lemmaBare}`,
          strongs: m.strongs,
          lemma,
          lemmaBare,
          translit: m.translit || transliterateHebrew(lemma),
          pos: m.pos,
          gloss: m.def || defs.join(', ') || formatted.slice(0, 80),
          definition: formatted,
          language: 'hebrew',
        });
      }
    } else if (firstW) {
      const lemmaBare = normalizeHebrew(firstW);
      entries.push({
        lexiconId: 'bdb',
        key: bdbId || `bdb-${i}`,
        lemma: firstW,
        lemmaBare,
        translit: transliterateHebrew(firstW),
        gloss: defs.join(', ') || formatted.slice(0, 80),
        definition: formatted,
        language: 'hebrew',
      });
    }
  }

  return entries;
}

function formatBdbNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  const tag = el.localName;
  if (tag === 'status') return '';
  const inner = Array.from(el.childNodes).map(formatBdbNode).join('');

  if (tag === 'sense') {
    const n = el.getAttribute('n');
    return `\n${n ? `<b>${n}.</b> ` : ''}${inner.trim()}`;
  }
  if (tag === 'def') return `<b>${inner.trim()}</b>`;
  if (tag === 'em') return `<i>${inner.trim()}</i>`;
  if (tag === 'ref') {
    const r = el.getAttribute('r') ?? inner.trim();
    return `<span class="ref-link" data-ref="${r}">${inner.trim()}</span>`;
  }
  if (tag === 'pos') return `<i>${inner.trim()}</i>`;
  return inner;
}
