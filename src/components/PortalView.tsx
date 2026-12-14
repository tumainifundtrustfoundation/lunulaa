import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ArrowRight,
  BookOpen,
  GraduationCap,
  School,
  Award,
  Building2,
  Wrench,
  Briefcase,
  Baby,
  FileText,
  Download,
  Eye,
  ExternalLink,
  Calculator,
  Bot,
  Play,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  CheckCircle2,
  X,
  Mail,
} from 'lucide-react';
import {
  EDUCATION_CATEGORIES,
  RESULTS_DIRECTORY,
  SELECTIONS_DIRECTORY,
  RESOURCE_TYPES,
  PortalResource,
  PortalNewsArticle,
  EducationCategorySlug,
} from '../data/educationPortalData';
import { filterPortalResources } from '../utils/portalSearch';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { downloadPortalResourcePdf } from '../utils/resourceDownload';
import { resolveDirectImageUrl } from '../utils/linkAutoDetector';
import { getViewHref } from '../utils/seoRoutes';
import ResourcePreviewModal from './ResourcePreviewModal';
import AdSenseWidget from './AdSenseWidget';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import LoggedInMemberHub from './LoggedInMemberHub';
import {
  fetchDocuments,
  fetchSiteContent,
  fetchWebsiteNews,
  incrementDocumentDownloads,
  submitFeedback,
} from '../firebase';

interface PortalViewProps {
  onNavigate: (view: string, id?: string) => void;
  userProfile: any;
  onSearchSubmit?: (query: string, resourceType?: string) => void;
}

const CATEGORY_ICONS: Record<EducationCategorySlug, React.ComponentType<{ size?: number; className?: string }>> = {
  nursery: Baby,
  primary: BookOpen,
  secondary: School,
  advanced: GraduationCap,
  colleges: Building2,
  universities: Award,
  technical: Wrench,
  professional: Briefcase,
};

