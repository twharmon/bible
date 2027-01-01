import type { ColorMode } from '../types';

export interface ThemePalette {
  bg: string;
  bgElevated: string;
  bgSurface: string;
  bgSubtle: string;
  text: string;
  textMuted: string;
  textFaint: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  accent2: string;
  accent2Soft: string;
  hoverWord: string;
  pinnedWord: string;
  pinnedRing: string;
  searchHit: string;
  verseNum: string;
}

export interface ColorTheme {
  id: string;
  name: string;
  subtitle: string;
  light: ThemePalette;
  dark: ThemePalette;
}

export const COLOR_THEMES: ColorTheme[] = [
  {
    id: 'oxford',
    name: 'Oxford Ivory',
    subtitle: 'Crisp critical edition & sapphire ink',
    light: {
      bg: '#f8f9fb',
      bgElevated: '#eff2f6',
      bgSurface: '#ffffff',
      bgSubtle: '#e5eaf1',
      text: '#131b26',
      textMuted: '#4b5869',
      textFaint: '#7f8c9e',
      border: '#dce2eb',
      borderStrong: '#bfc9d7',
      accent: '#1d4ed8',
      accentSoft: 'rgba(29, 78, 216, 0.10)',
      accentText: '#ffffff',
      accent2: '#9a6b20',
      accent2Soft: 'rgba(154, 107, 32, 0.13)',
      hoverWord: 'rgba(29, 78, 216, 0.12)',
      pinnedWord: 'rgba(29, 78, 216, 0.18)',
      pinnedRing: '#1d4ed8',
      searchHit: 'rgba(154, 107, 32, 0.28)',
      verseNum: '#2a58b8',
    },
    dark: {
      bg: '#0e131b',
      bgElevated: '#151c27',
      bgSurface: '#1a2331',
      bgSubtle: '#222e40',
      text: '#e6edf7',
      textMuted: '#9db0c8',
      textFaint: '#6b7e96',
      border: '#253245',
      borderStrong: '#384b66',
      accent: '#6aa4ff',
      accentSoft: 'rgba(106, 164, 255, 0.16)',
      accentText: '#0a1220',
      accent2: '#e2b55a',
      accent2Soft: 'rgba(226, 181, 90, 0.15)',
      hoverWord: 'rgba(106, 164, 255, 0.16)',
      pinnedWord: 'rgba(106, 164, 255, 0.24)',
      pinnedRing: '#6aa4ff',
      searchHit: 'rgba(226, 181, 90, 0.30)',
      verseNum: '#7eb2ff',
    },
  },
  {
    id: 'parchment',
    name: 'Parchment & Ink',
    subtitle: 'Archival vellum & crimson rubrication',
    light: {
      bg: '#faf6ee',
      bgElevated: '#f3ede0',
      bgSurface: '#fffdf9',
      bgSubtle: '#ebe3d3',
      text: '#1f1b16',
      textMuted: '#5c5347',
      textFaint: '#8c8172',
      border: '#e2d9c8',
      borderStrong: '#c9bda7',
      accent: '#8b2e2e',
      accentSoft: 'rgba(139, 46, 46, 0.11)',
      accentText: '#ffffff',
      accent2: '#a0722a',
      accent2Soft: 'rgba(160, 114, 42, 0.14)',
      hoverWord: 'rgba(160, 114, 42, 0.16)',
      pinnedWord: 'rgba(139, 46, 46, 0.16)',
      pinnedRing: '#8b2e2e',
      searchHit: 'rgba(160, 114, 42, 0.30)',
      verseNum: '#9c6c28',
    },
    dark: {
      bg: '#161412',
      bgElevated: '#1f1c19',
      bgSurface: '#24201c',
      bgSubtle: '#2e2924',
      text: '#efe8dc',
      textMuted: '#b6aa99',
      textFaint: '#827768',
      border: '#322c26',
      borderStrong: '#473f36',
      accent: '#d97668',
      accentSoft: 'rgba(217, 118, 104, 0.16)',
      accentText: '#1a1110',
      accent2: '#d8aa5b',
      accent2Soft: 'rgba(216, 170, 91, 0.16)',
      hoverWord: 'rgba(216, 170, 91, 0.18)',
      pinnedWord: 'rgba(217, 118, 104, 0.22)',
      pinnedRing: '#d97668',
      searchHit: 'rgba(216, 170, 91, 0.32)',
      verseNum: '#d8aa5b',
    },
  },
  {
    id: 'alexandria',
    name: 'Alexandria Sage',
    subtitle: 'Botanical linen & olive emerald',
    light: {
      bg: '#f5f7f3',
      bgElevated: '#ebf0e7',
      bgSurface: '#fcfdfb',
      bgSubtle: '#dfe7d9',
      text: '#19211b',
      textMuted: '#4b5b4f',
      textFaint: '#788a7c',
      border: '#d6dfd0',
      borderStrong: '#b8c7af',
      accent: '#23684a',
      accentSoft: 'rgba(35, 104, 74, 0.12)',
      accentText: '#ffffff',
      accent2: '#9a6827',
      accent2Soft: 'rgba(154, 104, 39, 0.13)',
      hoverWord: 'rgba(35, 104, 74, 0.13)',
      pinnedWord: 'rgba(35, 104, 74, 0.20)',
      pinnedRing: '#23684a',
      searchHit: 'rgba(154, 104, 39, 0.28)',
      verseNum: '#2d7655',
    },
    dark: {
      bg: '#111714',
      bgElevated: '#18211c',
      bgSurface: '#1d2822',
      bgSubtle: '#26342c',
      text: '#e6efe9',
      textMuted: '#9db4a5',
      textFaint: '#6b8373',
      border: '#28382f',
      borderStrong: '#3b5245',
      accent: '#5ec492',
      accentSoft: 'rgba(94, 196, 146, 0.16)',
      accentText: '#0b1812',
      accent2: '#dfb05f',
      accent2Soft: 'rgba(223, 176, 95, 0.16)',
      hoverWord: 'rgba(94, 196, 146, 0.16)',
      pinnedWord: 'rgba(94, 196, 146, 0.24)',
      pinnedRing: '#5ec492',
      searchHit: 'rgba(223, 176, 95, 0.30)',
      verseNum: '#68cb9a',
    },
  },
  {
    id: 'codex',
    name: 'Sepia Codex',
    subtitle: 'Warm aged manuscript & terracotta',
    light: {
      bg: '#f5ecdb',
      bgElevated: '#ecdfc7',
      bgSurface: '#fbf5e9',
      bgSubtle: '#e2d2b5',
      text: '#291e14',
      textMuted: '#634f3c',
      textFaint: '#917a63',
      border: '#dac8a9',
      borderStrong: '#c0aa85',
      accent: '#9c4321',
      accentSoft: 'rgba(156, 67, 33, 0.13)',
      accentText: '#ffffff',
      accent2: '#7a5c1e',
      accent2Soft: 'rgba(122, 92, 30, 0.14)',
      hoverWord: 'rgba(156, 67, 33, 0.14)',
      pinnedWord: 'rgba(156, 67, 33, 0.21)',
      pinnedRing: '#9c4321',
      searchHit: 'rgba(181, 128, 35, 0.30)',
      verseNum: '#9c4321',
    },
    dark: {
      bg: '#1c1612',
      bgElevated: '#261e18',
      bgSurface: '#2d231c',
      bgSubtle: '#382c23',
      text: '#f2e5d3',
      textMuted: '#bda890',
      textFaint: '#8a7560',
      border: '#3d3026',
      borderStrong: '#554335',
      accent: '#e3875b',
      accentSoft: 'rgba(227, 135, 91, 0.18)',
      accentText: '#1e120c',
      accent2: '#e0b768',
      accent2Soft: 'rgba(224, 183, 104, 0.17)',
      hoverWord: 'rgba(227, 135, 91, 0.18)',
      pinnedWord: 'rgba(227, 135, 91, 0.26)',
      pinnedRing: '#e3875b',
      searchHit: 'rgba(224, 183, 104, 0.32)',
      verseNum: '#e3966d',
    },
  },
  {
    id: 'nord',
    name: 'Nordic Frost',
    subtitle: 'Calm arctic snow & polar night',
    light: {
      bg: '#f2f5f9',
      bgElevated: '#e5ebf2',
      bgSurface: '#fbfcfe',
      bgSubtle: '#d8e1ec',
      text: '#242b38',
      textMuted: '#4c566a',
      textFaint: '#7b879e',
      border: '#d3dce8',
      borderStrong: '#b5c3d6',
      accent: '#3e6d9c',
      accentSoft: 'rgba(62, 109, 156, 0.13)',
      accentText: '#ffffff',
      accent2: '#b06d42',
      accent2Soft: 'rgba(176, 109, 66, 0.14)',
      hoverWord: 'rgba(62, 109, 156, 0.14)',
      pinnedWord: 'rgba(62, 109, 156, 0.21)',
      pinnedRing: '#3e6d9c',
      searchHit: 'rgba(176, 109, 66, 0.28)',
      verseNum: '#3e6d9c',
    },
    dark: {
      bg: '#242933',
      bgElevated: '#2e3440',
      bgSurface: '#343b49',
      bgSubtle: '#3b4252',
      text: '#eceff4',
      textMuted: '#b8c3d4',
      textFaint: '#818fa6',
      border: '#404859',
      borderStrong: '#4c566a',
      accent: '#88c0d0',
      accentSoft: 'rgba(136, 192, 208, 0.16)',
      accentText: '#1a222b',
      accent2: '#ebcb8b',
      accent2Soft: 'rgba(235, 203, 139, 0.16)',
      hoverWord: 'rgba(136, 192, 208, 0.16)',
      pinnedWord: 'rgba(136, 192, 208, 0.24)',
      pinnedRing: '#88c0d0',
      searchHit: 'rgba(235, 203, 139, 0.30)',
      verseNum: '#88c0d0',
    },
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    subtitle: 'Latte pastel daylight & Mocha velvet dark',
    light: {
      bg: '#eff1f5',
      bgElevated: '#e6e9ef',
      bgSurface: '#fafbfe',
      bgSubtle: '#dce0e8',
      text: '#4c4f69',
      textMuted: '#6c6f85',
      textFaint: '#8c8fa1',
      border: '#ccd0da',
      borderStrong: '#bcc0cc',
      accent: '#8839ef',
      accentSoft: 'rgba(136, 57, 239, 0.11)',
      accentText: '#ffffff',
      accent2: '#df8e1d',
      accent2Soft: 'rgba(223, 142, 29, 0.14)',
      hoverWord: 'rgba(136, 57, 239, 0.12)',
      pinnedWord: 'rgba(136, 57, 239, 0.19)',
      pinnedRing: '#8839ef',
      searchHit: 'rgba(223, 142, 29, 0.28)',
      verseNum: '#7287fd',
    },
    dark: {
      bg: '#181825',
      bgElevated: '#1e1e2e',
      bgSurface: '#242437',
      bgSubtle: '#313244',
      text: '#cdd6f4',
      textMuted: '#a6adc8',
      textFaint: '#7f849c',
      border: '#313244',
      borderStrong: '#45475a',
      accent: '#cba6f7',
      accentSoft: 'rgba(203, 166, 247, 0.16)',
      accentText: '#181825',
      accent2: '#f9e2af',
      accent2Soft: 'rgba(249, 226, 175, 0.16)',
      hoverWord: 'rgba(203, 166, 247, 0.16)',
      pinnedWord: 'rgba(203, 166, 247, 0.24)',
      pinnedRing: '#cba6f7',
      searchHit: 'rgba(249, 226, 175, 0.30)',
      verseNum: '#b4befe',
    },
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    subtitle: 'Pure white / OLED black maximum legibility',
    light: {
      bg: '#ffffff',
      bgElevated: '#f5f5f5',
      bgSurface: '#ffffff',
      bgSubtle: '#e8e8e8',
      text: '#000000',
      textMuted: '#333333',
      textFaint: '#595959',
      border: '#cccccc',
      borderStrong: '#888888',
      accent: '#0044cc',
      accentSoft: 'rgba(0, 68, 204, 0.12)',
      accentText: '#ffffff',
      accent2: '#8a4b00',
      accent2Soft: 'rgba(138, 75, 0, 0.14)',
      hoverWord: 'rgba(0, 68, 204, 0.14)',
      pinnedWord: 'rgba(0, 68, 204, 0.22)',
      pinnedRing: '#0044cc',
      searchHit: 'rgba(255, 204, 0, 0.45)',
      verseNum: '#0044cc',
    },
    dark: {
      bg: '#000000',
      bgElevated: '#0f0f0f',
      bgSurface: '#141414',
      bgSubtle: '#222222',
      text: '#ffffff',
      textMuted: '#cccccc',
      textFaint: '#999999',
      border: '#333333',
      borderStrong: '#555555',
      accent: '#7ab4ff',
      accentSoft: 'rgba(122, 180, 255, 0.20)',
      accentText: '#000000',
      accent2: '#ffd166',
      accent2Soft: 'rgba(255, 209, 102, 0.20)',
      hoverWord: 'rgba(122, 180, 255, 0.22)',
      pinnedWord: 'rgba(122, 180, 255, 0.30)',
      pinnedRing: '#7ab4ff',
      searchHit: 'rgba(255, 209, 102, 0.38)',
      verseNum: '#ffd166',
    },
  },
];

