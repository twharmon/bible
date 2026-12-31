import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookChapterModal } from './components/BookChapterModal';
import { InspectorPanel, type InspectorTab } from './components/InspectorPanel';
import { LibraryModal } from './components/LibraryModal';
import { ReaderPane } from './components/ReaderPane';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { BOOK_BY_ID, BOOKS } from './data/books';
import { LEXICONS, VERSION_BY_ID } from './data/catalog';
import { loadNavState, loadSettings, saveNavState, saveSettings, type NavState } from './data/settings';
import { applyTheme } from './data/themes';
import {
  downloadLexicon,
  ensureLexiconInMemory,
  getCachedBookIdMap,
  getDownloadedLexiconMetas,
  loadChapter,
  loadChapterApparatus,
  loadChapterCommentaries,
  removeLexiconFromCache,
  type LoadProgress,
} from './services/dataService';
import type { SearchMode } from './services/searchEngine';
import type {
  AppSettings,
  ApparatusNote,
  ChapterData,
  ColorMode,
  CommentaryEntry,
  LanguageKey,
  SearchHit,
  SelectedWordContext,
} from './types';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [nav, setNav] = useState<NavState>(() => loadNavState());
  const [isDark, setIsDark] = useState(false);

  // Chapter & parallel data
  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [parallelChapterData, setParallelChapterData] = useState<ChapterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Reference verse chapter (for Info section!)
  const [referenceChapter, setReferenceChapter] = useState<ChapterData | null>(null);
  const [referenceLoading, setReferenceLoading] = useState(false);

  // Apparatus & Commentaries for active chapter
  const [apparatusNotes, setApparatusNotes] = useState<ApparatusNote[]>([]);
  const [apparatusLoading, setApparatusLoading] = useState(false);
  const [commentaries, setCommentaries] = useState<CommentaryEntry[]>([]);
  const [commentariesLoading, setCommentariesLoading] = useState(false);

  // Selection & Inspector state
  const [selectedWord, setSelectedWord] = useState<SelectedWordContext | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('word');
  const [highlightTarget, setHighlightTarget] = useState<{
    bookId: number;
    chapter: number;
    verse: number;
    tokenIndex?: number;
  } | null>(null);

  // Cached books & lexicons state
  const [cachedBooksByVersion, setCachedBooksByVersion] = useState<Map<string, Set<number>>>(
    () => new Map()
  );
  const [downloadedLexicons, setDownloadedLexicons] = useState<Set<string>>(() => new Set());
  const [downloadingLexiconId, setDownloadingLexiconId] = useState<string | null>(null);
  const [lexiconRevision, setLexiconRevision] = useState(0);

  // Modals
  const [bookPickerOpen, setBookPickerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInit, setSearchInit] = useState<{ query: string; mode: SearchMode }>({
    query: '',
    mode: 'smart',
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'appearance' | LanguageKey>(
    'appearance'
  );
  const [libraryOpen, setLibraryOpen] = useState(false);

  const activeVersion = VERSION_BY_ID.get(nav.versionId) ?? VERSION_BY_ID.get('SBLGNT')!;
  const activeLanguage: LanguageKey = activeVersion.language;
  const langSettings = settings.languages[activeLanguage];

  // Apply theme & listen to system light/dark changes automatically
  useEffect(() => {
    const dark = applyTheme(settings.themeId, settings.colorMode);
    setIsDark(dark);

    if (settings.colorMode !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      setIsDark(applyTheme(settings.themeId, 'auto'));
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.themeId, settings.colorMode]);

  // Persist settings & nav
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveNavState(nav);
  }, [nav]);

  // Refresh cached metadata summary
  const refreshCacheInventory = useCallback(async () => {
    const [bookMap, metas] = await Promise.all([getCachedBookIdMap(), getDownloadedLexiconMetas()]);
    setCachedBooksByVersion(bookMap);
    const lexSet = new Set(metas.map((m) => m.lexiconId));
    setDownloadedLexicons(lexSet);
    // Warm up downloaded lexicons into memory for <0.1ms hover lookups
    await Promise.all(metas.map((m) => ensureLexiconInMemory(m.lexiconId)));
    setLexiconRevision((r) => r + 1);
  }, []);

  useEffect(() => {
    refreshCacheInventory();
  }, [refreshCacheInventory]);

  // Auto-download lightweight default lexicon lazily when user first reads Greek or Hebrew
  useEffect(() => {
    if (activeLanguage !== 'greek' && activeLanguage !== 'hebrew') return;
    let cancelled = false;

    (async () => {
      const metas = await getDownloadedLexiconMetas();
      if (cancelled) return;
      const existingIds = new Set(metas.map((m) => m.lexiconId));
      const hasAnyForLang = LEXICONS.some(
        (l) => l.language === activeLanguage && existingIds.has(l.id)
      );
      if (hasAnyForLang) {
        await Promise.all(
          metas
            .filter((m) => LEXICONS.find((l) => l.id === m.lexiconId)?.language === activeLanguage)
            .map((m) => ensureLexiconInMemory(m.lexiconId))
        );
        if (!cancelled) setLexiconRevision((r) => r + 1);
        return;
      }

      // Lazily download default compact gloss lexicon for this language!
      const defLex = LEXICONS.find((l) => l.language === activeLanguage && l.defaultAutoDownload);
      if (!defLex) return;
      setDownloadingLexiconId(defLex.id);
      try {
        await downloadLexicon(defLex.id);
        if (!cancelled) {
          await refreshCacheInventory();
        }
      } catch (e) {
        console.warn('Auto lexicon download failed:', e);
      } finally {
        if (!cancelled) setDownloadingLexiconId(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeLanguage, refreshCacheInventory]);

  // Load main chapter lazily
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setLoadProgress(null);

    loadChapter(nav.versionId, nav.bookId, nav.chapter, (p) => {
      if (!cancelled) setLoadProgress(p);
    })
      .then((data) => {
        if (cancelled) return;
        setChapterData(data);
        setLoading(false);
        setLoadProgress(null);
        refreshCacheInventory();

        // If we jumped from a search hit, auto-pin the matched word!
        if (
          highlightTarget &&
          highlightTarget.bookId === nav.bookId &&
          highlightTarget.chapter === nav.chapter
        ) {
          const targetVerse = data.verses.find((v) => v.verse === highlightTarget.verse);
          const targetTok =
            targetVerse && highlightTarget.tokenIndex !== undefined
              ? targetVerse.tokens[highlightTarget.tokenIndex]
              : targetVerse?.tokens[0];
          if (targetVerse && targetTok) {
            setSelectedWord({
              bookId: nav.bookId,
              chapter: nav.chapter,
              verse: targetVerse.verse,
              versionId: nav.versionId,
              language: activeLanguage,
              token: targetTok,
              verseText: targetVerse.text,
              pinned: true,
            });
            setInspectorTab('word');
          }
        } else {
          setSelectedWord(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nav.versionId, nav.bookId, nav.chapter, reloadNonce]);

  // Load optional parallel chapter
  useEffect(() => {
    if (!settings.parallelEnabled) {
      setParallelChapterData(null);
      return;
    }
    const book = BOOK_BY_ID.get(nav.bookId);
    const pVer = VERSION_BY_ID.get(settings.parallelVersionId);
    if (!book || !pVer || !pVer.testaments.includes(book.testament)) {
      setParallelChapterData(null);
      return;
    }

    let cancelled = false;
    loadChapter(settings.parallelVersionId, nav.bookId, nav.chapter)
      .then((data) => {
        if (!cancelled) setParallelChapterData(data);
      })
      .catch(() => {
        if (!cancelled) setParallelChapterData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [settings.parallelEnabled, settings.parallelVersionId, nav.bookId, nav.chapter]);

  // Lazily load Reference Verse chapter (configured per language for the Info section!)
  useEffect(() => {
    if (!langSettings.showReferenceVerseInInfo) {
      setReferenceChapter(null);
      return;
    }
    const book = BOOK_BY_ID.get(nav.bookId);
    const refVer = VERSION_BY_ID.get(langSettings.referenceVersionId);
    if (!book || !refVer || !refVer.testaments.includes(book.testament)) {
      setReferenceChapter(null);
      return;
    }

    let cancelled = false;
    setReferenceLoading(true);
    loadChapter(langSettings.referenceVersionId, nav.bookId, nav.chapter)
      .then((data) => {
        if (!cancelled) {
          setReferenceChapter(data);
          setReferenceLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReferenceChapter(null);
          setReferenceLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    langSettings.showReferenceVerseInInfo,
    langSettings.referenceVersionId,
    nav.bookId,
    nav.chapter,
  ]);

  // Lazily load Textual Apparatus for active chapter
  useEffect(() => {
    let cancelled = false;
    setApparatusLoading(true);
    loadChapterApparatus(nav.bookId, nav.chapter)
      .then((notes) => {
        if (!cancelled) {
          setApparatusNotes(notes);
          setApparatusLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApparatusNotes([]);
          setApparatusLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [nav.bookId, nav.chapter, chapterData]);

  // Lazily load enabled Commentaries for active chapter
  const enabledCommKey = langSettings.enabledCommentaries.join(',');
  useEffect(() => {
    if (langSettings.enabledCommentaries.length === 0) {
      setCommentaries([]);
      return;
    }
    let cancelled = false;
    setCommentariesLoading(true);
    loadChapterCommentaries(langSettings.enabledCommentaries, nav.bookId, nav.chapter)
      .then((list) => {
        if (!cancelled) {
          setCommentaries(list);
          setCommentariesLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCommentaries([]);
          setCommentariesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabledCommKey, nav.bookId, nav.chapter]);

  // Map apparatus notes by verse for Reader badges
  const apparatusByVerse = useMemo(() => {
    const map = new Map<number, ApparatusNote[]>();
    for (const n of apparatusNotes) {
      const list = map.get(n.verse) ?? [];
      list.push(n);
      map.set(n.verse, list);
    }
    return map;
  }, [apparatusNotes]);

  // Smart navigation: automatically switches between Greek NT and Hebrew OT when crossing testaments!
  const navigateTo = useCallback(
    (bookId: number, chapter: number, verse?: number, explicitVersionId?: string, tokenIndex?: number) => {
      const targetBook = BOOK_BY_ID.get(bookId);
      if (!targetBook) return;

      let nextVersionId = explicitVersionId ?? nav.versionId;
      const candidateVer = VERSION_BY_ID.get(nextVersionId);

      if (!candidateVer || !candidateVer.testaments.includes(targetBook.testament)) {
        nextVersionId =
          targetBook.testament === 'NT'
            ? settings.languages.greek.defaultVersion
            : settings.languages.hebrew.defaultVersion;
      }

      if (verse !== undefined) {
        setHighlightTarget({ bookId, chapter, verse, tokenIndex });
      } else {
        setHighlightTarget(null);
      }

      setNav({
        versionId: nextVersionId,
        bookId,
        chapter: Math.max(1, Math.min(targetBook.chapters, chapter)),
      });
    },
    [nav.versionId, settings.languages.greek.defaultVersion, settings.languages.hebrew.defaultVersion]
  );

  const handleSelectVersion = (nextVersionId: string) => {
    const nextVer = VERSION_BY_ID.get(nextVersionId);
    if (!nextVer) return;
    const currentBook = BOOK_BY_ID.get(nav.bookId);
    if (currentBook && nextVer.testaments.includes(currentBook.testament)) {
      setNav((prev) => ({ ...prev, versionId: nextVersionId }));
    } else {
      // Jump to canonical anchor book of that testament (Luke 2 for NT, Genesis 1 for OT)
      const fallbackBookId = nextVer.testaments.includes('NT') ? 42 : 1;
      const fallbackChapter = fallbackBookId === 42 ? 2 : 1;
      setNav({ versionId: nextVersionId, bookId: fallbackBookId, chapter: fallbackChapter });
    }
  };

  const handlePrevChapter = useCallback(() => {
    const book = BOOK_BY_ID.get(nav.bookId);
    if (!book) return;
    if (nav.chapter > 1) {
      navigateTo(nav.bookId, nav.chapter - 1);
      return;
    }
    const idx = BOOKS.findIndex((b) => b.id === nav.bookId);
    if (idx > 0) {
      const prevBook = BOOKS[idx - 1];
      navigateTo(prevBook.id, prevBook.chapters);
    }
  }, [nav.bookId, nav.chapter, navigateTo]);

  const handleNextChapter = useCallback(() => {
    const book = BOOK_BY_ID.get(nav.bookId);
    if (!book) return;
    if (nav.chapter < book.chapters) {
      navigateTo(nav.bookId, nav.chapter + 1);
      return;
    }
    const idx = BOOKS.findIndex((b) => b.id === nav.bookId);
    if (idx >= 0 && idx < BOOKS.length - 1) {
      const nextBook = BOOKS[idx + 1];
      navigateTo(nextBook.id, 1);
    }
  }, [nav.bookId, nav.chapter, navigateTo]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchInit({ query: '', mode: 'smart' });
        setSearchOpen(true);
        return;
      }

      if (isInput || bookPickerOpen || searchOpen || settingsOpen || libraryOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        setSearchInit({ query: '', mode: 'smart' });
        setSearchOpen(true);
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setBookPickerOpen(true);
      } else if (e.key === 'ArrowLeft') {
        handlePrevChapter();
      } else if (e.key === 'ArrowRight') {
        handleNextChapter();
      } else if (e.key === 'Escape' && selectedWord?.pinned) {
        setSelectedWord((prev) => (prev ? { ...prev, pinned: false } : null));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    bookPickerOpen,
    searchOpen,
    settingsOpen,
    libraryOpen,
    selectedWord?.pinned,
    handlePrevChapter,
    handleNextChapter,
  ]);

  const handleHoverWord = useCallback(
    (ctx: SelectedWordContext) => {
      if (langSettings.onHover !== 'info') return;
      setSelectedWord((prev) => {
        if (prev?.pinned) return prev; // Keep pinned word locked until user clicks again / unpins
        return { ...ctx, pinned: false };
      });
    },
    [langSettings.onHover]
  );

  const handleClickWord = useCallback(
    (ctx: SelectedWordContext) => {
      if (langSettings.onClick !== 'info') return;
      setSelectedWord((prev) => {
        const same =
          prev?.pinned &&
          prev.bookId === ctx.bookId &&
          prev.chapter === ctx.chapter &&
          prev.verse === ctx.verse &&
          prev.token?.index === ctx.token?.index;
        if (same) {
          return { ...ctx, pinned: false };
        }
        return { ...ctx, pinned: true };
      });
      setInspectorTab('word');
      if (!settings.inspectorOpen) {
        setSettings((s) => ({ ...s, inspectorOpen: true }));
      }
    },
    [langSettings.onClick, settings.inspectorOpen]
  );

  const handleDownloadLexicon = async (lexiconId: string) => {
    setDownloadingLexiconId(lexiconId);
    try {
      await downloadLexicon(lexiconId);
      await refreshCacheInventory();
    } catch (e) {
      console.error('Lexicon download failed:', e);
      alert(`Failed to download lexicon: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDownloadingLexiconId(null);
    }
  };

  const handleRemoveLexicon = async (lexiconId: string) => {
    await removeLexiconFromCache(lexiconId);
    await refreshCacheInventory();
  };

  const handleCycleColorMode = () => {
    const order: ColorMode[] = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(settings.colorMode) + 1) % order.length];
    setSettings((s) => ({ ...s, colorMode: next }));
  };

  const handleChangeReferenceVersion = (refVerId: string) => {
    setSettings((s) => ({
      ...s,
      languages: {
        ...s.languages,
        [activeLanguage]: {
          ...s.languages[activeLanguage],
          referenceVersionId: refVerId,
        },
      },
    }));
  };

  const handleToggleCommentary = (commentaryId: string) => {
    setSettings((s) => {
      const current = s.languages[activeLanguage].enabledCommentaries;
      const next = current.includes(commentaryId)
        ? current.filter((x) => x !== commentaryId)
        : [...current, commentaryId];
      return {
        ...s,
        languages: {
          ...s.languages,
          [activeLanguage]: {
            ...s.languages[activeLanguage],
            enabledCommentaries: next,
          },
        },
      };
    });
  };

  const handleSelectSearchHit = (hit: SearchHit) => {
    navigateTo(
      hit.bookId,
      hit.chapter,
      hit.verse,
      hit.versionId,
      hit.matchedTokenIndices[0]
    );
    if (!settings.inspectorOpen) {
      setSettings((s) => ({ ...s, inspectorOpen: true }));
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
      <TopBar
        versionId={nav.versionId}
        bookId={nav.bookId}
        chapter={nav.chapter}
        parallelEnabled={settings.parallelEnabled}
        parallelVersionId={settings.parallelVersionId}
        inspectorOpen={settings.inspectorOpen}
        colorMode={settings.colorMode}
        isDark={isDark}
        cachedBooksByVersion={cachedBooksByVersion}
        onOpenBookPicker={() => setBookPickerOpen(true)}
        onPrevChapter={handlePrevChapter}
        onNextChapter={handleNextChapter}
        onSelectVersion={handleSelectVersion}
        onToggleParallel={() =>
          setSettings((s) => ({ ...s, parallelEnabled: !s.parallelEnabled }))
        }
        onSelectParallelVersion={(id) =>
          setSettings((s) => ({ ...s, parallelVersionId: id }))
        }
        onOpenSearch={() => {
          setSearchInit({ query: '', mode: 'smart' });
          setSearchOpen(true);
        }}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenSettings={() => {
          setSettingsInitialTab(activeLanguage);
          setSettingsOpen(true);
        }}
        onCycleColorMode={handleCycleColorMode}
        onToggleInspector={() =>
          setSettings((s) => ({ ...s, inspectorOpen: !s.inspectorOpen }))
        }
      />

      {/* Main workspace: Reading Surface + Docked Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <ReaderPane
          chapterData={chapterData}
          parallelChapterData={parallelChapterData}
          parallelEnabled={settings.parallelEnabled}
          versionId={nav.versionId}
          parallelVersionId={settings.parallelVersionId}
          bookId={nav.bookId}
          chapter={nav.chapter}
          loading={loading}
          loadProgress={loadProgress}
          error={error}
          langSettings={langSettings}
          selectedWord={selectedWord}
          highlightTarget={highlightTarget}
          apparatusByVerse={apparatusByVerse}
          onHoverWord={handleHoverWord}
          onClickWord={handleClickWord}
          onOpenVerseApparatus={(verseNum) => {
            const v = chapterData?.verses.find((x) => x.verse === verseNum);
            if (v) {
              setSelectedWord({
                bookId: nav.bookId,
                chapter: nav.chapter,
                verse: v.verse,
                versionId: nav.versionId,
                language: activeLanguage,
                token: v.tokens[0],
                verseText: v.text,
                pinned: true,
              });
            }
            setInspectorTab('apparatus');
            if (!settings.inspectorOpen) {
              setSettings((s) => ({ ...s, inspectorOpen: true }));
            }
          }}
          onPrevChapter={handlePrevChapter}
          onNextChapter={handleNextChapter}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />

        <InspectorPanel
          open={settings.inspectorOpen}
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          onClose={() => setSettings((s) => ({ ...s, inspectorOpen: false }))}
          bookId={nav.bookId}
          chapter={nav.chapter}
          language={activeLanguage}
          langSettings={langSettings}
          selectedWord={selectedWord}
          onUnpinWord={() => setSelectedWord((prev) => (prev ? { ...prev, pinned: false } : null))}
          downloadedLexicons={downloadedLexicons}
          downloadingLexiconId={downloadingLexiconId}
          onDownloadLexicon={handleDownloadLexicon}
          referenceChapter={referenceChapter}
          referenceLoading={referenceLoading}
          onChangeReferenceVersion={handleChangeReferenceVersion}
          apparatusNotes={apparatusNotes}
          apparatusLoading={apparatusLoading}
          commentaries={commentaries}
          commentariesLoading={commentariesLoading}
          onToggleCommentary={handleToggleCommentary}
          onSearchLemma={(q) => {
            setSearchInit({ query: q, mode: 'smart' });
            setSearchOpen(true);
          }}
          onSearchMorph={(q) => {
            setSearchInit({ query: q, mode: 'smart' });
            setSearchOpen(true);
          }}
          onNavigateRef={(bid, ch, v) => navigateTo(bid, ch, v)}
          onOpenSettings={() => {
            setSettingsInitialTab(activeLanguage);
            setSettingsOpen(true);
          }}
          lexiconRevision={lexiconRevision}
        />
      </div>

      {/* Modals */}
      <BookChapterModal
        open={bookPickerOpen}
        currentBookId={nav.bookId}
        currentChapter={nav.chapter}
        activeVersionId={nav.versionId}
        cachedBooksByVersion={cachedBooksByVersion}
        defaultGreekVersion={settings.languages.greek.defaultVersion}
        defaultHebrewVersion={settings.languages.hebrew.defaultVersion}
        onClose={() => setBookPickerOpen(false)}
        onNavigate={(bid, ch, v) => navigateTo(bid, ch, v)}
      />

      <SearchModal
        open={searchOpen}
        initialQuery={searchInit.query}
        initialMode={searchInit.mode}
        activeVersionId={nav.versionId}
        onClose={() => setSearchOpen(false)}
        onSelectHit={handleSelectSearchHit}
        onCacheUpdated={refreshCacheInventory}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsInitialTab}
        settings={settings}
        downloadedLexicons={downloadedLexicons}
        downloadingLexiconId={downloadingLexiconId}
        onUpdateSettings={setSettings}
        onDownloadLexicon={handleDownloadLexicon}
        onRemoveLexicon={handleRemoveLexicon}
        onClose={() => setSettingsOpen(false)}
      />

      <LibraryModal
        open={libraryOpen}
        cachedBooksByVersion={cachedBooksByVersion}
        downloadedLexicons={downloadedLexicons}
        downloadingLexiconId={downloadingLexiconId}
        onDownloadLexicon={handleDownloadLexicon}
        onRemoveLexicon={handleRemoveLexicon}
        onCacheUpdated={refreshCacheInventory}
        onClose={() => setLibraryOpen(false)}
      />
    </div>
  );
};

export default App;
