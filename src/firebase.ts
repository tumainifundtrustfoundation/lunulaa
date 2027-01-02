import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from 'firebase/app-check';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signInAnonymously
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  updateDoc,
  addDoc,
  deleteDoc,
  deleteField,
  increment,
  arrayUnion,
  arrayRemove,
  orderBy,
  onSnapshot,
  memoryLocalCache,
  getDocFromServer,
  enableNetwork,
  serverTimestamp,
  startAfter,
  writeBatch,
  getCountFromServer,
  documentId,
  QueryDocumentSnapshot,
  DocumentData,
  Firestore
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { UserProfile, DocumentMetadata, Comment, UserRole, SubscriptionTier, DocumentStatus, Announcement, Product, Video, Order, AppNotification, Feedback, Certificate, ExamResult, AuditLog, SystemConfig, EducationalResource, HighlightAnnotation, PDFPageNote, VocabularyItem, UserBookmark, WebsiteNews, PaymentTransaction, QuickBuyOrder, NectaProgress, StudyEvent, SiteContentEntry, SiteContentSectionType } from './types';
import { sanitizeRichHtml, extractPlainText } from './utils/richText';
import firebaseConfig from '../firebase-applet-config.json';
import {
  getResilientFirestoreSettings,
  isOfflineConnectivityError,
  isPreviewIframeHost,
  resolveFirestoreDatabaseId,
  shouldActivateAppCheck,
} from './utils/firestoreInitConfig';

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Initialize Firebase App Check (reCAPTCHA Enterprise) exactly once in browsers,
// immediately after initializeApp and before accessing any Firebase services.
export let appCheck: AppCheck | null = null;
const appCheckSiteKey =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env
      ?.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY?.trim()) ||
  (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey?.trim() ||
  '';

const forceAppCheckInDev =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_ENABLE_APP_CHECK_IN_DEV === 'true';

if (
  typeof window !== 'undefined' &&
  appCheckSiteKey &&
  shouldActivateAppCheck(window.location.hostname, forceAppCheckInDev)
) {
  const globalScope = globalThis as typeof globalThis & { __lupanullaAppCheck?: AppCheck };
  if (globalScope.__lupanullaAppCheck) {
    appCheck = globalScope.__lupanullaAppCheck;
  } else {
    try {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
      globalScope.__lupanullaAppCheck = appCheck;
    } catch (error) {
      console.warn('Firebase App Check initialization skipped:', error);
    }
  }
}

export const auth = getAuth(app);
export const storage = getStorage(app);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isAnalyticsSupported()
    .then((supported) => {
      if (supported && (firebaseConfig as { measurementId?: string }).measurementId) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics is optional; ignore blocked trackers / unsupported contexts
    });
}

// Initialize Firestore with browser-only auto-detect long-polling (empty defaults in Node.js)
// and in-memory cache so normal networks get fast WebChannel streaming while sandboxed
// iframes/proxies automatically fall back to long-polling without IndexedDB deadlocks.
const dbId = resolveFirestoreDatabaseId((firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId);

let dbInstance: Firestore;
try {
  const browserHostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
  const firestoreSettings = {
    ...getResilientFirestoreSettings(typeof window !== 'undefined', browserHostname),
    localCache: memoryLocalCache(),
  } as Parameters<typeof initializeFirestore>[1];
  dbInstance = dbId
    ? initializeFirestore(app, firestoreSettings, dbId)
    : initializeFirestore(app, firestoreSettings);
} catch {
  // Fallback if Firestore was already initialized on this app instance (e.g. hot reload)
  dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
}

export const db = dbInstance;

// Validate Connection to Firestore (Skill Requirement)
let connectionCheckStarted = false;
let connectionCheckCompleted = false;
let connectionRetryAttempts = 0;
const MAX_CONNECTION_RETRIES = 2;

function markFirestoreReachable(): void {
  connectionCheckCompleted = true;
  connectionRetryAttempts = 0;
}

async function testConnection(): Promise<void> {
  if (connectionCheckStarted || connectionCheckCompleted) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  connectionCheckStarted = true;

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    markFirestoreReachable();
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
    // PERMISSION_DENIED proves the backend responded and is reachable.
    if (code === 'permission-denied') {
      markFirestoreReachable();
      return;
    }
    if (isOfflineConnectivityError(error)) {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        if (typeof window !== 'undefined' && connectionRetryAttempts < MAX_CONNECTION_RETRIES) {
          connectionRetryAttempts += 1;
          const retryDelayMs = 15000 * connectionRetryAttempts;
          setTimeout(() => {
            if (!connectionCheckCompleted && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
              enableNetwork(db)
                .catch(() => {})
                .finally(() => {
                  void testConnection();
                });
            }
          }, retryDelayMs);
        } else {
          console.warn('Firestore backend unreachable right now; operating with offline fallback.');
        }
      }
    }
  } finally {
    connectionCheckStarted = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    connectionRetryAttempts = 0;
    enableNetwork(db)
      .then(() => {
        if (!connectionCheckCompleted) {
          void testConnection();
        }
      })
      .catch(() => {});
  });

  // Defer connection probe so initial portal queries establish the first channel cleanly.
  // If any earlier query succeeds, markFirestoreReachable() skips this redundant probe.
  setTimeout(() => {
    void testConnection();
  }, 6000);
}

// --- Firestore Error Handling (Skill Requirement) ---
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
// ----------------------------------------------------

// Configure standard Web Google Auth Provider (email & profile only, no Workspace scopes)
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// In-memory token cache
let cachedAccessToken: string | null = null;
let isSigningIn = false;

/**
 * Detect restricted in-app WebViews (WhatsApp, Facebook, Instagram, TikTok, etc.)
 * where Google login popups are frequently blocked or closed immediately.
 */
export const isInAppBrowser = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|WhatsApp|BytedanceWebview|TikTok|musical_ly|Line\/|Snapchat|MicroMessenger|Twitter|; wv\)/i.test(ua);
};

/**
 * Custom error helper that flags Google login failures so the UI can show
 * one-tap buttons to switch to Email & Password or Email Link.
 */
const createGoogleFallbackError = (message: string, code: string): Error & { code: string; isGoogleLoginFallback: true } => {
  const error = new Error(message) as Error & { code: string; isGoogleLoginFallback: true };
  error.code = code;
  error.isGoogleLoginFallback = true;
  return error;
};

/**
 * Complete a pending Google signInWithRedirect flow on page load (public domains).
 */
export const completeGoogleRedirectSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (typeof window === 'undefined' || isPreviewIframeHost(window.location.hostname)) {
    return null;
  }
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken || '';
    cachedAccessToken = token || null;
    void ensureUserProfile(result.user, result.user.displayName || 'Mwanafunzi Lupanulla').catch(() => {});
    return { user: result.user, accessToken: token };
  } catch (err: any) {
    console.warn('Google Redirect Result Warning:', err);
    if (err?.code === 'auth/unauthorized-domain') {
      throw createGoogleFallbackError(
        'Kuingia kwa Google hakupatikani kwa sasa hapa. Tafadhali ingia kwa Barua Pepe na Nenosiri au Email Link hapa chini.',
        err.code
      );
    }
    return null;
  }
};

/**
 * Standard Web Sign-In with Google.
 * Keeps signInWithPopup inside AI Studio preview iframes; on normal public domains,
 * automatically falls back to same-page signInWithRedirect when inside in-app browsers
 * or when a browser blocks the popup window.
 */
export const signInWithGoogle = async (): Promise<{ user: User; accessToken: string } | null> => {
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isPreview = isPreviewIframeHost(host);
  const popupOpenedAt = Date.now();

  try {
    isSigningIn = true;

    // On public domains inside WhatsApp/Facebook/Instagram/TikTok WebViews, use redirect directly
    if (!isPreview && isInAppBrowser()) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }

    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken || '';
    cachedAccessToken = token || null;

    // Sync user profile in the background so login never stalls waiting on Firestore
    void ensureUserProfile(result.user, result.user.displayName || 'Mwanafunzi Lupanulla').catch(() => {});

    return { user: result.user, accessToken: token };
  } catch (err: any) {
    console.warn('Google Sign In Error:', err);

    const code = err?.code || '';
    const closedInstantly = code === 'auth/popup-closed-by-user' && Date.now() - popupOpenedAt < 1500;
    const canFallbackToRedirect =
      !isPreview &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        closedInstantly);

    if (canFallbackToRedirect) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return null;
      } catch (redirectErr: any) {
        console.warn('Google Redirect Fallback Error:', redirectErr);
        throw createGoogleFallbackError(
          'Kuingia kwa Google hakukukamilika kwenye kivinjari hiki. Tumia Barua Pepe na Nenosiri au Email Link hapa chini.',
          redirectErr?.code || code
        );
      }
    }

    if (code === 'auth/popup-closed-by-user') {
      throw createGoogleFallbackError(
        'Dirisha la Google limefungwa kabla ya kumaliza. Jaribu tena, au ingia kirahisi kwa Barua Pepe au Email Link.',
        code
      );
    } else if (code === 'auth/cancelled-popup-request') {
      throw createGoogleFallbackError(
        'Ombi la kuingia limeghairiwa. Bonyeza mara moja kujaribu tena, au tumia Barua Pepe hapa chini.',
        code
      );
    } else if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      throw createGoogleFallbackError(
        'Kivinjari hiki kimeshindwa kufungua ukurasa wa Google. Usiwe na wasiwasi — ingia kirahisi kwa Barua Pepe au Email Link hapa chini.',
        code
      );
    } else if (code === 'auth/unauthorized-domain' || (err.message && err.message.includes('auth/unauthorized-domain'))) {
      if (isPreview) {
        throw createGoogleFallbackError(
          `Kuingia kwa Google hakupatikani kwenye preview hii (${host}). Tumia Barua Pepe na Nenosiri au Email Link hapa chini, au ongeza kikoa hiki kwenye Firebase Authorized Domains.`,
          'auth/unauthorized-domain'
        );
      }
      throw createGoogleFallbackError(
        'Kuingia kwa Google hakupatikani kwa sasa hapa. Tafadhali ingia kwa Barua Pepe na Nenosiri au Email Link hapa chini.',
        'auth/unauthorized-domain'
      );
    }

    throw err;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Custom sign in anonymously as a Guest student
 */
export const signInAsGuest = async (): Promise<User | null> => {
  try {
    const result = await signInAnonymously(auth);
    void updateProfile(result.user, { displayName: 'Mgeni Lupanulla' }).catch(() => {});
    void ensureUserProfile(result.user, 'Mgeni Lupanulla').catch(() => {});
    return result.user;
  } catch (err: any) {
    if (err.code === 'auth/admin-restricted-operation' || err.code === 'auth/operation-not-allowed') {
      console.warn('Firebase Anonymous Auth is disabled on Firebase Console (admin-restricted-operation). App will use local guest profile fallback.');
      return null;
    }
    console.warn('Guest Sign In warning:', err?.message || err);
    return null;
  }
};

/**
 * Sign out of Firebase and clear cached token
 */
export const logoutUser = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

/**
 * Retrieve the current cached access token (or prompt re-login if expired/missing)
 */
export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

/**
 * Setup access token manually (for debugging or direct updates)
 */
export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

/**
 * Submits student feedback to Firestore
 */
export const submitFeedback = async (feedback: Omit<Feedback, 'id' | 'createdAt' | 'status'>): Promise<string> => {
  const path = 'feedback';
  try {
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, {
      ...feedback,
      createdAt: Date.now(),
      status: 'new'
    });
    return docRef.id;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
};

/**
 * Helper to ensure a profile exists in Firestore for the authenticated user
 */
export const ensureUserProfile = async (user: User, displayName: string, additionalFields?: Partial<UserProfile>): Promise<UserProfile> => {
  const emailLower = user.email?.toLowerCase() || '';
  const isSuperAdmin =
    user.uid === 'a9wJ0DcKpkN9I9iyO2yQzcI7VlT2' ||
    user.uid === '2kxE0xjceygcSpgWjkaWNYlcqWE3' ||
    emailLower === 'lupanulla.co.tz@gmail.com' ||
    emailLower === 'tumainifundtrustfoundation@gmail.com';
  
  // Google sign in or anonymous guest sign in should be pre-verified. 
  // Custom email/password signups should specify emailVerified: false in additionalFields.
  const defaultVerified = user.emailVerified || user.isAnonymous || false;

  const profile: UserProfile = {
    uid: user.uid,
    name: displayName,
    email: user.email || '',
    role: isSuperAdmin ? 'super_admin' : 'student',
    subscription: isSuperAdmin ? 'premium' : 'free',
    createdAt: Date.now(),
    emailVerified: defaultVerified,
    xp: 0,
    studyTime: 0,
    ...additionalFields
  };

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      // If super_admin, always ensure they are super_admin and have premium subscription
      if (isSuperAdmin && (existing.role !== 'super_admin' || existing.subscription !== 'premium')) {
        const updates: Partial<UserProfile> = {};
        if (existing.role !== 'super_admin') updates.role = 'super_admin';
        if (existing.subscription !== 'premium') updates.subscription = 'premium';
        await updateDoc(userRef, updates);
        existing.role = 'super_admin';
        existing.subscription = 'premium';
      }
      return existing;
    }
    
    await setDoc(userRef, profile);
  } catch (err: any) {
    console.warn('ensureUserProfile offline/network fallback triggered:', err.message || err);
  }
  
  return profile;
};

/**
 * User Bookmarks (Hifadhi)
 */
export const toggleBookmark = async (
  userId: string, 
  resource: { id: string; type: 'document' | 'exam' | 'video' | 'news'; title: string }
): Promise<boolean> => {
  const path = 'user_bookmarks';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId), where('resourceId', '==', resource.id));
    const snap = await getDocs(q);

    if (!snap.empty) {
      // Remove bookmark
      const bookmarkId = snap.docs[0].id;
      await deleteDoc(doc(db, path, bookmarkId));
      return false; // Not bookmarked anymore
    } else {
      // Add bookmark
      await addDoc(colRef, {
        userId,
        resourceId: resource.id,
        resourceTitle: resource.title,
        resourceType: resource.type,
        addedAt: Date.now()
      });
      return true; // Bookmarked
    }
  } catch (err: any) {
    console.error('toggleBookmark error:', err);
    return false;
  }
};

