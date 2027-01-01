import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Search,
  Eye,
  Download,
  BookOpen,
  FileText,
  GraduationCap,
} from 'lucide-react';
import {
  EDUCATION_CATEGORIES,
  EducationCategorySlug,
  PortalResource,
} from '../data/educationPortalData';
import { filterPortalResources } from '../utils/portalSearch';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { downloadPortalResourcePdf } from '../utils/resourceDownload';
import { getViewHref } from '../utils/seoRoutes';
import { readStaleCache, writeStaleCache } from '../utils/staleCache';
import ResourcePreviewModal from './ResourcePreviewModal';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import EducationalDisclaimerBox from './EducationalDisclaimerBox';
import AdSenseWidget from './AdSenseWidget';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  countApprovedByCategorySlug,
  fetchDocumentsPage,
  searchDocumentsDeep,
  fetchSiteContent,
  incrementDocumentDownloads,
} from '../firebase';
import { SiteContentEntry } from '../types';
import { appToast } from '../utils/appToast';

interface CategoryPageViewProps {
  categorySlug: EducationCategorySlug;
  onNavigate: (view: string, id?: string) => void;
}

const DOCS_CACHE_KEY = 'lupanulla_portal_docs_v1';

export default function CategoryPageView({ categorySlug, onNavigate }: CategoryPageViewProps) {
  const category =
    EDUCATION_CATEGORIES.find((c) => c.slug === categorySlug) || EDUCATION_CATEGORIES[0];

  const initialCachedDocs = useMemo(() => readStaleCache<PortalResource[]>(DOCS_CACHE_KEY), []);

  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [cmsPageOverview, setCmsPageOverview] = useState<SiteContentEntry | null>(null);
  const [allLiveResources, setAllLiveResources] = useState<PortalResource[]>(
    initialCachedDocs || []
  );
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageCursor, setPageCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreDocs, setHasMoreDocs] = useState(false);
  const [serverCategoryTotal, setServerCategoryTotal] = useState<number | null>(null);
  const [deepSearching, setDeepSearching] = useState(false);
  const [deepSearchScanned, setDeepSearchScanned] = useState(0);
  const stopDeepSearchRef = useRef(false);

  useEffect(() => {
    let active = true;
    setCmsPageOverview(null);
    fetchSiteContent({ sectionType: 'page', slug: `category-${category.slug}` }).then((items) => {
      if (active && items.length > 0) setCmsPageOverview(items[0]);
    });
    return () => { active = false; };
  }, [category.slug]);

  useEffect(() => {
    let active = true;
    setLoadingDocs(true);
    setPageCursor(null);
    setHasMoreDocs(false);
    setServerCategoryTotal(null);

    const cachedForCat = (initialCachedDocs || []).filter((r) => r.categorySlug === category.slug);
    if (cachedForCat.length > 0) {
      setAllLiveResources(cachedForCat);
    } else {
      setAllLiveResources([]);
    }

    Promise.all([
      fetchDocumentsPage({ status: 'approved', categorySlug: category.slug }, 60, null),
      countApprovedByCategorySlug(category.slug),
    ])
      .then(([page, exactCount]) => {
        if (!active) return;
        const mapped = page.items.map(mapDocumentToPortalResource);
        setAllLiveResources(mapped);
        setPageCursor(page.lastDoc);
        setHasMoreDocs(page.hasMore);
        if (exactCount !== null) setServerCategoryTotal(exactCount);
      })
      .catch((err) => {
        console.warn('Failed to fetch category resources:', err);
      })
      .finally(() => {
        if (active) setLoadingDocs(false);
      });
    return () => { active = false; };
  }, [category.slug, initialCachedDocs]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMoreDocs || !pageCursor) return;
    setLoadingMore(true);
    try {
      const page = await fetchDocumentsPage(
        { status: 'approved', categorySlug: category.slug },
        60,
        pageCursor
      );
      const mapped = page.items.map(mapDocumentToPortalResource);
      setAllLiveResources((prev) => {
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
      console.warn('Failed to load more category resources:', err);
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
      const result = await searchDocumentsDeep(
        { status: 'approved', categorySlug: category.slug },
        qText,
        {
          maxScanned: 2400,
          pageSize: 200,
          shouldStop: () => stopDeepSearchRef.current,
          onProgress: ({ scanned }) => setDeepSearchScanned(scanned),
        }
      );
      if (result.items.length > 0) {
        const mapped = result.items.map(mapDocumentToPortalResource);
        setAllLiveResources((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const next = [...prev];
          for (const item of mapped) {
            if (!seen.has(item.id)) next.push(item);
          }
          return next;
        });
        appToast(`Zimepatikana nyaraka ${mapped.length} katika ${category.title}.`, 'success');
      } else if (!result.stopped) {
        appToast(`Hakuna matokeo zaidi ndani ya nyaraka ${result.scanned.toLocaleString()} zilizokaguliwa.`, 'info');
      }
    } catch (err) {
      console.warn('Deep category search failed:', err);
      appToast('Hitilafu imetokea wakati wa kutafuta. Jaribu tena.', 'error');
    } finally {
      setDeepSearching(false);
    }
  };

  const totalInCategory = useMemo(() => {
    const loadedCount = allLiveResources.filter((r) => r.categorySlug === category.slug).length;
    return serverCategoryTotal !== null ? Math.max(serverCategoryTotal, loadedCount) : loadedCount;
  }, [allLiveResources, category.slug, serverCategoryTotal]);

  const categoryResources = useMemo(() => {
    return filterPortalResources(allLiveResources, {
      categorySlug: category.slug,
      classOrForm: selectedClass,
      subject: selectedSubject,
      query,
    });
  }, [allLiveResources, category.slug, selectedClass, selectedSubject, query]);

  return (
    <div className="space-y-8 font-sans text-slate-900 pb-12">
      {/* Breadcrumb & Category Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {EDUCATION_CATEGORIES.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => {
                setSelectedClass('All');
                setSelectedSubject('All');
                setQuery('');
                onNavigate(`category-${c.slug}`);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                c.slug === category.slug
                  ? 'bg-[#0F3D75] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Category Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-semibold text-[#16803C]">
              {category.swahiliTitle} · {category.officialBody}
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F3D75]">
              {category.title}
            </h1>
            {cmsPageOverview ? (
              <RichTextRenderer
                html={cmsPageOverview.contentHtml}
                json={cmsPageOverview.contentJson}
                fallbackText={cmsPageOverview.plainText}
              />
            ) : (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {category.overview}
              </p>
            )}
          </div>

          <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
            <a
              href={category.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>Official Authority Portal</span>
              <ExternalLink size={14} />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Full Resource Library</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Classes / Levels Strip */}
        <div className="pt-5 border-t border-slate-100 space-y-3">
          <p className="text-xs font-semibold text-slate-500">Filter by Class / Level</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedClass('All')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedClass === 'All'
                  ? 'bg-[#16803C] text-white'
                  : 'bg-[#F6F8FA] text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              All Levels
            </button>
            {category.classes.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedClass(cls)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedClass === cls
                    ? 'bg-[#16803C] text-white'
                    : 'bg-[#F6F8FA] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        {/* Core Subjects & Assessments Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen size={14} className="text-[#0F3D75]" />
              Core Subjects &amp; Programmes
            </h2>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-600">
              {category.subjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSelectedSubject(selectedSubject === subj ? 'All' : subj)}
                  className={`hover:text-[#0F3D75] hover:underline cursor-pointer ${
                    selectedSubject === subj ? 'font-bold text-[#0F3D75] underline' : ''
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <GraduationCap size={14} className="text-[#16803C]" />
              Assessments &amp; Examinations
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {category.examCodes.join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* Search Bar & Resources Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display font-bold text-xl text-slate-900">
            {category.title} Resources ({(serverCategoryTotal ?? categoryResources.length).toLocaleString()})
          </h2>
          {hasMoreDocs && (
            <p className="text-xs text-slate-500 tabular-nums">
              Showing {categoryResources.length.toLocaleString()} loaded of {totalInCategory.toLocaleString()}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 w-full sm:w-64">
              <Search size={15} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${category.title}...`}
                className="w-full text-xs text-slate-900 bg-transparent focus:outline-none"
              />
            </div>
            {query.trim() && (
              deepSearching ? (
                <button
                  type="button"
                  onClick={() => { stopDeepSearchRef.current = true; }}
                  className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 text-xs font-semibold cursor-pointer"
                >
                  Stop ({deepSearchScanned.toLocaleString()} scanned)
                </button>
              ) : hasMoreDocs ? (
                <button
                  type="button"
                  onClick={() => void handleDeepSearch()}
                  className="px-3 py-1.5 rounded-lg bg-[#0F3D75] text-white hover:bg-[#0B2D57] text-xs font-semibold cursor-pointer"
                >
                  Search All
                </button>
              ) : null
            )}
            {(selectedClass !== 'All' || selectedSubject !== 'All' || query) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedClass('All');
                  setSelectedSubject('All');
                  setQuery('');
                }}
                className="text-xs font-semibold text-[#0F3D75] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {loadingDocs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 p-5 h-48 flex flex-col justify-between animate-pulse"
              >
                <div className="space-y-3">
                  <div className="h-3.5 w-28 bg-slate-200 rounded" />
                  <div className="h-5 w-4/5 bg-slate-200 rounded" />
                  <div className="h-3.5 w-full bg-slate-100 rounded" />
                </div>
                <div className="pt-3 border-t border-slate-100 flex justify-between">
                  <div className="h-3.5 w-14 bg-slate-200 rounded" />
                  <div className="h-7 w-28 bg-slate-200 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : totalInCategory === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-[#16803C]">
                  {category.officialBody} · Verified Study Track
                </p>
                <h3 className="font-display font-bold text-lg text-[#0F3D75]">
                  Featured {category.title} Study Guides &amp; Interactive Tools
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Explore TIE curriculum notes, national exam practice tests, and official {category.officialBody} portals for {category.classes.join(', ')}.
                </p>
              </div>
              <a
                href={category.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <span>Open {category.officialBody} Portal</span>
                <ExternalLink size={13} />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <a
                href={getViewHref('masomo')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('masomo');
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-1.5 transition-colors"
              >
                <p className="text-xs font-semibold text-[#16803C]">Curriculum Notes</p>
                <p className="font-display font-bold text-sm text-slate-900">
                  TIE Syllabus Notisi &amp; Revision
                </p>
                <p className="text-xs text-slate-600">
                  Topics covering {category.subjects.slice(0, 4).join(', ')}.
                </p>
              </a>
              <a
                href={getViewHref('mitihani')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('mitihani');
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-1.5 transition-colors"
              >
                <p className="text-xs font-semibold text-[#16803C]">Exam Preparation</p>
                <p className="font-display font-bold text-sm text-slate-900">
                  Past Papers &amp; Practice Tests
                </p>
                <p className="text-xs text-slate-600">
                  Assessments: {category.examCodes.slice(0, 3).join(', ')}.
                </p>
              </a>
              <a
                href={getViewHref('library')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('library');
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-1.5 transition-colors"
              >
                <p className="text-xs font-semibold text-[#16803C]">Full Catalogue</p>
                <p className="font-display font-bold text-sm text-slate-900">
                  Explore Full Resource Library
                </p>
                <p className="text-xs text-slate-600">
                  Search all subjects, textbooks, lesson plans, and guides across Tanzania.
                </p>
              </a>
            </div>
          </div>
        ) : categoryResources.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
            <FileText size={32} className="mx-auto text-slate-400" />
            <h3 className="font-display font-bold text-base text-slate-900">
              No matching resources for this exact filter
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Clear your active class or subject filter, or explore the full Resource Library.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {query.trim() && hasMoreDocs && !deepSearching && (
                <button
                  type="button"
                  onClick={() => void handleDeepSearch()}
                  className="px-4 py-2 rounded-lg bg-[#16803C] text-white text-xs font-semibold cursor-pointer"
                >
                  Search &ldquo;{query.trim()}&rdquo; Across All {category.title}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedClass('All');
                  setSelectedSubject('All');
                  setQuery('');
                }}
                className="px-4 py-2 rounded-lg bg-[#0F3D75] text-white text-xs font-semibold cursor-pointer"
              >
                Show All {category.title} Resources
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {categoryResources.map((res, idx) => (
              <article
                key={res.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-2">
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
                  <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                    {res.title}
                  </h3>
                  <RichTextRenderer
                    html={res.summaryHtml}
                    json={res.summaryJson}
                    fallbackText={res.summary}
                    compact
                    clampLines={2}
                    className="text-xs text-slate-600"
                  />
                  <p className="text-xs text-slate-500 pt-1 tabular-nums">
                    {res.subject} · {res.year} · {res.region} · Uploaded {res.uploadDate}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 tabular-nums">{res.fileSize}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewResource(res)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F3D75] text-slate-700 hover:text-[#0F3D75] text-xs font-semibold cursor-pointer"
                    >
                      <Eye size={13} />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPortalResourcePdf(res, async () => {
                          if (res.documentId) {
                            await incrementDocumentDownloads(res.documentId);
                          }
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold cursor-pointer"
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

        {hasMoreDocs && !loadingDocs && categoryResources.length > 0 && (
          <div className="flex justify-center pt-4">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {loadingMore
                ? 'Loading more resources...'
                : `Load More (${allLiveResources.length.toLocaleString()} of ${totalInCategory.toLocaleString()})`}
            </button>
          </div>
        )}
      </section>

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
