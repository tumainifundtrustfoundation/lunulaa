import React, { useEffect, useState } from 'react';
import {
  Play,
  EyeOff,
  ShoppingBag,
  GraduationCap,
  Eye,
  Download,
  Check,
  Loader2,
  ArrowRight,
  Lock,
  BookOpen,
  FileText,
  X,
  MessageCircle,
  UploadCloud,
} from 'lucide-react';
import {
  auth,
  fetchVideos,
  fetchDocuments,
  fetchProducts,
  fetchSiteContent,
  incrementDocumentDownloads,
} from '../firebase';
import { DocumentMetadata, Product, SiteContentEntry, UserProfile, Video } from '../types';
import { PortalResource } from '../data/educationPortalData';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { downloadPortalResourcePdf } from '../utils/resourceDownload';
import { getPaymentWhatsAppUrl, PAYMENT_PHONE } from '../utils/paymentConfig';
import ResourcePreviewModal from './ResourcePreviewModal';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import { resolveDirectImageUrl } from '../utils/linkAutoDetector';

interface LoggedInMemberHubProps {
  userProfile: UserProfile;
  onNavigate: (view: string, id?: string) => void;
  compact?: boolean;
}

type HubSectionTab = 'all' | 'videos' | 'hidden' | 'books' | 'teacher';

const TEACHER_RESOURCE_TYPES = new Set([
  'Lesson Plans',
  'Schemes of Work',
  'Teaching Guides',
  'Marking Schemes',
  'Practical Guides',
  'School Examinations',
  'Reference Materials',
]);

