import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Filter,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { BOOK_BY_ID } from '../data/books';
import { VERSIONS, VERSION_BY_ID } from '../data/catalog';
import { downloadAllBooksForVersion } from '../services/dataService';
import {
  runInstantSearch,
  type MorphFilter,
  type SearchMode,
  type SearchResultBundle,
} from '../services/searchEngine';
import type { SearchHit } from '../types';

interface SearchModalProps {
  open: boolean;
  initialQuery?: string;
  initialMode?: SearchMode;
  activeVersionId: string;
  onClose: () => void;
  onSelectHit: (hit: SearchHit) => void;
  onCacheUpdated: () => void;
}

const GREEK_EXAMPLES = [
  'first person singular aorist active indicative',
  'aorist passive participle nominative masculine',
  'lemma:ἀγαπάω',
  'V-AAI-3S',
  'ἐξῆλθεν',
  'G3056',
  'shepherd',
];

const HEBREW_EXAMPLES = [
  'qal wayyiqtol 3ms',
  'hiphil imperfect',
  'piel perfect',
  'noun feminine singular construct',
  'H430',
  'בראשית',
  'pronominal suffix',
];

const ENGLISH_EXAMPLES = ['shepherd', 'manger', 'goodwill', 'in the beginning'];

const GREEK_PILLS = {
  pos: ['Verb', 'Noun', 'Adjective', 'Article', 'Pronoun', 'Preposition', 'Conjunction', 'Adverb'],
  tense: ['Present', 'Imperfect', 'Future', 'Aorist', 'Perfect', 'Pluperfect'],
  voice: ['Active', 'Middle', 'Passive'],
  mood: ['Indicative', 'Subjunctive', 'Optative', 'Imperative', 'Infinitive', 'Participle'],
  person: ['1st', '2nd', '3rd'],
  number: ['Singular', 'Plural'],
  case: ['Nominative', 'Genitive', 'Dative', 'Accusative', 'Vocative'],
  gender: ['Masculine', 'Feminine', 'Neuter'],
};