export const fetchUserBookmarks = async (userId: string): Promise<UserBookmark[]> => {
  const path = 'user_bookmarks';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId), orderBy('addedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as UserBookmark));
  } catch (err: any) {
    // Fallback if index not ready
    try {
      const colRef = collection(db, path);
      const q = query(colRef, where('userId', '==', userId));
      const snap = await getDocs(q);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() } as UserBookmark))
        .sort((a, b) => b.addedAt - a.addedAt);
    } catch (e) {
      console.error('fetchUserBookmarks error:', e);
      return [];
    }
  }
};

/**
 * Update user's profile metadata in Firestore
 */
export const updateUserProfile = async (uid: string, updates: Partial<UserProfile>): Promise<void> => {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, updates);
  } catch (err: any) {
    console.warn('updateUserProfile failed (likely offline):', err.message || err);
  }
};

/**
 * Award study points and track study time
 */
export const awardStudyPoints = async (uid: string, points: number, durationMinutes: number): Promise<void> => {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      xp: increment(points),
      studyTime: increment(durationMinutes)
    });
  } catch (err: any) {
    console.warn('awardStudyPoints offline/network fallback triggered:', err.message || err);
  }
};

/**
 * Fetch a user's profile from Firestore
 */
export const fetchUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err: any) {
    console.warn('fetchUserProfile offline/network fallback triggered:', err.message || err);
    return null;
  }
};

/**
 * Get all users (Admin only)
 */
export const fetchAllUsers = async (): Promise<UserProfile[]> => {
  const colRef = collection(db, 'users');
  const snap = await getDocs(colRef);
  return snap.docs.map(d => d.data() as UserProfile);
};

/**
 * Toggle a topic in user's favorites
 */
export const toggleTopicFavorite = async (uid: string, topicId: string, isAdding: boolean): Promise<void> => {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      favorites: isAdding ? arrayUnion(topicId) : arrayRemove(topicId)
    });
  } catch (err: any) {
    console.warn('toggleTopicFavorite failed:', err.message || err);
    throw err;
  }
};

const sanitizeFirestoreValue = (value: any): any => {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .map(sanitizeFirestoreValue)
      .filter((item) => item !== undefined);
  }
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) {
    const nextVal = sanitizeFirestoreValue(v);
    if (nextVal !== undefined) {
      cleaned[k] = nextVal;
    }
  }
  return cleaned;
};

const triggerSitemapRefresh = (): void => {
  if (typeof window === 'undefined') return;
  fetch('/api/sitemap/refresh', { method: 'POST' }).catch(() => {});
};

/**
 * Upload a document record to Firestore
 */
export const saveDocumentMetadata = async (
  docData: Omit<DocumentMetadata, 'id' | 'createdAt' | 'views' | 'status'> & { 
    status?: DocumentStatus,
    createdAt?: number,
    views?: number
  }
): Promise<string> => {
  if (!auth.currentUser) {
    throw new Error('Tafadhali ingia kwenye akaunti yako kwanza kabla ya kuhifadhi nyaraka. (Please sign in first.)');
  }

  const docRef = doc(collection(db, 'documents'));
  const raw: Record<string, any> = {
    ...docData,
    id: docRef.id,
    title: String(docData.title || '').trim().slice(0, 200),
    description: String(docData.description ?? '').trim().slice(0, 1000),
    category: String(docData.category || 'General').trim().slice(0, 100),
    fileId: String(docData.fileId || `doc-${Date.now()}`).trim(),
    driveUrl: String(docData.driveUrl || (docData as any).downloadUrl || '').trim(),
    uploadedBy: auth.currentUser.uid,
    uploadedByName: String(
      docData.uploadedByName || auth.currentUser.displayName || auth.currentUser.email || 'Msimamizi Lupanulla'
    ).trim().slice(0, 200) || 'Msimamizi Lupanulla',
    createdAt: docData.createdAt || Date.now(),
    views: 0,
    status: docData.status || 'pending',
    rating: typeof docData.rating === 'number' ? docData.rating : 5,
    downloadsCount: typeof docData.downloadsCount === 'number' ? docData.downloadsCount : 0,
  };

  if (typeof raw.documentExcerpt === 'string') {
    const trimmedExcerpt = raw.documentExcerpt.trim().slice(0, 1000);
    if (trimmedExcerpt) {
      raw.documentExcerpt = trimmedExcerpt;
    } else {
      delete raw.documentExcerpt;
    }
  }
  if (typeof raw.descriptionHtml === 'string') {
    raw.descriptionHtml = raw.descriptionHtml.slice(0, 50000);
  }
  if (raw.descriptionJson === null || typeof raw.descriptionJson !== 'object' || Array.isArray(raw.descriptionJson)) {
    delete raw.descriptionJson;
  }

  const fullDoc = sanitizeFirestoreValue(raw) as DocumentMetadata;
  try {
    await setDoc(docRef, fullDoc);
    invalidateDocumentsCache();
    triggerSitemapRefresh();
    return docRef.id;
  } catch (err: any) {
    console.error('saveDocumentMetadata failed:', err);
    if (err?.code === 'permission-denied') {
      const currentUser = auth.currentUser;
      if (!currentUser || currentUser.isAnonymous) {
        throw new Error(
          'Ruhusa imekataliwa: Umeingia kama Mgeni (Guest) au hujaingia kwenye akaunti. Tafadhali ingia kwa akaunti yako ya Google au Barua Pepe ili kupakia nyaraka.'
        );
      }
      if (fullDoc.status !== 'pending' && !currentUser.emailVerified) {
        throw new Error(
          `Ruhusa imekataliwa na Firestore: Akaunti yako (${currentUser.email || currentUser.uid}) haijathibitishwa kwenye Firebase Auth (emailVerified=false). Ingia kupitia Google Sign-In au thibitisha barua pepe yako, na hakikisha umechapisha Firestore Rules kwenye Firestore Database → Rules.`
        );
      }
      throw new Error(
        `Ruhusa imekataliwa na Firestore (permission-denied) kwa ${currentUser.email || currentUser.uid} (status: ${fullDoc.status}). Hakikisha umeweka na kubonyeza Publish kwenye Firestore Database → Rules.`
      );
    }
    throw err;
  }
};

/**
 * Get a specific document by its Firestore ID
 */
export const fetchDocumentById = async (id: string): Promise<DocumentMetadata | null> => {
  try {
    const docRef = doc(db, 'documents', id);
    const snap = await getDoc(docRef);
    return snap.exists() ? (snap.data() as DocumentMetadata) : null;
  } catch (err: any) {
    console.warn(`fetchDocumentById error for ${id} (likely offline):`, err.message || err);
    return null;
  }
};

/**
 * Increment views on a document
 */
export const incrementDocumentViews = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'documents', id);
    await updateDoc(docRef, { views: increment(1) });
  } catch (err: any) {
    console.warn(`incrementDocumentViews error for ${id} (likely offline):`, err.message || err);
  }
};

/**
 * Increment downloads on a document
 */
export const incrementDocumentDownloads = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'documents', id);
    await updateDoc(docRef, { downloadsCount: increment(1) });
  } catch (err: any) {
    console.warn(`incrementDocumentDownloads error for ${id} (likely offline):`, err.message || err);
  }
};

/**
 * Update document status or info
 */
export const updateDocument = async (id: string, updates: Partial<DocumentMetadata>): Promise<void> => {
  const raw: Record<string, any> = { ...updates };
  if (typeof raw.title === 'string') {
    raw.title = raw.title.trim().slice(0, 200);
  }
  if (typeof raw.description === 'string') {
    raw.description = raw.description.trim().slice(0, 1000);
  }
  if (typeof raw.documentExcerpt === 'string') {
    const trimmedExcerpt = raw.documentExcerpt.trim().slice(0, 1000);
    if (trimmedExcerpt) {
      raw.documentExcerpt = trimmedExcerpt;
    } else {
      delete raw.documentExcerpt;
    }
  }
  if (typeof raw.category === 'string') {
    raw.category = raw.category.trim().slice(0, 100);
  }
  if (typeof raw.descriptionHtml === 'string') {
    raw.descriptionHtml = raw.descriptionHtml.slice(0, 50000);
  }
  if (raw.descriptionJson === null || (raw.descriptionJson !== undefined && (typeof raw.descriptionJson !== 'object' || Array.isArray(raw.descriptionJson)))) {
    delete raw.descriptionJson;
  }

  const cleanedUpdates = sanitizeFirestoreValue(raw);
  try {
    const docRef = doc(db, 'documents', id);
    await updateDoc(docRef, cleanedUpdates);
    invalidateDocumentsCache();
    triggerSitemapRefresh();
  } catch (err: any) {
    console.error(`updateDocument error for ${id}:`, err?.message || err);
    if (err?.code === 'permission-denied') {
      throw new Error(
        'Ruhusa imekataliwa wakati wa kusasisha nyaraka (permission-denied). Hakikisha umeingia na akaunti sahihi.'
      );
    }
    throw err;
  }
};

/**
 * Delete a document from Firestore
 */
export const deleteDocumentMetadata = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'documents', id);
    await deleteDoc(docRef);
    invalidateDocumentsCache();
    triggerSitemapRefresh();
  } catch (err: any) {
    console.warn(`deleteDocumentMetadata error for ${id} (likely offline):`, err.message || err);
  }
};

const DOCUMENTS_CACHE_TTL_MS = 5 * 60 * 1000;
const COUNTS_CACHE_TTL_MS = 5 * 60 * 1000;
const documentsCache = new Map<string, { data: DocumentMetadata[]; fetchedAt: number }>();
const documentsInFlight = new Map<string, Promise<DocumentMetadata[]>>();
const docCountCache = new Map<string, { value: number; fetchedAt: number }>();
const docCountInFlight = new Map<string, Promise<number | null>>();
let practicalExamsCache: { data: DocumentMetadata[]; fetchedAt: number } | null = null;
let practicalExamsInFlight: Promise<DocumentMetadata[]> | null = null;
let categoryCountsCache: { data: Record<string, number>; fetchedAt: number } | null = null;
let categoryCountsInFlight: Promise<Record<string, number>> | null = null;

function getDocumentsCacheKey(filters?: {
  category?: string;
  uploadedBy?: string;
  status?: DocumentStatus;
}): string {
  return JSON.stringify({
    category: filters?.category || '',
    uploadedBy: filters?.uploadedBy || '',
    status: filters?.status || '',
  });
}

export function invalidateDocumentsCache(): void {
  documentsCache.clear();
  documentsInFlight.clear();
  docCountCache.clear();
  docCountInFlight.clear();
  practicalExamsCache = null;
  practicalExamsInFlight = null;
  categoryCountsCache = null;
  categoryCountsInFlight = null;
}

/**
 * Fetch list of documents with filters (deduplicated & briefly cached in memory)
 */
export const fetchDocuments = async (filters?: {
  category?: string;
  uploadedBy?: string;
  status?: DocumentStatus;
  maxLimit?: number;
}): Promise<DocumentMetadata[]> => {
  const path = 'documents';
  const effectiveLimit = filters?.maxLimit && filters.maxLimit > 0 ? Math.min(filters.maxLimit, 1000) : 250;
  const cacheKey = `${getDocumentsCacheKey(filters)}:lim=${effectiveLimit}`;
  const cached = documentsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < DOCUMENTS_CACHE_TTL_MS) {
    return cached.data;
  }

  const existingRequest = documentsInFlight.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async (): Promise<DocumentMetadata[]> => {
    try {
      const colRef = collection(db, path);
      let q = query(colRef);

      if (filters?.category) {
        q = query(q, where('category', '==', filters.category));
      }
      if (filters?.uploadedBy) {
        q = query(q, where('uploadedBy', '==', filters.uploadedBy));
      }
      if (filters?.status) {
        q = query(q, where('status', '==', filters.status));
      }
      // Safe bound so loading a view never downloads 7,000+ documents in one request
      q = query(q, limit(effectiveLimit));

      const snap = await getDocs(q);
      markFirestoreReachable();
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as DocumentMetadata));
      documentsCache.set(cacheKey, { data: list, fetchedAt: Date.now() });
      return list;
    } catch (err: any) {
      if (err.code === 'permission-denied') {
        console.warn('fetchDocuments: Permission denied. Access restricted or user not signed in.');
        return [];
      }

      if (err.code === 'failed-precondition' || (err.message && err.message.includes('index'))) {
        console.warn('Firestore index missing for complex query, falling back to simple bounded query.');
        try {
          const simpleQ = query(collection(db, path), where('status', '==', 'approved'), limit(effectiveLimit));
          const snap = await getDocs(simpleQ);
          return snap.docs.map(d => ({ id: d.id, ...d.data() } as DocumentMetadata));
        } catch {
          return cached?.data || [];
        }
      }

      if (isOfflineConnectivityError(err)) {
        return cached?.data || [];
      }

      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Just log and return empty to avoid crashing UI
      }
      return cached?.data || [];
    } finally {
      documentsInFlight.delete(cacheKey);
    }
  })();

  documentsInFlight.set(cacheKey, request);
  return request;
};

export interface DocumentPageFilters {
  status?: DocumentStatus;
  documentType?: string;
  category?: string;
  categorySlug?: string;
  educationLevel?: string;
  classLevel?: string;
  subject?: string;
  examinationType?: string;
  year?: number;
  importSource?: string;
}

