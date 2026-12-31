import type { ParsedMorph } from '../types';

// Hebrew Unicode ranges:
// Cantillation (Te'amim): U+0591 - U+05AF
// Vowel points (Niqqud) + Dagesh/Meteg/Rafe: U+05B0 - U+05BD, U+05BF, U+05C1 - U+05C2 (shin/sin), U+05C4 - U+05C7
const CANTILLATION_RE = /[\u0591-\u05AF]/g;
const VOWELS_RE = /[\u05B0-\u05BD\u05BF\u05C4\u05C5\u05C7]/g;
const ALL_HEBREW_MARKS_RE = /[\u0591-\u05C7/־׃׀פ׆]/g;

export function stripHebrewCantillation(text: string): string {
  return text.replace(CANTILLATION_RE, '');
}

export function stripHebrewVowels(text: string): string {
  return text.replace(VOWELS_RE, '');
}

export function normalizeHebrew(text: string): string {
  return text.replace(ALL_HEBREW_MARKS_RE, '').replace(/\s+/g, '').trim();
}

export function formatHebrewSurface(
  surface: string,
  options?: { showCantillation?: boolean; showVowels?: boolean }
): string {
  let out = surface.replace(/\//g, '');
  if (options?.showCantillation === false) {
    out = stripHebrewCantillation(out);
  }
  if (options?.showVowels === false) {
    out = stripHebrewVowels(out);
  }
  return out;
}

// Readable scholarly Hebrew transliteration
const HEB_CONSONANTS: Record<string, string> = {
  א: 'ʾ',
  ב: 'b',
  ג: 'g',
  ד: 'd',
  ה: 'h',
  ו: 'w',
  ז: 'z',
  ח: 'ḥ',
  ט: 'ṭ',
  י: 'y',
  ך: 'k',
  כ: 'k',
  ל: 'l',
  ם: 'm',
  מ: 'm',
  ן: 'n',
  נ: 'n',
  ס: 's',
  ע: 'ʿ',
  ף: 'p',
  פ: 'p',
  ץ: 'ṣ',
  צ: 'ṣ',
  ק: 'q',
  ר: 'r',
  ש: 'š',
  ת: 't',
};

const HEB_VOWELS: Record<string, string> = {
  '\u05B0': 'ə', // sheva
  '\u05B1': 'ĕ', // hataf segol
  '\u05B2': 'ă', // hataf patah
  '\u05B3': 'ŏ', // hataf qamats
  '\u05B4': 'i', // hiriq
  '\u05B5': 'ē', // tsere
  '\u05B6': 'e', // segol
  '\u05B7': 'a', // patah
  '\u05B8': 'ā', // qamats
  '\u05B9': 'ō', // holam
  '\u05BA': 'ō', // holam haser
  '\u05BB': 'u', // qubuts
};

export function transliterateHebrew(input: string): string {
  const clean = stripHebrewCantillation(input).replace(/\//g, '');
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === 'ש') {
      // Check following marks for sin dot (\u05C2) vs shin dot (\u05C1)
      let j = i + 1;
      let isSin = false;
      while (j < clean.length && clean.charCodeAt(j) >= 0x0591 && clean.charCodeAt(j) <= 0x05c7) {
        if (clean[j] === '\u05C2') isSin = true;
        j++;
      }
      out += isSin ? 'ś' : 'š';
    } else if (HEB_CONSONANTS[ch]) {
      // Check shuruq (ו + \u05BC)
      if (ch === 'ו' && clean[i + 1] === '\u05BC') {
        out += 'û';
        i++;
      } else {
        out += HEB_CONSONANTS[ch];
      }
    } else if (HEB_VOWELS[ch]) {
      out += HEB_VOWELS[ch];
    } else if (ch === '־') {
      out += '-';
    }
  }
  return out;
}

// Prefix gloss helpers for OSHB lemma attribute (e.g. "c/b/7225" -> prefixes ['c', 'b'], strongs 'H7225')
export const HEBREW_PREFIX_LABELS: Record<string, string> = {
  c: 'Conjunction וְ (and)',
  b: 'Preposition בְּ (in/with)',
  l: 'Preposition לְ (to/for)',
  k: 'Preposition כְּ (like/as)',
  m: 'Preposition מִן (from)',
  d: 'Definite Article הַ (the)',
  i: 'Interrogative הֲ (?)',
  s: 'Relative שֶׁ (that/which)',
};

