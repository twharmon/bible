import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  Info,
  Loader2,
  MessageSquareText,
  Pin,
  PinOff,
  Scale,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { BOOK_BY_ID, parseReference } from '../data/books';
import {
  APPARATUS_SIGLA,
  COMMENTARIES,
  LEXICONS,
  LEXICON_BY_ID,
  VERSIONS,
  VERSION_BY_ID,
} from '../data/catalog';
import { HEBREW_PREFIX_LABELS } from '../parsers/hebrew';
import { lookupWordInLoadedLexicons } from '../services/dataService';
import type {
  ApparatusNote,
  ChapterData,
  CommentaryEntry,
  LanguageKey,
  LanguageSettings,
  SelectedWordContext,
} from '../types';

export type InspectorTab = 'word' | 'apparatus' | 'commentary';

interface InspectorPanelProps {
  open: boolean;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  bookId: number;
  chapter: number;
  language: LanguageKey;
  langSettings: LanguageSettings;
  selectedWord: SelectedWordContext | null;
  onUnpinWord: () => void;
  downloadedLexicons: Set<string>;
  downloadingLexiconId: string | null;
  onDownloadLexicon: (lexiconId: string) => void;
  referenceChapter: ChapterData | null;
  referenceLoading: boolean;
  onChangeReferenceVersion: (versionId: string) => void;
  apparatusNotes: ApparatusNote[];
  apparatusLoading: boolean;
  commentaries: CommentaryEntry[];
  commentariesLoading: boolean;
  onToggleCommentary: (commentaryId: string) => void;
  onSearchLemma: (query: string) => void;
  onSearchMorph: (query: string) => void;
  onNavigateRef: (bookId: number, chapter: number, verse?: number) => void;
  onOpenSettings: () => void;
  lexiconRevision: number;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  activeTab,
  onTabChange,
  onClose,
  bookId,
  chapter,
  language,
  langSettings,
  selectedWord,
  onUnpinWord,
  downloadedLexicons,
  downloadingLexiconId,
  onDownloadLexicon,
  referenceChapter,
  referenceLoading,
  onChangeReferenceVersion,
  apparatusNotes,
  apparatusLoading,
  commentaries,
  commentariesLoading,
  onToggleCommentary,
  onSearchLemma,
  onSearchMorph,
  onNavigateRef,
  onOpenSettings,
  lexiconRevision,
}) => {
  const [expandedLexicons, setExpandedLexicons] = useState<Record<string, boolean>>({});
  const [showSiglaLegend, setShowSiglaLegend] = useState(false);

  const book = BOOK_BY_ID.get(bookId);
  const token = selectedWord?.token;

  const lexResult = useMemo(() => {
    // lexiconRevision triggers recompute after a lexicon finishes downloading
    void lexiconRevision;
    if (!token || token.language === 'english') return null;
    return lookupWordInLoadedLexicons(token, langSettings.enabledLexicons);
  }, [token, langSettings.enabledLexicons, lexiconRevision]);

  const referenceVerse = useMemo(() => {
    if (!selectedWord || !referenceChapter) return null;
    return referenceChapter.verses.find((v) => v.verse === selectedWord.verse) ?? null;
  }, [selectedWord, referenceChapter]);

  const verseApparatus = useMemo(() => {
    if (!selectedWord) return [];
    return apparatusNotes.filter((n) => n.verse === selectedWord.verse);
  }, [selectedWord, apparatusNotes]);

  const verseCommentaries = useMemo(() => {
    if (!selectedWord) return [];
    return commentaries.filter((c) => c.verse === selectedWord.verse);
  }, [selectedWord, commentaries]);

  if (!open) return null;

  const refVersionInfo = VERSION_BY_ID.get(langSettings.referenceVersionId);
  const compatibleRefVersions = VERSIONS.filter(
    (v) => book && v.testaments.includes(book.testament)
  );
  const availableLexiconsForLang = LEXICONS.filter((l) => l.language === language);
  const missingEnabledLexicons = langSettings.enabledLexicons
    .filter((id) => !downloadedLexicons.has(id))
    .map((id) => LEXICON_BY_ID.get(id))
    .filter(Boolean);

  // Handle clickable <span class="ref-link" data-ref="..."> inside lexicon HTML
  const handleLexiconClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const refAttr = target.getAttribute('data-ref');
    if (refAttr) {
      const cleaned = refAttr.replace(/\./g, ' ').replace(/;.*$/, '').trim();
      const parsed = parseReference(cleaned);
      if (parsed) {
        onNavigateRef(parsed.bookId, parsed.chapter, parsed.verse);
      }
    }
  };

  const renderApparatusCard = (note: ApparatusNote, idx: number) => (
    <div
      key={`${note.source}-${note.verse}-${idx}`}
      className="rounded-xl border p-3 text-xs space-y-2"
      style={{
        backgroundColor: 'var(--bg)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="font-semibold uppercase tracking-wider text-[10px]"
          style={{ color: 'var(--accent-2)' }}
        >
          {note.sourceLabel}
        </span>
        <span className="font-mono-code text-[10px]" style={{ color: 'var(--text-faint)' }}>
          {book?.shortName} {note.chapter}:{note.verse}
        </span>
      </div>

      {/* Main reading */}
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span
          className={`font-semibold text-sm ${
            note.source === 'masoretic-qk' ? 'font-hebrew text-base' : 'font-greek text-[15px]'
          }`}
        >
          {note.reading}
        </span>
        <div className="flex flex-wrap gap-1">
          {note.readingWitnesses.map((w, wi) => (
            <span
              key={wi}
              title={APPARATUS_SIGLA[w]?.name ?? w}
              className="px-1.5 py-0.2 rounded text-[10px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>

      {/* Variant readings */}
      {note.variants.length > 0 && (
        <div
          className="pl-2.5 border-l-2 space-y-1.5"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          {note.variants.map((v, vi) => (
            <div key={vi} className="flex flex-wrap items-baseline gap-1.5">
              {v.marker && (
                <span
                  className="font-mono-code font-bold px-1 rounded text-[11px]"
                  style={{
                    backgroundColor: 'var(--accent-2-soft)',
                    color: 'var(--accent-2)',
                  }}
                >
                  {v.marker}
                </span>
              )}
              <span
                className={
                  note.source === 'masoretic-qk'
                    ? 'font-hebrew text-base'
                    : note.source === 'tischendorf-spurious'
                    ? 'font-english italic'
                    : 'font-greek text-[15px]'
                }
              >
                {v.text}
              </span>
              <div className="flex flex-wrap gap-1">
                {v.witnesses.map((w, wi) => (
                  <span
                    key={wi}
                    title={APPARATUS_SIGLA[w]?.name ?? w}
                    className="px-1.5 py-0.2 rounded text-[10px] font-medium"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                  >
                    {w}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {note.explanation && (
        <p className="text-[11px] leading-relaxed m-0" style={{ color: 'var(--text-muted)' }}>
          {note.explanation}
        </p>
      )}
    </div>
  );

  return (
    <aside
      data-testid="inspector-panel"
      className="fixed inset-x-0 bottom-0 h-[55vh] lg:static lg:h-auto lg:w-[410px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l flex flex-col z-40"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--shadow-lg)',
      }}
    >
      {/* Inspector Tabs Header */}
      <div
        className="px-3 pt-2.5 pb-0 border-b flex items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="inspector-tab-word"
            onClick={() => onTabChange('word')}
            className="px-2.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              borderColor: activeTab === 'word' ? 'var(--accent)' : 'transparent',
              color: activeTab === 'word' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>Word Info</span>
          </button>

          <button
            type="button"
            data-testid="inspector-tab-apparatus"
            onClick={() => onTabChange('apparatus')}
            className="px-2.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              borderColor: activeTab === 'apparatus' ? 'var(--accent)' : 'transparent',
              color: activeTab === 'apparatus' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Apparatus</span>
            {apparatusNotes.length > 0 && (
              <span
                className="text-[10px] px-1.5 py-0.2 rounded-full font-bold"
                style={{ backgroundColor: 'var(--accent-2-soft)', color: 'var(--accent-2)' }}
              >
                {apparatusNotes.length}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="inspector-tab-commentary"
            onClick={() => onTabChange('commentary')}
            className="px-2.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              borderColor: activeTab === 'commentary' ? 'var(--accent)' : 'transparent',
              color: activeTab === 'commentary' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Commentary</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 mb-1 rounded-lg lg:hidden cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ================= WORD INFO TAB ================= */}
        {activeTab === 'word' && (
          <>
            {!selectedWord ? (
              <div className="py-10 text-center space-y-3">
                <div
                  className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--accent)' }}
                >
                  <Info className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold">Word &amp; Verse Inspector</div>
                <p
                  className="text-xs leading-relaxed max-w-xs mx-auto"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {langSettings.onHover === 'none' && langSettings.onClick === 'none' ? (
                    <>
                      Hover and click inspection are currently disabled for{' '}
                      <strong className="capitalize">{language}</strong>.
                    </>
                  ) : (
                    <>
                      {langSettings.onHover === 'info' && 'Hover over '}
                      {langSettings.onHover === 'info' && langSettings.onClick === 'info' && 'or '}
                      {langSettings.onClick === 'info' && 'click '}
                      any word to see full morphological parsing, glosses from your selected
                      lexicons
                      {langSettings.showReferenceVerseInInfo
                        ? `, the whole verse in ${refVersionInfo?.shortName ?? langSettings.referenceVersionId}`
                        : ''}
                      , apparatus notes, and commentaries.
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Configure {language} settings</span>
                </button>
              </div>
            ) : (
              <>
                {/* Pinning Status Bar */}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {book?.name} {selectedWord.chapter}:{selectedWord.verse}
                  </span>
                  {selectedWord.pinned ? (
                    <button
                      type="button"
                      onClick={onUnpinWord}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      title="Click to unpin so hovering resumes updating"
                    >
                      <Pin className="w-3 h-3" />
                      <span>Pinned · Unpin</span>
                    </button>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: 'var(--text-faint)' }}
                    >
                      <PinOff className="w-3 h-3" />
                      <span>Hovering · Click word to pin</span>
                    </span>
                  )}
                </div>

                {/* English Verse/Word Context Card */}
                {token && token.language === 'english' && (
                  <div
                    className="rounded-2xl border p-3.5 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-english text-lg font-semibold">
                        {token.surface}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSearchLemma(token.bare)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] cursor-pointer"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Search className="w-3 h-3" />
                        <span>Find in cached text</span>
                      </button>
                    </div>
                    <p className="text-xs font-english italic m-0" style={{ color: 'var(--text-muted)' }}>
                      {selectedWord.verseText}
                    </p>
                  </div>
                )}

                {/* Word Hero Card (Greek & Hebrew) */}
                {token && token.language !== 'english' && (
                  <div
                    className="rounded-2xl border p-4 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          dir={token.language === 'hebrew' ? 'rtl' : 'ltr'}
                          className={`font-semibold leading-snug ${
                            token.language === 'hebrew'
                              ? 'font-hebrew text-3xl'
                              : 'font-greek text-2xl'
                          }`}
                        >
                          {token.normalized}
                        </div>
                        {langSettings.showTransliteration && token.translit && (
                          <div
                            className="text-sm italic mt-0.5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {token.translit}
                          </div>
                        )}
                      </div>

                      {/* Strong's pill */}
                      {langSettings.showStrongs && (token.strongs || lexResult?.resolvedStrongs) && (
                        <button
                          type="button"
                          onClick={() =>
                            onSearchLemma(token.strongs || lexResult?.resolvedStrongs || '')
                          }
                          className="px-2 py-1 rounded-lg font-mono-code text-xs font-semibold shrink-0 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent-2-soft)',
                            color: 'var(--accent-2)',
                          }}
                          title="Search all occurrences of this Strong's number"
                        >
                          {token.strongs || lexResult?.resolvedStrongs}
                        </button>
                      )}
                    </div>

                    {/* Primary Gloss Highlight */}
                    {lexResult?.primaryGloss ? (
                      <div
                        className="px-3 py-2 rounded-xl text-sm font-medium"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--text)',
                        }}
                      >
                        “{lexResult.primaryGloss}”
                      </div>
                    ) : downloadingLexiconId ? (
                      <div
                        className="px-3 py-2 rounded-xl text-xs flex items-center gap-2"
                        style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Downloading lexicon for glosses...</span>
                      </div>
                    ) : null}

                    {/* Lemma + Quick Search Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onSearchLemma(
                            token.language === 'hebrew' && token.strongs
                              ? token.strongs
                              : `lemma:${lexResult?.resolvedLemma || token.lemma}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition-colors"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text)',
                        }}
                        title="Find all occurrences of this lexical form"
                      >
                        <Search className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                        <span style={{ color: 'var(--text-faint)' }}>Lemma:</span>
                        <span
                          className={
                            token.language === 'hebrew'
                              ? 'font-hebrew text-sm font-semibold'
                              : 'font-greek text-sm font-semibold'
                          }
                        >
                          {lexResult?.resolvedLemma || token.lemma}
                        </span>
                      </button>

                      {token.morph && (
                        <button
                          type="button"
                          onClick={() => {
                            const parts = [
                              token.morph?.person ? `${token.morph.person} person` : '',
                              token.morph?.number ?? '',
                              token.morph?.stem ?? '',
                              token.morph?.conjugation?.split(' ')[0] ?? '',
                              token.morph?.tense ?? '',
                              token.morph?.voice ?? '',
                              token.morph?.mood ?? '',
                              token.morph?.case ?? '',
                              token.morph?.gender ?? '',
                              !token.morph?.tense && !token.morph?.stem ? token.morph?.pos : '',
                            ]
                              .filter(Boolean)
                              .join(' ');
                            onSearchMorph(parts || token.morph!.raw);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-muted)',
                          }}
                          title="Search for words with this grammatical parsing"
                        >
                          <Search className="w-3 h-3" />
                          <span>Same parsing</span>
                        </button>
                      )}
                    </div>

                    {/* Hebrew prefixes & Ketiv/Qere */}
                    {token.prefixLemmas && token.prefixLemmas.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {token.prefixLemmas.map((pl, pi) => (
                          <span
                            key={pi}
                            className="text-[11px] px-2 py-0.5 rounded-md"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            Prefix: {HEBREW_PREFIX_LABELS[pl] ?? pl}
                          </span>
                        ))}
                      </div>
                    )}

                    {token.qereSurface && (
                      <div
                        className="rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between"
                        style={{
                          backgroundColor: 'var(--accent-2-soft)',
                          color: 'var(--accent-2)',
                        }}
                      >
                        <span className="font-semibold">Masoretic Qere (marginal reading):</span>
                        <span className="font-hebrew text-lg font-semibold">
                          {token.qereSurface}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Morphological Parsing Breakdown */}
                {token?.morph && (
                  <div
                    className="rounded-2xl border p-3.5 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        Morphological Parsing
                      </span>
                      <code
                        className="text-[11px] px-1.5 py-0.5 rounded font-mono-code"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {token.morph.raw}
                      </code>
                    </div>

                    <div className="text-sm font-medium leading-snug">{token.morph.summary}</div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'POS', val: token.morph.pos },
                        { label: 'Lang', val: token.morph.lang === 'Aramaic' ? 'Aramaic' : undefined },
                        { label: 'Stem', val: token.morph.stem },
                        { label: 'Conj', val: token.morph.conjugation },
                        { label: 'Tense', val: token.morph.tense },
                        { label: 'Voice', val: token.morph.voice },
                        { label: 'Mood', val: token.morph.mood },
                        { label: 'Case', val: token.morph.case },
                        { label: 'Person', val: token.morph.person },
                        { label: 'Gender', val: token.morph.gender },
                        { label: 'Number', val: token.morph.number },
                        { label: 'State', val: token.morph.state },
                        { label: 'Degree', val: token.morph.degree },
                        { label: 'Suffix', val: token.morph.suffix },
                      ]
                        .filter((f) => Boolean(f.val))
                        .map((f) => (
                          <span
                            key={f.label}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border"
                            style={{
                              borderColor: 'var(--border)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <span style={{ color: 'var(--text-faint)' }}>{f.label}:</span>
                            <span className="font-semibold">{f.val}</span>
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {/* Whole Verse in Preferred Reference Version (configured per language!) */}
                {langSettings.showReferenceVerseInInfo && (
                  <div
                    data-testid="reference-verse-card"
                    className="rounded-2xl border p-3.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-faint)' }}
                        >
                          Verse Translation ({book?.shortName} {selectedWord.chapter}:
                          {selectedWord.verse})
                        </span>
                      </div>

                      <select
                        value={langSettings.referenceVersionId}
                        onChange={(e) => onChangeReferenceVersion(e.target.value)}
                        className="text-xs font-semibold rounded-md border px-1.5 py-0.5 cursor-pointer outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--accent)',
                        }}
                        aria-label="Reference verse version"
                      >
                        {compatibleRefVersions.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.shortName}
                          </option>
                        ))}
                      </select>
                    </div>

                    {referenceLoading ? (
                      <div
                        className="text-xs flex items-center gap-2 py-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Loading {refVersionInfo?.shortName}...</span>
                      </div>
                    ) : referenceVerse ? (
                      <p
                        dir={refVersionInfo?.direction ?? 'ltr'}
                        className={`m-0 leading-relaxed ${
                          refVersionInfo?.language === 'hebrew'
                            ? 'font-hebrew text-xl'
                            : refVersionInfo?.language === 'greek'
                            ? 'font-greek text-base'
                            : 'font-english text-[15px]'
                        }`}
                      >
                        {referenceVerse.text}
                      </p>
                    ) : (
                      <p className="text-xs italic m-0" style={{ color: 'var(--text-faint)' }}>
                        Verse not available in {refVersionInfo?.name}.
                      </p>
                    )}
                  </div>
                )}

                {/* Enabled Lexicons Section */}
                {token && token.language !== 'english' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        Lexicons ({lexResult?.entries.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="text-[11px] font-medium cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        Configure lexicons
                      </button>
                    </div>

                    {lexResult && lexResult.entries.length > 0 ? (
                      lexResult.entries.map(({ lexiconId, lexiconName, entry }) => {
                        const isLong = entry.definition.length > 340;
                        const isExpanded = expandedLexicons[lexiconId] ?? !isLong;
                        const displayDef =
                          isExpanded || !isLong
                            ? entry.definition
                            : `${entry.definition.slice(0, 320)}…`;

                        return (
                          <div
                            key={lexiconId}
                            className="rounded-2xl border p-3.5 space-y-1.5"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="text-xs font-semibold"
                                style={{ color: 'var(--accent)' }}
                              >
                                {lexiconName}
                              </span>
                              <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-faint)' }}>
                                {entry.occurrences !== undefined && (
                                  <span>{entry.occurrences}× in NT</span>
                                )}
                                {entry.strongs && (
                                  <span className="font-mono-code">{entry.strongs}</span>
                                )}
                              </div>
                            </div>

                            {entry.gloss && (
                              <div className="text-xs font-semibold">{entry.gloss}</div>
                            )}

                            <div
                              onClick={handleLexiconClick}
                              className="lexicon-body text-xs leading-relaxed whitespace-pre-line"
                              style={{ color: 'var(--text-muted)' }}
                              dangerouslySetInnerHTML={{ __html: displayDef }}
                            />

                            {entry.derivation && (
                              <div
                                className="text-[11px] pt-1 border-t"
                                style={{
                                  borderColor: 'var(--border)',
                                  color: 'var(--text-faint)',
                                }}
                              >
                                <strong>Derivation:</strong> {entry.derivation}
                              </div>
                            )}

                            {entry.kjvUsage && (
                              <div
                                className="text-[11px]"
                                style={{ color: 'var(--text-faint)' }}
                              >
                                <strong>KJV Usage:</strong> {entry.kjvUsage}
                              </div>
                            )}

                            {isLong && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLexicons((prev) => ({
                                    ...prev,
                                    [lexiconId]: !isExpanded,
                                  }))
                                }
                                className="text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 pt-0.5"
                                style={{ color: 'var(--accent)' }}
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronDown className="w-3 h-3" /> Show less
                                  </>
                                ) : (
                                  <>
                                    <ChevronRight className="w-3 h-3" /> Read full entry
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div
                        className="rounded-xl border p-3 text-xs"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        No entry found in currently downloaded lexicons for this word.
                      </div>
                    )}

                    {/* Quick download buttons for additional scholarly lexicons */}
                    {missingEnabledLexicons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {missingEnabledLexicons.map((lex) => {
                          if (!lex) return null;
                          const isBusy = downloadingLexiconId === lex.id;
                          return (
                            <button
                              key={lex.id}
                              type="button"
                              disabled={Boolean(downloadingLexiconId)}
                              onClick={() => onDownloadLexicon(lex.id)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer disabled:opacity-50"
                              style={{
                                borderColor: 'var(--border)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--text)',
                              }}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                              )}
                              <span>
                                Get {lex.shortName} ({lex.estimatedSize})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Verse Apparatus Preview */}
                {langSettings.showApparatusInInfo && verseApparatus.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        Textual Apparatus ({verseApparatus.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => onTabChange('apparatus')}
                        className="text-[11px] font-medium cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        All chapter variants →
                      </button>
                    </div>
                    {verseApparatus.map((n, i) => renderApparatusCard(n, i))}
                  </div>
                )}

                {/* Inline Verse Commentary Preview */}
                {langSettings.showCommentaryInInfo && verseCommentaries.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        Commentary ({book?.shortName} {selectedWord.chapter}:{selectedWord.verse})
                      </span>
                      <button
                        type="button"
                        onClick={() => onTabChange('commentary')}
                        className="text-[11px] font-medium cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        Full commentary →
                      </button>
                    </div>
                    {verseCommentaries.map((c) => (
                      <div
                        key={`${c.commentaryId}-${c.verse}`}
                        className="rounded-xl border p-3 space-y-1.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                          {c.commentaryName}
                        </div>
                        <p
                          className="text-xs leading-relaxed m-0 line-clamp-6"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {c.paragraphs.join('\n\n')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ================= APPARATUS TAB ================= */}
        {activeTab === 'apparatus' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">
                  Textual Apparatus — {book?.shortName} {chapter}
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {book?.testament === 'NT'
                    ? 'Open-source SBLGNT Critical Apparatus (CC BY 4.0) & Tischendorf notes'
                    : 'Open-source Masoretic Qere / Ketiv textual notes (OSHB / WLC)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSiglaLegend((s) => !s)}
                className="text-[11px] px-2 py-1 rounded-lg border font-medium cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
              >
                {showSiglaLegend ? 'Hide Legend' : 'Sigla Key'}
              </button>
            </div>

            {showSiglaLegend && (
              <div
                className="rounded-xl border p-3 text-[11px] space-y-1.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
              >
                <div className="font-semibold mb-1">Critical Apparatus Sigla</div>
                {Object.entries(APPARATUS_SIGLA).map(([sig, info]) => (
                  <div key={sig} className="flex gap-2">
                    <span
                      className="font-mono-code font-bold shrink-0 w-14"
                      style={{ color: 'var(--accent)' }}
                    >
                      {sig}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      <strong style={{ color: 'var(--text)' }}>{info.name}</strong> — {info.desc}
                    </span>
                  </div>
                ))}
                <div className="pt-1 border-t" style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}>
                  <strong>+</strong> addition · <strong>–</strong> omission · <strong>]</strong> separates main text reading from variant(s)
                </div>
              </div>
            )}

            {apparatusLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading textual apparatus...</span>
              </div>
            ) : apparatusNotes.length === 0 ? (
              <div
                className="rounded-xl border p-5 text-center text-xs space-y-1.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                <div className="font-semibold" style={{ color: 'var(--text)' }}>
                  No recorded apparatus variants in {book?.name} {chapter}
                </div>
                <p className="m-0">
                  {book?.testament === 'OT'
                    ? 'Masoretic Qere/Ketiv notes are extracted automatically whenever an OSHB Hebrew book is loaded.'
                    : 'All editions compared by SBLGNT agree on this chapter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {apparatusNotes.map((note, idx) => renderApparatusCard(note, idx))}
              </div>
            )}
          </div>
        )}

        {/* ================= COMMENTARY TAB ================= */}
        {activeTab === 'commentary' && (
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">
                Commentaries — {book?.shortName} {chapter}
              </h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Lazily fetched per chapter &amp; cached offline. Toggle commentaries below:
              </p>
            </div>

            {/* Quick Commentary Selector Chips */}
            <div className="flex flex-wrap gap-1.5">
              {COMMENTARIES.filter((c) => !book || c.testaments.includes(book.testament)).map((c) => {
                const enabled = langSettings.enabledCommentaries.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onToggleCommentary(c.id)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: enabled ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: enabled ? 'var(--accent)' : 'var(--border)',
                      color: enabled ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {c.shortName}
                  </button>
                );
              })}
            </div>

            {commentariesLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Downloading chapter commentaries...</span>
              </div>
            ) : commentaries.length === 0 ? (
              <div
                className="rounded-xl border p-5 text-center text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                {langSettings.enabledCommentaries.length === 0
                  ? 'Enable one or more commentaries above to read notes for this chapter.'
                  : `No commentary entries available for ${book?.name} ${chapter} in the selected commentaries.`}
              </div>
            ) : (
              <div className="space-y-3">
                {commentaries.map((c, idx) => (
                  <div
                    key={`${c.commentaryId}-${c.verse}-${idx}`}
                    className="rounded-xl border p-3.5 space-y-2"
                    style={{
                      backgroundColor:
                        selectedWord && selectedWord.verse === c.verse
                          ? 'var(--bg-elevated)'
                          : 'var(--bg)',
                      borderColor:
                        selectedWord && selectedWord.verse === c.verse
                          ? 'var(--accent)'
                          : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        {c.commentaryName}
                      </span>
                      <span
                        className="text-[11px] font-mono-code px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                      >
                        {c.verse === 0 ? 'Intro' : `v. ${c.verse}`}
                      </span>
                    </div>
                    <div
                      className="text-xs leading-relaxed space-y-2"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {c.paragraphs.map((p, pi) => (
                        <p key={pi} className="m-0">
                          {p}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer hint for Lexicons available */}
      {activeTab === 'word' && availableLexiconsForLang.length > 0 && (
        <div
          className="px-4 py-2 border-t text-[11px] flex items-center justify-between shrink-0"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-faint)',
          }}
        >
          <span>
            Active lexicons:{' '}
            {langSettings.enabledLexicons
              .filter((id) => downloadedLexicons.has(id))
              .map((id) => LEXICON_BY_ID.get(id)?.shortName)
              .filter(Boolean)
              .join(', ') || 'None downloaded yet'}
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-medium cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            Manage
          </button>
        </div>
      )}
    </aside>
  );
};
