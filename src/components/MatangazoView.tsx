import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Megaphone, 
  Clock, 
  MapPin, 
  Mail, 
  Phone, 
  Globe, 
  Heart, 
  Award,
  Compass,
  User,
  DollarSign,
  Share2,
  ExternalLink,
  Sparkles,
  CheckCircle,
  TrendingUp,
  ShieldCheck,
  Percent,
  HelpCircle,
  MessageCircle,
  Bookmark
} from 'lucide-react';
import { fetchAnnouncements, fetchWebsiteNews, fetchSiteContent, toggleBookmark, fetchUserBookmarks } from '../firebase';
import { Announcement, WebsiteNews, UserBookmark, SiteContentEntry } from '../types';
import AdSenseWidget from './AdSenseWidget';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import { PAYMENT_PHONE, getPaymentWhatsAppUrl } from '../utils/paymentConfig';
import { resolveDirectImageUrl } from '../utils/linkAutoDetector';

/**
 * MhuniWalking Component
 * Animates a character walking from left to right
 */
function MhuniWalking() {
  return (
    <div className="absolute bottom-0 left-0 w-full h-12 pointer-events-none overflow-hidden z-0">
      <motion.div
        initial={{ x: '-100%' }}
        animate={{ x: '120%' }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: "linear"
        }}
        className="flex items-center gap-2 text-cyan-200/40"
      >
        <div className="flex flex-col items-center">
          <motion.div
            animate={{ 
              rotate: [0, -10, 10, 0],
              y: [0, -5, 0]
            }}
            transition={{
              duration: 0.5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <User size={32} strokeWidth={3} />
          </motion.div>
          <span className="text-[10px] font-bold uppercase tracking-tighter">Mhuni mtaalam</span>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Google AdSense Component
 * Renders the verified Lupanulla Google AdSense responsive ad unit.
 */
export function GoogleAdSenseUnit({ slot, adFormat = 'auto', className = '' }: { slot?: string; adFormat?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical'; className?: string }) {
  return (
    <AdSenseWidget
      slotId={slot || '1377068250'}
      format={adFormat}
      responsive={true}
      className={className}
    />
  );
}

export default function MatangazoView({ userProfile }: { userProfile: any }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [news, setNews] = useState<WebsiteNews[]>([]);
  const [cmsArticles, setCmsArticles] = useState<SiteContentEntry[]>([]);
  const [cmsFaqs, setCmsFaqs] = useState<SiteContentEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'news' | 'announcements'>('news');
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [affAmbassadorName, setAffAmbassadorName] = useState('');
  const [ambassadorJoined, setAmbassadorJoined] = useState(false);
  const [stats] = useState({ clicks: 0, signups: 0, earnings: 0 });
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [shareToast, setShareToast] = useState<string | null>(null);

  useEffect(() => {
    loadAnnouncements();
    loadBookmarks();
  }, [userProfile?.uid]);

  const loadBookmarks = async () => {
    if (!userProfile?.uid) {
      const stored = localStorage.getItem('lupa_bookmarks');
      if (stored) {
        setBookmarkedIds(JSON.parse(stored));
      }
      return;
    }
    
    try {
      const bookmarks = await fetchUserBookmarks(userProfile.uid);
      setBookmarkedIds(bookmarks.map(b => b.resourceId));
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleBookmark = async (id: string, title: string, type: string) => {
    if (!userProfile?.uid) {
      let updated: string[];
      if (bookmarkedIds.includes(id)) {
        updated = bookmarkedIds.filter(i => i !== id);
      } else {
        updated = [...bookmarkedIds, id];
      }
      setBookmarkedIds(updated);
      localStorage.setItem('lupa_bookmarks', JSON.stringify(updated));
      return;
    }

    try {
      const isBookmarked = await toggleBookmark(userProfile.uid, {
        id,
        title,
        type: 'news' // for news/announcements
      });
      
      if (isBookmarked) {
        setBookmarkedIds(prev => [...prev, id]);
      } else {
        setBookmarkedIds(prev => prev.filter(i => i !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadAnnouncements = async () => {
    try {
      setLoading(true);
      const fetched = await fetchAnnouncements();
      let combinedAnns: Announcement[] = [...(fetched || [])];
      
      try {
        const fetchedNews = await fetchWebsiteNews({ status: 'approved' });
        // Only show approved news to the public!
        const approvedNews = fetchedNews.filter(n => n.status === 'approved');
        approvedNews.sort((a, b) => b.createdAt - a.createdAt);
        setNews(approvedNews);
      } catch (err) {
        console.warn('Failed to load website news for public view:', err);
        setNews([]);
      }

      try {
        const siteEntries = await fetchSiteContent();
        setCmsArticles(siteEntries.filter(e => e.sectionType === 'article'));
        setCmsFaqs(siteEntries.filter(e => e.sectionType === 'faq'));
        const cmsAnns: Announcement[] = siteEntries
          .filter(e => e.sectionType === 'announcement')
          .map(e => ({
            id: `cms-${e.id}`,
            title: e.title,
            desc: e.plainText,
            descHtml: e.contentHtml,
            descJson: e.contentJson,
            createdAt: e.updatedAt || e.createdAt,
          }));
        if (cmsAnns.length > 0) {
          combinedAnns = [...cmsAnns, ...combinedAnns];
        }
      } catch (err) {
        console.warn('Failed to load CMS rich content:', err);
      }

      setAnnouncements(combinedAnns);
    } catch (e) {
      console.error(e);
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    const affiliateUrl = `https://www.lupanulla.co.tz/ref?code=LUPANULLA_AMB_${affAmbassadorName || 'STUDENT'}`;
    navigator.clipboard.writeText(affiliateUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleJoinAmbassador = (e: React.FormEvent) => {
    e.preventDefault();
    if (!affAmbassadorName.trim()) return;
    setAmbassadorJoined(true);
  };

  const handleShareHeadline = (title: string) => {
    navigator.clipboard?.writeText(`${title}\n\nSoma zaidi: https://www.lupanulla.co.tz/#matangazo`).catch(() => {});
    setShareToast('Kichwa cha habari kimenakiliwa!');
    setTimeout(() => setShareToast(null), 2500);
  };

  const latestHeadline = announcements[0]?.title || news[0]?.title || null;

  return (
    <div id="matangazo-view" className="space-y-8 animate-fade-in text-slate-800 dark:text-slate-200 max-w-5xl mx-auto px-1">
      {shareToast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2">
          <CheckCircle size={14} /> {shareToast}
        </div>
      )}
      
      {/* 1. Breaking News Ticker Banner (only shown when real announcements or news exist) */}
      {latestHeadline && (
        <div className="bg-cyan-950 text-cyan-300 border border-cyan-800/50 rounded-2xl py-2 px-4 overflow-hidden flex items-center shadow-sm text-xs gap-3">
          <span className="font-black uppercase tracking-wider bg-cyan-600 text-slate-950 px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0">
            <Megaphone size={12} className="animate-bounce" /> TANGAZO JIPYA:
          </span>
          <div className="relative flex-grow overflow-hidden h-5">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: [20, 0, 0, -20], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 6,
                repeat: Infinity,
                times: [0, 0.1, 0.9, 1],
                ease: "easeInOut"
              }}
              className="font-semibold truncate uppercase tracking-tight text-[11px]"
            >
              {latestHeadline}
            </motion.div>
          </div>
        </div>
      )}

      {/* 2. Primary Announcements Banner */}
      <section className="bg-gradient-to-r from-cyan-700 via-cyan-900 to-indigo-950 p-6 sm:p-8 rounded-3xl text-white shadow-xl relative overflow-hidden border border-cyan-500/10 text-center sm:text-left">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
        <MhuniWalking />
        <div className="relative z-10 space-y-3">
          <motion.span 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/25 text-cyan-200 text-xs font-black uppercase tracking-widest border border-cyan-500/20"
          >
            <Sparkles size={12} className="text-cyan-400" /> Lupanulla Foundations
          </motion.span>
          <h1 className="text-2xl sm:text-4xl font-display font-extrabold uppercase tracking-tight leading-none">
            Kuhusu Sisi &amp; Matangazo
          </h1>
          <p className="text-slate-200 text-xs sm:text-sm leading-relaxed max-w-2xl font-medium">
            Soma matangazo ya hivi karibuni, jiunge na mfumo wetu wa uwakilishi (Affiliation) wa kupata mapato, na ufurahie masomo popote ulipo hata nje ya mtandao.
          </p>
        </div>
      </section>

      {/* 3. Main Grid layout: News list on left, Sidebar and Ads on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* News & Announcements Area (Animated Staggered Entry) */}
        <div className="lg:col-span-8 space-y-6">
          {/* TAB HEADERS */}
          <div className="flex border-b border-slate-200 dark:border-slate-800 pb-px gap-2">
            <button
              onClick={() => setActiveTab('news')}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'news'
                  ? 'border-cyan-600 text-cyan-600 font-extrabold'
                  : 'border-transparent text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <Globe size={14} className={activeTab === 'news' ? "animate-pulse text-cyan-500" : ""} />
              Habari Tanzania ({news.length})
            </button>
            <button
              onClick={() => setActiveTab('announcements')}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'announcements'
                  ? 'border-cyan-600 text-cyan-600 font-extrabold'
                  : 'border-transparent text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <Megaphone size={14} />
              Matangazo ya Lupanulla ({announcements.length})
            </button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-cyan-600">
              <div className="w-8 h-8 border-3 border-current border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-black uppercase tracking-widest animate-pulse">Inapakua Taarifa za Hivi Karibuni...</p>
            </div>
          ) : activeTab === 'news' ? (
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.1 }
                }
              }}
              className="space-y-6"
            >
              {news.length === 0 ? (
                <div className="bg-slate-50 dark:bg-slate-900/40 rounded-3xl p-10 text-center text-xs text-slate-400 font-medium border-2 border-dashed border-slate-200 dark:border-slate-800">
                  Hakuna habari mpya zilizothibitishwa kwa sasa. Tafadhali wasiliana na admin au subiri kidogo.
                </div>
              ) : (
                news.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    id={`news-item-${item.id}`}
                    variants={{
                      hidden: { opacity: 0, y: 15 },
                      visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
                    }}
                    whileHover={{ y: -3, scale: 1.005 }}
                    className="bg-white dark:bg-slate-950 border-2 border-slate-150 dark:border-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group text-left"
                  >
                    <div className="absolute top-0 left-0 w-1.5 h-full bg-cyan-600 group-hover:bg-gradient-to-b group-hover:from-cyan-500 group-hover:to-indigo-600 transition-colors"></div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        <Clock size={12} className="text-cyan-500" />
                        <span>{new Date(item.createdAt).toLocaleDateString('sw-TZ')}</span>
                        <span>•</span>
                        <span>Chanzo: <strong className="text-cyan-600 dark:text-cyan-400">{item.source}</strong></span>
                      </div>
                      <div className="flex items-center gap-2 self-start">
                        {isRecentlyPosted(item.createdAt, idx) && (
                          <NewPostBadge
                            onClick={() => {
                              if (item.url) {
                                window.open(item.url, '_blank', 'noopener,noreferrer');
                              } else {
                                document.getElementById(`news-item-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }
                            }}
                            title={`Habari mpya: ${item.title}`}
                          />
                        )}
                        <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-150 dark:border-indigo-900/30">
                          Habari ya Elimu
                        </span>
                      </div>
                    </div>

                    <h4 className="font-display font-extrabold text-slate-950 dark:text-white text-base sm:text-lg leading-snug group-hover:text-cyan-600 transition-colors">
                      {item.title}
                    </h4>

                    {item.imageUrl && resolveDirectImageUrl(item.imageUrl) && (
                      <div className="mt-3 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 max-h-72">
                        <img
                          src={resolveDirectImageUrl(item.imageUrl)}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full max-h-72 object-cover"
                          onError={(e) => {
                            const wrapper = e.currentTarget.parentElement;
                            if (wrapper) wrapper.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                    
                    <div className="mt-2.5">
                      <RichTextRenderer
                        html={item.contentHtml}
                        json={item.contentJson}
                        fallbackText={item.content}
                      />
                    </div>

                    {item.relevanceExplanation && (
                      <div className="mt-3.5 bg-amber-500/5 border border-amber-500/10 rounded-2xl p-3.5 text-[11px] sm:text-xs text-amber-900 dark:text-amber-300 font-semibold leading-relaxed">
                        <span className="font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider block mb-1">Kwanini hii ni muhimu kwa Lupanulla:</span>
                        {item.relevanceExplanation}
                      </div>
                    )}

                    <div className="flex justify-between items-center mt-4 border-t border-slate-100 dark:border-slate-900 pt-3">
                      {item.url ? (
                        <a 
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-cyan-600 hover:text-cyan-500 flex items-center gap-1"
                        >
                          Soma Chanzo Kamili <ExternalLink size={12} />
                        </a>
                      ) : (
                        <div />
                      )}
                      
                      <div className="flex gap-4 items-center">
                        <button 
                          onClick={() => handleToggleBookmark(item.id, item.title, 'news')}
                          className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                            bookmarkedIds.includes(item.id) ? 'text-amber-500' : 'text-slate-400 hover:text-cyan-500'
                          }`}
                        >
                          <Bookmark size={12} fill={bookmarkedIds.includes(item.id) ? "currentColor" : "none"} />
                          {bookmarkedIds.includes(item.id) ? 'Imehifadhiwa' : 'Hifadhi'}
                        </button>

                        <button 
                          onClick={() => handleShareHeadline(item.title)}
                          className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-cyan-500 flex items-center gap-1 cursor-pointer"
                        >
                          <Share2 size={12} />
                          Sambaza
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}

              {/* Admin-Published Rich Education Articles from CMS */}
              {cmsArticles.map((art, idx) => (
                <motion.article
                  key={art.id}
                  id={`cms-article-${art.id}`}
                  variants={{
                    hidden: { opacity: 0, y: 15 },
                    visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
                  }}
                  className="bg-white dark:bg-slate-950 border-2 border-blue-100 dark:border-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden text-left"
                >
                  <div className="absolute top-0 left-0 w-1.5 h-full bg-[#16803C]"></div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      <Clock size={12} className="text-[#16803C]" />
                      <span>{new Date(art.updatedAt || art.createdAt).toLocaleDateString('sw-TZ')}</span>
                      {art.updatedByName && (
                        <>
                          <span>•</span>
                          <span>Mwandishi: <strong className="text-[#0F3D75]">{art.updatedByName}</strong></span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isRecentlyPosted(art.updatedAt || art.createdAt, idx) && (
                        <NewPostBadge
                          onClick={() => document.getElementById(`cms-article-${art.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                          title={`Makala mapya: ${art.title}`}
                        />
                      )}
                      <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#16803C] border border-emerald-200">
                        {art.category || 'Makala ya Elimu'}
                      </span>
                    </div>
                  </div>
                  <h4 className="font-display font-extrabold text-slate-950 dark:text-white text-base sm:text-xl leading-snug">
                    {art.title}
                  </h4>
                  {art.subtitle && (
                    <p className="text-xs sm:text-sm text-slate-500 font-semibold mt-1">{art.subtitle}</p>
                  )}
                  <div className="mt-3">
                    <RichTextRenderer
                      html={art.contentHtml}
                      json={art.contentJson}
                      fallbackText={art.plainText}
                    />
                  </div>
                </motion.article>
              ))}
            </motion.div>
          ) : (
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.15 }
                }
              }}
              className="space-y-6"
            >
              {announcements.length === 0 ? (
                <div className="bg-slate-50 dark:bg-slate-900/40 rounded-3xl p-10 text-center text-xs text-slate-400 font-medium border-2 border-dashed border-slate-200 dark:border-slate-800">
                  Hakuna matangazo yaliyochapishwa kwa sasa. Tafadhali rudi tena hivi karibuni.
                </div>
              ) : announcements.map((ann, idx) => (
                <motion.div
                  key={ann.id}
                  id={`announcement-${ann.id}`}
                  variants={{
                    hidden: { opacity: 0, y: 15 },
                    visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
                  }}
                  whileHover={{ y: -3, scale: 1.005 }}
                  className="bg-white dark:bg-slate-950 border-2 border-slate-150 dark:border-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group text-left"
                >
                  <div className="absolute top-0 left-0 w-1.5 h-full bg-cyan-600 group-hover:bg-gradient-to-b group-hover:from-cyan-500 group-hover:to-indigo-600 transition-colors"></div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      <Clock size={12} className="text-cyan-500" />
                      <span>{new Date(ann.createdAt).toLocaleDateString('sw-TZ')}</span>
                      <span>•</span>
                      <span>Notisi Muhimu</span>
                    </div>
                    <div className="flex items-center gap-2 self-start">
                      {isRecentlyPosted(ann.createdAt, idx) && (
                        <NewPostBadge
                          onClick={() => document.getElementById(`announcement-${ann.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                          title={`Tangazo jipya: ${ann.title}`}
                        />
                      )}
                      <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                        Imehakikishwa
                      </span>
                    </div>
                  </div>

                  <h4 className="font-display font-extrabold text-slate-950 dark:text-white text-base sm:text-lg leading-snug group-hover:text-cyan-600 transition-colors">
                    {ann.title}
                  </h4>

                  {ann.imageUrl && resolveDirectImageUrl(ann.imageUrl) && (
                    <div className="mt-3 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 max-h-72">
                      <img
                        src={resolveDirectImageUrl(ann.imageUrl)}
                        alt={ann.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full max-h-72 object-cover"
                        onError={(e) => {
                          const wrapper = e.currentTarget.parentElement;
                          if (wrapper) wrapper.style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <div className="mt-2.5">
                    <RichTextRenderer
                      html={ann.descHtml}
                      json={ann.descJson}
                      fallbackText={ann.desc}
                    />
                  </div>

                  <div className="flex justify-end mt-4 border-t border-slate-100 dark:border-slate-900 pt-3 gap-4">
                    <button 
                      onClick={() => handleToggleBookmark(ann.id, ann.title, 'news')}
                      className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                        bookmarkedIds.includes(ann.id) ? 'text-amber-500' : 'text-slate-400 hover:text-cyan-500'
                      }`}
                    >
                      <Bookmark size={12} fill={bookmarkedIds.includes(ann.id) ? "currentColor" : "none"} />
                      {bookmarkedIds.includes(ann.id) ? 'Imehifadhiwa' : 'Hifadhi'}
                    </button>

                    <button 
                      onClick={() => handleShareHeadline(ann.title)}
                      className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-cyan-500 flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 size={12} />
                      Sambaza Habari
                    </button>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {/* 4. Google AdSense Inline Banner - Styled perfectly to fit page rhythm */}
          <div className="pt-4">
            <GoogleAdSenseUnit slot="1377068250" adFormat="auto" />
          </div>

          {/* 5. Lupanulla Affiliation Ambassador Hub */}
          <div className="bg-gradient-to-b from-indigo-950 via-slate-950 to-slate-950 border border-indigo-900/30 rounded-3xl p-6 text-white shadow-lg space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full blur-2xl"></div>
            
            <div className="space-y-2 relative z-10">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-0.5 rounded-full">
                <DollarSign size={10} /> Mpango wa Ubia (Affiliation)
              </span>
              <h3 className="text-lg sm:text-xl font-display font-extrabold uppercase">
                Kuwa Balozi wa Lupanulla &amp; Pata Mapato!
              </h3>
              <p className="text-slate-300 text-xs leading-relaxed font-semibold">
                Sasa unaweza kualika wanafunzi wenzako kujiunga na Lupanulla Premium. Kila mwanafunzi anayejiunga kwa kutumia kiungo (link) chako, utapata <span className="text-cyan-400 font-bold">20% ya kamisheni</span> papo hapo kupitia M-Pesa au Tigopesa!
              </p>
            </div>

            {/* Simulated Live Dashboard for Affiliation tracking */}
            {!ambassadorJoined ? (
              <form onSubmit={handleJoinAmbassador} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h5 className="text-xs font-black text-slate-200 uppercase tracking-wider">
                  Anza Hapa - Jisajili kama Balozi
                </h5>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input 
                    type="text" 
                    value={affAmbassadorName}
                    onChange={(e) => setAffAmbassadorName(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
                    placeholder="INGIZA JINA LAKO LA UBASHIRI (mfano: JUMA8)"
                    className="flex-grow bg-slate-950 border-2 border-slate-800 focus:border-cyan-600 text-xs font-bold text-white rounded-xl px-4 py-3 placeholder:text-slate-600 focus:outline-none uppercase"
                  />
                  <button 
                    type="submit"
                    className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black uppercase tracking-wider px-5 py-3 rounded-xl flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                  >
                    Jiunge Bure &rarr;
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 font-medium leading-normal">
                  *Hakuna ada yoyote ya kujisajili. Unaweza kutoa kipato chako mara tu kitakapofika Tsh 10,000.
                </p>
              </form>
            ) : (
              <div className="space-y-4 animate-fade-in">
                
                {/* Ambassador Stats Panel */}
                <div className="grid grid-cols-3 gap-3.5 bg-slate-900/60 border border-slate-800 p-4 rounded-2xl text-center">
                  <div className="space-y-1">
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Mibofyo (Clicks)</p>
                    <p className="text-lg font-black text-cyan-400">{stats.clicks}</p>
                  </div>
                  <div className="space-y-1 border-x border-slate-800">
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Waliounga (Signups)</p>
                    <p className="text-lg font-black text-emerald-400">{stats.signups}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Kamisheni (Earnings)</p>
                    <p className="text-lg font-black text-amber-400">Tsh {stats.earnings.toLocaleString()}</p>
                  </div>
                </div>

                {/* Tracking Link Box */}
                <div className="bg-slate-950 border-2 border-slate-800 p-3.5 rounded-xl space-y-2">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">
                    Kiungo Chako Maalum cha Kushiriki (Affiliate URL):
                  </p>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      readOnly 
                      value={`https://www.lupanulla.co.tz/ref?code=LUPANULLA_AMB_${affAmbassadorName}`}
                      className="flex-grow bg-slate-900 text-[11px] font-mono font-bold text-slate-300 rounded-lg px-3 focus:outline-none select-all truncate border border-slate-800"
                    />
                    <button 
                      onClick={handleCopyLink}
                      className="bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 px-3.5 py-2 rounded-lg text-xs font-black uppercase tracking-wider shrink-0 flex items-center gap-1 border border-cyan-500/20"
                    >
                      {copiedLink ? <CheckCircle size={14} className="text-cyan-400" /> : 'Nakili'}
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {copiedLink && (
                      <motion.p 
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="text-[10px] text-emerald-400 font-black flex items-center gap-1 uppercase"
                      >
                        <CheckCircle size={10} /> Link imekopowa! Tuma kwa marafiki au weka kwenye status yako!
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex justify-between items-center text-[10px] text-slate-400 border-t border-slate-900 pt-3">
                  <span>Balozi: <strong className="text-indigo-400">@{affAmbassadorName}</strong></span>
                  <span>Takwimu halisi husasishwa unapopata usajili mpya.</span>
                </div>

              </div>
            )}
          </div>

        </div>

        {/* Sidebar Info & Google AdSense columns */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* About Lupanulla Card */}
          <div className="bg-white dark:bg-slate-950 border-2 border-slate-150 dark:border-slate-900 rounded-3xl p-6 shadow-sm space-y-5">
            <h3 className="font-display font-black text-slate-950 dark:text-white text-sm uppercase flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-900">
              <Heart size={16} className="text-red-500 animate-pulse" />
              Lupanulla Foundation
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed font-semibold">
              Lupanulla Elimu Hub ni jukwaa namba moja la kidijitali Tanzania linalounganisha mtaala mzima wa elimu - notisi, mitihani ya NECTA, video za masomo, na msaidizi wa AI (Lupanulla AI) ili kurahisisha na kuboresha ufaulu wa wanafunzi nchini.
            </p>
            
            <div className="space-y-3.5 border-t border-slate-100 dark:border-slate-900 pt-5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2.5">
                <Mail size={16} className="text-cyan-600 shrink-0" />
                <div className="flex flex-col">
                  <a href="mailto:lupanulla.co.tz@hotmail.com" className="hover:text-cyan-600 hover:underline truncate">
                    Msaada: lupanulla.co.tz@hotmail.com
                  </a>
                  <a href="mailto:lupanulla.co.tz@gmail.com" className="hover:text-cyan-600 hover:underline truncate text-[10px] text-slate-400">
                    Admin: lupanulla.co.tz@gmail.com
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone size={16} className="text-cyan-600 shrink-0" />
                <a href={`tel:${PAYMENT_PHONE}`} className="hover:text-cyan-600 hover:underline">
                  {PAYMENT_PHONE}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <MessageCircle size={16} className="text-emerald-500 shrink-0" />
                <a 
                  href={getPaymentWhatsAppUrl()} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1 hover:underline hover:text-emerald-500"
                >
                  WhatsApp: {PAYMENT_PHONE}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <MessageCircle size={16} className="text-emerald-600 shrink-0" />
                <a 
                  href="https://whatsapp.com/channel/0029Vb7zr5U0AgWJSliYQe2Q" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1 hover:underline hover:text-emerald-500"
                >
                  Jiunge na WhatsApp Channel
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin size={16} className="text-cyan-600 shrink-0" />
                <span>Dar es Salaam, Tanzania</span>
              </div>
            </div>
          </div>

          {/* AdSense Square Unit in Sidebar */}
          <div className="space-y-2">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Toleo la Udhamini</h4>
            <GoogleAdSenseUnit slot="1377068250" className="shadow-sm" />
          </div>

          {/* Quick FAQ / Ambassador Info */}
          <div className="bg-slate-100 dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-display font-bold text-xs uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-1">
              <HelpCircle size={14} className="text-indigo-500" /> Maswali na Majibu ya Ubia
            </h4>
            
            <div className="space-y-3 text-[11px] font-semibold text-slate-600 dark:text-slate-400 leading-relaxed">
              <div className="space-y-1">
                <p className="text-slate-900 dark:text-slate-200 font-bold">1. Je, malipo yanafanyikaje?</p>
                <p>Kila mwisho wa wiki, tunakusanya miamala yote iliyotokana na kiungo chako na kukutumia kamisheni yako moja kwa moja kwenye namba yako ya simu.</p>
              </div>
              <div className="space-y-1 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                <p className="text-slate-900 dark:text-slate-200 font-bold">2. Ninaweza kujiunga nikiwa mwanafunzi?</p>
                <p>Ndiyo, balozi zetu wengi ni wanafunzi wanaojipatia pesa ya ziada ya kununua bando na vifaa vya shule.</p>
              </div>
              {cmsFaqs.map((faq, idx) => (
                <div key={faq.id} className="space-y-1 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                  <p className="text-slate-900 dark:text-slate-200 font-bold">
                    {idx + 3}. {faq.title}
                  </p>
                  <RichTextRenderer
                    html={faq.contentHtml}
                    json={faq.contentJson}
                    fallbackText={faq.plainText}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Tall AdSense Skyscraper in Sidebar */}
          <div className="hidden lg:block space-y-2">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Matangazo ya Biashara</h4>
            <GoogleAdSenseUnit slot="1377068250" className="mx-auto" />
          </div>

        </div>

      </div>

    </div>
  );
}