export interface DocumentPageResult {
  items: DocumentMetadata[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  usedFallbackOrder?: boolean;
}

const documentsPageInFlight = new Map<string, Promise<DocumentPageResult>>();

/**
 * Deterministic cursor-based pagination for large (7,000+) document collections.
 * Uses composite indexes when available and gracefully falls back to documentId()
 * ordering if indexes are still building in Firebase Console.
 */
export const fetchDocumentsPage = async (
  filters: DocumentPageFilters = {},
  pageSize = 36,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null
): Promise<DocumentPageResult> => {
  const path = 'documents';
  const clampedSize = Math.max(1, Math.min(pageSize, 200));
  const inFlightKey = cursor === null
    ? `${JSON.stringify(filters)}:sz=${clampedSize}`
    : null;

  if (inFlightKey) {
    const existing = documentsPageInFlight.get(inFlightKey);
    if (existing) return existing;
  }

  const buildConstraints = (useCreatedAtOrder: boolean) => {
    const constraints: any[] = [];
    if (filters.status) constraints.push(where('status', '==', filters.status));
    if (filters.documentType) constraints.push(where('documentType', '==', filters.documentType));
    if (filters.category) constraints.push(where('category', '==', filters.category));
    if (filters.categorySlug) constraints.push(where('categorySlug', '==', filters.categorySlug));
    if (filters.educationLevel) constraints.push(where('educationLevel', '==', filters.educationLevel));
    if (filters.classLevel) constraints.push(where('classLevel', '==', filters.classLevel));
    if (filters.subject) constraints.push(where('subject', '==', filters.subject));
    if (filters.examinationType) constraints.push(where('examinationType', '==', filters.examinationType));
    if (typeof filters.year === 'number' && Number.isFinite(filters.year)) {
      constraints.push(where('year', '==', filters.year));
    }
    if (filters.importSource) constraints.push(where('importSource', '==', filters.importSource));

    if (useCreatedAtOrder) {
      constraints.push(orderBy('createdAt', 'desc'));
      constraints.push(orderBy(documentId(), 'desc'));
    } else {
      constraints.push(orderBy(documentId()));
    }
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    constraints.push(limit(clampedSize + 1));
    return constraints;
  };

  const request = (async (): Promise<DocumentPageResult> => {
    try {
      const q = query(collection(db, path), ...buildConstraints(true));
      const snap = await getDocs(q);
      markFirestoreReachable();
      const hasMore = snap.docs.length > clampedSize;
      const pageDocs = hasMore ? snap.docs.slice(0, clampedSize) : snap.docs;
      return {
        items: pageDocs.map((d) => ({ id: d.id, ...d.data() } as DocumentMetadata)),
        lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore,
        usedFallbackOrder: false,
      };
    } catch (err: any) {
      if (err?.code === 'failed-precondition' || String(err?.message || '').includes('index')) {
        try {
          const fallbackQ = query(collection(db, path), ...buildConstraints(false));
          const snap = await getDocs(fallbackQ);
          markFirestoreReachable();
          const hasMore = snap.docs.length > clampedSize;
          const pageDocs = hasMore ? snap.docs.slice(0, clampedSize) : snap.docs;
          return {
            items: pageDocs.map((d) => ({ id: d.id, ...d.data() } as DocumentMetadata)),
            lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
            hasMore,
            usedFallbackOrder: true,
          };
        } catch (fallbackErr) {
          console.warn('fetchDocumentsPage fallback query error:', fallbackErr);
          return { items: [], lastDoc: null, hasMore: false, usedFallbackOrder: true };
        }
      }
      if (err?.code === 'permission-denied') {
        console.warn('fetchDocumentsPage: Permission denied.');
        return { items: [], lastDoc: null, hasMore: false };
      }
      if (isOfflineConnectivityError(err)) {
        return { items: [], lastDoc: null, hasMore: false };
      }
      console.warn('fetchDocumentsPage error:', err);
      return { items: [], lastDoc: null, hasMore: false };
    } finally {
      if (inFlightKey) {
        documentsPageInFlight.delete(inFlightKey);
      }
    }
  })();

  if (inFlightKey) {
    documentsPageInFlight.set(inFlightKey, request);
  }
  return request;
};

export interface DeepSearchOptions {
  maxScanned?: number;
  pageSize?: number;
  shouldStop?: () => boolean;
  onProgress?: (progress: { scanned: number; matched: number; done: boolean }) => void;
}

/**
 * Cancellable, quota-bounded full-catalog search over paginated Firestore pages.
 * Helps students locate documents beyond the initial 60–250 loaded batch without
 * downloading the entire 7,000+ collection on page load.
 */
export const searchDocumentsDeep = async (
  filters: DocumentPageFilters,
  queryText: string,
  options: DeepSearchOptions = {}
): Promise<{ items: DocumentMetadata[]; scanned: number; stopped: boolean; hasMore: boolean }> => {
  const maxScanned = Math.max(200, Math.min(options.maxScanned ?? 2000, 8000));
  const pageSize = Math.max(50, Math.min(options.pageSize ?? 200, 200));
  const tokens = queryText
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return { items: [], scanned: 0, stopped: false, hasMore: false };
  }

  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let scanned = 0;
  let hasMore = true;
  let stopped = false;
  const matched: DocumentMetadata[] = [];
  const seen = new Set<string>();

  while (hasMore && scanned < maxScanned) {
    if (options.shouldStop?.()) {
      stopped = true;
      break;
    }

    const page = await fetchDocumentsPage(filters, pageSize, cursor);
    if (page.items.length === 0) {
      hasMore = false;
      break;
    }

    scanned += page.items.length;
    for (const docItem of page.items) {
      if (seen.has(docItem.id)) continue;
      const haystack = [
        docItem.title,
        docItem.subject,
        docItem.description,
        docItem.category,
        docItem.educationLevel,
        docItem.classLevel,
        docItem.examinationType,
        docItem.year,
        docItem.region,
        docItem.schoolName,
        docItem.fileName,
        Array.isArray(docItem.tags) ? docItem.tags.join(' ') : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (tokens.every((token) => haystack.includes(token))) {
        seen.add(docItem.id);
        matched.push(docItem);
      }
    }

    cursor = page.lastDoc;
    hasMore = page.hasMore;
    options.onProgress?.({ scanned, matched: matched.length, done: !hasMore || scanned >= maxScanned });
    if (!cursor) {
      hasMore = false;
      break;
    }
  }

  return { items: matched, scanned, stopped, hasMore };
};

/**
 * Quota-efficient server-side document count (cached 5 min & deduplicated).
 */
export const countDocumentsByStatus = async (status?: DocumentStatus): Promise<number | null> => {
  const key = `status:${status || '__all__'}`;
  const cached = docCountCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < COUNTS_CACHE_TTL_MS) {
    return cached.value;
  }
  const existing = docCountInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const colRef = collection(db, 'documents');
      const q = status ? query(colRef, where('status', '==', status)) : query(colRef);
      const snap = await getCountFromServer(q);
      markFirestoreReachable();
      const count = snap.data().count;
      docCountCache.set(key, { value: count, fetchedAt: Date.now() });
      return count;
    } catch (err) {
      console.warn('countDocumentsByStatus failed:', err);
      return cached ? cached.value : null;
    } finally {
      docCountInFlight.delete(key);
    }
  })();

  docCountInFlight.set(key, promise);
  return promise;
};

/**
 * Quota-efficient total count of approved exam records (Past Papers + Practical / Instructions),
 * cached 5 min & deduplicated.
 */
export const countApprovedExams = async (): Promise<number | null> => {
  const key = 'approved_exams_total';
  const cached = docCountCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < COUNTS_CACHE_TTL_MS) {
    return cached.value;
  }
  const existing = docCountInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const colRef = collection(db, 'documents');
      const [pastPapersSnap, practicalsSnap] = await Promise.all([
        getCountFromServer(
          query(colRef, where('status', '==', 'approved'), where('documentType', '==', 'Past Papers'))
        ),
        getCountFromServer(
          query(
            colRef,
            where('status', '==', 'approved'),
            where('resourceType', '==', 'Practical_or_Instructions')
          )
        ),
      ]);
      markFirestoreReachable();
      const total = pastPapersSnap.data().count + practicalsSnap.data().count;
      docCountCache.set(key, { value: total, fetchedAt: Date.now() });
      return total;
    } catch (err) {
      console.warn('countApprovedExams failed:', err);
      return cached ? cached.value : null;
    } finally {
      docCountInFlight.delete(key);
    }
  })();

  docCountInFlight.set(key, promise);
  return promise;
};

/**
 * Fetches approved Practical / Instructions exam papers (stored under documentType: 'Notes'
 * by CSV import), cached 5 min & deduplicated.
 */
export const fetchPracticalExams = async (maxLimit = 150): Promise<DocumentMetadata[]> => {
  const clamped = Math.max(1, Math.min(maxLimit, 200));
  if (
    practicalExamsCache &&
    Date.now() - practicalExamsCache.fetchedAt < DOCUMENTS_CACHE_TTL_MS &&
    practicalExamsCache.data.length >= Math.min(clamped, 120)
  ) {
    return practicalExamsCache.data.slice(0, clamped);
  }
  if (practicalExamsInFlight) return practicalExamsInFlight;

  const promise = (async () => {
    try {
      const colRef = collection(db, 'documents');
      const q = query(
        colRef,
        where('status', '==', 'approved'),
        where('resourceType', '==', 'Practical_or_Instructions'),
        limit(200)
      );
      const snap = await getDocs(q);
      markFirestoreReachable();
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DocumentMetadata));
      practicalExamsCache = { data: list, fetchedAt: Date.now() };
      return list;
    } catch (err) {
      console.warn('fetchPracticalExams failed:', err);
      return practicalExamsCache?.data || [];
    } finally {
      practicalExamsInFlight = null;
    }
  })();

  practicalExamsInFlight = promise;
  const full = await promise;
  return full.slice(0, clamped);
};

/**
 * Quota-efficient count of approved documents within a single categorySlug (cached 5 min & deduplicated).
 */
export const countApprovedByCategorySlug = async (slug: string): Promise<number | null> => {
  const key = `cat:${slug}`;
  const cached = docCountCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < COUNTS_CACHE_TTL_MS) {
    return cached.value;
  }
  const existing = docCountInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const colRef = collection(db, 'documents');
      const q = query(
        colRef,
        where('status', '==', 'approved'),
        where('categorySlug', '==', slug)
      );
      const snap = await getCountFromServer(q);
      markFirestoreReachable();
      const count = snap.data().count;
      docCountCache.set(key, { value: count, fetchedAt: Date.now() });
      return count;
    } catch (err) {
      console.warn('countApprovedByCategorySlug failed:', err);
      return cached ? cached.value : null;
    } finally {
      docCountInFlight.delete(key);
    }
  })();

  docCountInFlight.set(key, promise);
  return promise;
};

/**
 * Quota-efficient counts of approved documents across all category slugs (cached 5 min & deduplicated).
 */
export const countApprovedByCategorySlugs = async (
  slugs: string[]
): Promise<Record<string, number>> => {
  if (categoryCountsCache && Date.now() - categoryCountsCache.fetchedAt < COUNTS_CACHE_TTL_MS) {
    return categoryCountsCache.data;
  }
  if (categoryCountsInFlight) return categoryCountsInFlight;

  const promise = (async () => {
    const results: Record<string, number> = {};
    // Process in small batches of 2 so concurrent aggregation RPCs never saturate
    // the browser's per-origin connection limit and stall Firestore's Listen stream.
    const batchSize = 2;
    for (let i = 0; i < slugs.length; i += batchSize) {
      const batch = slugs.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (slug) => {
          const count = await countApprovedByCategorySlug(slug);
          if (count !== null) {
            results[slug] = count;
          }
        })
      );
    }
    if (Object.keys(results).length > 0) {
      categoryCountsCache = { data: results, fetchedAt: Date.now() };
    }
    return Object.keys(results).length > 0 ? results : categoryCountsCache?.data || {};
  })();

  categoryCountsInFlight = promise;
  try {
    return await promise;
  } finally {
    categoryCountsInFlight = null;
  }
};

/**
 * Checks which deterministic Firestore document IDs already exist (in chunks of 30)
 * so bulk CSV imports never duplicate records.
 */
export const checkExistingDocumentIds = async (ids: string[]): Promise<Set<string>> => {
  const existing = new Set<string>();
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const CHUNK_SIZE = 30;
  const colRef = collection(db, 'documents');

  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    try {
      const q = query(colRef, where(documentId(), 'in', chunk));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => existing.add(docSnap.id));
    } catch (err) {
      // Fall back to safe single-doc checks only if `in` query fails
      console.warn('checkExistingDocumentIds chunk query failed, falling back to getDoc:', err);
      await Promise.all(
        chunk.map(async (id) => {
          try {
            const dSnap = await getDoc(doc(db, 'documents', id));
            if (dSnap.exists()) existing.add(id);
          } catch {
            // Skip unreadable ids
          }
        })
      );
    }
  }
  return existing;
};

/**
 * Read-only count of Books/Textbooks stored in the `documents` collection.
 * Used exclusively by the Books & Learning Resources CSV Bulk Import header.
 */
export const countBooksDocuments = async (): Promise<{
  totalBooks: number | null;
  approvedBooks: number | null;
  pendingBooks: number | null;
}> => {
  try {
    const colRef = collection(db, 'documents');
    const [totalSnap, approvedSnap, pendingSnap] = await Promise.all([
      getCountFromServer(query(colRef, where('documentType', '==', 'Books'))),
      getCountFromServer(
        query(colRef, where('documentType', '==', 'Books'), where('status', '==', 'approved'))
      ),
      getCountFromServer(
        query(colRef, where('documentType', '==', 'Books'), where('status', '==', 'pending'))
      ),
    ]);
    markFirestoreReachable();
    return {
      totalBooks: totalSnap.data().count,
      approvedBooks: approvedSnap.data().count,
      pendingBooks: pendingSnap.data().count,
    };
  } catch (err) {
    console.warn('countBooksDocuments failed:', err);
    return { totalBooks: null, approvedBooks: null, pendingBooks: null };
  }
};

/**
 * Strictly READ-ONLY duplicate check against the `documents` collection for Books CSV imports.
 * Checks deterministic doc IDs, fileId/driveFileId, exact/variant URLs, and bounded Books titles.
 */
