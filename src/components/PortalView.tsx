import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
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
  ChevronDown,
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
import { ScrollReveal, ScrollStagger, ScrollStaggerItem } from './ScrollReveal';
import AnimatedCounter from './AnimatedCounter';
import { getParallaxRange } from '../utils/scrollMotion';
import {
  fetchDocumentsPage,
  fetchSiteContent,
  fetchWebsiteNews,
  incrementDocumentDownloads,
  submitFeedback,
  countDocumentsByStatus,
  countApprovedByCategorySlugs,
} from '../firebase';

interface PortalViewProps {
  onNavigate: (view: string, id?: string) => void;
  userProfile: any;
  onSearchSubmit?: (query: string, resourceType?: string) => void;
  language?: 'sw' | 'en';
}

const PORTAL_DOCS_CACHE_KEY = 'lupanulla_portal_docs_v1';
const PORTAL_NEWS_CACHE_KEY = 'lupanulla_portal_news_v1';
const PORTAL_APPROVED_COUNT_CACHE_KEY = 'lupanulla_portal_approved_count_v1';
const PORTAL_CATEGORY_COUNTS_CACHE_KEY = 'lupanulla_portal_category_counts_v1';

const CATEGORY_SW_DESC: Record<EducationCategorySlug, string> = {
  nursery: 'Vitabu vya kusoma, kuandika na kuhesabu, chati za fonetiki na shughuli za mtaala wa TIE kwa awali.',
  primary: 'Notisi za Darasa I–VII, vitabu vya TIE, mitihani ya SFNA Darasa la Nne na PSLE Darasa la Saba.',
  secondary: 'Notisi za Kidato I–IV, mitihani ya FTNA na CSEE ya NECTA, mikoa, vitendo na miongozo ya usahihishaji.',
  advanced: 'Notisi za Kidato V–VI kwa tahasusi za PCM, PCB, EGM, HGL, HKL & ECA, mitihani ya ACSEE na vitendo.',
  colleges: 'Miongozo ya vyeti na diploma za NACTVET, uuguzi, tiba, elimu na moduli za biashara.',
  universities: 'Vitabu vya udahili vya TCU, miongozo ya mikopo ya HESLB, muhtasari wa mihadhara na tafiti.',
  technical: 'Mitihani ya VETA, umeme, mabomba, ufundi magari na miongozo ya usalama wa karakana.',
  professional: 'Notisi za CPA(T) NBAA, ununuzi PSPTB, maandalizi ya Law School, miradi na ujuzi wa TEHAMA.',
};

const RESOURCE_TYPE_SW_LABELS: Record<string, string> = {
  All: 'Aina zote',
  'Study Notes': 'Notisi',
  'NECTA Past Papers': 'Mitihani ya NECTA',
  'Regional Mock Examinations': 'Mitihani ya Mkoa',
  'Marking Schemes': 'Mwongozo wa Usahihishaji',
  Textbooks: 'Vitabu',
  'Lesson Plans': 'Maandalio ya Somo',
  'Schemes of Work': 'Maudhui ya Mwaka',
  'Practical Guides': 'Miongozo ya Vitendo',
};

const QUICK_RESOURCE_SW_LABELS: Record<string, string> = {
  All: 'Zote',
  'Study Notes': 'Notisi',
  'NECTA Past Papers': 'Mitihani ya NECTA',
  'Regional Mock Examinations': 'Mitihani ya Mkoa',
  'Marking Schemes': 'Usahihishaji',
  'Lesson Plans': 'Maandalio',
  'Schemes of Work': 'Maudhui ya Mwaka',
  'Practical Guides': 'Vitendo',
};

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