const HEBREW_PILLS = {
  pos: ['Verb', 'Noun', 'Adjective', 'Pronoun', 'Preposition', 'Conjunction', 'Adverb'],
  stem: ['Qal', 'Niphal', 'Piel', 'Pual', 'Hiphil', 'Hophal', 'Hithpael'],
  conjugation: [
    'Perfect',
    'Imperfect',
    'Wayyiqtol',
    'Weqatal',
    'Imperative',
    'Jussive',
    'Cohortative',
    'Participle',
    'Infinitive Construct',
    'Infinitive Absolute',
  ],
  person: ['1st', '2nd', '3rd'],
  gender: ['Masculine', 'Feminine', 'Common'],
  number: ['Singular', 'Plural', 'Dual'],
  state: ['Absolute', 'Construct'],
};

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  initialQuery = '',
  initialMode = 'smart',
  activeVersionId,
  onClose,
  onSelectHit,
  onCacheUpdated,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState<SearchMode>(initialMode);
  const [versionId, setVersionId] = useState(activeVersionId);
  const [bookFilter, setBookFilter] = useState<number | null>(null);
  const [exactDiacritics, setExactDiacritics] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderMorph, setBuilderMorph] = useState<MorphFilter>({});
  const [results, setResults] = useState<SearchResultBundle | null>(null);
  const [searching, setSearching] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
    book: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setVersionId(activeVersionId);
      setBookFilter(null);
      if (initialQuery !== undefined) {
        setQuery(initialQuery);
      }
      setMode(initialMode);
      setShowBuilder(initialMode === 'morph');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initialQuery, initialMode, activeVersionId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Run instant search whenever query, mode, version, bookFilter, diacritics, or builder changes!
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSearching(true);

    runInstantSearch({
      versionId,
      query,
      mode,
      builderMorph,
      bookIdFilter: bookFilter,
      exactDiacritics,
      maxResults: 250,
    }).then((bundle) => {
      if (!cancelled) {
        setResults(bundle);
        setSearching(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, versionId, query, mode, builderMorph, bookFilter, exactDiacritics, bulkProgress?.done]);

  if (!open) return null;

  const version = VERSION_BY_ID.get(versionId);
  const language = version?.language ?? 'greek';
  const examples =
    language === 'greek'
      ? GREEK_EXAMPLES
      : language === 'hebrew'
      ? HEBREW_EXAMPLES
      : ENGLISH_EXAMPLES;

  const togglePill = <K extends keyof MorphFilter>(field: K, value: MorphFilter[K]) => {
    setBuilderMorph((prev) => ({
      ...prev,
      [field]: prev[field] === value ? undefined : value,
    }));
  };

  const clearAll = () => {
    setQuery('');
    setBuilderMorph({});
    setBookFilter(null);
  };

  const handleBulkDownload = async () => {
    if (bulkProgress) {
      abortRef.current?.abort();
      setBulkProgress(null);
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBulkProgress({ done: 0, total: results?.totalVersionBooks ?? 27, book: 'Starting...' });
    try {
      await downloadAllBooksForVersion(
        versionId,
        (done, total, bookName) => {
          setBulkProgress({ done, total, book: bookName });
        },
        ctrl.signal
      );
      onCacheUpdated();
    } finally {
      setBulkProgress(null);
      abortRef.current = null;
    }
  };

  const renderHighlightedVerse = (hit: SearchHit) => {
    const hitSet = new Set(hit.matchedTokenIndices);
    const isRtl = hit.language === 'hebrew';
    const fontCls =
      hit.language === 'greek'
        ? 'font-greek text-[17px]'
        : hit.language === 'hebrew'
        ? 'font-hebrew text-xl'
        : 'font-english text-[15px]';

    return (
      <p dir={isRtl ? 'rtl' : 'ltr'} className={`${fontCls} leading-relaxed m-0`}>
        {hit.tokens.map((tok, idx) => (
          <React.Fragment key={idx}>
            {hitSet.has(idx) ? (
              <mark
                className="rounded px-1 py-0.5 font-semibold"
                style={{
                  backgroundColor: 'var(--search-hit)',
                  color: 'var(--text)',
                }}
              >
                {tok.surface}
              </mark>
            ) : (
              <span>{tok.surface}</span>
            )}
            {tok.trailingJoiner ? '' : ' '}
          </React.Fragment>
        ))}
      </p>
    );
  };

  const canBulkDownload =
    version &&
    version.granularity === 'book' &&
    results &&
    results.searchedBooksCount < results.totalVersionBooks;

  const hasAnyBuilderFilter = Object.values(builderMorph).some(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-8 px-2.5 sm:px-4 pb-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.54)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        data-testid="search-modal"
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Input Header */}
        <div
          className="p-3.5 sm:p-4 border-b space-y-3 shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <div
              className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <input
                ref={inputRef}
                data-testid="search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  language === 'greek'
                    ? 'Search lemma, exact form, Strong’s, or grammar (e.g. "first person singular aorist active indicative")...'
                    : language === 'hebrew'
                    ? 'Search Hebrew form, Strong’s (H430), or grammar (e.g. "qal wayyiqtol 3ms", "hiphil imperfect")...'
                    : 'Search English text...'
                }
                className="w-full bg-transparent outline-none text-sm"
                style={{ color: 'var(--text)' }}
              />
              {(query || hasAnyBuilderFilter) && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs px-1.5 py-0.5 rounded cursor-pointer"
                  style={{ color: 'var(--text-faint)' }}
                  title="Clear search"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Controls row: Mode, Version, Morphology Builder Toggle, Exact Diacritics */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'smart', label: 'Smart' },
                  { id: 'lemma', label: 'Lemma' },
                  { id: 'exact', label: 'Exact Form' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === m.id ? 'var(--accent-soft)' : 'transparent',
                    borderColor: mode === m.id ? 'var(--accent)' : 'var(--border)',
                    color: mode === m.id ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {m.label}
                </button>
              ))}

              {version?.hasMorphology && (
                <button
                  type="button"
                  data-testid="morph-builder-toggle"
                  onClick={() => setShowBuilder((s) => !s)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor:
                      showBuilder || hasAnyBuilderFilter ? 'var(--accent-2-soft)' : 'transparent',
                    borderColor:
                      showBuilder || hasAnyBuilderFilter ? 'var(--accent-2)' : 'var(--border)',
                    color:
                      showBuilder || hasAnyBuilderFilter ? 'var(--accent-2)' : 'var(--text-muted)',
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Morph Builder</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={versionId}
                onChange={(e) => {
                  setVersionId(e.target.value);
                  setBookFilter(null);
                  setBuilderMorph({});
                }}
                className="text-xs font-semibold rounded-lg border px-2 py-1 outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                aria-label="Search version"
              >
                {VERSIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.shortName} — {v.name}
                  </option>
                ))}
              </select>

              {language !== 'english' && (
                <label
                  className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <input
                    type="checkbox"
                    checked={exactDiacritics}
                    onChange={(e) => setExactDiacritics(e.target.checked)}
                    className="accent-current"
                  />
                  <span>Exact accents/vowels</span>
                </label>
              )}
            </div>
          </div>

          {/* Interactive Morphology Pill Builder */}
          {showBuilder && version?.hasMorphology && (
            <div
              className="rounded-xl border p-3 space-y-2.5 text-xs max-h-56 overflow-y-auto"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                  <span>
                    Interactive {language === 'greek' ? 'Greek' : 'Hebrew'} Morphology Filter
                  </span>
                </span>
                {hasAnyBuilderFilter && (
                  <button
                    type="button"
                    onClick={() => setBuilderMorph({})}
                    className="text-[11px] font-medium cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Reset filters
                  </button>
                )}
              </div>

              {language === 'greek'
                ? (
                    [
                      { key: 'pos', label: 'POS', opts: GREEK_PILLS.pos },
                      { key: 'tense', label: 'Tense', opts: GREEK_PILLS.tense },
                      { key: 'voice', label: 'Voice', opts: GREEK_PILLS.voice },
                      { key: 'mood', label: 'Mood', opts: GREEK_PILLS.mood },
                      { key: 'person', label: 'Person', opts: GREEK_PILLS.person },
                      { key: 'number', label: 'Number', opts: GREEK_PILLS.number },
                      { key: 'case', label: 'Case', opts: GREEK_PILLS.case },
                      { key: 'gender', label: 'Gender', opts: GREEK_PILLS.gender },
                    ] as const
                  ).map((row) => (
                    <div key={row.key} className="flex flex-wrap items-center gap-1">
                      <span
                        className="w-14 shrink-0 text-[11px] font-semibold"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        {row.label}
                      </span>
                      {row.opts.map((opt) => {
                        const active = builderMorph[row.key] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => togglePill(row.key, opt)}
                            className="px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border)',
                              color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ))
                : (
                    [
                      { key: 'pos', label: 'POS', opts: HEBREW_PILLS.pos },
                      { key: 'stem', label: 'Stem', opts: HEBREW_PILLS.stem },
                      { key: 'conjugation', label: 'Conj', opts: HEBREW_PILLS.conjugation },
                      { key: 'person', label: 'Person', opts: HEBREW_PILLS.person },
                      { key: 'gender', label: 'Gender', opts: HEBREW_PILLS.gender },
                      { key: 'number', label: 'Number', opts: HEBREW_PILLS.number },
                      { key: 'state', label: 'State', opts: HEBREW_PILLS.state },
                    ] as const
                  ).map((row) => (
                    <div key={row.key} className="flex flex-wrap items-center gap-1">
                      <span
                        className="w-14 shrink-0 text-[11px] font-semibold"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        {row.label}
                      </span>
                      {row.opts.map((opt) => {
                        const active = builderMorph[row.key] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => togglePill(row.key, opt)}
                            className="px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border)',
                              color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ))}
            </div>
          )}

          {/* Quick Examples */}
          {!query && !hasAnyBuilderFilter && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span style={{ color: 'var(--text-faint)' }}>Try:</span>
              {examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setMode('smart');
                    setQuery(ex);
                  }}
                  className="px-2 py-0.5 rounded-md border text-[11px] cursor-pointer transition-colors hover:opacity-80"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {ex}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Coverage & Pre-download Banner */}
        <div
          className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>
              Searching{' '}
              <strong style={{ color: 'var(--text)' }}>
                {results?.searchedBooksCount ?? 0}
              </strong>{' '}
              of {results?.totalVersionBooks ?? 27} cached book(s) in{' '}
              <strong>{version?.shortName}</strong>
            </span>
            {results && results.totalHits > 0 && (
              <span
                className="px-2 py-0.5 rounded-full font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {results.totalHits.toLocaleString()} verse hit{results.totalHits === 1 ? '' : 's'} (
                {results.durationMs.toFixed(1)} ms)
              </span>
            )}
            {results && results.parsed.interpretedBadges.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {results.parsed.interpretedBadges.map((b) => (
                  <span
                    key={b}
                    className="px-1.5 py-0.2 rounded text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--accent-2-soft)', color: 'var(--accent-2)' }}
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          {canBulkDownload && (
            <button
              type="button"
              onClick={handleBulkDownload}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              {bulkProgress ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>
                    {bulkProgress.done}/{bulkProgress.total} ({bulkProgress.book}) · Cancel
                  </span>
                </>
              ) : (
                <>
                  <Download className="w-3 h-3" />
                  <span>Download all {results.totalVersionBooks} books for full search</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Book distribution filter chips */}
        {results && results.bookCounts.length > 1 && (
          <div
            className="px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto shrink-0"
            style={{ borderColor: 'var(--border)' }}
          >
            <Filter className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-faint)' }} />
            <button
              type="button"
              onClick={() => setBookFilter(null)}
              className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 cursor-pointer"
              style={{
                backgroundColor: bookFilter === null ? 'var(--accent)' : 'var(--bg-elevated)',
                color: bookFilter === null ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              All ({results.totalHits})
            </button>
            {results.bookCounts.map((bc) => (
              <button
                key={bc.bookId}
                type="button"
                onClick={() => setBookFilter(bookFilter === bc.bookId ? null : bc.bookId)}
                className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 cursor-pointer"
                style={{
                  backgroundColor:
                    bookFilter === bc.bookId ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: bookFilter === bc.bookId ? 'var(--accent-text)' : 'var(--text-muted)',
                }}
              >
                {bc.bookName} ({bc.count})
              </button>
            ))}
          </div>
        )}

        {/* Instant Results List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
          {searching && !results ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Searching...</span>
            </div>
          ) : !query.trim() && !hasAnyBuilderFilter ? (
            <div className="py-12 text-center space-y-2" style={{ color: 'var(--text-muted)' }}>
              <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Instant Morphology, Lexical, &amp; Text Search
              </div>
              <p className="text-xs max-w-md mx-auto leading-relaxed">
                Type a natural-language parsing like{' '}
                <strong>“first person singular aorist active indicative”</strong>, a lemma like{' '}
                <strong>lemma:ἀγαπάω</strong>, a Strong’s number (<strong>G25</strong>,{' '}
                <strong>H7225</strong>), an exact inflected word, or open the{' '}
                <strong>Morph Builder</strong> above.
              </p>
            </div>
          ) : results && results.hits.length === 0 ? (
            <div className="py-12 text-center space-y-2" style={{ color: 'var(--text-muted)' }}>
              <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                No matches in currently cached books
              </div>
              <p className="text-xs max-w-md mx-auto">
                {results.searchedBooksCount < results.totalVersionBooks
                  ? `Only ${results.searchedBooksCount} of ${results.totalVersionBooks} books in ${version?.shortName} are downloaded so far. Download all books above to search the entire testament.`
                  : 'Try loosening one of your morphology constraints or turning off exact diacritics.'}
              </p>
            </div>
          ) : (
            results?.hits.map((hit, idx) => {
              const book = BOOK_BY_ID.get(hit.bookId);
              return (
                <button
                  key={`${hit.bookId}-${hit.chapter}-${hit.verse}-${idx}`}
                  type="button"
                  data-testid={`search-hit-${idx}`}
                  onClick={() => {
                    onSelectHit(hit);
                    onClose();
                  }}
                  className="w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1.5 hover:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                      {book?.name} {hit.chapter}:{hit.verse}
                    </span>
                    {hit.matchedToken?.morph && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className="px-2 py-0.5 rounded-md font-medium"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {hit.matchedToken.morph.summary}
                        </span>
                        <span
                          className={`font-semibold ${
                            hit.language === 'hebrew' ? 'font-hebrew text-sm' : 'font-greek text-xs'
                          }`}
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {hit.matchedToken.lemma}
                        </span>
                      </div>
                    )}
                  </div>
                  {renderHighlightedVerse(hit)}
                </button>
              );
            })
          )}
          {results && results.totalHits > results.hits.length && (
            <div className="text-center text-xs py-2" style={{ color: 'var(--text-faint)' }}>
              Showing first {results.hits.length} of {results.totalHits.toLocaleString()} matches.
              Filter by book above to narrow down.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
