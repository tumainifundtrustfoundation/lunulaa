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
    <div className="ds-stack font-sans text-slate-900 pb-12">
      {/* Breadcrumb & Category Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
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
              className={`min-h-[40px] px-3.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
      <section className="ds-panel bg-white border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="ds-label text-[#16803C]">
              {category.swahiliTitle} · {category.officialBody}
            </p>
            <h1 className="ds-h1 text-[#0F3D75]">
              {category.title}
            </h1>
            {cmsPageOverview ? (
              <RichTextRenderer
                html={cmsPageOverview.contentHtml}
                json={cmsPageOverview.contentJson}
                fallbackText={cmsPageOverview.plainText}
              />
            ) : (
              <p className="ds-body text-slate-600">
                {category.overview}
              </p>
            )}
          </div>

          <div className="ds-btn-group lg:flex-col lg:items-stretch shrink-0">
            <a
              href={category.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white whitespace-nowrap"
            >
              <span>Official Authority Portal</span>
              <ExternalLink size={16} />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="ds-btn border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 whitespace-nowrap cursor-pointer"
            >
              <span>Full Resource Library</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Classes / Levels Strip */}
        <div className="pt-5 border-t border-slate-100 space-y-3">
          <p className="ds-label text-slate-500">Filter by Class / Level</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedClass('All')}
              className={`min-h-[40px] px-4 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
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
                className={`min-h-[40px] px-4 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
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
        <div className="grid grid-cols-1 md:grid-cols-2 ds-grid pt-4 border-t border-slate-100">
          <div className="space-y-2">
            <h2 className="text-[14px] font-semibold text-slate-900 flex items-center gap-2">
              <BookOpen size={15} className="text-[#0F3D75]" />
              Core Subjects &amp; Programmes
            </h2>
            <div className="flex flex-wrap gap-x-3.5 gap-y-2 text-[14px] text-slate-600">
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
            <h2 className="text-[14px] font-semibold text-slate-900 flex items-center gap-2">
              <GraduationCap size={15} className="text-[#16803C]" />
              Assessments &amp; Examinations
            </h2>
            <p className="text-[14px] text-slate-600 leading-relaxed">
              {category.examCodes.join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* Search Bar & Resources Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="ds-h2 text-slate-900">
            {category.title} Resources ({(serverCategoryTotal ?? categoryResources.length).toLocaleString()})
          </h2>
          {hasMoreDocs && (
            <p className="ds-label text-slate-500 tabular-nums">
              Showing {categoryResources.length.toLocaleString()} loaded of {totalInCategory.toLocaleString()}
            </p>
          )}

          <div className="ds-btn-group">
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-[10px] px-3.5 min-h-[46px] w-full sm:w-64">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${category.title}...`}
                className="w-full text-[14px] text-slate-900 bg-transparent focus:outline-none"
              />
            </div>
            {query.trim() && (
              deepSearching ? (
                <button
                  type="button"
                  onClick={() => { stopDeepSearchRef.current = true; }}
                  className="min-h-[42px] px-4 rounded-[10px] bg-amber-100 text-amber-900 hover:bg-amber-200 text-[14px] font-semibold cursor-pointer"
                >
                  Stop ({deepSearchScanned.toLocaleString()} scanned)
                </button>
              ) : hasMoreDocs ? (
                <button
                  type="button"
                  onClick={() => void handleDeepSearch()}
                  className="min-h-[42px] px-4 rounded-[10px] bg-[#0F3D75] text-white hover:bg-[#0B2D57] text-[14px] font-semibold cursor-pointer"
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
                className="text-[14px] font-semibold text-[#0F3D75] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {loadingDocs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ds-grid" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="ds-card bg-white border border-slate-200 h-48 flex flex-col justify-between animate-pulse"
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
          <div className="ds-panel bg-white border border-slate-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-2">
                <p className="ds-label text-[#16803C]">
                  {category.officialBody} · Verified Study Track
                </p>
                <h3 className="ds-h2 text-[#0F3D75]">
                  Featured {category.title} Study Guides &amp; Interactive Tools
                </h3>
                <p className="ds-body text-slate-600">
                  Explore TIE curriculum notes, national exam practice tests, and official {category.officialBody} portals for {category.classes.join(', ')}.
                </p>
              </div>
              <a
                href={category.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white whitespace-nowrap shrink-0"
              >
                <span>Open {category.officialBody} Portal</span>
                <ExternalLink size={16} />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 ds-grid">
              <a
                href={getViewHref('masomo')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('masomo');
                }}
                className="ds-card border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-2 transition-colors"
              >
                <p className="ds-label text-[#16803C]">Curriculum Notes</p>
                <p className="ds-h3 text-slate-900">
                  TIE Syllabus Notisi &amp; Revision
                </p>
                <p className="text-[14px] text-slate-600 leading-relaxed">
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
                className="ds-card border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-2 transition-colors"
              >
                <p className="ds-label text-[#16803C]">Exam Preparation</p>
                <p className="ds-h3 text-slate-900">
                  Past Papers &amp; Practice Tests
                </p>
                <p className="text-[14px] text-slate-600 leading-relaxed">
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
                className="ds-card border border-slate-200 hover:border-[#0F3D75] bg-[#FFFDF7] space-y-2 transition-colors"
              >
                <p className="ds-label text-[#16803C]">Full Catalogue</p>
                <p className="ds-h3 text-slate-900">
                  Explore Full Resource Library
                </p>
                <p className="text-[14px] text-slate-600 leading-relaxed">
                  Search all subjects, textbooks, lesson plans, and guides across Tanzania.
                </p>
              </a>
            </div>
          </div>
        ) : categoryResources.length === 0 ? (
          <div className="ds-panel bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-4">
            <FileText size={32} className="mx-auto text-slate-400" />
            <h3 className="ds-h3 text-slate-900">
              No matching resources for this exact filter
            </h3>
            <p className="ds-body text-slate-600 max-w-md mx-auto">
              Clear your active class or subject filter, or explore the full Resource Library.
            </p>
            <div className="ds-btn-group justify-center pt-2">
              {query.trim() && hasMoreDocs && !deepSearching && (
                <button
                  type="button"
                  onClick={() => void handleDeepSearch()}
                  className="ds-btn bg-[#16803C] text-white cursor-pointer"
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
                className="ds-btn bg-[#0F3D75] text-white cursor-pointer"
              >
                Show All {category.title} Resources
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ds-grid">
            {categoryResources.map((res, idx) => (
              <article
                key={res.id}
                className="ds-card bg-white border border-slate-200 hover:border-[#0F3D75] flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="ds-label text-[#16803C]">
                      {res.resourceType} · {res.classOrForm}
                    </p>
                    {isRecentlyPosted(res.uploadDate, idx) && (
                      <NewPostBadge
                        onClick={() => setPreviewResource(res)}
                        title={`Nyaraka mpya: ${res.title}`}
                      />
                    )}
                  </div>
                  <h3 className="ds-h3 text-slate-900">
                    {res.title}
                  </h3>
                  <RichTextRenderer
                    html={res.summaryHtml}
                    json={res.summaryJson}
                    fallbackText={res.summary}
                    compact
                    clampLines={2}
                    className="text-[14px] text-slate-600 leading-relaxed"
                  />
                  <p className="text-[13px] text-slate-500 pt-1 tabular-nums">
                    {res.subject} · {res.year} · {res.region} · Uploaded {res.uploadDate}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[13px] text-slate-500 tabular-nums">{res.fileSize}</span>
                  <div className="ds-btn-group">
                    <button
                      type="button"
                      onClick={() => setPreviewResource(res)}
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-[10px] border border-slate-200 hover:border-[#0F3D75] text-slate-700 hover:text-[#0F3D75] text-[14px] font-semibold cursor-pointer"
                    >
                      <Eye size={15} />
                      <span>View</span>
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
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-[10px] bg-[#16803C] hover:bg-[#146C33] text-white text-[14px] font-semibold cursor-pointer"
                    >
                      <Download size={15} />
                      <span>Download</span>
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
              className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white cursor-pointer"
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
