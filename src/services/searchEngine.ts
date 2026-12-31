import { BOOK_BY_ID } from '../data/books';
import { VERSION_BY_ID } from '../data/catalog';
import { normalizeGreek } from '../parsers/greek';
import { normalizeHebrew } from '../parsers/hebrew';
import type { LanguageKey, SearchHit, VerseData, WordToken } from '../types';
import {
  findLexiconMatchesByGloss,
  getAllCachedBookRecordsForVersion,
  getCachedChaptersForVersion,
  resolveLemmaBareToStrongs,
  resolveStrongsToLemmaBares,
} from './dataService';

export type SearchMode = 'smart' | 'lemma' | 'exact' | 'morph';

export interface MorphFilter {
  pos?: string;
  // Greek
  tense?: string;
  voice?: string;
  mood?: string;
  case?: string;
  // Hebrew
  stem?: string;
  conjugation?: string;
  state?: string;
  hasSuffix?: boolean;
  // Shared
  person?: string;
  number?: string;
  gender?: string;
  rawCode?: string;
}

export interface ParsedSearchQuery {
  raw: string;
  lemmaTerm?: string;
  exactTerm?: string;
  strongsTerm?: string;
  freeTerms: string[];
  morphFilter: MorphFilter;
  hasMorphConstraints: boolean;
  interpretedBadges: string[];
}

export interface SearchResultBundle {
  parsed: ParsedSearchQuery;
  hits: SearchHit[];
  totalHits: number;
  bookCounts: Array<{ bookId: number; bookName: string; count: number }>;
  searchedBooksCount: number;
  totalVersionBooks: number;
  durationMs: number;
  matchedLexiconGlossCount: number;
}

// Natural-language grammar phrase dictionary -> MorphFilter fields
interface PhraseRule {
  re: RegExp;
  apply: (f: MorphFilter) => void;
  label: string;
}

const GRAMMAR_PHRASE_RULES: PhraseRule[] = [
  // Multi-word compound phrases first (longest match wins!)
  { re: /\bfirst\s+person\b/i, apply: (f) => (f.person = '1st'), label: '1st Person' },
  { re: /\bsecond\s+person\b/i, apply: (f) => (f.person = '2nd'), label: '2nd Person' },
  { re: /\bthird\s+person\b/i, apply: (f) => (f.person = '3rd'), label: '3rd Person' },
  { re: /\b1st\s+person\b/i, apply: (f) => (f.person = '1st'), label: '1st Person' },
  { re: /\b2nd\s+person\b/i, apply: (f) => (f.person = '2nd'), label: '2nd Person' },
  { re: /\b3rd\s+person\b/i, apply: (f) => (f.person = '3rd'), label: '3rd Person' },
  { re: /\binfinitive\s+construct\b/i, apply: (f) => (f.conjugation = 'Infinitive Construct'), label: 'Infinitive Construct' },
  { re: /\binfinitive\s+absolute\b/i, apply: (f) => (f.conjugation = 'Infinitive Absolute'), label: 'Infinitive Absolute' },
  { re: /\bsequential\s+imperfect\b/i, apply: (f) => (f.conjugation = 'Wayyiqtol'), label: 'Wayyiqtol' },
  { re: /\bwaw\s+consecutive\b/i, apply: (f) => (f.conjugation = 'Wayyiqtol'), label: 'Wayyiqtol' },
  { re: /\bsequential\s+perfect\b/i, apply: (f) => (f.conjugation = 'Weqatal'), label: 'Weqatal' },
  { re: /\bpronominal\s+suffix\b/i, apply: (f) => (f.hasSuffix = true), label: '+ Pronominal Suffix' },
  { re: /\bmiddle\/?passive\b/i, apply: (f) => (f.voice = 'Middle/Passive'), label: 'Middle/Passive' },
  { re: /\bqal\s+passive\b/i, apply: (f) => (f.stem = 'Qal Passive'), label: 'Qal Passive' },

  // Compact Hebrew/Greek PGN shorthand like 1cs, 3ms, 2mp, 3fs, 1s, 3p
  {
    re: /\b([123])([mfc])([spd])\b/i,
    apply: () => {},
    label: '',
  },
];