export default function LoggedInMemberHub({
  userProfile,
  onNavigate,
  compact = false,
}: LoggedInMemberHubProps) {
  const [activeTab, setActiveTab] = useState<HubSectionTab>('all');
  const [loading, setLoading] = useState(true);

  // 1. Videos
  const [videos, setVideos] = useState<Video[]>([]);
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);

  // 2. Hidden / Mficho Documents
  const [hiddenResources, setHiddenResources] = useState<PortalResource[]>([]);

  // 3. Vitabu Vinavyouzwa (Books & Paid PDFs)
  const [booksForSale, setBooksForSale] = useState<
    Array<{
      id: string;
      name: string;
      price: number;
      category: string;
      description?: string;
      imageUrl?: string;
      createdAt?: number;
    }>
  >([]);

  // 4. Documents za Mwalimu
  const [teacherPdfResources, setTeacherPdfResources] = useState<PortalResource[]>([]);
  const [teacherCmsEntries, setTeacherCmsEntries] = useState<SiteContentEntry[]>([]);
  const [selectedTeacherArticle, setSelectedTeacherArticle] = useState<SiteContentEntry | null>(null);

  // Shared PDF Preview Modal & button download animation state
  const [previewResource, setPreviewResource] = useState<PortalResource | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const handleAnimatedDownload = async (res: PortalResource) => {
    if (downloadingId === res.id) return;
    setDownloadingId(res.id);
    try {
      await downloadPortalResourcePdf(res, async () => {
        if (res.documentId) await incrementDocumentDownloads(res.documentId);
      });
      setDownloadedId(res.id);
      window.setTimeout(() => {
        setDownloadedId((current) => (current === res.id ? null : current));
      }, 2200);
    } finally {
      setDownloadingId((current) => (current === res.id ? null : current));
    }
  };

  const isAdmin = userProfile.role === 'admin' || userProfile.role === 'super_admin';
  const hasFirebaseSession = Boolean(auth.currentUser);

  useEffect(() => {
    let active = true;
    const loadMemberSections = async () => {
      setLoading(true);
      try {
        const [vidList, approvedDocs, productList, teacherCms, hiddenDocs, ownDocs] = await Promise.all([
          fetchVideos().catch(() => [] as Video[]),
          fetchDocuments({ status: 'approved' }).catch(() => [] as DocumentMetadata[]),
          fetchProducts().catch(() => [] as Product[]),
          fetchSiteContent({ sectionType: 'teacher_resource' }).catch(() => [] as SiteContentEntry[]),
          hasFirebaseSession
            ? fetchDocuments({ status: 'hidden' }).catch(() => [] as DocumentMetadata[])
            : Promise.resolve([] as DocumentMetadata[]),
          hasFirebaseSession && userProfile.uid
            ? fetchDocuments({ uploadedBy: userProfile.uid }).catch(() => [] as DocumentMetadata[])
            : Promise.resolve([] as DocumentMetadata[]),
        ]);

        if (!active) return;

        // 1. Clean & sort videos
        const mockIds = new Set(['8_z6gD5pUoo', 'b_X6fO3_Ooo', 'c_D2f_S_Poo', 'd_Z2o_P_Qoo', 'dQw4w9WgXcQ']);
        const cleanVideos = (vidList || [])
          .filter((v) => v.youtubeId && !mockIds.has(v.youtubeId))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setVideos(cleanVideos);

        // 2. Deduplicate hidden documents (status === 'hidden' or isHidden === true)
        const hiddenMap = new Map<string, DocumentMetadata>();
        for (const d of [...hiddenDocs, ...ownDocs]) {
          if (d.status === 'hidden' || d.isHidden === true) {
            hiddenMap.set(d.id, d);
          }
        }
        const sortedHidden = Array.from(hiddenMap.values())
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .map((d) => ({ ...mapDocumentToPortalResource(d), documentId: d.id }));
        setHiddenResources(sortedHidden);

        // 3. Vitabu vinavyouzwa (Store products + paid documents)
        const storeBooks = (productList || []).map((p) => ({
          id: p.id,
          name: p.name,
          price: Number(p.price) || 0,
          category: p.category || 'Kitabu',
          description: p.description,
          imageUrl: resolveDirectImageUrl(p.imageUrl),
          createdAt: (p as any).createdAt,
        }));
        const docBooks = (approvedDocs || [])
          .filter((d) => d.isForSale === true && (d.price || 0) > 0)
          .map((d) => ({
            id: d.id,
            name: d.title,
            price: Number(d.price) || 0,
            category: d.documentType === 'Books' ? 'Kitabu (PDF)' : 'Nyaraka (PDF)',
            description: d.description,
            imageUrl: resolveDirectImageUrl(d.thumbnailUrl || d.imageUrl || d.coverImage),
            createdAt: d.createdAt,
          }));
        setBooksForSale([...storeBooks, ...docBooks]);

        // 4. Documents za Mwalimu
        const mappedApproved = (approvedDocs || []).map((d) => ({
          ...mapDocumentToPortalResource(d),
          documentId: d.id,
        }));
        const teacherPdfs = mappedApproved
          .filter((r) => TEACHER_RESOURCE_TYPES.has(r.resourceType))
          .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
        setTeacherPdfResources(teacherPdfs);
        setTeacherCmsEntries(teacherCms || []);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMemberSections();
    return () => {
      active = false;
    };
  }, [userProfile.uid, hasFirebaseSession]);

  const maxItems = compact && activeTab === 'all' ? 3 : 8;

  const tabs: Array<{ id: HubSectionTab; num?: string; label: string; count?: number }> = [
    { id: 'all', label: 'Zote (1–4)' },
    { id: 'videos', num: '1', label: 'Videos', count: videos.length },
    { id: 'hidden', num: '2', label: 'Nyaraka za Mficho', count: hiddenResources.length },
    { id: 'books', num: '3', label: 'Vitabu Vinavyouzwa', count: booksForSale.length },
    {
      id: 'teacher',
      num: '4',
      label: 'Nyaraka za Mwalimu',
      count: teacherPdfResources.length + teacherCmsEntries.length,
    },
  ];

  const showVideos = activeTab === 'all' || activeTab === 'videos';
  const showHidden = activeTab === 'all' || activeTab === 'hidden';
  const showBooks = activeTab === 'all' || activeTab === 'books';
  const showTeacher = activeTab === 'all' || activeTab === 'teacher';

  return (
    <section
      id="member-hub"
      aria-labelledby="member-hub-heading"
      className="bg-[#FFFDF7] border-2 border-[#E8D994] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 shadow-sm space-y-6"
    >
      {/* Hub Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EFE2A6] pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#16803C] uppercase tracking-wider">
            Sehemu Maalum ya Mwanachama · Karibu {userProfile.name}
          </p>
          <h2 id="member-hub-heading" className="font-display font-extrabold text-xl sm:text-2xl text-[#0F3D75]">
            1. Videos · 2. Nyaraka za Mficho · 3. Vitabu Vinavyouzwa · 4. Nyaraka za Mwalimu
          </h2>
        </div>

        {/* Scrollable 4-Tab Bar for Phones, Tablets & Desktop */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer border ${
                  active
                    ? 'bg-[#0F3D75] text-white border-[#0F3D75] shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F3D75]'
                }`}
              >
                {tab.num && (
                  <span
                    className={`w-5 h-5 rounded-md text-[11px] font-black inline-flex items-center justify-center ${
                      active ? 'bg-white/20 text-white' : 'bg-[#FEF3B3] text-[#0F3D75]'
                    }`}
                  >
                    {tab.num}
                  </span>
                )}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/15 text-blue-100' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-36 rounded-2xl bg-[#FEF9D9] animate-pulse border border-[#EFE2A6]" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* ── 1. VIDEOS ── */}
          {showVideos && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-red-600 text-white text-xs font-black inline-flex items-center justify-center">
                    1
                  </span>
                  <Play size={17} className="text-red-600 shrink-0" />
                  <span>Videos za Masomo (Darasani)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('videos')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0F3D75] hover:underline cursor-pointer min-h-[36px]"
                >
                  <span>Videos Zote ({videos.length})</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {videos.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs sm:text-sm text-slate-600">
                  Hakuna video zilizopakiwa bado. Bonyeza &ldquo;Videos Zote&rdquo; kupendekeza au kuongeza video ya YouTube.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {videos.slice(0, maxItems).map((vid, idx) => (
                    <div
                      key={vid.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveVideo(vid)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveVideo(vid);
                        }
                      }}
                      className="group text-left bg-white border border-slate-200 hover:border-red-500 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D75]"
                    >
                      <div className="relative h-40 w-full bg-slate-900 overflow-hidden">
                        <img
                          src={vid.thumbnailUrl || `https://img.youtube.com/vi/${vid.youtubeId}/mqdefault.jpg`}
                          alt={vid.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
                        />
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                          <span className="w-11 h-11 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg">
                            <Play size={18} className="fill-current ml-0.5" />
                          </span>
                        </div>
                        {isRecentlyPosted(vid.createdAt, idx) && (
                          <div className="absolute top-2.5 right-2.5 z-10">
                            <NewPostBadge title={`Video mpya: ${vid.title}`} />
                          </div>
                        )}
                        <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">
                          {vid.duration || '10:00'}
                        </span>
                      </div>
                      <div className="p-4 space-y-1.5 flex-1">
                        <p className="text-[11px] font-bold text-red-600 uppercase">
                          {vid.subject || 'Masomo'} · {vid.level || 'O-Level'}
                        </p>
                        <h4 className="font-bold text-sm text-slate-900 line-clamp-2 group-hover:text-red-600">
                          {vid.title}
                        </h4>
                        <p className="text-xs text-slate-500">{vid.teacher || 'Mwalimu wa Lupanulla'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── 2. DOCUMENTS ZILIZOWEKWA MFICHO (HIDDEN DOCS) ── */}
          {showHidden && (
            <div className="space-y-3 pt-2 border-t border-[#EFE2A6]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-purple-700 text-white text-xs font-black inline-flex items-center justify-center">
                    2
                  </span>
                  <EyeOff size={17} className="text-purple-700 shrink-0" />
                  <span>Documents Zilizowekwa Mficho (Kwa Walio-login Tu)</span>
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:underline cursor-pointer min-h-[36px]"
                  >
                    <UploadCloud size={14} />
                    <span>Pakia Nyaraka ya Mficho</span>
                  </button>
                )}
              </div>

              {!hasFirebaseSession ? (
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Lock size={20} className="text-purple-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-purple-950">
                        Nyaraka za Mficho zinahitaji akaunti iliyothibitishwa
                      </p>
                      <p className="text-xs text-purple-800">
                        Ingia kwa Google au Barua Pepe ili kufungua PDF zilizowekwa mficho na wanachama au walimu.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('open-login-modal'))}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Ingia kwa Akaunti
                  </button>
                </div>
              ) : hiddenResources.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-2">
                  <p className="text-xs sm:text-sm font-semibold text-slate-700">
                    Hakuna nyaraka zilizowekwa mficho kwa sasa.
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Nyaraka zote zilizopakiwa kwa hali ya &ldquo;Mficho (Hidden)&rdquo; zitaonekana hapa mara moja kwa watumiaji walio-login pekee.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {hiddenResources.slice(0, maxItems).map((res) => (
                    <article
                      key={res.id}
                      className="card-lift bg-white border border-purple-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs hover:border-purple-400 hover:shadow-md"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-extrabold uppercase">
                            <Lock size={11} />
                            Mficho
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {res.classOrForm} · {res.year}
                          </span>
                        </div>
                        <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 line-clamp-2">
                          {res.title}
                        </h4>
                        <p className="font-reading text-xs text-slate-600 line-clamp-2">{res.summary}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-500">{res.fileSize}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewResource(res)}
                            className="btn-action-lift btn-eye-trigger min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#FFFDF7] hover:bg-purple-50/70 hover:border-purple-700 hover:shadow-sm text-slate-700 hover:text-purple-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Eye size={13} className="icon-eye-anim shrink-0" />
                            <span>View PDF</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === res.id}
                            onClick={() => handleAnimatedDownload(res)}
                            className={`btn-action-lift btn-shimmer btn-dl-trigger min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white text-xs font-semibold cursor-pointer whitespace-nowrap ${
                              downloadedId === res.id
                                ? 'bg-[#16803C] hover:bg-[#146C33] shadow-sm shadow-emerald-700/25'
                                : 'bg-purple-700 hover:bg-purple-800 hover:shadow-md hover:shadow-purple-700/30'
                            }`}
                          >
                            {downloadingId === res.id ? (
                              <Loader2 size={13} className="animate-spin shrink-0" />
                            ) : downloadedId === res.id ? (
                              <Check size={13} className="animate-scale-in shrink-0" />
                            ) : (
                              <Download size={13} className="icon-download-anim shrink-0" />
                            )}
                            <span>
                              {downloadingId === res.id
                                ? 'Inapakua...'
                                : downloadedId === res.id
                                ? 'Imepakuliwa'
                                : 'Pakua'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── 3. VITABU VINAVYOUZWA ── */}
          {showBooks && (
            <div className="space-y-3 pt-2 border-t border-[#EFE2A6]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#0F3D75] text-white text-xs font-black inline-flex items-center justify-center">
                    3
                  </span>
                  <ShoppingBag size={17} className="text-[#0F3D75] shrink-0" />
                  <span>Vitabu Vinavyouzwa (Duka la Lupanulla)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('duka')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0F3D75] hover:underline cursor-pointer min-h-[36px]"
                >
                  <span>Fungua Duka ({booksForSale.length})</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {booksForSale.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-2">
                  <p className="text-xs sm:text-sm font-semibold text-slate-700">
                    Hakuna vitabu vinavyouzwa vilivyoorodheshwa kwa sasa.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('duka')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3D75] hover:underline cursor-pointer"
                  >
                    <span>Tembelea Duka la Vitabu</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {booksForSale.slice(0, maxItems).map((book, idx) => (
                    <article
                      key={book.id}
                      className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs hover:border-[#0F3D75] transition-all"
                    >
                      <div className="relative h-36 bg-[#EDF4FC] flex items-center justify-center overflow-hidden">
                        {book.imageUrl ? (
                          <img
                            src={resolveDirectImageUrl(book.imageUrl)}
                            alt={book.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <BookOpen size={36} className="text-[#0F3D75]/50" />
                        )}
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] font-bold">
                          {book.category}
                        </span>
                        {isRecentlyPosted(book.createdAt, idx) && (
                          <div className="absolute top-2.5 right-2.5">
                            <NewPostBadge title={`Kitabu kipya: ${book.name}`} />
                          </div>
                        )}
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <h4 className="font-display font-bold text-sm text-slate-900 line-clamp-2">{book.name}</h4>
                          {book.description && (
                            <p className="text-xs text-slate-600 line-clamp-2">{book.description}</p>
                          )}
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Bei</span>
                            <span className="font-display font-extrabold text-base text-[#0F3D75]">
                              TSh {book.price.toLocaleString()}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => onNavigate('duka')}
                              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-bold cursor-pointer"
                            >
                              Agiza Dukani
                            </button>
                            <a
                              href={getPaymentWhatsAppUrl(
                                `Habari Lupanulla, ninahitaji kununua kitabu: "${book.name}" (TSh ${book.price.toLocaleString()}). Namba yangu: ${userProfile.phone || ''}`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`WhatsApp ${PAYMENT_PHONE}`}
                              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                            >
                              <MessageCircle size={13} />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── 4. DOCUMENTS ZA MWALIMU ── */}
          {showTeacher && (
            <div className="space-y-3 pt-2 border-t border-[#EFE2A6]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#16803C] text-white text-xs font-black inline-flex items-center justify-center">
                    4
                  </span>
                  <GraduationCap size={17} className="text-[#16803C] shrink-0" />
                  <span>Documents za Mwalimu (Lesson Plans, Schemes, Miongozo)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('mwalimu-hub')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#16803C] hover:underline cursor-pointer min-h-[36px]"
                >
                  <span>Fungua Kituo cha Walimu</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {teacherPdfResources.length === 0 && teacherCmsEntries.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-2">
                  <p className="text-xs sm:text-sm font-semibold text-slate-700">
                    Hakuna nyaraka za PDF za mwalimu zilizopakiwa bado.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('mwalimu-hub')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16803C] hover:underline cursor-pointer"
                  >
                    <span>Tumia Mchakataji wa Matokeo &amp; Lesson Plan Generator</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {teacherPdfResources.slice(0, maxItems).map((res) => (
                    <article
                      key={res.id}
                      className="card-lift bg-white border border-slate-200 hover:border-[#16803C] hover:shadow-md rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs"
                    >
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[#16803C] uppercase">
                          {res.resourceType} · {res.classOrForm}
                        </p>
                        <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 line-clamp-2">
                          {res.title}
                        </h4>
                        <p className="font-reading text-xs text-slate-600 line-clamp-2">{res.summary}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-500">{res.fileSize}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewResource(res)}
                            className="btn-action-lift btn-eye-trigger min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#FFFDF7] hover:bg-blue-50/70 hover:border-[#0F3D75] hover:shadow-sm text-slate-700 hover:text-[#0F3D75] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Eye size={13} className="icon-eye-anim shrink-0" />
                            <span>View PDF</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === res.id}
                            onClick={() => handleAnimatedDownload(res)}
                            className="btn-action-lift btn-shimmer btn-dl-trigger min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] hover:shadow-md hover:shadow-emerald-700/25 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {downloadingId === res.id ? (
                              <Loader2 size={13} className="animate-spin shrink-0" />
                            ) : downloadedId === res.id ? (
                              <Check size={13} className="animate-scale-in shrink-0" />
                            ) : (
                              <Download size={13} className="icon-download-anim shrink-0" />
                            )}
                            <span>
                              {downloadingId === res.id
                                ? 'Inapakua...'
                                : downloadedId === res.id
                                ? 'Imepakuliwa'
                                : 'Pakua'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}

                  {teacherCmsEntries.slice(0, Math.max(0, maxItems - teacherPdfResources.length)).map((entry) => (
                    <article
                      key={entry.id}
                      className="bg-white border border-slate-200 hover:border-[#16803C] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs transition-all"
                    >
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[#0F3D75] uppercase flex items-center gap-1">
                          <FileText size={12} />
                          <span>{entry.category || 'Mwongozo wa Mwalimu'}</span>
                        </p>
                        <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 line-clamp-2">
                          {entry.title}
                        </h4>
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {entry.subtitle || entry.plainText}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherArticle(entry)}
                        className="min-h-[38px] w-full py-2 rounded-lg bg-[#ECFDF3] hover:bg-[#16803C] text-[#16803C] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Soma Mwongozo →
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setActiveVideo(null)} />
          <div className="relative bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col z-10 text-white max-h-[92dvh]">
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Funga video"
              className="absolute top-3 right-3 p-2 text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 rounded-xl z-20 cursor-pointer"
            >
              <X size={18} />
            </button>
            <div className="relative pb-[56.25%] h-0 bg-black">
              <iframe
                className="absolute top-0 left-0 w-full h-full"
                src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?autoplay=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="p-4 sm:p-6 space-y-1.5 overflow-y-auto">
              <p className="text-xs text-red-400 font-bold uppercase">
                {activeVideo.subject} · {activeVideo.level}
              </p>
              <h3 className="font-display font-bold text-base sm:text-lg">{activeVideo.title}</h3>
              <p className="text-xs text-slate-400">
                Mwalimu: {activeVideo.teacher || 'Lupanulla'} · Muda: {activeVideo.duration || '10:00'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Rich-Text Article Modal */}
      {selectedTeacherArticle && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4">
          <div
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setSelectedTeacherArticle(null)}
          />
          <div className="relative bg-white border border-slate-200 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] z-10">
            <div className="px-5 py-4 bg-[#0F3D75] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-blue-200 font-semibold">
                  {selectedTeacherArticle.category || 'Nyaraka za Mwalimu'}
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg truncate">
                  {selectedTeacherArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeacherArticle(null)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto">
              <RichTextRenderer
                html={selectedTeacherArticle.contentHtml}
                json={selectedTeacherArticle.contentJson}
                fallbackText={selectedTeacherArticle.plainText}
              />
            </div>
          </div>
        </div>
      )}

      {/* Shared PDF Preview Modal */}
      <ResourcePreviewModal
        resource={previewResource}
        onClose={() => setPreviewResource(null)}
        onOpenReader={(docId) => onNavigate('reader', docId)}
      />
    </section>
  );
}
