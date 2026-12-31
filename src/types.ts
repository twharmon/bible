export type LanguageKey = 'greek' | 'hebrew' | 'english';
export type Testament = 'OT' | 'NT';
export type WordAction = 'info' | 'none';
export type ColorMode = 'auto' | 'light' | 'dark';

export interface BookMeta {
  id: number; // 1..66
  testament: Testament;
  name: string;
  usfm: string; // e.g., GEN, LUK
  shortName: string;
  aliases: string[];
  chapters: number;
  morphgntFile?: string; // NT only
  sblgntAppFile?: string; // NT only
  tischendorfFile?: string; // NT only
  byzantineFile?: string; // NT only
  morphhbFile?: string; // OT only
}

export interface VersionInfo {
  id: string;
  name: string;
  shortName: string;
  language: LanguageKey;
  testaments: Testament[];
  direction: 'ltr' | 'rtl';
  hasMorphology: boolean;
  sourceType: 'morphgnt' | 'tischendorf' | 'srgnt' | 'byzantine' | 'oshb' | 'helloao';
  helloAoId?: string;
  description: string;
  license: string;
  granularity: 'book' | 'chapter' | 'testament';
}

export interface LexiconInfo {
  id: string;
  name: string;
  shortName: string;
  language: 'greek' | 'hebrew';
  description: string;
  license: string;
  estimatedSize: string;
  defaultAutoDownload?: boolean;
}

export interface CommentaryInfo {
  id: string;
  name: string;
  shortName: string;
  testaments: Testament[];
  description: string;
  license: string;
}

export interface ParsedMorph {
  raw: string;
  pos: string; // Verb, Noun, Adjective, Pronoun, Article, Preposition, Conjunction, Adverb, Particle, Interjection
  // Greek grammatical fields
  tense?: string; // Present, Imperfect, Future, Aorist, Perfect, Pluperfect
  voice?: string; // Active, Middle, Passive, Middle/Passive
  mood?: string; // Indicative, Subjunctive, Optative, Imperative, Infinitive, Participle
  case?: string; // Nominative, Genitive, Dative, Accusative, Vocative
  // Hebrew / Aramaic grammatical fields
  lang?: 'Hebrew' | 'Aramaic';
  stem?: string; // Qal, Niphal, Piel, Pual, Hiphil, Hophal, Hithpael, etc.
  conjugation?: string; // Perfect (Qatal), Imperfect (Yiqtol), Wayyiqtol, Weqatal, Imperative, Jussive, Cohortative, Participle Active, Participle Passive, Infinitive Construct, Infinitive Absolute
  state?: string; // Absolute, Construct, Determined
  prefixes?: string[]; // e.g., ["Conjunction (וְ)", "Preposition (בְּ)"]
  suffix?: string; // e.g., "3ms Pronominal Suffix"
  // Shared
  person?: string; // 1st, 2nd, 3rd
  number?: string; // Singular, Plural, Dual
  gender?: string; // Masculine, Feminine, Neuter, Common, Both
  degree?: string; // Comparative, Superlative
  summary: string; // Human-readable full parsing
  shortSummary: string; // Compact badge parsing
  tags: string[]; // Lowercase searchable grammatical tokens
}

export interface WordToken {
  index: number; // 0-based within verse
  surface: string; // Display text (with punctuation / vowel points)
  normalized: string; // Clean word form (accented / pointed, no punctuation)
  bare: string; // Stripped of diacritics/vowels/cantillation, lowercase (for instant search)
  lemma: string; // Lexical form (Unicode Greek or Hebrew/Strong's)
  lemmaBare: string; // Diacritic-stripped lowercase lemma
  strongs?: string; // e.g., "G25", "H7225"
  strongsSub?: string; // e.g., "H7225", "a"/"b" disambiguator
  morphCode?: string; // Original tag code (e.g., "V- 3AAI-S--", "HVqw3ms", "V-AAI-3S")
  morph?: ParsedMorph;
  translit?: string;
  gloss?: string; // Optional inline gloss
  language: LanguageKey;
  // Hebrew specific
  hebrewParts?: string[]; // Morpheme parts split by /
  prefixLemmas?: string[]; // e.g., ['c', 'b']
  isKetiv?: boolean;
  qereSurface?: string;
  qereMorphCode?: string;
  // Punctuation / trailing joiner (e.g. Hebrew maqqef)
  trailingJoiner?: string;
}