export const findExistingResourceMatches = async (
  candidates: {
    docIds: string[];
    driveFileIds: string[];
    urls: string[];
    normalizeUrl: (url: string, driveFileId?: string | null) => string;
    normalizeTitle: (title: string) => string;
    extractDriveId: (rawId?: string, rawUrl?: string) => string | null;
  },
  options?: {
    includeTitleScan?: boolean;
    failOnQueryError?: boolean;
  }
): Promise<{
  existingDocIds: Set<string>;
  driveIdToDoc: Map<string, { id: string; title: string }>;
  normalizedUrlToDoc: Map<string, { id: string; title: string }>;
  normalizedTitleToDoc: Map<string, { id: string; title: string }>;
  titleScanTruncated: boolean;
  queryErrors: string[];
}> => {
  const existingDocIds = new Set<string>();
  const driveIdToDoc = new Map<string, { id: string; title: string }>();
  const normalizedUrlToDoc = new Map<string, { id: string; title: string }>();
  const normalizedTitleToDoc = new Map<string, { id: string; title: string }>();
  const queryErrors: string[] = [];
  let titleScanTruncated = false;

  const includeTitleScan = options?.includeTitleScan !== false;
  const failOnQueryError = options?.failOnQueryError === true;

  const colRef = collection(db, 'documents');
  const CHUNK_SIZE = 30;

  const registerDoc = (docId: string, data: Record<string, any>) => {
    const title = String(data.title || docId);
    existingDocIds.add(docId);

    const rawFileId = typeof data.fileId === 'string' ? data.fileId : '';
    const rawDriveField = typeof data.driveFileId === 'string' ? data.driveFileId : '';
    const rawDriveUrl = typeof data.driveUrl === 'string' ? data.driveUrl : '';
    const rawDownloadUrl = typeof data.downloadUrl === 'string' ? data.downloadUrl : '';

    const extracted =
      candidates.extractDriveId(rawDriveField, '') ||
      candidates.extractDriveId(rawFileId, rawDriveUrl) ||
      candidates.extractDriveId('', rawDownloadUrl);
    if (extracted && !driveIdToDoc.has(extracted)) {
      driveIdToDoc.set(extracted, { id: docId, title });
    }

    for (const candidateUrl of [rawDriveUrl, rawDownloadUrl]) {
      if (!candidateUrl) continue;
      const norm = candidates.normalizeUrl(candidateUrl, extracted);
      if (norm && !normalizedUrlToDoc.has(norm)) {
        normalizedUrlToDoc.set(norm, { id: docId, title });
      }
    }

    const normTitle = candidates.normalizeTitle(title);
    if (normTitle.length >= 4 && !normalizedTitleToDoc.has(normTitle)) {
      normalizedTitleToDoc.set(normTitle, { id: docId, title });
    }
  };

  const uniqueDocIds = Array.from(new Set(candidates.docIds.filter(Boolean)));
  if (uniqueDocIds.length > 0) {
    const foundIds = await checkExistingDocumentIds(uniqueDocIds);
    foundIds.forEach((id) => existingDocIds.add(id));
  }

  const uniqueDriveIds = Array.from(new Set(candidates.driveFileIds.filter(Boolean)));
  const queryInChunks = async (
    fieldName: 'fileId' | 'driveFileId' | 'driveUrl' | 'downloadUrl',
    values: string[]
  ) => {
    for (let i = 0; i < values.length; i += CHUNK_SIZE) {
      const chunk = values.slice(i, i + CHUNK_SIZE);
      try {
        const snap = await getDocs(query(colRef, where(fieldName, 'in', chunk)));
        snap.forEach((docSnap) => registerDoc(docSnap.id, docSnap.data() as Record<string, any>));
      } catch (err: any) {
        const msg = `${fieldName} query failed: ${err?.message || String(err)}`;
        queryErrors.push(msg);
        console.warn(`findExistingResourceMatches(${fieldName}) error:`, err);
        if (failOnQueryError) {
          throw new Error(`Duplicate check aborted (${msg}). No records were overwritten.`);
        }
      }
    }
  };

  if (uniqueDriveIds.length > 0) {
    await queryInChunks('fileId', uniqueDriveIds);
    await queryInChunks('driveFileId', uniqueDriveIds);
  }

  const expandedUrls = new Set<string>();
  for (const url of candidates.urls) {
    if (url && /^https?:\/\//i.test(url)) expandedUrls.add(url.trim());
  }
  for (const id of uniqueDriveIds) {
    expandedUrls.add(`https://drive.google.com/file/d/${id}/preview`);
    expandedUrls.add(`https://drive.google.com/file/d/${id}/view`);
    expandedUrls.add(`https://drive.google.com/file/d/${id}/view?usp=sharing`);
  }
  // Check ALL candidate URLs in chunks of 30 (never silently truncate large CSV batches)
  const uniqueUrls = Array.from(expandedUrls);
  if (uniqueUrls.length > 0) {
    await queryInChunks('driveUrl', uniqueUrls);
    await queryInChunks('downloadUrl', uniqueUrls);
  }

  if (includeTitleScan) {
    try {
      const booksSnap = await getDocs(query(colRef, where('documentType', '==', 'Books'), limit(1000)));
      if (booksSnap.size >= 1000) {
        titleScanTruncated = true;
      }
      booksSnap.forEach((docSnap) => registerDoc(docSnap.id, docSnap.data() as Record<string, any>));
    } catch (err: any) {
      const msg = `Books title scan failed: ${err?.message || String(err)}`;
      queryErrors.push(msg);
      console.warn('findExistingResourceMatches(Books scan) skipped:', err);
    }
  }

  return {
    existingDocIds,
    driveIdToDoc,
    normalizedUrlToDoc,
    normalizedTitleToDoc,
    titleScanTruncated,
    queryErrors,
  };
};

/**
 * Writes a batch of prepared DocumentMetadata records via Firestore writeBatch.
 * Caller guarantees records adhere to firestore.rules bounds and <= 400 docs per call.
 */
export const writeDocumentsBatch = async (
  docsToWrite: DocumentMetadata[]
): Promise<{ writtenCount: number; failedDocs: Array<{ id: string; error: string }> }> => {
  if (!auth.currentUser) {
    throw new Error('Must be signed in as admin to run bulk imports.');
  }
  const chunkSize = 400; // Firestore hard limit is 500 writes per batch
  let writtenCount = 0;
  const failedDocs: Array<{ id: string; error: string }> = [];

  for (let i = 0; i < docsToWrite.length; i += chunkSize) {
    const slice = docsToWrite.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of slice) {
      const ref = doc(db, 'documents', item.id);
      // Strip undefined values so Firestore never rejects a document
      const cleanRecord: Record<string, any> = {};
      for (const [key, value] of Object.entries(item)) {
        if (value !== undefined) {
          cleanRecord[key] = value;
        }
      }
      batch.set(ref, cleanRecord);
    }
    try {
      await batch.commit();
      writtenCount += slice.length;
    } catch (batchErr: any) {
      // If a batch fails due to a single bad row, isolate individually so valid rows succeed
      const msg = batchErr instanceof Error ? batchErr.message : String(batchErr);
      console.warn('writeDocumentsBatch commit failed; retrying individually:', msg);
      for (const item of slice) {
        try {
          const cleanRecord: Record<string, any> = {};
          for (const [key, value] of Object.entries(item)) {
            if (value !== undefined) {
              cleanRecord[key] = value;
            }
          }
          await setDoc(doc(db, 'documents', item.id), cleanRecord);
          writtenCount += 1;
        } catch (singleErr: any) {
          failedDocs.push({
            id: item.id,
            error: singleErr instanceof Error ? singleErr.message : String(singleErr),
          });
        }
      }
    }
  }

  invalidateDocumentsCache();
  return { writtenCount, failedDocs };
};

/**
 * Updates status (and visibility flag) on multiple documents via Firestore writeBatch
 * in chunks of 400 so bulk approve/reject stays fast and avoids per-doc bursts.
 */
export const bulkUpdateDocumentStatus = async (
  docIds: string[],
  status: DocumentStatus,
  isHidden: boolean
): Promise<{ updatedIds: string[]; failedIds: Array<{ id: string; error: string }> }> => {
  if (!auth.currentUser) {
    throw new Error('Tafadhali ingia kwenye akaunti ya msimamizi kwanza.');
  }
  const uniqueIds = Array.from(new Set(docIds.filter(Boolean)));
  const chunkSize = 400; // Firestore hard limit is 500 writes per batch
  const updatedIds: string[] = [];
  const failedIds: Array<{ id: string; error: string }> = [];
  const now = Date.now();

  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const slice = uniqueIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of slice) {
      batch.update(doc(db, 'documents', id), {
        status,
        isHidden,
        updatedAt: now,
      });
    }
    try {
      await batch.commit();
      updatedIds.push(...slice);
    } catch (batchErr: any) {
      const msg = batchErr instanceof Error ? batchErr.message : String(batchErr);
      console.warn('bulkUpdateDocumentStatus commit failed; retrying individually:', msg);
      for (const id of slice) {
        try {
          await updateDoc(doc(db, 'documents', id), {
            status,
            isHidden,
            updatedAt: now,
          });
          updatedIds.push(id);
        } catch (singleErr: any) {
          failedIds.push({
            id,
            error: singleErr instanceof Error ? singleErr.message : String(singleErr),
          });
        }
      }
    }
  }

  invalidateDocumentsCache();
  if (status === 'approved' && updatedIds.length > 0) {
    triggerSitemapRefresh();
  }
  return { updatedIds, failedIds };
};

export interface BulkReviewAllProgress {
  scanned: number;
  updatedCount: number;
  failedCount: number;
  skippedUnverified: number;
  batchNumber: number;
  stopped: boolean;
}

/**
 * Processes ALL documents with status === 'pending' in Firestore across sequential
 * writeBatch chunks of 250 (safe under the 500-write batch limit) so admins do not
 * have to manually refresh/approve 7,000+ imported items 250 at a time.
 */
export const bulkReviewAllPendingDocuments = async (options: {
  status: 'approved' | 'rejected';
  verifiedOnly?: boolean;
  batchSize?: number;
  shouldStop?: () => boolean;
  onProgress?: (progress: BulkReviewAllProgress) => void;
}): Promise<BulkReviewAllProgress> => {
  if (!auth.currentUser) {
    throw new Error('Tafadhali ingia kwenye akaunti ya msimamizi kwanza.');
  }

  const batchSize = Math.max(10, Math.min(options.batchSize ?? 250, 400));
  const isHidden = options.status === 'rejected';
  const verifiedOnly = Boolean(options.verifiedOnly);
  const colRef = collection(db, 'documents');
  const failedIds = new Set<string>();

  let scanned = 0;
  let updatedCount = 0;
  let failedCount = 0;
  let skippedUnverified = 0;
  let batchNumber = 0;
  let stopped = false;
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  const maxBatches = 200; // safety guard: up to 50,000 records per run

  while (batchNumber < maxBatches) {
    if (options.shouldStop?.()) {
      stopped = true;
      break;
    }

    const constraints: any[] = [where('status', '==', 'pending')];
    if (verifiedOnly || failedIds.size > 0) {
      constraints.push(orderBy(documentId()));
      if (cursor) {
        constraints.push(startAfter(cursor));
      }
    }
    constraints.push(limit(batchSize));

    const snap = await getDocs(query(colRef, ...constraints));
    if (snap.empty) {
      break;
    }

    batchNumber += 1;
    const now = Date.now();
    const docsToUpdate: QueryDocumentSnapshot<DocumentData>[] = [];

    for (const d of snap.docs) {
      scanned += 1;
      if (failedIds.has(d.id)) {
        continue;
      }
      if (verifiedOnly && options.status === 'approved') {
        const data = d.data();
        if (data.redistributionVerified !== true) {
          skippedUnverified += 1;
          continue;
        }
      }
      docsToUpdate.push(d);
    }

    cursor = snap.docs[snap.docs.length - 1];

    if (docsToUpdate.length > 0) {
      const batch = writeBatch(db);
      for (const d of docsToUpdate) {
        batch.update(d.ref, {
          status: options.status,
          isHidden,
          updatedAt: now,
        });
      }

      try {
        await batch.commit();
        updatedCount += docsToUpdate.length;
      } catch (batchErr: any) {
        const msg = batchErr instanceof Error ? batchErr.message : String(batchErr);
        console.warn('bulkReviewAllPendingDocuments batch failed; retrying individually:', msg);
        for (const d of docsToUpdate) {
          try {
            await updateDoc(d.ref, {
              status: options.status,
              isHidden,
              updatedAt: now,
            });
            updatedCount += 1;
          } catch {
            failedIds.add(d.id);
            failedCount += 1;
          }
        }
      }
    }

    options.onProgress?.({
      scanned,
      updatedCount,
      failedCount,
      skippedUnverified,
      batchNumber,
      stopped: false,
    });

    // When not using a cursor, reset cursor once the batch succeeds cleanly
    if (!verifiedOnly && failedIds.size === 0) {
      cursor = null;
    }

    // If this page had fewer than batchSize docs and we were cursor-scanning, we're done
    if ((verifiedOnly || failedIds.size > 0) && snap.docs.length < batchSize) {
      break;
    }
    // Prevent spinning if every remaining doc failed
    if (docsToUpdate.length === 0 && !verifiedOnly && snap.docs.every((d) => failedIds.has(d.id))) {
      break;
    }
  }

  invalidateDocumentsCache();
  if (options.status === 'approved' && updatedCount > 0) {
    triggerSitemapRefresh();
  }

  const finalProgress: BulkReviewAllProgress = {
    scanned,
    updatedCount,
    failedCount,
    skippedUnverified,
    batchNumber,
    stopped,
  };
  options.onProgress?.(finalProgress);
  return finalProgress;
};

/**
 * Fetch and post comments/reviews for a document
 */
export const fetchComments = async (documentId: string): Promise<Comment[]> => {
  const colRef = collection(db, 'comments');
  try {
    const q = query(colRef, where('documentId', '==', documentId), orderBy('createdAt', 'desc'));
    try {
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Comment));
    } catch (e) {
      // If indexing is building or missing order by index, fallback to sorting in memory
      const simpleQ = query(colRef, where('documentId', '==', documentId));
      const simpleSnap = await getDocs(simpleQ);
      return simpleSnap.docs
        .map(d => ({ id: d.id, ...d.data() } as Comment))
        .sort((a, b) => b.createdAt - a.createdAt);
    }
  } catch (err: any) {
    console.warn('fetchComments offline/network error:', err.message || err);
    return [];
  }
};

export const addComment = async (documentId: string, userId: string, userName: string, text: string): Promise<Comment> => {
  const commentData = {
    documentId,
    userId,
    userName,
    text,
    createdAt: Date.now()
  };
  try {
    const colRef = collection(db, 'comments');
    const docRef = await addDoc(colRef, commentData);
    return {
      id: docRef.id,
      ...commentData
    };
  } catch (err: any) {
    console.warn('addComment error (offline):', err.message || err);
    return {
      id: 'local_temp_' + Date.now(),
      ...commentData
    };
  }
};

