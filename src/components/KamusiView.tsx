import React, { useState, useMemo, useDeferredValue, useEffect } from 'react';
import {
  Book,
  Search,
  Filter,
  Sparkles,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  GraduationCap,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  KAMUSI_WORDS,
  KAMUSI_SUBJECTS,
  KAMUSI_LEVELS,
  getKamusiIndex,
  searchKamusiWords,
} from '../data/kamusiData';

const BOOKMARKS_STORAGE_KEY = 'lupanulla_kamusi_bookmarks_v1';
const PAGE_SIZE = 30;

function loadSavedBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === 'string');
    }
    return [];
  } catch {
    return [];
  }
}

export default function KamusiView() {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [selectedSubject, setSelectedSubject] = useState<string>('Zote');
  const [selectedLevel, setSelectedLevel] = useState<string>('Zote');
  const [selectedLetter, setSelectedLetter] = useState<string>('Zote');
  const [onlyBookmarked, setOnlyBookmarked] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [bookmarkedList, setBookmarkedList] = useState<string[]>(() => loadSavedBookmarks());
  const [copiedWord, setCopiedWord] = useState<string | null>(null);

  const indexedWords = useMemo(() => getKamusiIndex(), []);

  const bookmarkedSet = useMemo(
    () => new Set(bookmarkedList.map((w) => w.toLowerCase())),
    [bookmarkedList]
  );

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarkedList));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [bookmarkedList]);

  const subjects = useMemo(() => ['Zote', ...KAMUSI_SUBJECTS], []);
  const levels = useMemo(() => ['Zote', ...KAMUSI_LEVELS], []);
  const alphabet = useMemo(() => ['Zote', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')], []);

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = { Zote: indexedWords.length };
    for (const item of indexedWords) {
      counts[item.subject] = (counts[item.subject] || 0) + 1;
    }
    return counts;
  }, [indexedWords]);

  const filteredWords = useMemo(() => {
    return searchKamusiWords(indexedWords, {
      query: deferredQuery,
      subject: selectedSubject,
      letter: selectedLetter,
      level: selectedLevel,
      onlyBookmarked,
      bookmarkedWords: bookmarkedSet,
    });
  }, [indexedWords, deferredQuery, selectedSubject, selectedLetter, selectedLevel, onlyBookmarked, bookmarkedSet]);

  const visibleWords = useMemo(
    () => filteredWords.slice(0, visibleCount),
    [filteredWords, visibleCount]
  );

  const hasActiveFilters =
    selectedSubject !== 'Zote' ||
    selectedLevel !== 'Zote' ||
    selectedLetter !== 'Zote' ||
    onlyBookmarked ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSubject('Zote');
    setSelectedLevel('Zote');
    setSelectedLetter('Zote');
    setOnlyBookmarked(false);
    setSearchQuery('');
    setVisibleCount(PAGE_SIZE);
  };

  const toggleBookmark = (wordLower: string) => {
    setBookmarkedList((prev) => {
      const exists = prev.includes(wordLower);
      if (exists) {
        return prev.filter((item) => item !== wordLower);
      }
      return [wordLower, ...prev];
    });
  };

  const handleCopyEntry = (word: string, translation: string, definition: string) => {
    const text = `${word} — ${translation}\n${definition}\n(Lupanulla Elimu Hub Kamusi)`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedWord(word);
    window.setTimeout(() => {
      setCopiedWord((prev) => (prev === word ? null : prev));
    }, 1800);
  };

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  return (
    <div id="kamusi-view" className="space-y-6 animate-fade-in text-slate-800 max-w-6xl mx-auto pb-16 px-3 sm:px-4">
      {/* Header Banner */}
      <section className="bg-gradient-to-r from-[#0F3D75] via-[#134E8E] to-[#0B2C56] p-6 sm:p-8 rounded-3xl text-white shadow-xl relative overflow-hidden border border-[#1E5AA0]/40">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 text-blue-100 text-xs font-extrabold uppercase tracking-wider border border-white/20">
              <Book size={14} /> Kamusi Kuu ya Taaluma
            </span>
            <span className="inline-flex items-center gap-1.5 bg-[#16803C] border border-emerald-400/40 text-white px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-sm">
              <Sparkles size={12} /> Msamiati: {KAMUSI_WORDS.length.toLocaleString()} Maneno
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-display font-black tracking-tight text-white">
            Kamusi ya Masomo Lupanulla
          </h1>
          <p className="text-blue-100/95 text-xs sm:text-sm leading-relaxed max-w-3xl font-medium">
            Tafuta maana, tafsiri rasmi ya Kiswahili, na mifano ya matumizi ya msamiati zaidi ya{' '}
            <strong className="text-[#FEF08A] font-extrabold">{KAMUSI_WORDS.length.toLocaleString()}</strong>{' '}
            katika masomo {KAMUSI_SUBJECTS.length} ya mtaala wa Tanzania (Primary, O-Level, A-Level &amp; Vyuo).
          </p>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-[#EFE2A6] rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        {/* Search Bar + Bookmarks Toggle */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Search size={19} />
            </div>
            <input
              type="text"
              aria-label="Tafuta msamiati au tafsiri"
              placeholder="Tafuta neno, tafsiri au mada (mf. Photosynthesis, Velocity, Mofimu, Ledger, Irrigation)..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="w-full bg-[#FFFDF7] border border-[#E5D79A] rounded-2xl py-3.5 pl-11 pr-16 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F3D75]/30 focus:border-[#0F3D75] text-slate-900 placeholder-slate-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setVisibleCount(PAGE_SIZE);
                }}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-extrabold text-[#0F3D75] hover:underline cursor-pointer"
              >
                Futa
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyBookmarked((prev) => !prev);
              setVisibleCount(PAGE_SIZE);
            }}
            aria-pressed={onlyBookmarked}
            className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-extrabold whitespace-nowrap border transition-all cursor-pointer ${
              onlyBookmarked
                ? 'bg-[#16803C] text-white border-[#16803C] shadow-sm'
                : 'bg-[#FFFDF7] text-[#0F3D75] border-[#E5D79A] hover:bg-[#FEF9D9]'
            }`}
          >
            {onlyBookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
            <span>Zilizohifadhiwa ({bookmarkedList.length})</span>
          </button>
        </div>

        {/* Subject Filter */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Filter size={13} className="text-[#0F3D75]" /> Chagua Somo ({KAMUSI_SUBJECTS.length} Masomo):
            </label>

            {/* Level Filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1 mr-1">
                <GraduationCap size={13} className="text-[#16803C]" /> Ngazi:
              </span>
              {levels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(lvl);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                    selectedLevel === lvl
                      ? 'bg-[#16803C] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-[#FEF3B3] hover:text-[#0F3D75]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-1.5 scrollbar-none">
            {subjects.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  setSelectedSubject(sub);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  selectedSubject === sub
                    ? 'bg-[#0F3D75] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-[#FEF3B3] hover:text-[#0F3D75]'
                }`}
              >
                <span>{sub}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                    selectedSubject === sub ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {(subjectCounts[sub] || 0).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Alphabet Filter (A-Z) */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Tafuta kwa Herufi ya Kuanzia (A - Z):
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {alphabet.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() => {
                  setSelectedLetter(letter);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  selectedLetter === letter
                    ? 'bg-[#0F3D75] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-[#FEF3B3] hover:text-[#0F3D75]'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs font-bold text-slate-600 uppercase tracking-wide tabular-nums">
          Yalioonekana:{' '}
          <span className="text-[#0F3D75] font-black">{filteredWords.length.toLocaleString()}</span>{' '}
          kati ya <span className="text-slate-900 font-extrabold">{KAMUSI_WORDS.length.toLocaleString()}</span> maneno
          {visibleWords.length > 0 && (
            <span className="text-slate-400 font-semibold ml-1.5">
              (Inaonyesha 1–{visibleWords.length.toLocaleString()})
            </span>
          )}
        </p>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F3D75] hover:underline cursor-pointer"
          >
            <RotateCcw size={13} /> Onyesha Yote
          </button>
        )}
      </div>

      {/* Dictionary Word Cards Grid */}
      <div className="space-y-6">
        {visibleWords.length > 0 ? (
          <>
            <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleWords.map((item) => {
                const isSaved = bookmarkedSet.has(item.wordLower);
                const isCopied = copiedWord === item.word;
                return (
                  <article
                    key={item.wordLower}
                    className="bg-white border border-[#EFE2A6] rounded-2xl p-5 shadow-xs space-y-3 flex flex-col justify-between hover:border-[#0F3D75]/50 hover:shadow-md transition-all group"
                  >
                    <div className="space-y-2">
                      <div className="flex justify-between items-center gap-2 text-[10px] font-extrabold">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-[#EDF4FC] text-[#0F3D75] border border-[#0F3D75]/15 uppercase tracking-wider">
                            {item.subject}
                          </span>
                          {item.level && (
                            <span className="px-2 py-0.5 rounded-md bg-[#ECFDF3] text-[#16803C] border border-[#16803C]/15 uppercase tracking-wider">
                              {item.level}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyEntry(item.word, item.translation, item.definition)}
                            title="Nakili maana"
                            aria-label={`Nakili ${item.word}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            {isCopied ? <Check size={14} className="text-[#16803C]" /> : <Copy size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(item.wordLower)}
                            aria-pressed={isSaved}
                            title={isSaved ? 'Ondoa kwenye zilizohifadhiwa' : 'Hifadhi neno hili'}
                            aria-label={isSaved ? `Ondoa ${item.word}` : `Hifadhi ${item.word}`}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isSaved
                                ? 'text-[#16803C] bg-[#ECFDF3]'
                                : 'text-slate-400 hover:text-[#0F3D75] hover:bg-slate-100'
                            }`}
                          >
                            {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display font-black text-slate-950 text-base sm:text-lg tracking-tight leading-snug group-hover:text-[#0F3D75] transition-colors">
                          {item.word}
                        </h3>
                        <p className="font-bold text-[#16803C] text-xs sm:text-sm mt-0.5">
                          {item.translation}
                        </p>
                      </div>

                      <p className="text-slate-600 text-xs leading-relaxed pt-1 font-medium">
                        {item.definition}
                      </p>
                    </div>

                    <div className="bg-[#FFFDF7] border border-[#EFE2A6]/80 rounded-xl p-3 text-[11px] text-slate-700 leading-relaxed font-medium">
                      <span className="font-extrabold text-[#0F3D75] uppercase tracking-wider text-[10px] block mb-0.5">
                        Mfano wa Matumizi:
                      </span>
                      &ldquo;{item.example}&rdquo;
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Load More Button */}
            {visibleCount < filteredWords.length && (
              <div className="text-center pt-4 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  className="inline-flex items-center gap-2 bg-[#0F3D75] hover:bg-[#0B2E59] text-white text-xs sm:text-sm font-extrabold px-6 py-3 rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer group"
                >
                  <span>
                    Onyesha Maneno Zaidi (+{Math.min(PAGE_SIZE, filteredWords.length - visibleCount)})
                  </span>
                  <ChevronDown size={16} className="group-hover:translate-y-0.5 transition-transform" />
                </button>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  Yamebaki {(filteredWords.length - visibleCount).toLocaleString()} maneno zaidi
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white border border-[#EFE2A6] rounded-3xl p-10 text-center py-16 space-y-3 shadow-sm">
            <Book size={36} className="mx-auto text-slate-300" />
            <h4 className="font-extrabold text-slate-900 text-sm uppercase">
              Hakuna msamiati uliopatikana
            </h4>
            <p className="text-slate-500 text-xs max-w-md mx-auto leading-relaxed font-medium">
              Jaribu kubadilisha herufi, kuteua somo au ngazi nyingine, au futa neno ulilotafuta ili kuona maneno yote{' '}
              {KAMUSI_WORDS.length.toLocaleString()}.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 rounded-xl bg-[#0F3D75] text-white text-xs font-bold hover:bg-[#0B2E59] cursor-pointer"
              >
                <RotateCcw size={13} /> Rudisha Orodha Yote
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