const SINGLE_WORD_GRAMMAR: Record<string, { apply: (f: MorphFilter) => void; label: string }> = {
  // Persons
  first: { apply: (f) => (f.person = '1st'), label: '1st Person' },
  '1st': { apply: (f) => (f.person = '1st'), label: '1st Person' },
  '1p': { apply: (f) => (f.person = '1st'), label: '1st Person' },
  second: { apply: (f) => (f.person = '2nd'), label: '2nd Person' },
  '2nd': { apply: (f) => (f.person = '2nd'), label: '2nd Person' },
  '2p': { apply: (f) => (f.person = '2nd'), label: '2nd Person' },
  third: { apply: (f) => (f.person = '3rd'), label: '3rd Person' },
  '3rd': { apply: (f) => (f.person = '3rd'), label: '3rd Person' },
  '3p': { apply: (f) => (f.person = '3rd'), label: '3rd Person' },
  '1s': { apply: (f) => { f.person = '1st'; f.number = 'Singular'; }, label: '1st Singular' },
  '2s': { apply: (f) => { f.person = '2nd'; f.number = 'Singular'; }, label: '2nd Singular' },
  '3s': { apply: (f) => { f.person = '3rd'; f.number = 'Singular'; }, label: '3rd Singular' },
  '1pl': { apply: (f) => { f.person = '1st'; f.number = 'Plural'; }, label: '1st Plural' },
  '2pl': { apply: (f) => { f.person = '2nd'; f.number = 'Plural'; }, label: '2nd Plural' },
  '3pl': { apply: (f) => { f.person = '3rd'; f.number = 'Plural'; }, label: '3rd Plural' },

  // Number
  singular: { apply: (f) => (f.number = 'Singular'), label: 'Singular' },
  sg: { apply: (f) => (f.number = 'Singular'), label: 'Singular' },
  plural: { apply: (f) => (f.number = 'Plural'), label: 'Plural' },
  pl: { apply: (f) => (f.number = 'Plural'), label: 'Plural' },
  dual: { apply: (f) => (f.number = 'Dual'), label: 'Dual' },

  // Gender
  masculine: { apply: (f) => (f.gender = 'Masculine'), label: 'Masculine' },
  masc: { apply: (f) => (f.gender = 'Masculine'), label: 'Masculine' },
  feminine: { apply: (f) => (f.gender = 'Feminine'), label: 'Feminine' },
  fem: { apply: (f) => (f.gender = 'Feminine'), label: 'Feminine' },
  neuter: { apply: (f) => (f.gender = 'Neuter'), label: 'Neuter' },
  neut: { apply: (f) => (f.gender = 'Neuter'), label: 'Neuter' },
  common: { apply: (f) => (f.gender = 'Common'), label: 'Common' },

  // POS
  verb: { apply: (f) => (f.pos = 'Verb'), label: 'Verb' },
  verbs: { apply: (f) => (f.pos = 'Verb'), label: 'Verb' },
  noun: { apply: (f) => (f.pos = 'Noun'), label: 'Noun' },
  nouns: { apply: (f) => (f.pos = 'Noun'), label: 'Noun' },
  adjective: { apply: (f) => (f.pos = 'Adjective'), label: 'Adjective' },
  adj: { apply: (f) => (f.pos = 'Adjective'), label: 'Adjective' },
  adverb: { apply: (f) => (f.pos = 'Adverb'), label: 'Adverb' },
  adv: { apply: (f) => (f.pos = 'Adverb'), label: 'Adverb' },
  preposition: { apply: (f) => (f.pos = 'Preposition'), label: 'Preposition' },
  prep: { apply: (f) => (f.pos = 'Preposition'), label: 'Preposition' },
  conjunction: { apply: (f) => (f.pos = 'Conjunction'), label: 'Conjunction' },
  conj: { apply: (f) => (f.pos = 'Conjunction'), label: 'Conjunction' },
  pronoun: { apply: (f) => (f.pos = 'Pronoun'), label: 'Pronoun' },
  article: { apply: (f) => (f.pos = 'Article'), label: 'Article' },
  particle: { apply: (f) => (f.pos = 'Particle'), label: 'Particle' },
  interjection: { apply: (f) => (f.pos = 'Interjection'), label: 'Interjection' },

  // Greek Tenses (note: imperfect/perfect also apply to Hebrew conjugations!)
  present: { apply: (f) => (f.tense = 'Present'), label: 'Present' },
  pres: { apply: (f) => (f.tense = 'Present'), label: 'Present' },
  imperfect: { apply: (f) => { f.tense = 'Imperfect'; f.conjugation = 'Imperfect'; }, label: 'Imperfect' },
  impf: { apply: (f) => { f.tense = 'Imperfect'; f.conjugation = 'Imperfect'; }, label: 'Imperfect' },
  future: { apply: (f) => (f.tense = 'Future'), label: 'Future' },
  fut: { apply: (f) => (f.tense = 'Future'), label: 'Future' },
  aorist: { apply: (f) => (f.tense = 'Aorist'), label: 'Aorist' },
  aor: { apply: (f) => (f.tense = 'Aorist'), label: 'Aorist' },
  perfect: { apply: (f) => { f.tense = 'Perfect'; f.conjugation = 'Perfect'; }, label: 'Perfect' },
  perf: { apply: (f) => { f.tense = 'Perfect'; f.conjugation = 'Perfect'; }, label: 'Perfect' },
  pluperfect: { apply: (f) => (f.tense = 'Pluperfect'), label: 'Pluperfect' },
  plup: { apply: (f) => (f.tense = 'Pluperfect'), label: 'Pluperfect' },

  // Greek Voices
  active: { apply: (f) => (f.voice = 'Active'), label: 'Active' },
  act: { apply: (f) => (f.voice = 'Active'), label: 'Active' },
  middle: { apply: (f) => (f.voice = 'Middle'), label: 'Middle' },
  mid: { apply: (f) => (f.voice = 'Middle'), label: 'Middle' },
  passive: { apply: (f) => (f.voice = 'Passive'), label: 'Passive' },
  pass: { apply: (f) => (f.voice = 'Passive'), label: 'Passive' },

  // Greek Moods (imperative/participle/infinitive also match Hebrew!)
  indicative: { apply: (f) => (f.mood = 'Indicative'), label: 'Indicative' },
  ind: { apply: (f) => (f.mood = 'Indicative'), label: 'Indicative' },
  indic: { apply: (f) => (f.mood = 'Indicative'), label: 'Indicative' },
  subjunctive: { apply: (f) => (f.mood = 'Subjunctive'), label: 'Subjunctive' },
  subj: { apply: (f) => (f.mood = 'Subjunctive'), label: 'Subjunctive' },
  optative: { apply: (f) => (f.mood = 'Optative'), label: 'Optative' },
  opt: { apply: (f) => (f.mood = 'Optative'), label: 'Optative' },
  imperative: { apply: (f) => { f.mood = 'Imperative'; f.conjugation = 'Imperative'; }, label: 'Imperative' },
  impv: { apply: (f) => { f.mood = 'Imperative'; f.conjugation = 'Imperative'; }, label: 'Imperative' },
  infinitive: { apply: (f) => { f.mood = 'Infinitive'; f.conjugation = 'Infinitive'; }, label: 'Infinitive' },
  inf: { apply: (f) => { f.mood = 'Infinitive'; f.conjugation = 'Infinitive'; }, label: 'Infinitive' },
  participle: { apply: (f) => { f.mood = 'Participle'; f.conjugation = 'Participle'; }, label: 'Participle' },
  ptcp: { apply: (f) => { f.mood = 'Participle'; f.conjugation = 'Participle'; }, label: 'Participle' },
  part: { apply: (f) => { f.mood = 'Participle'; f.conjugation = 'Participle'; }, label: 'Participle' },

  // Greek Cases
  nominative: { apply: (f) => (f.case = 'Nominative'), label: 'Nominative' },
  nom: { apply: (f) => (f.case = 'Nominative'), label: 'Nominative' },
  genitive: { apply: (f) => (f.case = 'Genitive'), label: 'Genitive' },
  gen: { apply: (f) => (f.case = 'Genitive'), label: 'Genitive' },
  dative: { apply: (f) => (f.case = 'Dative'), label: 'Dative' },
  dat: { apply: (f) => (f.case = 'Dative'), label: 'Dative' },
  accusative: { apply: (f) => (f.case = 'Accusative'), label: 'Accusative' },
  acc: { apply: (f) => (f.case = 'Accusative'), label: 'Accusative' },
  vocative: { apply: (f) => (f.case = 'Vocative'), label: 'Vocative' },
  voc: { apply: (f) => (f.case = 'Vocative'), label: 'Vocative' },

  // Hebrew Stems (Binyanim)
  qal: { apply: (f) => (f.stem = 'Qal'), label: 'Qal' },
  niphal: { apply: (f) => (f.stem = 'Niphal'), label: 'Niphal' },
  nifal: { apply: (f) => (f.stem = 'Niphal'), label: 'Niphal' },
  piel: { apply: (f) => (f.stem = 'Piel'), label: 'Piel' },
  pual: { apply: (f) => (f.stem = 'Pual'), label: 'Pual' },
  hiphil: { apply: (f) => (f.stem = 'Hiphil'), label: 'Hiphil' },
  hifil: { apply: (f) => (f.stem = 'Hiphil'), label: 'Hiphil' },
  hophal: { apply: (f) => (f.stem = 'Hophal'), label: 'Hophal' },
  hofal: { apply: (f) => (f.stem = 'Hophal'), label: 'Hophal' },
  hithpael: { apply: (f) => (f.stem = 'Hithpael'), label: 'Hithpael' },
  hitpael: { apply: (f) => (f.stem = 'Hithpael'), label: 'Hithpael' },
  polel: { apply: (f) => (f.stem = 'Polel'), label: 'Polel' },
  polal: { apply: (f) => (f.stem = 'Polal'), label: 'Polal' },
  hithpolel: { apply: (f) => (f.stem = 'Hithpolel'), label: 'Hithpolel' },
  peal: { apply: (f) => (f.stem = 'Peal'), label: 'Peal' },
  pael: { apply: (f) => (f.stem = 'Pael'), label: 'Pael' },
  aphel: { apply: (f) => (f.stem = 'Aphel'), label: 'Aphel' },
  haphel: { apply: (f) => (f.stem = 'Haphel'), label: 'Haphel' },

  // Hebrew Conjugations & States
  qatal: { apply: (f) => (f.conjugation = 'Perfect'), label: 'Perfect (Qatal)' },
  weqatal: { apply: (f) => (f.conjugation = 'Weqatal'), label: 'Weqatal' },
  yiqtol: { apply: (f) => (f.conjugation = 'Imperfect'), label: 'Imperfect (Yiqtol)' },
  wayyiqtol: { apply: (f) => (f.conjugation = 'Wayyiqtol'), label: 'Wayyiqtol' },
  jussive: { apply: (f) => (f.conjugation = 'Jussive'), label: 'Jussive' },
  cohortative: { apply: (f) => (f.conjugation = 'Cohortative'), label: 'Cohortative' },
  construct: { apply: (f) => (f.state = 'Construct'), label: 'Construct' },
  absolute: { apply: (f) => (f.state = 'Absolute'), label: 'Absolute' },
  suffix: { apply: (f) => (f.hasSuffix = true), label: '+ Suffix' },
};

