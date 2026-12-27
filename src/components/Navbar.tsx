import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useSpring } from 'motion/react';
import {
  BookOpen,
  FileText,
  Upload,
  Crown,
  ShieldAlert,
  LogOut,
  LogIn,
  Search,
  Menu,
  X,
  Bot,
  Play,
  Calculator,
  ChevronDown,
  Briefcase,
  Megaphone,
  Trophy,
  Store,
  LayoutDashboard,
  Bell,
  MessageSquare,
  Library,
  Palette,
  Video,
  Award,
  CheckCircle2,
  Globe,
  FileSpreadsheet,
  CalendarClock,
  GraduationCap,
  ArrowRight,
  School,
  ExternalLink,
  BellRing,
  BellOff,
} from 'lucide-react';
import { collection, query, where, limit, onSnapshot } from 'firebase/firestore';
import { UserProfile, AppNotification, AppTheme } from '../types';
import {
  db,
  subscribeNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  fetchDocuments,
} from '../firebase';
import {
  getDeviceNotificationPermission,
  hasSeenNotificationId,
  isDeviceNotificationEnabled,
  markNotificationIdSeen,
  requestDeviceNotificationPermission,
  setDeviceNotificationPreference,
  showDeviceNotification,
  DeviceNotificationPermission,
} from '../utils/deviceNotifications';
import { EDUCATION_CATEGORIES, PortalResource } from '../data/educationPortalData';
import { filterPortalResources } from '../utils/portalSearch';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { getViewHref } from '../utils/seoRoutes';
import Logo from './Logo';
import PWAInstallButton from './PWAInstallButton';

interface NavbarProps {
  activeView: string;
  onNavigate: (view: string, documentId?: string) => void;
  userProfile: UserProfile | null;
  onSignInClick: () => void;
  onSignOut: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  language: 'sw' | 'en';
  onChangeLanguage: (lang: 'sw' | 'en') => void;
}

