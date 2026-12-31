import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, X } from 'lucide-react';
import { BOOK_BY_ID, NT_BOOKS, OT_BOOKS, parseReference } from '../data/books';
import { VERSION_BY_ID } from '../data/catalog';
import type { BookMeta, Testament } from '../types';

interface BookChapterModalProps {
  open: boolean;
  currentBookId: number;
  currentChapter: number;
  activeVersionId: string;
  cachedBooksByVersion: Map<string, Set<number>>;
  defaultGreekVersion: string;
  defaultHebrewVersion: string;
  onClose: () => void;
  onNavigate: (bookId: number, chapter: number, verse?: number) => void;
}

export const BookChapterModal: React.FC<BookChapterModalProps> = ({
  open,
  currentBookId,
  currentChapter,
  activeVersionId,
  cachedBooksByVersion,
  defaultGreekVersion,
  defaultHebrewVersion,
  onClose,
  onNavigate,
}) => {
  const currentBook = BOOK_BY_ID.get(currentBookId);
  const [testament, setTestament] = useState<Testament>(currentBook?.testament ?? 'NT');
  const [selectedBook, setSelectedBook] = useState<BookMeta>(currentBook ?? NT_BOOKS[2]);
  const [quickJump, setQuickJump] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const b = BOOK_BY_ID.get(currentBookId);
      if (b) {
        setTestament(b.testament);
        setSelectedBook(b);
      }
      setQuickJump('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, currentBookId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeVersion = VERSION_BY_ID.get(activeVersionId);
  const bookList = testament === 'NT' ? NT_BOOKS : OT_BOOKS;
  const filteredBooks = quickJump.trim()
    ? bookList.filter((b) => {
        const q = quickJump.trim().toLowerCase();
        return (
          b.name.toLowerCase().includes(q) ||
          b.shortName.toLowerCase().includes(q) ||
          b.usfm.toLowerCase().includes(q)
        );
      })
    : bookList;

  const parsedJump = quickJump.trim() ? parseReference(quickJump) : null;

  // Determine which version will be used when picking a book of this testament
  const targetVersionForTestament = (t: Testament) => {
    if (activeVersion && activeVersion.testaments.includes(t)) return activeVersion.id;
    return t === 'NT' ? defaultGreekVersion : defaultHebrewVersion;
  };
  const targetVerId = targetVersionForTestament(testament);
  const targetVer = VERSION_BY_ID.get(targetVerId);
  const cachedSet = cachedBooksByVersion.get(targetVerId) ?? new Set<number>();

  const handleQuickJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedJump) {
      onNavigate(parsedJump.bookId, parsedJump.chapter, parsedJump.verse);
      onClose();
    } else if (filteredBooks.length === 1) {
      setSelectedBook(filteredBooks[0]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-6 sm:pt-12 px-3 pb-6"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.52)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[84vh] rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Quick Jump */}
        <div
          className="p-3.5 sm:p-4 border-b flex flex-col gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">Go to Passage</h2>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
              >
                Click Book → Chapter
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleQuickJumpSubmit} className="flex items-center gap-2">
            <div
              className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-faint)' }} />
              <input
                ref={inputRef}
                type="text"
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Jump directly (e.g. Luke 2, Gen 1:1, Ps 23, Rom 8) or filter books..."
                className="w-full bg-transparent outline-none text-sm"
                style={{ color: 'var(--text)' }}
              />
            </div>
            {parsedJump && (
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
              >
                <span>
                  {BOOK_BY_ID.get(parsedJump.bookId)?.shortName} {parsedJump.chapter}
                  {parsedJump.verse ? `:${parsedJump.verse}` : ''}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {/* Testament Toggle */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div
              className="inline-flex rounded-xl p-1 border"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                data-testid="tab-nt"
                onClick={() => {
                  setTestament('NT');
                  if (selectedBook.testament !== 'NT') setSelectedBook(NT_BOOKS[2]); // Luke
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: testament === 'NT' ? 'var(--bg-surface)' : 'transparent',
                  color: testament === 'NT' ? 'var(--accent)' : 'var(--text-muted)',
                  boxShadow: testament === 'NT' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                New Testament (Greek · 27)
              </button>
              <button
                type="button"
                data-testid="tab-ot"
                onClick={() => {
                  setTestament('OT');
                  if (selectedBook.testament !== 'OT') setSelectedBook(OT_BOOKS[0]); // Genesis
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: testament === 'OT' ? 'var(--bg-surface)' : 'transparent',
                  color: testament === 'OT' ? 'var(--accent)' : 'var(--text-muted)',
                  boxShadow: testament === 'OT' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                Old Testament (Hebrew · 39)
              </button>
            </div>

            <div className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <span>Opens in</span>
              <span
                className="px-2 py-0.5 rounded font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {targetVer?.shortName ?? targetVerId}
              </span>
            </div>
          </div>
        </div>

        {/* Two-column Book -> Chapter selector */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Books column */}
          <div
            className="md:col-span-6 border-b md:border-b-0 md:border-r overflow-y-auto p-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-1.5">
              {filteredBooks.map((b) => {
                const isSelected = selectedBook.id === b.id;
                const isCached = cachedSet.has(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    data-testid={`book-${b.usfm}`}
                    onClick={() => {
                      setSelectedBook(b);
                      if (b.chapters === 1) {
                        onNavigate(b.id, 1);
                        onClose();
                      }
                    }}
                    className="px-2.5 py-2 rounded-lg text-left text-sm flex items-center justify-between gap-1.5 transition-colors cursor-pointer border"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                      borderColor: isSelected ? 'var(--accent)' : 'transparent',
                      color: isSelected ? 'var(--accent)' : 'var(--text)',
                      fontWeight: isSelected ? 600 : 400,
                    }}
                  >
                    <span className="truncate">{b.name}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {isCached && (
                        <span title="Cached offline">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--accent-2)' }}
                          />
                        </span>
                      )}
                      <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>
                        {b.chapters}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapters grid column */}
          <div className="md:col-span-6 overflow-y-auto p-4 flex flex-col">
            <div className="flex items-baseline justify-between mb-3">
              <div>
                <h3 className="text-lg font-semibold">{selectedBook.name}</h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Select a chapter ({selectedBook.chapters} chapters)
                  {cachedSet.has(selectedBook.id)
                    ? ' · Ready offline'
                    : ' · Downloads lazily on click'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-6 gap-2">
              {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((ch) => {
                const isCurrent = selectedBook.id === currentBookId && ch === currentChapter;
                return (
                  <button
                    key={ch}
                    type="button"
                    data-testid={`chapter-${ch}`}
                    onClick={() => {
                      onNavigate(selectedBook.id, ch);
                      onClose();
                    }}
                    className="h-10 rounded-xl border text-sm font-medium transition-all cursor-pointer flex items-center justify-center hover:scale-[1.03]"
                    style={{
                      backgroundColor: isCurrent ? 'var(--accent)' : 'var(--bg-elevated)',
                      borderColor: isCurrent ? 'var(--accent)' : 'var(--border)',
                      color: isCurrent ? 'var(--accent-text)' : 'var(--text)',
                    }}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