// Parse Robinson / MorphGNT / OSHM raw codes typed into search (e.g., V-AAI-1S, HVqw3ms, 1AAI-S--)
function tryParseMorphCodeToken(token: string, filter: MorphFilter): string | null {
  // Robinson Greek verb: V-AAI-1S, V-2AAI-3P, V-PAP-NSM
  const robV = token.match(/^V-2?([PIFARL])([AMPEDON])([ISOMNP])(?:-([123])([SP])|-([NGDAV])([SP])([MFN]))?$/i);
  if (robV) {
    filter.pos = 'Verb';
    const tMap: Record<string, string> = { P: 'Present', I: 'Imperfect', F: 'Future', A: 'Aorist', R: 'Perfect', L: 'Pluperfect' };
    const vMap: Record<string, string> = { A: 'Active', M: 'Middle', P: 'Passive', E: 'Middle/Passive', D: 'Middle', O: 'Passive', N: 'Middle/Passive' };
    const mMap: Record<string, string> = { I: 'Indicative', S: 'Subjunctive', O: 'Optative', M: 'Imperative', N: 'Infinitive', P: 'Participle' };
    const cMap: Record<string, string> = { N: 'Nominative', G: 'Genitive', D: 'Dative', A: 'Accusative', V: 'Vocative' };
    const nMap: Record<string, string> = { S: 'Singular', P: 'Plural' };
    const gMap: Record<string, string> = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
    filter.tense = tMap[robV[1].toUpperCase()];
    filter.voice = vMap[robV[2].toUpperCase()];
    filter.mood = mMap[robV[3].toUpperCase()];
    if (robV[4]) filter.person = robV[4] === '1' ? '1st' : robV[4] === '2' ? '2nd' : '3rd';
    if (robV[5]) filter.number = nMap[robV[5].toUpperCase()];
    if (robV[6]) filter.case = cMap[robV[6].toUpperCase()];
    if (robV[7]) filter.number = nMap[robV[7].toUpperCase()];
    if (robV[8]) filter.gender = gMap[robV[8].toUpperCase()];
    return `Code: ${token.toUpperCase()}`;
  }

  // Robinson Greek noun/adj/article: N-GSM, A-NSM, T-DSF
  const robN = token.match(/^([NAT])-([NGDAV])([SP])([MFN])$/i);
  if (robN) {
    const pMap: Record<string, string> = { N: 'Noun', A: 'Adjective', T: 'Article' };
    const cMap: Record<string, string> = { N: 'Nominative', G: 'Genitive', D: 'Dative', A: 'Accusative', V: 'Vocative' };
    const nMap: Record<string, string> = { S: 'Singular', P: 'Plural' };
    const gMap: Record<string, string> = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
    filter.pos = pMap[robN[1].toUpperCase()];
    filter.case = cMap[robN[2].toUpperCase()];
    filter.number = nMap[robN[3].toUpperCase()];
    filter.gender = gMap[robN[4].toUpperCase()];
    return `Code: ${token.toUpperCase()}`;
  }

  // MorphGNT 8-char code like 1AAI-S-- or 3AAI-P--
  if (/^[123-][PIFAXY-][AMP-][IDSONP-][NGDAV-][SP-][MFN-][CS-]$/.test(token)) {
    filter.rawCode = token.toLowerCase();
    return `MorphGNT: ${token}`;
  }

  // OSHM Hebrew code like HVqw3ms, HNcmsc, HC/Vqw3ms
  if (/^[HA][A-Z][a-zA-Z0-9/]{2,}$/.test(token)) {
    filter.rawCode = token.toLowerCase();
    return `OSHM: ${token}`;
  }

  return null;
}