export function extractOshbLemmaInfo(lemmaAttr: string): {
  strongs?: string;
  strongsSub?: string;
  prefixLemmas: string[];
} {
  if (!lemmaAttr) return { prefixLemmas: [] };
  const parts = lemmaAttr.split('/').map((p) => p.trim()).filter(Boolean);
  const prefixLemmas: string[] = [];
  let strongs: string | undefined;
  let strongsSub: string | undefined;

  for (const part of parts) {
    // Match Strong's number like "7225", "1004 b", "1254 a", "853"
    const m = part.match(/^(\d+)(?:\s*([a-z+]))?$/i);
    if (m) {
      strongs = `H${parseInt(m[1], 10)}`;
      if (m[2]) strongsSub = m[2].toLowerCase();
    } else {
      prefixLemmas.push(part);
    }
  }
  return { strongs, strongsSub, prefixLemmas };
}

// Complete OSHM (Open Scriptures Hebrew Morphology) Decoder
const HEB_STEMS: Record<string, string> = {
  q: 'Qal',
  N: 'Niphal',
  p: 'Piel',
  P: 'Pual',
  h: 'Hiphil',
  H: 'Hophal',
  t: 'Hithpael',
  o: 'Polel',
  O: 'Polal',
  r: 'Hithpolel',
  m: 'Poel',
  M: 'Poal',
  k: 'Palel',
  K: 'Pulal',
  Q: 'Qal Passive',
  l: 'Pilpel',
  L: 'Polpal',
  f: 'Hithpalpel',
  D: 'Nithpael',
  j: 'Pealal',
  i: 'Pilel',
  u: 'Hothpaal',
  c: 'Tiphil',
  v: 'Hishtaphel',
  w: 'Nithpalel',
  y: 'Nithpoel',
  z: 'Hithpoel',
};

const ARAM_STEMS: Record<string, string> = {
  q: 'Peal',
  Q: 'Peil',
  u: 'Hithpeel',
  p: 'Pael',
  P: 'Ithpaal',
  M: 'Hithpaal',
  a: 'Aphel',
  h: 'Haphel',
  s: 'Saphel',
  e: 'Shaphel',
  H: 'Hophal',
  i: 'Ithpeel',
  t: 'Hishtaphel',
  v: 'Ishtaphel',
  w: 'Hithaphel',
  o: 'Polel',
  z: 'Ithpoel',
  r: 'Hithpolel',
  f: 'Hithpalpel',
  b: 'Hephal',
  c: 'Tiphel',
  m: 'Poel',
  l: 'Palpel',
  L: 'Ithpalpel',
  O: 'Ithpolel',
  G: 'Ittaphal',
};

const VERB_CONJ: Record<string, string> = {
  p: 'Perfect (Qatal)',
  q: 'Sequential Perfect (Weqatal)',
  i: 'Imperfect (Yiqtol)',
  w: 'Wayyiqtol (Sequential Imperfect)',
  h: 'Cohortative',
  j: 'Jussive',
  v: 'Imperative',
  r: 'Participle Active',
  s: 'Participle Passive',
  a: 'Infinitive Absolute',
  c: 'Infinitive Construct',
};

const PERSON_MAP: Record<string, string> = { '1': '1st', '2': '2nd', '3': '3rd' };
const GENDER_MAP: Record<string, string> = {
  m: 'Masculine',
  f: 'Feminine',
  c: 'Common',
  b: 'Both',
};
const NUMBER_MAP: Record<string, string> = { s: 'Singular', p: 'Plural', d: 'Dual' };
const STATE_MAP: Record<string, string> = { a: 'Absolute', c: 'Construct', d: 'Determined' };