/**
 * Lupanulla Announcements (Matangazo)
 */
export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  const path = 'matangazo';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Announcement));
  } catch (error) {
    if (isOfflineConnectivityError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const saveAnnouncement = async (annData: Omit<Announcement, 'id' | 'createdAt'>): Promise<string> => {
  try {
    const colRef = collection(db, 'matangazo');
    const payload = {
      ...annData,
      createdAt: Date.now()
    };
    const docRef = await addDoc(colRef, payload);
    
    // Broadcast notification to ALL users
    await addNotification({
      userId: 'all',
      title: 'Tangazo Jipya! 📢',
      message: `${annData.title} - ${annData.desc.substring(0, 80)}${annData.desc.length > 80 ? '...' : ''}`,
      type: 'update',
      link: 'matangazo'
    });
    
    return docRef.id;
  } catch (err: any) {
    console.warn('saveAnnouncement error:', err.message || err);
    return 'offline_' + Date.now();
  }
};

export const updateAnnouncement = async (id: string, updates: Partial<Announcement>): Promise<void> => {
  try {
    const docRef = doc(db, 'matangazo', id);
    await updateDoc(docRef, updates);
  } catch (err: any) {
    console.warn('updateAnnouncement error:', err.message || err);
  }
};

export const deleteAnnouncement = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'matangazo', id);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn('deleteAnnouncement error:', err.message || err);
  }
};

/**
 * Lupanulla Products (Duka)
 */
export const fetchProducts = async (): Promise<Product[]> => {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
  } catch (error) {
    if (isOfflineConnectivityError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const saveProduct = async (prodData: Omit<Product, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'products');
    const docRef = await addDoc(colRef, prodData);
    
    // Broadcast notification to ALL users
    await addNotification({
      userId: 'all',
      title: 'Bidhaa Mpya Dukani! 🛒',
      message: `Tumeongeza "${prodData.name}" kwenye duka letu la Lupanulla Elimu Hub. Bonyeza hapa kuagiza sasa!`,
      type: 'update',
      link: 'duka'
    });
    
    return docRef.id;
  } catch (err: any) {
    console.warn('saveProduct error:', err.message || err);
    return 'offline_' + Date.now();
  }
};

export const updateProduct = async (id: string, updates: Partial<Product>): Promise<void> => {
  try {
    const docRef = doc(db, 'products', id);
    await updateDoc(docRef, updates);
  } catch (err: any) {
    console.warn('updateProduct error:', err.message || err);
  }
};

export const deleteProduct = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'products', id);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn('deleteProduct error:', err.message || err);
  }
};

/**
 * Lupanulla Videos (Lupa+ Video Class)
 */
export const fetchVideos = async (): Promise<Video[]> => {
  const path = 'videos';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Video));
  } catch (error) {
    if (isOfflineConnectivityError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const saveVideo = async (vidData: Omit<Video, 'id'>): Promise<string> => {
  const path = 'videos';
  try {
    const colRef = collection(db, path);
    const cleanedEntries = Object.entries(vidData).filter(([, value]) => value !== undefined);
    const payload = {
      ...Object.fromEntries(cleanedEntries),
      views: 0,
      createdAt: Date.now()
    };
    const docRef = await addDoc(colRef, payload);

    // Broadcast notification to ALL users (non-fatal if notifications quota/rule fails)
    addNotification({
      userId: 'all',
      title: 'Darasani Video Mpya! 🎥',
      message: `Darasa jipya la video "${vidData.title}" limeongezwa chini ya somo la ${vidData.subject || 'Lupanulla'}. Jifunze sasa hapa!`,
      type: 'update',
      link: 'videos'
    }).catch((notifErr) => {
      console.warn('Video notification skipped:', notifErr);
    });

    return docRef.id;
  } catch (err: any) {
    console.warn('saveVideo error:', err?.message || err);
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
};

export const updateVideo = async (
  id: string,
  updates: Partial<Video> & Record<string, any>
): Promise<void> => {
  const path = `videos/${id}`;
  try {
    const docRef = doc(db, 'videos', id);
    const sanitizedUpdates: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) continue;
      sanitizedUpdates[key] = value === null ? deleteField() : value;
    }
    await updateDoc(docRef, sanitizedUpdates);
  } catch (err: any) {
    console.warn('updateVideo error:', err?.message || err);
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
};

export const deleteVideo = async (id: string): Promise<void> => {
  const path = `videos/${id}`;
  try {
    const docRef = doc(db, 'videos', id);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn('deleteVideo error:', err?.message || err);
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
};

/**
 * Lupanulla Orders (Agiza Checkout)
 */
export const saveOrder = async (orderData: Order): Promise<string> => {
  try {
    const rawItems = Array.isArray(orderData?.items) ? orderData.items : [];
    const safeItems = rawItems
      .slice(0, 100)
      .map((item: any) => ({
        ...item,
        price: Number.isFinite(Number(item?.price)) ? Math.max(0, Number(item.price)) : 0,
        quantity: Number.isFinite(Number(item?.quantity))
          ? Math.max(1, Math.min(999, Math.floor(Number(item.quantity))))
          : 1,
      }));
    if (safeItems.length === 0) {
      throw new Error('Agizo halina bidhaa yoyote.');
    }
    const computedTotal = safeItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const colRef = collection(db, 'orders');
    const payload: Record<string, any> = {
      ...orderData,
      items: safeItems,
      status: 'pending',
      createdAt: Date.now()
    };
    if ('total' in orderData) payload.total = computedTotal;
    if ('totalAmount' in orderData) payload.totalAmount = computedTotal;
    const docRef = await addDoc(colRef, payload);
    return docRef.id;
  } catch (err: any) {
    console.warn('saveOrder error:', err.message || err);
    return 'offline_' + Date.now();
  }
};

export const fetchOrders = async (): Promise<Order[]> => {
  try {
    const colRef = collection(db, 'orders');
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
  } catch (error) {
    console.error('fetchOrders error:', error);
    return [];
  }
};

/**
 * Lupanulla Notifications system using Firestore Subscriptions
 */
export const addNotification = async (notifData: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): Promise<string> => {
  try {
    const colRef = collection(db, 'notifications');
    const payload = {
      ...notifData,
      read: false,
      createdAt: Date.now()
    };
    const docRef = await addDoc(colRef, payload);
    return docRef.id;
  } catch (err: any) {
    console.warn('addNotification error (likely offline):', err.message || err);
    return 'offline_' + Date.now();
  }
};

export const subscribeNotifications = (
  userId: string,
  callback: (notifications: AppNotification[]) => void
): (() => void) => {
  try {
    const colRef = collection(db, 'notifications');
    // Query notifications for this user or for 'all' (system wide)
    const q = query(colRef, where('userId', 'in', [userId, 'all']), limit(50));
    
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as AppNotification));
      
      // Sort in memory by createdAt desc to avoid missing index errors
      list.sort((a, b) => b.createdAt - a.createdAt);
      callback(list);
    }, (error) => {
      console.warn('subscribeNotifications error (likely offline or rules):', error);
      callback([]);
    });
  } catch (err) {
    console.warn('subscribeNotifications setup failed:', err);
    callback([]);
    return () => {};
  }
};

export const markNotificationAsRead = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'notifications', id);
    await updateDoc(docRef, { read: true });
  } catch (err: any) {
    console.warn(`markNotificationAsRead error for ${id}:`, err.message || err);
  }
};

export const markAllNotificationsAsRead = async (userId: string, notifications: AppNotification[]): Promise<void> => {
  try {
    for (const notif of notifications) {
      if (!notif.read && (notif.userId === userId || notif.userId === 'all')) {
        const docRef = doc(db, 'notifications', notif.id);
        await updateDoc(docRef, { read: true });
      }
    }
  } catch (err: any) {
    console.warn('markAllNotificationsAsRead error:', err.message || err);
  }
};

// --- Certificates and Exam Results Core Database Helpers ---

export const addCertificate = async (cert: Omit<Certificate, 'id'>): Promise<string> => {
  const path = 'certificates';
  try {
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, cert);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
};

export const fetchCertificates = async (): Promise<Certificate[]> => {
  const path = 'certificates';
  try {
    const colRef = collection(db, path);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Certificate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const fetchCertificateByCode = async (code: string): Promise<Certificate | null> => {
  const path = 'certificates';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('verificationCode', '==', code.trim().toUpperCase()));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() } as Certificate;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
};