export function parseSearchQuery(
  rawQuery: string,
  mode: SearchMode,
  builderMorph?: MorphFilter
): ParsedSearchQuery {
  const morphFilter: MorphFilter = { ...builderMorph };
  const interpretedBadges: string[] = [];
  let working = rawQuery.trim();
  let lemmaTerm: string | undefined;
  let exactTerm: string | undefined;
  let strongsTerm: string | undefined;

  // Explicit prefixes: lemma:..., exact:..., strongs:...
  working = working.replace(/\blemma:(\S+)/gi, (_, val: string) => {
    lemmaTerm = val;
    interpretedBadges.push(`Lemma: ${val}`);
    return ' ';
  });
  working = working.replace(/\bexact:(\S+)/gi, (_, val: string) => {
    exactTerm = val;
    interpretedBadges.push(`Exact: ${val}`);
    return ' ';
  });
  working = working.replace(/\b([GH])0*(\d+)\b/gi, (_, p: string, num: string) => {
    strongsTerm = `${p.toUpperCase()}${parseInt(num, 10)}`;
    interpretedBadges.push(`Strong's: ${strongsTerm}`);
    return ' ';
  });

  // Extract quoted exact phrase
  const quoteMatch = working.match(/"([^"]+)"/);
  if (quoteMatch) {
    exactTerm = quoteMatch[1];
    interpretedBadges.push(`Exact: "${exactTerm}"`);
    working = working.replace(quoteMatch[0], ' ');
  }

  // If mode is explicitly 'lemma' or 'exact', treat remaining input directly
  if (mode === 'lemma' && working.trim()) {
    lemmaTerm = working.trim();
    interpretedBadges.push(`Lemma: ${lemmaTerm}`);
    working = '';
  } else if (mode === 'exact' && working.trim()) {
    exactTerm = working.trim();
    interpretedBadges.push(`Exact Form: ${exactTerm}`);
    working = '';
  }

  // Parse natural-language grammar phrases when in 'smart' or 'morph' mode
  if (mode === 'smart' || mode === 'morph') {
    for (const rule of GRAMMAR_PHRASE_RULES) {
      if (rule.label && rule.re.test(working)) {
        rule.apply(morphFilter);
        interpretedBadges.push(rule.label);
        working = working.replace(rule.re, ' ');
      }
    }

    // Match 3-char PGN shorthand like 3ms, 1cs, 2fp, 3mp
    working = working.replace(/\b([123])([mfc])([spd])\b/gi, (_, p: string, g: string, n: string) => {
      morphFilter.person = p === '1' ? '1st' : p === '2' ? '2nd' : '3rd';
      morphFilter.gender =
        g.toLowerCase() === 'm' ? 'Masculine' : g.toLowerCase() === 'f' ? 'Feminine' : 'Common';
      morphFilter.number =
        n.toLowerCase() === 's' ? 'Singular' : n.toLowerCase() === 'p' ? 'Plural' : 'Dual';
      interpretedBadges.push(`${p}${g.toLowerCase()}${n.toLowerCase()}`);
      return ' ';
    });
  }

  const remainingTokens = working.split(/\s+/).filter(Boolean);
  const freeTerms: string[] = [];

  for (const tok of remainingTokens) {
    if (mode === 'smart' || mode === 'morph') {
      const codeLabel = tryParseMorphCodeToken(tok, morphFilter);
      if (codeLabel) {
        interpretedBadges.push(codeLabel);
        continue;
      }
      const lower = tok.toLowerCase().replace(/[,;]+$/, '');
      if (lower === 'person' || lower === 'tense' || lower === 'voice' || lower === 'mood' || lower === 'case' || lower === 'stem') {
        continue;
      }
      const rule = SINGLE_WORD_GRAMMAR[lower];
      if (rule) {
        rule.apply(morphFilter);
        interpretedBadges.push(rule.label);
        continue;
      }
    }
    freeTerms.push(tok);
  }

  // Add builder badges that weren't in text
  const hasMorphConstraints = Boolean(
    morphFilter.pos ||
      morphFilter.tense ||
      morphFilter.voice ||
      morphFilter.mood ||
      morphFilter.case ||
      morphFilter.stem ||
      morphFilter.conjugation ||
      morphFilter.state ||
      morphFilter.hasSuffix ||
      morphFilter.person ||
      morphFilter.number ||
      morphFilter.gender ||
      morphFilter.rawCode
  );

  return {
    raw: rawQuery,
    lemmaTerm,
    exactTerm,
    strongsTerm,
    freeTerms,
    morphFilter,
    hasMorphConstraints,
    interpretedBadges: Array.from(new Set(interpretedBadges)),
  };
}

