import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  SlidersHorizontal,
  Eye,
  Download,
  Upload,
  FileText,
  RotateCcw,
} from 'lucide-react';
import {
  EDUCATION_CATEGORIES,
  RESOURCE_TYPES,
  TANZANIA_REGIONS,
  EXAMINATION_TYPES,
  PortalResource,
} from '../data/educationPortalData';
import { filterPortalResources } from '../utils/portalSearch';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { downloadPortalResourcePdf } from '../utils/resourceDownload';
import { getViewHref } from '../utils/seoRoutes';
import { readStaleCache, writeStaleCache } from '../utils/staleCache';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  countDocumentsByStatus,
  fetchDocumentsPage,
  searchDocumentsDeep,
  incrementDocumentDownloads,
} from '../firebase';
import { UserProfile } from '../types';
import ResourcePreviewModal from './ResourcePreviewModal';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import EducationalDisclaimerBox from './EducationalDisclaimerBox';
import AdSenseWidget from './AdSenseWidget';
import { appToast } from '../utils/appToast';

interface ResourceLibraryViewProps {
  onNavigate: (view: string, id?: string) => void;
  userProfile: UserProfile | null;
  initialQuery?: string;
  initialResourceType?: string;
  onQueryChange?: (q: string) => void;
}

const DOCS_CACHE_KEY = 'lupanulla_portal_docs_v1';

