import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Globe,
  GraduationCap,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  MapPin,
  Layers,
  Award,
  CheckCircle2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  GLOBAL_SCHOLARSHIPS,
  SCHOLARSHIP_REGIONS,
  SCHOLARSHIP_LEVELS,
  SCHOLARSHIP_FUNDING_TYPES,
  GlobalScholarship,
  ScholarshipRegion,
  ScholarshipLevel,
  ScholarshipFunding,
} from '../data/globalScholarshipsData';
import { fetchEducationalResources } from '../firebase';
import { EducationalResource, UserProfile } from '../types';

interface ScholarshipsViewProps {
  language?: 'sw' | 'en';
  userProfile?: UserProfile | null;
  onNavigate?: (view: string, id?: string) => void;
}

const SAVED_STORAGE_KEY = 'lupanulla-saved-scholarships';
const ITEMS_PER_PAGE = 24;

function inferRegionFromResource(res: EducationalResource): ScholarshipRegion {
  if (res.region === 'Tanzania') return 'Tanzania & Afrika Mashariki';
  return 'Mashirika ya Kimataifa';
}

export default function ScholarshipsView({
  language = 'sw',
  onNavigate,
}: ScholarshipsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [selectedFunding, setSelectedFunding] = useState<string>('ALL');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [showChecklist, setShowChecklist] = useState(false);
  const [firestoreExtras, setFirestoreExtras] = useState<GlobalScholarship[]>([]);

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const gridTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage quota errors
    }
  }, [savedIds]);

  // Merge any admin-added scholarships from Firestore (without duplicates)
  useEffect(() => {
    let active = true;
    fetchEducationalResources()
      .then((items) => {
        if (!active || !Array.isArray(items)) return;
        const existingUrls = new Set(
          GLOBAL_SCHOLARSHIPS.map((s) => s.url.toLowerCase().replace(/\/+$/, ''))
        );
        const mapped: GlobalScholarship[] = items
          .filter(
            (r) =>
              r.category === 'scholarships' &&
              r.url &&
              !existingUrls.has(r.url.toLowerCase().replace(/\/+$/, ''))
          )
          .map((r) => ({
            id: `fs-${r.id}`,
            title: r.title,
            provider: r.institution || r.createdByName || 'Lupanulla Partner',
            country: r.region === 'Tanzania' ? 'Tanzania' : 'Kimataifa',
            region: inferRegionFromResource(r),
            levels: ['Shahada ya Kwanza (Bachelor)', 'Uzamili (Masters)'],
            fundingType: 'Ufadhili Kamili (Full Funding)',
            fields: r.tags?.join(', ') || 'Elimu ya Juu & Utafiti',
            descriptionSw: r.description,
            eligibilitySummary: 'Kulingana na vigezo vya mtoa ufadhili',
            url: r.url,
            tags: r.tags || ['Scholarship'],
          }));
        setFirestoreExtras(mapped);
      })
      .catch(() => {
        // Keep curated catalog cleanly available offline
      });
    return () => {
      active = false;
    };
  }, []);

  const allScholarships = useMemo(() => {
    return [...firestoreExtras, ...GLOBAL_SCHOLARSHIPS];
  }, [firestoreExtras]);

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: allScholarships.length };
    for (const s of allScholarships) {
      counts[s.region] = (counts[s.region] || 0) + 1;
    }
    return counts;
  }, [allScholarships]);

  const filteredScholarships = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allScholarships.filter((s) => {
      if (selectedRegion !== 'ALL' && s.region !== selectedRegion) return false;
      if (selectedLevel !== 'ALL' && !s.levels.includes(selectedLevel as ScholarshipLevel)) {
        return false;
      }
      if (selectedFunding !== 'ALL' && s.fundingType !== (selectedFunding as ScholarshipFunding)) {
        return false;
      }
      if (showSavedOnly && !savedIds.includes(s.id)) return false;

      if (!q) return true;
      const haystack = [
        s.title,
        s.provider,
        s.country,
        s.region,
        s.fields,
        s.descriptionSw,
        s.eligibilitySummary,
        ...s.tags,
        ...s.levels,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    allScholarships,
    searchQuery,
    selectedRegion,
    selectedLevel,
    selectedFunding,
    showSavedOnly,
    savedIds,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedRegion, selectedLevel, selectedFunding, showSavedOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredScholarships.length / ITEMS_PER_PAGE));

  const visibleScholarships = useMemo(() => {
    if (showAllItems) return filteredScholarships;
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredScholarships.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredScholarships, currentPage, showAllItems]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedRegion('ALL');
    setSelectedLevel('ALL');
    setSelectedFunding('ALL');
    setShowSavedOnly(false);
    setShowAllItems(false);
    setCurrentPage(1);
  };

  const goToPage = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(clamped);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    selectedRegion !== 'ALL' ||
    selectedLevel !== 'ALL' ||
    selectedFunding !== 'ALL' ||
    showSavedOnly;

  return (
    <div id="scholarships-view" className="space-y-8 font-sans text-slate-900 pb-12">
      {/* ── HERO BANNER ── */}
      <section className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] p-6 sm:p-8 lg:p-10 space-y-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-[#16803C]">
              {language === 'sw'
                ? 'Kanzidata ya Kimataifa ya Ufadhili wa Elimu · Tanzania & Dunia Nzima'
                : 'Global Educational Scholarships Directory · Tanzania & Worldwide'}
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F3D75] leading-tight">
              {language === 'sw'
                ? 'Tovuti 240+ za Ufadhili wa Masomo (Scholarships) Duniani kwa Elimu ya Tanzania'
                : '240+ Global Scholarship Websites for Tanzanian Education'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {language === 'sw'
                ? 'Gundua fursa mbalimbali za kipekee kutoka Tanzania, Afrika, Uingereza, Ulaya, Marekani, Kanada, Asia, Mashariki ya Kati na Australia — kuanzia Sekondari (UWC/ALA), Shahada ya Kwanza, Uzamili, PhD hadi mafunzo ya walimu na watafiti.'
                : 'Explore diverse verified scholarship and fellowship portals open to Tanzanian students, teachers, and researchers across every continent and academic level.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 tabular-nums">
            <div className="bg-white border border-[#EFE2A6] rounded-xl px-4 py-3">
              <p className="text-2xl font-display font-extrabold text-[#0F3D75]">
                {allScholarships.length}
              </p>
              <p className="text-xs text-slate-600 font-medium">Tovuti Zilizothibitishwa</p>
            </div>
            <div className="bg-white border border-[#EFE2A6] rounded-xl px-4 py-3">
              <p className="text-2xl font-display font-extrabold text-[#16803C]">8</p>
              <p className="text-xs text-slate-600 font-medium">Kanda za Dunia</p>
            </div>
            <div className="bg-white border border-[#EFE2A6] rounded-xl px-4 py-3">
              <p className="text-2xl font-display font-extrabold text-[#0F3D75]">5</p>
              <p className="text-xs text-slate-600 font-medium">Ngazi za Elimu</p>
            </div>
            <div className="bg-white border border-[#EFE2A6] rounded-xl px-4 py-3">
              <p className="text-2xl font-display font-extrabold text-[#16803C]">
                {savedIds.length}
              </p>
              <p className="text-xs text-slate-600 font-medium">Ulizohifadhi</p>
            </div>
          </div>
        </div>

        {/* Search & Primary Dropdown Controls */}
        <div className="bg-[#FEF9D9] border border-[#EFE2A6] rounded-xl p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-5 flex items-center gap-2.5 bg-white border border-[#E8D994] rounded-lg px-3.5 py-2.5 focus-within:border-[#0F3D75] focus-within:ring-2 focus-within:ring-[#0F3D75]/15">
              <Search size={17} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tafuta nchi, fani, jina (mf. Germany, Medical, Chevening, UWC, Walimu)..."
                aria-label="Search scholarships"
                className="w-full text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                aria-label="Filter by study level"
                className="w-full h-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0F3D75]"
              >
                <option value="ALL">Ngazi Zote za Elimu</option>
                {SCHOLARSHIP_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={selectedFunding}
                onChange={(e) => setSelectedFunding(e.target.value)}
                aria-label="Filter by funding type"
                className="w-full h-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0F3D75]"
              >
                <option value="ALL">Aina Zote za Ufadhili</option>
                {SCHOLARSHIP_FUNDING_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSavedOnly((v) => !v)}
                className={`flex-1 h-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showSavedOnly
                    ? 'bg-[#16803C] border-[#16803C] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-[#0F3D75]'
                }`}
              >
                <Bookmark size={14} />
                <span>Zilizohifadhiwa ({savedIds.length})</span>
              </button>
            </div>
          </div>

          {/* Region Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter scholarships by region"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedRegion === 'ALL'}
              onClick={() => setSelectedRegion('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                selectedRegion === 'ALL'
                  ? 'bg-[#0F3D75] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Zote ({regionCounts.ALL || 0})
            </button>
            {SCHOLARSHIP_REGIONS.map((reg) => {
              const active = selectedRegion === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#0F3D75] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {reg} ({regionCounts[reg] || 0})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── APPLICATION CHECKLIST COLLAPSIBLE BRIEF ── */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowChecklist((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F6F8FA] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#ECFDF3] text-[#16803C] flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm sm:text-base text-[#0F3D75]">
                Mwongozo wa Maandalizi kwa Waombaji wa Tanzania (Checklist)
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Nyaraka za NECTA/TCU, Pasipoti, Barua ya Nia (SOP), na tahadhari dhidi ya utapeli.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D75] shrink-0 whitespace-nowrap">
            {showChecklist ? 'Funga' : 'Soma Mwongozo'}
            {showChecklist ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </button>

        {showChecklist && (
          <div className="px-6 pb-6 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-slate-700">
            <div className="space-y-2">
              <p className="font-bold text-[#0F3D75] flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[#16803C]" />
                1. Nyaraka za Kitaaluma &amp; Utambulisho
              </p>
              <ul className="space-y-1.5 pl-5 list-disc text-slate-600 leading-relaxed">
                <li>Vyeti halisi na nakala za NECTA (CSEE, ACSEE) au Transcript ya chuo (GPA).</li>
                <li>Kitambulisho cha NIDA na Pasipoti ya kusafiria (anza mapema kupitia Uhamiaji).</li>
                <li>Uthibitisho wa lugha ya kufundishia (Medium of Instruction Letter au IELTS/TOEFL).</li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-[#0F3D75] flex items-center gap-1.5">
                <BookOpen size={14} className="text-[#16803C]" />
                2. Barua za Mapendekezo &amp; Insha
              </p>
              <ul className="space-y-1.5 pl-5 list-disc text-slate-600 leading-relaxed">
                <li>Personal Statement / Motivation Letter inayoonyesha mchango wako Tanzania.</li>
                <li>Barua 2–3 za Recommendation kutoka kwa walimu, wahadhiri au waajiri wako.</li>
                <li>Kwa PhD/Research: Andaa Research Proposal fupi na wasiliana na Profesa mapema.</li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-red-700 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-red-600" />
                3. Tahadhari ya Usalama
              </p>
              <p className="text-slate-600 leading-relaxed">
                Ufadhili wote rasmi wa serikali na mashirika ya kimataifa (Chevening, DAAD, Fulbright, MEXT, HESLB, Samia Scholarship) hauuzi fomu wala kuchukua pesa kwa M-Pesa/Tigo Pesa. Omba moja kwa moja kwenye tovuti rasmi zilizoorodheshwa hapa.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ── RESULTS STATUS BAR ── */}
      <div
        ref={gridTopRef}
        className="flex flex-wrap items-center justify-between gap-3 px-1"
      >
        <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
          Inaonyesha{' '}
          <strong className="text-slate-900">
            {visibleScholarships.length}
          </strong>{' '}
          kati ya{' '}
          <strong className="text-[#0F3D75]">
            {filteredScholarships.length}
          </strong>{' '}
          tovuti zinazokidhi vigezo
          {!showAllItems && totalPages > 1 && ` (Ukurasa ${currentPage} kati ya ${totalPages})`}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {filteredScholarships.length > ITEMS_PER_PAGE && (
            <button
              type="button"
              onClick={() => setShowAllItems((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-xs font-semibold text-[#0F3D75] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showAllItems
                ? `Gawanya kwa Kurasa (${ITEMS_PER_PAGE})`
                : `Onyesha Zote (${filteredScholarships.length})`}
            </button>
          )}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Ondoa Vichujio</span>
            </button>
          )}
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('selections')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF3] hover:bg-[#16803C] text-[#16803C] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>TAMISEMI &amp; HESLB Portals</span>
              <ExternalLink size={12} />
            </button>
          )}
        </div>
      </div>

      {/* ── SCHOLARSHIPS GRID ── */}
      {visibleScholarships.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <Globe size={34} className="mx-auto text-slate-400" />
          <h3 className="font-display font-bold text-lg text-slate-900">
            Hakuna ufadhili uliopatikana kwa vichujio ulivyochagua
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Jaribu kuondoa baadhi ya vichujio au tafuta neno jingine kama &ldquo;Germany&rdquo;, &ldquo;Medical&rdquo;, &ldquo;Bachelor&rdquo;, au &ldquo;Tanzania&rdquo;.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Onyesha Zote ({allScholarships.length})</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleScholarships.map((item) => {
            const isSaved = savedIds.includes(item.id);
            const isFull = item.fundingType.startsWith('Ufadhili Kamili');
            return (
              <article
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:shadow-sm p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-3">
                  {/* Top clean metadata line (Zero-pill discipline) */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#16803C] truncate">
                        {item.region}
                      </p>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin size={12} className="shrink-0 text-slate-400" />
                        <span className="truncate">{item.country}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSave(item.id)}
                      aria-label={isSaved ? 'Ondoa kwenye zilizohifadhiwa' : 'Hifadhi ufadhili huu'}
                      title={isSaved ? 'Imehifadhiwa' : 'Hifadhi kwa ajili ya baadaye'}
                      className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                        isSaved
                          ? 'bg-[#FEF9D9] border-[#E7D893] text-[#0F3D75]'
                          : 'border-slate-200 text-slate-400 hover:text-[#0F3D75] hover:border-slate-300'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                    </button>
                  </div>

                  {/* Title & Provider */}
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs font-medium text-[#0F3D75] mt-1">
                      {item.provider}
                    </p>
                  </div>

                  {/* Swahili Description */}
                  <p className="font-reading text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {item.descriptionSw}
                  </p>

                  {/* Structured Academic Details */}
                  <div className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-start gap-2 text-slate-700">
                      <GraduationCap size={14} className="text-[#0F3D75] shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-semibold text-slate-800">Ngazi:</strong>{' '}
                        {item.levels.join(' · ')}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-slate-700">
                      <Layers size={14} className="text-[#16803C] shrink-0 mt-0.5" />
                      <span className="line-clamp-2">
                        <strong className="font-semibold text-slate-800">Fani:</strong>{' '}
                        {item.fields}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-slate-700">
                      <Award
                        size={14}
                        className={`shrink-0 mt-0.5 ${
                          isFull ? 'text-[#16803C]' : 'text-amber-600'
                        }`}
                      />
                      <span className={isFull ? 'font-semibold text-[#16803C]' : 'font-medium text-slate-700'}>
                        {item.fundingType}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 truncate">
                    {item.eligibilitySummary}
                  </span>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Tembelea</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── PAGINATION BAR ── */}
      {!showAllItems && totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center justify-center gap-2 pt-2 tabular-nums"
        >
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => goToPage(currentPage - 1)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft size={14} />
            <span>Nyuma</span>
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => goToPage(pageNum)}
              className={`min-w-[36px] px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                currentPage === pageNum
                  ? 'bg-[#0F3D75] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => goToPage(currentPage + 1)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
          >
            <span>Mbele</span>
            <ChevronRight size={14} />
          </button>
        </nav>
      )}
    </div>
  );
}
