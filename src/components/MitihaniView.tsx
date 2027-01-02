import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { sanitizeRichHtml, extractPlainText } from '../utils/richText';
import { appToast } from '../utils/appToast';

import RichTextEditor from './LazyRichTextEditor';

function formatExamFileSize(sizeKB?: number, sizeBytes?: number): string {
  const effectiveKB =
    typeof sizeKB === 'number' && sizeKB > 0
      ? sizeKB
      : typeof sizeBytes === 'number' && sizeBytes > 0
        ? sizeBytes / 1024
        : 0;
  if (effectiveKB <= 0) return 'PDF';
  if (effectiveKB >= 1024) {
    return `${(effectiveKB / 1024).toFixed(1)} MB`;
  }
  return `${Math.round(effectiveKB)} KB`;
}

import { 
  FileText, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Bookmark, 
  Calendar, 
  ArrowRight, 
  Plus, 
  TrendingUp, 
  CheckCircle, 
  AlertCircle,
  HelpCircle,
  FolderOpen,
  Crown,
  CheckCircle2,
  ShieldCheck,
  Printer,
  Clock,
  BookOpen,
  Sparkles,
  Globe,
  User,
  X,
  Atom,
  Compass,
  Scale,
  GraduationCap,
  Edit,
  Trash2,
  Wand2,
  Loader,
  ExternalLink,
  Upload,
  FileCheck,
  XCircle
} from 'lucide-react';
import { autoDetectLinkMetadata, formatGoogleDriveUrls, resolveDirectImageUrl } from '../utils/linkAutoDetector';
import { resolvePdfPreviewUrl, resolveDirectDownloadUrl, isGoogleDriveUrl } from '../utils/resourceDownload';
import { validatePdfFileFull, buildResourceStoragePath, MAX_PDF_SIZE_BYTES, isPastPaperDocument } from '../utils/pdfUpload';
import { extractPdfVerbatimExcerptFromFile, fetchRemotePdfExcerpt } from '../utils/pdfTextExtractor';
import { getPaymentWhatsAppUrl } from '../utils/paymentConfig';
import { getRelatedDocuments } from '../utils/relatedDocuments';
import { getDefaultExamCoverUrl } from '../utils/examCoverImages';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import EducationalDisclaimerBox from './EducationalDisclaimerBox';
import { 
  fetchDocuments,
  fetchDocumentsPage,
  searchDocumentsDeep,
  countApprovedExams,
  fetchPracticalExams,
  fetchExamResultByCode, 
  fetchExamResults, 
  toggleBookmark as toggleBookmarkFirestore, 
  fetchUserBookmarks, 
  toggleCompletedExam,
  fetchUserCompletedExams,
  saveOrder,
  saveDocumentMetadata,
  updateDocument,
  deleteDocumentMetadata,
  uploadPdfToStorage
} from '../firebase';
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { DocumentMetadata, ExamResult, UserBookmark } from '../types';
import { GoogleAdSenseUnit } from './MatangazoView';
import ExamTimer from './ExamTimer';
import MatokeoValidationModal from './MatokeoValidationModal';

