import type { ApparatusNote, ApparatusVariant } from '../types';

const KNOWN_SIGLA = new Set(['WH', 'Treg', 'NA28', 'NIV', 'RP', 'Holmes', 'Marg']);

function splitTextAndWitnesses(chunk: string): { marker?: string; text: string; witnesses: string[] } {
  let clean = chunk.replace(/\u00A0/g, ' ').trim();
  let marker: string | undefined;

  if (clean.startsWith('+')) {
    marker = '+';
    clean = clean.slice(1).trim();
  } else if (clean.startsWith('–') || clean.startsWith('-')) {
    marker = '–';
    clean = clean.slice(1).trim();
  }

  const parts = clean.split(/\s+/).filter(Boolean);
  const witnesses: string[] = [];
  // Witnesses sit at the end of each side of `]` (e.g., "εὐδοκίας WH Treg NA28")
  let splitIdx = parts.length;
  for (let i = parts.length - 1; i >= 0; i--) {
    const token = parts[i].replace(/[.,;]+$/, '');
    if (KNOWN_SIGLA.has(token) || /^(WH|Treg|NA28|NIV|RP|Holmes|Marg)(\([^)]+\))?$/.test(token)) {
      witnesses.unshift(token);
      splitIdx = i;
    } else {
      break;
    }
  }

  const text = parts.slice(0, splitIdx).join(' ').trim();
  return { marker, text, witnesses };
}

// Parse Faithlife/SBLGNT data/sblgntapp/xml/*.xml
// Example:
// <verse>Luke 2:14</verse>
// <note>14 εὐδοκίας WH Treg NA28 ] εὐδοκία RP</note>
export function parseSblgntApparatusXml(bookId: number, rawXml: string): ApparatusNote[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const notes: ApparatusNote[] = [];
  if (!doc.documentElement || doc.documentElement.localName === 'parsererror') {
    return notes;
  }

  let currentChapter = 1;
  let currentVerse = 1;

  const root = doc.documentElement;
  for (const child of Array.from(root.children)) {
    const tag = child.localName;
    if (tag === 'verse') {
      const refText = (child.textContent ?? '').trim();
      const m = refText.match(/(\d+):(\d+)/);
      if (m) {
        currentChapter = parseInt(m[1], 10);
        currentVerse = parseInt(m[2], 10);
      }
    } else if (tag === 'note') {
      const rawNote = (child.textContent ?? '').replace(/\u00A0/g, ' ').trim();
      if (!rawNote) continue;

      // Strip leading verse/chapter number ("2:2 " or "14 " or "• ")
      const stripped = rawNote.replace(/^(?:•\s*|\d+(?::\d+)?\s+)/, '').trim();
      const bracketIdx = stripped.indexOf(']');

      if (bracketIdx === -1) {
        notes.push({
          source: 'sblgnt',
          sourceLabel: 'SBLGNT Critical Apparatus',
          bookId,
          chapter: currentChapter,
          verse: currentVerse,
          reading: stripped,
          readingWitnesses: ['SBLGNT'],
          variants: [],
          rawNote: stripped,
        });
        continue;
      }

      const leftRaw = stripped.slice(0, bracketIdx).trim();
      const rightRaw = stripped.slice(bracketIdx + 1).trim();

      const left = splitTextAndWitnesses(leftRaw);
      const variants: ApparatusVariant[] = rightRaw
        .split(';')
        .map((seg) => seg.trim())
        .filter(Boolean)
        .map((seg) => {
          const parsed = splitTextAndWitnesses(seg);
          return {
            marker: parsed.marker,
            text: parsed.text || (parsed.marker === '–' ? '(omits)' : ''),
            witnesses: parsed.witnesses,
          };
        });

      notes.push({
        source: 'sblgnt',
        sourceLabel: 'SBLGNT Critical Apparatus',
        bookId,
        chapter: currentChapter,
        verse: currentVerse,
        reading: left.text || (left.marker === '–' ? '(omits)' : leftRaw),
        readingWitnesses: ['SBLGNT', ...left.witnesses],
        variants,
        rawNote: stripped,
      });
    }
  }

  return notes;
}

// Parse Tischendorf Spurious Passages from bible.helloao.org/api/c/spurious/{BOOK}/{CH}.json
export function parseSpuriousApparatusJson(
  bookId: number,
  chapter: number,
  json: {
    chapter?: {
      content?: Array<{ type: string; number?: number; content?: Array<string | { text?: string }> }>;
    };
  }
): ApparatusNote[] {
  const notes: ApparatusNote[] = [];
  for (const item of json.chapter?.content ?? []) {
    if (item.type !== 'verse' || typeof item.number !== 'number') continue;
    const text = (item.content ?? [])
      .map((c) => (typeof c === 'string' ? c : c.text ?? ''))
      .join(' ')
      .trim();
    if (!text) continue;
    notes.push({
      source: 'tischendorf-spurious',
      sourceLabel: "Tischendorf's Disputed / Interpolated Readings",
      bookId,
      chapter,
      verse: item.number,
      reading: '(omitted in earliest MSS)',
      readingWitnesses: ['Tischendorf'],
      variants: [
        {
          marker: '+',
          text: `"${text}"`,
          witnesses: ['TR / Late MSS'],
        },
      ],
      rawNote: text,
      explanation: `Tischendorf notes the traditional/TR phrase “${text}” is absent from the earliest Greek manuscripts.`,
    });
  }
  return notes;
}
