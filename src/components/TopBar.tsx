import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Database,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { BOOK_BY_ID } from '../data/books';
import { VERSIONS, VERSION_BY_ID } from '../data/catalog';
import type { ColorMode } from '../types';

interface TopBarProps {
  versionId: string;
  bookId: number;
  chapter: number;
  parallelEnabled: boolean;
  parallelVersionId: string;
  inspectorOpen: boolean;
  colorMode: ColorMode;
  isDark: boolean;
  cachedBooksByVersion: Map<string, Set<number>>;
  onOpenBookPicker: () => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onSelectVersion: (versionId: string) => void;
  onToggleParallel: () => void;
  onSelectParallelVersion: (versionId: string) => void;
  onOpenSearch: () => void;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
  onCycleColorMode: () => void;
  onToggleInspector: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  versionId,
  bookId,
  chapter,
  parallelEnabled,
  parallelVersionId,
  inspectorOpen,
  colorMode,
  isDark,
  cachedBooksByVersion,
  onOpenBookPicker,
  onPrevChapter,
  onNextChapter,
  onSelectVersion,
  onToggleParallel,
  onSelectParallelVersion,
  onOpenSearch,
  onOpenLibrary,
  onOpenSettings,
  onCycleColorMode,
  onToggleInspector,
}) => {
  const [versionMenuOpen, setVersionMenuOpen] = useState(false);
  const [parallelMenuOpen, setParallelMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const versionMenuRef = useRef<HTMLDivElement>(null);
  const parallelMenuRef = useRef<HTMLDivElement>(null);
  const mobileMoreRef = useRef<HTMLDivElement>(null);

  const book = BOOK_BY_ID.get(bookId);
  const version = VERSION_BY_ID.get(versionId);
  const parallelVersion = VERSION_BY_ID.get(parallelVersionId);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (versionMenuRef.current && !versionMenuRef.current.contains(e.target as Node)) {
        setVersionMenuOpen(false);
      }
      if (parallelMenuRef.current && !parallelMenuRef.current.contains(e.target as Node)) {
        setParallelMenuOpen(false);
      }
      if (mobileMoreRef.current && !mobileMoreRef.current.contains(e.target as Node)) {
        setMobileMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const greekVersions = VERSIONS.filter((v) => v.language === 'greek');
  const hebrewVersions = VERSIONS.filter((v) => v.language === 'hebrew');
  const englishVersions = VERSIONS.filter((v) => v.language === 'english');

  const renderVersionGroups = (
    activeId: string,
    onPick: (id: string) => void,
    filterByCurrentTestament: boolean
  ) => {
    const groups = [
      { label: 'Greek New Testament (Morph)', items: greekVersions },
      { label: 'Hebrew Old Testament (Morph)', items: hebrewVersions },
      { label: 'English Translations', items: englishVersions },
    ];
    return (
      <div
        className="absolute left-0 top-full mt-2 w-72 max-h-[75vh] overflow-y-auto rounded-xl border p-1.5 z-50"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {groups.map((grp) => {
          const items =
            filterByCurrentTestament && book
              ? grp.items.filter((v) => v.testaments.includes(book.testament))
              : grp.items;
          if (items.length === 0) return null;
          return (
            <div key={grp.label} className="mb-2 last:mb-0">
              <div
                className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-faint)' }}
              >
                {grp.label}
              </div>
              {items.map((v) => {
                const cachedCount = cachedBooksByVersion.get(v.id)?.size ?? 0;
                const isSelected = v.id === activeId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onPick(v.id)}
                    className="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                      color: isSelected ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate flex items-center gap-1.5">
                        <span>{v.shortName}</span>
                        {v.hasMorphology && (
                          <span
                            className="text-[10px] px-1.5 py-0.2 rounded font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-2-soft)',
                              color: 'var(--accent-2)',
                            }}
                          >
                            MORPH
                          </span>
                        )}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {v.name}
                      </div>
                    </div>
                    {cachedCount > 0 && (
                      <span
                        className="text-[10px] shrink-0 px-1.5 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-muted)',
                        }}
                        title={`${cachedCount} book(s) cached offline`}
                      >
                        {cachedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const colorModeLabel =
    colorMode === 'auto'
      ? `Theme: Auto (${isDark ? 'Dark' : 'Light'})`
      : colorMode === 'dark'
      ? 'Theme: Dark'
      : 'Theme: Light';

  return (
    <header
      className="h-14 shrink-0 border-b px-2.5 sm:px-4 flex items-center justify-between gap-2 select-none z-30"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Left: Brand + Book/Chapter Picker + Prev/Next */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenBookPicker}
          className="hidden md:flex items-center gap-2 pr-2 mr-1 border-r cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
          title="Logos & Dabar — Open Book & Chapter Picker"
        >
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center font-greek font-bold text-sm"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Λ
          </span>
          <span className="font-semibold tracking-tight text-sm hidden xl:inline">
            Logos &amp; Dabar
          </span>
        </button>

        {/* Chapter navigation pill */}
        <div
          className="flex items-center rounded-lg border overflow-hidden"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <button
            type="button"
            onClick={onPrevChapter}
            className="p-1.5 sm:px-2 hover:opacity-80 transition-opacity cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title="Previous Chapter (←)"
            aria-label="Previous Chapter"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenBookPicker}
            data-testid="book-picker-btn"
            className="pl-2 pr-2.5 sm:pl-3 sm:pr-3 py-1.5 text-sm font-semibold flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--text)' }}
            title="Select Book & Chapter (G)"
          >
            <BookOpen className="w-3.5 h-3.5 hidden sm:inline" style={{ color: 'var(--accent)' }} />
            <span className="sm:hidden">
              {book?.shortName ?? 'Luke'} {chapter}
            </span>
            <span className="hidden sm:inline">
              {book?.name ?? 'Luke'} {chapter}
            </span>
            <ChevronDown className="w-3.5 h-3.5 ml-0.5" style={{ color: 'var(--text-faint)' }} />
          </button>

          <button
            type="button"
            onClick={onNextChapter}
            className="p-1.5 sm:px-2 hover:opacity-80 transition-opacity cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title="Next Chapter (→)"
            aria-label="Next Chapter"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Version Switcher */}
        <div className="relative" ref={versionMenuRef}>
          <button
            type="button"
            data-testid="version-picker-btn"
            onClick={() => setVersionMenuOpen((v) => !v)}
            className="pl-2.5 pr-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
            title={version?.name}
          >
            <span>{version?.shortName ?? versionId}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {versionMenuOpen &&
            renderVersionGroups(
              versionId,
              (id) => {
                onSelectVersion(id);
                setVersionMenuOpen(false);
              },
              false
            )}
        </div>

        {/* Parallel View Toggle & Selector (tablet/desktop) */}
        <div className="hidden md:flex items-center gap-1 relative" ref={parallelMenuRef}>
          <button
            type="button"
            onClick={onToggleParallel}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              borderColor: parallelEnabled ? 'var(--accent)' : 'var(--border)',
              backgroundColor: parallelEnabled ? 'var(--accent-soft)' : 'transparent',
              color: parallelEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
            title="Toggle side-by-side parallel translation"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Parallel</span>
          </button>
          {parallelEnabled && (
            <>
              <button
                type="button"
                onClick={() => setParallelMenuOpen((v) => !v)}
                className="pl-2.5 pr-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text)',
                }}
                title="Choose parallel version"
              >
                <span>{parallelVersion?.shortName ?? parallelVersionId}</span>
                <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-faint)' }} />
              </button>
              {parallelMenuOpen &&
                renderVersionGroups(
                  parallelVersionId,
                  (id) => {
                    onSelectParallelVersion(id);
                    setParallelMenuOpen(false);
                  },
                  true
                )}
            </>
          )}
        </div>
      </div>

      {/* Right: Search, Settings, and desktop tools (collapsed into More menu on mobile) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="search-btn"
          onClick={onOpenSearch}
          className="p-2 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-muted)',
          }}
          title="Instant Morphology, Lemma & Text Search (/ or ⌘K)"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
          <span className="hidden md:inline">Search</span>
          <kbd
            className="hidden lg:inline-block text-[10px] px-1.5 py-0.5 rounded border font-mono-code"
            style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}
          >
            /
          </kbd>
        </button>

        {/* Desktop-only Library & Color Mode buttons */}
        <button
          type="button"
          data-testid="library-btn"
          onClick={onOpenLibrary}
          className="hidden sm:inline-flex p-2 rounded-lg border cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--text-muted)',
          }}
          title="Offline Library, Books & Lexicon Downloads"
          aria-label="Offline Library"
        >
          <Database className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onCycleColorMode}
          className="hidden sm:inline-flex p-2 rounded-lg border cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--text-muted)',
          }}
          title={`${colorModeLabel} — click to cycle`}
          aria-label="Cycle color mode"
        >
          {colorMode === 'auto' ? (
            <Monitor className="w-4 h-4" />
          ) : colorMode === 'dark' ? (
            <Moon className="w-4 h-4" />
          ) : (
            <Sun className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          data-testid="settings-btn"
          onClick={onOpenSettings}
          className="p-2 rounded-lg border cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--text-muted)',
          }}
          title="Settings (Per-Language, Themes, Lexicons, Interactions)"
          aria-label="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Desktop-only Inspector Toggle */}
        <button
          type="button"
          data-testid="toggle-inspector-btn"
          onClick={onToggleInspector}
          className="hidden sm:inline-flex p-2 rounded-lg border cursor-pointer transition-colors"
          style={{
            borderColor: inspectorOpen ? 'var(--accent)' : 'var(--border)',
            backgroundColor: inspectorOpen ? 'var(--accent-soft)' : 'transparent',
            color: inspectorOpen ? 'var(--accent)' : 'var(--text-muted)',
          }}
          title={inspectorOpen ? 'Hide Analysis Panel' : 'Show Analysis Panel'}
          aria-label="Toggle Analysis Panel"
        >
          {inspectorOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>

        {/* Mobile More Menu (keeps mobile bar uncrowded!) */}
        <div className="relative sm:hidden" ref={mobileMoreRef}>
          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className="p-2 rounded-lg border cursor-pointer transition-colors"
            style={{
              borderColor: mobileMoreOpen ? 'var(--accent)' : 'var(--border)',
              backgroundColor: mobileMoreOpen ? 'var(--accent-soft)' : 'transparent',
              color: mobileMoreOpen ? 'var(--accent)' : 'var(--text-muted)',
            }}
            aria-label="More options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {mobileMoreOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-56 rounded-xl border p-1.5 z-50 space-y-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onToggleInspector();
                  setMobileMoreOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                ) : (
                  <PanelRightOpen className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                )}
                <span>{inspectorOpen ? 'Hide Analysis Panel' : 'Show Analysis Panel'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleParallel();
                  setMobileMoreOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                <Columns2
                  className="w-4 h-4"
                  style={{ color: parallelEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
                />
                <span>
                  {parallelEnabled
                    ? `Disable Parallel (${parallelVersion?.shortName})`
                    : `Parallel View (${parallelVersion?.shortName})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenLibrary();
                  setMobileMoreOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                <Database className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                <span>Offline Library &amp; Downloads</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onCycleColorMode();
                  setMobileMoreOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                {colorMode === 'auto' ? (
                  <Monitor className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                ) : colorMode === 'dark' ? (
                  <Moon className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                ) : (
                  <Sun className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                )}
                <span>{colorModeLabel}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
