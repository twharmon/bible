import type { ParsedMorph } from '../types';

const GREEK_PUNCT_RE = /[.,;:·!?()[\]«»"“”'’—–\-⸀⸁⸂⸃⸄⸅¶˚†*]/g;

export function stripGreekPunctuation(text: string): string {
  return text.replace(GREEK_PUNCT_RE, '').trim();
}

export function normalizeGreek(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(GREEK_PUNCT_RE, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .trim();
}

// Polytonic Beta Code -> Unicode Greek converter (handles Dodson & Tischendorf conventions)
const BETA_LOWER: Record<string, string> = {
  a: 'α', b: 'β', g: 'γ', d: 'δ', e: 'ε', z: 'ζ', h: 'η', q: 'θ',
  i: 'ι', k: 'κ', l: 'λ', m: 'μ', n: 'ν', c: 'ξ', o: 'ο', p: 'π',
  r: 'ρ', s: 'σ', t: 'τ', u: 'υ', f: 'φ', x: 'χ', y: 'ψ', w: 'ω',
};
const BETA_UPPER: Record<string, string> = {
  a: 'Α', b: 'Β', g: 'Γ', d: 'Δ', e: 'Ε', z: 'Ζ', h: 'Η', q: 'Θ',
  i: 'Ι', k: 'Κ', l: 'Λ', m: 'Μ', n: 'Ν', c: 'Ξ', o: 'Ο', p: 'Π',
  r: 'Ρ', s: 'Σ', t: 'Τ', u: 'Υ', f: 'Φ', x: 'Χ', y: 'Ψ', w: 'Ω',
};
const BETA_DIACRITICS: Record<string, string> = {
  ')': '\u0313', // smooth breathing
  '(': '\u0314', // rough breathing
  '/': '\u0301', // acute
  '\\': '\u0300', // grave
  '=': '\u0342', // circumflex
  '+': '\u0308', // diaeresis
  '|': '\u0345', // iota subscript
};

export function betaCodeToUnicode(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '*') {
      // Capital letter: diacritics can appear BEFORE or AFTER the base letter in Beta Code!
      // e.g. *)aarw/n or *A)/ or *PAU=LOS
      i++;
      let preMarks = '';
      while (i < input.length && BETA_DIACRITICS[input[i]]) {
        preMarks += BETA_DIACRITICS[input[i]];
        i++;
      }
      if (i < input.length) {
        const lower = input[i].toLowerCase();
        const base = BETA_UPPER[lower] ?? input[i];
        i++;
        let postMarks = '';
        while (i < input.length && BETA_DIACRITICS[input[i]]) {
          postMarks += BETA_DIACRITICS[input[i]];
          i++;
        }
        out += base + preMarks + postMarks;
      }
      continue;
    }

    const lower = ch.toLowerCase();
    if (BETA_LOWER[lower]) {
      let base = BETA_LOWER[lower];
      i++;
      let marks = '';
      while (i < input.length && BETA_DIACRITICS[input[i]]) {
        marks += BETA_DIACRITICS[input[i]];
        i++;
      }
      // Handle final sigma
      if (base === 'σ') {
        const nextCh = input[i];
        const nextIsLetter =
          nextCh !== undefined &&
          (Boolean(BETA_LOWER[nextCh.toLowerCase()]) || nextCh === '*');
        if (!nextIsLetter) {
          base = 'ς';
        }
      }
      out += base + marks;
      continue;
    }

    // Punctuation or passthrough
    if (ch === ':') {
      out += '·';
    } else if (ch === ';') {
      out += ';';
    } else {
      out += ch;
    }
    i++;
  }
  return out.normalize('NFC');
}