export default function Navbar({
  activeView,
  onNavigate,
  userProfile,
  onSignInClick,
  onSignOut,
  searchQuery,
  onSearchChange,
  theme,
  onChangeTheme,
  language,
  onChangeLanguage,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [extraToolsOpen, setExtraToolsOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [searchCatalog, setSearchCatalog] = useState<PortalResource[]>([]);
  const [searchCatalogLoaded, setSearchCatalogLoaded] = useState(false);
  const [notifPermission, setNotifPermission] = useState<DeviceNotificationPermission>(() =>
    getDeviceNotificationPermission()
  );
  const [deviceNotifsOn, setDeviceNotifsOn] = useState<boolean>(() => isDeviceNotificationEnabled());
  const [notifStatusMsg, setNotifStatusMsg] = useState<string>('');
  const [publicUpdates, setPublicUpdates] = useState<
    Array<{ id: string; title: string; message: string; link: string }>
  >([]);

  const navRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const userNotifsHydratedRef = useRef<boolean>(false);
  const newsHydratedRef = useRef<boolean>(false);
  const docsHydratedRef = useRef<boolean>(false);
  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (searchModalOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
    if (searchModalOpen && !searchCatalogLoaded) {
      fetchDocuments({ status: 'approved' })
        .then((docs) => {
          setSearchCatalog(docs.map(mapDocumentToPortalResource));
          setSearchCatalogLoaded(true);
        })
        .catch(() => {
          setSearchCatalogLoaded(true);
        });
    }
  }, [searchModalOpen, searchCatalogLoaded]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
        setExtraToolsOpen(false);
        setNotifDropdownOpen(false);
        setThemeDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchModalOpen(false);
        setMobileMenuOpen(false);
        setExtraToolsOpen(false);
        setDropdownOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchModalOpen(true);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    userNotifsHydratedRef.current = false;
    if (!userProfile?.uid) {
      setNotifications([]);
      return;
    }
    const unsubscribe = subscribeNotifications(userProfile.uid, (list) => {
      if (!userNotifsHydratedRef.current) {
        list.forEach((n) => markNotificationIdSeen(`notif-${n.id}`));
        userNotifsHydratedRef.current = true;
      } else {
        list
          .filter((n) => !n.read && !hasSeenNotificationId(`notif-${n.id}`))
          .slice(0, 2)
          .forEach((n) => {
            markNotificationIdSeen(`notif-${n.id}`);
            void showDeviceNotification({
              title: n.title || 'Lupanulla Elimu Hub',
              body: n.message || 'Una arifa mpya kwenye akaunti yako.',
              url: n.link ? getViewHref(n.link) : '/',
              tag: `notif-${n.id}`,
            });
          });
      }
      setNotifications(list);
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [userProfile?.uid]);

  // Live public updates listener (website_news & approved documents) for ALL visitors & devices
  useEffect(() => {
    let latestNews: Array<{ id: string; title: string; message: string; link: string; ts: number }> = [];
    let latestDocs: Array<{ id: string; title: string; message: string; link: string; ts: number }> = [];

    const syncPublicList = () => {
      const merged = [...latestNews, ...latestDocs]
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 6)
        .map(({ id, title, message, link }) => ({ id, title, message, link }));
      setPublicUpdates(merged);
    };

    const unsubNews = onSnapshot(
      query(collection(db, 'website_news'), where('status', '==', 'approved'), limit(10)),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data() as { title?: string; content?: string; createdAt?: number };
            return {
              id: `news-${d.id}`,
              title: data.title || 'Habari Mpya ya Elimu',
              message: (data.content || 'Tangazo jipya limewekwa kwenye Lupanulla Elimu Hub.').slice(0, 120),
              link: 'matangazo',
              ts: Number(data.createdAt || 0),
            };
          })
          .sort((a, b) => b.ts - a.ts)
          .slice(0, 3);

        if (!newsHydratedRef.current) {
          items.forEach((it) => markNotificationIdSeen(it.id));
          newsHydratedRef.current = true;
        } else {
          items
            .filter((it) => !hasSeenNotificationId(it.id))
            .slice(0, 1)
            .forEach((it) => {
              markNotificationIdSeen(it.id);
              void showDeviceNotification({
                title: `Habari Mpya · Lupanulla Elimu Hub`,
                body: it.title,
                url: getViewHref('matangazo'),
                tag: it.id,
              });
            });
        }
        latestNews = items;
        syncPublicList();
      },
      () => {
        // Ignore transient offline/rule errors silently
      }
    );

    const unsubDocs = onSnapshot(
      query(collection(db, 'documents'), where('status', '==', 'approved'), limit(10)),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data() as { title?: string; subject?: string; uploadDate?: number; createdAt?: number };
            return {
              id: `doc-${d.id}`,
              title: data.title || 'Nyaraka Mpya',
              message: data.subject ? `Somo: ${data.subject}` : 'Nyaraka mpya imewekwa kwenye maktaba.',
              link: 'library',
              ts: Number(data.uploadDate || data.createdAt || 0),
            };
          })
          .sort((a, b) => b.ts - a.ts)
          .slice(0, 3);

        if (!docsHydratedRef.current) {
          items.forEach((it) => markNotificationIdSeen(it.id));
          docsHydratedRef.current = true;
        } else {
          items
            .filter((it) => !hasSeenNotificationId(it.id))
            .slice(0, 1)
            .forEach((it) => {
              markNotificationIdSeen(it.id);
              void showDeviceNotification({
                title: `Nyaraka Mpya · Lupanulla Elimu Hub`,
                body: it.title,
                url: getViewHref('library'),
                tag: it.id,
              });
            });
        }
        latestDocs = items;
        syncPublicList();
      },
      () => {
        // Ignore transient offline/rule errors silently
      }
    );

    return () => {
      unsubNews();
      unsubDocs();
    };
  }, []);

  const handleToggleDeviceNotifications = async () => {
    setNotifStatusMsg('');
    const currentPerm = getDeviceNotificationPermission();
    setNotifPermission(currentPerm);

    if (currentPerm === 'unsupported') {
      setNotifStatusMsg('Kivinjari hiki hakiungi mkono arifa za kifaa. Tumia Chrome au weka app.');
      return;
    }

    if (currentPerm === 'denied') {
      setNotifStatusMsg('Arifa zimezuiwa kwenye mipangilio ya kivinjari/simu. Ruhusu kwenye Settings.');
      return;
    }

    if (currentPerm === 'granted' && deviceNotifsOn) {
      setDeviceNotificationPreference(false);
      setDeviceNotifsOn(false);
      setNotifStatusMsg('Arifa za kifaa zimezimwa kwenye kifaa hiki.');
      return;
    }

    const perm = currentPerm === 'granted' ? 'granted' : await requestDeviceNotificationPermission();
    setNotifPermission(perm);

    if (perm === 'granted') {
      setDeviceNotificationPreference(true);
      setDeviceNotifsOn(true);
      setNotifStatusMsg('Arifa zimewashwa! Utapata taarifa kila kunapokuwa na kipya.');
      await showDeviceNotification({
        title: 'Lupanulla Elimu Hub',
        body: 'Hongera! Arifa za kifaa zimewashwa kikamilifu.',
        url: '/',
        tag: 'lupanulla-welcome-alert',
      });
    } else if (perm === 'denied') {
      setDeviceNotifsOn(false);
      setNotifStatusMsg('Ruhusa imekataliwa. Unaweza kuruhusu baadaye kwenye mipangilio ya simu/kivinjari.');
    }
  };

  const handleSendTestNotification = async () => {
    const sent = await showDeviceNotification({
      title: 'Jaribio · Lupanulla Elimu Hub',
      body: 'Arifa zinafanya kazi vizuri kwenye kifaa chako!',
      url: '/matangazo',
      tag: `lupanulla-test-${Date.now()}`,
    });
    setNotifStatusMsg(
      sent
        ? 'Arifa ya majaribio imetumwa kwenye kifaa chako.'
        : 'Washa ruhusa ya arifa kwanza ili ujaribu.'
    );
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNavClick = (view: string, id?: string) => {
    onNavigate(view, id);
    setMobileMenuOpen(false);
    setDropdownOpen(false);
    setExtraToolsOpen(false);
    setNotifDropdownOpen(false);
    setSearchModalOpen(false);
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
    handleNavClick(view, id);
  };

  // Menyu kuu (mstari wa juu — viungo 6 vifupi na wazi)
  const primaryLinks = [
    { id: 'portal', label: 'Mwanzo' },
    { id: 'masomo', label: 'Notisi' },
    { id: 'mitihani', label: 'Mitihani' },
    { id: 'results', label: 'Matokeo' },
    { id: 'matangazo', label: 'Matangazo' },
    { id: 'about', label: 'Kuhusu' },
  ];

  // Mstari wa pili wa ngazi za elimu (bila kurudia viungo vya juu)
  const academicTrackLinks = [
    { id: 'category-primary', label: 'Msingi' },
    { id: 'category-secondary', label: 'Sekondari' },
    { id: 'category-advanced', label: 'Kidato cha 5–6' },
    { id: 'category-universities', label: 'Vyuo Vikuu' },
    { id: 'library', label: 'Maktaba' },
    { id: 'mwalimu-hub', label: 'Kwa Walimu' },
  ];

  // Orodha moja thabiti ya simu kwa watumiaji wote
  const mobileQuickLinks = [
    { id: 'portal', label: 'Mwanzo' },
    { id: 'masomo', label: 'Notisi' },
    { id: 'mitihani', label: 'Mitihani' },
    { id: 'results', label: 'Matokeo' },
    { id: 'matangazo', label: 'Matangazo' },
    { id: 'selections', label: 'Uchaguzi' },
    { id: 'library', label: 'Maktaba' },
    { id: 'videos', label: 'Video' },
    { id: 'mwalimu-hub', label: 'Walimu' },
    { id: 'duka', label: 'Duka' },
    { id: 'scholarships', label: 'Udhamini' },
  ];

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  // Zana na huduma zote zimepangwa kwa makundi (hakuna kilichofutwa)
  const toolsMenuGroups = [
    {
      heading: 'Masomo na Zana',
      items: [
        { id: 'dashboard', label: 'Dashibodi Yangu', icon: LayoutDashboard },
        { id: 'videos', label: 'Video za Masomo', icon: Play },
        { id: 'timetable', label: 'Ratiba ya Kusoma', icon: CalendarClock },
        { id: 'calculator', label: 'Kikokotoo cha GPA na Divisheni', icon: Calculator },
        { id: 'kamusi', label: 'Kamusi ya Elimu', icon: BookOpen },
        { id: 'necta-progress', label: 'Ufuatiliaji wa NECTA', icon: CheckCircle2 },
        { id: 'combinations', label: 'Tahasusi za Kidato cha 5', icon: Award },
        ...(userProfile ? [{ id: 'fisimaji', label: 'Msaidizi wa Masomo (AI)', icon: Bot }] : []),
      ],
    },
    {
      heading: 'Fursa na Matokeo',
      items: [
        { id: 'selections', label: 'Uchaguzi wa Shule na Vyuo', icon: GraduationCap },
        { id: 'scholarships', label: 'Udhamini wa Masomo (240+)', icon: GraduationCap },
        { id: 'ajira', label: 'Nafasi za Kazi na Ualimu', icon: Briefcase },
        { id: 'mikoa', label: 'Orodha ya Ubora wa Shule', icon: Trophy },
        { id: 'resources', label: 'Vyanzo Rasmi vya Nje', icon: School },
      ],
    },
    {
      heading: 'Jamii na Huduma',
      items: [
        { id: 'duka', label: 'Duka la Vitabu', icon: Store },
        { id: 'forum', label: 'Jukwaa la Majadiliano', icon: MessageSquare },
        { id: 'live', label: 'Madarasa ya Moja kwa Moja', icon: Video },
        { id: 'certificates', label: 'Vyeti', icon: Award },
        { id: 'leaderboard', label: 'Orodha ya Wafanya Vizuri', icon: Trophy },
        { id: 'workspace', label: 'Google Workspace', icon: Globe },
        ...(isAdmin ? [{ id: 'upload', label: 'Pakia Nyaraka (Msimamizi)', icon: Upload }] : []),
      ],
    },
  ];

  const liveSearchResults = localSearch.trim()
    ? filterPortalResources(searchCatalog, { query: localSearch }).slice(0, 6)
    : [];

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchChange(localSearch.trim());
    handleNavClick('library');
  };

  return (
    <header ref={navRef} id="app-navbar" className="sticky top-0 z-50 font-sans shadow-sm">
      {/* Row 1: Warm Butter-Ivory Primary Header */}
      <div className="bg-[#FFFDF2] border-b border-[#EFE2A6] text-slate-900">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4 w-full min-w-0">
          {/* Zone 1: Brand Crest + Wordmark */}
          <a
            href={getViewHref('portal')}
            onClick={(e) => handleAnchorClick(e, 'portal')}
            className="flex items-center gap-2 sm:gap-3 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D75] rounded-xl pr-1"
          >
            <Logo size="sm" className="sm:h-11 sm:w-11 shrink-0" />
            <div className="leading-tight min-w-0">
              <span className="font-display font-extrabold text-[13.5px] sm:text-[17px] tracking-tight text-[#0F3D75] whitespace-nowrap block truncate">
                Lupanulla Elimu Hub
              </span>
              <span className="font-hand text-[14px] leading-none font-bold text-[#16803C] hidden sm:block">
                Kitovu cha Elimu Tanzania
              </span>
            </div>
          </a>

          {/* Zone 2: Clean Single-Line Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-3 2xl:gap-5 min-w-0"
          >
            {primaryLinks.map((item) => {
              const isActive = activeView === item.id;
              return (
                <a
                  key={item.id}
                  href={getViewHref(item.id)}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 text-[13px] 2xl:text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#0F3D75]'
                      : 'text-slate-600 hover:text-[#0F3D75]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-[17px] h-[2.5px] bg-[#16803C] rounded-full"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Prominent Search Button, Tools Dropdown, Login & Mobile Menu */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Kitufe cha Kutafuta */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              aria-label="Tafuta rasilimali"
              className="min-h-[36px] sm:min-h-[40px] inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search size={15} className="text-[#0F3D75] shrink-0" />
              <span className="hidden sm:inline">Tafuta</span>
            </button>

            {/* Menyu ya Zana Zilizopangwa (Desktop) */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setExtraToolsOpen(!extraToolsOpen);
                  setDropdownOpen(false);
                  setThemeDropdownOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Zana</span>
                <ChevronDown size={14} className={`transition-transform ${extraToolsOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
              {extraToolsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg py-2.5 z-50 max-h-[75vh] overflow-y-auto origin-top-right divide-y divide-slate-100"
                >
                  {toolsMenuGroups.map((group) => (
                    <div key={group.heading} className="py-1.5 first:pt-0 last:pb-0">
                      <p className="px-4 py-1 text-[11px] font-semibold text-slate-400">
                        {group.heading}
                      </p>
                      {group.items.map((tool) => {
                        const ToolIcon = tool.icon;
                        return (
                          <a
                            key={tool.id}
                            href={getViewHref(tool.id)}
                            onClick={(e) => handleAnchorClick(e, tool.id)}
                            className={`w-full text-left px-4 py-2 text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                              activeView === tool.id
                                ? 'bg-[#EDF4FC] text-[#0F3D75] font-semibold'
                                : 'text-slate-700 hover:bg-slate-50 hover:text-[#0F3D75]'
                            }`}
                          >
                            <ToolIcon size={14} className="text-slate-400 shrink-0" />
                            <span className="truncate">{tool.label}</span>
                          </a>
                        );
                      })}
                    </div>
                  ))}
                </motion.div>
              )}
              </AnimatePresence>
            </div>

            {/* Kibadilishi cha Lugha */}
            <button
              type="button"
              onClick={() => onChangeLanguage(language === 'sw' ? 'en' : 'sw')}
              title={language === 'sw' ? 'Badili kwenda Kiingereza' : 'Switch to Kiswahili'}
              className="hidden sm:inline-flex items-center px-2 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'sw' ? 'SW' : 'EN'}
            </button>

            {/* Mandhari (Theme) */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setThemeDropdownOpen(!themeDropdownOpen);
                  setExtraToolsOpen(false);
                }}
                aria-label="Badili mandhari"
                className="p-2 rounded-lg text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Palette size={16} />
              </button>
              {themeDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                  {[
                    { id: 'theme-tanzania-forest', label: 'Mwanga (Kawaida)' },
                    { id: 'theme-night-mode', label: 'Usiku (Kusoma)' },
                    { id: 'theme-high-contrast', label: 'Utofauti Mkubwa' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onChangeTheme(t.id as AppTheme);
                        setThemeDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs font-medium cursor-pointer ${
                        theme === t.id
                          ? 'bg-[#EDF4FC] text-[#0F3D75] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications (All Visitors & Signed-in Users — Real Device Alerts) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifDropdownOpen(!notifDropdownOpen);
                  setExtraToolsOpen(false);
                  setThemeDropdownOpen(false);
                  setDropdownOpen(false);
                }}
                aria-label="Notifications"
                className="p-1.5 sm:p-2 text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 rounded-lg relative transition-colors cursor-pointer"
              >
                {deviceNotifsOn ? (
                  <BellRing size={17} className="text-[#16803C]" />
                ) : (
                  <Bell size={17} />
                )}
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-[#16803C] text-[10px] font-bold text-white rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              <AnimatePresence>
                {notifDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[68px] sm:top-auto sm:mt-2 w-auto sm:w-80 bg-white border border-slate-200 rounded-xl shadow-xl py-3 z-50 text-slate-800 max-h-[75dvh] sm:max-h-[460px] flex flex-col"
                  >
                    <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-[#0F3D75]">
                        {language === 'sw' ? 'Arifa za Lupanulla Elimu Hub' : 'Notifications'}
                      </h3>
                      {userProfile && unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsAsRead(userProfile.uid, notifications)}
                          className="text-xs font-semibold text-[#16803C] hover:underline cursor-pointer"
                        >
                          Zote zimesomwa
                        </button>
                      )}
                    </div>

                    {/* Device Notification Toggle Box */}
                    <div className="px-4 py-2.5 bg-[#FFFDF7] border-b border-[#EFE2A6] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#0F3D75]">
                            {deviceNotifsOn
                              ? 'Arifa za kifaa: ZIMEWASHWA'
                              : notifPermission === 'denied'
                              ? 'Arifa za kifaa: Zimezuiwa'
                              : 'Pata arifa kwenye kifaa chako'}
                          </p>
                          <p className="text-[10px] text-slate-600 leading-snug">
                            Habari mpya, mitihani, matokeo &amp; nyaraka mara zinapowekwa.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleToggleDeviceNotifications}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            deviceNotifsOn
                              ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                              : 'bg-[#16803C] hover:bg-[#146C33] text-white'
                          }`}
                        >
                          {deviceNotifsOn ? (
                            <span className="inline-flex items-center gap-1">
                              <BellOff size={12} /> Zima
                            </span>
                          ) : (
                            'Washa'
                          )}
                        </button>
                      </div>
                      {deviceNotifsOn && (
                        <button
                          type="button"
                          onClick={handleSendTestNotification}
                          className="text-[10px] font-bold text-[#0F3D75] hover:underline cursor-pointer"
                        >
                          Jaribu arifa kwenye kifaa hiki →
                        </button>
                      )}
                      {notifStatusMsg && (
                        <p className="text-[10px] font-medium text-[#16803C] leading-snug">
                          {notifStatusMsg}
                        </p>
                      )}
                    </div>

                    <div className="overflow-y-auto divide-y divide-slate-100">
                      {userProfile && notifications.length > 0 && (
                        notifications.map((notif) => (
                          <button
                            key={notif.id}
                            type="button"
                            onClick={async () => {
                              await markNotificationAsRead(notif.id);
                              if (notif.link) handleNavClick(notif.link);
                              setNotifDropdownOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                              !notif.read ? 'bg-[#EDF4FC]/60' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-slate-900">{notif.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{notif.message}</p>
                          </button>
                        ))
                      )}
                      {publicUpdates.length > 0 && (
                        <>
                          <div className="px-4 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500">
                            Taarifa za Hivi Punde
                          </div>
                          {publicUpdates.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                handleNavClick(item.link);
                                setNotifDropdownOpen(false);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              <p className="text-xs font-semibold text-slate-900 line-clamp-1">{item.title}</p>
                              <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{item.message}</p>
                            </button>
                          ))}
                        </>
                      )}
                      {(!userProfile || notifications.length === 0) && publicUpdates.length === 0 && (
                        <p className="py-8 text-center text-xs text-slate-500">
                          {language === 'sw' ? 'Hakuna arifa mpya kwa sasa.' : 'No new notifications'}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Direct Admin Button (Signed-in Admins Only) */}
            {userProfile && (userProfile.role === 'admin' || userProfile.role === 'super_admin') && (
              <a
                href={getViewHref('admin')}
                onClick={(e) => handleAnchorClick(e, 'admin')}
                title="Admin Panel"
                aria-label="Admin Panel"
                className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === 'admin'
                    ? 'bg-[#16803C] text-white shadow-xs'
                    : 'bg-[#0F3D75] hover:bg-[#0B2D57] text-white'
                }`}
              >
                <ShieldAlert size={14} className="shrink-0" />
                <span className="hidden sm:inline">Admin</span>
              </a>
            )}

            {/* Kitufe cha Kuingia au Menyu ya Mtumiaji */}
            {userProfile ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 pl-1 pr-1 sm:pl-1.5 sm:pr-3 py-1 rounded-lg border border-slate-200 hover:border-slate-300 bg-white transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-md bg-[#0F3D75] text-white flex items-center justify-center font-bold text-xs uppercase">
                    {userProfile.name.charAt(0)}
                  </div>
                  <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                    {userProfile.name}
                  </span>
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-[11px] text-slate-500">Umeingia kama</p>
                      <p className="text-xs font-bold text-slate-900 truncate">{userProfile.email}</p>
                    </div>
                    <a
                      href={getViewHref('dashboard')}
                      onClick={(e) => handleAnchorClick(e, 'dashboard')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LayoutDashboard size={14} className="text-slate-400" />
                      <span>Dashibodi Yangu</span>
                    </a>
                    {isAdmin && (
                      <a
                        href={getViewHref('upload')}
                        onClick={(e) => handleAnchorClick(e, 'upload')}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Upload size={14} className="text-slate-400" />
                        <span>Pakia Nyaraka</span>
                      </a>
                    )}
                    <a
                      href={getViewHref('premium')}
                      onClick={(e) => handleAnchorClick(e, 'premium')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Crown size={14} className="text-amber-600" />
                      <span>Uanachama wa Premium</span>
                    </a>
                    {(userProfile.role === 'admin' || userProfile.role === 'super_admin') && (
                      <a
                        href={getViewHref('admin')}
                        onClick={(e) => handleAnchorClick(e, 'admin')}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F3D75] hover:bg-[#EDF4FC] flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldAlert size={14} />
                        <span>Jopo la Msimamizi</span>
                      </a>
                    )}
                    <hr className="my-1 border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onSignOut();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Ondoka</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignInClick}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#0F3D75] hover:bg-[#0B2D57] text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogIn size={14} className="shrink-0" />
                <span>Ingia</span>
              </button>
            )}

            {/* Kitufe cha Menyu ya Simu */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Fungua menyu"
              className="xl:hidden p-1.5 sm:p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mstari wa 2B: Menyu Fupi ya Simu (moja thabiti kwa watumiaji wote) */}
      <div className="xl:hidden bg-[#FBF4C8] border-b border-[#EAD98B] text-[#0F294A]">
        <nav
          aria-label="Menyu ya haraka ya simu"
          className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-3.5 overflow-x-auto h-11"
        >
          {mobileQuickLinks.map((item) => {
            const isActive = activeView === item.id;
            return (
              <a
                key={item.id}
                href={getViewHref(item.id)}
                onClick={(e) => handleAnchorClick(e, item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[40px] py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center ${
                  isActive
                    ? 'text-[#0F3D75] font-bold underline underline-offset-4 decoration-[#0F3D75] decoration-2'
                    : 'text-[#1E3A5F] hover:text-[#0F3D75]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href="https://portal.lupanulla.co.tz"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 text-[#0F3D75] hover:underline"
          >
            <span>Mfumo wa Shule</span>
            <ExternalLink size={12} className="shrink-0" />
          </a>
        </nav>
      </div>

      {/* Mstari wa 2: Ngazi za Elimu na Fursa (Desktop) */}
      <div className="hidden xl:block bg-[#FBF4C8] border-b border-[#EAD98B] text-[#0F294A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-6">
          <nav aria-label="Ngazi za elimu" className="flex items-center gap-6">
            {academicTrackLinks.map((item) => {
              const isActive = activeView === item.id;
              return (
                <a
                  key={item.id}
                  href={getViewHref(item.id)}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                    isActive
                      ? 'text-[#0F3D75] font-bold underline underline-offset-4 decoration-[#0F3D75] decoration-2'
                      : 'text-[#1E3A5F] hover:text-[#0F3D75]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-5 text-xs font-semibold text-[#1E3A5F] shrink-0">
            <a
              href={getViewHref('selections')}
              onClick={(e) => handleAnchorClick(e, 'selections')}
              className={`hover:text-[#0F3D75] transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'selections' ? 'text-[#0F3D75] underline underline-offset-4 decoration-2' : ''
              }`}
            >
              Uchaguzi
            </a>
            <a
              href={getViewHref('scholarships')}
              onClick={(e) => handleAnchorClick(e, 'scholarships')}
              className={`hover:text-[#0F3D75] transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'scholarships' ? 'text-[#0F3D75] underline underline-offset-4 decoration-2' : ''
              }`}
            >
              Udhamini (240+)
            </a>
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0F3D75] hover:underline font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Mfumo wa Shule</span>
              <ExternalLink size={12} className="shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* Mstari mwembamba wa maendeleo ya kusoma */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: scrollScaleX }}
        className="h-[3px] w-full bg-gradient-to-r from-[#0F3D75] via-[#1B5EA6] to-[#D4A017] origin-left pointer-events-none"
      />

      {/* Global Search Modal */}
      <AnimatePresence>
        {searchModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-start justify-center pt-16 sm:pt-24 px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchModalOpen(false)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="relative w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-10"
            >
              <form onSubmit={handleGlobalSearchSubmit} className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
                <Search size={18} className="text-[#0F3D75] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Tafuta darasa, kidato, somo, shule, mwaka au aina ya nyaraka..."
                  className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                />
                {localSearch && (
                  <button
                    type="button"
                    onClick={() => setLocalSearch('')}
                    className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Tafuta Maktabani
                </button>
              </form>

              <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
                {localSearch.trim() ? (
                  liveSearchResults.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 px-2">
                        Matokeo yaliyopatikana ({liveSearchResults.length})
                      </p>
                      {liveSearchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            onSearchChange(res.title);
                            handleNavClick('library');
                          }}
                          className="w-full text-left p-3 rounded-xl hover:bg-[#F6F8FA] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{res.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {res.subject} · {res.classOrForm} · {res.year} · {res.resourceType}
                            </p>
                          </div>
                          <ArrowRight size={15} className="text-[#0F3D75] shrink-0" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 text-center py-6">
                      Hakuna kilichopatikana moja kwa moja kwa &ldquo;{localSearch}&rdquo;. Bonyeza Tafuta Maktabani kuangalia nyaraka zote.
                    </p>
                  )
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500 px-1">Chagua Ngazi ya Elimu</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EDUCATION_CATEGORIES.map((cat) => {
                        const targetView = `category-${cat.slug}`;
                        return (
                          <a
                            key={cat.slug}
                            href={getViewHref(targetView)}
                            onClick={(e) => handleAnchorClick(e, targetView)}
                            className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-[#0F3D75] hover:bg-[#EDF4FC]/40 transition-colors cursor-pointer block"
                          >
                            <p className="text-xs font-semibold text-slate-900">{cat.swahiliTitle}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{cat.title}</p>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[100] xl:hidden"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed top-0 right-0 bottom-0 w-[86%] max-w-sm bg-white shadow-2xl z-[101] flex flex-col xl:hidden text-slate-900"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <Logo size="md" />
                  <div>
                    <span className="font-display font-extrabold text-base text-[#0F3D75] block leading-tight">
                      Lupanulla Elimu
                    </span>
                    <span className="font-hand text-sm font-bold text-[#16803C] block leading-none">
                      Kitovu cha Elimu
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                {/* Menyu Kuu */}
                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">Menyu Kuu</p>
                  {primaryLinks.map((item) => (
                    <a
                      key={item.id}
                      href={getViewHref(item.id)}
                      onClick={(e) => handleAnchorClick(e, item.id)}
                      className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                        activeView === item.id
                          ? 'bg-[#EDF4FC] text-[#0F3D75]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </a>
                  ))}
                  <a
                    href="https://portal.lupanulla.co.tz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F3D75] hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span>Mfumo wa Shule</span>
                    <ExternalLink size={15} className="shrink-0" />
                  </a>
                </div>

                {/* Ngazi za Elimu */}
                <div className="space-y-1 pt-3 border-t border-slate-100">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">Ngazi za Elimu</p>
                  {academicTrackLinks.map((item) => (
                    <a
                      key={item.id}
                      href={getViewHref(item.id)}
                      onClick={(e) => handleAnchorClick(e, item.id)}
                      className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        activeView === item.id
                          ? 'bg-[#EDF4FC] text-[#0F3D75] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>

                {/* Zana na Huduma zote kwa makundi */}
                {toolsMenuGroups.map((group) => (
                  <div key={group.heading} className="space-y-1 pt-3 border-t border-slate-100">
                    <p className="px-3 text-[11px] font-semibold text-slate-400">{group.heading}</p>
                    {group.items.map((tool) => {
                      const ToolIcon = tool.icon;
                      return (
                        <a
                          key={tool.id}
                          href={getViewHref(tool.id)}
                          onClick={(e) => handleAnchorClick(e, tool.id)}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                        >
                          <ToolIcon size={15} className="text-slate-400 shrink-0" />
                          <span>{tool.label}</span>
                        </a>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-slate-200 bg-[#F6F8FA] space-y-2.5">
                {/* Mobile & Tablet Device Alerts + PWA Install */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleDeviceNotifications}
                    className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      deviceNotifsOn
                        ? 'bg-[#ECFDF3] border border-[#16803C]/30 text-[#16803C]'
                        : 'bg-[#0F3D75] hover:bg-[#0B2D57] text-white'
                    }`}
                  >
                    {deviceNotifsOn ? <BellRing size={14} /> : <Bell size={14} />}
                    <span>{deviceNotifsOn ? 'Arifa Zimewashwa' : 'Washa Arifa'}</span>
                  </button>
                  <PWAInstallButton
                    compact
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#16803C]/30 bg-white hover:bg-[#ECFDF3] text-[#16803C] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  />
                </div>
                {/* Mobile & Tablet Language + Theme Controls */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeLanguage(language === 'sw' ? 'en' : 'sw')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#0F3D75] cursor-pointer"
                  >
                    Lugha: {language === 'sw' ? 'Kiswahili' : 'English'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeTheme(
                        theme === 'theme-tanzania-forest'
                          ? 'theme-night-mode'
                          : theme === 'theme-night-mode'
                          ? 'theme-high-contrast'
                          : 'theme-tanzania-forest'
                      )
                    }
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#0F3D75] cursor-pointer truncate"
                  >
                    Mandhari: {theme === 'theme-night-mode' ? 'Usiku' : theme === 'theme-high-contrast' ? 'Contrast' : 'Kawaida'}
                  </button>
                </div>
                {userProfile ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs px-1">
                      <span className="font-semibold text-slate-900 truncate">{userProfile.name}</span>
                      {(userProfile.role === 'admin' || userProfile.role === 'super_admin') && (
                        <a
                          href={getViewHref('admin')}
                          onClick={(e) => handleAnchorClick(e, 'admin')}
                          className="text-[#0F3D75] font-semibold hover:underline cursor-pointer"
                        >
                          Msimamizi
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full py-2.5 rounded-lg border border-red-200 bg-white text-red-600 text-xs font-semibold cursor-pointer"
                    >
                      Ondoka
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignInClick();
                    }}
                    className="w-full py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold cursor-pointer"
                  >
                    Ingia / Fungua Akaunti
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
