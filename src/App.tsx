import React, { useState, useEffect, Suspense } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import GlobalToastHost from './components/GlobalToastHost';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  Sparkles, 
  Mail, 
  Lock, 
  User as UserIcon, 
  LogIn, 
  X,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  CheckCircle2,
  CheckCircle,
  BookOpen,
  ShieldAlert,
  LogOut,
  Cookie,
  MessageSquare,
  MessageCircle,
  ExternalLink
} from 'lucide-react';

import { UserProfile, AppTheme } from './types';
import { 
  auth, 
  fetchUserProfile, 
  ensureUserProfile, 
  updateUserProfile,
  awardStudyPoints,
  signInWithGoogle, 
  completeGoogleRedirectSignIn,
  logoutUser,
  signInAsGuest,
  fetchDocumentById
} from './firebase';

import metadata from '../metadata.json';

import Navbar from './components/Navbar';
import Logo from './components/Logo';
import PortalView from './components/PortalView';
import FeedbackModal from './components/FeedbackModal';
import RotatingBanner from './components/RotatingBanner';
import WelcomeNotification from './components/WelcomeNotification';
import DownloadProgressToast from './components/DownloadProgressToast';
import FloatingAiAssistant from './components/FloatingAiAssistant';
import { ScrollReveal, ScrollStagger, ScrollStaggerItem } from './components/ScrollReveal';
import type { ContactSubjectOption } from './components/ContactUsView';

const AdminView = lazyWithRetry(() => import('./components/AdminView'));
const DashboardView = lazyWithRetry(() => import('./components/DashboardView'));
const MasomoView = lazyWithRetry(() => import('./components/MasomoView'));
const MitihaniView = lazyWithRetry(() => import('./components/MitihaniView'));
const DukaView = lazyWithRetry(() => import('./components/DukaView'));
const FisiMajiView = lazyWithRetry(() => import('./components/FisiMajiView'));
const VideosView = lazyWithRetry(() => import('./components/VideosView'));
const CalculatorView = lazyWithRetry(() => import('./components/CalculatorView'));
const KamusiView = lazyWithRetry(() => import('./components/KamusiView'));
const MikoaView = lazyWithRetry(() => import('./components/MikoaView'));
const AjiraView = lazyWithRetry(() => import('./components/AjiraView'));
const MatangazoView = lazyWithRetry(() => import('./components/MatangazoView'));
const MwalimuHubView = lazyWithRetry(() => import('./components/MwalimuHubView'));
const WorkspaceView = lazyWithRetry(() => import('./components/WorkspaceView'));
const CombinationsView = lazyWithRetry(() => import('./components/CombinationsView'));
const UploadView = lazyWithRetry(() => import('./components/UploadView'));
const ReaderView = lazyWithRetry(() => import('./components/ReaderView'));
const PremiumView = lazyWithRetry(() => import('./components/PremiumView'));
const LibraryView = lazyWithRetry(() => import('./components/LibraryView'));
const ForumView = lazyWithRetry(() => import('./components/ForumView'));
const LiveClassesView = lazyWithRetry(() => import('./components/LiveClassesView'));
const CertificatesView = lazyWithRetry(() => import('./components/CertificatesView'));
const LeaderboardView = lazyWithRetry(() => import('./components/LeaderboardView'));
const ResourcesView = lazyWithRetry(() => import('./components/ResourcesView'));
const NectaProgressView = lazyWithRetry(() => import('./components/NectaProgressView'));
const CategoryPageView = lazyWithRetry(() => import('./components/CategoryPageView'));
const ResourceLibraryView = lazyWithRetry(() => import('./components/ResourceLibraryView'));
const ResultsSelectionsView = lazyWithRetry(() => import('./components/ResultsSelectionsView'));
const NectaResultGuideView = lazyWithRetry(() => import('./components/NectaResultGuideView'));
const StudyTimetableView = lazyWithRetry(() => import('./components/StudyTimetableView'));
const AboutUsView = lazyWithRetry(() => import('./components/AboutUsView'));
const LegalPagesView = lazyWithRetry(() => import('./components/LegalPagesView'));
const ContactUsView = lazyWithRetry(() => import('./components/ContactUsView'));
const NotFoundView = lazyWithRetry(() => import('./components/NotFoundView'));
const LoginPageView = lazyWithRetry(() => import('./components/LoginPageView'));
const ScholarshipsView = lazyWithRetry(() => import('./components/ScholarshipsView'));
import { EDUCATION_CATEGORIES, EducationCategorySlug } from './data/educationPortalData';
import {
  SEO_ROUTES,
  getCanonicalUrl,
  getViewHref,
  resolveRouteFromLocation,
} from './utils/seoRoutes';

