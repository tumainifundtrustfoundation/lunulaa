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
import { UserProfile, AppNotification, AppTheme } from '../types';
import {
  subscribeNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  fetchDocuments,
  fetchWebsiteNews,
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
  const isSw = language === 'sw';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [extraToolsOpen, setExtraToolsOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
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
  const publicUpdatesLoadedRef = useRef<boolean>(false);
  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 12;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  // Load public updates (website_news & approved documents) on demand when the dropdown opens
  // to avoid opening eager unauthenticated Watch streams on every initial page load.
  useEffect(() => {
    if (!notifDropdownOpen || publicUpdatesLoadedRef.current) {
      return;
    }
    let active = true;

    Promise.all([
      fetchWebsiteNews({ status: 'approved' }).catch(() => []),
      fetchDocuments({ status: 'approved' }).catch(() => []),
    ]).then(([newsList, docsList]) => {
      if (!active) return;
      publicUpdatesLoadedRef.current = true;

      const newsItems = newsList
        .slice(0, 3)
        .map((n) => ({
          id: `news-${n.id}`,
          title: n.title || 'Habari Mpya ya Elimu',
          message: (n.content || 'Tangazo jipya limewekwa kwenye Lupanulla Elimu Hub.').slice(0, 120),
          link: 'matangazo',
          ts: Number(n.createdAt || 0),
        }));

      const docItems = docsList
        .slice(0, 10)
        .map((d) => ({
          id: `doc-${d.id}`,
          title: d.title || 'Nyaraka Mpya',
          message: d.subject ? `Somo: ${d.subject}` : 'Nyaraka mpya imewekwa kwenye maktaba.',
          link: 'library',
          ts: Number((d as { uploadDate?: number; createdAt?: number }).uploadDate || d.createdAt || 0),
        }))
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 3);

      const merged = [...newsItems, ...docItems]
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 6)
        .map(({ id, title, message, link }) => ({ id, title, message, link }));

      setPublicUpdates(merged);
    });

    return () => {
      active = false;
    };
  }, [notifDropdownOpen]);

  const handleToggleDeviceNotifications = async () => {
    setNotifStatusMsg('');
    const currentPerm = getDeviceNotificationPermission();
    setNotifPermission(currentPerm);

    if (currentPerm === 'unsupported') {
      setNotifStatusMsg(
        isSw
          ? 'Kivinjari hiki hakiungi mkono arifa za kifaa. Tumia Chrome au weka app.'
          : 'This browser does not support device notifications. Use Chrome or install the app.'
      );
      return;
    }

    if (currentPerm === 'denied') {
      setNotifStatusMsg(
        isSw
          ? 'Arifa zimezuiwa kwenye mipangilio ya kivinjari/simu. Ruhusu kwenye Settings.'
          : 'Notifications are blocked in your browser/device settings. Enable them in Settings.'
      );
      return;
    }

    if (currentPerm === 'granted' && deviceNotifsOn) {
      setDeviceNotificationPreference(false);
      setDeviceNotifsOn(false);
      setNotifStatusMsg(
        isSw
          ? 'Arifa za kifaa zimezimwa kwenye kifaa hiki.'
          : 'Device notifications are turned off on this device.'
      );
      return;
    }

    const perm = currentPerm === 'granted' ? 'granted' : await requestDeviceNotificationPermission();
    setNotifPermission(perm);

    if (perm === 'granted') {
      setDeviceNotificationPreference(true);
      setDeviceNotifsOn(true);
      setNotifStatusMsg(
        isSw
          ? 'Arifa zimewashwa! Utapata taarifa kila kunapokuwa na kipya.'
          : 'Notifications enabled! You will be alerted whenever new updates arrive.'
      );
      await showDeviceNotification({
        title: 'Lupanulla Elimu Hub',
        body: isSw
          ? 'Hongera! Arifa za kifaa zimewashwa kikamilifu.'
          : 'Great! Device notifications are now enabled.',
        url: '/',
        tag: 'lupanulla-welcome-alert',
      });
    } else if (perm === 'denied') {
      setDeviceNotifsOn(false);
      setNotifStatusMsg(
        isSw
          ? 'Ruhusa imekataliwa. Unaweza kuruhusu baadaye kwenye mipangilio ya simu/kivinjari.'
          : 'Permission denied. You can allow notifications later in your browser/device settings.'
      );
    }
  };

  const handleSendTestNotification = async () => {
    const sent = await showDeviceNotification({
      title: isSw ? 'Jaribio · Lupanulla Elimu Hub' : 'Test · Lupanulla Elimu Hub',
      body: isSw
        ? 'Arifa zinafanya kazi vizuri kwenye kifaa chako!'
        : 'Notifications are working properly on your device!',
      url: '/matangazo',
      tag: `lupanulla-test-${Date.now()}`,
    });
    setNotifStatusMsg(
      sent
        ? isSw
          ? 'Arifa ya majaribio imetumwa kwenye kifaa chako.'
          : 'A test notification was sent to your device.'
        : isSw
          ? 'Washa ruhusa ya arifa kwanza ili ujaribu.'
          : 'Enable notification permission first to test.'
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
    { id: 'portal', label: isSw ? 'Mwanzo' : 'Home' },
    { id: 'masomo', label: isSw ? 'Notisi' : 'Notes' },
    { id: 'mitihani', label: isSw ? 'Mitihani' : 'Exams' },
    { id: 'results', label: isSw ? 'Matokeo' : 'Results' },
    { id: 'matangazo', label: isSw ? 'Matangazo' : 'News' },
    { id: 'about', label: isSw ? 'Kuhusu' : 'About' },
  ];

  // Mstari wa pili wa ngazi za elimu (bila kurudia viungo vya juu)
  const academicTrackLinks = [
    { id: 'category-primary', label: isSw ? 'Msingi' : 'Primary' },
    { id: 'category-secondary', label: isSw ? 'Sekondari' : 'Secondary' },
    { id: 'category-advanced', label: isSw ? 'Kidato cha 5–6' : 'Form 5–6' },
    { id: 'category-universities', label: isSw ? 'Vyuo Vikuu' : 'Universities' },
    { id: 'library', label: isSw ? 'Maktaba' : 'Library' },
    { id: 'mwalimu-hub', label: isSw ? 'Kwa Walimu' : 'Teachers' },
  ];

  // Orodha moja thabiti ya simu kwa watumiaji wote
  const mobileQuickLinks = [
    { id: 'portal', label: isSw ? 'Mwanzo' : 'Home' },
    { id: 'masomo', label: isSw ? 'Notisi' : 'Notes' },
    { id: 'mitihani', label: isSw ? 'Mitihani' : 'Exams' },
    { id: 'results', label: isSw ? 'Matokeo' : 'Results' },
    { id: 'matangazo', label: isSw ? 'Matangazo' : 'News' },
    { id: 'selections', label: isSw ? 'Uchaguzi' : 'Selections' },
    { id: 'library', label: isSw ? 'Maktaba' : 'Library' },
    { id: 'videos', label: isSw ? 'Video' : 'Videos' },
    { id: 'mwalimu-hub', label: isSw ? 'Walimu' : 'Teachers' },
    { id: 'duka', label: isSw ? 'Duka' : 'Bookshop' },
    { id: 'scholarships', label: isSw ? 'Udhamini' : 'Scholarships' },
  ];

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  // Zana na huduma zote zimepangwa kwa makundi (hakuna kilichofutwa)
  const toolsMenuGroups = [
    {
      heading: isSw ? 'Masomo na Zana' : 'Study & Tools',
      items: [
        { id: 'dashboard', label: isSw ? 'Dashibodi Yangu' : 'My Dashboard', icon: LayoutDashboard },
        { id: 'videos', label: isSw ? 'Video za Masomo' : 'Video Lessons', icon: Play },
        { id: 'timetable', label: isSw ? 'Ratiba ya Kusoma' : 'Study Timetable', icon: CalendarClock },
        { id: 'calculator', label: isSw ? 'Kikokotoo cha GPA na Divisheni' : 'GPA & Division Calculator', icon: Calculator },
        { id: 'kamusi', label: isSw ? 'Kamusi ya Elimu' : 'Education Dictionary', icon: BookOpen },
        { id: 'necta-progress', label: isSw ? 'Ufuatiliaji wa NECTA' : 'NECTA Progress Tracker', icon: CheckCircle2 },
        { id: 'combinations', label: isSw ? 'Tahasusi za Kidato cha 5' : 'Form Five Combinations', icon: Award },
        ...(userProfile ? [{ id: 'fisimaji', label: isSw ? 'Msaidizi wa Masomo (AI)' : 'Study Assistant (AI)', icon: Bot }] : []),
      ],
    },
    {
      heading: isSw ? 'Fursa na Matokeo' : 'Opportunities & Results',
      items: [
        { id: 'selections', label: isSw ? 'Uchaguzi wa Shule na Vyuo' : 'School & College Selections', icon: GraduationCap },
        { id: 'scholarships', label: isSw ? 'Udhamini wa Masomo (240+)' : 'Scholarships (240+)', icon: GraduationCap },
        { id: 'ajira', label: isSw ? 'Nafasi za Kazi na Ualimu' : 'Jobs & Teaching Careers', icon: Briefcase },
        { id: 'mikoa', label: isSw ? 'Orodha ya Ubora wa Shule' : 'School Rankings', icon: Trophy },
        { id: 'resources', label: isSw ? 'Vyanzo Rasmi vya Nje' : 'Official External Sources', icon: School },
      ],
    },
    {
      heading: isSw ? 'Jamii na Huduma' : 'Community & Services',
      items: [
        { id: 'duka', label: isSw ? 'Duka la Vitabu' : 'Bookshop', icon: Store },
        { id: 'forum', label: isSw ? 'Jukwaa la Majadiliano' : 'Discussion Forum', icon: MessageSquare },
        { id: 'live', label: isSw ? 'Madarasa ya Moja kwa Moja' : 'Live Classes', icon: Video },
        { id: 'certificates', label: isSw ? 'Vyeti' : 'Certificates', icon: Award },
        { id: 'leaderboard', label: isSw ? 'Orodha ya Wafanya Vizuri' : 'Leaderboard', icon: Trophy },
        { id: 'workspace', label: 'Google Workspace', icon: Globe },
        ...(isAdmin ? [{ id: 'upload', label: isSw ? 'Pakia Nyaraka (Msimamizi)' : 'Upload Document (Admin)', icon: Upload }] : []),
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
    <header
      ref={navRef}
      id="app-navbar"
      className={`sticky top-0 z-50 font-sans ${isScrolled ? 'navbar-scrolled' : 'shadow-sm'}`}
    >
      {/* Row 1: Warm Butter-Ivory Primary Header */}
      <div className="navbar-primary-bar bg-[#FFFDF2] border-b border-[#EFE2A6] text-slate-900">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4 w-full min-w-0">
          {/* Zone 1: Brand Crest + Wordmark */}
          <a
            href={getViewHref('portal')}
            onClick={(e) => handleAnchorClick(e, 'portal')}
            className="flex items-center gap-3 sm:gap-3.5 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D75] rounded-xl pl-1.5 pr-1"
          >
            <Logo size="sm" className="sm:h-11 sm:w-11 shrink-0" />
            <div className="leading-snug min-w-0">
              <span className="font-display font-extrabold text-[13.5px] sm:text-[17px] tracking-tight text-[#0F3D75] whitespace-nowrap block truncate">
                Lupanulla Elimu Hub
              </span>
              <span className="font-display text-[12px] leading-snug font-semibold italic text-[#16803C] hidden sm:block">
                {isSw ? 'Kitovu cha Elimu Tanzania' : 'Tanzania Education Hub'}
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
                  className={`nav-link-underline relative py-2 text-[13px] 2xl:text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
              aria-label={isSw ? 'Tafuta rasilimali' : 'Search resources'}
              className="btn-press min-h-[36px] sm:min-h-[40px] inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search size={15} className="text-[#0F3D75] shrink-0" />
              <span className="hidden sm:inline">{isSw ? 'Tafuta' : 'Search'}</span>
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
                <span>{isSw ? 'Zana' : 'Tools'}</span>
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
                      <p className="px-4 py-1 text-xs font-semibold text-slate-400">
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

            {/* Kibadilishi cha Lugha (SW / EN) */}
            <button
              type="button"
              onClick={() => onChangeLanguage(isSw ? 'en' : 'sw')}
              aria-label={isSw ? 'Badili kwenda Kiingereza' : 'Switch to Kiswahili'}
              title={isSw ? 'Badili kwenda Kiingereza (English)' : 'Switch to Kiswahili'}
              className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[40px] px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg border border-[#EAD98B] bg-white hover:border-[#0F3D75] hover:bg-[#EDF4FC]/40 text-xs font-bold text-[#0F3D75] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe size={13} className="shrink-0 hidden sm:inline" />
              <span>{isSw ? 'SW' : 'EN'}</span>
            </button>

            {/* Mandhari (Theme) */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setThemeDropdownOpen(!themeDropdownOpen);
                  setExtraToolsOpen(false);
                }}
                aria-label={isSw ? 'Badili mandhari' : 'Change theme'}
                className="p-2 rounded-lg text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Palette size={16} />
              </button>
              <AnimatePresence>
              {themeDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50 origin-top-right"
                >
                  {[
                    { id: 'theme-tanzania-forest', label: isSw ? 'Mwanga (Kawaida)' : 'Light (Default)' },
                    { id: 'theme-night-mode', label: isSw ? 'Usiku (Kusoma)' : 'Night (Reading)' },
                    { id: 'theme-high-contrast', label: isSw ? 'Utofauti Mkubwa' : 'High Contrast' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onChangeTheme(t.id as AppTheme);
                        setThemeDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        theme === t.id
                          ? 'bg-[#EDF4FC] text-[#0F3D75] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </motion.div>
              )}
              </AnimatePresence>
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
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-[#16803C] text-xs font-bold text-white rounded-full flex items-center justify-center">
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
                          {isSw ? 'Zote zimesomwa' : 'Mark all read'}
                        </button>
                      )}
                    </div>

                    {/* Device Notification Toggle Box */}
                    <div className="px-4 py-2.5 bg-[#FFFDF7] border-b border-[#EFE2A6] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F3D75]">
                            {deviceNotifsOn
                              ? isSw
                                ? 'Arifa za kifaa: ZIMEWASHWA'
                                : 'Device alerts: ON'
                              : notifPermission === 'denied'
                                ? isSw
                                  ? 'Arifa za kifaa: Zimezuiwa'
                                  : 'Device alerts: Blocked'
                                : isSw
                                  ? 'Pata arifa kwenye kifaa chako'
                                  : 'Get alerts on your device'}
                          </p>
                          <p className="text-xs text-slate-600 leading-snug">
                            {isSw
                              ? 'Habari mpya, mitihani, matokeo & nyaraka mara zinapowekwa.'
                              : 'Latest news, exams, results & resources as soon as they are posted.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleToggleDeviceNotifications}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            deviceNotifsOn
                              ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                              : 'bg-[#16803C] hover:bg-[#146C33] text-white'
                          }`}
                        >
                          {deviceNotifsOn ? (
                            <span className="inline-flex items-center gap-1">
                              <BellOff size={12} /> {isSw ? 'Zima' : 'Turn off'}
                            </span>
                          ) : (
                            isSw ? 'Washa' : 'Enable'
                          )}
                        </button>
                      </div>
                      {deviceNotifsOn && (
                        <button
                          type="button"
                          onClick={handleSendTestNotification}
                          className="text-xs font-bold text-[#0F3D75] hover:underline cursor-pointer"
                        >
                          {isSw ? 'Jaribu arifa kwenye kifaa hiki →' : 'Send test alert to this device →'}
                        </button>
                      )}
                      {notifStatusMsg && (
                        <p className="text-xs font-medium text-[#16803C] leading-snug">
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
                          <div className="px-4 py-1.5 bg-slate-50 text-xs font-bold text-slate-500">
                            {isSw ? 'Taarifa za Hivi Punde' : 'Latest Updates'}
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
                              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{item.message}</p>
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

                <AnimatePresence>
                {dropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-2 z-50 origin-top-right"
                  >
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-500">{isSw ? 'Umeingia kama' : 'Signed in as'}</p>
                      <p className="text-xs font-bold text-slate-900 truncate">{userProfile.email}</p>
                    </div>
                    <a
                      href={getViewHref('dashboard')}
                      onClick={(e) => handleAnchorClick(e, 'dashboard')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LayoutDashboard size={14} className="text-slate-400" />
                      <span>{isSw ? 'Dashibodi Yangu' : 'My Dashboard'}</span>
                    </a>
                    {isAdmin && (
                      <a
                        href={getViewHref('upload')}
                        onClick={(e) => handleAnchorClick(e, 'upload')}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Upload size={14} className="text-slate-400" />
                        <span>{isSw ? 'Pakia Nyaraka' : 'Upload Document'}</span>
                      </a>
                    )}
                    <a
                      href={getViewHref('premium')}
                      onClick={(e) => handleAnchorClick(e, 'premium')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Crown size={14} className="text-amber-600" />
                      <span>{isSw ? 'Uanachama wa Premium' : 'Premium Membership'}</span>
                    </a>
                    {(userProfile.role === 'admin' || userProfile.role === 'super_admin') && (
                      <a
                        href={getViewHref('admin')}
                        onClick={(e) => handleAnchorClick(e, 'admin')}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F3D75] hover:bg-[#EDF4FC] flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldAlert size={14} />
                        <span>{isSw ? 'Jopo la Msimamizi' : 'Admin Panel'}</span>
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
                      <span>{isSw ? 'Ondoka' : 'Sign Out'}</span>
                    </button>
                  </motion.div>
                )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignInClick}
                className="btn-press inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#0F3D75] hover:bg-[#0B2D57] text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogIn size={14} className="shrink-0" />
                <span>{isSw ? 'Ingia' : 'Sign In'}</span>
              </button>
            )}

            {/* Kitufe cha Menyu ya Simu */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={isSw ? 'Fungua menyu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="btn-press xl:hidden p-1.5 sm:p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <motion.span
                key={mobileMenuOpen ? 'close' : 'open'}
                initial={{ opacity: 0, rotate: mobileMenuOpen ? -45 : 45, scale: 0.85 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-center justify-center"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </motion.span>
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
                className={`nav-link-underline min-h-[40px] py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center ${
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
            <span>{isSw ? 'Mfumo wa Shule' : 'School Portal'}</span>
            <ExternalLink size={12} className="shrink-0" />
          </a>
        </nav>
      </div>

      {/* Mstari wa 2: Ngazi za Elimu na Fursa (Desktop) */}
      <div className="hidden xl:block bg-[#FBF4C8] border-b border-[#EAD98B] text-[#0F294A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-6">
          <nav aria-label={isSw ? 'Ngazi za elimu' : 'Education levels'} className="flex items-center gap-6">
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
              {isSw ? 'Uchaguzi' : 'Selections'}
            </a>
            <a
              href={getViewHref('scholarships')}
              onClick={(e) => handleAnchorClick(e, 'scholarships')}
              className={`hover:text-[#0F3D75] transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'scholarships' ? 'text-[#0F3D75] underline underline-offset-4 decoration-2' : ''
              }`}
            >
              {isSw ? 'Udhamini (240+)' : 'Scholarships (240+)'}
            </a>
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0F3D75] hover:underline font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{isSw ? 'Mfumo wa Shule' : 'School Portal'}</span>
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
                  placeholder={
                    isSw
                      ? 'Tafuta darasa, kidato, somo, shule, mwaka au aina ya nyaraka...'
                      : 'Search class, form, subject, school, year or resource type...'
                  }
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
                  {isSw ? 'Tafuta Maktabani' : 'Search Library'}
                </button>
              </form>

              <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
                {localSearch.trim() ? (
                  liveSearchResults.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 px-2">
                        {isSw
                          ? `Matokeo yaliyopatikana (${liveSearchResults.length})`
                          : `Results found (${liveSearchResults.length})`}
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
                      {isSw
                        ? `Hakuna kilichopatikana moja kwa moja kwa "${localSearch}". Bonyeza Tafuta Maktabani kuangalia nyaraka zote.`
                        : `No instant matches for "${localSearch}". Click Search Library to browse all documents.`}
                    </p>
                  )
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500 px-1">
                      {isSw ? 'Chagua Ngazi ya Elimu' : 'Choose Education Level'}
                    </p>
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
                            <p className="text-xs font-semibold text-slate-900">
                              {isSw ? cat.swahiliTitle : cat.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {isSw ? cat.title : cat.swahiliTitle}
                            </p>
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
                    <span className="font-display font-extrabold text-base text-[#0F3D75] block leading-snug">
                      Lupanulla Elimu
                    </span>
                    <span className="font-display text-xs font-semibold italic text-[#16803C] block leading-snug">
                      {isSw ? 'Kitovu cha Elimu' : 'Education Hub'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={isSw ? 'Funga menyu' : 'Close menu'}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                {/* Menyu Kuu */}
                <div className="space-y-1">
                  <p className="px-3 text-xs font-semibold text-slate-400">
                    {isSw ? 'Menyu Kuu' : 'Main Menu'}
                  </p>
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
                    <span>{isSw ? 'Mfumo wa Shule' : 'School Portal'}</span>
                    <ExternalLink size={15} className="shrink-0" />
                  </a>
                </div>

                {/* Ngazi za Elimu */}
                <div className="space-y-1 pt-3 border-t border-slate-100">
                  <p className="px-3 text-xs font-semibold text-slate-400">
                    {isSw ? 'Ngazi za Elimu' : 'Education Levels'}
                  </p>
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
                    <p className="px-3 text-xs font-semibold text-slate-400">{group.heading}</p>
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
                    <span>
                      {deviceNotifsOn
                        ? isSw
                          ? 'Arifa Zimewashwa'
                          : 'Alerts Enabled'
                        : isSw
                          ? 'Washa Arifa'
                          : 'Enable Alerts'}
                    </span>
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
                    onClick={() => onChangeLanguage(isSw ? 'en' : 'sw')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#0F3D75] cursor-pointer"
                  >
                    {isSw ? 'Lugha: Kiswahili' : 'Language: English'}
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
                    {isSw ? 'Mandhari' : 'Theme'}:{' '}
                    {theme === 'theme-night-mode'
                      ? isSw ? 'Usiku' : 'Night'
                      : theme === 'theme-high-contrast'
                        ? isSw ? 'Utofauti' : 'Contrast'
                        : isSw ? 'Kawaida' : 'Light'}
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
                          {isSw ? 'Msimamizi' : 'Admin'}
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
                      {isSw ? 'Ondoka' : 'Sign Out'}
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
                    {isSw ? 'Ingia / Fungua Akaunti' : 'Sign In / Create Account'}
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
