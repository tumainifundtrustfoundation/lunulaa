import React, { useState, useEffect } from 'react';
import {
  ExternalLink,
  Search,
  Award,
  GraduationCap,
  Landmark,
  BookOpen,
  Calculator,
  CheckCircle2,
  ArrowRight,
  Megaphone,
  HelpCircle,
} from 'lucide-react';
import {
  RESULTS_DIRECTORY,
  SELECTIONS_DIRECTORY,
} from '../data/educationPortalData';
import {
  NECTA_2026_GUIDE_LIST,
  NECTA_RESULTS_HUB_FAQS,
} from '../data/necta2026Guides';
import { getViewHref } from '../utils/seoRoutes';
import { fetchExamResults } from '../firebase';
import { ExamResult } from '../types';

interface ResultsSelectionsViewProps {
  initialTab: 'results' | 'selections';
  onNavigate: (view: string, id?: string) => void;
}

export default function ResultsSelectionsView({
  initialTab,
  onNavigate,
}: ResultsSelectionsViewProps) {
  const [activeTab, setActiveTab] = useState<'results' | 'selections'>(initialTab);
  const [selectionFilter, setSelectionFilter] = useState<string>('All');
  const [candidateSearch, setCandidateSearch] = useState<string>('');
  const [publishedResults, setPublishedResults] = useState<ExamResult[]>([]);
  const [loadingResults, setLoadingResults] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let active = true;
    const loadSchoolResults = async () => {
      setLoadingResults(true);
      try {
        const list = await fetchExamResults();
        if (active && Array.isArray(list)) {
          setPublishedResults(list.filter((r) => r.status === 'published'));
        }
      } catch (err) {
        console.warn('Could not load published mock results:', err);
      } finally {
        if (active) setLoadingResults(false);
      }
    };
    loadSchoolResults();
    return () => {
      active = false;
    };
  }, []);

  const filteredSchoolResults = publishedResults.filter((r) => {
    const q = candidateSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.studentName.toLowerCase().includes(q) ||
      r.candidateCode.toLowerCase().includes(q) ||
      r.level.toLowerCase().includes(q)
    );
  });

  const selectionCategories = [
    'All',
    'Form One Selections',
    'Form Five Selections',
    'Universities & Colleges',
    'Scholarships & Loans',
    'Announcements',
  ];

  const filteredSelections =
    selectionFilter === 'All'
      ? SELECTIONS_DIRECTORY
      : SELECTIONS_DIRECTORY.filter((item) => item.category === selectionFilter);

  return (
    <div id="results-selections-view" className="space-y-8 font-sans text-slate-900 pb-12">
      {/* Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#16803C]">
            Verified Tanzania Education Authorities · NECTA · TAMISEMI · TCU · NACTVET · HESLB
          </p>
          <h1 className="font-display font-extrabold text-3xl text-[#0F3D75]">
            {activeTab === 'results'
              ? 'Matokeo NECTA 2026 — Examination Results Centre'
              : 'Selections, Universities & Scholarships'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {activeTab === 'results'
              ? 'Viungo rasmi vya matokeo.necta.go.tz na www.necta.go.tz kwa Darasa la Nne (SFNA 2026), Kidato cha Pili (FTNA 2026), Kidato cha Nne (CSEE 2026/2027), PSLE na ACSEE.'
              : 'Check official Form One and Form Five selections, university and college admissions, HESLB higher education loans, Samia Scholarships, and Ministry announcements.'}
          </p>
        </div>

        {/* Segmented Switcher */}
        <div className="flex items-center gap-1 p-1 bg-[#F6F8FA] border border-slate-200 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'results'
                ? 'bg-[#0F3D75] text-white shadow-xs'
                : 'text-slate-700 hover:text-[#0F3D75]'
            }`}
          >
            Examination Results
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('selections')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'selections'
                ? 'bg-[#16803C] text-white shadow-xs'
                : 'text-slate-700 hover:text-[#16803C]'
            }`}
          >
            Selections &amp; Scholarships
          </button>
        </div>
      </section>

      {activeTab === 'results' ? (
        <div className="space-y-10">
          {/* 2026 NECTA Dedicated Guides & Direct Links */}
          <section className="space-y-4">
            <h2 className="font-display font-bold text-xl text-[#0F3D75]">
              Mwongozo wa Matokeo ya NECTA 2026 (FTNA, SFNA &amp; CSEE)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {NECTA_2026_GUIDE_LIST.map((guide) => (
                <article
                  key={guide.slug}
                  className="bg-[#FFFDF7] rounded-xl border border-[#EFE2A6] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-[#16803C] tabular-nums">
                      {guide.code} · {guide.yearLabel}
                    </span>
                    <h3 className="font-display font-bold text-base text-[#0F3D75] leading-snug">
                      {guide.h1}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {guide.intro}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE2A6]/70">
                    <a
                      href={getViewHref(guide.view)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        onNavigate(guide.view);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Soma Mwongozo</span>
                      <ArrowRight size={13} />
                    </a>
                    <a
                      href={guide.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#0F3D75] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>NECTA</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Official NECTA Portals Grid */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-xl text-slate-900">
                Official NECTA National Results Portals
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D75] hover:underline cursor-pointer"
              >
                <Calculator size={14} />
                Open NECTA GPA &amp; Division Calculator
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {RESULTS_DIRECTORY.map((item) => (
                <article
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] p-6 flex flex-col justify-between gap-5 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F3D75] tabular-nums">
                        {item.code} · {item.latestYear}
                      </span>
                      <Award size={18} className="text-[#16803C]" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">{item.level}</p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                    <ol className="space-y-1.5 pt-2 border-t border-slate-100 list-decimal list-inside text-xs text-slate-600">
                      {item.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>

                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors"
                  >
                    <span>Open Official {item.code} Portal</span>
                    <ExternalLink size={13} />
                  </a>
                </article>
              ))}
            </div>
          </section>

          {/* Portal Published School / Mock Results Lookup */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display font-bold text-xl text-slate-900">
                  School &amp; Regional Mock Results Lookup
                </h2>
                <p className="text-xs text-slate-600">
                  Search mock and terminal results published directly by verified Tanzanian schools on this portal.
                </p>
              </div>
              <div className="flex items-center gap-2 bg-[#F6F8FA] border border-slate-200 rounded-lg px-3.5 py-2 w-full md:w-72">
                <Search size={15} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={candidateSearch}
                  onChange={(e) => setCandidateSearch(e.target.value)}
                  placeholder="Candidate name or code (e.g. S0101)..."
                  className="w-full text-xs text-slate-900 bg-transparent focus:outline-none"
                />
              </div>
            </div>

            {loadingResults ? (
              <p className="text-xs text-slate-500 py-4">Loading published school records...</p>
            ) : filteredSchoolResults.length === 0 ? (
              <div className="bg-[#F6F8FA] rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">
                    No matching school mock records yet
                  </p>
                  <p className="text-xs text-slate-600">
                    Use the official NECTA portals above for national examination results, or explore Regional School Rankings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('mikoa')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <span>Regional School Rankings</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Candidate Code</th>
                      <th className="py-2.5 pr-4 font-semibold">Student Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Exam &amp; Level</th>
                      <th className="py-2.5 pr-4 font-semibold">Division</th>
                      <th className="py-2.5 font-semibold">GPA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {filteredSchoolResults.slice(0, 15).map((r) => (
                      <tr key={r.id} className="hover:bg-[#F6F8FA]">
                        <td className="py-3 pr-4 font-mono font-semibold text-[#0F3D75]">{r.candidateCode}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{r.studentName}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {r.examType} · {r.level} ({r.year})
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#16803C]">{r.division}</td>
                        <td className="py-3 font-mono font-semibold text-slate-900">{r.gpa.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Bilingual FAQ matching FAQPage JSON-LD */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <h2 className="font-display font-bold text-xl text-[#0F3D75] flex items-center gap-2">
              <HelpCircle size={19} className="text-[#16803C] shrink-0" />
              <span>Maswali Yanayoulizwa Mara kwa Mara — Matokeo NECTA 2026</span>
            </h2>
            <div className="divide-y divide-slate-100">
              {NECTA_RESULTS_HUB_FAQS.map((faq, idx) => (
                <article key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <h3 className="font-display font-bold text-sm sm:text-base text-slate-900">
                    {faq.question}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Global Scholarships 240+ Banner */}
          <div className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#16803C]">
                Kanzidata ya Kimataifa · Sekondari hadi PhD
              </p>
              <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                Unatafuta Ufadhili wa Masomo Nje na Ndani ya Tanzania (Scholarships)?
              </h2>
              <p className="text-xs text-slate-600 max-w-2xl">
                Fungua orodha ya tovuti 240+ za scholarships zilizothibitishwa duniani kote — Chevening, DAAD, Erasmus Mundus, Fulbright, MEXT Japan, Australia Awards, UWC Sekondari, na mifuko ya Tanzania.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scholarships')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Fungua Scholarships 240+</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {selectionCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectionFilter(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectionFilter === cat
                    ? 'bg-[#16803C] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Selections, Universities & Scholarships Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredSelections.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-[#16803C] p-6 flex flex-col justify-between gap-5 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#16803C]">
                      {item.category} · {item.cycle}
                    </span>
                    {item.category === 'Scholarships & Loans' ? (
                      <Landmark size={18} className="text-[#0F3D75]" />
                    ) : item.category === 'Announcements' ? (
                      <Megaphone size={18} className="text-[#0F3D75]" />
                    ) : (
                      <GraduationCap size={18} className="text-[#0F3D75]" />
                    )}
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-lg text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">{item.authority}</p>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  <ul className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-700">
                    {item.highlights.map((hl, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-[#16803C] shrink-0 mt-0.5" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors"
                  >
                    <span>Visit Official Portal</span>
                    <ExternalLink size={13} />
                  </a>
                  {item.category === 'Form Five Selections' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('combinations')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#16803C] hover:underline cursor-pointer"
                    >
                      <BookOpen size={13} />
                      View A-Level Combinations Guide
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
