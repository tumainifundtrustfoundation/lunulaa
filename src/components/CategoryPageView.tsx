import React, { useState, useEffect, useMemo } from 'react';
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
import ResourcePreviewModal from './ResourcePreviewModal';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import EducationalDisclaimerBox from './EducationalDisclaimerBox';
import { fetchDocuments, fetchSiteContent, incrementDocumentDownloads } from '../firebase';
import { SiteContentEntry } from '../types';

interface CategoryPageViewProps {
  categorySlug: EducationCategorySlug;
  onNavigate: (view: string, id?: string) => void;
}

export default function CategoryPageView({ categorySlug, onNavigate }: CategoryPageViewProps) {
  const category =
    EDUCATION_CATEGORIES.find((c) => c.slug === categorySlug) || EDUCATION_CATEGORIES[0];

  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [cmsPageOverview, setCmsPageOverview] = useState<SiteContentEntry | null>(null);
  const [allLiveResources, setAllLiveResources] = useState<PortalResource[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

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
    fetchDocuments({ status: 'approved' })
      .then((docs) => {
        if (active) setAllLiveResources(docs.map(mapDocumentToPortalResource));
      })
      .catch((err) => {
        console.warn('Failed to fetch category resources:', err);
      })
      .finally(() => {
        if (active) setLoadingDocs(false);
      });
    return () => { active = false; };
  }, []);

  const totalInCategory = useMemo(() => {
    return allLiveResources.filter((r) => r.categorySlug === category.slug).length;
  }, [allLiveResources, category.slug]);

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

      {/* Search Bar & Resources Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display font-bold text-xl text-slate-900">
            {category.title} Resources ({categoryResources.length})
          </h2>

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
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading {category.title} resources...
          </div>
        ) : totalInCategory === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
            <FileText size={32} className="mx-auto text-slate-400" />
            <h3 className="font-display font-bold text-base text-slate-900">
              No educational resources have been uploaded for {category.title} yet.
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Verified study notes, past papers, and learning guides for {category.title} will appear here once published. Please check back soon.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="px-4 py-2 rounded-lg bg-[#0F3D75] text-white text-xs font-semibold cursor-pointer"
              >
                Explore Full Resource Library
              </button>
              <button
                type="button"
                onClick={() => onNavigate('masomo')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Open Study Notes
              </button>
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
            <div className="flex items-center justify-center gap-3 pt-2">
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
      </section>

      <EducationalDisclaimerBox onNavigate={onNavigate} />

      <ResourcePreviewModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
        onOpenReader={(docId) => onNavigate('reader', docId)}
      />
    </div>
  );
}