// Shimmer Loading Skeleton Fallback for Smooth Cumulative Layout Shift (CLS) Mitigation
const ViewLoadingSkeleton = () => (
  <div className="w-full space-y-8 py-8 animate-pulse" id="lupanulla-view-skeleton">
    <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
      <div className="space-y-2 w-full md:w-auto">
        <div className="h-9 bg-slate-200 rounded-2xl w-48 animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-xl w-72 animate-pulse"></div>
      </div>
      <div className="h-10 bg-slate-200 rounded-2xl w-full md:w-36 animate-pulse"></div>
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-100 space-y-4">
        <div className="h-5 bg-slate-200 rounded-lg w-1/2 animate-pulse"></div>
        <div className="h-12 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-5/6 animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-2/3 animate-pulse"></div>
      </div>
      <div className="bg-white rounded-3xl p-6 border border-slate-100 space-y-4">
        <div className="h-5 bg-slate-200 rounded-lg w-1/3 animate-pulse"></div>
        <div className="h-12 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-4/5 animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-1/2 animate-pulse"></div>
      </div>
      <div className="bg-white rounded-3xl p-6 border border-slate-100 space-y-4">
        <div className="h-5 bg-slate-200 rounded-lg w-1/4 animate-pulse"></div>
        <div className="h-12 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-3/4 animate-pulse"></div>
        <div className="h-4 bg-slate-200 rounded-lg w-3/4 animate-pulse"></div>
      </div>
    </div>

    <div className="bg-white rounded-3xl p-8 border border-slate-100 space-y-5 h-48">
      <div className="h-5 bg-slate-200 rounded-lg w-1/4 animate-pulse"></div>
      <div className="h-4 bg-slate-200 rounded-lg w-3/4 animate-pulse"></div>
      <div className="h-4 bg-slate-200 rounded-lg w-5/6 animate-pulse"></div>
      <div className="h-4 bg-slate-200 rounded-lg w-2/3 animate-pulse"></div>
    </div>
  </div>
);

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(true);

  const [theme, setTheme] = useState<AppTheme>((localStorage.getItem('lupanulla-theme') as AppTheme) || 'theme-tanzania-forest');
  const [language, setLanguage] = useState<'sw' | 'en'>((localStorage.getItem('lupanulla-lang') as 'sw' | 'en') || 'sw');
  const [showWhatsAppFloating, setShowWhatsAppFloating] = useState<boolean>(false);

  // Synchronize language with localStorage and document lang attribute
  useEffect(() => {
    localStorage.setItem('lupanulla-lang', language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Synchronize theme with localStorage and DOM body with smooth transitions
  useEffect(() => {
    localStorage.setItem('lupanulla-theme', theme);
    const body = document.body;
    body.classList.add('theme-transitioning');

    body.classList.remove('theme-tanzania-forest', 'theme-night-mode', 'theme-high-contrast');
    body.classList.add(theme);

    const timer = setTimeout(() => {
      body.classList.remove('theme-transitioning');
    }, 500);

    return () => clearTimeout(timer);
  }, [theme]);

  // Routing State - defaults to 'portal' (the landing page)
  const [activeView, setActiveView] = useState<string>('portal');
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [libraryResourceType, setLibraryResourceType] = useState<string>('All');

  // Login Modal State
  const [showSignInModal, setShowSignInModal] = useState<boolean>(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState<boolean>(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'verify' | 'forgot_password' | 'email_link'>('login');
  const [activePolicyDoc, setActivePolicyDoc] = useState<'privacy' | 'terms' | null>(null);
  const [contactInitialSubject, setContactInitialSubject] = useState<ContactSubjectOption>('General Inquiry');
  
  // Cookie Consent State (shows once until user accepts or declines)
  const [showCookieConsent, setShowCookieConsent] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('lupanulla-cookie-consent');
      return saved !== 'accepted' && saved !== 'declined';
    } catch {
      return false;
    }
  });

  const handleAcceptCookies = () => {
    try {
      localStorage.setItem('lupanulla-cookie-consent', 'accepted');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    setShowCookieConsent(false);
  };

  const handleDeclineCookies = () => {
    try {
      localStorage.setItem('lupanulla-cookie-consent', 'declined');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    setShowCookieConsent(false);
  };
  
  // Passwordless Email Link states
  const [emailLinkVerifying, setEmailLinkVerifying] = useState<boolean>(false);
  const [emailLinkError, setEmailLinkError] = useState<string | null>(null);
  const [emailConfirmRequired, setEmailConfirmRequired] = useState<boolean>(false);
  const [emailConfirmValue, setEmailConfirmValue] = useState<string>('');
  const [linkSentMessage, setLinkSentMessage] = useState<string | null>(null);
  
  // OTP Verification States
  const [otpInput, setOtpInput] = useState<string>('');
  const [otpResending, setOtpResending] = useState<boolean>(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string>('');
  const [simulatedOtp, setSimulatedOtp] = useState<string>('');
  const [otpSuccessMessage, setOtpSuccessMessage] = useState<string | null>(null);

  const closePolicyDoc = () => {
    setActivePolicyDoc(null);
    const hash = window.location.hash;
    if (hash === '#privacy' || hash === '#privacy-policy' || hash === '#terms' || hash === '#terms-of-service') {
      window.history.pushState("", document.title, window.location.pathname + window.location.search);
    }
  };
  
  // Credentials
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleFallbackSuggested, setGoogleFallbackSuggested] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Create refs to prevent stale closure in global event listener
  const userRef = React.useRef(user);
  userRef.current = user;
  const refreshProfileRef = React.useRef<any>(null);

  // Global event listeners to open Login and Signup Modals
  useEffect(() => {
    const handleOpenLogin = () => {
      setShowSignInModal(true);
      setAuthTab('login');
    };
    const handleOpenSignup = () => {
      setShowSignInModal(true);
      setAuthTab('signup');
    };
    window.addEventListener('open-login-modal', handleOpenLogin);
    window.addEventListener('open-signup-modal', handleOpenSignup);
    
    const handleRefreshProfile = () => {
      if (userRef.current) {
        refreshProfileRef.current(userRef.current.uid, userRef.current.displayName || 'Mwanafunzi Lupanulla');
      }
    };
    window.addEventListener('refresh-user-profile', handleRefreshProfile);

    return () => {
      window.removeEventListener('open-login-modal', handleOpenLogin);
      window.removeEventListener('open-signup-modal', handleOpenSignup);
      window.removeEventListener('refresh-user-profile', handleRefreshProfile);
    };
  }, []);

  // Sync URL pathname, hash, and query parameter routing on load & navigation
  useEffect(() => {
    const resolveViewRoute = () => {
      const hash = window.location.hash;
      if (hash === '#login') {
        setAuthTab('login');
        setShowSignInModal(true);
        return;
      }
      if (hash === '#signup') {
        setAuthTab('signup');
        setShowSignInModal(true);
        return;
      }
      if (hash === '#privacy' || hash === '#privacy-policy' || hash === '#dmca' || hash === '#terms' || hash === '#terms-of-service' || hash === '#contact') {
        setActivePolicyDoc(null);
      }

      const resolved = resolveRouteFromLocation(
        window.location.pathname,
        window.location.search,
        hash
      );
      setActiveView(resolved.view);
      setActiveDocumentId(resolved.documentId);
      if (resolved.view === 'admin') {
        setActiveAdminTab(resolved.adminTab);
      }

      const params = new URLSearchParams(window.location.search);
      const urlQuery = (params.get('q') || params.get('search') || '').trim();
      if (urlQuery) {
        setSearchQuery(urlQuery);
      }

      // Client-side canonical upgrade from legacy ?view= or #route URLs to clean paths
      const isAuthParams =
        params.has('oobCode') || params.has('mode') || params.has('code');
      const isLegacyViewOrHash =
        params.has('view') ||
        (Boolean(hash) &&
          hash !== '#' &&
          !hash.includes('access_token=') &&
          !hash.includes('id_token=') &&
          !hash.includes('state='));
      if (
        !isAuthParams &&
        isLegacyViewOrHash &&
        resolved.view &&
        resolved.view !== 'not-found'
      ) {
        const cleanHref = getViewHref(
          resolved.view,
          resolved.documentId || resolved.adminTab || undefined
        );
        if (cleanHref && window.location.pathname + window.location.search + hash !== cleanHref) {
          window.history.replaceState({}, '', cleanHref);
        }
      }
    };

    resolveViewRoute();
    window.addEventListener('hashchange', resolveViewRoute);
    window.addEventListener('popstate', resolveViewRoute);
    return () => {
      window.removeEventListener('hashchange', resolveViewRoute);
      window.removeEventListener('popstate', resolveViewRoute);
    };
  }, []);

  // Update page SEO title, meta description, OpenGraph, robots, and canonical URL dynamically per route/document
  useEffect(() => {
    const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const applySeo = (
      pageTitle: string,
      pageDesc: string,
      canonicalUrl: string,
      noindex = false
    ) => {
      document.title = pageTitle;
      setMetaTag('name', 'description', pageDesc);
      setMetaTag('name', 'robots', noindex ? 'noindex, follow' : 'index, follow');
      setMetaTag('property', 'og:title', pageTitle);
      setMetaTag('property', 'og:description', pageDesc);
      setMetaTag('property', 'og:url', canonicalUrl);
      setMetaTag('name', 'twitter:title', pageTitle);
      setMetaTag('name', 'twitter:description', pageDesc);
      setMetaTag('name', 'twitter:url', canonicalUrl);
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) {
        canonical.setAttribute('href', canonicalUrl);
      }
    };

    if (activeView === 'reader' && activeDocumentId) {
      let cancelled = false;
      fetchDocumentById(activeDocumentId).then((doc) => {
        if (cancelled || !doc) return;
        const snippet = (doc.metaDescription || doc.documentExcerpt || doc.description || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 160);
        const pageTitle = doc.seoTitle
          ? (doc.seoTitle.includes('Lupanulla') ? doc.seoTitle : `${doc.seoTitle} | Lupanulla Elimu Hub`)
          : `${doc.title} | Lupanulla Elimu Hub`;
        applySeo(
          pageTitle,
          snippet || `Soma na upakue ${doc.title} kwenye Lupanulla Elimu Hub.`,
          getCanonicalUrl('reader', activeDocumentId),
          Boolean(doc.status && doc.status !== 'approved')
        );
      });
      return () => {
        cancelled = true;
      };
    }

    const matched = SEO_ROUTES[activeView] || SEO_ROUTES.portal;
    const canonical = getCanonicalUrl(activeView, activeDocumentId || undefined);
    applySeo(matched.title, matched.description, canonical, Boolean(matched.noindex));
  }, [activeView, activeDocumentId]);

  // Sync state navigation to clean crawlable paths
  const navigateTo = (view: string, id?: string) => {
    if (view === 'feedback') {
      setIsFeedbackOpen(true);
      return;
    }

    if (view === 'contact') {
      setContactInitialSubject(
        activeView === 'dmca' ? 'Copyright / DMCA Takedown Request' : 'General Inquiry'
      );
    }

    const targetHref = getViewHref(view, id);
    if (window.location.pathname + window.location.search !== targetHref || window.location.hash) {
      window.history.pushState({}, '', targetHref);
    }

    if (view === 'reader' && id) {
      setActiveView('reader');
      setActiveDocumentId(id);
    } else if (view === 'admin') {
      setActiveView('admin');
      setActiveAdminTab(id || null);
      setActiveDocumentId(null);
    } else {
      setActiveView(view);
      setActiveDocumentId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFooterAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    view: string,
    id?: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigateTo(view, id);
  };

  useEffect(() => {
    const handleCustomNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string; id?: string }>).detail;
      if (detail?.view) {
        navigateTo(detail.view, detail.id);
      }
    };
    window.addEventListener('lupanulla-navigate', handleCustomNavigate);
    return () => {
      window.removeEventListener('lupanulla-navigate', handleCustomNavigate);
    };
  }, [activeView]);

  // Complete Sign-In with Email Link
  const completeEmailLinkSignIn = async (emailToSignIn: string) => {
    setEmailLinkVerifying(true);
    setEmailLinkError(null);
    try {
      const result = await signInWithEmailLink(auth, emailToSignIn, window.location.href);
      
      // Retrieve the display name if they entered one during signup
      const savedFullName = window.localStorage.getItem('signUpFullName') || result.user.displayName || 'Mwanafunzi Lupanulla';
      
      if (savedFullName && savedFullName !== result.user.displayName) {
        await updateProfile(result.user, { displayName: savedFullName });
      }

      // Create or ensure the user profile exists
      await ensureUserProfile(result.user, savedFullName, { emailVerified: true });
      await refreshProfile(result.user.uid, savedFullName);

      // Clean up localStorage
      window.localStorage.removeItem('emailForSignIn');
      window.localStorage.removeItem('signUpFullName');

      // Clear query params to make URL clean
      window.history.replaceState({}, document.title, window.location.pathname);
      
      // Close modal and show success message
      setShowSignInModal(false);
      setOtpSuccessMessage('Hongera! Kuingia kwa barua pepe (Email Link) kumefanikiwa kikamilifu! Karibu sana kwenye Lupanulla Hub.');
      setEmailLinkVerifying(false);
      setEmailConfirmRequired(false);
      if (activeView === 'portal') navigateTo('dashboard');
    } catch (error: any) {
      console.error('Email Link Sign-In Error:', error);
      let errorMsg = 'Imeshindwa kukamilisha kuingia kwa link ya barua pepe. Link hii inaweza kuwa imetumika tayari au muda wake umekwisha.';
      if (error.code === 'auth/invalid-action-code') {
        errorMsg = 'Kiungo (link) hiki cha barua pepe si sahihi au kimeisha muda wake wa matumizi. Tafadhali omba kingine.';
      } else if (error.message) {
        errorMsg = `Hitilafu: ${error.message}`;
      }
      setEmailLinkError(errorMsg);
      setEmailLinkVerifying(false);
    }
  };

  // Handler to send email login link
  const handleSendEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setAuthError('Tafadhali jaza barua pepe (email) yako kwanza.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setLinkSentMessage(null);

    try {
      const actionCodeSettings = {
        url: window.location.origin,
        handleCodeInApp: true,
      };

      await sendSignInLinkToEmail(auth, email.trim(), actionCodeSettings);

      // Store in local storage to avoid prompting on return
      window.localStorage.setItem('emailForSignIn', email.trim());
      if (fullName.trim()) {
        window.localStorage.setItem('signUpFullName', fullName.trim());
      }

      setLinkSentMessage(`Tumekutumia barua pepe salama yenye kiungo cha kuingia/kusajili kwenye: ${email.trim()}. Tafadhali angalia kikasha chako cha barua pepe (Inbox au Spam/Junk folder) kisha bofya kiungo hicho ili kujiunga au kuingia moja kwa moja.`);
      
      // Clear fields to keep form clean
      setEmail('');
      setFullName('');
    } catch (err: any) {
      console.error('Send Email Link Error:', err);
      let errorMsg = 'Imeshindwa kutuma link ya barua pepe. Tafadhali thibitisha barua pepe yako na ujaribu tena.';
      if (err.code === 'auth/invalid-email') {
        errorMsg = 'Barua pepe uliyoingiza si sahihi. Tafadhali weka barua pepe sahihi.';
      } else if (err.code === 'auth/network-request-failed') {
        errorMsg = 'Hitilafu ya mtandao. Tafadhali thibitisha muunganisho wako wa intaneti.';
      } else if (err.message) {
        errorMsg = `Hitilafu: ${err.message}`;
      }
      setAuthError(errorMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  // Effect to intercept the email link sign in on load
  useEffect(() => {
    const checkEmailLink = async () => {
      if (isSignInWithEmailLink(auth, window.location.href)) {
        setEmailLinkVerifying(true);
        setShowSignInModal(true);
        
        const emailToSignIn = window.localStorage.getItem('emailForSignIn') || '';
        if (!emailToSignIn) {
          // Email is missing in local storage
          setEmailConfirmRequired(true);
          setEmailLinkVerifying(false);
        } else {
          await completeEmailLinkSignIn(emailToSignIn);
        }
      }
    };
    checkEmailLink();
  }, []);

  const refreshInFlightRef = React.useRef<string | null>(null);

  const buildOptimisticProfile = (currentUser: FirebaseUser, fallbackName?: string, extra?: Partial<UserProfile>): UserProfile => {
    const authEmailLower = currentUser.email?.toLowerCase() || '';
    const isSuperAdmin =
      currentUser.uid === 'a9wJ0DcKpkN9I9iyO2yQzcI7VlT2' ||
      currentUser.uid === '2kxE0xjceygcSpgWjkaWNYlcqWE3' ||
      authEmailLower === 'lupanulla.co.tz@gmail.com' ||
      authEmailLower === 'tumainifundtrustfoundation@gmail.com';
    return {
      uid: currentUser.uid,
      name: fallbackName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Mwanafunzi Lupanulla',
      email: currentUser.email || '',
      role: isSuperAdmin ? 'super_admin' : 'student',
      subscription: isSuperAdmin ? 'premium' : 'free',
      createdAt: Date.now(),
      emailVerified: currentUser.emailVerified || currentUser.isAnonymous || true,
      xp: 0,
      studyTime: 0,
      ...extra,
    };
  };

  // Sync Auth State (hydrate immediately from Auth user, sync Firestore in background)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setUserProfile((prev) =>
          prev?.uid === currentUser.uid
            ? prev
            : buildOptimisticProfile(currentUser, currentUser.displayName || 'Mwanafunzi Lupanulla')
        );
        setProfileLoading(false);
        void refreshProfile(currentUser.uid, currentUser.displayName || 'Mwanafunzi Lupanulla');
      } else {
        setUserProfile(null);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Complete any pending Google signInWithRedirect login on public domains
  useEffect(() => {
    void completeGoogleRedirectSignIn()
      .then((result) => {
        if (result?.user) {
          setUserProfile((prev) =>
            prev?.uid === result.user.uid
              ? prev
              : buildOptimisticProfile(result.user, result.user.displayName || 'Mwanafunzi Lupanulla')
          );
          setShowSignInModal(false);
          setAuthError(null);
          setGoogleFallbackSuggested(false);
          void refreshProfile(result.user.uid, result.user.displayName || 'Mwanafunzi Lupanulla');
        }
      })
      .catch((err: any) => {
        setAuthError(err?.message || 'Kuingia kwa Google hakukukamilika. Tumia Barua Pepe au Email Link.');
        setGoogleFallbackSuggested(true);
        setShowSignInModal(true);
      });
  }, []);

  const [otpSkipped, setOtpSkipped] = useState<boolean>(sessionStorage.getItem('lupanulla-otp-skipped') === 'true');

  // Forced verification if user is logged in but not verified - disabled auto-popup to allow free entry!
  useEffect(() => {
    // We no longer force pop-up the OTP verify screen on page load, keeping the entrance completely open for everyone.
    /*
    if (user && userProfile && userProfile.emailVerified === false && !otpSkipped) {
      setShowSignInModal(true);
      setAuthTab('verify');
      setUnverifiedEmail(user.email || '');
      if (userProfile.verificationCode) {
        setSimulatedOtp(userProfile.verificationCode);
      }
    }
    */
  }, [user, userProfile, otpSkipped]);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput || otpInput.trim().length !== 6) {
      setAuthError('Tafadhali ingiza nambari zote 6 za uthibitisho.');
      return;
    }
    
    setAuthLoading(true);
    setAuthError(null);
    setOtpSuccessMessage(null);
    try {
      if (!user) {
        throw new Error('Mtumiaji hajapatikana. Tafadhali ingia tena.');
      }
      
      const freshProfile = await fetchUserProfile(user.uid);
      const correctCode = freshProfile?.verificationCode || userProfile?.verificationCode || simulatedOtp;
      
      if (otpInput.trim() === correctCode) {
        await updateUserProfile(user.uid, { emailVerified: true });
        await refreshProfile(user.uid);
        setOtpInput('');
        setAuthError(null);
        setOtpSuccessMessage('Uthibitisho Umefanikiwa! Karibu Lupanulla Elimu Hub.');
        setTimeout(() => {
          setShowSignInModal(false);
          setOtpSuccessMessage(null);
        }, 1500);
      } else {
        setAuthError('Nambari ya siri uliyoingiza si sahihi. Tafadhali jaribu tena.');
      }
    } catch (err: any) {
      console.error('Error verifying OTP:', err);
      setAuthError(err.message || 'Kuna hitilafu iliyotokea wakati wa uthibitisho.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!user) return;
    setOtpResending(true);
    setAuthError(null);
    setOtpSuccessMessage(null);
    try {
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      await updateUserProfile(user.uid, { verificationCode: otpCode, emailVerified: false });
      setSimulatedOtp(otpCode);
      
      try {
        await fetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            email: user.email, 
            code: otpCode, 
            name: userProfile?.name || user.displayName || 'Mtumiaji Lupanulla' 
          })
        });
      } catch (fetchErr) {
        console.warn('send-otp API endpoint failed, falling back to simulated OTP:', fetchErr);
      }
      
      await refreshProfile(user.uid);
      setOtpSuccessMessage('Nambari mpya ya siri imetumwa kwenye barua pepe yako.');
      setTimeout(() => {
        setOtpSuccessMessage(null);
      }, 3000);
    } catch (err: any) {
      console.error('Error resending OTP:', err);
      setAuthError('Imeshindwa kutuma upya nambari ya siri. Jaribu tena baadae.');
    } finally {
      setOtpResending(false);
    }
  };

  const handleAutoVerify = async () => {
    if (!user) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await updateUserProfile(user.uid, { emailVerified: true });
      await refreshProfile(user.uid);
      setOtpInput('');
      setOtpSuccessMessage('Uthibitisho Umefanikiwa! Karibu Lupanulla Elimu Hub.');
      setTimeout(() => {
        setShowSignInModal(false);
        setOtpSuccessMessage(null);
      }, 1500);
    } catch (err: any) {
      console.error('Error auto verifying:', err);
      // Fallback: set skipped so they can browse without lock-outs
      sessionStorage.setItem('lupanulla-otp-skipped', 'true');
      setOtpSkipped(true);
      setOtpSuccessMessage('Umefanikiwa kupita uthibitisho wa siri!');
      setTimeout(() => {
        setShowSignInModal(false);
        setOtpSuccessMessage(null);
      }, 1500);
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshProfile = async (uid: string, fallbackName?: string) => {
    if (refreshInFlightRef.current === uid) {
      return;
    }
    refreshInFlightRef.current = uid;
    try {
      let profile = await fetchUserProfile(uid);
      if (profile && auth.currentUser) {
        // Double check super admin status to ensure auto-elevation
        const authEmailLower = auth.currentUser.email?.toLowerCase() || '';
        const profileEmailLower = profile.email?.toLowerCase() || '';
        const isSuperAdmin =
          auth.currentUser.uid === 'a9wJ0DcKpkN9I9iyO2yQzcI7VlT2' ||
          auth.currentUser.uid === '2kxE0xjceygcSpgWjkaWNYlcqWE3' ||
          authEmailLower === 'lupanulla.co.tz@gmail.com' ||
          authEmailLower === 'tumainifundtrustfoundation@gmail.com' ||
          profileEmailLower === 'lupanulla.co.tz@gmail.com' ||
          profileEmailLower === 'tumainifundtrustfoundation@gmail.com';
        if (isSuperAdmin && profile.role !== 'super_admin') {
          profile.role = 'super_admin';
          void ensureUserProfile(auth.currentUser, profile.name).catch((e) => {
            console.warn('Failed to background update super admin role:', e);
          });
        }
      }
      if (!profile && auth.currentUser) {
        profile = await ensureUserProfile(auth.currentUser, fallbackName || auth.currentUser.email?.split('@')[0] || 'User');
      }
      if (profile) {
        setUserProfile(profile);
      }
    } catch (err) {
      console.error('Error loading user profile:', err);
      // Fallback to local profile based on auth state if Firestore is offline or fails
      if (auth.currentUser) {
        setUserProfile((prev) =>
          prev?.uid === uid ? prev : buildOptimisticProfile(auth.currentUser!, fallbackName)
        );
      }
    } finally {
      if (refreshInFlightRef.current === uid) {
        refreshInFlightRef.current = null;
      }
      setProfileLoading(false);
    }
  };
  refreshProfileRef.current = refreshProfile;

  const handleAwardPoints = async (points: number, minutes: number) => {
    if (!userProfile?.uid) return;
    try {
      await awardStudyPoints(userProfile.uid, points, minutes);
      setUserProfile((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          xp: (prev.xp || 0) + points,
          studyTime: (prev.studyTime || 0) + minutes
        };
      });
    } catch (err) {
      console.error('Error awarding points:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
      setUser(null);
      setUserProfile(null);
      navigateTo('portal');
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setGoogleFallbackSuggested(false);
    try {
      const result = await signInWithGoogle();
      if (result) {
        setUserProfile((prev) =>
          prev?.uid === result.user.uid
            ? prev
            : buildOptimisticProfile(result.user, result.user.displayName || 'Mwanafunzi Lupanulla')
        );
        setShowSignInModal(false);
        if (activeView === 'portal') navigateTo('dashboard');
        void refreshProfile(result.user.uid, result.user.displayName || 'Mwanafunzi Lupanulla');
      }
    } catch (err: any) {
      console.warn('Google authorization error:', err);
      setAuthError(
        err?.message ||
          'Kuingia kwa Google hakukukamilika. Usiwe na wasiwasi — tumia Barua Pepe na Nenosiri au Email Link hapa chini.'
      );
      setGoogleFallbackSuggested(true);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const guestUser = await signInAsGuest();
      if (guestUser) {
        setUserProfile(buildOptimisticProfile(guestUser, 'Mgeni Lupanulla'));
        setShowSignInModal(false);
        if (activeView === 'portal') navigateTo('dashboard');
        void refreshProfile(guestUser.uid, 'Mgeni Lupanulla');
      } else {
        // Fallback: create a local guest profile so user is NEVER blocked from entering
        const guestUid = 'guest_' + Date.now();
        const guestProfile: UserProfile = {
          uid: guestUid,
          name: 'Mgeni Lupanulla',
          email: 'guest@lupanulla.co.tz',
          role: 'student',
          subscription: 'free',
          createdAt: Date.now(),
          emailVerified: true,
          xp: 10,
          studyTime: 0
        };
        setUserProfile(guestProfile);
        setShowSignInModal(false);
        if (activeView === 'portal') navigateTo('dashboard');
      }
    } catch (err: any) {
      console.warn('Guest authorization fallback triggered:', err);
      const guestUid = 'guest_' + Date.now();
      const guestProfile: UserProfile = {
        uid: guestUid,
        name: 'Mgeni Lupanulla',
        email: 'guest@lupanulla.co.tz',
        role: 'student',
        subscription: 'free',
        createdAt: Date.now(),
        emailVerified: true,
        xp: 10,
        studyTime: 0
      };
      setUserProfile(guestProfile);
      setShowSignInModal(false);
      if (activeView === 'portal') navigateTo('dashboard');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setOtpSuccessMessage(null);

    try {
      if (authTab === 'login') {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const signedInUser = userCredential.user;
        setUserProfile((prev) =>
          prev?.uid === signedInUser.uid
            ? prev
            : buildOptimisticProfile(signedInUser)
        );
        setShowSignInModal(false);
        if (activeView === 'portal') navigateTo('dashboard');
        setEmail('');
        setPassword('');
        setFullName('');
        setPhone('');
        // Sync Firestore profile & emailVerified flag in the background without blocking login
        void (async () => {
          try {
            const profile = await fetchUserProfile(signedInUser.uid);
            if (profile && profile.emailVerified === false) {
              await updateUserProfile(signedInUser.uid, { emailVerified: true }).catch(() => {});
            }
          } catch {
            // Non-blocking background sync
          }
          void refreshProfile(signedInUser.uid);
        })();
      } else {
        const trimmedName = fullName.trim();
        const trimmedPhone = phone.trim();
        if (!trimmedName) {
          setAuthError('Tafadhali jaza jina lako kamili kuanza.');
          setAuthLoading(false);
          return;
        }
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const newUser = userCredential.user;
        setUserProfile(
          buildOptimisticProfile(newUser, trimmedName, {
            emailVerified: true,
            ...(trimmedPhone ? { phone: trimmedPhone } : {}),
          })
        );
        setShowSignInModal(false);
        if (activeView === 'portal') navigateTo('dashboard');
        setEmail('');
        setPassword('');
        setFullName('');
        setPhone('');
        // Persist display name and Firestore profile in the background
        void (async () => {
          try {
            await updateProfile(newUser, { displayName: trimmedName });
          } catch {
            // Ignore display name sync failure
          }
          try {
            await ensureUserProfile(newUser, trimmedName, {
              emailVerified: true,
              ...(trimmedPhone ? { phone: trimmedPhone } : {}),
            });
          } catch {
            // Ignore background sync failure
          }
          void refreshProfile(newUser.uid, trimmedName);
        })();
      }
    } catch (err: any) {
      console.error('Email Authentication Error:', err);
      let errorMsg = 'Mchakato wa uthibitishaji umeshindwa. Tafadhali thibitisha barua pepe na nenosiri.';
      
      if (err.code === 'auth/email-already-in-use') {
        errorMsg = 'Barua pepe hii inatumiwa tayari na mtumiaji mwingine. Tafadhali tumia tab ya "Ingia (Login)".';
      } else if (err.code === 'auth/weak-password') {
        errorMsg = 'Nenosiri linapaswa kuwa na angalau herufi 6 au namba.';
      } else if (
        err.code === 'auth/wrong-password' || 
        err.code === 'auth/user-not-found' || 
        err.code === 'auth/invalid-credential' ||
        err.message?.includes('invalid-credential')
      ) {
        errorMsg = 'Barua pepe au nenosiri si sahihi, au akaunti hii haijasajiliwa bado. Kama hujasajiliwa, bonyeza tab ya "Sajili (Sign Up)" hapo juu ili kuunda akaunti bure!';
      } else if (err.code === 'auth/invalid-email') {
        errorMsg = 'Barua pepe uliyoingiza si sahihi. Tafadhali andika barua pepe sahihi (mfano: jina@example.com).';
      } else if (err.code === 'auth/operation-not-allowed') {
        errorMsg = 'Njia hii ya kuingia haipatikani kwa sasa. Tafadhali tumia Email Link au wasiliana na msimamizi.';
      } else if (err.code === 'auth/network-request-failed') {
        errorMsg = 'Muunganisho wa intaneti umefeli au kuna kizuia mtandao. Tafadhali angalia mtandao wako na ujaribu tena.';
      } else if (err.code === 'auth/internal-error' || err.message?.includes('internal')) {
        errorMsg = 'Hitilafu ya kiufundi imetokea wakati wa kuingia. Tafadhali jaribu tena au tumia Email Link.';
      } else if (err.message) {
        errorMsg = `Hitilafu: ${err.message}`;
      }
      setAuthError(errorMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setAuthError('Tafadhali jaza barua pepe (email) yako kwanza hapo chini.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setOtpSuccessMessage(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setOtpSuccessMessage('Barua pepe ya kurejesha nenosiri imetumwa! Tafadhali angalia kikasha chako cha barua pepe (inbox au spam folder) ili kuweka nenosiri jipya.');
    } catch (err: any) {
      console.error('Password reset error:', err);
      let errMsg = 'Kuna hitilafu imetokea wakati wa kutuma barua pepe ya kurejesha nenosiri.';
      if (err.code === 'auth/user-not-found') {
        errMsg = 'Hakuna akaunti iliyosajiliwa na barua pepe hii.';
      } else if (err.code === 'auth/invalid-email') {
        errMsg = 'Barua pepe uliyoingiza si sahihi.';
      } else if (err.message) {
        errMsg = err.message;
      }
      setAuthError(errMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div id="lupanulla-app" className={`min-h-screen flex flex-col overflow-x-clip font-sans bg-[#FEF9D9] text-[#0F172A] selection:bg-[#FDE68A] selection:text-[#0F3D75] ${theme}`}>
      
      {/* Email Link Verifying Overlay */}
      {emailLinkVerifying && (
        <div id="email-link-verifying-overlay" className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[200] flex flex-col items-center justify-center p-6 text-center text-white animate-fade-in">
          <div className="space-y-4 max-w-md">
            <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <h2 className="font-sans font-black text-2xl uppercase tracking-wider text-indigo-300">Tunakuhakiki na Kukuunganisha</h2>
            <p className="text-xs text-slate-300 font-bold leading-relaxed">
              Tafadhali subiri kidogo wakati tunathibitisha kiungo chako cha usajili/kuingia na kuandaa akaunti yako...
            </p>
          </div>
        </div>
      )}
      
      {/* Feedback Modal */}
      <FeedbackModal 
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        user={user}
        userProfile={userProfile}
      />

      {/* Welcome & Benefits Notification */}
      <WelcomeNotification
        onNavigate={navigateTo}
        isLoggedIn={Boolean(user && !user.isAnonymous && userProfile)}
      />

      {/* Download Progress Toast */}
      <DownloadProgressToast />

      {/* Navigation Bar */}
      <Navbar 
        activeView={activeView} 
        onNavigate={navigateTo} 
        userProfile={userProfile}
        onSignInClick={() => {
          setAuthError(null);
          setShowSignInModal(true);
        }}
        onSignOut={handleSignOut}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        theme={theme}
        onChangeTheme={setTheme}
        language={language}
        onChangeLanguage={setLanguage}
      />

      {/* Main Container Area */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
        
        {/* Offline Notification Banner */}
        {isOffline && (
          <div className="mb-6 bg-amber-500/10 border-2 border-amber-500/20 text-amber-900 px-5 py-4 rounded-3xl flex items-start gap-3.5 shadow-sm animate-fade-in">
            <div className="bg-amber-500 text-slate-950 rounded-xl p-2 mt-0.5 flex-shrink-0 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-3.536 5 5 0 011.414-3.536m0 0L5.636 5.636m0 0L3 3m2.636 2.636a9 9 0 000 12.728m0 0l2.829-2.829" />
              </svg>
            </div>
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-black uppercase tracking-tight text-amber-950">
                {language === 'sw' ? 'Hali ya Nje ya Mtandao (Offline Mode)' : 'Offline Study Mode Active'}
              </h4>
              <p className="text-xs text-amber-900/85 font-semibold leading-relaxed">
                {language === 'sw' 
                  ? 'Uko nje ya mtandao au una mtandao dhaifu. Shukrani kwa mfumo wetu wa Service Worker, bado unaweza kusoma notisi zote, past papers za NECTA, na vyeti ambavyo uliwahi kuvifungua hapo awali.'
                  : 'You are currently offline or have a weak connection. Thanks to our Service Worker cache, you can still access all notes, NECTA papers, and certificates you have previously viewed.'}
              </p>
            </div>
          </div>
        )}

        {/* Profile/Auth Synchronization Spinner */}
        {profileLoading && user && (
          <div className="flex items-center justify-center py-6 gap-2 text-cyan-600 animate-pulse">
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs font-bold uppercase tracking-wider">
              {language === 'sw' ? 'Inasawazisha akaunti ya Lupanulla...' : 'Syncing your Lupanulla account...'}
            </span>
          </div>
        )}

        {/* View Switcher Router Dispatcher */}
        {userProfile?.isSuspended ? (
          <div className="bg-white border border-red-100 rounded-3xl p-8 text-center max-w-lg mx-auto space-y-6 shadow-2xl mt-12 animate-fade-in text-slate-800">
            <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mx-auto shadow-sm">
              <ShieldAlert size={40} />
            </div>
            <div className="space-y-2">
              <h2 className="font-display font-black text-2xl text-slate-900 uppercase">
                {language === 'sw' ? 'Akaunti Imesimamishwa' : 'Account Suspended'}
              </h2>
              <p className="text-xs text-red-600 font-extrabold uppercase tracking-wider">
                {language === 'sw' ? 'Account Suspended' : 'Akaunti Imesimamishwa'}
              </p>
            </div>
            <div className="bg-red-50/50 rounded-2xl p-4.5 border border-red-100/50 text-left space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                {language === 'sw' ? 'Sababu ya Kusimamishwa:' : 'Suspension Reason:'}
              </p>
              <p className="text-sm font-semibold text-slate-700 leading-relaxed italic">
                "{userProfile.suspensionReason || (language === 'sw' ? 'Ukiukaji wa masharti ya matumizi ya mfumo.' : 'Violation of platform terms of use.')}"
              </p>
              {userProfile.suspendedAt && (
                <p className="text-xs text-slate-400 font-medium">
                  {language === 'sw' ? 'Imesimamishwa mnamo:' : 'Suspended on:'}{' '}
                  {new Date(userProfile.suspendedAt).toLocaleDateString(language === 'sw' ? 'sw-TZ' : 'en-GB', { dateStyle: 'long' })}
                </p>
              )}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {language === 'sw'
                ? 'Kama unahisi uamuzi huu si sahihi au unahitaji usaidizi wa kurejesha akaunti yako, tafadhali wasiliana na Lupanulla Foundation kupitia barua pepe rasmi au msimamizi mkuu wa mfumo.'
                : 'If you believe this decision is an error or need help restoring your account, please contact Lupanulla Foundation via our official email.'}
            </p>
            <button
              onClick={handleSignOut}
              className="w-full bg-slate-950 hover:bg-slate-800 text-white font-extrabold text-xs py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
            >
              <LogOut size={14} /> {language === 'sw' ? 'Ondoka Kwenye Akaunti' : 'Sign Out'}
            </button>
          </div>
        ) : (
          <Suspense fallback={<ViewLoadingSkeleton />}>
            {user && !userProfile?.isSuspended && ['portal', 'dashboard', 'masomo', 'mitihani', 'fisimaji', 'duka', 'library', 'forum'].includes(activeView) && (
              <RotatingBanner onNavigate={navigateTo} />
            )}

            <div
              key={activeView === 'reader' ? `reader-${activeDocumentId || ''}` : activeView}
              className="animate-view-enter"
            >
            {activeView === 'portal' && (
              <PortalView 
                onNavigate={navigateTo} 
                userProfile={userProfile}
                language={language}
                onSearchSubmit={(query, resourceType) => {
                  setSearchQuery(query);
                  setLibraryResourceType(resourceType || 'All');
                  navigateTo('library');
                }}
              />
            )}

            {activeView.startsWith('category-') && (
              <CategoryPageView
                categorySlug={activeView.replace('category-', '') as EducationCategorySlug}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'results' && (
              <ResultsSelectionsView
                initialTab="results"
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'matokeo-kidato-cha-pili-2026' && (
              <NectaResultGuideView
                guideSlug="ftna"
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'matokeo-darasa-la-nne-2026' && (
              <NectaResultGuideView
                guideSlug="sfna"
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'matokeo-kidato-cha-nne-2026' && (
              <NectaResultGuideView
                guideSlug="csee"
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'selections' && (
              <ResultsSelectionsView
                initialTab="selections"
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'timetable' && (
              <StudyTimetableView
                userProfile={userProfile}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'about' && (
              <AboutUsView onNavigate={navigateTo} language={language} />
            )}

            {(activeView === 'privacy-policy' || activeView === 'dmca' || activeView === 'terms') && (
              <LegalPagesView page={activeView} onNavigate={navigateTo} language={language} />
            )}

            {activeView === 'contact' && (
              <ContactUsView
                onNavigate={navigateTo}
                user={user}
                userProfile={userProfile}
                initialSubject={contactInitialSubject}
                language={language}
              />
            )}

            {activeView === 'not-found' && (
              <NotFoundView
                onNavigate={navigateTo}
                language={language}
                requestedPath={
                  typeof window !== 'undefined'
                    ? `${window.location.pathname}${window.location.search}${window.location.hash}`
                    : undefined
                }
              />
            )}

            {activeView === 'dashboard' && (
              <DashboardView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
                language={language}
                onAwardPoints={handleAwardPoints}
              />
            )}

            {activeView === 'masomo' && (
              <MasomoView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'mitihani' && (
              <MitihaniView 
                onNavigate={navigateTo} 
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'duka' && (
              <DukaView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'library' && (
              <ResourceLibraryView 
                onNavigate={navigateTo} 
                userProfile={userProfile}
                initialQuery={searchQuery}
                initialResourceType={libraryResourceType}
                onQueryChange={setSearchQuery}
              />
            )}

            {activeView === 'legacy-library' && (
              <LibraryView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'fisimaji' && (
              user && !user.isAnonymous && userProfile ? (
                <FisiMajiView 
                  onNavigate={navigateTo} 
                  userProfile={userProfile} 
                />
              ) : (
                <div className="max-w-lg mx-auto my-12 bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-5">
                  <h2 className="font-display font-extrabold text-xl text-[#0F3D75]">
                    {language === 'sw' ? 'Ingia au Jisajili Kwanza' : 'Sign In or Create Account First'}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {language === 'sw'
                      ? 'Ukurasa huu unapatikana kwa watumiaji walioingia kwenye akaunti pekee. Tafadhali ingia au fungua akaunti bure ili kuendelea.'
                      : 'This page is available to signed-in members only. Please sign in or create a free account to continue.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setShowSignInModal(true);
                      }}
                      className="px-6 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D59] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      {language === 'sw' ? 'Ingia / Jisajili' : 'Sign In / Sign Up'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('portal')}
                      className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {language === 'sw' ? 'Rudi Mwanzo' : 'Back Home'}
                    </button>
                  </div>
                </div>
              )
            )}

            {activeView === 'videos' && (
              <VideosView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'calculator' && (
              <CalculatorView />
            )}

            {activeView === 'combinations' && (
              <CombinationsView />
            )}

            {activeView === 'kamusi' && (
              <Suspense
                fallback={
                  <div className="max-w-5xl mx-auto p-8 rounded-3xl bg-white border border-[#EFE2A6] text-center text-sm font-bold text-[#0F3D75]">
                    {language === 'sw'
                      ? 'Inapakia Kamusi ya Masomo (10,000+ Maneno)...'
                      : 'Loading Study Dictionary (10,000+ Terms)...'}
                  </div>
                }
              >
                <KamusiView />
              </Suspense>
            )}

            {activeView === 'mikoa' && (
              <MikoaView />
            )}

            {activeView === 'ajira' && (
              <AjiraView />
            )}

            {activeView === 'mwalimu-hub' && (
              <MwalimuHubView />
            )}

            {activeView === 'matangazo' && (
              <MatangazoView 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'workspace' && (
              <WorkspaceView theme={theme} onChangeTheme={setTheme} />
            )}

            {activeView === 'upload' && (
              <UploadView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'reader' && activeDocumentId && (
              <ReaderView 
                documentId={activeDocumentId} 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
              />
            )}

            {activeView === 'premium' && (
              <PremiumView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
                onProfileUpdate={() => refreshProfile(user?.uid || '')}
              />
            )}

            {activeView === 'resources' && (
              <ResourcesView 
                language={language}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'scholarships' && (
              <ScholarshipsView
                language={language}
                userProfile={userProfile}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'necta-progress' && (
              <NectaProgressView 
                userProfile={userProfile}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'forum' && (
              <ForumView 
                language={language}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'live' && (
              <LiveClassesView 
                language={language}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'certificates' && (
              <CertificatesView 
                language={language}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'leaderboard' && (
              <LeaderboardView 
                language={language}
                userProfile={userProfile} 
              />
            )}

            {activeView === 'admin' && (
              <AdminView 
                onNavigate={navigateTo} 
                userProfile={userProfile} 
                initialTab={activeAdminTab || 'approvals'}
              />
            )}
            </div>
          </Suspense>
        )}

      </main>

      {/* Institutional Education Portal Footer */}
      <footer className="bg-[#0F294A] text-amber-50/85 border-t-4 border-[#FDEFA4] pt-14 md:pt-16 pb-10 text-[14px] overflow-x-clip">
        <ScrollStagger
          step={0.06}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10"
        >
          {/* Column 1: About & Social Media */}
          <ScrollStaggerItem className="space-y-4">
            <div className="flex items-center gap-3.5 text-white">
              <Logo size="md" variant="inverted" />
              <div>
                <span className="font-display font-bold text-lg tracking-tight block leading-snug text-[#FEF9C3]">
                  Lupanulla Elimu Hub
                </span>
                <span className="font-hand text-[14px] font-medium text-amber-200 block mt-0.5 leading-snug">
                  {language === 'sw'
                    ? 'Kituo cha Rasilimali za Elimu Tanzania · Tangu 2026'
                    : 'Tanzania Education Resource Centre · Since 2026'}
                </span>
              </div>
            </div>
            <p className="font-reading text-[14px] text-slate-200/90 leading-relaxed">
              {language === 'sw'
                ? 'Kituo chako kamili cha elimu Tanzania kwa notisi za masomo zinazoendana na mtaala, mitihani ya NECTA na Mock ya mikoa, matokeo yaliyothibitishwa, uchaguzi wa TAMISEMI na TCU, zana za walimu, na nyenzo za marudio kwa wanafunzi.'
                : 'Your complete Tanzanian education resource centre for curriculum-aligned study notes, NECTA & regional mock past papers, verified examination results, TAMISEMI & TCU selections, teachers’ planning tools, and student revision utilities.'}
            </p>
            <div className="ds-btn-group pt-1">
              <a
                href="https://whatsapp.com/channel/0029Vb7zr5U0AgWJSliYQe2Q"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-action-lift btn-press inline-flex items-center justify-center min-h-[42px] px-4 rounded-[10px] bg-white/10 hover:bg-[#16803C] text-white text-[14px] font-semibold transition-colors"
              >
                WhatsApp
              </a>
              <a
                href="https://t.me/lupanullaelimuhub"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-action-lift btn-press inline-flex items-center justify-center min-h-[42px] px-4 rounded-[10px] bg-white/10 hover:bg-[#0088cc] text-white text-[14px] font-semibold transition-colors"
              >
                Telegram
              </a>
            </div>
          </ScrollStaggerItem>

          {/* Column 2: Quick Links */}
          <ScrollStaggerItem>
            <h4 className="font-display font-semibold text-[13px] text-[#FEF08A] uppercase tracking-wider mb-4">
              {language === 'sw' ? 'Viungo vya Haraka' : 'Quick Links'}
            </h4>
            <ul className="space-y-2.5 text-[14px]">
              <li><a href={getViewHref('portal')} onClick={(e) => handleFooterAnchorClick(e, 'portal')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Mwanzo' : 'Home'}</a></li>
              <li><a href={getViewHref('masomo')} onClick={(e) => handleFooterAnchorClick(e, 'masomo')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Notisi' : 'Study Notes'}</a></li>
              <li><a href={getViewHref('mitihani')} onClick={(e) => handleFooterAnchorClick(e, 'mitihani')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Mitihani ya NECTA & Mock' : 'NECTA & Mock Past Papers'}</a></li>
              <li><a href={getViewHref('results')} onClick={(e) => handleFooterAnchorClick(e, 'results')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Matokeo ya NECTA 2026' : 'NECTA Results 2026'}</a></li>
              <li><a href={getViewHref('matokeo-kidato-cha-pili-2026')} onClick={(e) => handleFooterAnchorClick(e, 'matokeo-kidato-cha-pili-2026')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Matokeo Kidato cha Pili 2026' : 'Form Two Results 2026'}</a></li>
              <li><a href={getViewHref('matokeo-darasa-la-nne-2026')} onClick={(e) => handleFooterAnchorClick(e, 'matokeo-darasa-la-nne-2026')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Matokeo Darasa la Nne 2026' : 'Standard Four Results 2026'}</a></li>
              <li><a href={getViewHref('matokeo-kidato-cha-nne-2026')} onClick={(e) => handleFooterAnchorClick(e, 'matokeo-kidato-cha-nne-2026')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Matokeo Kidato cha Nne 2026' : 'Form Four Results 2026'}</a></li>
              <li><a href={getViewHref('selections')} onClick={(e) => handleFooterAnchorClick(e, 'selections')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Uchaguzi Kidato cha 1 & 5' : 'Form One & Five Selections'}</a></li>
              <li><a href={getViewHref('scholarships')} onClick={(e) => handleFooterAnchorClick(e, 'scholarships')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Udhamini wa Masomo (240+)' : 'Global Scholarships (240+)'}</a></li>
              <li><a href={getViewHref('library')} onClick={(e) => handleFooterAnchorClick(e, 'library')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Maktaba ya Vitabu & Nyenzo' : 'Books & Resource Library'}</a></li>
              <li><a href={getViewHref('mwalimu-hub')} onClick={(e) => handleFooterAnchorClick(e, 'mwalimu-hub')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Kituo cha Walimu' : 'Teachers’ Resource Centre'}</a></li>
              <li><a href={getViewHref('matangazo')} onClick={(e) => handleFooterAnchorClick(e, 'matangazo')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Habari za Elimu & Taarifa' : 'Education News & Updates'}</a></li>
              <li><a href={getViewHref('about')} onClick={(e) => handleFooterAnchorClick(e, 'about')} className="footer-link-glide hover:text-white transition-colors cursor-pointer">{language === 'sw' ? 'Kuhusu Sisi' : 'About Us'}</a></li>
              <li>
                <a
                  href="https://portal.lupanulla.co.tz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link-glide group inline-flex items-center gap-1.5 text-[#FEF08A] hover:text-white font-semibold transition-colors cursor-pointer"
                >
                  <span>{language === 'sw' ? 'Mfumo wa Shule' : 'School Portal'}</span>
                  <ExternalLink size={12} className="shrink-0 icon-arrow-glide" />
                </a>
              </li>
              <li>
                <a
                  href={getViewHref('contact')}
                  onClick={(e) => handleFooterAnchorClick(e, 'contact')}
                  className="footer-link-glide hover:text-white transition-colors cursor-pointer"
                >
                  {language === 'sw' ? 'Wasiliana Nasi' : 'Contact Us'}
                </a>
              </li>
            </ul>
          </ScrollStaggerItem>

          {/* Column 3: Educational Categories */}
          <ScrollStaggerItem>
            <h4 className="font-display font-semibold text-[13px] text-[#FEF08A] uppercase tracking-wider mb-4">
              {language === 'sw' ? 'Ngazi za Elimu' : 'Education Categories'}
            </h4>
            <ul className="space-y-2.5 text-[14px]">
              {EDUCATION_CATEGORIES.map((cat) => {
                const targetView = `category-${cat.slug}`;
                return (
                  <li key={cat.slug}>
                    <a
                      href={getViewHref(targetView)}
                      onClick={(e) => handleFooterAnchorClick(e, targetView)}
                      className="footer-link-glide hover:text-white transition-colors cursor-pointer text-left"
                    >
                      {language === 'sw' ? cat.swahiliTitle : cat.title}
                    </a>
                  </li>
                );
              })}
            </ul>
          </ScrollStaggerItem>

          {/* Column 4: Contact & Support */}
          <ScrollStaggerItem className="space-y-4">
            <h4 className="font-display font-semibold text-[13px] text-[#FEF08A] uppercase tracking-wider">
              {language === 'sw' ? 'Taarifa za Mawasiliano' : 'Contact Information'}
            </h4>
            <div className="space-y-2 text-[14px] text-slate-200/85">
              <p>{language === 'sw' ? 'Dar es Salaam, Jamhuri ya Muungano wa Tanzania' : 'Dar es Salaam, United Republic of Tanzania'}</p>
              <p>
                {language === 'sw' ? 'Barua pepe:' : 'Email:'}{' '}
                <a
                  href="mailto:info@lupanulla.co.tz"
                  className="text-white hover:underline break-all"
                >
                  info@lupanulla.co.tz
                </a>
              </p>
              <p>
                {language === 'sw' ? 'Huduma kwa Wateja:' : 'Support:'}{' '}
                <a
                  href="mailto:service@lupanulla.co.tz"
                  className="text-white hover:underline break-all"
                >
                  service@lupanulla.co.tz
                </a>
              </p>
              <p>{language === 'sw' ? 'Muda wa Majibu: Ndani ya saa 24–48' : 'Compliance Response: Within 24–48 hours'}</p>
            </div>

            <div className="flex flex-col gap-3 pt-1">
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('contact');
                }}
                className="ds-btn btn-action-lift btn-press btn-shimmer group w-full bg-[#16803C] hover:bg-[#15803D] text-white"
              >
                <Mail className="w-4 h-4 text-white shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{language === 'sw' ? 'Wasiliana Nasi / DMCA' : 'Contact Us / DMCA Takedown'}</span>
              </a>

              <a
                href="https://whatsapp.com/channel/0029Vb7zr5U0AgWJSliYQe2Q"
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn btn-action-lift btn-press group w-full bg-white/10 hover:bg-[#16803C] text-white"
              >
                <MessageCircle className="w-4 h-4 text-white shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{language === 'sw' ? 'Jiunge na Channel ya WhatsApp' : 'Join WhatsApp Updates Channel'}</span>
                <ExternalLink className="w-4 h-4 text-emerald-200 shrink-0 icon-arrow-glide" />
              </a>

              <a
                href="https://t.me/lupanullaelimuhub"
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn btn-action-lift btn-press group w-full bg-white/10 hover:bg-[#0088cc] text-white"
              >
                <MessageCircle className="w-4 h-4 text-white shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{language === 'sw' ? 'Jiunge na Channel ya Telegram' : 'Join Telegram Channel'}</span>
                <ExternalLink className="w-4 h-4 text-sky-200 shrink-0 icon-arrow-glide" />
              </a>

              <button
                type="button"
                onClick={() => setIsFeedbackOpen(true)}
                className="ds-btn btn-action-lift btn-press group w-full bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-blue-200 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{language === 'sw' ? 'Tuma Maoni au Omba Nyenzo' : 'Send Feedback or Request Material'}</span>
              </button>
            </div>
          </ScrollStaggerItem>
        </ScrollStagger>

        {/* Bottom Copyright & Policies */}
        <ScrollReveal
          direction="up"
          distance={10}
          delay={0.08}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-white/10 pt-6 mt-10 flex flex-col md:flex-row items-center justify-between gap-4 text-[13px] text-blue-200/75"
        >
          <p>
            &copy; {new Date().getFullYear()} Lupanulla Elimu Hub (Lupanulla Foundation).{' '}
            {language === 'sw' ? 'Haki zote zimehifadhiwa.' : 'All rights reserved.'}
          </p>
          <nav aria-label={language === 'sw' ? 'Viungo vya sheria na mawasiliano' : 'Footer legal and contact links'} className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-medium">
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('privacy-policy');
              }}
              className="footer-link-glide hover:text-white hover:underline transition-colors cursor-pointer"
            >
              {language === 'sw' ? 'Sera ya Faragha' : 'Privacy Policy'}
            </a>
            <a
              href="/dmca"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('dmca');
              }}
              className="footer-link-glide hover:text-white hover:underline transition-colors cursor-pointer"
            >
              {language === 'sw' ? 'DMCA / Hakimiliki' : 'DMCA / Copyright'}
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('terms');
              }}
              className="footer-link-glide hover:text-white hover:underline transition-colors cursor-pointer"
            >
              {language === 'sw' ? 'Vigezo na Masharti' : 'Terms & Conditions'}
            </a>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('contact');
              }}
              className="footer-link-glide hover:text-white hover:underline transition-colors cursor-pointer"
            >
              {language === 'sw' ? 'Wasiliana Nasi' : 'Contact Us'}
            </a>
            <a
              href={getViewHref('about')}
              onClick={(e) => handleFooterAnchorClick(e, 'about')}
              className="footer-link-glide hover:text-white hover:underline transition-colors cursor-pointer"
            >
              {language === 'sw' ? 'Kuhusu Sisi' : 'About Us'}
            </a>
          </nav>
        </ScrollReveal>
      </footer>

      {/* FULL-SCREEN LOGIN / SIGNUP PAGE */}
      {showSignInModal && (
        <Suspense fallback={null}>
          <LoginPageView
            onClose={() => {
              if (!authLoading) {
                if (authTab === 'verify') {
                  sessionStorage.setItem('lupanulla-otp-skipped', 'true');
                  setOtpSkipped(true);
                }
                setShowSignInModal(false);
                if (window.location.hash === '#login' || window.location.hash === '#signup') {
                  window.history.replaceState(null, '', window.location.pathname);
                }
              }
            }}
            language={language}
            authTab={authTab}
            setAuthTab={setAuthTab}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            fullName={fullName}
            setFullName={setFullName}
            phone={phone}
            setPhone={setPhone}
            authError={authError}
            setAuthError={(val) => {
              setAuthError(val);
              if (!val) setGoogleFallbackSuggested(false);
            }}
            googleFallbackSuggested={googleFallbackSuggested}
            authLoading={authLoading}
            otpSuccessMessage={otpSuccessMessage}
            setOtpSuccessMessage={setOtpSuccessMessage}
            linkSentMessage={linkSentMessage}
            setLinkSentMessage={setLinkSentMessage}
            emailConfirmRequired={emailConfirmRequired}
            emailConfirmValue={emailConfirmValue}
            setEmailConfirmValue={setEmailConfirmValue}
            emailLinkVerifying={emailLinkVerifying}
            emailLinkError={emailLinkError}
            completeEmailLinkSignIn={completeEmailLinkSignIn}
            handleGoogleSignIn={handleGoogleSignIn}
            handleEmailAuthSubmit={handleEmailAuthSubmit}
            handleForgotPassword={handleForgotPassword}
            handleSendEmailLink={handleSendEmailLink}
            unverifiedEmail={unverifiedEmail}
            simulatedOtp={simulatedOtp}
            otpInput={otpInput}
            setOtpInput={setOtpInput}
            otpResending={otpResending}
            handleVerifyOtp={handleVerifyOtp}
            handleAutoVerify={handleAutoVerify}
            handleResendOtp={handleResendOtp}
            handleOtpResetSignOut={async () => {
              setAuthError(null);
              setOtpSuccessMessage(null);
              setOtpInput('');
              try {
                await auth.signOut();
              } catch (e) {
                console.error(e);
              }
              setAuthTab('login');
            }}
            onOpenPolicy={(doc) => setActivePolicyDoc(doc)}
          />
        </Suspense>
      )}

      {/* ── POLICY AND TERMS MODAL (Sera ya Faragha na Vigezo) ── */}
      {activePolicyDoc && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
            onClick={closePolicyDoc}
          ></div>
          
          <div className="relative bg-white border border-slate-100 w-full max-w-2xl rounded-3xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-fade-in z-[190] text-slate-800">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-50 text-cyan-600 rounded-xl">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base uppercase text-slate-900 leading-none">
                    {activePolicyDoc === 'privacy' 
                      ? (language === 'sw' ? 'Sera ya Faragha' : 'Privacy Policy') 
                      : (language === 'sw' ? 'Vigezo na Masharti' : 'Terms & Conditions')
                    }
                  </h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
                    {language === 'sw' ? 'Marekebisho ya mwisho: Julai 2026' : 'Last updated: July 2026'}
                  </p>
                </div>
              </div>
              <button
                onClick={closePolicyDoc}
                className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content Body (Scrollable) */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
              {activePolicyDoc === 'privacy' ? (
                // PRIVACY POLICY CONTENT
                language === 'sw' ? (
                  <div className="space-y-4">
                    <p className="text-slate-800 font-medium">
                      Karibu kwenye Lupanulla Elimu Hub. Tunaheshimu sana faragha yako na tumejitolea kulinda taarifa zako binafsi unapotumia jukwaa letu. Sera hii ya faragha inaeleza jinsi tunavyokusanya, kutumia, na kulinda taarifa zako.
                    </p>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        1. Taarifa Tunazokusanya (Data Collection)
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Tunapata taarifa binafsi kama barua pepe (email), jina kamili, na namba ya simu unapojisajili, unapotuma kazi, au unapojiunga na mpango vya Premium. Taarifa hizi huhifadhiwa kwa njia salama kwa kutumia mifumo iliyothibitishwa ya Google Firebase na Cloud Firestore.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        2. Matumizi ya Taarifa (How We Use It)
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Tunatumia taarifa zako kukupa huduma stahiki, ikiwemo kukuruhusu kupakua nyaraka za mitaala, kuingiliana na msaidizi mahiri wa akili ya bandia (Lupanulla AI), kufuatilia maendeleo ya kimasomo kwenye "Leaderboard", na kukutumia ujumbe muhimu wa kiutendaji.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        3. Usalama wa Malipo na Miamala
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Malipo yote ya Premium na vitabu vya duka yanathibitishwa kupitia namba ya muamala (Transaction ID / Ref) pekee. Lupanulla Hub haihifadhi, haisomi, na haitakaa iitishe namba yako ya siri ya huduma za kifedha (M-Pesa, Tigo Pesa au Airtel Money). Malipo yanashughulikiwa salama kwa mawasiliano rasmi.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        4. Google AdSense na Washirika wa Matangazo
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Tunatumia matangazo ya Google AdSense na washirika wengine kuonyesha matangazo kwenye jukwaa ili kugharamia mitambo yetu (hosting servers) na kuendelea kutoa notisi bora bila malipo. Google inaweza kutumia kuki (cookies) kuonyesha matangazo yanayokidhi matakwa yako ya kivinjari.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        5. Mabadiliko ya Sera Hii
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Tunaweza kuboresha sera hii mara kwa mara ili kuendana na mabadiliko ya kisheria na teknolojia. Tutaweka tarehe ya maboresho juu ya ukurasa huu mara marekebisho yanapofanyika.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-slate-800 font-medium">
                      Welcome to Lupanulla Elimu Hub. We highly respect your privacy and are committed to safeguarding your personal information. This privacy policy describes how we collect, use, and protect your data.
                    </p>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        1. Information We Collect
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        We collect personal information such as your email address, full name, and phone number when you sign up, upload content, or subscribe to our Premium packages. This data is securely stored using certified Google Firebase and Cloud Firestore infrastructure.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        2. How We Use Your Information
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Your information is used to provide you with school resources, allow unlimited downloads of academic notes and past papers, support interaction with our AI tutor (Lupanulla AI), track learning rewards on the Leaderboard, and communicate crucial account updates.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        3. Transaction and Mobile Money Security
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        All payments for premium materials are verified solely through the receipt of mobile money Transaction IDs. Lupanulla Hub never saves, intercepts, or asks for your mobile money secret PIN. All transactions are handled securely through trusted direct verification channels.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                        4. Google AdSense and Third-Party Advertising
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        We display Google AdSense ads and work with external ad networks to monetize content. This revenue allows us to maintain cloud servers and keep core educational resources free. Google may use cookies to serve personalized ads based on your web activity.
                      </p>
                    </div>
                  </div>
                )
              ) : (
                // TERMS AND CONDITIONS CONTENT
                language === 'sw' ? (
                  <div className="space-y-4">
                    <p className="text-slate-800 font-medium">
                      Kwa kutumia jukwaa la Lupanulla Elimu Hub, unakubaliana na vigezo na masharti haya ya matumizi. Tafadhali soma kwa makini kabla ya kuendelea kutumia mifumo yetu.
                    </p>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        1. Matumizi ya Maudhui na Hakimiliki
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Nyaraka zote, mitihani, na notisi zinazopatikana kwenye jukwaa hili ni kwa ajili ya matumizi yako binafsi ya kimasomo tu. Ni marufuku kabisa kunakili, kuchapisha upya kibiashara, au kusambaza vitabu na notisi hizi kwenye mifumo mingine bila kupata kibali cha maandishi kutoka Lupanulla Foundation.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        2. Uanachama wa Premium na Malipo
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Unapojiunga na kifurushi cha Premium, utapata uwezo vya kudownload PDF bila kikomo na huduma ya msaidizi wa akili mnemba ya Lupanulla AI. Malipo yanayofanywa kwa ajili ya uanachama wa Premium au ununuzi vya vitabu ni ya mwisho na hayarudishwi (Non-refundable) pindi tu huduma inapowezeshwa kwenye akaunti yako.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        3. Sheria za Tabia na Michango (Forum Rules)
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Watumiaji wanaweza kuchangia mijadala ya kimasomo au kupakia faili. Ni marufuku kupakia nyaraka zenye kashfa, lugha isiyo ya maadili, maudhui yasiyo ya kimasomo, au nyaraka zinazokiuka hakimiliki. Lupanulla Foundation ina haki ya kufuta maudhui hayo na kuzuia akaunti ya mtumiaji husika bila taarifa.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        4. Ukomo wa Dhima (Disclaimer)
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Maudhui yote na notisi zimeandaliwa kwa uangalifu mkubwa na walimu wetu. Hata hivyo, mtaala unaweza kubadilika na msaidizi wetu wa Lupanulla AI anaweza kutoa majibu yenye hitilafu wakati mwingine. Mtumiaji anashauriwa kutumia maudhui haya sambamba na miongozo rasmi ya Wizara ya Elimu na Baraza la Mitihani la Tanzania (NECTA).
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-slate-800 font-medium">
                      By accessing and using Lupanulla Elimu Hub, you agree to comply with and be bound by the following terms and conditions of service. Please review them carefully.
                    </p>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        1. Use of Educational Resources and Copyrights
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        All examination materials, notes, booklets, and files provided on this hub are strictly for individual educational purposes. Commercial redistribution, unauthorized re-publishing, or mass sharing of these materials without written consent from Lupanulla Foundation is strictly prohibited.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        2. Premium Membership and Refund Policy
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        Subscribing to a Premium package grants you unlimited downloads of PDFs and full interaction with our AI-powered tutor (Lupanulla AI). All payments made towards Premium plans or book orders are final and completely non-refundable once the service is activated.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        3. User Contributions & Upload Rules
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        When contributing to forums or uploading study papers, users are prohibited from uploading offensive content, non-educational files, or copyrighted material. We reserve the right to remove any inappropriate content and suspend accounts violating these terms.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-display font-extrabold text-xs uppercase text-slate-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        4. Disclaimer of Warranties & Liability
                      </h4>
                      <p className="text-slate-500 text-xs pl-3">
                        While our educators make every effort to keep materials accurate, curricula evolve and the Lupanulla AI assistant may occasionally output errors. Users are encouraged to utilize these tools in conjunction with official NECTA syllabus guidelines.
                      </p>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Footer buttons of Modal */}
            <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={closePolicyDoc}
                className="px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs tracking-tight transition-all cursor-pointer shadow-md"
              >
                {language === 'sw' ? 'Nimeelewa na Kukubali' : 'I Understand & Accept'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Channel Button */}
      <AnimatePresence>
        {showWhatsAppFloating && activeView !== 'reader' && (
          <motion.div
            id="floating-whatsapp-container"
            initial={{ opacity: 0, y: 50, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.8 }}
            transition={{
              type: "spring",
              stiffness: 260,
              damping: 20,
              delay: 0.3
            }}
            className={`fixed ${showCookieConsent ? 'bottom-36 md:bottom-6' : 'bottom-6'} left-3 sm:left-6 max-w-[calc(100vw-1.5rem)] z-40 flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full p-1.5 shadow-2xl shadow-emerald-600/40 border border-emerald-400/40 transition-all duration-500 animate-bounce-in-up`}
          >
            <a
              href="https://whatsapp.com/channel/0029Vb7zr5U0AgWJSliYQe2Q"
              target="_blank"
              rel="noopener noreferrer"
              id="floating-whatsapp-btn"
              className="group flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-white transition-all min-w-0"
              title={
                language === 'sw'
                  ? 'Jiunge na WhatsApp Channel ya Lupanulla Elimu Hub'
                  : 'Join the Lupanulla Elimu Hub WhatsApp Channel'
              }
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
              </span>
              <MessageCircle size={17} className="text-white shrink-0 fill-current" />
              <span className="hidden sm:inline-block tracking-tight whitespace-nowrap">WhatsApp Channel:</span>
              <span className="bg-white/20 px-2 sm:px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider text-white group-hover:bg-white group-hover:text-emerald-700 transition-colors whitespace-nowrap">
                <span className="whatsapp-btn-label-full">{language === 'sw' ? 'Jiunge Sasa' : 'Join Now'}</span>
                <span className="whatsapp-btn-label-short">{language === 'sw' ? 'Jiunge' : 'Join'}</span>
              </span>
            </a>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setShowWhatsAppFloating(false);
              }}
              className="p-1.5 hover:bg-white/20 rounded-full text-white/80 hover:text-white transition-colors cursor-pointer"
              title={language === 'sw' ? 'Funga kitufe hiki cha WhatsApp' : 'Dismiss WhatsApp button'}
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Lupanulla AI Assistant (Bottom Right) */}
      <FloatingAiAssistant
        language={language}
        activeView={activeView}
        showCookieConsent={showCookieConsent}
        onNavigate={navigateTo}
        isLoggedIn={Boolean(user)}
      />

      {/* Cookie Consent Banner */}
      <AnimatePresence>
      {showCookieConsent && (
        <motion.div 
          id="cookie-consent-banner"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-[400px] bg-[#FFFDF2] rounded-xl border border-[#EFE2A6] shadow-lg p-4 sm:p-5 z-50 flex flex-col gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 bg-[#FBF4C8] text-[#0F3D75] rounded-lg shrink-0">
              <Cookie size={18} />
            </div>
            <div className="space-y-1">
              <h4 className="font-display font-bold text-slate-900 text-sm">
                {language === 'sw' ? 'Taarifa ya Vidakuzi (Cookies)' : 'Cookie Consent Notice'}
              </h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                {language === 'sw'
                  ? 'Lupanulla Elimu Hub inatumia vidakuzi (cookies) kuboresha usomaji, usalama wa akaunti, na matangazo ya Google AdSense.'
                  : 'Lupanulla Elimu Hub uses cookies to enhance learning, account security, and Google AdSense ads.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAD98B]/60">
            <button
              type="button"
              onClick={() => setActivePolicyDoc('privacy')}
              className="text-xs font-medium text-[#0F3D75] hover:underline cursor-pointer"
            >
              {language === 'sw' ? 'Sera ya Faragha' : 'Privacy Policy'}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeclineCookies}
                className="btn-press px-3 py-1.5 rounded-md border border-[#EAD98B] bg-white hover:bg-[#FBF4C8]/50 text-slate-700 text-xs font-medium cursor-pointer"
              >
                {language === 'sw' ? 'Kataa' : 'Decline'}
              </button>
              <button
                type="button"
                onClick={handleAcceptCookies}
                className="btn-press px-3.5 py-1.5 rounded-md bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
              >
                {language === 'sw' ? 'Kubali' : 'Accept'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      <GlobalToastHost />
    </div>
    </MotionConfig>
  );
}