interface MitihaniViewProps {
  onNavigate: (view: string, id?: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  userProfile: any;
}

export default function MitihaniView({
  onNavigate,
  searchQuery,
  onSearchChange,
  userProfile
}: MitihaniViewProps) {
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';
  const [documents, setDocuments] = useState<DocumentMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastDocCursor, setLastDocCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreDocs, setHasMoreDocs] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalExamsCount, setTotalExamsCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deepSearching, setDeepSearching] = useState(false);
  const [deepSearchProgress, setDeepSearchProgress] = useState<{ scanned: number; matched: number } | null>(null);
  const stopDeepSearchRef = useRef(false);

  // Advanced Filtering States
  const [selectedType, setSelectedType] = useState<string>(''); // 'NECTA', 'Mock', 'Terminal', 'Majaribio'
  const [selectedLevel, setSelectedLevel] = useState<string>(''); // 'Primary', 'O-Level', 'A-Level'
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('subjectYear'); // 'subjectYear', 'newest', 'views', 'alphabetical'
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [completedExamIds, setCompletedExamIds] = useState<string[]>([]);
  const [showTimer, setShowTimer] = useState(false);

  // Quick View states for PDF Preview Modal
  const [quickViewDoc, setQuickViewDoc] = useState<DocumentMetadata | null>(null);
  const [quickViewTab, setQuickViewTab] = useState<'summary' | 'pdf'>('pdf');
  const [quickViewGoogleViewer, setQuickViewGoogleViewer] = useState(false);
  const [liveQuickViewExcerpt, setLiveQuickViewExcerpt] = useState<string>('');
  const [loadingQuickViewExcerpt, setLoadingQuickViewExcerpt] = useState(false);
  const [failedCoverUrls, setFailedCoverUrls] = useState<Record<string, boolean>>({});

  // Purchase states for Paid Documents
  const [purchasingDoc, setPurchasingDoc] = useState<DocumentMetadata | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerNetwork, setBuyerNetwork] = useState('M-Pesa');
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [orderSaving, setOrderSaving] = useState(false);

  // Admin action states
  const [isAddExamModalOpen, setIsAddExamModalOpen] = useState(false);
  const [isEditExamModalOpen, setIsEditExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<DocumentMetadata | null>(null);
  
  // Admin form fields
  const [examTitle, setExamTitle] = useState('');
  const [examDescription, setExamDescription] = useState('');
  const [examDescriptionHtml, setExamDescriptionHtml] = useState('');
  const [examDescriptionJson, setExamDescriptionJson] = useState<Record<string, any> | null>(null);
  const [examSubject, setExamSubject] = useState('Physics');
  const [examYear, setExamYear] = useState(new Date().getFullYear());
  const [examLevel, setExamLevel] = useState('O-Level');
  const [examClassLevel, setExamClassLevel] = useState('Form 4');
  const [examDriveUrl, setExamDriveUrl] = useState('');
  const [examThumbnailUrl, setExamThumbnailUrl] = useState('');
  const [examFileId, setExamFileId] = useState('');
  const [examCategory, setExamCategory] = useState('Past Papers');
  const [examTagsInput, setExamTagsInput] = useState('');
  const [examPaperNo, setExamPaperNo] = useState('Paper 1');
  const [examIsForSale, setExamIsForSale] = useState(false);
  const [examPrice, setExamPrice] = useState(0);
  const [examFile, setExamFile] = useState<File | null>(null);
  const [examExcerpt, setExamExcerpt] = useState('');
  const [examExcerptLoading, setExamExcerptLoading] = useState(false);
  const [examFileProgress, setExamFileProgress] = useState(0);
  const [examIsUploading, setExamIsUploading] = useState(false);
  const [examModalError, setExamModalError] = useState<string | null>(null);
  const [examActionToast, setExamActionToast] = useState<string | null>(null);
  const [isAdminActionLoading, setIsAdminActionLoading] = useState(false);
  const [examAutoDetecting, setExamAutoDetecting] = useState(false);

  useEffect(() => {
    setLiveQuickViewExcerpt('');
    if (!quickViewDoc) {
      setLoadingQuickViewExcerpt(false);
      return;
    }
    if (quickViewDoc.documentExcerpt) {
      setLiveQuickViewExcerpt(quickViewDoc.documentExcerpt);
      setLoadingQuickViewExcerpt(false);
      return;
    }
    const rawUrl = quickViewDoc.downloadUrl || quickViewDoc.driveUrl;
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      setLoadingQuickViewExcerpt(false);
      return;
    }
    let cancelled = false;
    setLoadingQuickViewExcerpt(true);
    fetchRemotePdfExcerpt(rawUrl, 480)
      .then((res) => {
        if (!cancelled && res.hasSelectableText && res.excerpt) {
          setLiveQuickViewExcerpt(res.excerpt);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingQuickViewExcerpt(false);
      });
    return () => {
      cancelled = true;
    };
  }, [quickViewDoc?.id]);

  const handleAutoDetectExam = async (inputStr?: string) => {
    const target = inputStr || examDriveUrl || examTitle;
    if (!target || !target.trim()) return;

    setExamAutoDetecting(true);
    try {
      const meta = await autoDetectLinkMetadata(target);
      if (meta.title && meta.title !== 'Nyenzo ya Masomo') {
        setExamTitle(meta.title);
      }
      if (meta.category) {
        if (meta.category === 'Mathematics') setExamSubject('Basic Mathematics');
        else if (meta.category === 'English') setExamSubject('English Language');
        else setExamSubject(meta.category);
      }
      if (meta.year) {
        setExamYear(Number(meta.year) || new Date().getFullYear());
      }
      if (meta.type) {
        if (meta.type.includes('Form 1')) setExamClassLevel('Form 1');
        else if (meta.type.includes('Form 2')) setExamClassLevel('Form 2');
        else if (meta.type.includes('Form 3')) setExamClassLevel('Form 3');
        else if (meta.type.includes('Form 4')) setExamClassLevel('Form 4');
        else if (meta.type.includes('Form 5')) setExamClassLevel('Form 5');
        else if (meta.type.includes('Form 6')) setExamClassLevel('Form 6');
        else if (meta.type.includes('Primary') || meta.type.includes('Std')) setExamClassLevel('Standard 7');

        if (meta.type.includes('Form 5') || meta.type.includes('Form 6')) setExamLevel('A-Level');
        else if (meta.type.includes('Primary') || meta.type.includes('Std')) setExamLevel('Primary');
        else setExamLevel('O-Level');
      }
      if (meta.documentType === 'Past Papers') {
        setExamCategory('Past Papers');
      }
      if (meta.thumbnailUrl && !examThumbnailUrl.trim()) {
        setExamThumbnailUrl(meta.thumbnailUrl);
      }
      setExamTagsInput(`${meta.category}, ${meta.type}, Past Paper, ${meta.year}`);
    } catch (err) {
      console.warn('Exam auto detect failed:', err);
    } finally {
      setExamAutoDetecting(false);
    }
  };

  const handleExamFileSelection = async (file: File | null) => {
    setExamModalError(null);
    if (!file) {
      setExamFile(null);
      setExamExcerpt('');
      return;
    }
    const check = await validatePdfFileFull(file);
    if (!check.valid) {
      setExamFile(null);
      setExamExcerpt('');
      setExamModalError(check.error || 'Faili lililochaguliwa si PDF halali (isiyozidi 25MB).');
      return;
    }
    setExamFile(file);
    if (!examTitle.trim()) {
      setExamTitle(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
    }
    setExamExcerptLoading(true);
    try {
      const res = await extractPdfVerbatimExcerptFromFile(file, 480);
      if (res.hasSelectableText && res.excerpt) {
        setExamExcerpt(res.excerpt);
        if (!examDescription.trim() && !extractPlainText(examDescriptionHtml).trim()) {
          setExamDescription(res.excerpt);
          setExamDescriptionHtml(`<p>${res.excerpt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')}</p>`);
        }
      } else {
        setExamExcerpt('');
      }
    } finally {
      setExamExcerptLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    if (!isAdmin) return;
    setEditingExam(null);
    setExamTitle('');
    setExamDescription('');
    setExamExcerpt('');
    setExamExcerptLoading(false);
    setExamDescriptionHtml('');
    setExamDescriptionJson(null);
    setExamSubject('Physics');
    setExamYear(new Date().getFullYear());
    setExamLevel('O-Level');
    setExamClassLevel('Form 4');
    setExamDriveUrl('');
    setExamThumbnailUrl('');
    setExamFileId('');
    setExamCategory('Past Papers');
    setExamTagsInput('NECTA, Past Paper, Form 4');
    setExamPaperNo('Paper 1');
    setExamIsForSale(false);
    setExamPrice(0);
    setExamFile(null);
    setExamFileProgress(0);
    setExamIsUploading(false);
    setExamModalError(null);
    setIsAddExamModalOpen(true);
  };

  const handleOpenEditModal = (doc: DocumentMetadata) => {
    if (!isAdmin) return;
    setEditingExam(doc);
    setExamTitle(doc.title || '');
    setExamDescription(doc.description || '');
    setExamExcerpt(doc.documentExcerpt || '');
    setExamExcerptLoading(false);
    setExamDescriptionHtml(doc.descriptionHtml || doc.description || '');
    setExamDescriptionJson(doc.descriptionJson || null);
    setExamSubject((doc as any).subject || 'Physics');
    setExamYear(doc.year || new Date().getFullYear());
    setExamLevel((doc as any).educationLevel || 'O-Level');
    setExamClassLevel((doc as any).classLevel || 'Form 4');
    setExamDriveUrl(doc.driveUrl || doc.downloadUrl || '');
    setExamThumbnailUrl(doc.thumbnailUrl || doc.imageUrl || doc.coverImage || '');
    setExamFileId(doc.fileId || '');
    setExamCategory(doc.category || 'Past Papers');
    setExamTagsInput(doc.tags?.join(', ') || '');
    setExamPaperNo((doc as any).paperNo || 'Paper 1');
    setExamIsForSale(!!doc.isForSale);
    setExamPrice(doc.price || 0);
    setExamFile(null);
    setExamFileProgress(0);
    setExamIsUploading(false);
    setExamModalError(null);
    setIsEditExamModalOpen(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setExamModalError(null);
    if (!isAdmin) {
      setExamModalError('Ni Admin pekee anayeruhusiwa kupakia au kuhariri mitihani.');
      return;
    }
    const cleanTitle = examTitle.trim().slice(0, 200);
    if (!cleanTitle) {
      setExamModalError('Tafadhali jaza Kichwa cha Mtihani (Title).');
      return;
    }
    if (!examFile && !examDriveUrl.trim()) {
      setExamModalError('Tafadhali pakia faili la PDF au uweke Google Drive / PDF URL!');
      return;
    }

    setIsAdminActionLoading(true);
    try {
      const categorySlug =
        examLevel === 'Primary' ? 'primary' : examLevel === 'A-Level' ? 'advanced' : 'secondary';

      let finalDriveUrl = examDriveUrl.trim();
      let finalDownloadUrl = (editingExam as any)?.downloadUrl || '';
      let finalFileId = examFileId.trim() || editingExam?.fileId || `exam-${Date.now()}`;
      let uploadedStoragePath: string | undefined = editingExam?.storagePath;
      let sizeBytes = (editingExam as any)?.sizeBytes || 0;

      if (examFile) {
        const pdfCheck = await validatePdfFileFull(examFile);
        if (!pdfCheck.valid) {
          throw new Error(pdfCheck.error || 'Faili lililochaguliwa si PDF halali.');
        }
        setExamIsUploading(true);
        setExamFileProgress(0);
        try {
          const destPath = buildResourceStoragePath(categorySlug, examFile.name);
          const uploadResult = await uploadPdfToStorage(examFile, destPath, (pct) => {
            setExamFileProgress(pct);
          });
          finalDriveUrl = uploadResult.downloadUrl;
          finalDownloadUrl = uploadResult.downloadUrl;
          finalFileId = uploadResult.storagePath;
          uploadedStoragePath = uploadResult.storagePath;
          sizeBytes = uploadResult.sizeBytes;
        } finally {
          setExamIsUploading(false);
        }
      } else if (finalDriveUrl) {
        const formatted = formatGoogleDriveUrls(finalDriveUrl);
        finalDriveUrl = formatted.embedUrl || finalDriveUrl;
        finalDownloadUrl = formatted.directUrl || finalDriveUrl;
        if (!examFileId.trim() && formatted.driveId) {
          finalFileId = formatted.driveId;
        }
      }

      const normalizedType =
        examCategory === 'Past Papers'
          ? 'NECTA'
          : examCategory === 'Mock Exams'
          ? 'Mock'
          : 'Terminal';
      const normalizedResourceType =
        examCategory === 'Past Papers'
          ? 'NECTA Past Papers'
          : examCategory === 'Mock Exams'
          ? 'Regional Mock Examinations'
          : 'School Examinations';

      const userTags = examTagsInput.split(',').map(t => t.trim()).filter(Boolean);
      const autoTags: string[] = [
        normalizedType,
        examLevel,
        examClassLevel,
        examSubject,
        String(Number(examYear) || new Date().getFullYear()),
        'Past Paper',
      ];
      if (examSubject.toLowerCase().includes('math')) autoTags.push('Mathematics');
      if (examSubject.toLowerCase().includes('english')) autoTags.push('English');
      if (examLevel === 'Primary') autoTags.push('primary', 'psle');
      else if (examLevel === 'A-Level') autoTags.push('advanced', 'acsee');
      else if (examClassLevel.toLowerCase().includes('form 2')) autoTags.push('ftsee', 'ftna');
      else if (examClassLevel.toLowerCase().includes('form 4')) autoTags.push('csee');

      const tags = Array.from(new Set([...userTags, ...autoTags]));

      let resolvedExamExcerpt = examExcerpt.trim();
      if (!resolvedExamExcerpt && examFile) {
        const res = await extractPdfVerbatimExcerptFromFile(examFile, 480);
        if (res.hasSelectableText && res.excerpt) resolvedExamExcerpt = res.excerpt;
      } else if (!resolvedExamExcerpt && (finalDownloadUrl || finalDriveUrl)) {
        const res = await fetchRemotePdfExcerpt(finalDownloadUrl || finalDriveUrl, 480);
        if (res.hasSelectableText && res.excerpt) resolvedExamExcerpt = res.excerpt;
      }

      const safeExamHtml = sanitizeRichHtml(examDescriptionHtml || '').slice(0, 50000);
      const cleanExamPlain = (examDescription || extractPlainText(safeExamHtml) || resolvedExamExcerpt).trim().slice(0, 1000);
      const payload: any = {
        title: cleanTitle,
        description: cleanExamPlain || `${normalizedResourceType} - ${examSubject} (${examClassLevel}, ${examYear}).`,
        ...(resolvedExamExcerpt ? { documentExcerpt: resolvedExamExcerpt.slice(0, 1000) } : {}),
        ...(safeExamHtml ? { descriptionHtml: safeExamHtml } : {}),
        ...(examDescriptionJson ? { descriptionJson: examDescriptionJson } : {}),
        category: examCategory.slice(0, 100),
        categorySlug,
        type: normalizedType,
        resourceType: normalizedResourceType,
        tags,
        driveUrl: finalDriveUrl,
        ...(finalDownloadUrl ? { downloadUrl: finalDownloadUrl } : {}),
        ...(examThumbnailUrl.trim()
          ? { thumbnailUrl: resolveDirectImageUrl(examThumbnailUrl.trim()) }
          : editingExam
          ? { thumbnailUrl: '' }
          : {}),
        ...(uploadedStoragePath ? { storagePath: uploadedStoragePath } : {}),
        ...(sizeBytes > 0 ? { sizeBytes, sizeKB: Math.max(1, Math.round(sizeBytes / 1024)) } : {}),
        fileId: finalFileId,
        fileFormat: 'PDF',
        uploadedBy: userProfile?.uid || 'admin',
        uploadedByName: userProfile?.name || 'Msimamizi Lupanulla',
        year: Number(examYear) || new Date().getFullYear(),
        status: 'approved',
        isHidden: false,
        rating: 5,
        downloadsCount: editingExam?.downloadsCount || 0,
        educationLevel: examLevel,
        classLevel: examClassLevel,
        classOrForm: examClassLevel,
        subject: examSubject,
        documentType: 'Past Papers',
        paperNo: examPaperNo,
        isForSale: examIsForSale,
        price: examIsForSale ? Number(examPrice) || 0 : 0,
        views: editingExam?.views || 0,
      };

      if (editingExam) {
        await updateDocument(editingExam.id, payload);
        setExamActionToast('Mtihani umerekebishwa kikamilifu!');
        setIsEditExamModalOpen(false);
      } else {
        await saveDocumentMetadata(payload);
        setExamActionToast(`Mtihani "${cleanTitle}" umeongezwa kikamilifu!`);
        setIsAddExamModalOpen(false);
      }
      setExamFile(null);
      setExamFileProgress(0);
      await loadDocs();
    } catch (err: any) {
      console.error('Error saving exam:', err);
      setExamModalError('Imeshindikana kuhifadhi mtihani: ' + (err?.message || err));
    } finally {
      setExamIsUploading(false);
      setIsAdminActionLoading(false);
    }
  };

  const handleDeleteDoc = async (id: string, title: string) => {
    if (!isAdmin) return;
    if (!window.confirm(`Je, una uhakika unataka kufuta mtihani huu: "${title}"?`)) {
      return;
    }

    try {
      await deleteDocumentMetadata(id);
      appToast('Mtihani umefutwa kikamilifu!', 'success');
      await loadDocs();
    } catch (err: any) {
      console.error('Error deleting exam:', err);
      appToast('Imeshindikana kufuta mtihani: ' + (err.message || err), 'error');
    }
  };

  const canAccessDirectly = (doc: DocumentMetadata) => {
    if (!doc.isForSale) return true;
    if (userProfile && (doc.uploadedBy === userProfile.uid || userProfile.role === 'admin' || userProfile.role === 'super_admin')) return true;
    return false;
  };

  const handleDocClick = (doc: DocumentMetadata) => {
    setQuickViewDoc(doc);
    setQuickViewTab('pdf');
    setQuickViewGoogleViewer(false);
  };

  const extractGoogleDriveId = (url: string): string | null => {
    if (!url) return null;
    const regD = /\/d\/([a-zA-Z0-9-_]+)/;
    const matchD = url.match(regD);
    if (matchD && matchD[1]) {
      return matchD[1];
    }
    const regId = /[?&]id=([a-zA-Z0-9-_]+)/;
    const matchId = url.match(regId);
    if (matchId && matchId[1]) {
      return matchId[1];
    }
    if (/^[a-zA-Z0-9-_]{20,100}$/.test(url.trim())) {
      return url.trim();
    }
    return null;
  };

  const getDownloadInfo = (doc: DocumentMetadata) => {
    const activeDriveUrl = doc.driveUrl || (doc as any).downloadUrl || localStorage.getItem('lupa_drive_' + doc.id);
    if (activeDriveUrl) {
      const formatted = formatGoogleDriveUrls(activeDriveUrl);
      return { 
        url: formatted.embedUrl || formatted.directUrl || activeDriveUrl, 
        directUrl: formatted.directUrl || activeDriveUrl,
        title: doc.title,
        isDrive: formatted.isDrive
      };
    }
    
    return { 
      url: '', 
      directUrl: '',
      title: doc.title || 'Mtihani wa Masomo',
      isDrive: false
    };
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchasingDoc) return;

    try {
      setOrderSaving(true);

      const orderPayload: any = {
        userId: userProfile?.uid || 'guest',
        customerName: buyerName,
        customerPhone: buyerPhone,
        paymentMethod: buyerNetwork,
        items: [{
          id: purchasingDoc.id,
          name: purchasingDoc.title,
          price: purchasingDoc.price,
          quantity: 1,
          type: purchasingDoc.documentType || 'document'
        }],
        totalAmount: purchasingDoc.price || 0,
        status: 'pending',
        notes: `Ombi la kununua nyaraka: ${purchasingDoc.title} (Aina: ${purchasingDoc.documentType || 'Nyaraka'})`
      };

      // Save order to Firebase
      const orderId = await saveOrder(orderPayload);

      // Create WhatsApp purchase message
      let waMessage = `📋 *AGIZO JIPYA LA NYARAKA - LUPANULLA ELIMU HUB*\n`;
      waMessage += `------------------------------------------------\n`;
      waMessage += `*Namba ya Agizo:* #${orderId.substring(0, 7).toUpperCase()}\n`;
      waMessage += `*Mteja:* ${buyerName}\n`;
      waMessage += `*Simu:* ${buyerPhone}\n`;
      waMessage += `*Njia ya Malipo:* ${buyerNetwork}\n`;
      waMessage += `------------------------------------------------\n`;
      waMessage += `*NYENZO INAYOAGIZWA:*\n`;
      waMessage += `1. *${purchasingDoc.title}*\n`;
      waMessage += `   _Mwandishi/Mpakiaji:_ ${purchasingDoc.uploadedByName || 'Mwanachama'}\n`;
      waMessage += `   _Bei:_ TSh ${(purchasingDoc.price || 0).toLocaleString()}\n`;
      waMessage += `------------------------------------------------\n`;
      waMessage += `💰 *JUMLA YA KULIPIA:* TSh ${(purchasingDoc.price || 0).toLocaleString()}\n\n`;
      waMessage += `Tafadhali wasilisha agizo langu na unipe maelekezo ya jinsi ya kutuma malipo ili nipate nyenzo hii. Asante!`;

      const waUrl = getPaymentWhatsAppUrl(waMessage);

      appToast('Agizo limetengenezwa! Unahamishiwa WhatsApp kukamilisha malipo...', 'success');
      setShowPurchaseModal(false);

      setTimeout(() => {
        window.open(waUrl, '_blank');
      }, 1200);

    } catch (err) {
      console.error('Purchase order saving error:', err);
      appToast('Imeshindwa kutengeneza agizo. Tafadhali jaribu tena.', 'error');
    } finally {
      setOrderSaving(false);
    }
  };

  // --- NEW: Exam Results Check States ---
  const [candidateCode, setCandidateCode] = useState<string>('');
  const [checkingResult, setCheckingResult] = useState<boolean>(false);
  const [checkedResult, setCheckedResult] = useState<ExamResult | null>(null);
  const [resultLookupError, setResultLookupError] = useState<string | null>(null);
  const [dbResults, setDbResults] = useState<ExamResult[]>([]);
  const [selectedResultForModal, setSelectedResultForModal] = useState<ExamResult | null>(null);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState(false);

  // --- NEW: NECTA Past Papers Library Wizard States & Configuration ---
  const [nectaWizardLevel, setNectaWizardLevel] = useState<string>('f4');
  const [nectaWizardSubject, setNectaWizardSubject] = useState<string>('physics');
  const [nectaWizardYear, setNectaWizardYear] = useState<string>('2023');
  const [requestedPapers, setRequestedPapers] = useState<string[]>([]);
  const [isRequesting, setIsRequesting] = useState<boolean>(false);

  const NECTA_LEVELS = [
    { id: 'std7', name: 'Darasa la 7 (PSLE)', description: 'Mitihani ya Kuhitimu Elimu ya Msingi' },
    { id: 'f2', name: 'Kidato cha 2 (FTSEE)', description: 'Upimaji wa Kitaifa Kidato cha Pili' },
    { id: 'f4', name: 'Kidato cha 4 (CSEE)', description: 'Mtihani wa Kuhitimu Elimu ya Sekondari' },
    { id: 'f6', name: 'Kidato cha 6 (ACSEE)', description: 'Mtihani wa Kidato cha Sita na Vyuo' },
  ];

  const NECTA_SUBJECTS: Record<string, { id: string; name: string }[]> = {
    std7: [
      { id: 'mathematics', name: 'Mathematics (Hisabati)' },
      { id: 'science', name: 'Science & Tech (Sayansi)' },
      { id: 'social-studies', name: 'Social Studies (Maarifa ya Jamii)' },
      { id: 'civic-moral', name: 'Civic & Moral (Uraia na Maadili)' },
      { id: 'english', name: 'English Language (Kiingereza)' },
      { id: 'kiswahili', name: 'Kiswahili' },
    ],
    f2: [
      { id: 'basic-math', name: 'Basic Mathematics' },
      { id: 'physics', name: 'Physics (Fizikia)' },
      { id: 'chemistry', name: 'Chemistry (Kemia)' },
      { id: 'biology', name: 'Biology (Biolojia)' },
      { id: 'geography', name: 'Geography (Jiografia)' },
      { id: 'history', name: 'History (Historia)' },
      { id: 'civics', name: 'Civics (Uraia)' },
      { id: 'english', name: 'English Language' },
      { id: 'kiswahili', name: 'Kiswahili' },
    ],
    f4: [
      { id: 'basic-math', name: 'Basic Mathematics' },
      { id: 'physics', name: 'Physics (Fizikia)' },
      { id: 'chemistry', name: 'Chemistry (Kemia)' },
      { id: 'biology', name: 'Biology (Biolojia)' },
      { id: 'geography', name: 'Geography (Jiografia)' },
      { id: 'history', name: 'History (Historia)' },
      { id: 'civics', name: 'Civics (Uraia)' },
      { id: 'english', name: 'English Language' },
      { id: 'kiswahili', name: 'Kiswahili' },
      { id: 'commerce', name: 'Commerce (Biashara)' },
      { id: 'bookkeeping', name: 'Book-keeping' },
    ],
    f6: [
      { id: 'physics', name: 'Physics (Fizikia)' },
      { id: 'chemistry', name: 'Chemistry (Kemia)' },
      { id: 'biology', name: 'Biology (Biolojia)' },
      { id: 'adv-math', name: 'Advanced Mathematics' },
      { id: 'geography', name: 'Geography (Jiografia)' },
      { id: 'history', name: 'History (Historia)' },
      { id: 'english', name: 'English Language' },
      { id: 'kiswahili', name: 'Kiswahili' },
      { id: 'general-studies', name: 'General Studies' },
    ],
  };

  const NECTA_YEARS = Array.from({ length: 2026 - 1994 + 1 }, (_, i) => (2026 - i).toString());

  // Load active publisher configuration
  const [adsenseActive, setAdsenseActive] = useState<boolean>(() => localStorage.getItem('lup_adsense_active') !== 'false');

  const handleLookupResult = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckedResult(null);
    setResultLookupError(null);
    
    const code = candidateCode.trim().toUpperCase();
    if (!code) return;

    setCheckingResult(true);
    try {
      // 1. Kwanza tafuta kwenye hifadhidata ya ndani ya Firestore
      const match = await fetchExamResultByCode(code);
      if (match) {
        setCheckedResult(match);
      } else {
        // 2. Kama haijapatikana, tafuta kwenye mitandao na mifumo mingine ya NECTA kupitia API yetu yenye Search Grounding
        try {
          const response = await fetch('/api/check-necta', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ candidateCode: code }),
          });
          
          if (response.ok) {
            const externalResult = await response.json();
            if (externalResult && externalResult.subjects && externalResult.subjects.length > 0) {
              setCheckedResult({
                ...externalResult,
                isExternal: true
              });
            } else {
              setResultLookupError('Samahani! Hakuna matokeo yaliyopatikana kwa nambari ya mtihani uliyoingiza. Hakikisha namba na mwaka vipo sahihi (Mfano: S0101/0001/2023).');
            }
          } else {
            const errorData = await response.json().catch(() => ({}));
            setResultLookupError(errorData.error || 'Samahani! Hakuna matokeo yaliyopatikana kwa nambari hii kwenye hifadhidata yetu wala mtandaoni kwa sasa.');
          }
        } catch (apiErr) {
          console.error('Error searching online NECTA results:', apiErr);
          setResultLookupError('Hitilafu imetokea wakati wa kuwasiliana na mfumo wa utafutaji wa NECTA mtandaoni. Tafadhali jaribu tena.');
        }
      }
    } catch (err) {
      console.error('Error fetching exam result:', err);
      setResultLookupError('Hitilafu imetokea wakati wa kutafuta matokeo. Tafadhali jaribu tena baadae.');
    } finally {
      setCheckingResult(false);
    }
  };

  const loadResults = async () => {
    try {
      const results = await fetchExamResults();
      setDbResults(results || []);
    } catch (err) {
      console.error("Error loading exam results:", err);
      setDbResults([]);
    }
  };

  const trimmedSearch = searchQuery.trim();
  const searchedYear = /^(19[6-9]\d|20[0-3]\d)$/.test(trimmedSearch) ? Number(trimmedSearch) : null;

  useEffect(() => {
    void countApprovedExams().then((count) => {
      if (typeof count === 'number') {
        setTotalExamsCount(count);
      }
    });
    loadResults();
    const checkBookmarks = async () => {
      if (!userProfile?.uid) {
        const storedBookmarks = localStorage.getItem('lupa_bookmarks');
        if (storedBookmarks) {
          setBookmarkedIds(JSON.parse(storedBookmarks));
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

    const checkCompletedExams = async () => {
      if (!userProfile?.uid) {
        const storedCompleted = localStorage.getItem('lupa_completed_exams');
        if (storedCompleted) {
          try {
            setCompletedExamIds(JSON.parse(storedCompleted));
          } catch (e) {}
        }
        return;
      }
      try {
        const completed = await fetchUserCompletedExams(userProfile.uid);
        setCompletedExamIds(completed);
      } catch (e) {
        console.error(e);
      }
    };

    checkBookmarks();
    checkCompletedExams();
  }, [userProfile?.uid]);

  const mapLevelToCategorySlug = (level: string): string | undefined => {
    const norm = level.toLowerCase();
    if (norm === 'primary') return 'primary';
    if (norm === 'o-level') return 'secondary';
    if (norm === 'a-level') return 'advanced';
    if (norm === 'colleges') return 'colleges';
    return undefined;
  };

  const handleDeepSearchExams = async () => {
    const qText = searchQuery.trim();
    if (!qText || deepSearching) return;
    stopDeepSearchRef.current = false;
    setDeepSearching(true);
    setDeepSearchProgress({ scanned: 0, matched: 0 });
    try {
      const filters: Record<string, any> = { status: 'approved' };
      if (selectedSubject) {
        filters.subject = selectedSubject;
      } else if (selectedYear) {
        filters.year = Number(selectedYear);
      } else if (selectedLevel) {
        const slug = mapLevelToCategorySlug(selectedLevel);
        if (slug) filters.categorySlug = slug;
      } else if (selectedType !== 'Practical') {
        filters.documentType = 'Past Papers';
      }

      const result = await searchDocumentsDeep(filters, qText, {
        maxScanned: 2400,
        pageSize: 200,
        shouldStop: () => stopDeepSearchRef.current,
        onProgress: ({ scanned, matched }) => setDeepSearchProgress({ scanned, matched }),
      });

      if (result.items.length > 0) {
        setDocuments((prev) => {
          const seen = new Set(prev.map((d) => d.id));
          const merged = [...prev];
          for (const item of result.items) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              merged.push(item);
            }
          }
          return merged;
        });
        appToast(`Zimepatikana nyaraka ${result.items.length} kutoka kwenye kumbukumbu za mitihani.`, 'success');
      } else if (!result.stopped) {
        appToast(`Hakuna matokeo zaidi ndani ya mitihani ${result.scanned.toLocaleString()} iliyokaguliwa.`, 'info');
      }
    } catch (err) {
      console.warn('Deep search error:', err);
      appToast('Hitilafu imetokea wakati wa kutafuta. Jaribu tena.', 'error');
    } finally {
      setDeepSearching(false);
    }
  };

  const loadDocs = async (append = false) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      // Practical / Instructions exams are stored under documentType: 'Notes' by CSV import
      if (selectedType === 'Practical') {
        if (append) {
          setHasMoreDocs(false);
          return;
        }
        const practicals = await fetchPracticalExams(150);
        setDocuments(practicals);
        setLastDocCursor(null);
        setHasMoreDocs(false);
        return;
      }

      const levelSlug = mapLevelToCategorySlug(selectedLevel);
      const parsedYearFilter = selectedYear ? Number(selectedYear) : null;
      const effectiveYear =
        parsedYearFilter && Number.isFinite(parsedYearFilter) ? parsedYearFilter : searchedYear;

      // Pick the single best composite-indexed filter in firestore.indexes.json
      const pageFilters: Parameters<typeof fetchDocumentsPage>[0] = { status: 'approved' };
      const usingSingleFieldIndex = Boolean(selectedSubject || effectiveYear || levelSlug);
      if (selectedSubject) {
        pageFilters.subject = selectedSubject;
      } else if (effectiveYear) {
        pageFilters.year = effectiveYear;
      } else if (levelSlug) {
        pageFilters.categorySlug = levelSlug;
      } else {
        pageFilters.documentType = 'Past Papers';
      }

      const pageSize = usingSingleFieldIndex ? 120 : 96;
      const page = await fetchDocumentsPage(
        pageFilters,
        pageSize,
        append ? lastDocCursor : null
      );

      let items = page.items || [];
      if (usingSingleFieldIndex) {
        items = items.filter((doc) => isPastPaperDocument(doc));
      }

      // Fallback if existing legacy past papers don't have documentType === 'Past Papers'
      if (!append && !usingSingleFieldIndex && items.length === 0) {
        const broadPage = await fetchDocumentsPage({ status: 'approved' }, 96, null);
        items = (broadPage.items || []).filter((doc) => isPastPaperDocument(doc));
        setLastDocCursor(broadPage.lastDoc);
        setHasMoreDocs(broadPage.hasMore);
      } else {
        setLastDocCursor(page.lastDoc);
        setHasMoreDocs(page.hasMore);
      }
      setDocuments((prev) => {
        if (!append) return items;
        const existingIds = new Set(prev.map((d) => d.id));
        return [...prev, ...items.filter((d) => !existingIds.has(d.id))];
      });
    } catch (e) {
      console.error(e);
      if (!append) {
        setError('Imeshindwa kupakia nyaraka za mitihani kwa sasa. Tafadhali jaribu tena.');
        setDocuments([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Query Firestore directly whenever a primary indexed filter changes so all 7,200+ exams are reachable
  useEffect(() => {
    void loadDocs(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSubject, selectedYear, selectedLevel, selectedType === 'Practical', searchedYear]);

  const handleToggleBookmark = async (doc: DocumentMetadata, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid navigating
    
    if (!userProfile?.uid) {
      // Fallback for guest
      let updated: string[];
      if (bookmarkedIds.includes(doc.id)) {
        updated = bookmarkedIds.filter(id => id !== doc.id);
      } else {
        updated = [...bookmarkedIds, doc.id];
      }
      setBookmarkedIds(updated);
      localStorage.setItem('lupa_bookmarks', JSON.stringify(updated));
      return;
    }

    try {
      const isNowBookmarked = await toggleBookmarkFirestore(userProfile.uid, {
        id: doc.id,
        type: 'exam',
        title: doc.title
      });
      
      if (isNowBookmarked) {
        setBookmarkedIds(prev => [...prev, doc.id]);
      } else {
        setBookmarkedIds(prev => prev.filter(id => id !== doc.id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleCompletedExam = async (doc: DocumentMetadata, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid navigating card click
    
    const isCurrentlyCompleted = completedExamIds.includes(doc.id);
    let updated: string[];
    
    if (isCurrentlyCompleted) {
      updated = completedExamIds.filter(id => id !== doc.id);
    } else {
      updated = [...completedExamIds, doc.id];
    }
    setCompletedExamIds(updated);

    if (!userProfile?.uid) {
      localStorage.setItem('lupa_completed_exams', JSON.stringify(updated));
      return;
    }

    try {
      const isNowCompleted = await toggleCompletedExam(userProfile.uid, doc.id, isCurrentlyCompleted);
      if (isNowCompleted !== !isCurrentlyCompleted) {
        if (isNowCompleted) {
          setCompletedExamIds(prev => (prev.includes(doc.id) ? prev : [...prev, doc.id]));
        } else {
          setCompletedExamIds(prev => prev.filter(id => id !== doc.id));
        }
      }
    } catch (err) {
      console.warn('Failed to toggle completed exam:', err);
    }
  };

  // Filter application (Past Papers remain strictly dedicated to Exams/Past Papers)
  const filteredDocs = documents.filter((doc) => {
    if (!isPastPaperDocument(doc)) return false;

    const safeTags = Array.isArray(doc.tags) ? doc.tags : [];
    const safeTitle = doc.title || '';
    const safeDescription = doc.description || '';
    const safeSubject = doc.subject || '';

    // Basic global search (Title, Tags, Category, Subject, etc.)
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      safeTitle.toLowerCase().includes(searchLower) ||
      safeDescription.toLowerCase().includes(searchLower) ||
      safeSubject.toLowerCase().includes(searchLower) ||
      safeTags.some(t => t.toLowerCase().includes(searchLower));

    // Advanced specific filters
    const docTypeRaw = `${doc.type || ''} ${doc.resourceType || ''} ${doc.category || ''} ${safeTags.join(' ')}`.toLowerCase();
    const docType = doc.type || (docTypeRaw.includes('necta') ? 'NECTA' : docTypeRaw.includes('mock') ? 'Mock' : docTypeRaw.includes('terminal') ? 'Terminal' : 'Majaribio');
    const matchesType = !selectedType ||
      docType.toLowerCase() === selectedType.toLowerCase() ||
      docTypeRaw.includes(selectedType.toLowerCase());

    const subFilterLower = selectedSubject.toLowerCase();
    const combinedSubjectText = `${safeSubject} ${safeTitle} ${safeTags.join(' ')}`.toLowerCase();
    const matchesSubject = !selectedSubject ||
      safeTags.some(t => t.toLowerCase() === subFilterLower || t.toLowerCase().includes(subFilterLower)) ||
      safeSubject.toLowerCase().includes(subFilterLower) ||
      safeTitle.toLowerCase().includes(subFilterLower) ||
      (subFilterLower === 'mathematics' && (combinedSubjectText.includes('math') || combinedSubjectText.includes('hisabati')));

    const docYear = doc.year || (safeTags.includes('2023') ? 2023 : safeTags.includes('2022') ? 2022 : 2024);
    const matchesYear = !selectedYear || String(docYear) === selectedYear;

    const combinedLevelText = `${safeTags.join(' ')} ${doc.educationLevel || ''} ${doc.classLevel || ''} ${doc.classOrForm || ''} ${doc.categorySlug || ''}`.toLowerCase();
    const isPrimary =
      doc.categorySlug === 'primary' ||
      ['primary', 'msingi', 'darasa', 'standard', 'psle', 'sfna', 'std7', 'std4'].some(k => combinedLevelText.includes(k));
    const isAlevel =
      doc.categorySlug === 'advanced' ||
      ['advanced', 'a-level', 'form v', 'form vi', 'form 5', 'form 6', 'kidato cha tano', 'kidato cha sita', 'acsee', 'f6'].some(k => combinedLevelText.includes(k));

    const isCollege =
      doc.categorySlug === 'colleges' ||
      ['college', 'vyuo', 'chuo', 'ualimu', 'teacher', 'diploma', 'dtee', 'gatce', 'nactvet'].some(k => combinedLevelText.includes(k));

    let docLevel = 'O-Level';
    if (isPrimary) docLevel = 'Primary';
    else if (isAlevel) docLevel = 'A-Level';
    else if (isCollege) docLevel = 'Colleges';

    const matchesLevel = !selectedLevel || docLevel.toLowerCase() === selectedLevel.toLowerCase();

    return matchesSearch && matchesType && matchesSubject && matchesYear && matchesLevel;
  });

  const getDocSubject = (doc: DocumentMetadata) => {
    if (doc.subject) return doc.subject;
    const safeTags = Array.isArray(doc.tags) ? doc.tags : [];
    const safeTitle = (doc.title || '').toLowerCase();
    // Look through standard subjects
    const subjects = [
      'Mathematics', 'Basic Mathematics', 'Advanced Mathematics', 'Physics', 'Chemistry', 'Biology', 
      'History', 'Geography', 'Civics', 'English', 'Kiswahili', 'Commerce', 'Bookkeeping', 'Physical Education', 'Chinese'
    ];
    for (const s of subjects) {
      if (
        safeTitle.includes(s.toLowerCase()) || 
        safeTags.some(t => t.toLowerCase() === s.toLowerCase() || t.toLowerCase().includes(s.toLowerCase()))
      ) {
        // Normalize names
        if (s.toLowerCase().includes('math')) return 'Mathematics (Hisabati)';
        if (s.toLowerCase().includes('phy')) return 'Physics (Fizikia)';
        if (s.toLowerCase().includes('chem')) return 'Chemistry (Kemia)';
        if (s.toLowerCase().includes('bio')) return 'Biology (Biolojia)';
        if (s.toLowerCase().includes('hist')) return 'History (Historia)';
        if (s.toLowerCase().includes('geo')) return 'Geography (Jiografia)';
        if (s.toLowerCase().includes('civ')) return 'Civics (Uraia)';
        if (s.toLowerCase().includes('eng')) return 'English Language';
        if (s.toLowerCase().includes('kisw')) return 'Kiswahili';
        if (s.toLowerCase().includes('comm')) return 'Commerce (Biashara)';
        if (s.toLowerCase().includes('book')) return 'Book-keeping';
        return s;
      }
    }
    return doc.category || 'Masomo Mengine';
  };

  const getSubjectTheme = (subjectName: string) => {
    const sub = subjectName.toLowerCase();
    
    if (sub.includes('math') || sub.includes('hisabati')) {
      return {
        gradient: 'from-blue-700 via-indigo-800 to-slate-900',
        accentColor: 'text-blue-200',
        icon: Compass,
        image: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:12px_12px]'
      };
    }
    if (sub.includes('physics') || sub.includes('fizikia')) {
      return {
        gradient: 'from-violet-800 via-indigo-900 to-slate-950',
        accentColor: 'text-indigo-200',
        icon: Atom,
        image: 'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] [background-size:10px_10px]'
      };
    }
    if (sub.includes('chemistry') || sub.includes('kemia')) {
      return {
        gradient: 'from-teal-700 via-emerald-900 to-slate-950',
        accentColor: 'text-teal-200',
        icon: Sparkles,
        image: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[radial-gradient(#ffffff0c_1.5px,transparent_1.5px)] [background-size:16px_16px]'
      };
    }
    if (sub.includes('biology') || sub.includes('biolojia')) {
      return {
        gradient: 'from-emerald-700 via-teal-900 to-slate-950',
        accentColor: 'text-emerald-100',
        icon: GraduationCap,
        image: 'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:8px_8px]'
      };
    }
    if (sub.includes('history') || sub.includes('historia')) {
      return {
        gradient: 'from-amber-800 via-red-900 to-slate-950',
        accentColor: 'text-amber-200',
        icon: FileText,
        image: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[repeating-linear-gradient(45deg,#ffffff03_0px,#ffffff03_2px,transparent_2px,transparent_10px)]'
      };
    }
    if (sub.includes('geography') || sub.includes('jiografia')) {
      return {
        gradient: 'from-sky-700 via-blue-900 to-slate-950',
        accentColor: 'text-sky-200',
        icon: Globe,
        image: 'https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[radial-gradient(#ffffff0d_1.5px,transparent_1.5px)] [background-size:14px_14px]'
      };
    }
    if (sub.includes('civics') || sub.includes('uraia')) {
      return {
        gradient: 'from-red-700 via-rose-900 to-slate-950',
        accentColor: 'text-red-200',
        icon: Scale,
        image: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[linear-gradient(45deg,#ffffff04_25%,transparent_25%,transparent_75%,#ffffff04_75%,#ffffff04)] [background-size:16px_16px] [background-position:0_0,8px_8px]'
      };
    }
    if (sub.includes('english') || sub.includes('kiingereza')) {
      return {
        gradient: 'from-fuchsia-800 via-purple-950 to-slate-950',
        accentColor: 'text-fuchsia-200',
        icon: BookOpen,
        image: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[repeating-linear-gradient(to_right,#ffffff03_0px,#ffffff03_1px,transparent_1px,transparent_12px)]'
      };
    }
    if (sub.includes('kiswahili')) {
      return {
        gradient: 'from-orange-700 via-amber-900 to-slate-950',
        accentColor: 'text-orange-200',
        icon: BookOpen,
        image: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:10px_10px]'
      };
    }
    if (sub.includes('commerce') || sub.includes('biashara') || sub.includes('bookkeeping') || sub.includes('uhasibu')) {
      return {
        gradient: 'from-cyan-700 via-indigo-900 to-slate-950',
        accentColor: 'text-cyan-200',
        icon: FileText,
        image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=400&q=80',
        pattern: 'bg-[linear-gradient(to_bottom,#ffffff06_1px,transparent_1px)] [background-size:10px_8px]'
      };
    }
    
    // Default fallback
    return {
      gradient: 'from-slate-700 via-slate-800 to-slate-950',
      accentColor: 'text-slate-300',
      icon: BookOpen,
      image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=400&q=80',
      pattern: 'bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:12px_12px]'
    };
  };

  const resolvePreferredExamCover = (doc: DocumentMetadata): string => {
    const customUrl = resolveDirectImageUrl(doc.thumbnailUrl || doc.imageUrl || doc.coverImage);
    if (customUrl && !failedCoverUrls[customUrl]) return customUrl;
    const levelDefault = getDefaultExamCoverUrl(doc);
    if (levelDefault && !failedCoverUrls[levelDefault]) return levelDefault;
    return '';
  };

  const hasVisibleCustomCover = (doc: DocumentMetadata): boolean => {
    return Boolean(resolvePreferredExamCover(doc));
  };

  const renderBookCover = (doc: DocumentMetadata, variant: 'card' | 'modal' = 'card') => {
    const subject = getDocSubject(doc);
    const theme = getSubjectTheme(subject);
    const IconComponent = theme.icon || BookOpen;
    
    const year = doc.year || 2024;
    const safeTags = Array.isArray(doc.tags) ? doc.tags : [];
    const typeLabel = doc.type || (safeTags.includes('NECTA') ? 'NECTA' : 'Mock');
    const customImageUrl = resolvePreferredExamCover(doc);
    const showCustomCover = Boolean(customImageUrl);

    // Real uploaded cover artwork: show the full image cleanly without cropping or overlaid badges
    if (showCustomCover) {
      const customMaxWidth =
        variant === 'modal'
          ? 'max-w-[148px] sm:max-w-[184px]'
          : 'max-w-[122px] sm:max-w-[138px]';
      const customImgMaxHeight = variant === 'modal' ? 'max-h-[240px]' : 'max-h-[168px]';

      return (
        <div
          className={`relative w-fit ${customMaxWidth} rounded-xl overflow-hidden shadow-sm flex-shrink-0 self-center bg-[#FFFDF5] border border-[#EAD98B]/80 flex items-center justify-center group-hover:shadow-md transition-all duration-300`}
        >
          <img
            src={customImageUrl}
            alt={doc.title || subject}
            className={`block w-auto h-auto max-w-full ${customImgMaxHeight} object-contain object-center group-hover:scale-[1.02] transition-transform duration-300 pointer-events-none`}
            referrerPolicy="no-referrer"
            onError={() => {
              setFailedCoverUrls((prev) =>
                prev[customImageUrl] ? prev : { ...prev, [customImageUrl]: true }
              );
            }}
          />
        </div>
      );
    }

    const fallbackImageUrl = theme.image || null;
    const sizeClass =
      variant === 'modal'
        ? 'w-[126px] h-[176px] sm:w-[144px] sm:h-[200px]'
        : 'w-[98px] h-[138px] sm:w-[108px] sm:h-[148px]';

    return (
      <div className={`relative ${sizeClass} rounded-2xl overflow-hidden shadow-lg flex-shrink-0 bg-gradient-to-br ${theme.gradient} flex flex-col justify-between p-2.5 text-white select-none group-hover:scale-[1.03] transition-transform duration-300 border border-white/15`}>
        {/* Subject fallback photo */}
        {fallbackImageUrl ? (
          <img 
            src={fallbackImageUrl} 
            alt={doc.title || subject} 
            className="absolute inset-0 w-full h-full object-cover object-center opacity-100 group-hover:scale-105 transition-transform duration-500 pointer-events-none" 
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : null}

        {/* Subtle top and bottom edge scrims so center photo remains bright and clear */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-transparent to-slate-950/85 pointer-events-none" />
        
        {/* Subtle book spine edge */}
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-black/30 rounded-l-2xl z-10 pointer-events-none" />

        {/* Header/Badge on cover */}
        <div className="relative z-10 flex justify-between items-start gap-1">
          <span className="text-[7.5px] font-black uppercase tracking-wider bg-slate-950/75 backdrop-blur-xs px-1.5 py-0.5 rounded border border-white/25 shadow-xs">
            {typeLabel}
          </span>
          {completedExamIds.includes(doc.id) ? (
            <span className="text-xs font-extrabold text-emerald-300 bg-emerald-950/85 px-1.5 py-0.5 rounded border border-emerald-400/50 backdrop-blur-xs flex items-center gap-0.5" title="Mtihani huu umekamilika">
              <CheckCircle2 size={9} className="text-emerald-400" />
              ✓
            </span>
          ) : (
            <span className="text-xs font-mono font-black text-white bg-slate-950/75 px-1.5 py-0.5 rounded border border-white/15 backdrop-blur-xs">
              {year}
            </span>
          )}
        </div>

        {/* Bottom Subject Pill tucked cleanly so center photo stays unobstructed */}
        <div className="relative z-10 mt-auto flex flex-col items-center text-center gap-1 pt-1">
          <div className="inline-flex items-center gap-1 bg-slate-950/80 backdrop-blur-sm px-2 py-1 rounded-lg border border-white/20 max-w-full">
            {IconComponent ? (
              <IconComponent size={11} className={`${theme.accentColor || 'text-cyan-200'} shrink-0`} />
            ) : (
              <BookOpen size={11} className="text-cyan-200 shrink-0" />
            )}
            <span className="text-xs font-black uppercase tracking-wide leading-snug truncate text-white">
              {subject.replace(/\s*\(.*\)/, '')}
            </span>
          </div>
          <span className="text-[6px] font-black uppercase tracking-widest text-white/85 drop-shadow">
            ELIMU HUB
          </span>
        </div>
      </div>
    );
  };

  // Sort application
  const sortedDocs = [...filteredDocs].sort((a, b) => {
    const aTags = Array.isArray(a.tags) ? a.tags : [];
    const bTags = Array.isArray(b.tags) ? b.tags : [];
    if (sortBy === 'subjectYear') {
      const subA = getDocSubject(a);
      const subB = getDocSubject(b);
      const subCompare = subA.localeCompare(subB);
      if (subCompare !== 0) return subCompare;
      
      const yrA = a.year || (aTags.includes('2023') ? 2023 : aTags.includes('2022') ? 2022 : aTags.includes('2024') ? 2024 : 2026);
      const yrB = b.year || (bTags.includes('2023') ? 2023 : bTags.includes('2022') ? 2022 : bTags.includes('2024') ? 2024 : 2026);
      return yrB - yrA; // Newer year first
    } else if (sortBy === 'newest') {
      return b.createdAt - a.createdAt;
    } else if (sortBy === 'views') {
      return b.views - a.views;
    } else if (sortBy === 'alphabetical') {
      return (a.title || '').localeCompare(b.title || '');
    }
    return 0;
  });

  // Find matching verified document in the system
  const parsedYear = parseInt(nectaWizardYear, 10);
  const matchingDoc = documents.find(d => {
    if (!isPastPaperDocument(d)) return false;
    const matchesYear = Number(d.year) === parsedYear;
    const dTags = Array.isArray(d.tags) ? d.tags : [];
    const combinedType = `${d.type || ''} ${d.category || ''} ${d.resourceType || ''} ${dTags.join(' ')}`.toLowerCase();
    const matchesType = combinedType.includes('necta') || combinedType.includes('past paper');
    
    const tagsStr = `${dTags.join(' ')} ${d.educationLevel || ''} ${d.classLevel || ''} ${d.classOrForm || ''} ${d.categorySlug || ''}`.toLowerCase();
    const levelMatch = 
      (nectaWizardLevel === 'std7' && (tagsStr.includes('psle') || tagsStr.includes('primary') || tagsStr.includes('darasa la 7') || tagsStr.includes('standard 7') || tagsStr.includes('standard vii'))) ||
      (nectaWizardLevel === 'std4' && (tagsStr.includes('sfna') || tagsStr.includes('primary') || tagsStr.includes('darasa la 4') || tagsStr.includes('standard 4') || tagsStr.includes('standard iv'))) ||
      (nectaWizardLevel === 'f2' && (tagsStr.includes('ftsee') || tagsStr.includes('f2') || tagsStr.includes('kidato cha pili') || tagsStr.includes('ftna') || tagsStr.includes('form 2') || tagsStr.includes('form ii'))) ||
      (nectaWizardLevel === 'f4' && (tagsStr.includes('csee') || tagsStr.includes('f4') || tagsStr.includes('kidato cha nne') || tagsStr.includes('form 4') || tagsStr.includes('form iv'))) ||
      (nectaWizardLevel === 'f6' && (tagsStr.includes('acsee') || tagsStr.includes('f6') || tagsStr.includes('kidato cha sita') || tagsStr.includes('form 6') || tagsStr.includes('form vi') || tagsStr.includes('advanced')));

    const subjLower = nectaWizardSubject.toLowerCase();
    const subjSpaced = subjLower.replace(/-/g, ' ');
    const combinedSubjectText = `${tagsStr} ${d.subject || ''} ${d.title || ''}`.toLowerCase();
    const subjectMatch =
      combinedSubjectText.includes(subjLower) ||
      combinedSubjectText.includes(subjSpaced) ||
      (subjLower === 'basic-math' && (combinedSubjectText.includes('basic math') || combinedSubjectText.includes('mathematics'))) ||
      (subjLower === 'adv-math' && combinedSubjectText.includes('advanced math'));

    return matchesYear && matchesType && levelMatch && subjectMatch;
  });

  const levelLabels: Record<string, string> = {
    std7: 'Darasa la 7 (PSLE)',
    std4: 'Darasa la 4 (SFNA)',
    f2: 'Kidato cha 2 (FTSEE)',
    f4: 'Kidato cha 4 (CSEE)',
    f6: 'Kidato cha 6 (ACSEE)'
  };

  const currentSubjectLabel = NECTA_SUBJECTS[nectaWizardLevel]?.find(s => s.id === nectaWizardSubject)?.name || nectaWizardSubject;
  const currentLevelLabel = levelLabels[nectaWizardLevel] || nectaWizardLevel;
  const paperRequestKey = `${nectaWizardLevel}-${nectaWizardSubject}-${nectaWizardYear}`;
  const isPaperAlreadyRequested = requestedPapers.includes(paperRequestKey);

  const handleRequestPaper = () => {
    setIsRequesting(true);
    setTimeout(() => {
      setRequestedPapers(prev => [...prev, paperRequestKey]);
      setIsRequesting(false);
    }, 1000);
  };

  // Popular Trending Carousel subset (strictly Past Papers & Exams)
  const trendingPapers = [...documents]
    .filter((doc) => isPastPaperDocument(doc))
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 3);

  return (
    <div id="mitihani-view" className="ds-stack animate-fade-in text-slate-800 relative">
      {examActionToast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3 text-[13px] font-semibold flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-600 shrink-0" />
            <span>{examActionToast}</span>
          </div>
          <button type="button" onClick={() => setExamActionToast(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X size={15} />
          </button>
        </div>
      )}
      {/* Exam Timer Floating Widget */}
      {showTimer && <ExamTimer onClose={() => setShowTimer(false)} />}
      
      {/* ── Banner Section ── */}
      <section className="bg-gradient-to-r from-cyan-600 via-cyan-800 to-indigo-950 rounded-3xl p-6 sm:p-10 text-white shadow-lg relative overflow-hidden border border-cyan-500/10">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-200 ds-label border border-cyan-400/30">
              <TrendingUp size={13} className="text-amber-400" />
              Scribd-Drive File Sharing Integrated
            </span>
            <h1 className="ds-h1 uppercase">Past Papers &amp; Mitihani</h1>
            <p className="ds-body text-slate-200">
              Vinjari maktaba yetu kubwa ya past papers za NECTA, majaribio ya Mock ya mikoa na wilaya, na mitihani ya kawaida ya muhula. Soma mtandaoni na pakua bure!
            </p>
          </div>
          
          <div className="ds-btn-group md:flex-col lg:flex-row flex-shrink-0">
            <button 
              onClick={() => setShowTimer(!showTimer)}
              className={`ds-btn transition-all shadow-md cursor-pointer ${
                showTimer 
                  ? 'bg-amber-400 text-amber-950 hover:bg-amber-500' 
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Clock size={16} /> 
              <span>{showTimer ? 'Funga Kipima Muda' : 'Kipima Muda (Timer)'}</span>
            </button>

            {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') ? (
              <button 
                onClick={handleOpenAddModal}
                className="ds-btn bg-emerald-500 hover:bg-emerald-600 text-white transition-all shadow-md cursor-pointer"
              >
                <Plus size={16} />
                <span>Ongeza Mtihani Mpya (Admin)</span>
              </button>
            ) : (
              <div className="bg-white/10 backdrop-blur-sm border border-white/20 text-white min-h-[48px] px-5 rounded-[10px] text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm">
                <BookOpen size={16} className="text-cyan-300 animate-pulse" />
                <span>Njia ya Usomaji Imewashwa</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Trending & Popular Past Papers Carousel Slider ── */}
      <section className="space-y-5">
        <h2 className="ds-h2 text-slate-900 flex items-center gap-2.5">
          <TrendingUp size={22} className="text-cyan-600 shrink-0" />
          <span>Mitihani Maarufu Wiki Hii</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 ds-grid">
          {trendingPapers.map((paper) => {
            const docAccent = paper.accent || 'border-cyan-300';
            return (
              <div 
                key={paper.id}
                onClick={() => handleDocClick(paper)}
                className={`bg-white border-l-4 ${docAccent} border border-slate-200 p-4 rounded-3xl shadow-sm hover:shadow-md hover:border-cyan-300 transition-all cursor-pointer flex gap-4 min-h-[11rem] h-auto group`}
              >
                {/* Beautiful Book Cover Thumbnail */}
                {renderBookCover(paper)}

                {/* Details */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs text-slate-400 font-bold uppercase tracking-wider">
                      <span>{paper.type || 'NECTA'} &bull; {paper.year || 2023}</span>
                      <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-xs">{paper.category}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-950 text-xs sm:text-sm leading-snug line-clamp-2 group-hover:text-cyan-600 transition-colors">
                        {paper.title}
                      </h3>
                      <p className="text-slate-500 text-xs line-clamp-2 leading-normal mt-0.5 font-medium">
                        {paper.documentExcerpt || paper.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 mt-1.5">
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-400 font-bold gap-2">
                      <span>{paper.views} views</span>
                      <button
                        onClick={(e) => handleToggleCompletedExam(paper, e)}
                        title={completedExamIds.includes(paper.id) ? "Weka alama kama haujakamilisha" : "Weka alama kama mtihani umekamilika"}
                        className={`px-2 py-0.5 rounded-lg text-xs font-extrabold flex items-center gap-1 border transition-all shrink-0 cursor-pointer ${
                          completedExamIds.includes(paper.id) 
                            ? 'bg-emerald-500/10 text-emerald-700 border-emerald-300 shadow-2xs' 
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-700'
                        }`}
                      >
                        <div className={`w-3 h-3 rounded border flex items-center justify-center transition-colors ${
                          completedExamIds.includes(paper.id) ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                        }`}>
                          {completedExamIds.includes(paper.id) && <CheckCircle size={8} className="stroke-[3]" />}
                        </div>
                        <span>{completedExamIds.includes(paper.id) ? 'Imekamilika ✓' : 'Kamilisha'}</span>
                      </button>
                      <span className="text-cyan-600 flex items-center gap-0.5 font-extrabold">Fungua &rarr;</span>
                    </div>

                    {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
                      <div className="flex gap-2 justify-end pt-1.5 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(paper)}
                          className="bg-cyan-50 hover:bg-cyan-100 text-cyan-700 px-2.5 py-1 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Edit size={10} /> Hariri / Link ya Blob
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(paper.id, paper.title)}
                          className="bg-red-50 hover:bg-red-100 text-red-600 px-2 py-1 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={10} /> Futa
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {adsenseActive && (
        <GoogleAdSenseUnit slot="1377068250" className="my-2" />
      )}

      {/* ── Advanced Search & Filter Workspace ── */}
      <div className="ds-panel bg-white border border-slate-200 shadow-sm space-y-5">
        
        {/* Row 1: Big Search Input */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search size={18} />
          </div>
          <input 
            type="text" 
            placeholder="Tafuta mtihani kwa mada, somo, namba ya past paper, mwaka, au neno lolote..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="ds-input w-full bg-slate-50 border border-slate-200 pl-10 pr-4 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 transition-all"
          />
        </div>

        {/* Row 2: Select Filters */}
        <div className="grid ds-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 pt-1">
          
          <div className="space-y-1.5">
            <label className="ds-label text-slate-500 block">Aina ya Mtihani</label>
            <select 
              value={selectedType} 
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full min-h-[44px] bg-slate-50 border border-slate-250 rounded-[10px] px-3 text-[14px] font-medium focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 cursor-pointer"
            >
              <option value="">Aina Zote</option>
              <option value="Past_Paper">Past Papers (Maswali)</option>
              <option value="Solutions">Marking Schemes / Majibu</option>
              <option value="Practical">Practical / Instructions</option>
              <option value="NECTA">NECTA National</option>
              <option value="Mock">Mock za Mikoa</option>
              <option value="Terminal">Terminal &amp; Exams</option>
              <option value="Majaribio">Majaribio ya Mada</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Ngazi ya Shule</label>
            <select 
              value={selectedLevel} 
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full bg-slate-50 border border-slate-250 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 cursor-pointer"
            >
              <option value="">Ngazi Zote</option>
              <option value="Primary">Shule ya Msingi (Primary)</option>
              <option value="O-Level">O-Level (F1-F4)</option>
              <option value="A-Level">A-Level (F5-F6)</option>
              <option value="Colleges">Vyuo / Ualimu (Colleges)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Somo (Subject)</label>
            <select 
              value={selectedSubject} 
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full bg-slate-50 border border-slate-250 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 cursor-pointer"
            >
              <option value="">Masomo Yote</option>
              <option value="Biology">Biology</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Physics">Physics</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Basic Mathematics">Basic Mathematics</option>
              <option value="Advanced Mathematics">Advanced Mathematics</option>
              <option value="Geography">Geography</option>
              <option value="History">History</option>
              <option value="Kiswahili">Kiswahili</option>
              <option value="English">English</option>
              <option value="Civics">Civics</option>
              <option value="General Studies">General Studies</option>
              <option value="Agriculture">Agriculture</option>
              <option value="Commerce">Commerce</option>
              <option value="Book Keeping">Book Keeping</option>
              <option value="Food & Nutrition">Food &amp; Nutrition</option>
              <option value="Computer Studies">Computer Studies</option>
              <option value="Electrical Engineering">Electrical Engineering</option>
              <option value="Bible Knowledge">Bible Knowledge</option>
              <option value="Dini ya Kiislamu">Dini ya Kiislamu</option>
              <option value="Divinity">Divinity</option>
              <option value="Sayansi">Sayansi</option>
              <option value="Uraia">Uraia</option>
              <option value="Arithmetic">Arithmetic</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Mwaka (Year)</label>
            <select 
              value={selectedYear} 
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full bg-slate-50 border border-slate-250 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 cursor-pointer"
            >
              <option value="">Miaka Yote</option>
              {Array.from({ length: 2026 - 1994 + 1 }, (_, i) => 2026 - i).map(yr => (
                <option key={yr} value={yr.toString()}>{yr}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Panga kwa (Sort)</label>
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full bg-slate-50 border border-slate-250 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 cursor-pointer"
            >
              <option value="subjectYear">Somo na Mwaka (A-Z, 2026-2010)</option>
              <option value="newest">Mpya Zaidi</option>
              <option value="views">Kusomwa Sana (Views)</option>
              <option value="alphabetical">Herufi (A-Z)</option>
            </select>
          </div>

        </div>

      </div>

      {/* ── Main Catalog Document Grid ── */}
      <div className="space-y-4">
        <div className="flex justify-between items-center text-xs text-slate-400 font-bold">
          <p>
            Kupata mitihani {sortedDocs.length.toLocaleString()} kulingana na vichujio vyako
            {totalExamsCount !== null && (
              <span className="text-slate-500">
                {' '}(jumla ya mitihani {totalExamsCount.toLocaleString()} kwenye mfumo)
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {trimmedSearch && (
              deepSearching ? (
                <button
                  type="button"
                  onClick={() => { stopDeepSearchRef.current = true; }}
                  className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 font-bold text-xs cursor-pointer"
                >
                  Simamisha ({deepSearchProgress?.scanned ?? 0} zimekaguliwa)
                </button>
              ) : hasMoreDocs ? (
                <button
                  type="button"
                  onClick={() => void handleDeepSearchExams()}
                  className="px-3 py-1 rounded-lg bg-[#0F3D75] text-white hover:bg-[#0B2D57] font-bold text-xs cursor-pointer"
                >
                  Tafuta Kwenye Mitihani Yote
                </button>
              ) : null
            )}
            <button 
              onClick={() => {
                setSelectedType('');
                setSelectedLevel('');
                setSelectedSubject('');
                setSelectedYear('');
                onSearchChange('');
              }}
              className="text-cyan-600 hover:underline"
            >
              Futa Vichujio Vyote
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-cyan-600">
            <div className="w-8 h-8 border-4 border-current border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs font-bold uppercase tracking-widest animate-pulse">Inasoma Maktaba ya Nyaraka...</p>
          </div>
        ) : sortedDocs.length > 0 ? (
          sortBy === 'subjectYear' ? (
            <div className="space-y-10">
              {Object.entries(
                sortedDocs.reduce((acc, doc) => {
                  const sub = getDocSubject(doc);
                  if (!acc[sub]) acc[sub] = [];
                  acc[sub].push(doc);
                  return acc;
                }, {} as Record<string, DocumentMetadata[]>)
              ).map(([subject, docs]) => (
                <div key={subject} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
                    <BookOpen size={18} className="text-cyan-600" />
                    <h3 className="ds-h3 text-slate-950">
                      {subject} <span className="text-slate-400 font-mono text-[13px] font-normal">({docs.length} {docs.length === 1 ? 'mtihani' : 'mitihani'})</span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ds-grid">
                    {docs.map((doc, idx) => {
                      const isBookmarked = bookmarkedIds.includes(doc.id);
                      const docAccent = doc.accent || 'border-cyan-200';
                      const fileSizeLabel = formatExamFileSize(doc.sizeKB, (doc as any).sizeBytes);
                      const safeTags = Array.isArray(doc.tags) ? doc.tags : [];
                      const typeLabel = doc.type || (safeTags.includes('NECTA') ? 'NECTA' : 'Mock');
                      const isPremium = safeTags.includes('premium') || safeTags.includes('PRO');
                      const showNewBadge = isRecentlyPosted((doc as any).createdAt || doc.year, idx);

                      return (
                        <div 
                          key={doc.id}
                          onClick={() => handleDocClick(doc)}
                          className="ds-card bg-white border border-slate-200/80 shadow-sm hover:shadow-md hover:border-cyan-300 transition-all cursor-pointer flex gap-4 min-h-[11rem] h-auto hover:scale-[1.01] group"
                        >
                          {/* Beautiful Book Cover Thumbnail */}
                          {renderBookCover(doc)}

                          {/* Details / Info on Right */}
                          <div className="flex-1 flex flex-col justify-between min-w-0">
                            <div className="space-y-1.5">
                              <div className="flex justify-between items-start gap-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {showNewBadge && (
                                    <NewPostBadge
                                      onClick={() => handleDocClick(doc)}
                                      title={`Mtihani mpya: ${doc.title}`}
                                    />
                                  )}
                                  {isPremium && (
                                    <span className="bg-amber-400 text-amber-950 text-xs font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                                      <Crown size={10} /> PRO
                                    </span>
                                  )}
                                  {doc.isForSale ? (
                                    <span className="bg-amber-400 text-amber-950 text-xs font-black px-1.5 py-0.5 rounded-md">
                                      TSh {(doc.price || 0).toLocaleString()}
                                    </span>
                                  ) : (
                                    <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-1.5 py-0.5 rounded-md">
                                      BURE
                                    </span>
                                  )}
                                  {hasVisibleCustomCover(doc) && (
                                    <span className="bg-slate-100 text-slate-600 text-xs font-bold uppercase px-1.5 py-0.5 rounded-md">
                                      {typeLabel}{doc.year ? ` · ${doc.year}` : ''}
                                    </span>
                                  )}
                                </div>
                                
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    onClick={(e) => handleToggleCompletedExam(doc, e)}
                                    title={completedExamIds.includes(doc.id) ? "Weka alama kama haujakamilisha" : "Weka alama kama mtihani umekamilika"}
                                    className={`px-2 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all cursor-pointer ${
                                      completedExamIds.includes(doc.id) 
                                        ? 'bg-emerald-500/10 text-emerald-700 border-emerald-300 shadow-2xs' 
                                        : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-800'
                                    }`}
                                  >
                                    <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
                                      completedExamIds.includes(doc.id) ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                                    }`}>
                                      {completedExamIds.includes(doc.id) && <CheckCircle size={10} className="stroke-[3]" />}
                                    </div>
                                    <span className="hidden xs:inline">{completedExamIds.includes(doc.id) ? 'Imekamilika' : 'Kamilisha'}</span>
                                  </button>

                                  <button 
                                    onClick={(e) => handleToggleBookmark(doc, e)}
                                    className={`p-1.5 rounded-lg border transition-all shrink-0 ${isBookmarked ? 'bg-cyan-50 border-cyan-100 text-cyan-600' : 'bg-slate-50 border-slate-100 text-slate-400 hover:text-slate-600'}`}
                                  >
                                    <Bookmark size={13} className={isBookmarked ? 'fill-current' : ''} />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <h3 className="font-bold text-slate-950 text-xs sm:text-sm leading-snug line-clamp-2 group-hover:text-cyan-600 transition-colors">
                                  {doc.title}
                                </h3>
                                <p className="text-slate-600 text-xs line-clamp-2 leading-normal mt-0.5 font-medium">
                                  {doc.documentExcerpt || doc.description}
                                </p>
                                <div className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1 pt-1.5">
                                  <User size={9} className="text-slate-400 shrink-0" />
                                  <span className="truncate">Mpakiaji: <span className="text-slate-600 font-extrabold">{doc.uploadedByName || 'Mwanachama'}</span></span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-400 font-bold mt-1.5">
                              <span className="flex items-center gap-0.5 text-xs tabular-nums">
                                {fileSizeLabel}
                              </span>
                              <span className="text-cyan-600 font-extrabold inline-flex items-center gap-0.5 hover:underline">
                                SOMA &rarr;
                              </span>
                            </div>

                            {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
                              <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 mt-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => handleOpenEditModal(doc)}
                                  className="bg-cyan-50 hover:bg-cyan-100 text-cyan-700 px-2.5 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit size={10} /> Hariri
                                </button>
                                <button
                                  onClick={() => handleDeleteDoc(doc.id, doc.title)}
                                  className="bg-red-50 hover:bg-red-100 text-red-600 px-2.5 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 size={10} /> Futa
                                </button>
                              </div>
                            )}
                          </div>

                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {sortedDocs.map((doc, idx) => {
                const isBookmarked = bookmarkedIds.includes(doc.id);
                const docAccent = doc.accent || 'border-cyan-200';
                const fileSizeLabel = formatExamFileSize(doc.sizeKB, (doc as any).sizeBytes);
                const typeLabel = doc.type || (doc.tags.includes('NECTA') ? 'NECTA' : 'Mock');
                const isPremium = doc.tags.includes('premium') || doc.tags.includes('PRO');
                const showNewBadge = isRecentlyPosted((doc as any).createdAt || doc.year, idx);

                return (
                  <div 
                    key={doc.id}
                    onClick={() => handleDocClick(doc)}
                    className="ds-card bg-white border border-slate-200/80 shadow-sm hover:shadow-md hover:border-cyan-300 transition-all cursor-pointer flex gap-4 min-h-[11rem] h-auto hover:scale-[1.01] group"
                  >
                    {/* Beautiful Book Cover Thumbnail */}
                    {renderBookCover(doc)}

                    {/* Details / Info on Right */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-start gap-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {showNewBadge && (
                              <NewPostBadge
                                onClick={() => handleDocClick(doc)}
                                title={`Mtihani mpya: ${doc.title}`}
                              />
                            )}
                            {isPremium && (
                              <span className="bg-amber-400 text-amber-950 text-xs font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                                <Crown size={10} /> PRO
                              </span>
                            )}
                            {doc.isForSale ? (
                              <span className="bg-amber-400 text-amber-950 text-xs font-black px-1.5 py-0.5 rounded-md">
                                TSh {(doc.price || 0).toLocaleString()}
                              </span>
                            ) : (
                              <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-1.5 py-0.5 rounded-md">
                                BURE
                              </span>
                            )}
                            {hasVisibleCustomCover(doc) && (
                              <span className="bg-slate-100 text-slate-600 text-xs font-bold uppercase px-1.5 py-0.5 rounded-md">
                                {typeLabel}{doc.year ? ` · ${doc.year}` : ''}
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={(e) => handleToggleCompletedExam(doc, e)}
                              title={completedExamIds.includes(doc.id) ? "Weka alama kama haujakamilisha" : "Weka alama kama mtihani umekamilika"}
                              className={`px-2 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all cursor-pointer ${
                                completedExamIds.includes(doc.id) 
                                  ? 'bg-emerald-500/10 text-emerald-700 border-emerald-300 shadow-2xs' 
                                  : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-800'
                              }`}
                            >
                              <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
                                completedExamIds.includes(doc.id) ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                              }`}>
                                {completedExamIds.includes(doc.id) && <CheckCircle size={10} className="stroke-[3]" />}
                              </div>
                              <span className="hidden xs:inline">{completedExamIds.includes(doc.id) ? 'Imekamilika' : 'Kamilisha'}</span>
                            </button>

                            <button 
                              onClick={(e) => handleToggleBookmark(doc, e)}
                              className={`p-1.5 rounded-lg border transition-all shrink-0 ${isBookmarked ? 'bg-cyan-50 border-cyan-100 text-cyan-600' : 'bg-slate-50 border-slate-100 text-slate-400 hover:text-slate-600'}`}
                            >
                              <Bookmark size={13} className={isBookmarked ? 'fill-current' : ''} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="font-bold text-slate-950 text-xs sm:text-sm leading-snug line-clamp-2 group-hover:text-cyan-600 transition-colors">
                            {doc.title}
                          </h3>
                          <p className="text-slate-600 text-xs line-clamp-2 leading-normal mt-0.5 font-medium">
                            {doc.documentExcerpt || doc.description}
                          </p>
                          <div className="text-[9.5px] text-slate-400 font-bold flex items-center gap-1 pt-1.5">
                            <User size={9} className="text-slate-400 shrink-0" />
                            <span className="truncate">Mpakiaji: <span className="text-slate-600 font-extrabold">{doc.uploadedByName || 'Mwanachama'}</span></span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-400 font-bold mt-1.5">
                        <span className="flex items-center gap-0.5 text-xs tabular-nums">
                          {fileSizeLabel}
                        </span>
                        <span className="text-cyan-600 font-extrabold inline-flex items-center gap-0.5 hover:underline">
                          SOMA &rarr;
                        </span>
                      </div>

                      {(userProfile?.role === 'admin' || userProfile?.role === 'super_admin') && (
                        <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 mt-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleOpenEditModal(doc)}
                            className="bg-cyan-50 hover:bg-cyan-100 text-cyan-700 px-2.5 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Edit size={10} /> Hariri
                          </button>
                          <button
                            onClick={() => handleDeleteDoc(doc.id, doc.title)}
                            className="bg-red-50 hover:bg-red-100 text-red-600 px-2.5 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={10} /> Futa
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 shadow-sm flex flex-col items-center justify-center text-center gap-3 py-16">
            <div className="w-14 h-14 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-1">
              <FolderOpen size={28} className="stroke-[1.5]" />
            </div>
            <h3 className="font-display font-extrabold text-slate-900 text-sm uppercase">Hakuna Karatasi Iliyopatikana</h3>
            <p className="text-slate-400 text-xs max-w-sm leading-relaxed font-medium">
              Sikuweza kupata past papers au mitihani yoyote inayolingana na vichujio vyako vya sasa. Tafadhali jaribu kufuta au kubadilisha masharti ya utafutaji.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
              {trimmedSearch && hasMoreDocs && !deepSearching && (
                <button
                  type="button"
                  onClick={() => void handleDeepSearchExams()}
                  className="py-2 px-4 text-xs font-bold bg-[#0F3D75] hover:bg-[#0B2D57] text-white rounded-xl cursor-pointer"
                >
                  Tafuta &ldquo;{trimmedSearch}&rdquo; Kwenye Mitihani Yote
                </button>
              )}
              <button 
                onClick={() => {
                  setSelectedType('');
                  setSelectedLevel('');
                  setSelectedSubject('');
                  setSelectedYear('');
                  onSearchChange('');
                }}
                className="py-2 px-4 text-xs font-bold bg-slate-950 text-white rounded-xl cursor-pointer"
              >
                FUTA VICHUJIO VYOTE
              </button>
            </div>
          </div>
        )}

        {!loading && hasMoreDocs && (
          <div className="flex justify-center pt-6">
            <button
              type="button"
              onClick={() => void loadDocs(true)}
              disabled={loadingMore}
              className="px-6 py-3 rounded-2xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white font-extrabold text-xs uppercase tracking-wider shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Inapakia...' : 'Pakia Mitihani Zaidi'}
            </button>
          </div>
        )}
      </div>

      {adsenseActive && (
        <GoogleAdSenseUnit slot="1377068250" className="my-2" />
      )}

      <EducationalDisclaimerBox onNavigate={onNavigate} />

      {/* ── Footer Copyright ── */}
      <footer className="pt-8 pb-6 border-t border-slate-200 text-center space-y-2">
        <p className="text-xs text-slate-400 font-medium tracking-wide">
          © 2026 Lupanulla Foundation. Haki miliki zote zimehifadhiwa na kulindwa.
        </p>
        <p className="text-xs text-slate-300 italic max-w-md mx-auto">
          Maudhui haya ya mitihani yanatolewa kwa madhumuni ya kitaaluma pekee kusaidia wanafunzi wa Kitanzania katika maandalizi yao ya mitihani.
        </p>
      </footer>

      <MatokeoValidationModal
        isOpen={isValidationModalOpen}
        onClose={() => setIsValidationModalOpen(false)}
        result={selectedResultForModal}
      />

      {/* PAID DOCUMENT PURCHASE MODAL OVERLAY */}
      {showPurchaseModal && purchasingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 animate-fade-in animate-duration-150">
          <div className="bg-white text-slate-800 w-full max-w-md p-6 sm:p-8 rounded-3xl shadow-2xl relative space-y-6 border border-slate-100">
            <button 
              onClick={() => setShowPurchaseModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-all cursor-pointer p-1 rounded-full hover:bg-slate-100"
            >
              <X size={18} />
            </button>

            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold uppercase tracking-widest border border-amber-200">
                <Sparkles size={10} /> Nyenzo Inauzwa
              </span>
              <h3 className="font-sans font-extrabold text-slate-900 text-base sm:text-lg">
                Lipia Kupata Nyaraka Hii
              </h3>
              <p className="text-slate-500 font-semibold text-xs leading-relaxed max-w-sm mx-auto">
                Nyaraka <span className="text-emerald-600 font-extrabold">"{purchasingDoc.title}"</span> imeandaliwa na mwandishi <span className="text-slate-700 font-extrabold">{purchasingDoc.uploadedByName || 'Mwanachama'}</span> na inauzwa kwa <span className="text-emerald-600 font-black">TSh {(purchasingDoc.price || 0).toLocaleString()}</span>.
              </p>
            </div>

            <form onSubmit={handleConfirmPurchase} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Jina Lako Kamili</label>
                <input 
                  type="text" 
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Mfano: Juma Ally"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Namba yako ya Simu ya Malipo</label>
                <input 
                  type="tel" 
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="Mfano: 0712345678"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Mtandao wa Malipo</label>
                <select 
                  value={buyerNetwork}
                  onChange={(e) => setBuyerNetwork(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer"
                >
                  <option value="M-Pesa">Vodacom M-Pesa</option>
                  <option value="Tigo Pesa">Tigo Pesa</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Halopesa">Halotel Halopesa</option>
                </select>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs text-slate-500 leading-relaxed space-y-1 font-semibold">
                <p className="font-extrabold text-slate-700">📌 Jinsi ya kukamilisha:</p>
                <p>1. Bonyeza "Agiza Sasa hapa chini" ili kuhifadhi agizo lako.</p>
                <p>2. Utaelekezwa moja kwa moja kwenye WhatsApp ya kituo cha huduma Lupanulla.</p>
                <p>3. Tuma ujumbe huo ili upokee maelekezo ya jinsi ya kulipia kwa urahisi na kupokea nyaraka yako.</p>
              </div>

              <button
                type="submit"
                disabled={orderSaving}
                className="w-full py-3 px-5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {orderSaving ? 'Inatengeneza Agizo...' : `Agiza Sasa hivi (TSh ${(purchasingDoc.price || 0).toLocaleString()})`}
                <ArrowRight size={14} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Admin Add/Edit Exam Modal ── */}
      {(isAddExamModalOpen || isEditExamModalOpen) && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-100 animate-scale-up">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-600 via-teal-700 to-indigo-950 p-6 text-white flex justify-between items-center flex-shrink-0">
              <div>
                <h3 className="font-display font-extrabold text-lg uppercase tracking-tight">
                  {editingExam ? 'Hariri Mtihani' : 'Ongeza Mtihani Mpya'}
                </h3>
                <p className="text-emerald-100 text-xs">Jaza fomu hapa chini ili kuweka mtihani kwenye mfumo</p>
              </div>
              <button 
                onClick={() => {
                  setIsAddExamModalOpen(false);
                  setIsEditExamModalOpen(false);
                }}
                className="bg-white/10 hover:bg-white/20 p-2 rounded-full transition-all text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body / Scrollable Form */}
            <form onSubmit={handleSaveExam} className="flex-1 overflow-y-auto p-6 space-y-4">
              {examModalError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800 flex items-start gap-2.5 text-left">
                  <XCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <span className="flex-1">{examModalError}</span>
                  <button type="button" onClick={() => setExamModalError(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                {/* Title */}
                <div className="md:col-span-2 space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Kichwa cha Mtihani (Title) *</label>
                    <button
                      type="button"
                      onClick={() => handleAutoDetectExam()}
                      disabled={examAutoDetecting}
                      className="text-xs text-emerald-700 hover:text-emerald-800 font-extrabold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 cursor-pointer disabled:opacity-50"
                    >
                      {examAutoDetecting ? <Loader size={11} className="animate-spin" /> : <Wand2 size={11} />}
                      <span>Utambuzi wa Moja kwa Moja (Auto-Detect)</span>
                    </button>
                  </div>
                  <input 
                    type="text" 
                    required
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    placeholder="Mfano: NECTA Physics Form IV 2024"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                  />
                </div>

                {/* Description */}
                <div className="md:col-span-2 space-y-1">
                  <Suspense fallback={<div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">Loading rich text editor...</div>}>
                    <RichTextEditor
                      id="mitihani-exam-description-editor"
                      label="Maelezo Mafupi &amp; Maelekezo (Description &amp; Instructions)"
                      value={examDescriptionHtml || examDescription}
                      initialJson={examDescriptionJson}
                      onChange={(payload) => {
                        setExamDescriptionHtml(payload.html);
                        setExamDescriptionJson(payload.json);
                        setExamDescription(payload.plainText);
                      }}
                      compact
                      minHeight="130px"
                      showPreviewToggle
                      placeholder="Maelezo na maelekezo muhimu kuhusu mtihani huu..."
                    />
                  </Suspense>
                </div>

                {/* Subject */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Somo (Subject)</label>
                  <select 
                    value={examSubject}
                    onChange={(e) => setExamSubject(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer"
                  >
                    <option value="Basic Mathematics">Basic Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Biology">Biology</option>
                    <option value="Geography">Geography</option>
                    <option value="History">History</option>
                    <option value="Civics">Civics</option>
                    <option value="English Language">English Language</option>
                    <option value="Kiswahili">Kiswahili</option>
                    <option value="Commerce">Commerce</option>
                    <option value="Bookkeeping">Bookkeeping</option>
                    <option value="General Studies">General Studies</option>
                    <option value="Advanced Mathematics">Advanced Mathematics</option>
                  </select>
                </div>

                {/* Year */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Mwaka (Year)</label>
                  <input 
                    type="number" 
                    required
                    value={examYear}
                    onChange={(e) => setExamYear(Number(e.target.value))}
                    placeholder="2026"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                  />
                </div>

                {/* Education Level */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Kiwango cha Elimu (Level)</label>
                  <select 
                    value={examLevel}
                    onChange={(e) => setExamLevel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer"
                  >
                    <option value="Primary">Primary (Msingi)</option>
                    <option value="O-Level">O-Level (Sekondari Form 1-4)</option>
                    <option value="A-Level">A-Level (Sekondari Form 5-6)</option>
                  </select>
                </div>

                {/* Class Level */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Darasa (Class Level)</label>
                  <select 
                    value={examClassLevel}
                    onChange={(e) => setExamClassLevel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer"
                  >
                    <option value="Form 1">Form 1</option>
                    <option value="Form 2">Form 2</option>
                    <option value="Form 3">Form 3</option>
                    <option value="Form 4">Form 4</option>
                    <option value="Form 5">Form 5</option>
                    <option value="Form 6">Form 6</option>
                    <option value="Standard 7">Standard 7</option>
                    <option value="Standard 4">Standard 4</option>
                  </select>
                </div>

                {/* Direct PDF Upload + Google Drive PDF URL */}
                <div className="md:col-span-2 space-y-2.5">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                    Pakia Faili la PDF Moja kwa Moja (Hiari - Hadi {Math.round(MAX_PDF_SIZE_BYTES / (1024 * 1024))}MB)
                  </label>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files?.[0]) {
                        handleExamFileSelection(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => document.getElementById('mitihani-exam-file-input')?.click()}
                    className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                      examFile ? 'border-emerald-500 bg-emerald-50/30' : 'border-slate-200 hover:border-emerald-400 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="file"
                      id="mitihani-exam-file-input"
                      accept="application/pdf,.pdf"
                      onChange={(e) => handleExamFileSelection(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    {examFile ? (
                      <div className="flex items-center justify-between gap-3 text-left">
                        <div className="flex items-center gap-2.5 text-emerald-700 min-w-0">
                          <FileCheck size={20} className="shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{examFile.name}</p>
                            <p className="text-xs font-mono text-slate-500">{(examFile.size / 1024).toFixed(1)} KB · PDF Halali</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setExamFile(null);
                          }}
                          className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer"
                        >
                          Ondoa
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2 text-xs text-slate-500 font-semibold">
                        <Upload size={16} className="text-emerald-600" />
                        <span>Bofya au buruta faili la PDF kutoka kwenye kifaa chako</span>
                      </div>
                    )}
                  </div>

                  {examIsUploading && (
                    <div className="bg-slate-900 rounded-xl p-3 text-white space-y-1">
                      <div className="flex justify-between text-xs font-mono font-bold">
                        <span className="text-cyan-400">INAPAKIA PDF KWENYE FIREBASE STORAGE...</span>
                        <span>{examFileProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div style={{ width: `${examFileProgress}%` }} className="h-full bg-emerald-400 rounded-full transition-all" />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                      {examFile ? 'AU Link ya Blob / Google Drive / PDF (Si Lazima)' : 'Link ya PDF — Vercel Blob, Google Drive au Direct URL *'}
                    </label>
                    <button
                      type="button"
                      onClick={() => handleAutoDetectExam(examDriveUrl)}
                      disabled={!examDriveUrl || examAutoDetecting}
                      className="text-xs text-emerald-700 hover:text-emerald-800 font-extrabold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 cursor-pointer disabled:opacity-50"
                    >
                      {examAutoDetecting ? <Loader size={11} className="animate-spin" /> : <Wand2 size={11} />}
                      <span>Utambuzi wa Kiungo (Auto-Detect Link)</span>
                    </button>
                  </div>
                  {(examExcerptLoading || examExcerpt) && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-1.5 text-left">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                        <span>Maandishi Halisi Kutoka Kwenye Document</span>
                        {examExcerptLoading && <span className="text-emerald-600">Inasoma PDF...</span>}
                      </div>
                      {examExcerpt && (
                        <p className="text-xs text-slate-700 bg-white border border-emerald-100 rounded-lg p-2.5 whitespace-pre-line leading-relaxed">
                          {examExcerpt}
                        </p>
                      )}
                    </div>
                  )}

                  <input 
                    type="url" 
                    required={!examFile}
                    value={examDriveUrl}
                    onChange={(e) => setExamDriveUrl(e.target.value)}
                    onBlur={async () => {
                      const url = examDriveUrl.trim();
                      if (!examFile && url && !examExcerpt && /^https?:\/\/.+/i.test(url)) {
                        setExamExcerptLoading(true);
                        try {
                          const res = await fetchRemotePdfExcerpt(url, 480);
                          if (res.hasSelectableText && res.excerpt) {
                            setExamExcerpt(res.excerpt);
                            if (!examDescription.trim() && !extractPlainText(examDescriptionHtml).trim()) {
                              setExamDescription(res.excerpt);
                              setExamDescriptionHtml(`<p>${res.excerpt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')}</p>`);
                            }
                          }
                        } finally {
                          setExamExcerptLoading(false);
                        }
                      }
                    }}
                    placeholder="https://...public.blob.vercel-storage.com/mtihani.pdf au https://drive.google.com/file/d/..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                  />

                  {/* Cover Image / Vercel Blob Image Link */}
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                        Picha ya Kifuniko / Cover Image — Link ya Vercel Blob au URL (Hiari)
                      </label>
                      {examThumbnailUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setExamThumbnailUrl('')}
                          className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Ondoa picha
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={examThumbnailUrl}
                      onChange={(e) => setExamThumbnailUrl(e.target.value)}
                      placeholder="https://...public.blob.vercel-storage.com/cover-image.jpg"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-800"
                    />
                    {examThumbnailUrl.trim() && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <img
                          src={resolveDirectImageUrl(examThumbnailUrl.trim())}
                          alt="Hakiki ya picha ya kifuniko"
                          className="w-20 h-16 object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.opacity = '0.25';
                          }}
                        />
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-bold text-slate-700">Hakiki ya Picha ya Kifuniko</p>
                          <p className="text-xs text-slate-500 truncate">{examThumbnailUrl.trim()}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Kundi la Mtihani (Category)</label>
                  <select 
                    value={examCategory}
                    onChange={(e) => setExamCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer"
                  >
                    <option value="Past Papers">Past Papers</option>
                    <option value="Mock Exams">Mock Exams</option>
                    <option value="Terminal Exams">Terminal Exams</option>
                    <option value="Mid-Term Exams">Mid-Term Exams</option>
                    <option value="Monthly Tests">Monthly Tests</option>
                  </select>
                </div>

                {/* Paper Number */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Namba ya Karatasi (Paper No)</label>
                  <input 
                    type="text" 
                    value={examPaperNo}
                    onChange={(e) => setExamPaperNo(e.target.value)}
                    placeholder="Paper 1, Paper 2, Practical"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                  />
                </div>

                {/* Tags */}
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Lebo (Tags) - Tenganisha kwa mkato</label>
                  <input 
                    type="text" 
                    value={examTagsInput}
                    onChange={(e) => setExamTagsInput(e.target.value)}
                    placeholder="NECTA, Past Paper, Fizikia, 2024"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                  />
                </div>

                {/* Is For Sale */}
                <div className="md:col-span-2 flex items-center gap-2 py-2">
                  <input 
                    type="checkbox" 
                    id="examIsForSale"
                    checked={examIsForSale}
                    onChange={(e) => setExamIsForSale(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="examIsForSale" className="text-xs font-extrabold text-slate-700 cursor-pointer select-none">
                    Mtihani huu unahitaji malipo ili kuusoma? (Kuuza)
                  </label>
                </div>

                {/* Price (if for sale) */}
                {examIsForSale && (
                  <div className="md:col-span-2 space-y-1 animate-fade-in">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Bei ya Mtihani (TSh) *</label>
                    <input 
                      type="number" 
                      required={examIsForSale}
                      value={examPrice}
                      onChange={(e) => setExamPrice(Number(e.target.value))}
                      placeholder="Bei kwa Shilingi za Kitanzania (Mfano: 500)"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                    />
                  </div>
                )}
              </div>

              {/* Submit and Cancel Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddExamModalOpen(false);
                    setIsEditExamModalOpen(false);
                  }}
                  className="flex-1 py-3 px-4 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  disabled={isAdminActionLoading || examIsUploading}
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {examIsUploading ? `Inapakia PDF (${examFileProgress}%)...` : isAdminActionLoading ? 'Inahifadhi...' : 'Hifadhi Mtihani'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── QUICK VIEW MODAL OVERLAY ── */}
      {quickViewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-2 sm:p-4 animate-fade-in animate-duration-150 text-left">
          <div className="bg-white text-slate-800 w-full max-w-5xl h-[92dvh] md:h-[82dvh] rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row relative border border-slate-100">
            {/* Close Button */}
            <button 
              type="button"
              onClick={() => setQuickViewDoc(null)}
              className="absolute top-4 right-4 z-20 text-slate-400 hover:text-slate-600 transition-all cursor-pointer p-1.5 rounded-full bg-white/90 hover:bg-slate-100 shadow-sm border border-slate-200"
            >
              <X size={18} />
            </button>

            {/* LEFT SIDE: Preview & Tabs */}
            <div className="w-full md:w-1/2 bg-slate-950 flex flex-col h-[52%] md:h-full border-b md:border-b-0 md:border-r border-slate-800 relative">
              {/* Tab Selector */}
              <div className="flex bg-slate-900/95 p-2 border-b border-slate-800 justify-center items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickViewTab('pdf')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    quickViewTab === 'pdf' 
                      ? 'bg-cyan-500 text-slate-950 shadow-sm' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <FileText size={13} />
                  Faili Halisi la PDF
                </button>
                <button
                  type="button"
                  onClick={() => setQuickViewTab('summary')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    quickViewTab === 'summary' 
                      ? 'bg-cyan-500 text-slate-950 shadow-sm' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <BookOpen size={13} />
                  Muhtasari wa Document
                </button>
              </div>

              {/* Tab Contents */}
              <div className={`flex-1 ${quickViewTab === 'pdf' ? 'p-2 sm:p-3 overflow-hidden' : 'p-4 sm:p-5 overflow-y-auto'} flex flex-col justify-start`}>
                {quickViewTab === 'summary' ? (
                  <div className="space-y-4 max-w-md mx-auto w-full text-slate-200 py-2">
                    {/* Visual Cover Preview with crisp image + metadata */}
                    <div className="flex items-center gap-4 sm:gap-5 bg-slate-900/70 p-3.5 rounded-2xl border border-slate-800">
                      {renderBookCover(quickViewDoc, 'modal')}
                      <div className="space-y-2 text-left min-w-0 flex-1">
                        <span className="inline-block bg-cyan-500/15 text-cyan-300 text-xs font-black px-2 py-0.5 rounded-md border border-cyan-400/25 uppercase tracking-widest">
                          {quickViewDoc.type || 'Nyaraka ya PDF'} · {quickViewDoc.year || 2026}
                        </span>
                        <h4 className="font-display font-extrabold text-white text-xs sm:text-sm uppercase tracking-tight leading-snug line-clamp-3">
                          {quickViewDoc.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen size={12} className="text-cyan-400" />
                            {getDocSubject(quickViewDoc)}
                          </span>
                          <span className="text-slate-500">•</span>
                          <span>{(quickViewDoc as any).classLevel || quickViewDoc.classOrForm || 'Tanzania'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Verbatim Excerpt directly from the PDF document */}
                    <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 space-y-2 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="text-xs font-black text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                          <FileText size={12} />
                          Maandishi Halisi Kutoka Kwenye Document
                        </h5>
                        {loadingQuickViewExcerpt && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Loader size={11} className="animate-spin" />
                            Inasoma PDF...
                          </span>
                        )}
                      </div>
                      {(() => {
                        const verbatimText = quickViewDoc.documentExcerpt || liveQuickViewExcerpt;
                        if (verbatimText) {
                          return (
                            <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-line bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 font-reading">
                              {verbatimText}
                            </p>
                          );
                        }
                        if (quickViewDoc.description) {
                          return (
                            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                              {quickViewDoc.description}
                            </p>
                          );
                        }
                        return (
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {loadingQuickViewExcerpt
                              ? 'Inachota maandishi ya mwanzo kutoka kwenye PDF...'
                              : 'Fungua tab ya "Faili Halisi la PDF" kusoma nakala kamili ya nyaraka hii.'}
                          </p>
                        );
                      })()}
                    </div>

                    {/* Verified metadata summary */}
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="p-3 bg-slate-900 rounded-2xl border border-slate-800 space-y-1">
                        <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Kiwango</span>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-100 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-md">
                          {quickViewDoc.educationLevel || 'Sekondari / Elimu'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-900 rounded-2xl border border-slate-800 space-y-1">
                        <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Mtaala Rasmi</span>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-cyan-400 bg-cyan-500/10 border border-cyan-400/20 px-2 py-0.5 rounded-md">
                          <ShieldCheck size={12} /> Umethibitishwa
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col">
                    {(() => {
                      const rawPdfUrl = quickViewDoc.driveUrl || (quickViewDoc as any).downloadUrl || getDownloadInfo(quickViewDoc).url;
                      const embedUrl = resolvePdfPreviewUrl(rawPdfUrl, quickViewGoogleViewer);
                      const directUrl = resolveDirectDownloadUrl(rawPdfUrl);
                      const isDriveSource = isGoogleDriveUrl(rawPdfUrl);

                      if (!embedUrl) {
                        return (
                          <div className="w-full h-full rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center p-6 text-center space-y-2">
                            <FileText size={32} className="text-slate-500" />
                            <p className="text-xs font-bold text-slate-300">Faili la PDF halijaambatanishwa bado</p>
                            <p className="text-xs text-slate-400 max-w-xs">
                              Tumia tab ya Muhtasari wa Maswali au wasiliana na msimamizi ili kupata nakala kamili.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="w-full h-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 flex flex-col min-h-[260px] md:min-h-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs shrink-0">
                            <span className="text-slate-200 font-bold flex items-center gap-1.5">
                              <FileText size={12} className="text-cyan-400" />
                              PDF Viewer
                            </span>
                            <div className="flex items-center gap-2">
                              {!isDriveSource && (
                                <button
                                  type="button"
                                  onClick={() => setQuickViewGoogleViewer((v) => !v)}
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700 cursor-pointer"
                                >
                                  {quickViewGoogleViewer ? 'Direct PDF View' : 'Google PDF Viewer'}
                                </button>
                              )}
                              {directUrl && (
                                <a
                                  href={directUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-bold"
                                >
                                  <span>Fungua Tab</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                          </div>
                          <iframe
                            src={embedUrl}
                            className="w-full flex-1 border-0 bg-white"
                            title={quickViewDoc.title}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT SIDE: Details & Actions */}
            <div className="w-full md:w-1/2 p-6 sm:p-8 flex flex-col h-[48%] md:h-full justify-between overflow-y-auto">
              <div className="space-y-6">
                {/* Header Badge & Completed Checkbox */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-cyan-100 text-cyan-800 text-xs font-black px-2.5 py-1 rounded-lg border border-cyan-200 uppercase tracking-widest">
                      {quickViewDoc.type || 'NECTA'}
                    </span>
                    <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2.5 py-1 rounded-lg border border-slate-200">
                      Mwaka {quickViewDoc.year || 2024}
                    </span>
                    {quickViewDoc.tags?.includes('premium') && (
                      <span className="bg-amber-100 text-amber-800 text-xs font-black px-2.5 py-1 rounded-lg border border-amber-200 flex items-center gap-0.5">
                        <Crown size={11} /> PRO
                      </span>
                    )}
                  </div>

                  <button
                    onClick={(e) => handleToggleCompletedExam(quickViewDoc, e)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all cursor-pointer ${
                      completedExamIds.includes(quickViewDoc.id) 
                        ? 'bg-emerald-500/10 text-emerald-700 border-emerald-300 shadow-2xs' 
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                      completedExamIds.includes(quickViewDoc.id) ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                    }`}>
                      {completedExamIds.includes(quickViewDoc.id) && <CheckCircle size={11} className="stroke-[3]" />}
                    </div>
                    <span>{completedExamIds.includes(quickViewDoc.id) ? 'Imekamilika ✓' : 'Weka Alama Imekamilika'}</span>
                  </button>
                </div>

                {/* Title & Verbatim Excerpt */}
                <div className="space-y-2 text-left">
                  <h3 className="font-sans font-black text-slate-950 text-base sm:text-lg tracking-tight leading-snug">
                    {quickViewDoc.title}
                  </h3>
                  <p className="text-slate-600 text-xs leading-relaxed font-semibold whitespace-pre-line">
                    {quickViewDoc.documentExcerpt || liveQuickViewExcerpt || quickViewDoc.description || `Soma na upakue nyaraka ya ${getDocSubject(quickViewDoc)} (${quickViewDoc.year || 2024}) kwenye Lupanulla Elimu Hub.`}
                  </p>
                </div>

                {/* Stats block with Rating and Views */}
                <div className="grid grid-cols-3 gap-4 border-y border-slate-100 py-4 text-center">
                  <div className="space-y-0.5">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Watazamaji</span>
                    <span className="text-slate-900 font-black text-xs sm:text-sm">{quickViewDoc.views?.toLocaleString() || '1,500'}</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Ukubwa</span>
                    <span className="text-slate-900 font-black text-xs sm:text-sm tabular-nums">
                      {formatExamFileSize(quickViewDoc.sizeKB, (quickViewDoc as any).sizeBytes)}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Kiwango</span>
                    <span className="text-amber-500 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-0.5">
                      ★ 4.9 <span className="text-slate-400 text-xs font-bold">(85)</span>
                    </span>
                  </div>
                </div>

                {/* Information Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-left">
                  <div className="space-y-1 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Somo</span>
                    <span className="text-slate-900 text-xs font-extrabold">{getDocSubject(quickViewDoc)}</span>
                  </div>
                  <div className="space-y-1 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Kundi</span>
                    <span className="text-slate-900 text-xs font-extrabold">{quickViewDoc.category || 'Past Papers'}</span>
                  </div>
                </div>

                {/* Related Exams / Documents */}
                {(() => {
                  const related = getRelatedDocuments(quickViewDoc, documents, {
                    maxCount: 3,
                    includeHidden: Boolean(userProfile),
                  });
                  if (related.length === 0) return null;
                  return (
                    <div className="space-y-2 pt-2 text-left">
                      <span className="text-xs text-slate-500 font-black uppercase tracking-wider flex items-center gap-1.5">
                        <BookOpen size={12} className="text-cyan-600" />
                        Nyaraka Zinazohusiana (Related Documents)
                      </span>
                      <div className="space-y-1.5">
                        {related.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => setQuickViewDoc(rel)}
                            className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-cyan-50/70 border border-slate-200 hover:border-cyan-300 transition-all cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-extrabold text-cyan-700 uppercase block">
                                {getDocSubject(rel)} · {rel.year || 2024}
                              </span>
                              <span className="text-xs font-bold text-slate-900 line-clamp-1">
                                {rel.title}
                              </span>
                            </div>
                            <ArrowRight size={13} className="text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <EducationalDisclaimerBox
                  compact
                  onNavigate={onNavigate}
                  onLinkClick={() => setQuickViewDoc(null)}
                />
              </div>

              {/* Action Buttons inside footer-like space */}
              <div className="space-y-3 pt-6 border-t border-slate-100 mt-6 flex-shrink-0">
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* Primary: Soma kwa Skrini Nzima */}
                  <button
                    type="button"
                    onClick={() => {
                      setQuickViewDoc(null); // Close preview modal
                      // Trigger direct check or navigate
                      if (!canAccessDirectly(quickViewDoc)) {
                        setPurchasingDoc(quickViewDoc);
                        setBuyerName(userProfile?.name || '');
                        setBuyerPhone(userProfile?.phone || '');
                        setBuyerNetwork('M-Pesa');
                        setShowPurchaseModal(true);
                      } else {
                        onNavigate('reader', quickViewDoc.id);
                      }
                    }}
                    className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-black text-xs sm:text-sm px-6 py-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01]"
                  >
                    <Eye size={16} />
                    Soma Skrini Nzima
                  </button>

                  {/* Secondary: Pakua PDF */}
                  <button
                    type="button"
                    onClick={() => {
                      const downloadInfo = getDownloadInfo(quickViewDoc);
                      // Dispatch the actual download event
                      window.dispatchEvent(new CustomEvent('start-pdf-download', {
                        detail: { 
                          title: downloadInfo.title, 
                          url: downloadInfo.url 
                        }
                      }));
                    }}
                    className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm px-6 py-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01]"
                  >
                    <Download size={16} />
                    Pakua PDF Bure
                  </button>
                </div>

                {/* Additional Option: Zoezi la Saa (Practice Timer) */}
                <button
                  type="button"
                  onClick={() => {
                    setQuickViewDoc(null);
                    setShowTimer(true);
                  }}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs px-4 py-3 rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Clock size={14} className="text-slate-500" />
                  Anza Zoezi la Saa 3 (Simulated Exam)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
