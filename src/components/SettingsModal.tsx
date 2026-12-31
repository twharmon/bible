import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { COMMENTARIES, LEXICONS, VERSIONS } from '../data/catalog';
import { COLOR_THEMES } from '../data/themes';
import type { AppSettings, ColorMode, LanguageKey, LanguageSettings } from '../types';

type SettingsTab = 'appearance' | LanguageKey;

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  settings: AppSettings;
  downloadedLexicons: Set<string>;
  downloadingLexiconId: string | null;
  onUpdateSettings: (next: AppSettings) => void;
  onDownloadLexicon: (lexiconId: string) => void;
  onRemoveLexicon: (lexiconId: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab = 'appearance',
  settings,
  downloadedLexicons,
  downloadingLexiconId,
  onUpdateSettings,
  onDownloadLexicon,
  onRemoveLexicon,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateLang = (lang: LanguageKey, patch: Partial<LanguageSettings>) => {
    onUpdateSettings({
      ...settings,
      languages: {
        ...settings.languages,
        [lang]: {
          ...settings.languages[lang],
          ...patch,
        },
      },
    });
  };

  const renderLanguageSettings = (lang: LanguageKey) => {
    const ls = settings.languages[lang];
    const langVersions = VERSIONS.filter((v) => v.language === lang);
    const langLexicons = LEXICONS.filter((l) => l.language === lang);
    const compatibleRefVersions = VERSIONS.filter((v) => {
      if (lang === 'greek') return v.testaments.includes('NT');
      if (lang === 'hebrew') return v.testaments.includes('OT');
      return true;
    });
    const relevantCommentaries = COMMENTARIES.filter((c) => {
      if (lang === 'greek') return c.testaments.includes('NT');
      if (lang === 'hebrew') return c.testaments.includes('OT');
      return true;
    });

    // Order lexicons with enabled ones first in priority order, then disabled ones
    const orderedLexicons = [
      ...ls.enabledLexicons
        .map((id) => langLexicons.find((l) => l.id === id))
        .filter((l): l is (typeof langLexicons)[number] => Boolean(l)),
      ...langLexicons.filter((l) => !ls.enabledLexicons.includes(l.id)),
    ];

    const toggleLexiconEnabled = (id: string) => {
      const exists = ls.enabledLexicons.includes(id);
      const next = exists
        ? ls.enabledLexicons.filter((x) => x !== id)
        : [...ls.enabledLexicons, id];
      updateLang(lang, { enabledLexicons: next });
    };

    const moveLexicon = (id: string, dir: -1 | 1) => {
      const idx = ls.enabledLexicons.indexOf(id);
      if (idx === -1) return;
      const target = idx + dir;
      if (target < 0 || target >= ls.enabledLexicons.length) return;
      const copy = [...ls.enabledLexicons];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      updateLang(lang, { enabledLexicons: copy });
    };

    const toggleCommentary = (id: string) => {
      const exists = ls.enabledCommentaries.includes(id);
      const next = exists
        ? ls.enabledCommentaries.filter((x) => x !== id)
        : [...ls.enabledCommentaries, id];
      updateLang(lang, { enabledCommentaries: next });
    };

    return (
      <div className="space-y-6">
        {/* Default Version */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
            Default {lang} Version
          </h3>
          <select
            value={ls.defaultVersion}
            onChange={(e) => updateLang(lang, { defaultVersion: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {langVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.shortName} — {v.name}
              </option>
            ))}
          </select>
        </section>

        {/* Word Interaction Settings (Hover & Click) */}
        <section
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div>
            <h3 className="text-sm font-semibold">Word Hover &amp; Click Behavior ({lang})</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Choose whether hovering or clicking a word shows parsing/gloss info or does nothing for
              distraction-free reading.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold block">On Word Hover</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['info', 'none'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    data-testid={`setting-${lang}-hover-${action}`}
                    onClick={() => updateLang(lang, { onHover: action })}
                    className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        ls.onHover === action ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: ls.onHover === action ? 'var(--accent)' : 'var(--border)',
                      color: ls.onHover === action ? 'var(--accent-text)' : 'var(--text-muted)',
                    }}
                  >
                    {action === 'info' ? 'Show Info' : 'Do Nothing'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold block">On Word Click</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['info', 'none'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    data-testid={`setting-${lang}-click-${action}`}
                    onClick={() => updateLang(lang, { onClick: action })}
                    className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        ls.onClick === action ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: ls.onClick === action ? 'var(--accent)' : 'var(--border)',
                      color: ls.onClick === action ? 'var(--accent-text)' : 'var(--text-muted)',
                    }}
                  >
                    {action === 'info' ? 'Show Info (Pin)' : 'Do Nothing'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Whole Verse Reference Version in Info Section */}
        <section
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Show Whole Verse in Info Section</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                When inspecting a word in {lang}, display the entire verse below parsing info in
                another preferred version (e.g. English BSB/LEB/NET).
              </p>
            </div>
            <input
              type="checkbox"
              data-testid={`setting-${lang}-ref-verse-toggle`}
              checked={ls.showReferenceVerseInInfo}
              onChange={(e) => updateLang(lang, { showReferenceVerseInInfo: e.target.checked })}
              className="w-4 h-4 mt-1 cursor-pointer accent-[var(--accent)]"
            />
          </div>

          {ls.showReferenceVerseInInfo && (
            <div className="space-y-1">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Preferred Reference Version for {lang}
              </label>
              <select
                value={ls.referenceVersionId}
                onChange={(e) => updateLang(lang, { referenceVersionId: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {compatibleRefVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shortName} — {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        {/* Lexicons used in Info Section (Greek & Hebrew) */}
        {langLexicons.length > 0 && (
          <section
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div>
              <h3 className="text-sm font-semibold">Lexicons in Info Section ({lang})</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Choose which lexicons appear when hovering/clicking a word and order priority (the
                top downloaded enabled lexicon supplies the primary gloss).
              </p>
            </div>

            <div className="space-y-2">
              {orderedLexicons.map((lex) => {
                const enabled = ls.enabledLexicons.includes(lex.id);
                const enabledIdx = ls.enabledLexicons.indexOf(lex.id);
                const isDownloaded = downloadedLexicons.has(lex.id);
                const isDownloading = downloadingLexiconId === lex.id;

                return (
                  <div
                    key={lex.id}
                    className="rounded-xl border p-3 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: enabled ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleLexiconEnabled(lex.id)}
                        className="mt-1 cursor-pointer accent-[var(--accent)]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                          <span>{lex.name}</span>
                          <span
                            className="text-[10px] px-1.5 py-0.2 rounded font-normal"
                            style={{
                              backgroundColor: isDownloaded
                                ? 'var(--accent-soft)'
                                : 'var(--bg-elevated)',
                              color: isDownloaded ? 'var(--accent)' : 'var(--text-faint)',
                            }}
                          >
                            {isDownloaded ? 'Downloaded' : lex.estimatedSize}
                          </span>
                        </div>
                        <div
                          className="text-[11px] mt-0.5 leading-snug"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {lex.description}
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-1 shrink-0">
                      {enabled && (
                        <>
                          <button
                            type="button"
                            disabled={enabledIdx <= 0}
                            onClick={() => moveLexicon(lex.id, -1)}
                            className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"
                            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                            title="Move priority up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={enabledIdx >= ls.enabledLexicons.length - 1}
                            onClick={() => moveLexicon(lex.id, 1)}
                            className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer"
                            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                            title="Move priority down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {isDownloaded ? (
                        <button
                          type="button"
                          onClick={() => onRemoveLexicon(lex.id)}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}
                          title="Delete cached lexicon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(downloadingLexiconId)}
                          onClick={() => onDownloadLexicon(lex.id)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          {isDownloading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>Download</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Typography & Display Options */}
        <section
          className="rounded-2xl border p-4 space-y-4"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-sm font-semibold">Typography &amp; Display ({lang})</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>Font Size</span>
                <span className="font-mono-code font-semibold">{ls.fontSize}px</span>
              </div>
              <input
                type="range"
                min={15}
                max={38}
                step={1}
                value={ls.fontSize}
                onChange={(e) => updateLang(lang, { fontSize: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>Line Height</span>
                <span className="font-mono-code font-semibold">{ls.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.4}
                max={2.6}
                step={0.05}
                value={ls.lineHeight}
                onChange={(e) => updateLang(lang, { lineHeight: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ls.showVerseNumbers}
                onChange={(e) => updateLang(lang, { showVerseNumbers: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>Show verse numbers</span>
            </label>

            {lang !== 'english' && (
              <>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ls.showTransliteration}
                    onChange={(e) => updateLang(lang, { showTransliteration: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>Show scholarly transliteration</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ls.showStrongs}
                    onChange={(e) => updateLang(lang, { showStrongs: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>Show Strong’s numbers</span>
                </label>
              </>
            )}

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ls.showApparatusBadges}
                onChange={(e) => updateLang(lang, { showApparatusBadges: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>Show apparatus indicators (⸂)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ls.showApparatusInInfo}
                onChange={(e) => updateLang(lang, { showApparatusInInfo: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>Show apparatus notes in Word Info</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ls.showCommentaryInInfo}
                onChange={(e) => updateLang(lang, { showCommentaryInInfo: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>Show commentary excerpts in Word Info</span>
            </label>

            {lang === 'hebrew' && (
              <>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ls.showVowels !== false}
                    onChange={(e) => updateLang(lang, { showVowels: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>Show vowel points (Niqqud)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ls.showCantillation !== false}
                    onChange={(e) => updateLang(lang, { showCantillation: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>Show cantillation marks (Te’amim)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(ls.highlightMorphemePrefixes)}
                    onChange={(e) =>
                      updateLang(lang, { highlightMorphemePrefixes: e.target.checked })
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span>Tint inseparable prefixes (בְּ, לְ, וְ, הַ)</span>
                </label>
              </>
            )}
          </div>
        </section>

        {/* Active Commentaries */}
        <section
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <h3 className="text-sm font-semibold">Enabled Commentaries ({lang})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {relevantCommentaries.map((c) => {
              const active = ls.enabledCommentaries.includes(c.id);
              return (
                <label
                  key={c.id}
                  className="flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleCommentary(c.id)}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {c.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </section>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.54)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        data-testid="settings-modal"
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <h2 className="text-base font-semibold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="px-4 pt-2 border-b flex items-center gap-1 overflow-x-auto shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
        >
          {(
            [
              { id: 'appearance', label: 'Themes & Mode' },
              { id: 'greek', label: 'Greek (NT)' },
              { id: 'hebrew', label: 'Hebrew (OT)' },
              { id: 'english', label: 'English' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`settings-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className="px-3.5 py-2 text-xs font-semibold border-b-2 cursor-pointer whitespace-nowrap transition-colors"
              style={{
                borderColor: tab === t.id ? 'var(--accent)' : 'transparent',
                color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'appearance' ? (
            <div className="space-y-6">
              {/* Automatic / Light / Dark Mode */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-semibold">Color Mode</h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Automatic follows your operating system light/dark preference in real time.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'auto', label: 'Automatic (System)', icon: Monitor },
                      { id: 'light', label: 'Light Mode', icon: Sun },
                      { id: 'dark', label: 'Dark Mode', icon: Moon },
                    ] as Array<{ id: ColorMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                  ).map(({ id, label, icon: Icon }) => {
                    const active = settings.colorMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`color-mode-${id}`}
                        onClick={() => onUpdateSettings({ ...settings, colorMode: id })}
                        className="p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--accent)' : 'var(--text)',
                        }}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Color Theme Grid */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h3 className="text-sm font-semibold">Color Theme</h3>
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Every theme ships paired Light and Dark palettes tuned for long Greek &amp; Hebrew
                  reading sessions.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {COLOR_THEMES.map((theme) => {
                    const active = settings.themeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        data-testid={`theme-card-${theme.id}`}
                        onClick={() => onUpdateSettings({ ...settings, themeId: theme.id })}
                        className="rounded-2xl border p-3.5 text-left transition-all cursor-pointer space-y-2.5"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold">{theme.name}</div>
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {theme.subtitle}
                            </div>
                          </div>
                          {active && (
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-text)',
                              }}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        {/* Light + Dark preview strip */}
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { label: 'Light', p: theme.light },
                            { label: 'Dark', p: theme.dark },
                          ].map((side) => (
                            <div
                              key={side.label}
                              className="rounded-lg p-2 border flex items-center justify-between"
                              style={{
                                backgroundColor: side.p.bg,
                                borderColor: side.p.border,
                                color: side.p.text,
                              }}
                            >
                              <span className="font-greek text-xs font-semibold">λόγος · א</span>
                              <div className="flex items-center gap-1">
                                <span
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: side.p.accent }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: side.p.accent2 }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          ) : (
            renderLanguageSettings(tab)
          )}
        </div>
      </div>
    </div>
  );
};
