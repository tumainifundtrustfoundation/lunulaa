import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
import { readStaleCache, writeStaleCache } from '../utils/staleCache';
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

const PORTAL_DOCS_CACHE_KEY = 'lupanulla_portal_docs_v1';
const PORTAL_NEWS_CACHE_KEY = 'lupanulla_portal_news_v1';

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
  const initialCachedResources = useMemo(
    () => readStaleCache<PortalResource[]>(PORTAL_DOCS_CACHE_KEY),
    []
  );
  const initialCachedNews = useMemo(
    () => readStaleCache<PortalNewsArticle[]>(PORTAL_NEWS_CACHE_KEY),
    []
  );

  const [heroQuery, setHeroQuery] = useState('');
  const [heroType, setHeroType] = useState('All');
  const [activeResourceFilter, setActiveResourceFilter] = useState<string>('All');
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<PortalNewsArticle | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [liveResources, setLiveResources] = useState<PortalResource[]>(initialCachedResources || []);
  const [loadingResources, setLoadingResources] = useState(!initialCachedResources);
  const [displayedNewsUpdates, setDisplayedNewsUpdates] = useState<PortalNewsArticle[]>(
    initialCachedNews || []
  );
  const [loadingNews, setLoadingNews] = useState(!initialCachedNews);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  useEffect(() => {
    let active = true;
    fetchDocuments({ status: 'approved' })
      .then((docs) => {
        if (!active) return;
        const mapped = docs.map(mapDocumentToPortalResource);
        setLiveResources(mapped);
        writeStaleCache(PORTAL_DOCS_CACHE_KEY, mapped);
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

        const combined = [...fromCms, ...fromNews].slice(0, 4);
        setDisplayedNewsUpdates(combined);
        writeStaleCache(PORTAL_NEWS_CACHE_KEY, combined);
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
      {/* ── NECTA SFNA & FTNA 2026 ANNOUNCEMENT BANNER ── */}
      <motion.section
        aria-label="Tangazo la Matokeo ya NECTA 2026"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl bg-[#0F3D75] text-white border border-[#1E5394] shadow-sm overflow-hidden -mb-10"
      >
        <div className="px-5 py-4 sm:px-7 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047] flex items-center gap-2">
              <CalendarClock size={14} className="shrink-0" />
              <span>Matokeo Rasmi ya NECTA 2026 · Yamefunguliwa</span>
            </p>
            <h2 className="font-display font-extrabold text-base sm:text-lg leading-snug text-white">
              Matokeo ya Kidato cha Pili (FTNA 2026) &amp; Darasa la Nne (SFNA 2026)
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
              <a
                href={getViewHref('matokeo-kidato-cha-pili-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-kidato-cha-pili-2026')}
                className="underline decoration-[#FDE047]/70 hover:text-[#FDE047] font-semibold"
              >
                Mwongozo FTNA 2026
              </a>
              <a
                href={getViewHref('matokeo-darasa-la-nne-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-darasa-la-nne-2026')}
                className="underline decoration-[#FDE047]/70 hover:text-[#FDE047] font-semibold"
              >
                Mwongozo SFNA 2026
              </a>
              <a
                href={getViewHref('matokeo-kidato-cha-nne-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-kidato-cha-nne-2026')}
                className="underline decoration-[#FDE047]/70 hover:text-[#FDE047] font-semibold"
              >
                Kidato cha Nne (CSEE)
              </a>
              <a
                href={getViewHref('matangazo')}
                onClick={(e) => handleAnchorClick(e, 'matangazo')}
                className="underline decoration-[#FDE047]/70 hover:text-[#FDE047] font-semibold"
              >
                Top 50 FTNA 2026
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FDE047] hover:bg-[#FEF08A] text-[#0F3D75] text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              <span>FTNA 2026</span>
              <ExternalLink size={13} />
            </a>
            <a
              href="https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F3D75] text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              <span>SFNA 2026</span>
              <ExternalLink size={13} />
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent('📢 Angalia Matokeo ya NECTA 2026 (Kidato cha Pili FTNA & Darasa la Nne SFNA) moja kwa moja hapa: https://www.lupanulla.co.tz/results')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#16803C] hover:bg-[#15803D] text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </motion.section>

      {/* ── 1. HERO SECTION ── */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] shadow-sm overflow-hidden"
      >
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
                    {type === 'Study Notes' ? 'Notisi' : type}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer btn-press"
              >
                Search
              </button>
            </form>

            {/* Quick-Access Popular Keyword Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium mr-0.5">Popular:</span>
              <button
                type="button"
                onClick={() => {
                  if (onSearchSubmit) onSearchSubmit('CSEE', 'NECTA Past Papers');
                  else onNavigate('mitihani');
                }}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors cursor-pointer"
              >
                CSEE Past Papers
              </button>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors"
              >
                Form Five Selection 2026
              </a>
              <button
                type="button"
                onClick={() => {
                  if (onSearchSubmit) onSearchSubmit('TIE', 'Textbooks');
                  else onNavigate('masomo');
                }}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors cursor-pointer"
              >
                TIE Books
              </button>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors"
              >
                HESLB Loan
              </a>
              <a
                href={getViewHref('calculator')}
                onClick={(e) => handleAnchorClick(e, 'calculator')}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors"
              >
                GPA Calculator
              </a>
              <a
                href={getViewHref('scholarships')}
                onClick={(e) => handleAnchorClick(e, 'scholarships')}
                className="px-2.5 py-1 rounded-lg border border-[#E8D994] bg-white hover:border-[#0F3D75] hover:text-[#0F3D75] text-slate-700 font-medium transition-colors"
              >
                Global Scholarships
              </a>
            </div>

            {/* Primary & Secondary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={getViewHref('library')}
                onClick={(e) => handleAnchorClick(e, 'library')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold transition-colors cursor-pointer btn-press"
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
              <a
                href="https://portal.lupanulla.co.tz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#0F3D75] bg-white hover:bg-[#EDF4FC] text-[#0F3D75] text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>School Portal</span>
                <ExternalLink size={15} />
              </a>
            </div>

            {/* Clean Unboxed Academic Scope Summary */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 tabular-nums">
              <span>
                <strong className="text-slate-900 font-bold">
                  {liveResources.length > 0 ? liveResources.length.toLocaleString() : '56+'}
                </strong>{' '}
                {liveResources.length > 0 ? 'Published Resources' : 'Verified Portals & Guides'}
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
          <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full bg-[#EDF4FC] overflow-hidden">
            {!heroImgFailed ? (
              <img
                src="/images/portal-hero.jpg"
                alt="Tanzanian students studying together with textbooks and laptops in a sunlit library"
                width={1200}
                height={800}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover hero-image-settle"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0F3D75] to-[#16803C] text-white">
                <GraduationCap size={48} className="mb-3" />
                <p className="font-display font-bold text-lg">Tanzania Education Resource Centre</p>
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* ── 1B. LOGGED-IN MEMBER HUB (1. Videos, 2. Hidden Docs, 3. Books for Sale, 4. Teacher Docs) ── */}
      {userProfile && (
        <LoggedInMemberHub userProfile={userProfile} onNavigate={onNavigate} compact />
      )}

      {/* ── 2. EDUCATION CATEGORIES (ALL 8 LEVELS) ── */}
      <motion.section
        aria-labelledby="categories-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-6"
      >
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
          {EDUCATION_CATEGORIES.map((category, idx) => {
            const Icon = CATEGORY_ICONS[category.slug];
            const isGreen = category.accentTone === 'green';
            const categoryView = `category-${category.slug}`;
            return (
              <motion.a
                key={category.slug}
                href={getViewHref(categoryView)}
                onClick={(e) => handleAnchorClick(e, categoryView)}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.24), ease: [0.16, 1, 0.3, 1] }}
                className="group card-lift text-left bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:shadow-md p-5 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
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

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    {(categoryCounts[category.slug] || 0) > 0
                      ? `${categoryCounts[category.slug].toLocaleString()} ${
                          categoryCounts[category.slug] === 1 ? 'resource' : 'resources'
                        }`
                      : `${category.classes.length} levels · ${category.officialBody}`}
                  </span>
                  <span className="font-semibold text-[#0F3D75] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Open Page <ArrowRight size={13} />
                  </span>
                </div>
              </motion.a>
            );
          })}
        </div>
      </motion.section>

      {/* ── 3. EDUCATIONAL RESOURCE LIBRARY SHOWCASE ── */}
      <motion.section
        aria-labelledby="resource-library-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-6"
      >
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
                className={`relative px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="portal-resource-filter"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#0F3D75] -z-0"
                  />
                )}
                <span className="relative z-10">{type === 'Study Notes' ? 'Notisi' : type}</span>
              </button>
            );
          })}
        </div>

        {/* Resource Cards Grid, Zero-CLS Skeleton, or Featured Curriculum Guides Showcase */}
        {loadingResources ? (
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
                  <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
                </div>
                <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                  <div className="h-3.5 w-14 bg-slate-200 rounded" />
                  <div className="h-7 w-32 bg-slate-200 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : showcasedResources.length === 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF7] border border-[#EFE2A6] rounded-xl px-5 py-3.5">
              <div>
                <h3 className="font-display font-bold text-base text-[#0F3D75]">
                  Featured &amp; Verified Curriculum Guides &amp; Popular Study Tracks
                </h3>
                <p className="text-xs text-slate-600">
                  Instant access to TIE syllabus study notes, NECTA past papers, A-Level combinations, and 56+ verified portals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeResourceFilter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setActiveResourceFilter('All')}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Show All Types
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold cursor-pointer"
                  >
                    Upload Resource (PDF)
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  badge: 'NECTA Past Papers · PSLE, FTNA, CSEE & ACSEE',
                  title: 'National Examination Past Papers & Timed Practice',
                  desc: 'Prepare effectively with O-Level, A-Level, and Primary national examination past papers and interactive timed mock tests.',
                  view: 'mitihani',
                  cta: 'Open Past Papers',
                },
                {
                  badge: 'TIE Syllabus Notisi · Form I–VI & Standard I–VII',
                  title: 'Curriculum Notisi, Flashcards & Exam Tips',
                  desc: 'Structured Notisi across Physics, Chemistry, Biology, Mathematics, Kiswahili, English, Geography, History, and Civics.',
                  view: 'masomo',
                  cta: 'Browse Notisi',
                },
                {
                  badge: 'A-Level Combinations · PCM, PCB, EGM, HGL, HKL',
                  title: 'Form Five Combinations & University Career Guide',
                  desc: 'Compare science, business, and arts subject combinations alongside TCU degree pathways and career prospects.',
                  view: 'combinations',
                  cta: 'Explore Combinations',
                },
                {
                  badge: 'Official Portals · NECTA & TAMISEMI Selform',
                  title: 'Examination Results & Form 1 / Form 5 Selections',
                  desc: 'Direct verified links to NECTA SFNA, PSLE, FTNA, CSEE, and ACSEE results plus PO-RALG TAMISEMI and TCU portals.',
                  view: 'results',
                  cta: 'Check Official Portals',
                },
                {
                  badge: 'For Tanzanian Teachers · Competence-Based',
                  title: 'Lesson Plans, Schemes of Work & Report Templates',
                  desc: 'Ready-to-use classroom planning guides, schemes of work, assessment tools, and academic report generators.',
                  view: 'mwalimu-hub',
                  cta: 'Open Teachers Hub',
                },
                {
                  badge: 'Global Funding · 240+ Verified Databases',
                  title: 'Tanzanian & International Scholarships Directory',
                  desc: 'Discover fully funded undergraduate, master’s, and PhD scholarships alongside HESLB student loan guidelines.',
                  view: 'scholarships',
                  cta: 'Browse Scholarships',
                },
              ].map((track) => (
                <a
                  key={track.title}
                  href={getViewHref(track.view)}
                  onClick={(e) => handleAnchorClick(e, track.view)}
                  className="group card-lift bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:shadow-md p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#16803C]">{track.badge}</p>
                    <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-[#0F3D75] leading-snug">
                      {track.title}
                    </h3>
                    <p className="font-reading text-xs text-slate-600 leading-relaxed">
                      {track.desc}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0F3D75]">
                    <span>Verified Track</span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      {track.cta} <ArrowRight size={13} />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {showcasedResources.map((resource, idx) => (
              <article
                key={resource.id}
                className="card-lift bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75]/40 hover:shadow-md p-5 flex flex-col justify-between gap-4 animate-fade-in-up"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#16803C]">
                      {resource.resourceType === 'Study Notes' ? 'Notisi' : resource.resourceType} · {resource.classOrForm}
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
      </motion.section>

      {/* ── Google AdSense Responsive Unit ── */}
      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* ── 4. RESULTS, SELECTIONS & OPPORTUNITIES ── */}
      <motion.section
        aria-labelledby="results-selections-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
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
      </motion.section>

      {/* ── 5. LATEST UPDATES & EDUCATION NEWS ── */}
      <motion.section
        id="latest-updates-section"
        aria-labelledby="latest-updates-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-6"
      >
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-200 rounded" />
                  <div className="h-3 w-4/5 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedNewsUpdates.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                id: 'guide-necta',
                category: 'NECTA Calendar',
                date: '2026 Academic Cycle',
                title: 'NECTA Examination Results & Past Papers Guide (PSLE, FTNA, CSEE, ACSEE)',
                excerpt: 'Verify national exam dates, grading divisions, and official NECTA results portals directly from one directory.',
                image: '/images/news-necta.jpg',
                view: 'results',
              },
              {
                id: 'guide-tamisemi',
                category: 'TAMISEMI Selection',
                date: '2026 Admissions',
                title: 'Form One & Form Five Selection Portal & Subject Combinations',
                excerpt: 'Track PO-RALG Selform placement lists and compare Form V–VI academic combinations before choosing schools.',
                image: '/images/news-campus.jpg',
                view: 'selections',
              },
              {
                id: 'guide-tie',
                category: 'TIE Curriculum',
                date: 'Official Syllabus',
                title: 'Competence-Based Textbooks, Notisi & Teachers’ Planning Tools',
                excerpt: 'Explore structured TIE curriculum topics, schemes of work, and lesson plans prepared for Tanzanian schools.',
                image: '/images/news-teachers.jpg',
                view: 'mwalimu-hub',
              },
              {
                id: 'guide-heslb',
                category: 'Higher Learning',
                date: 'TCU · NACTVET · HESLB',
                title: 'University Admissions, Student Loans & 240+ Global Scholarships',
                excerpt: 'Prepare university applications and explore fully funded scholarships open to Tanzanian students and graduates.',
                image: '/images/news-lab.jpg',
                view: 'scholarships',
              },
            ].map((guide) => (
              <article
                key={guide.id}
                className="group card-lift bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:shadow-md"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={guide.image}
                      alt={guide.title}
                      width={640}
                      height={480}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-[#0F3D75]">{guide.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{guide.date}</span>
                    </p>
                    <h3 className="font-display font-bold text-base text-slate-900 leading-snug line-clamp-2">
                      {guide.title}
                    </h3>
                    <p className="font-reading text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {guide.excerpt}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <a
                    href={getViewHref(guide.view)}
                    onClick={(e) => handleAnchorClick(e, guide.view)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16803C] hover:text-[#146C33] hover:underline"
                  >
                    <span>Explore Guide</span>
                    <ArrowRight size={13} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayedNewsUpdates.map((post, idx) => (
              <article
                key={post.id}
                className="group card-lift bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:shadow-md"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={post.image}
                      alt={post.title}
                      width={640}
                      height={480}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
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
      </motion.section>

      {/* ── 6. TEACHERS' RESOURCE CENTRE & STUDENT LEARNING TOOLS ── */}
      <motion.section
        aria-labelledby="tools-and-teachers-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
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
              ...(userProfile
                ? [
                    {
                      title: 'Educational AI Tutor',
                      desc: 'Ask curriculum questions in English or Kiswahili and get step-by-step explanations.',
                      view: 'fisimaji',
                      icon: Bot,
                    },
                  ]
                : []),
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
                  className="group card-lift text-left p-4 rounded-xl border border-slate-200 hover:border-[#0F3D75] hover:bg-[#F6F8FA] flex items-start gap-3.5 cursor-pointer"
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
      </motion.section>

      {/* ── 6B. MULTI-SCHOOL MANAGEMENT SYSTEM (SCHOOL PORTAL) ── */}
      <motion.section
        aria-labelledby="school-portal-heading"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#042954] text-white rounded-2xl border border-[#0F3D75] p-6 sm:p-10 shadow-sm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#FFA901]">
              portal.lupanulla.co.tz · Multi-School Management System
            </p>
            <h2
              id="school-portal-heading"
              className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight leading-tight"
            >
              Lupanulla School Portal for Schools, Parents &amp; Students
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Manage Nursery, Primary, O-Level, and A-Level schools in one unified platform with academic records, NECTA examination grading, finance, library, transport, hostel management, and dedicated parent/student portals.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs text-blue-50">
              <div className="border-l-2 border-[#FFA901] pl-3">
                <p className="font-bold text-white">Academics &amp; NECTA</p>
                <p className="text-blue-200/80 text-[11px]">Nursery to A-Level grading</p>
              </div>
              <div className="border-l-2 border-[#FFA901] pl-3">
                <p className="font-bold text-white">Finance &amp; Library</p>
                <p className="text-blue-200/80 text-[11px]">Fees, accounts &amp; books</p>
              </div>
              <div className="border-l-2 border-[#FFA901] pl-3">
                <p className="font-bold text-white">Transport &amp; Hostel</p>
                <p className="text-blue-200/80 text-[11px]">Routes &amp; boarding records</p>
              </div>
              <div className="border-l-2 border-[#FFA901] pl-3">
                <p className="font-bold text-white">Parent &amp; Student</p>
                <p className="text-blue-200/80 text-[11px]">Dedicated self-service portals</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-64">
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#FFA901] hover:bg-[#e69700] text-[#042954] text-sm font-bold transition-colors whitespace-nowrap"
            >
              <span>Open School Portal</span>
              <ExternalLink size={16} />
            </a>
            <a
              href={getViewHref('mwalimu-hub')}
              onClick={(e) => handleAnchorClick(e, 'mwalimu-hub')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>Teachers&rsquo; Resources</span>
              <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </motion.section>

      {/* ── 7. NEWSLETTER SUBSCRIPTION ── */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
      >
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
      </motion.section>

      {/* Resource Preview Modal */}
      <ResourcePreviewModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
        onOpenReader={(docId) => onNavigate('reader', docId)}
      />

      {/* News Article Read More Modal */}
      <AnimatePresence>
      {selectedArticle && (
        <motion.div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
            onClick={() => setSelectedArticle(null)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="relative h-56 bg-slate-100 shrink-0">
              <img
                src={selectedArticle.image}
                alt={selectedArticle.title}
                width={800}
                height={450}
                decoding="async"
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
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
