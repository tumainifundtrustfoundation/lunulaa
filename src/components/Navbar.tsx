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

  // Top primary navigation bar items (Row 1 — clean single-line text links)
  const primaryLinks = [
    { id: 'portal', label: 'Home' },
    { id: 'masomo', label: 'Notisi' },
    { id: 'mitihani', label: 'Past Papers' },
    { id: 'results', label: 'Results' },
    { id: 'selections', label: 'Selections' },
    { id: 'matangazo', label: 'Education News' },
    { id: 'about', label: 'About Us' },
  ];

  // Academic level & resource bar items (Row 2 — Deep Professional Blue institutional bar)
  const academicTrackLinks = [
    { id: 'category-primary', label: 'Primary Education' },
    { id: 'category-secondary', label: 'Secondary Education' },
    { id: 'category-advanced', label: 'Advanced Education' },
    { id: 'category-universities', label: 'University & Colleges' },
    { id: 'library', label: 'Books & Downloads' },
    { id: 'mwalimu-hub', label: "Teachers' Resources" },
  ];

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  // Student & Community tools (preserving 100% of existing working views)
  const toolsMenuItems = [
    { id: 'timetable', label: 'Study Timetable Generator', icon: CalendarClock },
    { id: 'calculator', label: 'GPA & Division Calculator', icon: Calculator },
    ...(userProfile ? [{ id: 'fisimaji', label: 'Educational AI Tutor', icon: Bot }] : []),
    { id: 'videos', label: 'Video Lessons', icon: Play },
    { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
    { id: 'necta-progress', label: 'NECTA Progress Tracker', icon: CheckCircle2 },
    { id: 'combinations', label: 'A-Level Combinations', icon: Award },
    { id: 'duka', label: 'Bookstore (Duka)', icon: Store },
    { id: 'kamusi', label: 'Education Dictionary (Kamusi)', icon: BookOpen },
    { id: 'mikoa', label: 'School Rankings (Mikoa)', icon: Trophy },
    { id: 'ajira', label: 'Teaching Opportunities', icon: Briefcase },
    { id: 'workspace', label: 'Google Workspace', icon: Globe },
    { id: 'forum', label: 'Community Forum', icon: MessageSquare },
    { id: 'live', label: 'Live Classes', icon: Video },
    { id: 'certificates', label: 'Certificates', icon: Award },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'resources', label: 'Verified External Hub', icon: School },
    { id: 'scholarships', label: 'Global Scholarships (240+)', icon: GraduationCap },
    ...(isAdmin ? [{ id: 'upload', label: 'Upload Resource (Admin)', icon: Upload }] : []),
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
            {/* Prominent Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              aria-label="Search resources"
              className="min-h-[36px] sm:min-h-[40px] inline-flex items-center gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-[#E7D893] bg-[#FEF9D9] hover:bg-[#FEF3B3] text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search size={15} className="text-[#0F3D75] shrink-0" />
              <span className="hidden sm:inline">Search</span>
            </button>

            {/* Tools Dropdown (Desktop) */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setExtraToolsOpen(!extraToolsOpen);
                  setDropdownOpen(false);
                  setThemeDropdownOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Tools</span>
                <ChevronDown size={14} className={`transition-transform ${extraToolsOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
              {extraToolsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50 max-h-[420px] overflow-y-auto origin-top-right"
                >
                  <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100 mb-1">
                    Learning &amp; Community Tools
                  </div>
                  {toolsMenuItems.map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <a
                        key={tool.id}
                        href={getViewHref(tool.id)}
                        onClick={(e) => handleAnchorClick(e, tool.id)}
                        className={`w-full text-left px-3.5 py-2 text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                          activeView === tool.id
                            ? 'bg-[#EDF4FC] text-[#0F3D75] font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-[#0F3D75]'
                        }`}
                      >
                        <ToolIcon size={14} className="text-[#16803C] shrink-0" />
                        <span className="truncate">{tool.label}</span>
                      </a>
                    );
                  })}
                </motion.div>
              )}
              </AnimatePresence>
            </div>

            {/* Compact Language Toggle */}
            <button
              type="button"
              onClick={() => onChangeLanguage(language === 'sw' ? 'en' : 'sw')}
              title={language === 'sw' ? 'Switch to English' : 'Badili kwenda Kiswahili'}
              className="hidden sm:inline-flex items-center px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'sw' ? 'SW' : 'EN'}
            </button>

            {/* Theme Switcher */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => {
                  setThemeDropdownOpen(!themeDropdownOpen);
                  setExtraToolsOpen(false);
                }}
                aria-label="Change theme"
                className="p-2 rounded-lg text-slate-600 hover:text-[#0F3D75] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Palette size={16} />
              </button>
              {themeDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-50">
                  {[
                    { id: 'theme-tanzania-forest', label: 'Pale Yellow (Default)' },
                    { id: 'theme-night-mode', label: 'Night Reading Mode' },
                    { id: 'theme-high-contrast', label: 'High Contrast' },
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
                          Mark all read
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

            {/* Login Button or User Menu */}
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
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-[11px] text-slate-500">Signed in as</p>
                      <p className="text-xs font-bold text-slate-900 truncate">{userProfile.email}</p>
                    </div>
                    <a
                      href={getViewHref('dashboard')}
                      onClick={(e) => handleAnchorClick(e, 'dashboard')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LayoutDashboard size={14} className="text-[#0F3D75]" />
                      <span>Student Dashboard</span>
                    </a>
                    {isAdmin && (
                      <a
                        href={getViewHref('upload')}
                        onClick={(e) => handleAnchorClick(e, 'upload')}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Upload size={14} className="text-[#16803C]" />
                        <span>Upload Document (Admin)</span>
                      </a>
                    )}
                    <a
                      href={getViewHref('premium')}
                      onClick={(e) => handleAnchorClick(e, 'premium')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Crown size={14} className="text-amber-600" />
                      <span>Premium Access</span>
                    </a>
                    {(userProfile.role === 'admin' || userProfile.role === 'super_admin') && (
                      <a
                        href={getViewHref('admin')}
                        onClick={(e) => handleAnchorClick(e, 'admin')}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F3D75] hover:bg-[#EDF4FC] flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldAlert size={14} />
                        <span>Admin Dashboard</span>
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
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignInClick}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#0F3D75] hover:bg-[#0B2D57] text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogIn size={14} className="shrink-0" />
                <span>Login</span>
              </button>
            )}

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
              className="xl:hidden p-1.5 sm:p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2B: Mobile & Tablet Quick Navigation Bar (< xl) */}
      <div className="xl:hidden bg-[#FDEFA4] border-b border-[#E8D57A] text-[#0F294A]">
        <nav
          aria-label="Mobile and tablet quick navigation"
          className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-4 overflow-x-auto h-11"
        >
          {(userProfile
            ? [
                { id: 'dashboard', label: 'Dashboard (1–4 Hub)' },
                { id: 'videos', label: '1. Videos' },
                { id: 'duka', label: '3. Vitabu (Duka)' },
                { id: 'mwalimu-hub', label: '4. Walimu' },
                { id: 'masomo', label: 'Notisi' },
                { id: 'mitihani', label: 'Past Papers' },
                { id: 'scholarships', label: 'Scholarships (240+)' },
                { id: 'library', label: 'Library' },
                { id: 'results', label: 'Results' },
              ]
            : [
                { id: 'portal', label: 'Home' },
                { id: 'masomo', label: 'Notisi' },
                { id: 'mitihani', label: 'Past Papers' },
                { id: 'scholarships', label: 'Scholarships (240+)' },
                { id: 'videos', label: 'Videos' },
                { id: 'duka', label: 'Duka (Vitabu)' },
                { id: 'mwalimu-hub', label: "Teachers' Docs" },
                { id: 'library', label: 'Library' },
                { id: 'results', label: 'Results' },
                { id: 'selections', label: 'Selections' },
              ]
          ).map((item) => {
            const isActive = activeView === item.id;
            return (
              <a
                key={item.id}
                href={getViewHref(item.id)}
                onClick={(e) => handleAnchorClick(e, item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[40px] py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center ${
                  isActive
                    ? 'text-[#0F3D75] font-extrabold underline underline-offset-4 decoration-[#16803C] decoration-2'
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
            className="min-h-[40px] py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 text-[#0F3D75] hover:underline"
          >
            <span>School Portal</span>
            <ExternalLink size={12} className="shrink-0" />
          </a>
        </nav>
      </div>

      {/* Row 2: Pale Yellow Academic Levels & Resource Bar (Desktop) */}
      <div className="hidden xl:block bg-[#FDEFA4] border-b border-[#E8D57A] text-[#0F294A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-6">
          <nav aria-label="Education levels and resources" className="flex items-center gap-6">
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
                      ? 'text-[#0F3D75] font-extrabold underline underline-offset-4 decoration-[#16803C] decoration-2'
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
              href={getViewHref('scholarships')}
              onClick={(e) => handleAnchorClick(e, 'scholarships')}
              className={`transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'scholarships'
                  ? 'text-[#0F3D75] font-extrabold underline underline-offset-4 decoration-[#16803C] decoration-2'
                  : 'text-[#0F3D75] font-bold hover:underline'
              }`}
            >
              Scholarships (240+)
            </a>
            <a
              href={getViewHref('timetable')}
              onClick={(e) => handleAnchorClick(e, 'timetable')}
              className="hover:text-[#0F3D75] transition-colors whitespace-nowrap cursor-pointer"
            >
              Timetable Generator
            </a>
            <a
              href={getViewHref('calculator')}
              onClick={(e) => handleAnchorClick(e, 'calculator')}
              className="hover:text-[#0F3D75] transition-colors whitespace-nowrap cursor-pointer"
            >
              GPA Calculator
            </a>
            {userProfile && (
              <a
                href={getViewHref('fisimaji')}
                onClick={(e) => handleAnchorClick(e, 'fisimaji')}
                className="text-[#16803C] hover:text-[#0F3D75] font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                AI Tutor
              </a>
            )}
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0F3D75] hover:text-[#16803C] font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>School Portal</span>
              <ExternalLink size={12} className="shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* Subtle Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: scrollScaleX }}
        className="h-[2px] w-full bg-gradient-to-r from-[#0F3D75] via-[#16803C] to-[#FDE047] origin-left pointer-events-none"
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
                  placeholder="Search by class, form, subject, school, year, or resource type..."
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
                  Search Library
                </button>
              </form>

              <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
                {localSearch.trim() ? (
                  liveSearchResults.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 px-2">
                        Matching Resources ({liveSearchResults.length})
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
                      No direct catalog matches for &ldquo;{localSearch}&rdquo;. Press Search Library to query live uploaded documents.
                    </p>
                  )
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500 px-1">Quick Browse by Education Level</p>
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
                            <p className="text-xs font-semibold text-slate-900">{cat.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{cat.swahiliTitle}</p>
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
                {/* Logged-In Quick Member Shortcuts */}
                {userProfile && (
                  <div className="space-y-1.5 bg-[#FEF9D9] border border-[#EFE2A6] rounded-xl p-3">
                    <p className="px-1 text-[11px] font-bold text-[#16803C] uppercase tracking-wider">
                      Kituo cha Mwanachama (1–4)
                    </p>
                    <a
                      href={getViewHref('dashboard')}
                      onClick={(e) => handleAnchorClick(e, 'dashboard')}
                      className="block w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-[#0F3D75] hover:bg-white cursor-pointer"
                    >
                      Dashboard: Videos, Mficho, Vitabu &amp; Walimu
                    </a>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <a
                        href={getViewHref('videos')}
                        onClick={(e) => handleAnchorClick(e, 'videos')}
                        className="text-left px-2.5 py-2 rounded-lg bg-white text-xs font-semibold text-slate-800 hover:text-[#0F3D75] cursor-pointer block"
                      >
                        1. Videos
                      </a>
                      <a
                        href={getViewHref('duka')}
                        onClick={(e) => handleAnchorClick(e, 'duka')}
                        className="text-left px-2.5 py-2 rounded-lg bg-white text-xs font-semibold text-slate-800 hover:text-[#0F3D75] cursor-pointer block"
                      >
                        3. Vitabu (Duka)
                      </a>
                      <a
                        href={getViewHref('mwalimu-hub')}
                        onClick={(e) => handleAnchorClick(e, 'mwalimu-hub')}
                        className="text-left px-2.5 py-2 rounded-lg bg-white text-xs font-semibold text-slate-800 hover:text-[#0F3D75] cursor-pointer col-span-2 block"
                      >
                        4. Nyaraka za Mwalimu
                      </a>
                    </div>
                  </div>
                )}

                {/* Primary Links */}
                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">Main Menu</p>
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
                    className="flex items-center justify-between w-full text-left px-3 py-2.5 rounded-lg text-sm font-bold text-[#0F3D75] bg-[#EDF4FC]/60 hover:bg-[#EDF4FC] transition-colors cursor-pointer"
                  >
                    <span>School Portal</span>
                    <ExternalLink size={15} className="shrink-0" />
                  </a>
                </div>

                {/* Education Levels & Core Portals */}
                <div className="space-y-1 pt-2 border-t border-slate-100">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">Education Levels &amp; Resources</p>
                  {academicTrackLinks.map((item) => (
                    <a
                      key={item.id}
                      href={getViewHref(item.id)}
                      onClick={(e) => handleAnchorClick(e, item.id)}
                      className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        activeView === item.id
                          ? 'bg-[#ECFDF3] text-[#16803C] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>

                {/* Learning Tools */}
                <div className="space-y-1 pt-2 border-t border-slate-100">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">Student &amp; Teacher Tools</p>
                  {toolsMenuItems.map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <a
                        key={tool.id}
                        href={getViewHref(tool.id)}
                        onClick={(e) => handleAnchorClick(e, tool.id)}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ToolIcon size={15} className="text-[#0F3D75]" />
                        <span>{tool.label}</span>
                      </a>
                    );
                  })}
                </div>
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
                          Admin Panel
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
                      Sign Out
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
                    Login / Create Account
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
