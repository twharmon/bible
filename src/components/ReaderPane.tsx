import React, { useEffect, useRef } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react';
import { BOOK_BY_ID } from '../data/books';
import { VERSION_BY_ID } from '../data/catalog';
import { formatHebrewSurface } from '../parsers/hebrew';
import type { LoadProgress } from '../services/dataService';
import type {
  ApparatusNote,
  ChapterData,
  LanguageSettings,
  SelectedWordContext,
  VerseData,
  WordToken,
} from '../types';

interface ReaderPaneProps {
  chapterData: ChapterData | null;
  parallelChapterData: ChapterData | null;
  parallelEnabled: boolean;
  versionId: string;
  parallelVersionId: string;
  bookId: number;
  chapter: number;
  loading: boolean;
  loadProgress: LoadProgress | null;
  error: string | null;
  langSettings: LanguageSettings;
  selectedWord: SelectedWordContext | null;
  highlightTarget?: { bookId: number; chapter: number; verse: number; tokenIndex?: number } | null;
  apparatusByVerse: Map<number, ApparatusNote[]>;
  onHoverWord: (ctx: SelectedWordContext) => void;
  onClickWord: (ctx: SelectedWordContext) => void;
  onOpenVerseApparatus: (verse: number) => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onRetry: () => void;
}