export default function PortalView({ onNavigate, userProfile, onSearchSubmit, language = 'sw' }: PortalViewProps) {
  const isSw = language === 'sw';
  const initialCachedResources = useMemo(
    () => readStaleCache<PortalResource[]>(PORTAL_DOCS_CACHE_KEY),
    []
  );
  const initialCachedNews = useMemo(
    () => readStaleCache<PortalNewsArticle[]>(PORTAL_NEWS_CACHE_KEY),
    []
  );
  const initialCachedApprovedCount = useMemo(
    () => readStaleCache<number>(PORTAL_APPROVED_COUNT_CACHE_KEY),
    []
  );
  const initialCachedCategoryCounts = useMemo(
    () => readStaleCache<Record<string, number>>(PORTAL_CATEGORY_COUNTS_CACHE_KEY),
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
  const [totalApprovedCount, setTotalApprovedCount] = useState<number | null>(
    typeof initialCachedApprovedCount === 'number' && initialCachedApprovedCount >= 0
      ? initialCachedApprovedCount
      : null
  );
  const [serverCategoryCounts, setServerCategoryCounts] = useState<Record<string, number>>(
    initialCachedCategoryCounts || {}
  );
  const [displayedNewsUpdates, setDisplayedNewsUpdates] = useState<PortalNewsArticle[]>(
    initialCachedNews || []
  );
  const [loadingNews, setLoadingNews] = useState(!initialCachedNews);
  const [showMoreServices, setShowMoreServices] = useState(false);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';
  const heroSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroParallaxRange = useMemo(() => getParallaxRange(34), []);
  const heroImageY = useTransform(heroScrollProgress, [0, 1], heroParallaxRange);
  const heroImageScale = useTransform(heroScrollProgress, [0, 1], [1.04, 1.1]);

  useEffect(() => {
    let active = true;

    const loadSecondaryPortalData = () => {
      if (!active) return;

      countDocumentsByStatus('approved').then((count) => {
        if (active && count !== null) {
          setTotalApprovedCount(count);
          writeStaleCache(PORTAL_APPROVED_COUNT_CACHE_KEY, count);
        }
      });

      countApprovedByCategorySlugs(EDUCATION_CATEGORIES.map((c) => c.slug)).then((counts) => {
        if (active && Object.keys(counts).length > 0) {
          setServerCategoryCounts(counts);
          writeStaleCache(PORTAL_CATEGORY_COUNTS_CACHE_KEY, counts);
        }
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
    };

    fetchDocumentsPage({ status: 'approved' }, 36, null)
      .then((page) => {
        if (!active) return;
        const mapped = page.items.map(mapDocumentToPortalResource);
        if (mapped.length > 0) {
          setLiveResources(mapped);
          writeStaleCache(PORTAL_DOCS_CACHE_KEY, mapped);
        }
      })
      .catch((err) => {
        console.warn('Could not load live portal resources:', err);
      })
      .finally(() => {
        if (!active) return;
        setLoadingResources(false);
        loadSecondaryPortalData();
      });

    return () => { active = false; };
  }, []);

  const categoryCounts = useMemo(() => serverCategoryCounts, [serverCategoryCounts]);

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
      setNewsletterStatus(
        isSw
          ? 'Barua pepe yako imehifadhiwa kwa ajili ya taarifa mpya za elimu.'
          : 'Your email has been saved for education updates.'
      );
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus(
        isSw
          ? 'Imeshindikana kuhifadhi barua pepe kwa sasa. Tafadhali jaribu tena baadaye.'
          : 'Could not save your email right now. Please try again later.'
      );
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
    <div id="portal-view" className="ds-stack font-sans text-slate-900 pb-12 overflow-x-clip">
      <div className="space-y-4">
      {/* ── Tangazo la Matokeo ya NECTA 2026 (fupi na safi) ── */}
      <motion.section
        aria-label={isSw ? 'Tangazo la Matokeo ya NECTA 2026' : 'NECTA 2026 Results Announcement'}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-xl bg-[#0F3D75] text-white"
      >
        <div className="px-5 py-3.5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display font-bold text-sm sm:text-base leading-snug text-white">
              {isSw
                ? 'Matokeo ya NECTA 2026: Kidato cha Pili (FTNA) na Darasa la Nne (SFNA)'
                : 'NECTA Results 2026: Form Two (FTNA) & Standard Four (SFNA)'}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100">
              <a
                href={getViewHref('matokeo-kidato-cha-pili-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-kidato-cha-pili-2026')}
                className="hover:text-white underline underline-offset-2 decoration-blue-300/60"
              >
                {isSw ? 'Mwongozo FTNA 2026' : 'FTNA 2026 Guide'}
              </a>
              <span aria-hidden="true" className="text-blue-300/50">·</span>
              <a
                href={getViewHref('matokeo-darasa-la-nne-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-darasa-la-nne-2026')}
                className="hover:text-white underline underline-offset-2 decoration-blue-300/60"
              >
                {isSw ? 'Mwongozo SFNA 2026' : 'SFNA 2026 Guide'}
              </a>
              <span aria-hidden="true" className="text-blue-300/50">·</span>
              <a
                href={getViewHref('matokeo-kidato-cha-nne-2026')}
                onClick={(e) => handleAnchorClick(e, 'matokeo-kidato-cha-nne-2026')}
                className="hover:text-white underline underline-offset-2 decoration-blue-300/60"
              >
                {isSw ? 'Kidato cha Nne (CSEE)' : 'Form Four (CSEE)'}
              </a>
              <span aria-hidden="true" className="text-blue-300/50">·</span>
              <a
                href={getViewHref('matangazo')}
                onClick={(e) => handleAnchorClick(e, 'matangazo')}
                className="hover:text-white underline underline-offset-2 decoration-blue-300/60"
              >
                Top 50 FTNA 2026
              </a>
            </div>
          </div>
          <div className="ds-btn-group shrink-0">
            <a
              href="https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm"
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#0F3D75] whitespace-nowrap"
            >
              <span>FTNA 2026</span>
              <ExternalLink size={15} />
            </a>
            <a
              href="https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm"
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn bg-white hover:bg-slate-100 text-[#0F3D75] whitespace-nowrap"
            >
              <span>SFNA 2026</span>
              <ExternalLink size={15} />
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                isSw
                  ? '📢 Angalia Matokeo ya NECTA 2026 (Kidato cha Pili FTNA & Darasa la Nne SFNA) moja kwa moja hapa: https://www.lupanulla.co.tz/results'
                  : '📢 Check NECTA 2026 Results (Form Two FTNA & Standard Four SFNA) directly here: https://www.lupanulla.co.tz/results'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn bg-white/10 hover:bg-white/20 text-white whitespace-nowrap"
            >
              <span>{isSw ? 'Tuma WhatsApp' : 'Share on WhatsApp'}</span>
              <ExternalLink size={15} />
            </a>
          </div>
        </div>
      </motion.section>

      {/* ── 1. SEHEMU KUU (HERO) ── */}
      <motion.section
        ref={heroSectionRef}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
        className="relative bg-[#FFFDF2] rounded-2xl border border-[#EFE2A6] overflow-hidden"
      >
        {/* Subtle ambient decorative background shapes (Lupanulla blue, green, gold) */}
        <div
          aria-hidden="true"
          className="hero-float-slow pointer-events-none absolute -top-16 -left-16 w-48 h-48 rounded-full bg-[#0F3D75]/[0.045] blur-2xl"
        />
        <div
          aria-hidden="true"
          className="hero-float-reverse pointer-events-none absolute -bottom-16 left-[34%] w-52 h-52 rounded-full bg-[#16803C]/[0.05] blur-2xl"
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
            <div className="space-y-3.5">
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="ds-label text-slate-500"
              >
                {isSw
                  ? 'Lupanulla Elimu Hub · Awali hadi Chuo Kikuu'
                  : 'Lupanulla Elimu Hub · Pre-Primary to University'}
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.44, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="ds-h1 text-[#0F3D75]"
              >
                {isSw
                  ? 'Notisi, mitihani na matokeo ya Tanzania sehemu moja.'
                  : 'Tanzania study notes, exams and results in one place.'}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="ds-body text-slate-600 max-w-xl"
              >
                {isSw
                  ? 'Pata notisi za mtaala, mitihani iliyopita ya NECTA, matokeo, uchaguzi wa shule na nyaraka za walimu bila usumbufu.'
                  : 'Access curriculum-aligned study notes, NECTA past papers, official results, school selections and teacher resources effortlessly.'}
              </motion.p>
            </div>

            {/* Utafutaji mkuu */}
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-3 pt-1"
            >
              <div className="ds-input flex items-center gap-2.5 flex-1 bg-[#F8FAFC] border border-slate-300 px-3.5 focus-within:border-[#0F3D75] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0F3D75]/10">
                <Search size={18} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder={
                    isSw
                      ? 'Tafuta kidato, somo, shule au mwaka...'
                      : 'Search form, subject, school or year...'
                  }
                  aria-label={isSw ? 'Tafuta rasilimali za elimu' : 'Search education resources'}
                  className="w-full text-[15px] text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
              </div>
              <select
                value={heroType}
                onChange={(e) => setHeroType(e.target.value)}
                aria-label={isSw ? 'Chuja kwa aina ya nyaraka' : 'Filter by resource type'}
                className="ds-input sm:w-44 border border-slate-300 bg-white px-3 text-[14px] font-medium text-slate-700 focus:outline-none focus:border-[#0F3D75]"
              >
                <option value="All">{isSw ? 'Aina zote' : 'All types'}</option>
                {RESOURCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {isSw ? RESOURCE_TYPE_SW_LABELS[type] || type : type}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white shrink-0 btn-press btn-shimmer"
              >
                <span>{isSw ? 'Tafuta' : 'Search'}</span>
              </button>
            </motion.form>

            {/* Viungo vya haraka vilivyoandikwa kama maandishi safi */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600">
              <span className="text-slate-400 font-medium">{isSw ? 'Maarufu:' : 'Popular:'}</span>
              <button
                type="button"
                onClick={() => {
                  if (onSearchSubmit) onSearchSubmit('CSEE', 'NECTA Past Papers');
                  else onNavigate('mitihani');
                }}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300 cursor-pointer"
              >
                {isSw ? 'Mitihani ya CSEE' : 'CSEE Past Papers'}
              </button>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300"
              >
                {isSw ? 'Uchaguzi Kidato cha 5' : 'Form Five Selections'}
              </a>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => {
                  if (onSearchSubmit) onSearchSubmit('TIE', 'Textbooks');
                  else onNavigate('masomo');
                }}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300 cursor-pointer"
              >
                {isSw ? 'Vitabu vya TIE' : 'TIE Textbooks'}
              </button>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300"
              >
                {isSw ? 'Mkopo HESLB' : 'HESLB Loans'}
              </a>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={getViewHref('calculator')}
                onClick={(e) => handleAnchorClick(e, 'calculator')}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300"
              >
                {isSw ? 'Kikokotoo GPA' : 'GPA Calculator'}
              </a>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={getViewHref('scholarships')}
                onClick={(e) => handleAnchorClick(e, 'scholarships')}
                className="hover:text-[#0F3D75] underline underline-offset-2 decoration-slate-300"
              >
                {isSw ? 'Udhamini' : 'Scholarships'}
              </a>
            </div>

            {/* Vitufe vikuu */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="ds-btn-group pt-1"
            >
              <a
                href={getViewHref('library')}
                onClick={(e) => handleAnchorClick(e, 'library')}
                className="group ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white btn-press btn-shimmer"
              >
                <span>{isSw ? 'Fungua Maktaba' : 'Open Library'}</span>
                <ArrowRight size={17} className="icon-arrow-glide shrink-0" />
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
                className="ds-btn btn-press border border-slate-300 bg-white hover:border-[#0F3D75] text-slate-800 hover:text-[#0F3D75]"
              >
                <span>{isSw ? 'Habari za Hivi Punde' : 'Latest Updates'}</span>
              </a>
              <a
                href="https://portal.lupanulla.co.tz"
                target="_blank"
                rel="noopener noreferrer"
                className="group ds-btn text-[#0F3D75] hover:underline px-2"
              >
                <span>{isSw ? 'Mfumo wa Shule' : 'School Portal'}</span>
                <ExternalLink size={16} className="icon-arrow-glide shrink-0" />
              </a>
            </motion.div>

            {/* Muhtasari mfupi bila viboksi */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 tabular-nums">
              <span>
                <strong className="text-slate-900 font-semibold">
                  {totalApprovedCount !== null && totalApprovedCount > 0 ? (
                    <AnimatedCounter value={totalApprovedCount} />
                  ) : (
                    <span>—</span>
                  )}
                </strong>{' '}
                {isSw ? 'nyaraka zilizochapishwa' : 'published resources'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                <strong className="text-slate-900 font-semibold">
                  <AnimatedCounter value={8} duration={700} />
                </strong>{' '}
                {isSw ? 'ngazi za elimu' : 'education levels'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                <strong className="text-slate-900 font-semibold">
                  <AnimatedCounter value={26} duration={800} />
                </strong>{' '}
                {isSw ? 'mikoa ya Tanzania' : 'regions of Tanzania'}
              </span>
            </div>
          </div>

          {/* Picha ya kulia */}
          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-[#EDF4FC] overflow-hidden">
            {!heroImgFailed ? (
              <motion.img
                src="/images/portal-hero.jpg"
                alt={
                  isSw
                    ? 'Wanafunzi wa Tanzania wakisoma pamoja maktabani'
                    : 'Tanzanian students studying together in a library'
                }
                width={1200}
                height={800}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                initial={{ opacity: 0.72 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                style={{ y: heroImageY, scale: heroImageScale }}
                className="w-full h-full object-cover will-change-transform"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#0F3D75] text-white">
                <GraduationCap size={44} className="mb-3" />
                <p className="font-display font-bold text-lg">
                  {isSw
                    ? 'Kituo cha Rasilimali za Elimu Tanzania'
                    : 'Tanzania Education Resource Centre'}
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.section>
      </div>

      {/* ── 1A. NJIA ZA HARAKA (VIPAUMBELE 4 VIKUU) ── */}
      <nav aria-label={isSw ? 'Huduma kuu za haraka' : 'Quick core services'} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            id: 'masomo',
            icon: BookOpen,
            title: isSw ? 'Notisi za Masomo' : 'Study Notes',
            desc: isSw ? 'Msingi hadi A-Level' : 'Primary to A-Level',
          },
          {
            id: 'mitihani',
            icon: FileText,
            title: isSw ? 'Mitihani (NECTA)' : 'Past Papers',
            desc: isSw ? 'PSLE, FTNA, CSEE, ACSEE' : 'NECTA, Mock & Answers',
          },
          {
            id: 'library',
            icon: GraduationCap,
            title: isSw ? 'Maktaba ya PDF' : 'PDF Library',
            desc: isSw ? 'Vitabu & miongozo' : 'Textbooks & guides',
          },
          {
            id: 'results',
            icon: Award,
            title: isSw ? 'Matokeo 2026' : 'NECTA Results',
            desc: isSw ? 'Matokeo & uchaguzi' : 'Results & selections',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.id}
              href={getViewHref(item.id)}
              onClick={(e) => handleAnchorClick(e, item.id)}
              className="group bg-white rounded-xl border border-[#EFE2A6] hover:border-[#0F3D75] p-3.5 sm:p-4 flex items-center gap-3 transition-colors shadow-2xs"
            >
              <div className="w-10 h-10 rounded-lg bg-[#EDF4FC] text-[#0F3D75] group-hover:bg-[#0F3D75] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 truncate group-hover:text-[#0F3D75]">
                  {item.title}
                </p>
                <p className="text-[12px] text-slate-500 truncate">{item.desc}</p>
              </div>
            </a>
          );
        })}
      </nav>

      {/* ── 1B. LOGGED-IN MEMBER HUB (1. Videos, 2. Hidden Docs, 3. Books for Sale, 4. Teacher Docs) ── */}
      {userProfile && (
        <LoggedInMemberHub userProfile={userProfile} onNavigate={onNavigate} compact />
      )}

      {/* ── 2. NGAZI ZA ELIMU (ZOTE 8) ── */}
      <section aria-labelledby="categories-heading">
        <ScrollReveal className="ds-section-header-row flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EAD98B] pb-4">
          <div className="ds-section-heading-block">
            <h2 id="categories-heading" className="ds-h2 text-slate-900">
              {isSw ? 'Ngazi za Elimu' : 'Education Levels'}
            </h2>
            <p className="ds-body text-slate-600">
              {isSw
                ? 'Chagua ngazi yako kupata notisi, mitihani na miongozo inayohusika.'
                : 'Select your level to find relevant notes, past papers and guides.'}
            </p>
          </div>
          <a
            href={getViewHref('library')}
            onClick={(e) => handleAnchorClick(e, 'library')}
            className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline shrink-0 cursor-pointer"
          >
            <span>{isSw ? 'Tazama yote' : 'View all'}</span>
            <ArrowRight size={16} />
          </a>
        </ScrollReveal>

        <ScrollStagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ds-grid" step={0.05}>
          {EDUCATION_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.slug];
            const categoryView = `category-${category.slug}`;
            return (
              <ScrollStaggerItem key={category.slug} className="h-full">
                <a
                  href={getViewHref(categoryView)}
                  onClick={(e) => handleAnchorClick(e, categoryView)}
                  className="group card-lift card-accent-top ds-card h-full text-left bg-[#FFFDF7] hover:bg-[#FFFDF2] border border-[#EFE2A6] hover:border-[#0F3D75] hover:shadow-md flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="ds-h3 text-slate-900 group-hover:text-[#0F3D75] transition-colors">
                        {isSw ? category.swahiliTitle : category.title}
                      </h3>
                      <Icon size={20} className="text-slate-400 group-hover:text-[#0F3D75] group-hover:scale-110 shrink-0 transition-all duration-200" />
                    </div>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      {isSw ? CATEGORY_SW_DESC[category.slug] : category.shortDesc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-slate-500 tabular-nums">
                      {(categoryCounts[category.slug] || 0) > 0
                        ? `${categoryCounts[category.slug].toLocaleString()} ${isSw ? 'nyaraka' : 'documents'}`
                        : isSw
                          ? `Ngazi ${category.classes.length} · ${category.officialBody}`
                          : `${category.classes.length} levels · ${category.officialBody}`}
                    </span>
                    <span className="font-semibold text-[#0F3D75] inline-flex items-center gap-1.5">
                      {isSw ? 'Fungua' : 'Open'} <ArrowRight size={14} className="icon-arrow-glide" />
                    </span>
                  </div>
                </a>
              </ScrollStaggerItem>
            );
          })}
        </ScrollStagger>
      </section>

      {/* ── 3. MAKTABA YA RASILIMALI ── */}
      <section aria-labelledby="resource-library-heading" className="space-y-5">
        <ScrollReveal className="ds-section-header-row flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EAD98B] pb-4">
          <div className="ds-section-heading-block">
            <h2 id="resource-library-heading" className="ds-h2 text-slate-900">
              {isSw ? 'Maktaba ya Rasilimali' : 'Resource Library'}
            </h2>
            <p className="ds-body text-slate-600">
              {isSw
                ? 'Notisi, mitihani ya NECTA, mitihani ya mikoa, vitabu na maandalio ya somo.'
                : 'Study notes, NECTA past papers, regional mocks, textbooks and lesson plans.'}
            </p>
          </div>
          <a
            href={getViewHref('library')}
            onClick={(e) => handleAnchorClick(e, 'library')}
            className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isSw ? 'Fungua maktaba kamili' : 'Open full library'}</span>
            <ArrowRight size={16} />
          </a>
        </ScrollReveal>

        {/* Vichujio vya aina ya rasilimali */}
        <div
          role="tablist"
          aria-label={isSw ? 'Chuja rasilimali kwa aina' : 'Filter resources by type'}
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {quickResourceTypes.map((type) => {
            const active = activeResourceFilter === type;
            const label = isSw ? QUICK_RESOURCE_SW_LABELS[type] || type : type;
            return (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveResourceFilter(type)}
                className={`btn-press relative px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0F3D75]/40 hover:bg-slate-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="portal-resource-tab-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#0F3D75] shadow-xs"
                  />
                )}
                <span className="relative z-10">{label}</span>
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
                className="bg-white rounded-xl border border-slate-200 p-5 h-52 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-3.5 w-32 skeleton-shimmer rounded" />
                  <div className="h-5 w-4/5 skeleton-shimmer rounded" />
                  <div className="h-3.5 w-full skeleton-shimmer rounded" />
                  <div className="h-3.5 w-2/3 skeleton-shimmer rounded" />
                </div>
                <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                  <div className="h-3.5 w-14 skeleton-shimmer rounded" />
                  <div className="h-7 w-32 skeleton-shimmer rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : showcasedResources.length === 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display font-bold text-base text-[#0F3D75]">
                  {isSw ? 'Miongozo Muhimu ya Mtaala' : 'Essential Curriculum Guides'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isSw
                    ? 'Ingia moja kwa moja kwenye notisi za TIE, mitihani ya NECTA, tahasusi na vyanzo rasmi.'
                    : 'Jump straight to TIE notes, NECTA past papers, combinations and official sources.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeResourceFilter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setActiveResourceFilter('All')}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {isSw ? 'Onyesha zote' : 'Show all'}
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isSw ? 'Pakia Nyaraka (PDF)' : 'Upload Document (PDF)'}
                  </button>
                )}
              </div>
            </div>

            <ScrollStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" step={0.055}>
              {[
                {
                  badge: isSw ? 'NECTA · PSLE, FTNA, CSEE na ACSEE' : 'NECTA · PSLE, FTNA, CSEE & ACSEE',
                  title: isSw ? 'Mitihani Iliyopita na Mazoezi' : 'Past Papers & Practice',
                  desc: isSw
                    ? 'Jiandae na mitihani ya taifa ya shule ya msingi, O-Level na A-Level pamoja na mitihani ya kujipima.'
                    : 'Prepare with national primary, O-Level and A-Level exams plus timed mock tests.',
                  view: 'mitihani',
                  cta: isSw ? 'Fungua Mitihani' : 'Open Exams',
                },
                {
                  badge: isSw ? 'Mtaala wa TIE · Darasa I–VII na Kidato I–VI' : 'TIE Syllabus · Std I–VII & Form I–VI',
                  title: isSw ? 'Notisi za Masomo na Vidokezo' : 'Subject Notes & Summaries',
                  desc: isSw
                    ? 'Notisi zilizopangwa kwa masomo ya Fizikia, Kemia, Biolojia, Hisabati, Kiswahili, Kiingereza, Jiografia na Historia.'
                    : 'Organized notes for Physics, Chemistry, Biology, Mathematics, Kiswahili, English, Geography and History.',
                  view: 'masomo',
                  cta: isSw ? 'Soma Notisi' : 'Read Notes',
                },
                {
                  badge: isSw ? 'Tahasusi · PCM, PCB, EGM, HGL, HKL' : 'Combinations · PCM, PCB, EGM, HGL, HKL',
                  title: isSw ? 'Tahasusi za Kidato cha 5 na Vyuo' : 'Form Five Combinations & Degrees',
                  desc: isSw
                    ? 'Linganisha tahasusi za sayansi, biashara na sanaa pamoja na kozi zinazokubalika vyuoni.'
                    : 'Compare science, business and arts combinations alongside eligible university courses.',
                  view: 'combinations',
                  cta: isSw ? 'Angalia Tahasusi' : 'View Combinations',
                },
                {
                  badge: isSw ? 'Tovuti Rasmi · NECTA na TAMISEMI' : 'Official Portals · NECTA & TAMISEMI',
                  title: isSw ? 'Matokeo na Uchaguzi wa Shule' : 'Results & School Selections',
                  desc: isSw
                    ? 'Viungo vya moja kwa moja kwenda matokeo ya SFNA, PSLE, FTNA, CSEE, ACSEE pamoja na TAMISEMI na TCU.'
                    : 'Direct links to SFNA, PSLE, FTNA, CSEE and ACSEE results plus TAMISEMI and TCU portals.',
                  view: 'results',
                  cta: isSw ? 'Angalia Matokeo' : 'View Results',
                },
                {
                  badge: isSw ? 'Kwa Walimu wa Tanzania' : 'For Tanzanian Teachers',
                  title: isSw ? 'Maandalio ya Somo na Ripoti' : 'Lesson Plans & Reports',
                  desc: isSw
                    ? 'Maandalio ya somo, maudhui ya mwaka, zana za tathmini na fomu za ripoti za wanafunzi.'
                    : 'Lesson plans, schemes of work, assessment tools and student report templates.',
                  view: 'mwalimu-hub',
                  cta: isSw ? 'Fungua Sehemu ya Walimu' : 'Open Teachers’ Hub',
                },
                {
                  badge: isSw ? 'Udhamini · Tovuti 240+' : 'Scholarships · 240+ Portals',
                  title: isSw ? 'Udhamini wa Ndani na Nje ya Nchi' : 'Local & Global Scholarships',
                  desc: isSw
                    ? 'Pata orodha ya fursa za ufadhili wa shahada ya kwanza, uzamili na uzamivu pamoja na miongozo ya HESLB.'
                    : 'Browse undergraduate, masters and PhD funding opportunities plus HESLB loan guides.',
                  view: 'scholarships',
                  cta: isSw ? 'Tazama Udhamini' : 'Browse Scholarships',
                },
              ].map((track) => (
                <ScrollStaggerItem key={track.title} className="h-full">
                  <a
                    href={getViewHref(track.view)}
                    onClick={(e) => handleAnchorClick(e, track.view)}
                    className="group card-lift card-accent-top ds-card h-full bg-[#FFFDF7] hover:bg-[#FFFDF2] border border-[#EFE2A6] hover:border-[#0F3D75] hover:shadow-md flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <p className="ds-label text-slate-500">{track.badge}</p>
                      <h3 className="ds-h3 text-slate-900 group-hover:text-[#0F3D75] transition-colors">
                        {track.title}
                      </h3>
                      <p className="text-[14px] text-slate-600 leading-relaxed">
                        {track.desc}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end text-[14px] font-semibold text-[#0F3D75]">
                      <span className="inline-flex items-center gap-1.5">
                        {track.cta} <ArrowRight size={15} className="icon-arrow-glide" />
                      </span>
                    </div>
                  </a>
                </ScrollStaggerItem>
              ))}
            </ScrollStagger>
          </div>
        ) : (
          <ScrollStagger
            key={activeResourceFilter}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ds-grid"
            step={0.05}
          >
            {showcasedResources.map((resource, idx) => (
              <ScrollStaggerItem key={resource.id} className="h-full">
                <article
                  className="card-lift card-accent-top ds-card h-full bg-[#FFFDF7] hover:bg-[#FFFDF2] border border-[#EFE2A6] hover:border-[#0F3D75]/50 hover:shadow-md flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="ds-label text-slate-500">
                        {isSw ? RESOURCE_TYPE_SW_LABELS[resource.resourceType] || resource.resourceType : resource.resourceType} · {resource.classOrForm}
                      </p>
                      {isRecentlyPosted(resource.uploadDate, idx) && (
                        <NewPostBadge
                          onClick={() => setPreviewResource(resource)}
                          title={isSw ? `Nyaraka mpya: ${resource.title}` : `New resource: ${resource.title}`}
                        />
                      )}
                    </div>
                    <h3 className="ds-h3 text-slate-900">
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
                    <p className="text-[14px] text-slate-600 leading-relaxed line-clamp-2">
                      {resource.summary}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500 tabular-nums">
                      <span>{resource.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{resource.educationLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{resource.year}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[13px] text-slate-500 tabular-nums">{resource.fileSize}</span>
                    <div className="ds-btn-group">
                      <button
                        type="button"
                        onClick={() => setPreviewResource(resource)}
                        className="ds-btn btn-action-lift btn-eye-trigger border border-slate-200 bg-white hover:border-[#0F3D75] hover:shadow-sm text-slate-700 hover:text-[#0F3D75] px-4"
                      >
                        <Eye size={15} className="icon-eye-anim shrink-0" />
                        <span>{isSw ? 'Soma' : 'Read'}</span>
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
                        className="ds-btn btn-action-lift btn-shimmer btn-dl-trigger bg-[#0F3D75] hover:bg-[#0B2D57] hover:shadow-md hover:shadow-[#0F3D75]/25 text-white px-4"
                      >
                        <Download size={15} className="icon-download-anim shrink-0" />
                        <span>{isSw ? 'Pakua' : 'Download'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              </ScrollStaggerItem>
            ))}
          </ScrollStagger>
        )}
      </section>

      {/* ── Google AdSense Responsive Unit ── */}
      <AdSenseWidget slotId="1377068250" className="my-2" />

      {/* ── 4. MATOKEO, UCHAGUZI NA FURSA ── */}
      <section aria-labelledby="results-selections-heading" className="grid grid-cols-1 lg:grid-cols-2 ds-grid overflow-x-clip">
        <ScrollReveal direction="right" distance={16} className="card-accent-top ds-panel bg-[#FFFDF2] border border-[#EFE2A6] flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="ds-label text-slate-500">
                  {isSw ? 'Tovuti rasmi za NECTA' : 'Official NECTA Portals'}
                </p>
                <h2 id="results-selections-heading" className="ds-h2 text-slate-900">
                  {isSw ? 'Matokeo ya Mitihani' : 'Examination Results'}
                </h2>
              </div>
              <a
                href={getViewHref('results')}
                onClick={(e) => handleAnchorClick(e, 'results')}
                className="text-[14px] font-semibold text-[#0F3D75] hover:underline whitespace-nowrap cursor-pointer"
              >
                {isSw ? 'Tazama yote →' : 'View all →'}
              </a>
            </div>
            <p className="ds-body text-slate-600">
              {isSw
                ? 'Viungo vya moja kwa moja vya matokeo ya Darasa la Nne, Saba, Kidato cha Pili, Nne na Sita.'
                : 'Direct links to Standard Four, Seven, Form Two, Four and Six national results.'}
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {RESULTS_DIRECTORY.map((item) => (
                <div key={item.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                      {item.level} · {item.latestYear}
                    </p>
                  </div>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#0F3D75] hover:underline text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {item.code}
                    <ExternalLink size={14} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="left" distance={16} delay={0.06} className="card-accent-top ds-panel bg-[#FFFDF2] border border-[#EFE2A6] flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="ds-label text-slate-500">TAMISEMI · TCU · NACTVET · HESLB</p>
                <h2 className="ds-h2 text-slate-900">
                  {isSw ? 'Uchaguzi na Fursa' : 'Selections & Opportunities'}
                </h2>
              </div>
              <a
                href={getViewHref('selections')}
                onClick={(e) => handleAnchorClick(e, 'selections')}
                className="text-[14px] font-semibold text-[#0F3D75] hover:underline whitespace-nowrap cursor-pointer"
              >
                {isSw ? 'Tazama yote →' : 'View all →'}
              </a>
            </div>
            <p className="ds-body text-slate-600">
              {isSw
                ? 'Uchaguzi wa Kidato cha 1 na cha 5, udahili wa vyuo, mikopo ya HESLB na ufadhili wa masomo.'
                : 'Form One & Five selections, university admissions, HESLB loans and scholarships.'}
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {SELECTIONS_DIRECTORY.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                      {item.authority} · {item.cycle}
                    </p>
                  </div>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#0F3D75] hover:underline text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {isSw ? 'Fungua' : 'Open'}
                    <ExternalLink size={14} />
                  </a>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-slate-900">
                {isSw ? 'Orodha ya Udhamini wa Masomo (Tovuti 240+)' : 'Global Scholarships Directory (240+ Portals)'}
              </p>
              <p className="text-[13px] text-slate-500">
                {isSw
                  ? 'Ufadhili wa Ulaya, Marekani, Kanada, Asia, Australia na Afrika.'
                  : 'Funding across Europe, USA, Canada, Asia, Australia and Africa.'}
              </p>
            </div>
            <a
              href={getViewHref('scholarships')}
              onClick={(e) => handleAnchorClick(e, 'scholarships')}
              className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white shrink-0"
            >
              <span>{isSw ? 'Angalia Udhamini' : 'View Scholarships'}</span>
              <ArrowRight size={16} />
            </a>
          </div>
        </ScrollReveal>
      </section>

      {/* ── 5. HABARI NA MATANGAZO YA HIVI PUNDE ── */}
      <section id="latest-updates-section" aria-labelledby="latest-updates-heading">
        <ScrollReveal className="ds-section-header-row flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EAD98B] pb-4">
          <div className="ds-section-heading-block">
            <h2 id="latest-updates-heading" className="ds-h2 text-slate-900">
              {isSw ? 'Habari na Matangazo ya Elimu' : 'Education News & Announcements'}
            </h2>
            <p className="ds-body text-slate-600">
              {isSw
                ? 'Taarifa mpya za mitihani, notisi zilizoongezwa, uchaguzi na tarehe muhimu.'
                : 'Latest exam updates, newly uploaded notes, selections and key dates.'}
            </p>
          </div>
          <a
            href={getViewHref('matangazo')}
            onClick={(e) => handleAnchorClick(e, 'matangazo')}
            className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline shrink-0 cursor-pointer"
          >
            <span>{isSw ? 'Habari zote' : 'All news'}</span>
            <ArrowRight size={16} />
          </a>
        </ScrollReveal>

        {loadingNews ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ds-grid" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                <div className="aspect-[4/3] skeleton-shimmer" />
                <div className="ds-card space-y-2.5">
                  <div className="h-3 w-28 skeleton-shimmer rounded" />
                  <div className="h-4 w-full skeleton-shimmer rounded" />
                  <div className="h-3 w-4/5 skeleton-shimmer rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedNewsUpdates.length === 0 ? (
          <ScrollStagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ds-grid" step={0.06}>
            {[
              {
                id: 'guide-necta',
                category: isSw ? 'Kalenda ya NECTA' : 'NECTA Calendar',
                date: '2026',
                title: isSw
                  ? 'Mwongozo wa Matokeo na Mitihani ya NECTA (PSLE, FTNA, CSEE, ACSEE)'
                  : 'Guide to NECTA Results & Exams (PSLE, FTNA, CSEE, ACSEE)',
                excerpt: isSw
                  ? 'Angalia tarehe za mitihani, madaraja na viungo rasmi vya matokeo ya NECTA.'
                  : 'Check exam dates, grading divisions and official NECTA results links.',
                image: '/images/news-necta.jpg',
                view: 'results',
              },
              {
                id: 'guide-tamisemi',
                category: isSw ? 'Uchaguzi TAMISEMI' : 'TAMISEMI Selections',
                date: '2026',
                title: isSw
                  ? 'Uchaguzi wa Kidato cha Kwanza na Tano pamoja na Tahasusi'
                  : 'Form One & Five Selections and Subject Combinations',
                excerpt: isSw
                  ? 'Fuatilia majina ya waliochaguliwa kupitia Selform na linganisha tahasusi za Kidato cha 5–6.'
                  : 'Track placement lists via Selform and compare Form 5–6 combinations.',
                image: '/images/news-campus.jpg',
                view: 'selections',
              },
              {
                id: 'guide-tie',
                category: isSw ? 'Mtaala wa TIE' : 'TIE Curriculum',
                date: isSw ? 'Mwongozo rasmi' : 'Official guide',
                title: isSw
                  ? 'Vitabu, Notisi na Zana za Maandalio kwa Walimu'
                  : 'Textbooks, Notes & Planning Tools for Teachers',
                excerpt: isSw
                  ? 'Pata mada za mtaala wa TIE, maudhui ya mwaka na maandalio ya somo.'
                  : 'Find TIE syllabus topics, schemes of work and lesson plans.',
                image: '/images/news-teachers.jpg',
                view: 'mwalimu-hub',
              },
              {
                id: 'guide-heslb',
                category: isSw ? 'Elimu ya Juu' : 'Higher Education',
                date: 'TCU · NACTVET · HESLB',
                title: isSw
                  ? 'Udahili wa Vyuo, Mikopo na Udhamini wa Masomo (240+)'
                  : 'University Admissions, Loans & Scholarships (240+)',
                excerpt: isSw
                  ? 'Jiandae kuomba vyuo vikuu na ufadhili wa masomo ndani na nje ya Tanzania.'
                  : 'Prepare to apply for universities and scholarships in Tanzania and abroad.',
                image: '/images/news-lab.jpg',
                view: 'scholarships',
              },
            ].map((guide) => (
              <ScrollStaggerItem key={guide.id} className="h-full">
                <article
                  className="group card-lift card-accent-top h-full bg-[#FFFDF7] hover:bg-[#FFFDF2] rounded-xl border border-[#EFE2A6] overflow-hidden flex flex-col justify-between hover:border-[#0F3D75]/50 hover:shadow-md"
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
                    <div className="p-[var(--card-padding)] space-y-2.5">
                      <p className="ds-label text-slate-500">
                        <span>{guide.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{guide.date}</span>
                      </p>
                      <h3 className="ds-h3 text-slate-900 line-clamp-2">
                        {guide.title}
                      </h3>
                      <p className="font-reading text-[14px] text-slate-600 leading-relaxed line-clamp-3">
                        {guide.excerpt}
                      </p>
                    </div>
                  </div>
                  <div className="px-[var(--card-padding)] pb-[var(--card-padding)]">
                    <a
                      href={getViewHref(guide.view)}
                      onClick={(e) => handleAnchorClick(e, guide.view)}
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0F3D75] hover:underline"
                    >
                      <span>{isSw ? 'Soma mwongozo' : 'Read guide'}</span>
                      <ArrowRight size={14} />
                    </a>
                  </div>
                </article>
              </ScrollStaggerItem>
            ))}
          </ScrollStagger>
        ) : (
          <ScrollStagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ds-grid" step={0.06}>
            {displayedNewsUpdates.map((post, idx) => (
              <ScrollStaggerItem key={post.id} className="h-full">
                <article
                  className="group card-lift card-accent-top h-full bg-[#FFFDF7] hover:bg-[#FFFDF2] rounded-xl border border-[#EFE2A6] overflow-hidden flex flex-col justify-between hover:border-[#0F3D75]/50 hover:shadow-md"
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
                            title={isSw ? `Habari mpya: ${post.title}` : `New update: ${post.title}`}
                          />
                        </div>
                      )}
                    </div>
                    <div className="p-[var(--card-padding)] space-y-2.5">
                      <p className="ds-label text-slate-500">
                        <span className="font-semibold text-[#0F3D75]">{post.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{post.date}</span>
                      </p>
                      <h3 className="ds-h3 text-slate-900 line-clamp-2">
                        {post.title}
                      </h3>
                      <p className="font-reading text-[14px] text-slate-600 leading-relaxed line-clamp-3">
                        {post.excerpt}
                      </p>
                    </div>
                  </div>
                  <div className="px-[var(--card-padding)] pb-[var(--card-padding)]">
                      <button
                        type="button"
                        onClick={() => setSelectedArticle(post)}
                        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0F3D75] hover:underline cursor-pointer"
                      >
                        <span>{isSw ? 'Soma zaidi' : 'Read more'}</span>
                        <ArrowRight size={14} />
                      </button>
                  </div>
                </article>
              </ScrollStaggerItem>
            ))}
          </ScrollStagger>
        )}
      </section>

      {/* ── 6. HUDUMA ZAIDI (WALIMU, ZANA & SCHOOL PORTAL) ── */}
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-[#EFE2A6] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="ds-h3 text-slate-900">
              {isSw ? 'Huduma Zaidi — Walimu, Zana & School Portal' : 'More Services — Teachers, Tools & School Portal'}
            </h2>
            <p className="text-[14px] text-slate-600">
              {isSw
                ? 'Maandalio ya somo, Schemes of Work, Kamusi, Kikokotoo cha Division, Scholarships, Duka na Mfumo wa Shule.'
                : 'Lesson plans, Schemes of Work, Dictionary, Division Calculator, Scholarships, Store and School Portal.'}
            </p>
          </div>
          <button
            type="button"
            aria-expanded={showMoreServices}
            onClick={() => setShowMoreServices((prev) => !prev)}
            className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white shrink-0 cursor-pointer"
          >
            <span>
              {showMoreServices
                ? isSw ? 'Ficha Huduma Zaidi' : 'Hide More Services'
                : isSw ? 'Fungua Huduma Zaidi' : 'Explore More Services'}
            </span>
            <ChevronDown
              size={16}
              className={`shrink-0 transition-transform duration-200 ${showMoreServices ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {showMoreServices && (
          <div className="space-y-6">
      <section aria-labelledby="tools-and-teachers-heading" className="grid grid-cols-1 lg:grid-cols-12 ds-grid overflow-x-clip">
        <ScrollReveal direction="right" distance={16} className="lg:col-span-5 ds-panel bg-[#0F3D75] text-white flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="ds-label text-blue-200">
              {isSw ? 'Kwa walimu wa Tanzania' : 'For Tanzanian teachers'}
            </p>
            <h2 id="tools-and-teachers-heading" className="ds-h2 text-white">
              {isSw ? 'Kituo cha Walimu' : 'Teachers’ Resource Centre'}
            </h2>
            <p className="ds-body text-blue-100">
              {isSw
                ? 'Okoa muda wa maandalizi kwa nyaraka za mtaala, fomu za tathmini na miongozo ya ripoti za wanafunzi.'
                : 'Save prep time with curriculum templates, assessment forms and student report guides.'}
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[14px] font-medium text-blue-50">
              <li className="flex items-center gap-2">
                <FileText size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Maandalio ya Somo' : 'Lesson Plans'}
              </li>
              <li className="flex items-center gap-2">
                <ClipboardList size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Maudhui ya Mwaka' : 'Schemes of Work'}
              </li>
              <li className="flex items-center gap-2">
                <FileSpreadsheet size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Ripoti za Taaluma' : 'Academic Reports'}
              </li>
              <li className="flex items-center gap-2">
                <BookOpen size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Zana za Kufundishia' : 'Teaching Aids'}
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Vipimo vya Tathmini' : 'Assessment Rubrics'}
              </li>
              <li className="flex items-center gap-2">
                <Award size={16} className="text-blue-200 shrink-0" />
                {isSw ? 'Violezo vya Mitihani' : 'Exam Templates'}
              </li>
            </ul>
          </div>

          <div className="ds-btn-group pt-2">
            <a
              href={getViewHref('mwalimu-hub')}
              onClick={(e) => handleAnchorClick(e, 'mwalimu-hub')}
              className="ds-btn bg-white hover:bg-slate-100 text-[#0F3D75]"
            >
              <span>{isSw ? 'Fungua Sehemu ya Walimu' : 'Open Teachers’ Hub'}</span>
              <ArrowRight size={16} />
            </a>
            <button
              type="button"
              onClick={() => {
                if (onSearchSubmit) onSearchSubmit('', 'Lesson Plans');
                else onNavigate('library');
              }}
              className="ds-btn border border-white/30 hover:bg-white/10 text-white"
            >
              {isSw ? 'Angalia violezo' : 'Browse templates'}
            </button>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="left" distance={16} delay={0.06} className="lg:col-span-7 ds-panel bg-[#FFFDF2] border border-[#EFE2A6] space-y-5">
          <div className="space-y-1">
            <p className="ds-label text-slate-500">
              {isSw ? 'Kujisomea na maandalizi' : 'Study & revision'}
            </p>
            <h2 className="ds-h2 text-slate-900">
              {isSw ? 'Zana za Wanafunzi' : 'Student Tools'}
            </h2>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {[
              {
                title: isSw ? 'Kikokotoo cha GPA na Divisheni' : 'GPA & Division Calculator',
                desc: isSw
                  ? 'Kokotoa alama za NECTA (O-Level na A-Level) pamoja na GPA ya chuo kikuu.'
                  : 'Calculate NECTA O-Level & A-Level divisions plus university GPA.',
                view: 'calculator',
                icon: Calculator,
              },
              {
                title: isSw ? 'Mitihani ya Kujipima Mtandaoni' : 'Online Practice Quizzes',
                desc: isSw
                  ? 'Fanya mazoezi ya mitihani kwa muda uliopangwa na upate majibu papo hapo.'
                  : 'Practice timed examinations and receive instant feedback.',
                view: 'mitihani',
                icon: FileText,
              },
              {
                title: isSw ? 'Marejeleo ya Masomo' : 'Study Notes & References',
                desc: isSw
                  ? 'Mada za mtaala wa TIE, muhtasari na vidokezo muhimu vya mitihani.'
                  : 'TIE syllabus topics, concise summaries and key exam tips.',
                view: 'masomo',
                icon: BookOpen,
              },
              {
                title: isSw ? 'Video za Masomo' : 'Video Lessons',
                desc: isSw
                  ? 'Maelezo ya mada kwa mada kwenye masomo ya Sayansi, Hisabati na Sanaa.'
                  : 'Topic-by-topic explanations for Science, Mathematics and Arts.',
                view: 'videos',
                icon: Play,
              },
              ...(userProfile
                ? [
                    {
                      title: isSw ? 'Msaidizi wa Masomo (AI)' : 'Study Assistant (AI)',
                      desc: isSw
                        ? 'Uliza maswali ya mtaala kwa Kiswahili au Kiingereza upate maelezo hatua kwa hatua.'
                        : 'Ask syllabus questions in Kiswahili or English for step-by-step explanations.',
                      view: 'fisimaji',
                      icon: Bot,
                    },
                  ]
                : []),
              {
                title: isSw ? 'Ratiba ya Kusoma' : 'Study Timetable',
                desc: isSw
                  ? 'Panga ratiba yako ya wiki kulingana na masomo unayotaka kuyapa kipaumbele.'
                  : 'Plan your weekly revision schedule around your priority subjects.',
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
                  className="group py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <ToolIcon size={17} className="text-[#0F3D75] shrink-0 mt-0.5 group-hover:scale-110 transition-transform duration-200" />
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-display text-[16px] sm:text-[17px] font-semibold text-slate-900 group-hover:text-[#0F3D75] transition-colors leading-snug">
                        {tool.title}
                      </h3>
                      <p className="text-[14px] text-slate-600 leading-relaxed">{tool.desc}</p>
                    </div>
                  </div>
                  <ArrowRight size={15} className="icon-arrow-glide text-slate-300 group-hover:text-[#0F3D75] shrink-0 transition-colors" />
                </a>
              );
            })}
          </div>
        </ScrollReveal>
      </section>

      {/* ── 6B. MFUMO WA USIMAMIZI WA SHULE (portal.lupanulla.co.tz) ── */}
      <ScrollReveal
        as="section"
        distance={16}
        aria-labelledby="school-portal-heading"
        className="relative overflow-hidden bg-[#042954] text-white rounded-2xl p-6 sm:p-10"
      >
        <div
          aria-hidden="true"
          className="hero-float-slow pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#16803C]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="hero-float-reverse pointer-events-none absolute -bottom-24 left-12 w-56 h-56 rounded-full bg-[#FFA901]/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <p className="ds-label text-blue-200">
              {isSw
                ? 'portal.lupanulla.co.tz · Mfumo wa usimamizi wa shule'
                : 'portal.lupanulla.co.tz · School management system'}
            </p>
            <h2
              id="school-portal-heading"
              className="ds-h2 text-white"
            >
              {isSw
                ? 'Lupanulla School Portal kwa shule, wazazi na wanafunzi'
                : 'Lupanulla School Portal for schools, parents and students'}
            </h2>
            <p className="ds-body text-blue-100">
              {isSw
                ? 'Simamia shule za Awali, Msingi, O-Level na A-Level kwenye mfumo mmoja wenye rekodi za taaluma, alama za NECTA, fedha, maktaba, usafiri, bweni na akaunti za wazazi.'
                : 'Manage Pre-Primary, Primary, O-Level and A-Level schools in one platform with academic records, NECTA marks, fees, library, transport, hostel and parent portals.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/15 text-[13px] text-blue-50">
              <div>
                <p className="font-semibold text-white">{isSw ? 'Taaluma na NECTA' : 'Academics & NECTA'}</p>
                <p className="text-blue-200/85 mt-0.5">{isSw ? 'Awali hadi Kidato cha 6' : 'Pre-Primary to Form 6'}</p>
              </div>
              <div>
                <p className="font-semibold text-white">{isSw ? 'Fedha na Maktaba' : 'Fees & Library'}</p>
                <p className="text-blue-200/85 mt-0.5">{isSw ? 'Ada, hesabu na vitabu' : 'Fees, accounts & books'}</p>
              </div>
              <div>
                <p className="font-semibold text-white">{isSw ? 'Usafiri na Bweni' : 'Transport & Hostel'}</p>
                <p className="text-blue-200/85 mt-0.5">{isSw ? 'Njia na rekodi za wanafunzi' : 'Routes & student records'}</p>
              </div>
              <div>
                <p className="font-semibold text-white">{isSw ? 'Wazazi na Wanafunzi' : 'Parents & Students'}</p>
                <p className="text-blue-200/85 mt-0.5">{isSw ? 'Akaunti zao binafsi' : 'Dedicated portals'}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-64">
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn bg-[#FFA901] hover:bg-[#e69700] text-[#042954]"
            >
              <span>{isSw ? 'Fungua School Portal' : 'Open School Portal'}</span>
              <ExternalLink size={16} className="shrink-0" />
            </a>
            <a
              href={getViewHref('mwalimu-hub')}
              onClick={(e) => handleAnchorClick(e, 'mwalimu-hub')}
              className="ds-btn border border-white/30 hover:bg-white/10 text-white"
            >
              <span>{isSw ? 'Nyaraka za Walimu' : 'Teacher Resources'}</span>
              <ArrowRight size={16} className="shrink-0" />
            </a>
          </div>
        </div>
      </ScrollReveal>
          </div>
        )}
      </div>

      {/* ── 7. JARIDA LA TAARIFA ── */}
      <ScrollReveal
        as="section"
        distance={20}
        className="bg-[#FFFDF2] rounded-2xl border border-[#EFE2A6] p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
      >
        <div className="space-y-3 max-w-xl">
          <h2 className="ds-h2 text-slate-900">
            {isSw
              ? 'Pokea matokeo, uchaguzi na mitihani mipya kwa barua pepe'
              : 'Get results, selections and new exams by email'}
          </h2>
          <p className="ds-body text-slate-600">
            {isSw
              ? 'Tutakutumia taarifa kila mitihani mipya, majina ya TAMISEMI, miongozo ya HESLB au notisi zinapowekwa.'
              : 'We will notify you whenever new past papers, TAMISEMI selections, HESLB guides or study notes are posted.'}
          </p>
        </div>

        <div className="w-full lg:w-[440px]">
          <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder={isSw ? 'Weka barua pepe yako...' : 'Enter your email address...'}
              aria-label={isSw ? 'Barua pepe ya kupokea taarifa za elimu' : 'Email address for education updates'}
              className="ds-input flex-1 border border-slate-300 bg-[#F8FAFC] px-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D75] focus:bg-white"
            />
            <button
              type="submit"
              disabled={newsletterSubmitting}
              className="ds-btn btn-press btn-shimmer bg-[#0F3D75] hover:bg-[#0B2D57] text-white shrink-0"
            >
              <Mail size={16} />
              <span>
                {newsletterSubmitting
                  ? isSw ? 'Inahifadhi...' : 'Saving...'
                  : isSw ? 'Jiunge' : 'Subscribe'}
              </span>
            </button>
          </form>
          {newsletterStatus && (
            <p className="animate-fade-in-up text-[13px] font-medium text-[#16803C] mt-2 flex items-center gap-1.5">
              <CheckCircle2 size={15} />
              {newsletterStatus}
            </p>
          )}
        </div>
      </ScrollReveal>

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
              <p className="ds-label text-slate-500">
                <span className="font-semibold text-[#16803C]">{selectedArticle.category}</span>
                <span aria-hidden="true"> · </span>
                <span>{selectedArticle.date}</span>
                <span aria-hidden="true"> · </span>
                <span>{selectedArticle.readTime}</span>
              </p>
              <h2 id="article-modal-title" className="ds-h2 text-slate-900">
                {selectedArticle.title}
              </h2>
              {selectedArticle.contentHtml || selectedArticle.contentJson ? (
                <RichTextRenderer
                  html={selectedArticle.contentHtml}
                  json={selectedArticle.contentJson}
                  fallbackText={selectedArticle.body.join('\n\n')}
                />
              ) : (
                <div className="space-y-3 ds-body text-slate-700">
                  {selectedArticle.body.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-[#F6F8FA] border-t border-slate-200 ds-btn-group justify-between">
              <button
                type="button"
                onClick={() => {
                  const target = selectedArticle.relatedView;
                  setSelectedArticle(null);
                  onNavigate(target);
                }}
                className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white"
              >
                <span>{isSw ? 'Fungua rasilimali zinazohusiana' : 'Open related resources'}</span>
                <ArrowRight size={16} />
              </button>
              {selectedArticle.officialUrl && (
                <a
                  href={selectedArticle.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0F3D75] hover:underline"
                >
                  {isSw ? 'Tembelea tovuti rasmi' : 'Visit official site'}
                  <ExternalLink size={14} />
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