export default function PortalView({ onNavigate, userProfile, onSearchSubmit }: PortalViewProps) {
  const [heroQuery, setHeroQuery] = useState('');
  const [heroType, setHeroType] = useState('All');
  const [activeResourceFilter, setActiveResourceFilter] = useState<string>('All');
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<PortalNewsArticle | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [liveResources, setLiveResources] = useState<PortalResource[]>([]);
  const [loadingResources, setLoadingResources] = useState(true);
  const [displayedNewsUpdates, setDisplayedNewsUpdates] = useState<PortalNewsArticle[]>([]);
  const [loadingNews, setLoadingNews] = useState(true);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  useEffect(() => {
    let active = true;
    fetchDocuments({ status: 'approved' })
      .then((docs) => {
        if (!active) return;
        setLiveResources(docs.map(mapDocumentToPortalResource));
      })
      .catch((err) => {
        console.warn('Could not load live portal resources:', err);
      })
      .finally(() => {
        if (active) setLoadingResources(false);
      });

    Promise.all([
      fetchSiteContent({ sectionType: 'article' }).catch(() => []),
      fetchWebsiteNews({ status: 'approved' }).catch(() => []),
    ])
      .then(([cmsEntries, websiteNews]) => {
        if (!active) return;
        const fromCms: PortalNewsArticle[] = cmsEntries.map((e) => ({
          id: `cms-${e.id}`,
          title: e.title,
          category: e.category || 'Education Update',
          date: new Date(e.updatedAt || e.createdAt).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          excerpt: e.subtitle || e.plainText.slice(0, 140),
          image: '/images/news-campus.jpg',
          readTime: `${Math.max(1, Math.ceil((e.plainText.split(/\s+/).length || 120) / 180))} min read`,
          body: [e.plainText],
          contentHtml: e.contentHtml,
          contentJson: e.contentJson,
          relatedView: 'matangazo',
        }));

        const fromNews: PortalNewsArticle[] = websiteNews.map((n) => ({
          id: `news-${n.id}`,
          title: n.title,
          category: n.category || 'Education News',
          date: new Date(n.createdAt || Date.now()).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          excerpt: (n.content || '').slice(0, 140),
          image: resolveDirectImageUrl(n.imageUrl) || '/images/news-campus.jpg',
          readTime: `${Math.max(1, Math.ceil(((n.content || '').split(/\s+/).length || 100) / 180))} min read`,
          body: [n.content || ''],
          contentHtml: n.contentHtml,
          contentJson: n.contentJson,
          relatedView: 'matangazo',
        }));

        setDisplayedNewsUpdates([...fromCms, ...fromNews].slice(0, 4));
      })
      .finally(() => {
        if (active) setLoadingNews(false);
      });

    return () => { active = false; };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const res of liveResources) {
      counts[res.categorySlug] = (counts[res.categorySlug] || 0) + 1;
    }
    return counts;
  }, [liveResources]);

  const quickResourceTypes = [
    'All',
    'Study Notes',
    'NECTA Past Papers',
    'Regional Mock Examinations',
    'Marking Schemes',
    'Lesson Plans',
    'Schemes of Work',
    'Practical Guides',
  ];

  const showcasedResources = useMemo(() => {
    return filterPortalResources(liveResources, {
      resourceType: activeResourceFilter,
    }).slice(0, 6);
  }, [liveResources, activeResourceFilter]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(heroQuery.trim(), heroType);
    } else {
      onNavigate('library');
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim();
    if (!cleaned) return;
    setNewsletterSubmitting(true);
    try {
      await submitFeedback({
        userId: userProfile?.uid || 'guest',
        userName: userProfile?.name || 'Newsletter Subscriber',
        email: cleaned,
        message: `Newsletter Alert Subscription: ${cleaned}`,
        type: 'other',
      });
      setNewsletterStatus('Your email has been saved for upcoming Lupanulla education alerts.');
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus('Could not save your alert request right now. Please try again shortly.');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    view: string,
    id?: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(view, id);
  };

  return (
    <div id="portal-view" className="space-y-16 font-sans text-slate-900 pb-12">
      {/* ── 1. HERO SECTION ── */}
      <section className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content Column */}
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#16803C]">
                Tanzania National Academic Portal · Nursery to University
              </p>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.65rem] text-[#0F3D75] leading-[1.12] tracking-tight text-balance">
                Your Complete Education Resource Centre
              </h1>
              <p className="text-slate-600 text-base leading-relaxed max-w-xl">
                Access educational materials, examination papers, results, academic opportunities and learning resources in one place.
              </p>
            </div>

            {/* Functional Multi-Criteria Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="bg-[#FEF9D9] p-2 rounded-xl border border-[#EFE2A6] flex flex-col sm:flex-row gap-2"
            >
              <div className="flex items-center gap-2.5 flex-1 bg-white rounded-lg border border-[#E8D994] px-3.5 py-2.5 focus-within:border-[#0F3D75] focus-within:ring-2 focus-within:ring-[#0F3D75]/15">
                <Search size={17} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search class, form, subject, school, year..."
                  aria-label="Search educational resources"
                  className="w-full text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
              </div>
              <select
                value={heroType}
                onChange={(e) => setHeroType(e.target.value)}
                aria-label="Filter by resource type"
                className="sm:w-44 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0F3D75]"
              >
                <option value="All">All Resource Types</option>
                {RESOURCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Primary & Secondary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={getViewHref('library')}
                onClick={(e) => handleAnchorClick(e, 'library')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Explore Resources</span>
                <ArrowRight size={16} />
              </a>
              <a
                href={getViewHref('matangazo')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  const updatesEl = document.getElementById('latest-updates-section');
                  if (updatesEl) {
                    updatesEl.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    onNavigate('matangazo');
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#16803C] bg-white hover:bg-[#ECFDF3] text-[#16803C] text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Latest Education Updates</span>
              </a>
            </div>

            {/* Clean Unboxed Academic Scope Summary */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 tabular-nums">
              <span>
                <strong className="text-slate-900 font-bold">
                  {loadingResources ? '…' : liveResources.length.toLocaleString()}
                </strong>{' '}
                Published Resources
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                <strong className="text-slate-900 font-bold">8</strong> Education Tracks
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                <strong className="text-slate-900 font-bold">26</strong> Tanzania Regions Covered
              </span>
            </div>
          </div>

          {/* Right Editorial Photography Column */}
          <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full bg-[#EDF4FC]">
            {!heroImgFailed ? (
              <img
                src="/images/portal-hero.jpg"
                alt="Tanzanian students studying together with textbooks and laptops in a sunlit library"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0F3D75] to-[#16803C] text-white">
                <GraduationCap size={48} className="mb-3" />
                <p className="font-display font-bold text-lg">Tanzania Education Resource Centre</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 1B. LOGGED-IN MEMBER HUB (1. Videos, 2. Hidden Docs, 3. Books for Sale, 4. Teacher Docs) ── */}
      {userProfile && (
        <LoggedInMemberHub userProfile={userProfile} onNavigate={onNavigate} compact />
      )}

      {/* ── 2. EDUCATION CATEGORIES (ALL 8 LEVELS) ── */}
      <section aria-labelledby="categories-heading" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 id="categories-heading" className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Education Categories
            </h2>
            <p className="text-sm text-slate-600">
              Select an academic level to open its dedicated syllabus notes, examinations, and official guides.
            </p>
          </div>
          <a
            href={getViewHref('library')}
            onClick={(e) => handleAnchorClick(e, 'library')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D75] hover:underline shrink-0 cursor-pointer"
          >
            <span>Browse All Resources</span>
            <ArrowRight size={15} />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {EDUCATION_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.slug];
            const isGreen = category.accentTone === 'green';
            const categoryView = `category-${category.slug}`;
            return (
              <a
                key={category.slug}
                href={getViewHref(categoryView)}
                onClick={(e) => handleAnchorClick(e, categoryView)}
                className="group text-left bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      isGreen
                        ? 'bg-[#ECFDF3] text-[#16803C]'
                        : 'bg-[#FEF3B3] text-[#0F3D75]'
                    }`}
                  >
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-[#0F3D75] transition-colors">
                      {category.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{category.swahiliTitle}</p>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {category.shortDesc}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 tabular-nums">
                    {(categoryCounts[category.slug] || 0).toLocaleString()}{' '}
                    {(categoryCounts[category.slug] || 0) === 1 ? 'resource' : 'resources'}
                  </span>
                  <span className="font-semibold text-[#0F3D75] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Open Page <ArrowRight size={13} />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ── 3. EDUCATIONAL RESOURCE LIBRARY SHOWCASE ── */}
      <section aria-labelledby="resource-library-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 id="resource-library-heading" className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Educational Resource Library
            </h2>
            <p className="text-sm text-slate-600">
              Study notes, NECTA past papers, regional mocks, marking schemes, textbooks, lesson plans, and practical guides.
            </p>
          </div>
          <a
            href={getViewHref('library')}
            onClick={(e) => handleAnchorClick(e, 'library')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Full Searchable Library</span>
            <ArrowRight size={14} />
          </a>
        </div>

        {/* Interactive Resource Type Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter resources by type"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {quickResourceTypes.map((type) => {
            const active = activeResourceFilter === type;
            return (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveResourceFilter(type)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F3D75] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>

        {/* Resource Cards Grid or Clean Empty State */}
        {loadingResources ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading published educational resources...
          </div>
        ) : showcasedResources.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <FileText size={32} className="mx-auto text-slate-400" />
            <h3 className="font-display font-bold text-base text-slate-900">
              {liveResources.length === 0
                ? 'No educational resources have been uploaded yet.'
                : `No ${activeResourceFilter} resources uploaded yet.`}
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {liveResources.length === 0
                ? 'No educational resources have been uploaded yet. Please check back soon.'
                : 'Select another resource type filter or check back soon as new verified materials are published.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {activeResourceFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveResourceFilter('All')}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Show All Types
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="px-4 py-2 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold cursor-pointer"
                >
                  Upload First Resource (PDF)
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {showcasedResources.map((resource, idx) => (
              <article
                key={resource.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#16803C]">
                      {resource.resourceType} · {resource.classOrForm}
                    </p>
                    {isRecentlyPosted(resource.uploadDate, idx) && (
                      <NewPostBadge
                        onClick={() => setPreviewResource(resource)}
                        title={`Nyaraka mpya: ${resource.title}`}
                      />
                    )}
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                    {resource.documentId ? (
                      <a
                        href={getViewHref('reader', resource.documentId)}
                        onClick={(e) => handleAnchorClick(e, 'reader', resource.documentId)}
                        className="hover:text-[#0F3D75] hover:underline transition-colors"
                      >
                        {resource.title}
                      </a>
                    ) : (
                      resource.title
                    )}
                  </h3>
                  <p className="font-reading text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {resource.summary}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                    <span>{resource.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{resource.educationLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{resource.year}</span>
                    <span aria-hidden="true">·</span>
                    <span>Uploaded {resource.uploadDate}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 tabular-nums">{resource.fileSize}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewResource(resource)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F3D75] text-slate-700 hover:text-[#0F3D75] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Eye size={13} />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPortalResourcePdf(resource, async () => {
                          if (resource.documentId) {
                            await incrementDocumentDownloads(resource.documentId);
                          }
                        })
                      }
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
      </section>

      {/* ── Google AdSense Responsive Unit ── */}
      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* ── 4. RESULTS, SELECTIONS & OPPORTUNITIES ── */}
      <section aria-labelledby="results-selections-heading" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* NECTA Examination Results Box */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F3D75]">Verified Official Portals</p>
                <h2 id="results-selections-heading" className="font-display font-bold text-2xl text-slate-900 mt-0.5">
                  NECTA Examination Results
                </h2>
              </div>
              <a
                href={getViewHref('results')}
                onClick={(e) => handleAnchorClick(e, 'results')}
                className="text-xs font-semibold text-[#0F3D75] hover:underline whitespace-nowrap cursor-pointer"
              >
                View All Results →
              </a>
            </div>
            <p className="text-sm text-slate-600">
              Direct verified links to Standard Four, Standard Seven, Form Two, Form Four, and Form Six national examination results.
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {RESULTS_DIRECTORY.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.level} · {item.latestYear}
                    </p>
                  </div>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EDF4FC] hover:bg-[#0F3D75] text-[#0F3D75] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Check {item.code}
                    <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selections, Universities & Scholarships Box */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#16803C]">TAMISEMI · TCU · NACTVET · HESLB</p>
                <h2 className="font-display font-bold text-2xl text-slate-900 mt-0.5">
                  Selections &amp; Academic Opportunities
                </h2>
              </div>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="text-xs font-semibold text-[#16803C] hover:underline whitespace-nowrap cursor-pointer"
              >
                Explore All →
              </a>
            </div>
            <p className="text-sm text-slate-600">
              Form One &amp; Form Five selections, university and college admissions, HESLB student loans, and national scholarships.
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {SELECTIONS_DIRECTORY.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.authority} · {item.cycle}
                    </p>
                  </div>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ECFDF3] hover:bg-[#16803C] text-[#16803C] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Portal
                    <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F3D75]">
                Global Scholarships Directory (240+ Websites)
              </p>
              <p className="text-[11px] text-slate-500">
                Full funding across UK, Europe, USA, Canada, Asia, Australia &amp; Africa.
              </p>
            </div>
            <a
              href={getViewHref('scholarships')}
              onClick={(e) => handleAnchorClick(e, 'scholarships')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Browse 240+ Scholarships</span>
              <ArrowRight size={13} />
            </a>
          </div>
        </div>
      </section>

      {/* ── 5. LATEST UPDATES & EDUCATION NEWS ── */}
      <section id="latest-updates-section" aria-labelledby="latest-updates-heading" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 id="latest-updates-heading" className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Latest Education Updates
            </h2>
            <p className="text-sm text-slate-600">
              Education news, newly added examination papers, study notes, selection announcements, and official dates.
            </p>
          </div>
          <a
            href={getViewHref('matangazo')}
            onClick={(e) => handleAnchorClick(e, 'matangazo')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D75] hover:underline shrink-0 cursor-pointer"
          >
            <span>All News &amp; Announcements</span>
            <ArrowRight size={15} />
          </a>
        </div>

        {loadingNews ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading latest education news...
          </div>
        ) : displayedNewsUpdates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2.5">
            <FileText size={30} className="mx-auto text-slate-400" />
            <h3 className="font-display font-bold text-base text-slate-900">
              No education news or updates have been published yet.
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Verified announcements, NECTA dates, and educational articles published by our editorial team will appear here. Please check back soon.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
              >
                Publish News in Admin
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayedNewsUpdates.map((post, idx) => (
              <article
                key={post.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={post.image}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith('/images/news-campus.jpg')) {
                          e.currentTarget.src = '/images/news-campus.jpg';
                        }
                      }}
                    />
                    {isRecentlyPosted(post.date, idx) && (
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <NewPostBadge
                          onClick={() => setSelectedArticle(post)}
                          title={`Habari mpya: ${post.title}`}
                        />
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-2.5">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-[#0F3D75]">{post.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{post.date}</span>
                    </p>
                    <h3 className="font-display font-bold text-base text-slate-900 leading-snug line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="font-reading text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(post)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16803C] hover:text-[#146C33] hover:underline cursor-pointer"
                  >
                    <span>Read More</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ── 6. TEACHERS' RESOURCE CENTRE & STUDENT LEARNING TOOLS ── */}
      <section aria-labelledby="tools-and-teachers-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Teachers' Resource Centre */}
        <div className="lg:col-span-5 bg-[#0F3D75] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#86EFAC]">For Tanzanian Educators</p>
            <h2 id="tools-and-teachers-heading" className="font-display font-bold text-2xl text-white">
              Teachers&rsquo; Resource Centre
            </h2>
            <p className="text-sm text-blue-100 leading-relaxed">
              Save preparation time with competence-based classroom documents, automated school results processing, and assessment templates.
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-medium text-blue-50">
              <li className="flex items-center gap-2">
                <FileText size={15} className="text-[#86EFAC] shrink-0" />
                Lesson Plans
              </li>
              <li className="flex items-center gap-2">
                <ClipboardList size={15} className="text-[#86EFAC] shrink-0" />
                Schemes of Work
              </li>
              <li className="flex items-center gap-2">
                <FileSpreadsheet size={15} className="text-[#86EFAC] shrink-0" />
                Academic Reports
              </li>
              <li className="flex items-center gap-2">
                <BookOpen size={15} className="text-[#86EFAC] shrink-0" />
                Teaching Materials
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#86EFAC] shrink-0" />
                Assessment Tools
              </li>
              <li className="flex items-center gap-2">
                <Award size={15} className="text-[#86EFAC] shrink-0" />
                Examination Templates
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={getViewHref('mwalimu-hub')}
              onClick={(e) => handleAnchorClick(e, 'mwalimu-hub')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>Open Teachers&rsquo; Centre</span>
              <ArrowRight size={15} />
            </a>
            <button
              type="button"
              onClick={() => {
                if (onSearchSubmit) onSearchSubmit('', 'Lesson Plans');
                else onNavigate('library');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Browse Templates
            </button>
          </div>
        </div>

        {/* Student Learning Tools (All 6 Requested Tools) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#16803C]">Interactive Study Suite</p>
            <h2 className="font-display font-bold text-2xl text-slate-900 mt-0.5">
              Student Learning Tools
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                title: 'GPA & Division Calculator',
                desc: 'Compute O-Level & A-Level NECTA Division points and University GPA accurately.',
                view: 'calculator',
                icon: Calculator,
              },
              {
                title: 'Online Practice Tests',
                desc: 'Timed exam simulations and past paper quizzes with instant feedback.',
                view: 'mitihani',
                icon: FileText,
              },
              {
                title: 'Subject Revision',
                desc: 'Structured TIE syllabus topics, flashcards, and key examination tips.',
                view: 'masomo',
                icon: BookOpen,
              },
              {
                title: 'Video Lessons',
                desc: 'Topic-by-topic video explanations for Science, Mathematics, and Humanities.',
                view: 'videos',
                icon: Play,
              },
              {
                title: 'Educational AI Tutor',
                desc: 'Ask curriculum questions in English or Kiswahili and get step-by-step explanations.',
                view: 'fisimaji',
                icon: Bot,
              },
              {
                title: 'Study Timetable Generator',
                desc: 'Build a personalized weekly revision schedule focused on your priority subjects.',
                view: 'timetable',
                icon: CalendarClock,
              },
            ].map((tool) => {
              const ToolIcon = tool.icon;
              return (
                <a
                  key={tool.title}
                  href={getViewHref(tool.view)}
                  onClick={(e) => handleAnchorClick(e, tool.view)}
                  className="group text-left p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:bg-[#F6F8FA] transition-all flex items-start gap-3.5 cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#EDF4FC] text-[#0F3D75] group-hover:bg-[#0F3D75] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <ToolIcon size={18} />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0F3D75]">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{tool.desc}</p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 7. NEWSLETTER SUBSCRIPTION ── */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-semibold text-[#16803C]">Academic Alerts</p>
          <h2 className="font-display font-bold text-2xl text-slate-900">
            Receive NECTA Results, Selections &amp; New Papers by Email
          </h2>
          <p className="text-sm text-slate-600">
            Stay notified whenever new examination papers, TAMISEMI selections, HESLB guidelines, or curriculum notes are published.
          </p>
        </div>

        <div className="w-full lg:w-[420px]">
          <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address..."
              aria-label="Email address for education alerts"
              className="flex-1 rounded-lg border border-slate-300 bg-[#F6F8FA] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D75] focus:bg-white"
            />
            <button
              type="submit"
              disabled={newsletterSubmitting}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Mail size={15} />
              {newsletterSubmitting ? 'Saving...' : 'Subscribe'}
            </button>
          </form>
          {newsletterStatus && (
            <p className="text-xs font-medium text-[#16803C] mt-2 flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              {newsletterStatus}
            </p>
          )}
        </div>
      </section>

      {/* Resource Preview Modal */}
      <ResourcePreviewModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
        onOpenReader={(docId) => onNavigate('reader', docId)}
      />

      {/* News Article Read More Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-modal-title"
        >
          <div
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
            onClick={() => setSelectedArticle(null)}
          />
          <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="relative h-56 bg-slate-100 shrink-0">
              <img
                src={selectedArticle.image}
                alt={selectedArticle.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Close article"
                className="absolute top-4 right-4 p-2 rounded-lg bg-slate-900/70 hover:bg-slate-900 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto space-y-4">
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-[#16803C]">{selectedArticle.category}</span>
                <span aria-hidden="true"> · </span>
                <span>{selectedArticle.date}</span>
                <span aria-hidden="true"> · </span>
                <span>{selectedArticle.readTime}</span>
              </p>
              <h2 id="article-modal-title" className="font-display font-bold text-xl sm:text-2xl text-slate-900 leading-snug">
                {selectedArticle.title}
              </h2>
              {selectedArticle.contentHtml || selectedArticle.contentJson ? (
                <RichTextRenderer
                  html={selectedArticle.contentHtml}
                  json={selectedArticle.contentJson}
                  fallbackText={selectedArticle.body.join('\n\n')}
                />
              ) : (
                <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                  {selectedArticle.body.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-[#F6F8FA] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = selectedArticle.relatedView;
                  setSelectedArticle(null);
                  onNavigate(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
              >
                <span>Open Related Resources</span>
                <ArrowRight size={14} />
              </button>
              {selectedArticle.officialUrl && (
                <a
                  href={selectedArticle.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16803C] hover:underline"
                >
                  Visit Official Authority Portal
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