// Scholarly SBL-style Greek -> Latin transliteration
export function transliterateGreek(unicode: string): string {
  const clean = stripGreekPunctuation(unicode);
  if (!clean) return '';

  // Decompose to inspect rough breathing (\u0314), diaeresis (\u0308), iota subscript (\u0345)
  const nfd = clean.normalize('NFD');
  interface CharUnit {
    base: string;
    lower: string;
    isUpper: boolean;
    rough: boolean;
    diaeresis: boolean;
    iotaSub: boolean;
  }
  const units: CharUnit[] = [];
  for (const ch of nfd) {
    const code = ch.charCodeAt(0);
    if (code >= 0x0300 && code <= 0x036f) {
      const prev = units[units.length - 1];
      if (prev) {
        if (code === 0x0314) prev.rough = true;
        if (code === 0x0308) prev.diaeresis = true;
        if (code === 0x0345) prev.iotaSub = true;
      }
    } else {
      const lower = ch.toLowerCase().replace('ς', 'σ');
      units.push({
        base: ch,
        lower,
        isUpper: ch !== ch.toLowerCase(),
        rough: false,
        diaeresis: false,
        iotaSub: false,
      });
    }
  }

  const VOWELS = new Set(['α', 'ε', 'η', 'ι', 'ο', 'υ', 'ω']);
  const MAP: Record<string, string> = {
    α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'ē', θ: 'th',
    ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
    ρ: 'r', σ: 's', τ: 't', υ: 'y', φ: 'ph', χ: 'ch', ψ: 'ps', ω: 'ō',
  };

  let res = '';
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const next = units[i + 1];
    const prev = units[i - 1];

    // Rough breathing on initial vowel / diphthong / rho
    let hPrefix = '';
    if (u.rough && u.lower === 'ρ') {
      // rh
    } else if (u.rough) {
      hPrefix = 'h';
    } else if (
      i === 0 &&
      VOWELS.has(u.lower) &&
      next &&
      next.rough &&
      !next.diaeresis &&
      (next.lower === 'ι' || next.lower === 'υ')
    ) {
      // Diphthong with rough breathing on 2nd vowel (e.g. οἱ -> hoi, αὑ -> hau)
      hPrefix = 'h';
      next.rough = false;
    }

    let letter = MAP[u.lower] ?? u.base;

    // Gamma nasal before γ, κ, χ, ξ
    if (u.lower === 'γ' && next && ['γ', 'κ', 'χ', 'ξ'].includes(next.lower)) {
      letter = 'n';
    }

    // Upsilon in diphthongs αυ, ευ, ηυ, ου -> u instead of y
    if (
      u.lower === 'υ' &&
      !u.diaeresis &&
      prev &&
      ['α', 'ε', 'η', 'ο'].includes(prev.lower)
    ) {
      letter = 'u';
    }

    // Rough rho
    if (u.lower === 'ρ' && u.rough) {
      letter = 'rh';
    }

    let chunk = hPrefix + letter + (u.iotaSub ? 'i' : '');
    if (u.isUpper && chunk.length > 0) {
      chunk = chunk[0].toUpperCase() + chunk.slice(1);
    }
    res += chunk;
  }
  return res;
}

// Shared builder for Greek ParsedMorph
function buildGreekMorph(
  raw: string,
  fields: Partial<ParsedMorph> & { pos: string }
): ParsedMorph {
  const parts: string[] = [fields.pos];
  const shortParts: string[] = [];

  if (fields.tense) parts.push(fields.tense);
  if (fields.voice) parts.push(fields.voice);
  if (fields.mood) parts.push(fields.mood);
  if (fields.case) parts.push(fields.case);
  if (fields.person) parts.push(`${fields.person} Person`);
  if (fields.number) parts.push(fields.number);
  if (fields.gender) parts.push(fields.gender);
  if (fields.degree) parts.push(fields.degree);

  // Compact badge summary
  if (fields.pos === 'Verb') {
    const t = fields.tense?.slice(0, 3) ?? '';
    const v = fields.voice === 'Middle/Passive' ? 'M/P' : fields.voice?.slice(0, 3) ?? '';
    const m = fields.mood === 'Participle' ? 'Ptcp' : fields.mood === 'Infinitive' ? 'Inf' : fields.mood?.slice(0, 3) ?? '';
    const pn =
      fields.person && fields.number
        ? `${fields.person[0]}${fields.number[0].toLowerCase()}`
        : '';
    const cng = [
      fields.case?.slice(0, 3),
      fields.gender?.slice(0, 1),
      fields.number?.slice(0, 1),
    ]
      .filter(Boolean)
      .join('');
    shortParts.push('V', [t, v, m].filter(Boolean).join(' '), pn || cng);
  } else {
    shortParts.push(fields.pos);
    const desc = [
      fields.case?.slice(0, 3),
      fields.person ? `${fields.person[0]}p` : '',
      fields.number?.slice(0, 2),
      fields.gender?.slice(0, 1),
    ]
      .filter(Boolean)
      .join(' ');
    if (desc) shortParts.push(desc);
  }

  const tags: string[] = [];
  const pushTag = (s?: string) => {
    if (s) tags.push(s.toLowerCase());
  };
  pushTag(fields.pos);
  pushTag(fields.tense);
  if (fields.voice === 'Middle/Passive') {
    tags.push('middle', 'passive', 'middle/passive');
  } else {
    pushTag(fields.voice);
  }
  pushTag(fields.mood);
  pushTag(fields.case);
  pushTag(fields.person);
  pushTag(fields.number);
  pushTag(fields.gender);
  pushTag(fields.degree);
  tags.push(raw.toLowerCase());

  return {
    raw,
    ...fields,
    summary: parts.join(' · '),
    shortSummary: shortParts.filter(Boolean).join(' · '),
    tags,
  };
}