export const deleteCertificate = async (id: string): Promise<void> => {
  const path = `certificates/${id}`;
  try {
    const docRef = doc(db, 'certificates', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const addExamResult = async (result: Omit<ExamResult, 'id'>): Promise<string> => {
  const path = 'exam_results';
  try {
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, result);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
};

export const fetchExamResults = async (): Promise<ExamResult[]> => {
  const path = 'exam_results';
  try {
    const colRef = collection(db, path);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as ExamResult));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const fetchExamResultByCode = async (candidateCode: string): Promise<ExamResult | null> => {
  const path = 'exam_results';
  try {
    const colRef = collection(db, path);
    const codeUpper = candidateCode.trim().toUpperCase();
    const q = query(colRef, where('candidateCode', '==', codeUpper));
    const snap = await getDocs(q);
    
    if (!snap.empty) {
      const matched = snap.docs[0];
      return { id: matched.id, ...matched.data() } as ExamResult;
    }

    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
};

export const deleteExamResult = async (id: string): Promise<void> => {
  const path = `exam_results/${id}`;
  try {
    const docRef = doc(db, 'exam_results', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const updateExamResult = async (id: string, updates: Partial<ExamResult>): Promise<void> => {
  const path = `exam_results/${id}`;
  try {
    const docRef = doc(db, 'exam_results', id);
    await updateDoc(docRef, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const fetchFeedbacks = async (): Promise<Feedback[]> => {
  const path = 'feedback';
  try {
    const colRef = collection(db, path);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Feedback));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const updateFeedbackStatus = async (id: string, status: 'new' | 'reviewed' | 'resolved'): Promise<void> => {
  const path = `feedback/${id}`;
  try {
    const docRef = doc(db, 'feedback', id);
    await updateDoc(docRef, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

/**
 * Submits a new payment transaction verification request to Firestore
 */
export const submitPaymentTransaction = async (tx: Omit<PaymentTransaction, 'id' | 'status' | 'createdAt'>): Promise<string> => {
  const path = 'payment_transactions';
  try {
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, {
      ...tx,
      status: 'pending',
      createdAt: Date.now()
    });
    return docRef.id;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
};

/**
 * Fetches all payment transactions from Firestore
 */
export const fetchPaymentTransactions = async (): Promise<PaymentTransaction[]> => {
  const path = 'payment_transactions';
  try {
    const colRef = collection(db, path);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as PaymentTransaction));
  } catch (err: any) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
};

/**
 * Updates a payment transaction's status (approved or rejected) and elevates user subscription status if approved
 */
export const updatePaymentTransactionStatus = async (
  id: string, 
  status: 'approved' | 'rejected', 
  userId: string,
  rejectionReason?: string
): Promise<void> => {
  const path = `payment_transactions/${id}`;
  try {
    const docRef = doc(db, 'payment_transactions', id);
    const updates: Partial<PaymentTransaction> = {
      status,
      approvedAt: Date.now()
    };
    if (rejectionReason) {
      updates.rejectionReason = rejectionReason;
    }
    await updateDoc(docRef, updates);

    // If approved, update user's profile to premium!
    if (status === 'approved') {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, { subscription: 'premium' });
    }

    // Send notification to student
    await addNotification({
      userId,
      title: status === 'approved' ? 'Uanachama wa Premium Umethibitishwa! 💎' : 'Malipo ya Premium Yamekataliwa ❌',
      message: status === 'approved' 
        ? 'Hongera! Sasa wewe ni mwanachama wa Premium. Unaweza kupakua na kusoma nyaraka zote bila kikomo.' 
        : `Samahani, malipo yako ya Premium hayajaweza kuthibitishwa. Sababu: ${rejectionReason || 'Taarifa hazijakamilika'}.`,
      type: status === 'approved' ? 'approval' : 'rejection',
      link: 'portal'
    });
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
};

export const createAuditLog = async (log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<string> => {
  const path = 'audit_logs';
  try {
    const colRef = collection(db, path);
    const docRef = doc(colRef);
    const fullLog: AuditLog = {
      ...log,
      id: docRef.id,
      timestamp: Date.now()
    };
    await setDoc(docRef, fullLog);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
};

export const fetchAuditLogs = async (): Promise<AuditLog[]> => {
  const path = 'audit_logs';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, orderBy('timestamp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as AuditLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const fetchSystemConfig = async (): Promise<SystemConfig | null> => {
  const path = 'system_configs/integrations';
  try {
    const docRef = doc(db, 'system_configs', 'integrations');
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as SystemConfig;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
};

export const updateSystemConfig = async (config: Partial<SystemConfig>): Promise<void> => {
  const path = 'system_configs/integrations';
  try {
    const docRef = doc(db, 'system_configs', 'integrations');
    await setDoc(docRef, { ...config, id: 'integrations' }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const fetchEducationalResources = async (): Promise<EducationalResource[]> => {
  const path = 'educational_resources';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title || '',
        description: data.description || '',
        ...(typeof data.descriptionHtml === 'string' ? { descriptionHtml: data.descriptionHtml } : {}),
        ...(data.descriptionJson && typeof data.descriptionJson === 'object' ? { descriptionJson: data.descriptionJson } : {}),
        url: data.url || '',
        category: data.category || '',
        isVerified: data.isVerified ?? false,
        clicksCount: data.clicksCount || 0,
        recommendationsCount: data.recommendationsCount || 0,
        recommendedByUsers: data.recommendedByUsers || [],
        createdAt: data.createdAt || Date.now(),
        createdBy: data.createdBy || '',
        createdByName: data.createdByName || '',
        institution: data.institution || '',
        region: data.region || 'Both',
        tags: data.tags || []
      } as EducationalResource;
    });
  } catch (error) {
    if (isOfflineConnectivityError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const addEducationalResource = async (resource: Omit<EducationalResource, 'id' | 'clicksCount' | 'recommendationsCount' | 'recommendedByUsers' | 'createdAt'>): Promise<string> => {
  const path = 'educational_resources';
  try {
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, {
      ...resource,
      clicksCount: 0,
      recommendationsCount: 0,
      recommendedByUsers: [],
      createdAt: Date.now()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
};

export const updateEducationalResource = async (id: string, resource: Partial<EducationalResource>): Promise<void> => {
  const path = `educational_resources/${id}`;
  try {
    const docRef = doc(db, 'educational_resources', id);
    await updateDoc(docRef, resource);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
};

export const deleteEducationalResource = async (id: string): Promise<void> => {
  const path = `educational_resources/${id}`;
  try {
    const docRef = doc(db, 'educational_resources', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
};

export const saveQuickBuyOrder = async (order: Omit<QuickBuyOrder, 'id'>): Promise<string> => {
  const path = 'quick_buy_orders';
  try {
    const amount = Number(order.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Kiasi cha malipo si sahihi.');
    }
    const safeOrder = {
      ...order,
      amount,
      status: 'pending' as const,
      transactionId: String(order.transactionId || '').trim().slice(0, 120),
    };
    const colRef = collection(db, path);
    const docRef = await addDoc(colRef, safeOrder);
    return docRef.id;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
};

export const fetchQuickBuyOrders = async (): Promise<QuickBuyOrder[]> => {
  const path = 'quick_buy_orders';
  try {
    const colRef = collection(db, path);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as QuickBuyOrder));
  } catch (err: any) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
};

export const updateQuickBuyOrderStatus = async (
  id: string, 
  status: 'verified' | 'failed', 
  userId: string,
  productName: string
): Promise<void> => {
  const path = `quick_buy_orders/${id}`;
  try {
    const docRef = doc(db, 'quick_buy_orders', id);
    await updateDoc(docRef, { status });

    // Send notification to student
    await addNotification({
      userId,
      title: status === 'verified' ? 'Malipo Yamehakikiwa! ✅' : 'Malipo Yamekataliwa! ❌',
      message: status === 'verified' 
        ? `Hongera! Malipo yako ya kitabu "${productName}" yamehakikiwa kikamilifu. Sasa unaweza kukisoma.` 
        : `Samahani! Muamala wako wa kitabu "${productName}" haujaweza kuhakikiwa. Tafadhali wasiliana nasi kwa msaada zaidi.`,
      type: 'approval',
      link: 'dashboard'
    });
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
};

/**
 * Wishlist management
 */
export const addToWishlist = async (userId: string, productId: string): Promise<string> => {
  const path = 'wishlist';
  try {
    const wishId = `${userId}_${productId}`;
    const docRef = doc(db, path, wishId);
    await setDoc(docRef, {
      userId,
      productId,
      addedAt: Date.now()
    });
    return wishId;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
};

export const removeFromWishlist = async (userId: string, productId: string): Promise<void> => {
  const wishId = `${userId}_${productId}`;
  const path = `wishlist/${wishId}`;
  try {
    const docRef = doc(db, 'wishlist', wishId);
    await deleteDoc(docRef);
  } catch (err: any) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
};

export const fetchUserWishlist = async (userId: string): Promise<string[]> => {
  const path = 'wishlist';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data().productId as string);
  } catch (err: any) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
};

export const trackResourceClick = async (id: string): Promise<void> => {
  const path = `educational_resources/${id}/click`;
  try {
    const docRef = doc(db, 'educational_resources', id);
    await updateDoc(docRef, {
      clicksCount: increment(1)
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const toggleRecommendResource = async (id: string, userId: string): Promise<void> => {
  const path = `educational_resources/${id}/recommend`;
  try {
    const docRef = doc(db, 'educational_resources', id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const recommendedByUsers: string[] = data.recommendedByUsers || [];
    let updatedUsers = [...recommendedByUsers];

    if (updatedUsers.includes(userId)) {
      updatedUsers = updatedUsers.filter(uid => uid !== userId);
    } else {
      updatedUsers.push(userId);
    }

    await updateDoc(docRef, {
      recommendedByUsers: updatedUsers,
      recommendationsCount: updatedUsers.length
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
};

/**
 * Save an annotation/highlight to Firestore (or fallback locally if offline)
 */
export const saveHighlight = async (highlight: Omit<HighlightAnnotation, 'id' | 'createdAt'>): Promise<string> => {
  const path = 'highlights';
  try {
    const docRef = doc(collection(db, path));
    const fullHighlight: HighlightAnnotation = {
      ...highlight,
      id: docRef.id,
      createdAt: Date.now()
    };
    await setDoc(docRef, fullHighlight);
    return docRef.id;
  } catch (err: any) {
    console.warn('saveHighlight offline fallback triggered:', err.message || err);
    const localHighlights = localStorage.getItem('local_highlights');
    const list = localHighlights ? JSON.parse(localHighlights) : [];
    const id = 'local_' + Math.random().toString(36).substring(2, 9);
    const fullHighlight: HighlightAnnotation = {
      ...highlight,
      id,
      createdAt: Date.now()
    };
    list.push(fullHighlight);
    localStorage.setItem('local_highlights', JSON.stringify(list));
    return id;
  }
};

/**
 * Fetch highlights for a user and optional documentId
 */
export const fetchHighlights = async (userId: string, documentId?: string): Promise<HighlightAnnotation[]> => {
  const path = 'highlights';
  try {
    const colRef = collection(db, path);
    let q = query(colRef, where('userId', '==', userId));
    if (documentId) {
      q = query(colRef, where('userId', '==', userId), where('documentId', '==', documentId));
    }
    const snap = await getDocs(q);
    const onlineList = snap.docs.map(d => d.data() as HighlightAnnotation);
    
    // Merge with local storage highlights
    const localHighlights = localStorage.getItem('local_highlights');
    const localList: HighlightAnnotation[] = localHighlights ? JSON.parse(localHighlights) : [];
    const filteredLocal = localList.filter(h => h.userId === userId && (!documentId || h.documentId === documentId));
    
    return [...onlineList, ...filteredLocal].sort((a, b) => b.createdAt - a.createdAt);
  } catch (err: any) {
    console.warn('fetchHighlights offline fallback triggered:', err.message || err);
    const localHighlights = localStorage.getItem('local_highlights');
    const localList: HighlightAnnotation[] = localHighlights ? JSON.parse(localHighlights) : [];
    return localList
      .filter(h => h.userId === userId && (!documentId || h.documentId === documentId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }
};

/**
 * Delete a highlight from Firestore/local storage
 */
export const deleteHighlight = async (id: string): Promise<void> => {
  try {
    if (id.startsWith('local_')) {
      const localHighlights = localStorage.getItem('local_highlights');
      if (localHighlights) {
        let list: HighlightAnnotation[] = JSON.parse(localHighlights);
        list = list.filter(h => h.id !== id);
        localStorage.setItem('local_highlights', JSON.stringify(list));
      }
      return;
    }
    const docRef = doc(db, 'highlights', id);
    await deleteDoc(docRef);
  } catch (err: any) {
    console.warn(`deleteHighlight error for ${id}:`, err.message || err);
    const localHighlights = localStorage.getItem('local_highlights');
    if (localHighlights) {
      let list: HighlightAnnotation[] = JSON.parse(localHighlights);
      list = list.filter(h => h.id !== id);
      localStorage.setItem('local_highlights', JSON.stringify(list));
    }
  }
};

/**
 * Update an existing highlight annotation's note or color in Firestore
 */
export const updateHighlightNote = async (id: string, note: string, color?: string): Promise<void> => {
  try {
    if (id.startsWith('local_')) {
      const localHighlights = localStorage.getItem('local_highlights');
      if (localHighlights) {
        let list: HighlightAnnotation[] = JSON.parse(localHighlights);
        list = list.map(h => h.id === id ? { ...h, note, ...(color ? { color } : {}) } : h);
        localStorage.setItem('local_highlights', JSON.stringify(list));
      }
      return;
    }
    const docRef = doc(db, 'highlights', id);
    const updates: Partial<HighlightAnnotation> = { note };
    if (color) updates.color = color;
    await updateDoc(docRef, updates);

    // Also update local storage if present
    const localHighlights = localStorage.getItem('local_highlights');
    if (localHighlights) {
      let list: HighlightAnnotation[] = JSON.parse(localHighlights);
      list = list.map(h => h.id === id ? { ...h, note, ...(color ? { color } : {}) } : h);
      localStorage.setItem('local_highlights', JSON.stringify(list));
    }
  } catch (err: any) {
    console.warn(`updateHighlightNote error for ${id}:`, err.message || err);
    const localHighlights = localStorage.getItem('local_highlights');
    if (localHighlights) {
      let list: HighlightAnnotation[] = JSON.parse(localHighlights);
      list = list.map(h => h.id === id ? { ...h, note, ...(color ? { color } : {}) } : h);
      localStorage.setItem('local_highlights', JSON.stringify(list));
    }
  }
};

/**
 * Save or update a PDF page note attached to a specific page
 */
export const savePDFPageNote = async (
  noteData: Omit<PDFPageNote, 'id' | 'createdAt'> & { id?: string }
): Promise<string> => {
  const path = 'pdf_page_notes';
  try {
    const noteId = noteData.id || doc(collection(db, path)).id;
    const now = Date.now();
    const fullNote: PDFPageNote = {
      id: noteId,
      userId: noteData.userId,
      documentId: noteData.documentId,
      documentTitle: noteData.documentTitle || '',
      pageNumber: Number(noteData.pageNumber) || 1,
      content: noteData.content,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = doc(db, path, noteId);
    await setDoc(docRef, fullNote, { merge: true });

    // Sync to local storage for resilient offline caching
    const localNotes = localStorage.getItem('local_pdf_page_notes');
    let list: PDFPageNote[] = localNotes ? JSON.parse(localNotes) : [];
    list = list.filter(n => n.id !== noteId);
    list.push(fullNote);
    localStorage.setItem('local_pdf_page_notes', JSON.stringify(list));

    return noteId;
  } catch (err: any) {
    console.warn('savePDFPageNote fallback triggered:', err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    // Offline local storage fallback
    const noteId = noteData.id || `local_note_${Date.now()}`;
    const now = Date.now();
    const fullNote: PDFPageNote = {
      id: noteId,
      userId: noteData.userId,
      documentId: noteData.documentId,
      documentTitle: noteData.documentTitle || '',
      pageNumber: Number(noteData.pageNumber) || 1,
      content: noteData.content,
      createdAt: now,
      updatedAt: now,
    };
    const localNotes = localStorage.getItem('local_pdf_page_notes');
    let list: PDFPageNote[] = localNotes ? JSON.parse(localNotes) : [];
    list = list.filter(n => n.id !== noteId);
    list.push(fullNote);
    localStorage.setItem('local_pdf_page_notes', JSON.stringify(list));
    return noteId;
  }
};

/**
 * Fetch PDF page notes for a given user and optional documentId
 */
export const fetchPDFPageNotes = async (
  userId: string,
  documentId?: string
): Promise<PDFPageNote[]> => {
  const path = 'pdf_page_notes';
  try {
    let q;
    if (documentId) {
      q = query(collection(db, path), where('userId', '==', userId), where('documentId', '==', documentId));
    } else {
      q = query(collection(db, path), where('userId', '==', userId));
    }

    const snap = await getDocs(q);
    const onlineList = snap.docs.map(d => d.data() as PDFPageNote);

    const localNotes = localStorage.getItem('local_pdf_page_notes');
    const localList: PDFPageNote[] = localNotes ? JSON.parse(localNotes) : [];

    const map = new Map<string, PDFPageNote>();
    localList.forEach(n => {
      if (!documentId || n.documentId === documentId) {
        if (n.userId === userId) map.set(n.id, n);
      }
    });
    onlineList.forEach(n => map.set(n.id, n));

    const result = Array.from(map.values());
    result.sort((a, b) => a.pageNumber - b.pageNumber || b.createdAt - a.createdAt);
    return result;
  } catch (err: any) {
    console.warn('fetchPDFPageNotes fallback triggered:', err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    const localNotes = localStorage.getItem('local_pdf_page_notes');
    const localList: PDFPageNote[] = localNotes ? JSON.parse(localNotes) : [];
    return localList.filter(n => n.userId === userId && (!documentId || n.documentId === documentId));
  }
};

/**
 * Delete a PDF page note by ID
 */
export const deletePDFPageNote = async (id: string): Promise<void> => {
  const path = 'pdf_page_notes';
  try {
    if (id.startsWith('local_')) {
      const localNotes = localStorage.getItem('local_pdf_page_notes');
      if (localNotes) {
        let list: PDFPageNote[] = JSON.parse(localNotes);
        list = list.filter(n => n.id !== id);
        localStorage.setItem('local_pdf_page_notes', JSON.stringify(list));
      }
      return;
    }
    const docRef = doc(db, path, id);
    await deleteDoc(docRef);

    const localNotes = localStorage.getItem('local_pdf_page_notes');
    if (localNotes) {
      let list: PDFPageNote[] = JSON.parse(localNotes);
      list = list.filter(n => n.id !== id);
      localStorage.setItem('local_pdf_page_notes', JSON.stringify(list));
    }
  } catch (err: any) {
    console.warn(`deletePDFPageNote error for ${id}:`, err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    const localNotes = localStorage.getItem('local_pdf_page_notes');
    if (localNotes) {
      let list: PDFPageNote[] = JSON.parse(localNotes);
      list = list.filter(n => n.id !== id);
      localStorage.setItem('local_pdf_page_notes', JSON.stringify(list));
    }
  }
};

/**
 * Save or update a Vocabulary Item
 */
export const saveVocabularyItem = async (
  itemData: Omit<VocabularyItem, 'id' | 'createdAt'> & { id?: string }
): Promise<string> => {
  const path = 'user_vocabulary';
  try {
    const vocabId = itemData.id || doc(collection(db, path)).id;
    const now = Date.now();
    const fullItem: VocabularyItem = {
      id: vocabId,
      userId: itemData.userId,
      word: itemData.word.trim(),
      definition: itemData.definition?.trim() || '',
      contextSentence: itemData.contextSentence?.trim() || '',
      documentId: itemData.documentId || '',
      documentTitle: itemData.documentTitle || '',
      createdAt: now,
    };

    const docRef = doc(db, path, vocabId);
    await setDoc(docRef, fullItem, { merge: true });

    // Sync to local storage for resilient offline caching
    const localVocab = localStorage.getItem('local_user_vocabulary');
    let list: VocabularyItem[] = localVocab ? JSON.parse(localVocab) : [];
    list = list.filter(v => v.id !== vocabId);
    list.unshift(fullItem);
    localStorage.setItem('local_user_vocabulary', JSON.stringify(list));

    return vocabId;
  } catch (err: any) {
    console.warn('saveVocabularyItem fallback triggered:', err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    const vocabId = itemData.id || `local_vocab_${Date.now()}`;
    const now = Date.now();
    const fullItem: VocabularyItem = {
      id: vocabId,
      userId: itemData.userId,
      word: itemData.word.trim(),
      definition: itemData.definition?.trim() || '',
      contextSentence: itemData.contextSentence?.trim() || '',
      documentId: itemData.documentId || '',
      documentTitle: itemData.documentTitle || '',
      createdAt: now,
    };
    const localVocab = localStorage.getItem('local_user_vocabulary');
    let list: VocabularyItem[] = localVocab ? JSON.parse(localVocab) : [];
    list = list.filter(v => v.id !== vocabId);
    list.unshift(fullItem);
    localStorage.setItem('local_user_vocabulary', JSON.stringify(list));
    return vocabId;
  }
};

/**
 * Fetch Vocabulary items for a user
 */
export const fetchVocabularyItems = async (
  userId: string,
  documentId?: string
): Promise<VocabularyItem[]> => {
  const path = 'user_vocabulary';
  try {
    let q;
    if (documentId) {
      q = query(collection(db, path), where('userId', '==', userId), where('documentId', '==', documentId));
    } else {
      q = query(collection(db, path), where('userId', '==', userId));
    }

    const snap = await getDocs(q);
    const onlineList = snap.docs.map(d => d.data() as VocabularyItem);

    const localVocab = localStorage.getItem('local_user_vocabulary');
    const localList: VocabularyItem[] = localVocab ? JSON.parse(localVocab) : [];

    const map = new Map<string, VocabularyItem>();
    localList.forEach(v => {
      if (!documentId || v.documentId === documentId) {
        if (v.userId === userId) map.set(v.id, v);
      }
    });
    onlineList.forEach(v => map.set(v.id, v));

    const result = Array.from(map.values());
    result.sort((a, b) => b.createdAt - a.createdAt);
    return result;
  } catch (err: any) {
    console.warn('fetchVocabularyItems fallback triggered:', err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    const localVocab = localStorage.getItem('local_user_vocabulary');
    const localList: VocabularyItem[] = localVocab ? JSON.parse(localVocab) : [];
    return localList.filter(v => v.userId === userId && (!documentId || v.documentId === documentId));
  }
};

/**
 * Delete a Vocabulary item by ID
 */
export const deleteVocabularyItem = async (id: string): Promise<void> => {
  const path = 'user_vocabulary';
  try {
    if (id.startsWith('local_')) {
      const localVocab = localStorage.getItem('local_user_vocabulary');
      if (localVocab) {
        let list: VocabularyItem[] = JSON.parse(localVocab);
        list = list.filter(v => v.id !== id);
        localStorage.setItem('local_user_vocabulary', JSON.stringify(list));
      }
      return;
    }
    const docRef = doc(db, path, id);
    await deleteDoc(docRef);

    const localVocab = localStorage.getItem('local_user_vocabulary');
    if (localVocab) {
      let list: VocabularyItem[] = JSON.parse(localVocab);
      list = list.filter(v => v.id !== id);
      localStorage.setItem('local_user_vocabulary', JSON.stringify(list));
    }
  } catch (err: any) {
    console.warn(`deleteVocabularyItem error for ${id}:`, err.message || err);
    if (err?.code === 'permission-denied' || String(err).includes('permission')) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    const localVocab = localStorage.getItem('local_user_vocabulary');
    if (localVocab) {
      let list: VocabularyItem[] = JSON.parse(localVocab);
      list = list.filter(v => v.id !== id);
      localStorage.setItem('local_user_vocabulary', JSON.stringify(list));
    }
  }
};

export interface LibraryConfig {
  subjects: string[];
  classes: string[];
  categories: string[];
  educationLevels: string[];
}

export const DEFAULT_LIBRARY_CONFIG: LibraryConfig = {
  educationLevels: ['Primary', 'O-Level', 'A-Level', 'Teachers'],
  classes: [
    'Darasa la 1', 'Darasa la 2', 'Darasa la 3', 'Darasa la 4', 'Darasa la 5', 'Darasa la 6', 'Darasa la 7',
    'Form 1', 'Form 2', 'Form 3', 'Form 4',
    'Form 5', 'Form 6',
    'Grade A Diploma', 'Diploma in Education', 'Bachelor of Education'
  ],
  subjects: [
    'Mathematics', 'English', 'Kiswahili', 'Biology', 'Chemistry', 'Physics', 'Geography', 'History', 'Civics',
    'General Studies', 'Basic Applied Mathematics', 'Advanced Mathematics', 'Literature in English',
    'Commerce', 'Bookkeeping', 'Bible Knowledge', 'Islamic Knowledge', 'ICT', 'Lesson Planning', 'Child Development'
  ],
  categories: [
    'Notes', 'Books', 'Past Papers', 'Mock Exams', 'Pre-Necta', 'Necta', 'Marking Schemes', 'Practicals', 'Syllabus', 'Lesson Notes', 'Revision Questions'
  ]
};

/**
 * Fetch Library Config from Firestore with a robust fallback
 */
export const fetchLibraryConfig = async (): Promise<LibraryConfig> => {
  try {
    const docRef = doc(db, 'system_configs', 'library_settings');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        educationLevels: data.educationLevels || DEFAULT_LIBRARY_CONFIG.educationLevels,
        classes: data.classes || DEFAULT_LIBRARY_CONFIG.classes,
        subjects: data.subjects || DEFAULT_LIBRARY_CONFIG.subjects,
        categories: data.categories || DEFAULT_LIBRARY_CONFIG.categories
      };
    }
    return DEFAULT_LIBRARY_CONFIG;
  } catch (err) {
    console.warn('fetchLibraryConfig offline fallback:', err);
    return DEFAULT_LIBRARY_CONFIG;
  }
};

/**
 * Save Library Config to Firestore
 */
export const saveLibraryConfig = async (config: LibraryConfig): Promise<void> => {
  try {
    const docRef = doc(db, 'system_configs', 'library_settings');
    await setDoc(docRef, config);
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'system_configs/library_settings');
  }
};

/**
 * Website News Helpers (Kukusanya Habari & Idhini ya Admin)
 */
export const fetchWebsiteNews = async (filters?: { status?: 'pending' | 'approved' | 'rejected' }): Promise<WebsiteNews[]> => {
  const path = 'website_news';
  try {
    const colRef = collection(db, path);
    const constraints = [];
    if (filters?.status) {
      constraints.push(where('status', '==', filters.status));
    }
    constraints.push(limit(100));
    const q = query(colRef, ...constraints);
    const snap = await getDocs(q);
    markFirestoreReachable();
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as WebsiteNews));
    // Sort by createdAt desc in-memory to prevent "missing index" Firestore errors
    return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (error: any) {
    if (isOfflineConnectivityError(error)) {
      return [];
    }
    if (error?.code === 'permission-denied' || String(error?.message || '').includes('Missing or insufficient permissions')) {
      console.warn('fetchWebsiteNews: Permission denied. Deploy firestore.rules to your Firebase project to enable public approved news reads.');
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const saveWebsiteNews = async (newsData: Omit<WebsiteNews, 'id' | 'createdAt'>): Promise<string> => {
  const path = 'website_news';
  try {
    const colRef = collection(db, path);
    const raw: Record<string, any> = {
      ...newsData,
      title: String(newsData.title || '').trim().slice(0, 300),
      source: String(newsData.source || 'Lupanulla').trim().slice(0, 200) || 'Lupanulla',
      content: String(newsData.content || '').slice(0, 50000),
      status: newsData.status || 'pending',
      createdAt: Date.now()
    };
    if (typeof raw.url === 'string') raw.url = raw.url.trim().slice(0, 1000);
    if (typeof raw.relevanceExplanation === 'string') raw.relevanceExplanation = raw.relevanceExplanation.slice(0, 2000);
    if (typeof raw.contentHtml === 'string') raw.contentHtml = raw.contentHtml.slice(0, 100000);
    if (typeof raw.imageUrl === 'string') raw.imageUrl = raw.imageUrl.trim().slice(0, 1000);
    if (typeof raw.category === 'string') raw.category = raw.category.trim().slice(0, 120);
    if (raw.contentJson === null || typeof raw.contentJson !== 'object' || Array.isArray(raw.contentJson)) {
      delete raw.contentJson;
    }
    const payload = sanitizeFirestoreValue(raw);
    const docRef = await addDoc(colRef, payload);
    triggerSitemapRefresh();
    return docRef.id;
  } catch (error: any) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const updateWebsiteNews = async (id: string, updates: Partial<WebsiteNews>): Promise<void> => {
  const path = `website_news/${id}`;
  try {
    const docRef = doc(db, 'website_news', id);
    const raw: Record<string, any> = { ...updates };
    if (typeof raw.title === 'string') raw.title = raw.title.trim().slice(0, 300);
    if (typeof raw.source === 'string') raw.source = raw.source.trim().slice(0, 200);
    if (typeof raw.content === 'string') raw.content = raw.content.slice(0, 50000);
    if (typeof raw.url === 'string') raw.url = raw.url.trim().slice(0, 1000);
    if (typeof raw.relevanceExplanation === 'string') raw.relevanceExplanation = raw.relevanceExplanation.slice(0, 2000);
    if (typeof raw.contentHtml === 'string') raw.contentHtml = raw.contentHtml.slice(0, 100000);
    if (typeof raw.imageUrl === 'string') raw.imageUrl = raw.imageUrl.trim().slice(0, 1000);
    if (typeof raw.category === 'string') raw.category = raw.category.trim().slice(0, 120);
    if (raw.contentJson === null || (raw.contentJson !== undefined && (typeof raw.contentJson !== 'object' || Array.isArray(raw.contentJson)))) {
      delete raw.contentJson;
    }
    const cleanUpdates = sanitizeFirestoreValue(raw);
    await updateDoc(docRef, cleanUpdates);
    triggerSitemapRefresh();
  } catch (error: any) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteWebsiteNews = async (id: string): Promise<void> => {
  const path = `website_news/${id}`;
  try {
    const docRef = doc(db, 'website_news', id);
    await deleteDoc(docRef);
    triggerSitemapRefresh();
  } catch (error: any) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

/**
 * NECTA Exam Progress functions
 */
export const saveNectaProgress = async (
  userId: string,
  level: string,
  subject: string,
  year: string,
  status: 'not_started' | 'in_progress' | 'completed',
  notes?: string
): Promise<string> => {
  const path = 'necta_progress';
  try {
    const progressId = `${userId}_${level}_${subject}_${year}`;
    const docRef = doc(db, path, progressId);
    
    const payload: any = {
      id: progressId,
      userId,
      level,
      subject,
      year,
      status,
      updatedAt: serverTimestamp()
    };

    if (notes !== undefined) {
      payload.notes = notes;
    }

    await setDoc(docRef, payload);
    return progressId;
  } catch (error: any) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const fetchNectaProgress = async (userId: string): Promise<NectaProgress[]> => {
  const path = 'necta_progress';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    
    return snap.docs.map(doc => {
      const data = doc.data();
      return {
        id: data.id,
        userId: data.userId,
        level: data.level,
        subject: data.subject,
        year: data.year,
        status: data.status,
        notes: data.notes,
        // Convert timestamp if it exists, otherwise use current time as fallback
        updatedAt: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now()
      } as NectaProgress;
    });
  } catch (error: any) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

/**
 * Study Events / Calendar Planner functions
 */
export const saveStudyEvent = async (event: Omit<StudyEvent, 'createdAt' | 'id'> & { id?: string }): Promise<string> => {
  const path = 'study_events';
  try {
    const id = event.id || doc(collection(db, path)).id;
    const docRef = doc(db, path, id);
    const payload = {
      ...event,
      id,
      createdAt: Date.now()
    };
    await setDoc(docRef, payload, { merge: true });
    return id;
  } catch (error: any) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const fetchStudyEvents = async (userId: string): Promise<StudyEvent[]> => {
  const path = 'study_events';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    
    return snap.docs.map(doc => {
      const data = doc.data();
      return {
        id: data.id,
        userId: data.userId,
        title: data.title,
        date: data.date,
        subject: data.subject,
        notes: data.notes,
        isCompleted: !!data.isCompleted,
        createdAt: data.createdAt || Date.now()
      } as StudyEvent;
    });
  } catch (error: any) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const deleteStudyEvent = async (eventId: string): Promise<void> => {
  const path = 'study_events';
  try {
    const docRef = doc(db, path, eventId);
    await deleteDoc(docRef);
  } catch (error: any) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
};

/**
 * Toggle Completed Examination Paper status for a student in Firestore
 */
export const toggleCompletedExam = async (
  userId: string,
  docId: string,
  currentlyCompleted?: boolean
): Promise<boolean> => {
  const path = 'completed_exams';
  if (!auth.currentUser || auth.currentUser.uid !== userId) {
    return !!currentlyCompleted;
  }
  try {
    const compId = `${userId}_${docId}`;
    const docRef = doc(db, path, compId);

    const shouldDelete =
      typeof currentlyCompleted === 'boolean'
        ? currentlyCompleted
        : (await getDoc(docRef)).exists();

    if (shouldDelete) {
      await deleteDoc(docRef);
      return false; // Uncompleted
    } else {
      await setDoc(docRef, {
        userId,
        docId,
        completedAt: Date.now()
      });
      return true; // Completed
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied' || String(err?.message || '').includes('Missing or insufficient permissions')) {
      console.warn('toggleCompletedExam permission warning (ensure updated firestore.rules are published):', err?.message || err);
      return !!currentlyCompleted;
    }
    console.warn('toggleCompletedExam warning:', err?.message || err);
    return !!currentlyCompleted;
  }
};

/**
 * Fetch all completed examination paper IDs for a user
 */
export const fetchUserCompletedExams = async (userId: string): Promise<string[]> => {
  const path = 'completed_exams';
  try {
    const colRef = collection(db, path);
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data().docId as string);
  } catch (err: any) {
    console.warn('fetchUserCompletedExams warning:', err);
    return [];
  }
};

/**
 * Global Rich Text Site Content CMS (site_content collection)
 * Stores sanitized HTML, Tiptap JSON, and plain-text fallback for articles, pages,
 * FAQs, course/college guides, teacher resources, and rich announcements.
 */
const SITE_CONTENT_CACHE_KEY = 'lupanulla_site_content_cache_v1';

function readSiteContentCache(): SiteContentEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(SITE_CONTENT_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSiteContentCache(entries: SiteContentEntry[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SITE_CONTENT_CACHE_KEY, JSON.stringify(entries.slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

export const fetchSiteContent = async (options?: {
  sectionType?: SiteContentSectionType;
  slug?: string;
  includeDrafts?: boolean;
}): Promise<SiteContentEntry[]> => {
  const path = 'site_content';
  try {
    const colRef = collection(db, path);
    const constraints = [];
    if (!options?.includeDrafts) {
      constraints.push(where('status', '==', 'published'));
    }
    if (options?.sectionType) {
      constraints.push(where('sectionType', '==', options.sectionType));
    }
    if (options?.slug) {
      constraints.push(where('slug', '==', options.slug));
    }
    constraints.push(limit(100));

    const q = query(colRef, ...constraints);
    const snap = await getDocs(q);
    markFirestoreReachable();
    const items = snap.docs
      .map(d => ({ id: d.id, ...d.data() } as SiteContentEntry))
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    if (!options?.sectionType && !options?.slug && !options?.includeDrafts) {
      writeSiteContentCache(items);
    }
    return items;
  } catch (error: any) {
    if (isOfflineConnectivityError(error)) {
      const cached = readSiteContentCache();
      return cached.filter(item => {
        if (!options?.includeDrafts && item.status !== 'published') return false;
        if (options?.sectionType && item.sectionType !== options.sectionType) return false;
        if (options?.slug && item.slug !== options.slug) return false;
        return true;
      });
    }
    console.warn('fetchSiteContent error:', error?.message || error);
    return [];
  }
};

export const saveSiteContent = async (
  entry: Omit<SiteContentEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number }
): Promise<SiteContentEntry> => {
  const path = 'site_content';
  const now = Date.now();
  const safeId = (entry.id && /^[a-zA-Z0-9_-]{1,128}$/.test(entry.id))
    ? entry.id
    : `sc_${now}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanHtml = sanitizeRichHtml(entry.contentHtml || '').slice(0, 100000);
  const cleanPlain = (entry.plainText || extractPlainText(cleanHtml)).trim().slice(0, 50000);
  const cleanSlug = (entry.slug || entry.title || safeId)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140) || safeId;

  const payload: SiteContentEntry = {
    id: safeId,
    slug: cleanSlug,
    sectionType: entry.sectionType,
    title: entry.title.trim().slice(0, 240),
    ...(entry.subtitle ? { subtitle: entry.subtitle.trim().slice(0, 400) } : {}),
    ...(entry.category ? { category: entry.category.trim().slice(0, 120) } : {}),
    contentHtml: cleanHtml,
    ...(entry.contentJson && typeof entry.contentJson === 'object' ? { contentJson: entry.contentJson } : {}),
    plainText: cleanPlain,
    status: entry.status === 'draft' ? 'draft' : 'published',
    createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : now,
    updatedAt: now,
    updatedBy: entry.updatedBy.slice(0, 128),
    ...(entry.updatedByName ? { updatedByName: entry.updatedByName.trim().slice(0, 160) } : {}),
  };

  try {
    const docRef = doc(db, path, safeId);
    await setDoc(docRef, payload, { merge: true });
    // Refresh cache if published
    const existing = readSiteContentCache().filter(i => i.id !== safeId);
    if (payload.status === 'published') {
      writeSiteContentCache([payload, ...existing]);
    } else {
      writeSiteContentCache(existing);
    }
    triggerSitemapRefresh();
    return payload;
  } catch (error: any) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${safeId}`);
  }
};

export const deleteSiteContent = async (contentId: string): Promise<void> => {
  const path = `site_content/${contentId}`;
  try {
    await deleteDoc(doc(db, 'site_content', contentId));
    const existing = readSiteContentCache().filter(i => i.id !== contentId);
    writeSiteContentCache(existing);
    triggerSitemapRefresh();
  } catch (error: any) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

// ==========================================
// FIREBASE STORAGE — REAL PDF UPLOAD & CLEANUP
// ==========================================

export interface StorageUploadResult {
  downloadUrl: string;
  storagePath: string;
  sizeBytes: number;
}

/**
 * Uploads a validated PDF File to Firebase Storage with real progress tracking.
 */
export const uploadPdfToStorage = (
  file: File,
  destinationPath: string,
  onProgress?: (percent: number) => void
): Promise<StorageUploadResult> => {
  return new Promise((resolve, reject) => {
    if (!auth.currentUser) {
      reject(
        new Error(
          'Tafadhali ingia kwenye akaunti yako kwanza kabla ya kupakia faili la PDF. (Please sign in first.)'
        )
      );
      return;
    }

    let settled = false;
    let lastProgressAt = Date.now();
    let stallTimer: ReturnType<typeof setInterval> | null = null;

    const cleanupTimer = () => {
      if (stallTimer !== null) {
        clearInterval(stallTimer);
        stallTimer = null;
      }
    };

    try {
      const fileRef = storageRef(storage, destinationPath);
      const task = uploadBytesResumable(fileRef, file, {
        contentType: 'application/pdf',
        customMetadata: {
          originalFilename: file.name.slice(0, 120),
          uploadedBy: auth.currentUser.uid,
        },
      });

      // Guard against silent network/CORS/Storage-not-enabled hangs
      stallTimer = setInterval(() => {
        if (settled) {
          cleanupTimer();
          return;
        }
        if (Date.now() - lastProgressAt > 30000) {
          settled = true;
          cleanupTimer();
          try {
            task.cancel();
          } catch {
            // ignore cancel errors
          }
          reject(
            new Error(
              'Upakiaji wa PDF kwenye Firebase Storage umesimama kwa muda mrefu (timeout). Hakikisha intaneti yako ipo sawa na Firebase Storage imewashwa, au tumia Google Drive PDF Link.'
            )
          );
        }
      }, 3000);

      task.on(
        'state_changed',
        (snapshot) => {
          lastProgressAt = Date.now();
          if (snapshot.totalBytes > 0 && onProgress) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            onProgress(pct);
          }
        },
        (error) => {
          if (settled) return;
          settled = true;
          cleanupTimer();

          let message = error.message || 'PDF upload failed.';
          if (error.code === 'storage/unauthorized' || error.code === 'storage/unauthenticated') {
            message =
              'Firebase Storage imekataa ruhusa ya kupakia faili (storage/unauthorized). Hakikisha umeingia kwenye akaunti yako na Storage rules zimewekwa sawa, au tumia Google Drive PDF Link.';
          } else if (error.code === 'storage/bucket-not-found' || error.code === 'storage/project-not-found') {
            message =
              'Firebase Storage bucket haijawashwa kwenye Firebase Console. Washa Storage kwenye mradi wako wa Firebase au tumia Google Drive PDF Link.';
          } else if (error.code === 'storage/retry-limit-exceeded' || error.code === 'storage/unknown') {
            message =
              'Mtandao au Firebase Storage haikupatikana (CORS / Storage haijawashwa). Jaribu tena au tumia Google Drive PDF Link.';
          } else if (error.code === 'storage/canceled') {
            message = 'Upakiaji wa faili la PDF umesitishwa (cancelled).';
          }
          reject(new Error(message));
        },
        async () => {
          if (settled) return;
          try {
            const downloadUrl = await getDownloadURL(task.snapshot.ref);
            settled = true;
            cleanupTimer();
            resolve({
              downloadUrl,
              storagePath: destinationPath,
              sizeBytes: file.size,
            });
          } catch (urlErr: any) {
            settled = true;
            cleanupTimer();
            reject(new Error(urlErr?.message || 'Faili limepakiwa lakini imeshindikana kupata link ya kupakua.'));
          }
        }
      );
    } catch (err: any) {
      settled = true;
      cleanupTimer();
      reject(new Error(err?.message || 'Imeshindikana kuanza upakiaji wa Firebase Storage.'));
    }
  });
};

/**
 * Uploads a validated Video File (MP4/WebM/MOV) to Firebase Storage with real progress tracking.
 */
export const uploadVideoToStorage = (
  file: File,
  destinationPath: string,
  onProgress?: (percent: number) => void
): Promise<StorageUploadResult> => {
  return new Promise((resolve, reject) => {
    if (!auth.currentUser) {
      reject(
        new Error(
          'Tafadhali ingia kwenye akaunti yako ya Admin kabla ya kupakia video.'
        )
      );
      return;
    }

    let settled = false;
    let lastProgressAt = Date.now();
    let stallTimer: ReturnType<typeof setInterval> | null = null;

    const cleanupTimer = () => {
      if (stallTimer !== null) {
        clearInterval(stallTimer);
        stallTimer = null;
      }
    };

    try {
      const fileRef = storageRef(storage, destinationPath);
      const task = uploadBytesResumable(fileRef, file, {
        contentType: file.type || 'video/mp4',
        customMetadata: {
          originalFilename: file.name.slice(0, 120),
          uploadedBy: auth.currentUser.uid,
        },
      });

      stallTimer = setInterval(() => {
        if (settled) {
          cleanupTimer();
          return;
        }
        if (Date.now() - lastProgressAt > 45000) {
          settled = true;
          cleanupTimer();
          try {
            task.cancel();
          } catch {
            // ignore cancel errors
          }
          reject(
            new Error(
              'Upakiaji wa video umesimama kwa muda mrefu (timeout). Hakikisha intaneti yako ipo sawa na Firebase Storage imewashwa, au weka kiungo cha YouTube / Google Drive.'
            )
          );
        }
      }, 4000);

      task.on(
        'state_changed',
        (snapshot) => {
          lastProgressAt = Date.now();
          if (snapshot.totalBytes > 0 && onProgress) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            onProgress(pct);
          }
        },
        (error) => {
          if (settled) return;
          settled = true;
          cleanupTimer();

          let message = error.message || 'Upakiaji wa video umeshindikana.';
          if (error.code === 'storage/unauthorized' || error.code === 'storage/unauthenticated') {
            message =
              'Firebase Storage imekataa ruhusa ya kupakia video (storage/unauthorized). Hakikisha umechapisha storage.rules mpya kwenye Firebase Console au tumia kiungo cha YouTube / Google Drive.';
          } else if (error.code === 'storage/bucket-not-found' || error.code === 'storage/project-not-found') {
            message =
              'Firebase Storage bucket haijawashwa kwenye Firebase Console. Washa Storage au weka kiungo cha YouTube / Google Drive.';
          } else if (error.code === 'storage/retry-limit-exceeded' || error.code === 'storage/unknown') {
            message =
              'Mtandao au Firebase Storage haikupatikana. Jaribu tena au tumia kiungo cha YouTube / Google Drive.';
          } else if (error.code === 'storage/canceled') {
            message = 'Upakiaji wa video umesitishwa.';
          }
          reject(new Error(message));
        },
        async () => {
          if (settled) return;
          try {
            const downloadUrl = await getDownloadURL(task.snapshot.ref);
            settled = true;
            cleanupTimer();
            resolve({
              downloadUrl,
              storagePath: destinationPath,
              sizeBytes: file.size,
            });
          } catch (urlErr: any) {
            settled = true;
            cleanupTimer();
            reject(new Error(urlErr?.message || 'Video imepakiwa lakini imeshindikana kupata link ya kucheza.'));
          }
        }
      );
    } catch (err: any) {
      settled = true;
      cleanupTimer();
      reject(new Error(err?.message || 'Imeshindikana kuanza upakiaji wa video.'));
    }
  });
};

/**
 * Best-effort deletion of a PDF file from Firebase Storage when an admin removes a resource.
 */
export const deleteFileFromStorage = async (storagePath?: string): Promise<void> => {
  if (!storagePath || !storagePath.startsWith('resources/')) return;
  try {
    const fileRef = storageRef(storage, storagePath);
    await deleteObject(fileRef);
  } catch (err: any) {
    if (err?.code !== 'storage/object-not-found') {
      console.warn('Could not delete file from Firebase Storage:', err?.message || err);
    }
  }
};

// ==========================================
// ADMIN-ONLY DATABASE BACKUP & SAFE CLEANUP
// ==========================================

export const BACKUPABLE_CONTENT_COLLECTIONS = [
  'documents',
  'exam_results',
  'matangazo',
  'website_news',
  'site_content',
  'educational_resources',
  'products',
  'videos',
  'certificates',
] as const;

export type BackupableCollectionName = (typeof BACKUPABLE_CONTENT_COLLECTIONS)[number];

export interface CollectionSnapshot {
  collection: BackupableCollectionName;
  records: Array<{ id: string; data: Record<string, any> }>;
  error?: string;
}

/**
 * Exports all non-user educational content collections from Firestore for safe admin backup
 * prior to any manual cleanup. Never exposes or modifies user accounts or auth credentials.
 */
export const exportContentCollectionsSnapshot = async (): Promise<CollectionSnapshot[]> => {
  const results: CollectionSnapshot[] = [];
  for (const colName of BACKUPABLE_CONTENT_COLLECTIONS) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(500)));
      results.push({
        collection: colName,
        records: snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, any> })),
      });
    } catch (err: any) {
      results.push({
        collection: colName,
        records: [],
        error: err?.message || 'Unable to read collection',
      });
    }
  }
  return results;
};

/**
 * Deletes a single confirmed record from an allowlisted content collection.
 * Strictly blocks deleting users, system_configs, or audit_logs.
 */
export const deleteConfirmedContentRecord = async (
  colName: BackupableCollectionName,
  docId: string,
  storagePath?: string
): Promise<void> => {
  if (!BACKUPABLE_CONTENT_COLLECTIONS.includes(colName)) {
    throw new Error(`Deletion of collection "${colName}" is blocked for safety.`);
  }
  const path = `${colName}/${docId}`;
  try {
    await deleteDoc(doc(db, colName, docId));
    if (storagePath) {
      await deleteFileFromStorage(storagePath);
    }
  } catch (error: any) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};