function describeSimpleMorpheme(seg: string): string {
  const p = seg[0];
  if (p === 'C') return 'Conjunction';
  if (p === 'R') return seg[1] === 'd' ? 'Preposition + Definite Article' : 'Preposition';
  if (p === 'D') return 'Adverb';
  if (p === 'T') {
    const tMap: Record<string, string> = {
      a: 'Affirmation Particle',
      d: 'Definite Article',
      e: 'Exhortation Particle',
      i: 'Interrogative Particle',
      j: 'Interjection',
      m: 'Demonstrative Particle',
      n: 'Negative Particle',
      o: 'Direct Object Marker',
      r: 'Relative Particle',
    };
    return tMap[seg[1]] ?? 'Particle';
  }
  if (p === 'S') {
    const type = seg[1];
    if (type === 'd') return 'Directional He Suffix';
    if (type === 'h') return 'Paragogic He Suffix';
    if (type === 'n') return 'Paragogic Nun Suffix';
    if (type === 'p') {
      const per = seg[2] ? `${seg[2]}` : '';
      const gen = seg[3] && seg[3] !== 'x' ? seg[3] : '';
      const num = seg[4] && seg[4] !== 'x' ? seg[4] : '';
      return `${per}${gen}${num} Pronominal Suffix`.trim();
    }
    return 'Suffix';
  }
  return seg;
}