const MORPHGNT_POS: Record<string, string> = {
  'A-': 'Adjective',
  'C-': 'Conjunction',
  'D-': 'Adverb',
  'I-': 'Interjection',
  'N-': 'Noun',
  'P-': 'Preposition',
  RA: 'Article',
  RD: 'Demonstrative Pronoun',
  RI: 'Interrogative/Indefinite Pronoun',
  RP: 'Personal Pronoun',
  RR: 'Relative Pronoun',
  'V-': 'Verb',
  'X-': 'Particle',
};

const MORPHGNT_PERSON: Record<string, string> = { '1': '1st', '2': '2nd', '3': '3rd' };
const MORPHGNT_TENSE: Record<string, string> = {
  P: 'Present',
  I: 'Imperfect',
  F: 'Future',
  A: 'Aorist',
  X: 'Perfect',
  Y: 'Pluperfect',
};
const MORPHGNT_VOICE: Record<string, string> = {
  A: 'Active',
  M: 'Middle',
  P: 'Passive',
};
const MORPHGNT_MOOD: Record<string, string> = {
  I: 'Indicative',
  D: 'Imperative',
  S: 'Subjunctive',
  O: 'Optative',
  N: 'Infinitive',
  P: 'Participle',
};
const MORPHGNT_CASE: Record<string, string> = {
  N: 'Nominative',
  G: 'Genitive',
  D: 'Dative',
  A: 'Accusative',
  V: 'Vocative',
};
const MORPHGNT_NUM: Record<string, string> = { S: 'Singular', P: 'Plural' };
const MORPHGNT_GEN: Record<string, string> = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
const MORPHGNT_DEG: Record<string, string> = { C: 'Comparative', S: 'Superlative' };

// Decode MorphGNT SBLGNT (posTag e.g. "V-", code e.g. "3AAI-S--")
export function decodeMorphGnt(posTag: string, code: string): ParsedMorph {
  const pos = MORPHGNT_POS[posTag] ?? posTag;
  const c = code.padEnd(8, '-');
  return buildGreekMorph(`${posTag} ${code}`, {
    pos,
    person: MORPHGNT_PERSON[c[0]],
    tense: MORPHGNT_TENSE[c[1]],
    voice: MORPHGNT_VOICE[c[2]],
    mood: MORPHGNT_MOOD[c[3]],
    case: MORPHGNT_CASE[c[4]],
    number: MORPHGNT_NUM[c[5]],
    gender: MORPHGNT_GEN[c[6]],
    degree: MORPHGNT_DEG[c[7]],
  });
}