export interface VerseHeading {
  text: string;
  level?: number;
}

export interface VerseFootnote {
  id: number | string;
  caller?: string;
  text: string;
}

export interface VerseData {
  bookId: number;
  chapter: number;
  verse: number;
  text: string; // Full plain text of verse
  tokens: WordToken[];
  heading?: string;
  isPoetry?: boolean;
  poetryLines?: { text: string; indent: number }[];
  footnotes?: VerseFootnote[];
}

export interface ChapterData {
  versionId: string;
  bookId: number;
  chapter: number;
  verses: VerseData[];
}

export interface LexiconEntry {
  lexiconId: string;
  key: string; // Unique key inside lexicon
  strongs?: string; // Normalized e.g. G25 or H430
  strongsExtended?: string; // e.g. H0430G
  lemma: string;
  lemmaBare: string;
  translit?: string;
  pronunciation?: string;
  pos?: string;
  gloss: string; // Short gloss
  definition: string; // Full formatted definition (safe structured text / lightweight sanitized HTML)
  derivation?: string;
  kjvUsage?: string;
  occurrences?: number;
  language: 'greek' | 'hebrew';
}

export interface LexiconMeta {
  lexiconId: string;
  downloadedAt: number;
  entryCount: number;
  byteSize: number;
}

export interface ApparatusVariant {
  marker?: string; // "+", "–", or empty for substitution
  text: string;
  witnesses: string[];
}

export interface ApparatusNote {
  source: 'sblgnt' | 'masoretic-qk' | 'byz-na28' | 'tischendorf-spurious';
  sourceLabel: string;
  bookId: number;
  chapter: number;
  verse: number;
  reading: string; // Main text reading (or Ketiv)
  readingWitnesses: string[];
  variants: ApparatusVariant[];
  rawNote: string;
  explanation?: string;
}

export interface CommentaryEntry {
  commentaryId: string;
  commentaryName: string;
  bookId: number;
  chapter: number;
  verse: number; // 0 for chapter intro
  paragraphs: string[];
}

export interface LanguageSettings {
  defaultVersion: string;
  onHover: WordAction;
  onClick: WordAction;
  fontSize: number; // px
  lineHeight: number;
  showVerseNumbers: boolean;
  showTransliteration: boolean;
  showStrongs: boolean;
  showReferenceVerseInInfo: boolean;
  referenceVersionId: string;
  enabledLexicons: string[]; // Ordered by preference (first provides top gloss)
  showApparatusInInfo: boolean;
  showApparatusBadges: boolean;
  showCommentaryInInfo: boolean;
  enabledCommentaries: string[];
  // Hebrew specific
  showCantillation?: boolean;
  showVowels?: boolean;
  highlightMorphemePrefixes?: boolean;
}

export interface AppSettings {
  colorMode: ColorMode;
  themeId: string;
  parallelEnabled: boolean;
  parallelVersionId: string;
  inspectorOpen: boolean;
  languages: Record<LanguageKey, LanguageSettings>;
}

export interface SelectedWordContext {
  bookId: number;
  chapter: number;
  verse: number;
  versionId: string;
  language: LanguageKey;
  token?: WordToken;
  verseText: string;
  pinned: boolean;
}

export interface SearchHit {
  versionId: string;
  bookId: number;
  chapter: number;
  verse: number;
  verseText: string;
  tokens: Array<{ surface: string; trailingJoiner?: string }>;
  matchedTokenIndices: number[];
  matchedToken?: WordToken;
  language: LanguageKey;
}