export function resolveDarkMode(mode: ColorMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(themeId: string, colorMode: ColorMode): boolean {
  const theme = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0];
  const isDark = resolveDarkMode(colorMode);
  const p = isDark ? theme.dark : theme.light;
  const root = document.documentElement;

  root.style.setProperty('--bg', p.bg);
  root.style.setProperty('--bg-elevated', p.bgElevated);
  root.style.setProperty('--bg-surface', p.bgSurface);
  root.style.setProperty('--bg-subtle', p.bgSubtle);
  root.style.setProperty('--text', p.text);
  root.style.setProperty('--text-muted', p.textMuted);
  root.style.setProperty('--text-faint', p.textFaint);
  root.style.setProperty('--border', p.border);
  root.style.setProperty('--border-strong', p.borderStrong);
  root.style.setProperty('--accent', p.accent);
  root.style.setProperty('--accent-soft', p.accentSoft);
  root.style.setProperty('--accent-text', p.accentText);
  root.style.setProperty('--accent-2', p.accent2);
  root.style.setProperty('--accent-2-soft', p.accent2Soft);
  root.style.setProperty('--hover-word', p.hoverWord);
  root.style.setProperty('--pinned-word', p.pinnedWord);
  root.style.setProperty('--pinned-ring', p.pinnedRing);
  root.style.setProperty('--search-hit', p.searchHit);
  root.style.setProperty('--verse-num', p.verseNum);

  root.dataset.mode = isDark ? 'dark' : 'light';
  root.dataset.theme = theme.id;
  root.style.colorScheme = isDark ? 'dark' : 'light';
  root.style.backgroundColor = p.bg;
  if (document.body) {
    document.body.style.backgroundColor = p.bg;
  }

  // Update <meta name="color-scheme"> so browser & Android gesture pill match active mode
  let csMeta = document.querySelector('meta[name="color-scheme"]');
  if (!csMeta) {
    csMeta = document.createElement('meta');
    csMeta.setAttribute('name', 'color-scheme');
    document.head.appendChild(csMeta);
  }
  csMeta.setAttribute('content', colorMode === 'auto' ? 'light dark' : isDark ? 'dark' : 'light');

  // Match browser/PWA status bar & title bar to the header surface color (var(--bg-surface)).
  // In 'auto' mode, preserve media-queried light/dark tags so Chrome/Android adapts natively!
  for (const el of Array.from(document.querySelectorAll('meta[name="theme-color"]'))) {
    el.remove();
  }
  if (colorMode === 'auto') {
    const lightMeta = document.createElement('meta');
    lightMeta.name = 'theme-color';
    lightMeta.media = '(prefers-color-scheme: light)';
    lightMeta.content = theme.light.bgSurface;
    document.head.appendChild(lightMeta);

    const darkMeta = document.createElement('meta');
    darkMeta.name = 'theme-color';
    darkMeta.media = '(prefers-color-scheme: dark)';
    darkMeta.content = theme.dark.bgSurface;
    document.head.appendChild(darkMeta);
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = p.bgSurface;
    document.head.appendChild(meta);
  }

  return isDark;
}