function tokenMatchesMorph(token: WordToken, f: MorphFilter, language: LanguageKey): boolean {
  const m = token.morph;
  if (!m) return false;

  if (f.rawCode) {
    if (!m.raw.toLowerCase().includes(f.rawCode)) return false;
  }
  if (f.pos) {
    if (f.pos === 'Pronoun') {
      if (!m.pos.toLowerCase().includes('pronoun')) return false;
    } else if (f.pos === 'Noun') {
      if (!m.pos.toLowerCase().includes('noun')) return false;
    } else if (f.pos === 'Adjective') {
      if (!m.pos.toLowerCase().includes('adjective')) return false;
    } else if (m.pos.toLowerCase() !== f.pos.toLowerCase()) {
      return false;
    }
  }

  if (language === 'greek') {
    if (f.tense && m.tense?.toLowerCase() !== f.tense.toLowerCase()) return false;
    if (f.voice) {
      const mv = m.voice?.toLowerCase() ?? '';
      const fv = f.voice.toLowerCase();
      if (fv === 'middle/passive') {
        if (!mv.includes('middle') && !mv.includes('passive')) return false;
      } else if (mv !== fv && mv !== 'middle/passive') {
        return false;
      }
    }
    if (f.mood && m.mood?.toLowerCase() !== f.mood.toLowerCase()) return false;
    if (f.case && m.case?.toLowerCase() !== f.case.toLowerCase()) return false;
  } else if (language === 'hebrew') {
    if (f.stem && m.stem?.toLowerCase() !== f.stem.toLowerCase()) return false;
    if (f.conjugation) {
      const fc = f.conjugation.toLowerCase();
      const mc = m.conjugation?.toLowerCase() ?? '';
      if (fc === 'perfect') {
        if (!mc.startsWith('perfect')) return false;
      } else if (fc === 'imperfect') {
        if (!mc.startsWith('imperfect')) return false;
      } else if (fc === 'participle') {
        if (!mc.includes('participle')) return false;
      } else if (fc === 'infinitive') {
        if (!mc.includes('infinitive')) return false;
      } else if (!mc.includes(fc)) {
        return false;
      }
    }
    if (f.state && m.state?.toLowerCase() !== f.state.toLowerCase()) return false;
    if (f.hasSuffix && !m.suffix) return false;
  }

  if (f.person && m.person?.toLowerCase() !== f.person.toLowerCase()) return false;
  if (f.number && m.number?.toLowerCase() !== f.number.toLowerCase()) return false;
  if (f.gender) {
    const fg = f.gender.toLowerCase();
    const mg = m.gender?.toLowerCase() ?? '';
    if (mg !== fg && !(fg === 'common' && mg === 'both')) return false;
  }

  return true;
}