// Decode Robinson morphology code (used by Tischendorf .TSP & Nestle 1904, e.g. "V-AAI-3S", "N-DSF", "V-2AAP-NSM")
export function decodeRobinsonMorph(code: string): ParsedMorph {
  const clean = code.trim();
  const simplePos: Record<string, string> = {
    ADV: 'Adverb',
    CONJ: 'Conjunction',
    COND: 'Conditional Particle',
    PRT: 'Particle',
    PREP: 'Preposition',
    INJ: 'Interjection',
    ARAM: 'Aramaic Word',
    HEB: 'Hebrew Word',
    'N-PRI': 'Proper Noun (Indeclinable)',
    'A-NUI': 'Numeral (Indeclinable)',
    'N-LI': 'Letter (Indeclinable)',
    'N-OI': 'Noun (Indeclinable)',
  };
  if (simplePos[clean]) {
    return buildGreekMorph(clean, { pos: simplePos[clean] });
  }
  if (clean.startsWith('ADV-')) {
    return buildGreekMorph(clean, {
      pos: 'Adverb',
      degree: clean.endsWith('-C') ? 'Comparative' : clean.endsWith('-S') ? 'Superlative' : undefined,
    });
  }
  if (clean.startsWith('PRT-') || clean.startsWith('CONJ-')) {
    return buildGreekMorph(clean, { pos: clean.startsWith('PRT') ? 'Particle' : 'Conjunction' });
  }

  const parts = clean.split('-');
  const p0 = parts[0];

  if (p0 === 'V') {
    const tvm = (parts[1] ?? '').replace(/^2/, ''); // Strip 2nd aorist/future prefix "2"
    const tenseMap: Record<string, string> = {
      P: 'Present',
      I: 'Imperfect',
      F: 'Future',
      A: 'Aorist',
      R: 'Perfect',
      L: 'Pluperfect',
    };
    const voiceMap: Record<string, string> = {
      A: 'Active',
      M: 'Middle',
      P: 'Passive',
      E: 'Middle/Passive',
      D: 'Middle',
      O: 'Passive',
      N: 'Middle/Passive',
    };
    const moodMap: Record<string, string> = {
      I: 'Indicative',
      S: 'Subjunctive',
      O: 'Optative',
      M: 'Imperative',
      N: 'Infinitive',
      P: 'Participle',
      R: 'Participle',
    };
    const tense = tenseMap[tvm[0]];
    const voice = voiceMap[tvm[1]];
    const mood = moodMap[tvm[2]];
    const p2 = parts[2] ?? '';

    if (mood === 'Participle') {
      return buildGreekMorph(clean, {
        pos: 'Verb',
        tense,
        voice,
        mood,
        case: MORPHGNT_CASE[p2[0]],
        number: MORPHGNT_NUM[p2[1]],
        gender: MORPHGNT_GEN[p2[2]],
      });
    }
    if (mood === 'Infinitive') {
      return buildGreekMorph(clean, { pos: 'Verb', tense, voice, mood });
    }
    return buildGreekMorph(clean, {
      pos: 'Verb',
      tense,
      voice,
      mood,
      person: MORPHGNT_PERSON[p2[0]],
      number: MORPHGNT_NUM[p2[1]],
    });
  }

  const posMap: Record<string, string> = {
    N: 'Noun',
    A: 'Adjective',
    T: 'Article',
    P: 'Personal Pronoun',
    R: 'Relative Pronoun',
    C: 'Reciprocal Pronoun',
    D: 'Demonstrative Pronoun',
    K: 'Correlative Pronoun',
    I: 'Interrogative Pronoun',
    X: 'Indefinite Pronoun',
    Q: 'Correlative/Interrogative Pronoun',
    F: 'Reflexive Pronoun',
    S: 'Possessive Pronoun',
  };
  const pos = posMap[p0] ?? clean;
  const infl = parts[1] ?? '';
  let person: string | undefined;
  let idx = 0;
  if (infl[0] === '1' || infl[0] === '2' || infl[0] === '3') {
    person = MORPHGNT_PERSON[infl[0]];
    idx = 1;
  }
  const kase = MORPHGNT_CASE[infl[idx]];
  const num = MORPHGNT_NUM[infl[idx + 1]];
  const gen = MORPHGNT_GEN[infl[idx + 2]];
  const deg = parts.includes('C') ? 'Comparative' : parts.includes('S') ? 'Superlative' : undefined;

  return buildGreekMorph(clean, {
    pos,
    person,
    case: kase,
    number: num,
    gender: gen,
    degree: deg,
  });
}

// Decode CNTR SRGNT (Role + 7-char morph: [0]Mood [1]Tense [2]Voice [3]Person [4]Case [5]Gender [6]Number)
export function decodeCntrMorph(role: string, code: string): ParsedMorph {
  const roleMap: Record<string, string> = {
    N: 'Noun',
    V: 'Verb',
    A: 'Adjective',
    E: 'Article',
    R: 'Pronoun',
    C: 'Conjunction',
    P: 'Preposition',
    D: 'Adverb',
    T: 'Particle',
    I: 'Interjection',
  };
  const moodMap: Record<string, string> = {
    I: 'Indicative',
    S: 'Subjunctive',
    O: 'Optative',
    M: 'Imperative',
    N: 'Infinitive',
    P: 'Participle',
  };
  const tenseMap: Record<string, string> = {
    P: 'Present',
    I: 'Imperfect',
    F: 'Future',
    A: 'Aorist',
    R: 'Perfect',
    E: 'Perfect',
    L: 'Pluperfect',
  };
  const voiceMap: Record<string, string> = {
    A: 'Active',
    M: 'Middle',
    P: 'Passive',
    E: 'Middle/Passive',
  };
  const c = code.padEnd(7, '.');
  return buildGreekMorph(`${role}:${code}`, {
    pos: roleMap[role] ?? role,
    mood: moodMap[c[0]],
    tense: tenseMap[c[1]],
    voice: voiceMap[c[2]],
    person: MORPHGNT_PERSON[c[3]],
    case: MORPHGNT_CASE[c[4]],
    gender: MORPHGNT_GEN[c[5]],
    number: MORPHGNT_NUM[c[6]],
  });
}
