import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Database, Download, Loader2, Trash2, X } from 'lucide-react';
import { LEXICONS, VERSIONS } from '../data/catalog';
import { clearAllCaches, getCacheSummary } from '../db/storage';
import {
  clearMemoryCaches,
  downloadAllBooksForVersion,
  getDownloadedLexiconMetas,
  removeVersionBooks,
} from '../services/dataService';
import type { LexiconMeta } from '../types';

interface LibraryModalProps {
  open: boolean;
  cachedBooksByVersion: Map<string, Set<number>>;
  downloadedLexicons: Set<string>;
  downloadingLexiconId: string | null;
  onDownloadLexicon: (lexiconId: string) => void;
  onRemoveLexicon: (lexiconId: string) => void;
  onCacheUpdated: () => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const LibraryModal: React.FC<LibraryModalProps> = ({
  open,
  cachedBooksByVersion,
  downloadedLexicons,
  downloadingLexiconId,
  onDownloadLexicon,
  onRemoveLexicon,
  onCacheUpdated,
  onClose,
}) => {
  const [summary, setSummary] = useState<{
    booksCount: number;
    chaptersCount: number;
    lexiconsCount: number;
    commentariesCount: number;
    apparatusCount: number;
    estimatedBytes: number;
  } | null>(null);
  const [lexMetas, setLexMetas] = useState<Map<string, LexiconMeta>>(new Map());
  const [bulkVersionId, setBulkVersionId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
    book: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refreshStats = async () => {
    const [sum, metas] = await Promise.all([getCacheSummary(), getDownloadedLexiconMetas()]);
    setSummary(sum);
    setLexMetas(new Map(metas.map((m) => [m.lexiconId, m])));
  };

  useEffect(() => {
    if (open) {
      refreshStats();
    }
  }, [open, cachedBooksByVersion, downloadedLexicons]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const originalVersions = VERSIONS.filter((v) => v.granularity === 'book');

  const handleBulkDownload = async (versionId: string) => {
    if (bulkVersionId === versionId) {
      abortRef.current?.abort();
      setBulkVersionId(null);
      setBulkProgress(null);
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBulkVersionId(versionId);
    setBulkProgress({ done: 0, total: 27, book: 'Starting...' });
    try {
      await downloadAllBooksForVersion(
        versionId,
        (done, total, book) => {
          setBulkProgress({ done, total, book });
        },
        ctrl.signal
      );
      onCacheUpdated();
      await refreshStats();
    } finally {
      setBulkVersionId(null);
      setBulkProgress(null);
      abortRef.current = null;
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all cached Bible texts, lexicons, commentaries, and apparatus?')) {
      return;
    }
    await clearAllCaches();
    clearMemoryCaches();
    onCacheUpdated();
    await refreshStats();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.54)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        data-testid="library-modal"
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-semibold">Offline Library &amp; Downloads</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Storage Summary */}
          <div
            className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
                Browser IndexedDB Cache
              </div>
              <div className="text-sm font-semibold">
                {summary ? formatBytes(summary.estimatedBytes) : '—'} stored locally for offline use
              </div>
              {summary && (
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {summary.booksCount} original-language book(s) · {summary.chaptersCount} English
                  chapter(s) · {summary.lexiconsCount} lexicon(s) · {summary.commentariesCount}{' '}
                  commentary chapter(s) · {summary.apparatusCount} apparatus set(s)
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Cache</span>
            </button>
          </div>

          {/* Offline Texts */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold">Bible Texts (Offline Downloads)</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Books download lazily as you open them (~15–120 KB each). Pre-download a full
                Testament or Bible for instant whole-corpus search and 100% offline reading.
              </p>
            </div>

            <div className="space-y-2">
              {originalVersions.map((v) => {
                const cachedCount = cachedBooksByVersion.get(v.id)?.size ?? 0;
                const totalBooks = v.testaments.length === 2 ? 66 : v.testaments.includes('NT') ? 27 : 39;
                const complete = cachedCount >= totalBooks;
                const isBusy = bulkVersionId === v.id;

                return (
                  <div
                    key={v.id}
                    className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold flex items-center gap-2 flex-wrap">
                        <span>{v.name}</span>
                        <span
                          className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                          style={{
                            backgroundColor: complete
                              ? 'var(--accent-soft)'
                              : 'var(--bg-elevated)',
                            color: complete ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                        >
                          {cachedCount} / {totalBooks} books
                        </span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {v.description}
                      </div>
                      <div className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>
                        License: {v.license}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!complete && (
                        <button
                          type="button"
                          disabled={Boolean(bulkVersionId) && !isBusy}
                          onClick={() => handleBulkDownload(v.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          {isBusy ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>
                                {bulkProgress?.done}/{bulkProgress?.total} · Cancel
                              </span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Download All</span>
                            </>
                          )}
                        </button>
                      )}
                      {cachedCount > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeVersionBooks(v.id);
                            onCacheUpdated();
                            await refreshStats();
                          }}
                          className="p-2 rounded-xl border cursor-pointer"
                          style={{ borderColor: 'var(--border)', color: 'var(--text-faint)' }}
                          title={`Remove cached ${v.shortName} books`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Lexicons */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold">Downloadable Greek &amp; Hebrew Lexicons</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Download multiple scholarly lexicons for offline use, then choose which ones appear
                in{' '}
                <span className="inline-flex items-center gap-0.5">
                  <span>Settings</span>
                  <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Greek / Hebrew</span>
                </span>.
              </p>
            </div>

            <div className="space-y-2">
              {LEXICONS.map((lex) => {
                const isDownloaded = downloadedLexicons.has(lex.id);
                const meta = lexMetas.get(lex.id);
                const isBusy = downloadingLexiconId === lex.id;

                return (
                  <div
                    key={lex.id}
                    className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold flex items-center gap-2 flex-wrap">
                        <span>{lex.name}</span>
                        <span
                          className="text-[10px] uppercase px-1.5 py-0.5 rounded font-bold"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {lex.language}
                        </span>
                        {isDownloaded && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium"
                            style={{ color: 'var(--accent)' }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {meta ? `${meta.entryCount.toLocaleString()} entries` : 'Cached'}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {lex.description}
                      </div>
                      <div className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>
                        Size: {lex.estimatedSize} · License: {lex.license}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isDownloaded ? (
                        <button
                          type="button"
                          onClick={() => onRemoveLexicon(lex.id)}
                          className="px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                          style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(downloadingLexiconId)}
                          onClick={() => onDownloadLexicon(lex.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>{isBusy ? 'Downloading...' : 'Download'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Open-Source Attribution */}
          <section
            className="rounded-xl border p-3.5 text-[11px] leading-relaxed space-y-1"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)',
            }}
          >
            <div className="font-semibold" style={{ color: 'var(--text)' }}>
              Open-Source Biblical Data Sources
            </div>
            <p className="m-0">
              Greek NT: MorphGNT SBLGNT (CC BY-SA 3.0 / SBLGNT EULA), CNTR Statistical Restoration
              GNT (CC BY 4.0), Tischendorf 8th Parsed, Robinson-Pierpont 2018 Byzantine Majority
              Text. Hebrew OT: Open Scriptures Hebrew Bible / Westminster Leningrad Codex (CC BY
              4.0 / Public Domain). Textual Apparatus: Faithlife SBLGNT Critical Apparatus (CC BY
              4.0), Masoretic Qere/Ketiv (OSHB), Tischendorf Spurious Passages. Lexicons: Dodson,
              Abbott-Smith (CC0), STEPBible TBESG &amp; TBESH (CC BY 4.0), Brown-Driver-Briggs
              (Open Scriptures), Strong’s. English Translations &amp; Commentaries: Free Use Bible
              API (bible.helloao.org).
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