function normLatin(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ʾʿ']/g, '')
    .toLowerCase()
    .trim();
}

function isGreekScript(s: string): boolean {
  return /[\u0370-\u03FF\u1F00-\u1FFF]/.test(s);
}

function isHebrewScript(s: string): boolean {
  return /[\u0590-\u05FF]/.test(s);
}

export async function runInstantSearch(options: {
  versionId: string;
  query: string;
  mode: SearchMode;
  builderMorph?: MorphFilter;
  bookIdFilter?: number | null;
  exactDiacritics?: boolean;
  maxResults?: number;
}): Promise<SearchResultBundle> {
  const t0 = performance.now();
  const {
    versionId,
    query,
    mode,
    builderMorph,
    bookIdFilter = null,
    exactDiacritics = false,
    maxResults = 250,
  } = options;

  const version = VERSION_BY_ID.get(versionId);
  const language: LanguageKey = version?.language ?? 'greek';
  const totalVersionBooks =
    version?.testaments.length === 2 ? 66 : version?.testaments.includes('NT') ? 27 : 39;

  const parsed = parseSearchQuery(query, mode, builderMorph);
  const isEmptyQuery =
    !parsed.lemmaTerm &&
    !parsed.exactTerm &&
    !parsed.strongsTerm &&
    parsed.freeTerms.length === 0 &&
    !parsed.hasMorphConstraints;

  // Gather verses from cached books AND cached chapters (handles both self-hosted book-granular & remote chapter-granular!)
  const versesByBook: Array<{ bookId: number; verses: VerseData[] }> = [];
  const bookRecs = await getAllCachedBookRecordsForVersion(versionId);
  if (bookRecs.length > 0) {
    bookRecs.sort((a, b) => a.bookId - b.bookId);
    for (const rec of bookRecs) {
      if (bookIdFilter && rec.bookId !== bookIdFilter) continue;
      const allVs: VerseData[] = [];
      const chNums = Object.keys(rec.chapters)
        .map(Number)
        .sort((a, b) => a - b);
      for (const ch of chNums) {
        allVs.push(...rec.chapters[ch]);
      }
      versesByBook.push({ bookId: rec.bookId, verses: allVs });
    }
  } else {
    const chRecs = await getCachedChaptersForVersion(versionId);
    const grouped = new Map<number, VerseData[]>();
    for (const r of chRecs) {
      if (bookIdFilter && r.bookId !== bookIdFilter) continue;
      const list = grouped.get(r.bookId) ?? [];
      list.push(...r.verses);
      grouped.set(r.bookId, list);
    }
    for (const [bid, vs] of Array.from(grouped.entries()).sort((a, b) => a[0] - b[0])) {
      versesByBook.push({ bookId: bid, verses: vs });
    }
  }

  if (isEmptyQuery) {
    return {
      parsed,
      hits: [],
      totalHits: 0,
      bookCounts: [],
      searchedBooksCount: versesByBook.length,
      totalVersionBooks,
      durationMs: performance.now() - t0,
      matchedLexiconGlossCount: 0,
    };
  }

  // If searching Greek/Hebrew with English free terms, resolve lexicon glosses!
  let glossStrongs = new Set<string>();
  let glossLemmas = new Set<string>();
  let matchedLexiconGlossCount = 0;

  if ((language === 'greek' || language === 'hebrew') && parsed.freeTerms.length > 0) {
    const asciiTerms = parsed.freeTerms.filter((t) => !isGreekScript(t) && !isHebrewScript(t));
    if (asciiTerms.length > 0) {
      const lexRes = findLexiconMatchesByGloss(asciiTerms.join(' '), language);
      glossStrongs = lexRes.strongsSet;
      glossLemmas = lexRes.lemmaBareSet;
      matchedLexiconGlossCount = lexRes.matchedEntries.length;
    }
  }

  // Resolve Strong's -> lemmaBares (so searching "G25" works on MorphGNT SBLGNT too!)
  const strongsResolvedLemmas = parsed.strongsTerm
    ? resolveStrongsToLemmaBares(parsed.strongsTerm)
    : new Set<string>();

  // Pre-normalize terms for tight inner loop
  const lemmaBareTarget = parsed.lemmaTerm
    ? language === 'greek'
      ? normalizeGreek(parsed.lemmaTerm)
      : language === 'hebrew'
      ? normalizeHebrew(parsed.lemmaTerm)
      : parsed.lemmaTerm.toLowerCase()
    : undefined;
  const lemmaResolvedStrongs = lemmaBareTarget
    ? resolveLemmaBareToStrongs(lemmaBareTarget)
    : new Set<string>();
  const lemmaLatinTarget = parsed.lemmaTerm ? normLatin(parsed.lemmaTerm) : undefined;

  const exactBareTarget = parsed.exactTerm
    ? language === 'greek'
      ? normalizeGreek(parsed.exactTerm)
      : language === 'hebrew'
      ? normalizeHebrew(parsed.exactTerm)
      : parsed.exactTerm.toLowerCase()
    : undefined;

  const freePrepared = parsed.freeTerms.map((t) => {
    const greekBare = normalizeGreek(t);
    const hebrewBare = normalizeHebrew(t);
    const isGreek = isGreekScript(t);
    const isHebrew = isHebrewScript(t);
    const resolvedStrongs = isHebrew
      ? resolveLemmaBareToStrongs(hebrewBare)
      : isGreek
      ? resolveLemmaBareToStrongs(greekBare)
      : new Set<string>();
    return {
      raw: t,
      lower: t.toLowerCase(),
      latin: normLatin(t),
      greekBare,
      hebrewBare,
      isGreek,
      isHebrew,
      resolvedStrongs,
    };
  });

  const hits: SearchHit[] = [];
  let totalHits = 0;
  const bookCountMap = new Map<number, number>();

  for (const { bookId, verses } of versesByBook) {
    for (const verse of verses) {
      // English full-text search path
      if (language === 'english') {
        const vLower = verse.text.toLowerCase();
        const terms = parsed.exactTerm
          ? [parsed.exactTerm.toLowerCase()]
          : parsed.freeTerms.map((t) => t.toLowerCase());
        if (terms.length === 0) continue;
        const ok = terms.every((t) => vLower.includes(t));
        if (!ok) continue;

        const matchedIndices: number[] = [];
        for (const tok of verse.tokens) {
          if (terms.some((t) => tok.bare.includes(t) || tok.surface.toLowerCase().includes(t))) {
            matchedIndices.push(tok.index);
          }
        }
        totalHits++;
        bookCountMap.set(bookId, (bookCountMap.get(bookId) ?? 0) + 1);
        if (hits.length < maxResults) {
          hits.push({
            versionId,
            bookId,
            chapter: verse.chapter,
            verse: verse.verse,
            verseText: verse.text,
            tokens: verse.tokens.map((t) => ({
              surface: t.surface,
              trailingJoiner: t.trailingJoiner,
            })),
            matchedTokenIndices: matchedIndices,
            matchedToken: verse.tokens[matchedIndices[0]],
            language,
          });
        }
        continue;
      }

      // Greek / Hebrew token-level morphology + lemma + exact + translit + gloss search!
      const matchedIndices: number[] = [];
      for (const tok of verse.tokens) {
        let match = true;

        if (parsed.strongsTerm) {
          const direct = tok.strongs === parsed.strongsTerm;
          const viaLex = strongsResolvedLemmas.size > 0 && strongsResolvedLemmas.has(tok.lemmaBare);
          if (!direct && !viaLex) {
            match = false;
          }
        }

        if (match && parsed.hasMorphConstraints) {
          if (!tokenMatchesMorph(tok, parsed.morphFilter, language)) {
            match = false;
          }
        }

        if (match && parsed.lemmaTerm) {
          if (exactDiacritics) {
            if (
              tok.lemma !== parsed.lemmaTerm &&
              tok.strongs !== parsed.lemmaTerm.toUpperCase() &&
              !(tok.strongs && lemmaResolvedStrongs.has(tok.strongs))
            ) {
              match = false;
            }
          } else {
            const byBare = Boolean(lemmaBareTarget && tok.lemmaBare === lemmaBareTarget);
            const byStrongs =
              tok.strongs?.toLowerCase() === parsed.lemmaTerm.toLowerCase() ||
              Boolean(tok.strongs && lemmaResolvedStrongs.has(tok.strongs));
            const byTranslit = Boolean(
              lemmaLatinTarget &&
                tok.translit &&
                normLatin(tok.translit).startsWith(lemmaLatinTarget)
            );
            if (!byBare && !byStrongs && !byTranslit) match = false;
          }
        }

        if (match && parsed.exactTerm) {
          if (exactDiacritics) {
            if (tok.normalized !== parsed.exactTerm && tok.surface !== parsed.exactTerm) {
              match = false;
            }
          } else {
            if (tok.bare !== exactBareTarget) match = false;
          }
        }

        if (match && freePrepared.length > 0) {
          for (const ft of freePrepared) {
            let termHit = false;
            if (ft.isGreek) {
              termHit = exactDiacritics
                ? tok.normalized === ft.raw || tok.lemma === ft.raw
                : tok.bare === ft.greekBare ||
                  tok.lemmaBare === ft.greekBare ||
                  tok.bare.startsWith(ft.greekBare) ||
                  tok.lemmaBare.startsWith(ft.greekBare);
            } else if (ft.isHebrew) {
              termHit = exactDiacritics
                ? tok.normalized.includes(ft.raw) ||
                  Boolean(tok.strongs && ft.resolvedStrongs.has(tok.strongs))
                : tok.bare.includes(ft.hebrewBare) ||
                  tok.lemmaBare.includes(ft.hebrewBare) ||
                  Boolean(tok.strongs && ft.resolvedStrongs.has(tok.strongs));
            } else {
              // Latin transliteration OR resolved lexicon gloss match
              const tr = tok.translit ? normLatin(tok.translit) : '';
              if (tr && (tr === ft.latin || tr.includes(ft.latin))) {
                termHit = true;
              } else if (
                (tok.strongs && glossStrongs.has(tok.strongs)) ||
                (tok.lemmaBare && glossLemmas.has(tok.lemmaBare))
              ) {
                termHit = true;
              }
            }
            if (!termHit) {
              match = false;
              break;
            }
          }
        }

        if (match) {
          matchedIndices.push(tok.index);
        }
      }

      if (matchedIndices.length > 0) {
        totalHits++;
        bookCountMap.set(bookId, (bookCountMap.get(bookId) ?? 0) + 1);
        if (hits.length < maxResults) {
          hits.push({
            versionId,
            bookId,
            chapter: verse.chapter,
            verse: verse.verse,
            verseText: verse.text,
            tokens: verse.tokens.map((t) => ({
              surface: t.surface,
              trailingJoiner: t.trailingJoiner,
            })),
            matchedTokenIndices: matchedIndices,
            matchedToken: verse.tokens[matchedIndices[0]],
            language,
          });
        }
      }
    }
  }

  const bookCounts = Array.from(bookCountMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bookId, count]) => ({
      bookId,
      bookName: BOOK_BY_ID.get(bookId)?.shortName ?? `Book ${bookId}`,
      count,
    }));

  return {
    parsed,
    hits,
    totalHits,
    bookCounts,
    searchedBooksCount: versesByBook.length,
    totalVersionBooks,
    durationMs: performance.now() - t0,
    matchedLexiconGlossCount,
  };
}
