import type { AppSettings } from '../types';

const SETTINGS_STORAGE_KEY = 'logos-dabar-settings-v1';
const NAV_STORAGE_KEY = 'logos-dabar-nav-v1';

export const DEFAULT_SETTINGS: AppSettings = {
  colorMode: 'auto',
  themeId: 'parchment',
  parallelEnabled: false,
  parallelVersionId: 'BSB',
  inspectorOpen: true,
  languages: {
    greek: {
      defaultVersion: 'SBLGNT',
      onHover: 'info',
      onClick: 'info',
      fontSize: 23,
      lineHeight: 1.9,
      showVerseNumbers: true,
      showTransliteration: true,
      showStrongs: true,
      showReferenceVerseInInfo: true,
      referenceVersionId: 'BSB',
      enabledLexicons: ['dodson', 'tbesg', 'abbott-smith', 'strongs-grk'],
      showApparatusInInfo: true,
      showApparatusBadges: true,
      showCommentaryInInfo: true,
      enabledCommentaries: ['tyndale', 'barnes', 'matthew-henry'],
    },
    hebrew: {
      defaultVersion: 'OSHB',
      onHover: 'info',
      onClick: 'info',
      fontSize: 28,
      lineHeight: 2.15,
      showVerseNumbers: true,
      showTransliteration: true,
      showStrongs: true,
      showReferenceVerseInInfo: true,
      referenceVersionId: 'BSB',
      enabledLexicons: ['tbesh', 'bdb', 'strongs-heb'],
      showApparatusInInfo: true,
      showApparatusBadges: true,
      showCommentaryInInfo: true,
      enabledCommentaries: ['tyndale', 'keil-delitzsch', 'matthew-henry'],
      showCantillation: true,
      showVowels: true,
      highlightMorphemePrefixes: false,
    },
    english: {
      defaultVersion: 'BSB',
      onHover: 'info',
      onClick: 'info',
      fontSize: 19,
      lineHeight: 1.85,
      showVerseNumbers: true,
      showTransliteration: false,
      showStrongs: false,
      showReferenceVerseInInfo: true,
      referenceVersionId: 'eng_ylt',
      enabledLexicons: [],
      showApparatusInInfo: true,
      showApparatusBadges: true,
      showCommentaryInInfo: true,
      enabledCommentaries: ['tyndale', 'jamieson-fausset-brown'],
    },
  },
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      languages: {
        greek: { ...DEFAULT_SETTINGS.languages.greek, ...parsed.languages?.greek },
        hebrew: { ...DEFAULT_SETTINGS.languages.hebrew, ...parsed.languages?.hebrew },
        english: { ...DEFAULT_SETTINGS.languages.english, ...parsed.languages?.english },
      },
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export interface NavState {
  versionId: string;
  bookId: number;
  chapter: number;
  verse?: number;
}

export const DEFAULT_NAV: NavState = {
  versionId: 'SBLGNT',
  bookId: 42, // Luke
  chapter: 2, // Luke 2!
};

export function loadNavState(): NavState {
  try {
    const raw = localStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NAV };
    const parsed = JSON.parse(raw) as Partial<NavState>;
    if (parsed.versionId && parsed.bookId && parsed.chapter) {
      return {
        versionId: parsed.versionId,
        bookId: parsed.bookId,
        chapter: parsed.chapter,
      };
    }
    return { ...DEFAULT_NAV };
  } catch {
    return { ...DEFAULT_NAV };
  }
}

export function saveNavState(nav: NavState): void {
  try {
    localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(nav));
  } catch {
    // ignore
  }
}