export const ReaderPane: React.FC<ReaderPaneProps> = ({
  chapterData,
  parallelChapterData,
  parallelEnabled,
  versionId,
  parallelVersionId,
  bookId,
  chapter,
  loading,
  loadProgress,
  error,
  langSettings,
  selectedWord,
  highlightTarget,
  apparatusByVerse,
  onHoverWord,
  onClickWord,
  onOpenVerseApparatus,
  onPrevChapter,
  onNextChapter,
  onRetry,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const version = VERSION_BY_ID.get(versionId);
  const parallelVersion = VERSION_BY_ID.get(parallelVersionId);
  const book = BOOK_BY_ID.get(bookId);
  const isRtl = version?.direction === 'rtl';
  const language = version?.language ?? 'greek';

  // Scroll to top on chapter change, or scroll to target verse if highlighted from search
  useEffect(() => {
    if (!chapterData) return;
    if (
      highlightTarget &&
      highlightTarget.bookId === bookId &&
      highlightTarget.chapter === chapter
    ) {
      const el = document.getElementById(`verse-${highlightTarget.verse}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [bookId, chapter, versionId, chapterData, highlightTarget]);

  const parallelVerseMap = new Map<number, VerseData>();
  if (parallelEnabled && parallelChapterData) {
    for (const v of parallelChapterData.verses) {
      parallelVerseMap.set(v.verse, v);
    }
  }

  const fontClass =
    language === 'greek'
      ? 'font-greek'
      : language === 'hebrew'
      ? 'font-hebrew'
      : 'font-english';

  const interactiveEnabled = langSettings.onHover === 'info' || langSettings.onClick === 'info';

  const renderWordDisplay = (token: WordToken) => {
    if (language === 'hebrew') {
      if (langSettings.highlightMorphemePrefixes && token.hebrewParts && token.hebrewParts.length > 1) {
        return (
          <span>
            {token.hebrewParts.map((part, pi) => {
              const formatted = formatHebrewSurface(part, {
                showCantillation: langSettings.showCantillation,
                showVowels: langSettings.showVowels,
              });
              const isPrefix = pi < token.hebrewParts!.length - 1;
              return (
                <span
                  key={pi}
                  style={isPrefix ? { color: 'var(--accent-2)' } : undefined}
                >
                  {formatted}
                </span>
              );
            })}
            {token.trailingJoiner ?? ''}
          </span>
        );
      }
      return formatHebrewSurface(token.surface, {
        showCantillation: langSettings.showCantillation,
        showVowels: langSettings.showVowels,
      });
    }
    return token.surface;
  };

  const renderVerseContent = (verse: VerseData) => {
    const verseAppNotes = apparatusByVerse.get(verse.verse) ?? [];
    const isVerseFocused =
      selectedWord &&
      selectedWord.bookId === bookId &&
      selectedWord.chapter === chapter &&
      selectedWord.verse === verse.verse;

    return (
      <div
        key={verse.verse}
        id={`verse-${verse.verse}`}
        className={`relative rounded-xl transition-colors ${
          parallelEnabled ? 'py-3 px-3.5' : 'py-1.5 px-2'
        }`}
        style={{
          backgroundColor: isVerseFocused ? 'var(--bg-elevated)' : 'transparent',
        }}
      >
        {verse.heading && (
          <h3
            className="font-sans text-sm font-semibold tracking-wide uppercase mb-2 mt-4"
            style={{ color: 'var(--accent)' }}
            dir="ltr"
          >
            {verse.heading}
          </h3>
        )}

        <div
          className={parallelEnabled ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-7 items-start' : ''}
        >
          {/* Primary verse */}
          <p
            dir={isRtl ? 'rtl' : 'ltr'}
            className={`${fontClass} m-0`}
            style={{
              fontSize: `${langSettings.fontSize}px`,
              lineHeight: langSettings.lineHeight,
            }}
          >
            {langSettings.showVerseNumbers && (
              <sup
                className="font-sans text-[0.58em] font-bold select-none mx-1 align-super"
                style={{ color: 'var(--verse-num)' }}
              >
                {verse.verse}
              </sup>
            )}

            {verse.tokens.map((tok) => {
              const isSelected =
                selectedWord &&
                selectedWord.bookId === bookId &&
                selectedWord.chapter === chapter &&
                selectedWord.verse === verse.verse &&
                selectedWord.token?.index === tok.index;
              const isPinned = Boolean(isSelected && selectedWord?.pinned);
              const isHovered = Boolean(isSelected && !selectedWord?.pinned);
              const isSearchHit = Boolean(
                highlightTarget &&
                  highlightTarget.bookId === bookId &&
                  highlightTarget.chapter === chapter &&
                  highlightTarget.verse === verse.verse &&
                  highlightTarget.tokenIndex === tok.index
              );

              const cls = [
                'scripture-word',
                interactiveEnabled ? 'interactive' : '',
                isPinned ? 'is-pinned' : '',
                isHovered ? 'is-hovered' : '',
                isSearchHit ? 'is-search-target' : '',
                tok.qereSurface ? 'has-qere' : '',
              ]
                .filter(Boolean)
                .join(' ');

              const ctx: SelectedWordContext = {
                bookId,
                chapter,
                verse: verse.verse,
                versionId,
                language,
                token: tok,
                verseText: verse.text,
                pinned: false,
              };

              return (
                <React.Fragment key={tok.index}>
                  <span
                    className={cls}
                    data-word-index={tok.index}
                    data-verse={verse.verse}
                    onMouseEnter={() => {
                      if (langSettings.onHover === 'info') {
                        onHoverWord(ctx);
                      }
                    }}
                    onClick={() => {
                      if (langSettings.onClick === 'info') {
                        onClickWord({ ...ctx, pinned: true });
                      }
                    }}
                  >
                    {renderWordDisplay(tok)}
                  </span>
                  {tok.trailingJoiner ? '' : ' '}
                </React.Fragment>
              );
            })}

            {langSettings.showApparatusBadges && verseAppNotes.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenVerseApparatus(verse.verse);
                }}
                className="inline-flex items-center align-super ml-1 px-1.5 py-0.2 rounded font-sans text-[10px] font-semibold cursor-pointer transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: 'var(--accent-2-soft)',
                  color: 'var(--accent-2)',
                }}
                title={`${verseAppNotes.length} textual apparatus note(s) on ${book?.shortName} ${chapter}:${verse.verse}`}
              >
                ⸂{verseAppNotes.length}
              </button>
            )}
          </p>

          {/* Optional parallel verse column */}
          {parallelEnabled && (
            <div
              dir={parallelVersion?.direction ?? 'ltr'}
              className={`border-t lg:border-t-0 lg:border-l pt-2.5 lg:pt-0 lg:pl-6 ${
                parallelVersion?.language === 'greek'
                  ? 'font-greek'
                  : parallelVersion?.language === 'hebrew'
                  ? 'font-hebrew'
                  : 'font-english'
              }`}
              style={{
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
                fontSize:
                  parallelVersion?.language === 'hebrew'
                    ? '24px'
                    : parallelVersion?.language === 'greek'
                    ? '20px'
                    : '17px',
                lineHeight: 1.8,
              }}
            >
              <sup
                className="font-sans text-[0.65em] font-semibold mr-1.5"
                style={{ color: 'var(--text-faint)' }}
              >
                {verse.verse}
              </sup>
              {parallelVerseMap.get(verse.verse)?.text ?? (
                <span className="font-sans text-xs italic" style={{ color: 'var(--text-faint)' }}>
                  (loading {parallelVersion?.shortName}...)
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <main
      ref={scrollRef}
      className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-9"
    >
      <div className={parallelEnabled ? 'max-w-5xl mx-auto' : 'max-w-3xl mx-auto'}>
        {/* Chapter Header */}
        <div
          className="mb-6 pb-4 border-b flex items-end justify-between gap-4 flex-wrap"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: 'var(--accent)' }}
              >
                {version?.name}
              </span>
              {parallelEnabled && parallelVersion && (
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  ‖ {parallelVersion.shortName}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-english">
              {book?.name} {chapter}
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-faint)' }}>
            {version?.hasMorphology && (
              <span
                className="px-2 py-0.5 rounded-full border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                Tagged Morphology
              </span>
            )}
            {langSettings.onHover === 'none' && langSettings.onClick === 'none' && (
              <span
                className="px-2 py-0.5 rounded-full border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                Pure Reading Mode
              </span>
            )}
          </div>
        </div>

        {/* Loading State (lazy download progress) */}
        {loading && (
          <div
            className="rounded-2xl border p-6 my-8 flex flex-col items-center text-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {loadProgress?.loaded ? (
                <Download className="w-5 h-5 animate-bounce" />
              ) : (
                <Loader2 className="w-5 h-5 animate-spin" />
              )}
            </div>
            <div>
              <div className="text-sm font-semibold">
                {loadProgress?.label ?? `Loading ${book?.name} ${chapter}...`}
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Downloading lazily &amp; caching in browser IndexedDB for instant offline reading
              </div>
            </div>
            {loadProgress?.loaded && (
              <div className="w-full max-w-xs">
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      backgroundColor: 'var(--accent)',
                      width: loadProgress.total
                        ? `${Math.min(100, Math.round((loadProgress.loaded / loadProgress.total) * 100))}%`
                        : '65%',
                    }}
                  />
                </div>
                <div className="text-[11px] mt-1 font-mono-code" style={{ color: 'var(--text-faint)' }}>
                  {(loadProgress.loaded / 1024).toFixed(0)} KB
                  {loadProgress.total ? ` / ${(loadProgress.total / 1024).toFixed(0)} KB` : ''}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div
            className="rounded-2xl border p-6 my-8 flex flex-col items-center text-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <AlertCircle className="w-8 h-8" style={{ color: 'var(--accent)' }} />
            <div className="text-sm font-semibold">Could not load passage</div>
            <div className="text-xs max-w-md" style={{ color: 'var(--text-muted)' }}>
              {error}
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              Try Again
            </button>
          </div>
        )}

        {/* Verses */}
        {!loading && !error && chapterData && (
          <article className="space-y-1">
            {chapterData.verses.map((v) => renderVerseContent(v))}
          </article>
        )}

        {/* Bottom Chapter Nav */}
        {!loading && chapterData && (
          <div
            className="mt-12 pt-6 border-t flex items-center justify-between gap-4"
            style={{ borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={onPrevChapter}
              className="px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous Chapter</span>
            </button>
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
              {book?.name} {chapter} · {chapterData.verses.length} verses
            </span>
            <button
              type="button"
              onClick={onNextChapter}
              className="px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text)',
              }}
            >
              <span>Next Chapter</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </main>
  );
};