export function decodeOshmMorph(morphCode: string): ParsedMorph {
  const raw = morphCode.trim();
  if (!raw) {
    return {
      raw: '',
      pos: 'Word',
      summary: 'Hebrew Word',
      shortSummary: 'Word',
      tags: [],
    };
  }

  const isAramaic = raw.startsWith('A');
  const lang: 'Hebrew' | 'Aramaic' = isAramaic ? 'Aramaic' : 'Hebrew';
  const body = raw.startsWith('H') || raw.startsWith('A') ? raw.slice(1) : raw;
  const segments = body.split('/').filter(Boolean);

  // Identify primary lexical segment (prefer V, N, A, P, D; fall back to first non-suffix or last)
  let mainIdx = segments.findIndex((s) => ['V', 'N', 'A', 'P'].includes(s[0]));
  if (mainIdx === -1) {
    mainIdx = segments.findIndex((s) => s[0] !== 'S');
  }
  if (mainIdx === -1) mainIdx = 0;

  const prefixes: string[] = [];
  let suffix: string | undefined;

  for (let i = 0; i < segments.length; i++) {
    if (i < mainIdx) {
      prefixes.push(describeSimpleMorpheme(segments[i]));
    } else if (i > mainIdx) {
      if (segments[i][0] === 'S') {
        suffix = describeSimpleMorpheme(segments[i]);
      } else {
        prefixes.push(describeSimpleMorpheme(segments[i]));
      }
    }
  }

  const seg = segments[mainIdx] ?? '';
  const code = seg[0];
  let pos = 'Word';
  let stem: string | undefined;
  let conjugation: string | undefined;
  let person: string | undefined;
  let gender: string | undefined;
  let number: string | undefined;
  let state: string | undefined;

  if (code === 'V') {
    pos = 'Verb';
    const stemTable = isAramaic ? ARAM_STEMS : HEB_STEMS;
    stem = stemTable[seg[1]] ?? seg[1];
    const conjCode = seg[2];
    conjugation = VERB_CONJ[conjCode] ?? conjCode;

    if (conjCode === 'r' || conjCode === 's') {
      // Participle: V stem conj gender number state (no person)
      gender = GENDER_MAP[seg[3]];
      number = NUMBER_MAP[seg[4]];
      state = STATE_MAP[seg[5]];
    } else if (conjCode === 'a' || conjCode === 'c') {
      // Infinitive: usually no person/gender/number
    } else {
      // Finite verb: V stem conj person gender number
      person = PERSON_MAP[seg[3]];
      gender = GENDER_MAP[seg[4]];
      number = NUMBER_MAP[seg[5]];
    }
  } else if (code === 'N') {
    const nType: Record<string, string> = {
      c: 'Noun (Common)',
      g: 'Noun (Gentilic)',
      p: 'Proper Noun',
    };
    pos = nType[seg[1]] ?? 'Noun';
    gender = GENDER_MAP[seg[2]];
    number = NUMBER_MAP[seg[3]];
    state = STATE_MAP[seg[4]];
  } else if (code === 'A') {
    const aType: Record<string, string> = {
      a: 'Adjective',
      c: 'Cardinal Number',
      g: 'Gentilic Adjective',
      o: 'Ordinal Number',
    };
    pos = aType[seg[1]] ?? 'Adjective';
    gender = GENDER_MAP[seg[2]];
    number = NUMBER_MAP[seg[3]];
    state = STATE_MAP[seg[4]];
  } else if (code === 'P') {
    const pType: Record<string, string> = {
      d: 'Demonstrative Pronoun',
      f: 'Indefinite Pronoun',
      i: 'Interrogative Pronoun',
      p: 'Personal Pronoun',
      r: 'Relative Pronoun',
    };
    pos = pType[seg[1]] ?? 'Pronoun';
    person = PERSON_MAP[seg[2]];
    gender = GENDER_MAP[seg[3]];
    number = NUMBER_MAP[seg[4]];
  } else if (code === 'R') {
    pos = seg[1] === 'd' ? 'Preposition + Definite Article' : 'Preposition';
  } else if (code === 'C') {
    pos = 'Conjunction';
  } else if (code === 'D') {
    pos = 'Adverb';
  } else if (code === 'T') {
    pos = describeSimpleMorpheme(seg);
  } else if (code === 'S') {
    pos = describeSimpleMorpheme(seg);
  }

  const parts: string[] = [];
  if (isAramaic) parts.push('Aramaic');
  if (prefixes.length) parts.push(prefixes.join(' + '));
  parts.push(pos);
  if (stem) parts.push(stem);
  if (conjugation) parts.push(conjugation);
  const pgn = [
    person ? `${person} Person` : '',
    gender,
    number,
  ]
    .filter(Boolean)
    .join(' ');
  if (pgn) parts.push(pgn);
  if (state) parts.push(state);
  if (suffix) parts.push(`+ ${suffix}`);

  // Short badge
  let shortSummary = pos;
  if (code === 'V') {
    const pgnShort = `${person?.[0] ?? ''}${gender?.[0]?.toLowerCase() ?? ''}${number?.[0]?.toLowerCase() ?? ''}`;
    const shortConj = conjugation?.split(' ')[0] ?? '';
    shortSummary = [stem, shortConj, pgnShort].filter(Boolean).join(' ');
  } else if (code === 'N' || code === 'A') {
    const gns = [gender?.[0]?.toLowerCase(), number?.[0]?.toLowerCase(), state?.[0]?.toLowerCase()]
      .filter(Boolean)
      .join('');
    shortSummary = `${code === 'N' ? 'Noun' : 'Adj'}${gns ? ' · ' + gns : ''}`;
  }
  if (suffix) shortSummary += ' +sfx';

  const tags: string[] = [raw.toLowerCase(), lang.toLowerCase(), pos.toLowerCase()];
  if (pos.includes('Noun')) tags.push('noun');
  if (pos.includes('Adjective')) tags.push('adjective');
  if (pos.includes('Pronoun')) tags.push('pronoun');
  if (pos.includes('Preposition')) tags.push('preposition');
  if (stem) tags.push(stem.toLowerCase());
  if (conjugation) {
    tags.push(conjugation.toLowerCase());
    if (conjugation.includes('Qatal')) tags.push('perfect', 'qatal');
    if (conjugation.includes('Weqatal')) tags.push('weqatal', 'sequential perfect');
    if (conjugation.includes('Yiqtol')) tags.push('imperfect', 'yiqtol');
    if (conjugation.includes('Wayyiqtol')) tags.push('wayyiqtol', 'sequential imperfect', 'waw consecutive');
    if (conjugation.includes('Participle')) tags.push('participle');
    if (conjugation.includes('Infinitive Construct')) tags.push('infinitive', 'infinitive construct');
    if (conjugation.includes('Infinitive Absolute')) tags.push('infinitive', 'infinitive absolute');
  }
  if (person) tags.push(person.toLowerCase());
  if (gender) tags.push(gender.toLowerCase());
  if (number) tags.push(number.toLowerCase());
  if (state) tags.push(state.toLowerCase());
  if (person && gender && number) {
    tags.push(`${person[0]}${gender[0].toLowerCase()}${number[0].toLowerCase()}`);
  }
  if (suffix) tags.push('suffix', 'pronominal suffix', suffix.toLowerCase());
  for (const pr of prefixes) tags.push(pr.toLowerCase());

  return {
    raw,
    lang,
    pos,
    stem,
    conjugation,
    person,
    gender,
    number,
    state,
    prefixes: prefixes.length ? prefixes : undefined,
    suffix,
    summary: parts.join(' · '),
    shortSummary,
    tags,
  };
}