export default function ResourceLibraryView({
  onNavigate,
  userProfile,
  initialQuery = '',
  initialResourceType = 'All',
  onQueryChange,
}: ResourceLibraryViewProps) {
  const initialCachedDocs = useMemo(() => readStaleCache<PortalResource[]>(DOCS_CACHE_KEY), []);

  const [query, setQuery] = useState(initialQuery);
  const [educationLevel, setEducationLevel] = useState('All');
  const [classOrForm, setClassOrForm] = useState('All');
  const [subject, setSubject] = useState('All');
  const [year, setYear] = useState('All');
  const [region, setRegion] = useState('All');
  const [examinationType, setExaminationType] = useState('All');
  const [resourceType, setResourceType] = useState(initialResourceType);

  const [firestoreResources, setFirestoreResources] = useState<PortalResource[]>(
    initialCachedDocs || []
  );
  const [loadingLive, setLoadingLive] = useState(!initialCachedDocs);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageCursor, setPageCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreDocs, setHasMoreDocs] = useState(false);
  const [serverTotalCount, setServerTotalCount] = useState<number | null>(null);
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [deepSearching, setDeepSearching] = useState(false);
  const [deepSearchScanned, setDeepSearchScanned] = useState(0);
  const stopDeepSearchRef = useRef(false);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (initialResourceType) {
      setResourceType(initialResourceType);
    }
  }, [initialResourceType]);

  const activeCategorySlug = useMemo(() => {
    if (educationLevel === 'All') return undefined;
    return EDUCATION_CATEGORIES.find((c) => c.title === educationLevel)?.slug;
  }, [educationLevel]);

  useEffect(() => {
    let active = true;
    const loadFirestoreDocs = async () => {
      try {
        const filters: {
          status: 'approved';
          categorySlug?: string;
          subject?: string;
          year?: number;
        } = { status: 'approved' };
        // Use a single best indexed equality filter matching firestore.indexes.json
        if (subject !== 'All') {
          filters.subject = subject;
        } else if (year !== 'All' && /^\d{4}$/.test(year)) {
          filters.year = Number(year);
        } else if (activeCategorySlug) {
          filters.categorySlug = activeCategorySlug;
        }

        const [page, exactTotal] = await Promise.all([
          fetchDocumentsPage(filters, 60, null),
          countDocumentsByStatus('approved'),
        ]);
        if (active) {
          const mapped = page.items.map(mapDocumentToPortalResource);
          setFirestoreResources(mapped);
          setPageCursor(page.lastDoc);
          setHasMoreDocs(page.hasMore);
          if (exactTotal !== null) setServerTotalCount(exactTotal);
          if (!filters.subject && !filters.year && !filters.categorySlug && mapped.length > 0) {
            writeStaleCache(DOCS_CACHE_KEY, mapped);
          }
        }
      } catch (err) {
        console.warn('Could not load live Firestore documents into library catalog:', err);
      } finally {
        if (active) setLoadingLive(false);
      }
    };
    loadFirestoreDocs();
    return () => {
      active = false;
    };
  }, [activeCategorySlug, subject, year]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMoreDocs || !pageCursor) return;
    setLoadingMore(true);
    try {
      const filters: {
        status: 'approved';
        categorySlug?: string;
        subject?: string;
        year?: number;
      } = { status: 'approved' };
      if (subject !== 'All') {
        filters.subject = subject;
      } else if (year !== 'All' && /^\d{4}$/.test(year)) {
        filters.year = Number(year);
      } else if (activeCategorySlug) {
        filters.categorySlug = activeCategorySlug;
      }

      const page = await fetchDocumentsPage(filters, 60, pageCursor);
      const mapped = page.items.map(mapDocumentToPortalResource);
      setFirestoreResources((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const next = [...prev];
        for (const item of mapped) {
          if (!seen.has(item.id)) next.push(item);
        }
        return next;
      });
      setPageCursor(page.lastDoc);
      setHasMoreDocs(page.hasMore);
    } catch (err) {
      console.warn('Could not load more resources:', err);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDeepSearch = async () => {
    const qText = query.trim();
    if (!qText || deepSearching) return;
    stopDeepSearchRef.current = false;
    setDeepSearching(true);
    setDeepSearchScanned(0);
    try {
      const filters: {
        status: 'approved';
        categorySlug?: string;
        subject?: string;
        year?: number;
      } = { status: 'approved' };
      if (subject !== 'All') {
        filters.subject = subject;
      } else if (year !== 'All' && /^\d{4}$/.test(year)) {
        filters.year = Number(year);
      } else if (activeCategorySlug) {
        filters.categorySlug = activeCategorySlug;
      }

      const result = await searchDocumentsDeep(filters, qText, {
        maxScanned: 2400,
        pageSize: 200,
        shouldStop: () => stopDeepSearchRef.current,
        onProgress: ({ scanned }) => setDeepSearchScanned(scanned),
      });

      if (result.items.length > 0) {
        const mapped = result.items.map(mapDocumentToPortalResource);
        setFirestoreResources((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const next = [...prev];
          for (const item of mapped) {
            if (!seen.has(item.id)) next.push(item);
          }
          return next;
        });
        appToast(`Zimepatikana nyaraka ${mapped.length} kwenye maktaba.`, 'success');
      } else if (!result.stopped) {
        appToast(`Hakuna matokeo zaidi ndani ya nyaraka ${result.scanned.toLocaleString()} zilizokaguliwa.`, 'info');
      }
    } catch (err) {
      console.warn('Deep library search failed:', err);
      appToast('Hitilafu imetokea wakati wa kutafuta. Jaribu tena.', 'error');
    } finally {
      setDeepSearching(false);
    }
  };

  const allResources = firestoreResources;

  const classOptions = useMemo(() => {
    return Array.from(new Set(allResources.map((r) => r.classOrForm))).sort();
  }, [allResources]);

  const subjectOptions = useMemo(() => {
    return Array.from(new Set(allResources.map((r) => r.subject))).sort();
  }, [allResources]);

  const yearOptions = useMemo(() => {
    return Array.from(new Set(allResources.map((r) => String(r.year)))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [allResources]);

  const filtered = useMemo(() => {
    return filterPortalResources(allResources, {
      query,
      educationLevel,
      classOrForm,
      subject,
      year,
      region,
      examinationType,
      resourceType,
    });
  }, [allResources, query, educationLevel, classOrForm, subject, year, region, examinationType, resourceType]);

  const hasActiveFilters =
    query.trim() !== '' ||
    educationLevel !== 'All' ||
    classOrForm !== 'All' ||
    subject !== 'All' ||
    year !== 'All' ||
    region !== 'All' ||
    examinationType !== 'All' ||
    resourceType !== 'All';

  const resetAllFilters = () => {
    setQuery('');
    setEducationLevel('All');
    setClassOrForm('All');
    setSubject('All');
    setYear('All');
    setRegion('All');
    setExaminationType('All');
    setResourceType('All');
    if (onQueryChange) onQueryChange('');
  };

  return (
    <div id="resource-library-view" className="space-y-8 font-sans text-slate-900 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#16803C]">
            Books, Past Papers &amp; Downloads
          </p>
          <h1 className="font-display font-extrabold text-3xl text-[#0F3D75]">
            Educational Resource Library
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Search and filter Tanzanian study notes, NECTA past papers, regional mocks, school &amp; pre-NECTA exams, marking schemes, textbooks, lesson plans, schemes of work, teaching guides, and practical manuals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Upload size={14} />
              Upload Document (Admin)
            </button>
          )}
          {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              Manage in Admin
            </button>
          )}
        </div>
      </div>

      {/* Resource Type Tabs (All 11 Types) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setResourceType('All')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            resourceType === 'All'
              ? 'bg-[#0F3D75] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Types
        </button>
        {RESOURCE_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setResourceType(type)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              resourceType === type
                ? 'bg-[#0F3D75] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {type === 'Study Notes' ? 'Notisi' : type}
          </button>
        ))}
      </div>

      {/* Multi-Facet Filter Bar */}
      <section aria-label="Resource filters" className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex items-center gap-2.5 flex-1 bg-[#F6F8FA] border border-slate-200 rounded-lg px-3.5 py-2.5 focus-within:border-[#0F3D75] focus-within:bg-white">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (onQueryChange) onQueryChange(e.target.value);
              }}
              placeholder="Search by title, subject, class, form, school, year, or keyword..."
              aria-label="Search library resources"
              className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw size={13} />
              Clear Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Education Level</span>
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Levels</option>
              {EDUCATION_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.title}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Class / Form</span>
            <select
              value={classOrForm}
              onChange={(e) => setClassOrForm(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Classes &amp; Forms</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Subject</span>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Subjects</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Year</span>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Region</span>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Regions</option>
              {TANZANIA_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Examination Type</span>
            <select
              value={examinationType}
              onChange={(e) => setExaminationType(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0F3D75]"
            >
              <option value="All">All Exam Types</option>
              {EXAMINATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* Results Count Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
          <SlidersHorizontal size={14} className="text-[#0F3D75]" />
          Showing <strong className="text-slate-900">{filtered.length.toLocaleString()}</strong> of{' '}
          {(serverTotalCount ?? allResources.length).toLocaleString()} educational resources
        </span>
        <div className="flex items-center gap-2">
          {query.trim() && (
            deepSearching ? (
              <button
                type="button"
                onClick={() => { stopDeepSearchRef.current = true; }}
                className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 font-semibold cursor-pointer"
              >
                Stop ({deepSearchScanned.toLocaleString()} scanned)
              </button>
            ) : hasMoreDocs ? (
              <button
                type="button"
                onClick={() => void handleDeepSearch()}
                className="px-3 py-1 rounded-lg bg-[#0F3D75] text-white hover:bg-[#0B2D57] font-semibold cursor-pointer"
              >
                Search All Resources
              </button>
            ) : null
          )}
          {loadingLive && <span>Syncing latest community uploads...</span>}
        </div>
      </div>

      {downloadNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-between gap-3">
          <span>{downloadNotice}</span>
          <button
            type="button"
            onClick={() => setDownloadNotice(null)}
            className="text-amber-700 hover:underline font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Resource Cards */}
      {loadingLive ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-xl border border-slate-200 p-5 h-52 flex flex-col justify-between animate-pulse"
            >
              <div className="space-y-3">
                <div className="h-3.5 w-32 bg-slate-200 rounded" />
                <div className="h-5 w-4/5 bg-slate-200 rounded" />
                <div className="h-3.5 w-full bg-slate-100 rounded" />
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-between">
                <div className="h-3.5 w-16 bg-slate-200 rounded" />
                <div className="h-7 w-28 bg-slate-200 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : allResources.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#16803C]">
                Verified Curriculum Hub · TIE, NECTA &amp; NACTVET
              </p>
              <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                Featured Study Tracks &amp; Educational Portals
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Start immediately with structured TIE notes, NECTA past papers, A-Level combinations, and official portals across all 8 tracks.
              </p>
            </div>
            {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Upload size={14} />
                Upload Resource (PDF)
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                label: 'Notisi',
                title: 'TIE Syllabus Notisi & Flashcards',
                desc: 'Primary, O-Level & A-Level Notisi across all core Tanzanian subjects.',
                view: 'masomo',
              },
              {
                label: 'Past Papers',
                title: 'NECTA PSLE, FTNA, CSEE & ACSEE',
                desc: 'National exam papers, regional mock tests, and timed practice exams.',
                view: 'mitihani',
              },
              {
                label: 'Teachers Hub',
                title: 'Lesson Plans & Schemes of Work',
                desc: 'Competence-based teaching templates and assessment tools.',
                view: 'mwalimu-hub',
              },
            ].map((item) => (
              <a
                key={item.title}
                href={getViewHref(item.view)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate(item.view);
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-1.5 transition-colors"
              >
                <p className="text-xs font-semibold text-[#16803C]">{item.label}</p>
                <h3 className="font-display font-bold text-sm text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600">{item.desc}</p>
              </a>
            ))}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <FileText size={36} className="mx-auto text-slate-400" />
          <h2 className="font-display font-bold text-lg text-slate-900">
            No matching resources found
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Try widening your search query or clearing one of your active filters.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            {query.trim() && hasMoreDocs && !deepSearching && (
              <button
                type="button"
                onClick={() => void handleDeepSearch()}
                className="px-5 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold cursor-pointer"
              >
                Search &ldquo;{query.trim()}&rdquo; Across All Resources
              </button>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((res, idx) => (
            <article
              key={res.id}
              className="bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:shadow-sm p-5 flex flex-col justify-between gap-4 transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#16803C]">
                    {res.resourceType} · {res.classOrForm}
                  </p>
                  {isRecentlyPosted(res.uploadDate, idx) && (
                    <NewPostBadge
                      onClick={() => setPreviewResource(res)}
                      title={`Nyaraka mpya: ${res.title}`}
                    />
                  )}
                </div>
                <h2 className="font-display font-bold text-base text-slate-900 leading-snug">
                  {res.title}
                </h2>
                <RichTextRenderer
                  html={res.summaryHtml}
                  json={res.summaryJson}
                  fallbackText={res.summary}
                  compact
                  clampLines={2}
                  className="text-xs text-slate-600"
                />
                <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                  <span>{res.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.educationLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.year}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.region}</span>
                  <span aria-hidden="true">·</span>
                  <span>Uploaded {res.uploadDate}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 tabular-nums">{res.fileSize}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewResource(res)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F3D75] text-slate-700 hover:text-[#0F3D75] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Eye size={13} />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const result = await downloadPortalResourcePdf(res, async () => {
                        if (res.documentId) {
                          await incrementDocumentDownloads(res.documentId);
                        }
                      });
                      if (!result.ok) {
                        setDownloadNotice(result.error || 'PDF file not available for this resource yet.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Download size={13} />
                    Download
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {hasMoreDocs && !loadingLive && filtered.length > 0 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {loadingMore
              ? 'Loading more resources...'
              : `Load More (${allResources.length.toLocaleString()} loaded of ${(serverTotalCount ?? allResources.length).toLocaleString()})`}
          </button>
        </div>
      )}

      <AdSenseWidget slotId="1377068250" className="my-2" />

      <EducationalDisclaimerBox onNavigate={onNavigate} />

      <ResourcePreviewModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
        onOpenReader={(docId) => onNavigate('reader', docId)}
      />
    </div>
  );
}
