import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
  Loader2,
  Eye,
  Download,
  ExternalLink,
  HardDrive,
  Link2,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  saveDocumentMetadata,
  fetchDocuments,
  uploadPdfToStorage,
  getAccessToken,
} from '../firebase';
import { UserProfile, DocumentMetadata } from '../types';
import {
  EDUCATION_CATEGORIES,
  EducationCategorySlug,
  RESOURCE_TYPES,
  TANZANIA_REGIONS,
  EXAMINATION_TYPES,
  ResourceType,
} from '../data/educationPortalData';
import {
  validatePdfFileFull,
  buildResourceStoragePath,
  findDuplicateDocument,
  formatFileSizeLabel,
  MAX_PDF_SIZE_BYTES,
} from '../utils/pdfUpload';
import { sanitizeRichHtml, extractPlainText } from '../utils/richText';
import { formatGoogleDriveUrls, resolveDirectImageUrl } from '../utils/linkAutoDetector';
import { openGooglePicker } from '../utils/googlePicker';
import { extractPdfVerbatimExcerptFromFile, fetchRemotePdfExcerpt } from '../utils/pdfTextExtractor';
import UploadGuideWidget from './UploadGuideWidget';

import RichTextEditor from './LazyRichTextEditor';

interface UploadViewProps {
  onNavigate: (view: string, id?: string) => void;
  userProfile: UserProfile | null;
}

const CLASS_OPTIONS_BY_CATEGORY: Record<EducationCategorySlug, string[]> = {
  nursery: ['Baby Class', 'Middle Class', 'Pre-Primary (Pre-Unit)'],
  primary: [
    'Standard I',
    'Standard II',
    'Standard III',
    'Standard IV (SFNA)',
    'Standard V',
    'Standard VI',
    'Standard VII (PSLE)',
  ],
  secondary: ['Form I', 'Form II (FTNA)', 'Form III', 'Form IV (CSEE)'],
  advanced: ['Form V', 'Form VI (ACSEE)', 'Form V & VI'],
  colleges: ['NTA Level 4 (Basic Cert)', 'NTA Level 5 (Technician)', 'NTA Level 6 (Ordinary Diploma)', 'DSEE / GATCE'],
  universities: [
    'Year 1 Undergraduate',
    'Year 2 Undergraduate',
    'Year 3–4 Undergraduate',
    'Postgraduate / Research',
  ],
  technical: ['VETA Level I', 'VETA Level II', 'VETA Level III', 'Full Technician Certificate'],
  professional: [
    'Foundation Level',
    'Intermediate Level',
    'Final / Board Level',
    'Executive Short Courses',
  ],
};

const COMMON_SUBJECTS = [
  'Mathematics',
  'Basic Mathematics',
  'Advanced Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English Language',
  'Kiswahili',
  'Civics',
  'History',
  'Geography',
  'Commerce',
  'Book-Keeping',
  'Economics',
  'Accountancy',
  'General Studies',
  'Science & Technology',
  'Social Studies',
  'Civic & Moral Education',
  'Information & Computer Studies (ICS)',
  'Agriculture',
  'Education & Pedagogy',
  'Engineering & Technical',
  'Business Administration',
  'Law & Governance',
  'General Education',
];

export default function UploadView({ onNavigate, userProfile }: UploadViewProps) {
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  // Core metadata fields
  const [title, setTitle] = useState('');
  const [descriptionHtml, setDescriptionHtml] = useState('');
  const [descriptionJson, setDescriptionJson] = useState<Record<string, any> | null>(null);
  const [categorySlug, setCategorySlug] = useState<EducationCategorySlug>('secondary');
  const [classOrForm, setClassOrForm] = useState('Form IV (CSEE)');
  const [subject, setSubject] = useState('Basic Mathematics');
  const [customSubject, setCustomSubject] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('Study Notes');
  const [examinationType, setExaminationType] = useState('Curriculum / Non-Exam');
  const [region, setRegion] = useState('National (NECTA)');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [publisher, setPublisher] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [publishStatus, setPublishStatus] = useState<'approved' | 'hidden' | 'pending'>(isAdmin ? 'approved' : 'pending');

  // Upload source mode
  const [uploadMethod, setUploadMethod] = useState<'pdf_storage' | 'drive_url' | 'google_picker'>('drive_url');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [showLocalPreview, setShowLocalPreview] = useState(false);
  const [driveUrlInput, setDriveUrlInput] = useState('');
  const [pickerFile, setPickerFile] = useState<{ id: string; name: string; embedUrl: string; downloadUrl: string; sizeBytes?: number } | null>(null);

  // Verbatim PDF Excerpt state
  const [documentExcerpt, setDocumentExcerpt] = useState('');
  const [extractingExcerpt, setExtractingExcerpt] = useState(false);
  const [excerptStatusNote, setExcerptStatusNote] = useState<string | null>(null);

  // Legal / copyright confirmation
  const [copyrightAccepted, setCopyrightAccepted] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  // Operational state
  const [existingDocs, setExistingDocs] = useState<DocumentMetadata[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedDoc, setUploadedDoc] = useState<{
    id: string;
    title: string;
    downloadUrl: string;
    status: string;
  } | null>(null);

  useEffect(() => {
    setPublishStatus(isAdmin ? 'approved' : 'pending');
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    fetchDocuments(isAdmin ? undefined : { status: 'approved' }).then((docs) => {
      if (active) setExistingDocs(docs);
    });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const applyExtractedExcerpt = (excerptText: string, pageCount: number, hasSelectableText: boolean) => {
    if (hasSelectableText && excerptText) {
      setDocumentExcerpt(excerptText);
      setExcerptStatusNote(
        `Maandishi halisi (${excerptText.length} herufi) yamenukuliwa moja kwa moja kutoka ukurasa wa 1${pageCount > 1 ? `–${Math.min(pageCount, 3)}` : ''} bila kubadilishwa.`
      );
      setDescriptionHtml((prevHtml) => {
        if (extractPlainText(prevHtml).trim()) return prevHtml;
        const escaped = excerptText
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');
        return `<p>${escaped}</p>`;
      });
    } else {
      setDocumentExcerpt('');
      setExcerptStatusNote('PDF hii ni scan/picha au haikupatikana maandishi yanayochagulika moja kwa moja.');
    }
  };

  useEffect(() => {
    const targetUrl =
      uploadMethod === 'drive_url'
        ? driveUrlInput.trim()
        : uploadMethod === 'google_picker' && pickerFile?.downloadUrl
        ? pickerFile.downloadUrl
        : '';

    if (!targetUrl || !/^https?:\/\/.+/i.test(targetUrl)) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setExtractingExcerpt(true);
      try {
        const res = await fetchRemotePdfExcerpt(targetUrl, 480);
        if (!cancelled) {
          if (res.hasSelectableText && res.excerpt) {
            applyExtractedExcerpt(res.excerpt, res.pageCount, true);
          } else {
            setExcerptStatusNote(
              'Kiungo kimewekwa. Kama PDF iko wazi kwa umma na ina maandishi, yatanukuliwa kiotomatiki.'
            );
          }
        }
      } finally {
        if (!cancelled) setExtractingExcerpt(false);
      }
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [uploadMethod, driveUrlInput, pickerFile?.downloadUrl]);

  const syncExamTypeForResource = (nextResourceType: ResourceType, nextCategorySlug: EducationCategorySlug) => {
    if (nextResourceType === 'NECTA Past Papers') {
      if (nextCategorySlug === 'primary') return 'PSLE';
      if (nextCategorySlug === 'advanced') return 'ACSEE';
      if (nextCategorySlug === 'secondary') return 'CSEE';
      return 'CSEE';
    }
    if (nextResourceType === 'Regional Mock Examinations') return 'Regional Mock';
    if (nextResourceType === 'Pre-NECTA Examinations') return 'Pre-NECTA';
    if (nextResourceType === 'School Examinations') return 'Terminal / Annual';
    if (nextResourceType === 'Marking Schemes') return 'Marking Scheme';
    return 'Curriculum / Non-Exam';
  };

  const handleCategoryChange = (slug: EducationCategorySlug) => {
    setCategorySlug(slug);
    const classOpts = CLASS_OPTIONS_BY_CATEGORY[slug] || [];
    if (classOpts.length > 0) {
      setClassOrForm(classOpts[0]);
    }
    if (resourceType === 'NECTA Past Papers') {
      setExaminationType(syncExamTypeForResource(resourceType, slug));
    }
  };

  const handleResourceTypeChange = (nextType: ResourceType) => {
    setResourceType(nextType);
    setExaminationType(syncExamTypeForResource(nextType, categorySlug));
  };

  const handleFileSelection = async (file: File | null) => {
    setValidationError(null);
    setDuplicateWarning(null);
    setAllowDuplicate(false);

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }

    if (!file) {
      setSelectedFile(null);
      setDocumentExcerpt('');
      setExcerptStatusNote(null);
      return;
    }

    const check = await validatePdfFileFull(file);
    if (!check.valid) {
      setSelectedFile(null);
      setDocumentExcerpt('');
      setExcerptStatusNote(null);
      setValidationError(check.error || 'Invalid PDF file.');
      return;
    }

    setSelectedFile(file);
    const previewBlobUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(previewBlobUrl);

    if (!title.trim()) {
      const cleaned = file.name
        .replace(/\.pdf$/i, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      setTitle(cleaned);
    }

    setExtractingExcerpt(true);
    setExcerptStatusNote(null);
    try {
      const res = await extractPdfVerbatimExcerptFromFile(file, 480);
      applyExtractedExcerpt(res.excerpt, res.pageCount, res.hasSelectableText);
    } finally {
      setExtractingExcerpt(false);
    }
  };

  const handleOpenGooglePicker = async () => {
    setValidationError(null);
    try {
      const token = getAccessToken();
      if (!token) {
        setValidationError('Please sign in with Google first to pick a PDF from Google Drive, or upload a PDF directly from your device.');
        return;
      }
      await openGooglePicker({
        mimeType: 'application/pdf',
        onSelected: (files) => {
          const picked = files[0];
          if (!picked) return;
          const formatted = formatGoogleDriveUrls(picked.url || `https://drive.google.com/file/d/${picked.id}/view`);
          setPickerFile({
            id: picked.id,
            name: picked.name,
            embedUrl: formatted.embedUrl,
            downloadUrl: formatted.directUrl,
            sizeBytes: picked.sizeBytes,
          });
          if (!title.trim()) {
            setTitle(picked.name.replace(/\.pdf$/i, ''));
          }
        },
      });
    } catch (err: any) {
      setValidationError(err?.message || 'Unable to open Google Drive Picker.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setDuplicateWarning(null);

    if (!userProfile) {
      setValidationError('Ni Admin pekee anayeruhusiwa kupakia nyaraka. Tafadhali ingia kwa akaunti ya Admin.');
      return;
    }
    if (!isAdmin) {
      setValidationError('Ruhusa imekataliwa: Upakiaji wa nyaraka ni kwa Admin pekee. Watumiaji wengine ni wasomaji na wapakua nyaraka tu.');
      return;
    }

    const cleanTitle = title.trim().slice(0, 200);
    const resolvedSubject = subject === '__custom__' ? customSubject.trim() : subject;

    if (!cleanTitle) {
      setValidationError('Please enter a clear Resource Title.');
      return;
    }
    if (!resolvedSubject) {
      setValidationError('Please select or enter a Subject.');
      return;
    }
    if (!copyrightAccepted) {
      setValidationError('Please confirm that this educational material is genuine and authorized for publication.');
      return;
    }

    // Duplicate check
    const duplicate = findDuplicateDocument(existingDocs, {
      title: cleanTitle,
      subject: resolvedSubject,
      year,
      fileName: selectedFile?.name,
    });
    if (duplicate && !allowDuplicate) {
      setDuplicateWarning(
        `A similar resource ("${duplicate.title}") already exists in the library. Rename this upload or check "Upload anyway" to proceed.`
      );
      return;
    }

    // Validate selected source
    if (uploadMethod === 'pdf_storage') {
      const check = await validatePdfFileFull(selectedFile);
      if (!check.valid) {
        setValidationError(check.error || 'Please choose a valid PDF file (max 25 MB).');
        return;
      }
    } else if (uploadMethod === 'drive_url') {
      const rawUrl = driveUrlInput.trim();
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        setValidationError('Please enter a valid HTTPS link to the PDF document.');
        return;
      }
      if (rawUrl.includes('orimi.com/pdf-test.pdf') || rawUrl.includes('example.com')) {
        setValidationError('Placeholder or test URLs are not allowed. Please provide a genuine document URL.');
        return;
      }
    } else if (uploadMethod === 'google_picker' && !pickerFile) {
      setValidationError('Please select a PDF file from Google Drive first.');
      return;
    }

    setUploading(true);
    setUploadProgress(5);

    try {
      const categoryObj = EDUCATION_CATEGORIES.find((c) => c.slug === categorySlug);
      const educationLevel = categoryObj?.title || 'Secondary Education';

      let finalDriveUrl = '';
      let finalDownloadUrl = '';
      let finalFileId = '';
      let finalStoragePath: string | undefined;
      let finalSizeBytes = 0;

      if (uploadMethod === 'pdf_storage' && selectedFile) {
        const storagePath = buildResourceStoragePath(categorySlug, selectedFile.name);
        const uploaded = await uploadPdfToStorage(selectedFile, storagePath, (pct) => {
          setUploadProgress(Math.max(10, Math.min(95, pct)));
        });
        finalDriveUrl = uploaded.downloadUrl;
        finalDownloadUrl = uploaded.downloadUrl;
        finalStoragePath = uploaded.storagePath;
        finalFileId = uploaded.storagePath.split('/').pop() || `pdf_${Date.now()}`;
        finalSizeBytes = uploaded.sizeBytes;
      } else if (uploadMethod === 'drive_url') {
        const formatted = formatGoogleDriveUrls(driveUrlInput.trim());
        finalDriveUrl = formatted.embedUrl || driveUrlInput.trim();
        finalDownloadUrl = formatted.directUrl || driveUrlInput.trim();
        finalFileId = formatted.driveId || `link_${Date.now()}`;
        setUploadProgress(75);
      } else if (uploadMethod === 'google_picker' && pickerFile) {
        finalDriveUrl = pickerFile.embedUrl;
        finalDownloadUrl = pickerFile.downloadUrl;
        finalFileId = pickerFile.id;
        finalSizeBytes = pickerFile.sizeBytes || 0;
        setUploadProgress(75);
      }

      let resolvedExcerpt = documentExcerpt.trim();
      if (!resolvedExcerpt && uploadMethod === 'pdf_storage' && selectedFile) {
        const res = await extractPdfVerbatimExcerptFromFile(selectedFile, 480);
        if (res.hasSelectableText && res.excerpt) {
          resolvedExcerpt = res.excerpt;
        }
      } else if (!resolvedExcerpt && (finalDownloadUrl || finalDriveUrl)) {
        const res = await fetchRemotePdfExcerpt(finalDownloadUrl || finalDriveUrl, 480);
        if (res.hasSelectableText && res.excerpt) {
          resolvedExcerpt = res.excerpt;
        }
      }

      const safeHtml = sanitizeRichHtml(descriptionHtml || '').slice(0, 50000);
      const plainDesc = (
        extractPlainText(safeHtml) ||
        resolvedExcerpt ||
        `${resourceType} for ${resolvedSubject} (${classOrForm}, ${year}).`
      )
        .trim()
        .slice(0, 1000);

      const userTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const levelNormalizedTags: string[] = [];
      if (categorySlug === 'primary') levelNormalizedTags.push('Primary', 'psle');
      else if (categorySlug === 'advanced') levelNormalizedTags.push('A-Level', 'acsee');
      else if (categorySlug === 'secondary') {
        levelNormalizedTags.push('O-Level');
        if (classOrForm.toLowerCase().includes('form ii') || classOrForm.toLowerCase().includes('ftna')) {
          levelNormalizedTags.push('ftna', 'ftsee');
        } else {
          levelNormalizedTags.push('csee');
        }
      }

      const subjectNormalizedTags: string[] = [];
      const subjLower = resolvedSubject.toLowerCase();
      if (subjLower.includes('math')) subjectNormalizedTags.push('Mathematics');
      if (subjLower.includes('english')) subjectNormalizedTags.push('English');
      if (subjLower.includes('kiswahili')) subjectNormalizedTags.push('Kiswahili');

      const examTypeNormalizedTags: string[] = [];
      if (resourceType === 'NECTA Past Papers') examTypeNormalizedTags.push('NECTA', 'Past Paper');
      else if (resourceType === 'Regional Mock Examinations') examTypeNormalizedTags.push('Mock', 'Past Paper');
      else if (resourceType === 'Pre-NECTA Examinations') examTypeNormalizedTags.push('Pre-NECTA', 'Past Paper');
      else if (resourceType === 'School Examinations') examTypeNormalizedTags.push('Terminal', 'Past Paper');
      else if (resourceType === 'Marking Schemes') examTypeNormalizedTags.push('Marking Scheme', 'NECTA');

      const tags = Array.from(
        new Set([
          educationLevel,
          classOrForm,
          resolvedSubject,
          resourceType,
          String(year),
          region,
          ...levelNormalizedTags,
          ...subjectNormalizedTags,
          ...examTypeNormalizedTags,
          ...userTags,
        ])
      ).slice(0, 20);

      const legacyDocumentType: 'Notes' | 'Books' | 'Past Papers' =
        resourceType === 'Textbooks'
          ? 'Books'
          : resourceType === 'NECTA Past Papers' ||
            resourceType === 'Regional Mock Examinations' ||
            resourceType === 'Pre-NECTA Examinations' ||
            resourceType === 'School Examinations' ||
            resourceType === 'Marking Schemes'
          ? 'Past Papers'
          : 'Notes';

      const targetStatus: 'approved' | 'hidden' | 'pending' = isAdmin ? publishStatus : 'pending';

      const docPayload: any = {
        title: cleanTitle,
        description: plainDesc,
        ...(resolvedExcerpt ? { documentExcerpt: resolvedExcerpt.slice(0, 1000) } : {}),
        ...(safeHtml ? { descriptionHtml: safeHtml } : {}),
        ...(descriptionJson ? { descriptionJson } : {}),
        category: resolvedSubject.slice(0, 100),
        categorySlug,
        educationLevel,
        classOrForm,
        classLevel: classOrForm,
        subject: resolvedSubject,
        resourceType,
        documentType: legacyDocumentType,
        type:
          resourceType === 'NECTA Past Papers' || resourceType === 'Marking Schemes'
            ? 'NECTA'
            : resourceType === 'Regional Mock Examinations' || resourceType === 'Pre-NECTA Examinations'
            ? 'Mock'
            : resourceType === 'School Examinations'
            ? 'Terminal'
            : resourceType === 'Textbooks'
            ? 'Books'
            : 'Notes',
        examinationType,
        region,
        year: Number(year),
        publisher: publisher.trim() || userProfile.name || 'Lupanulla Elimu Hub',
        sourceName: publisher.trim() || userProfile.name || 'Lupanulla Elimu Hub',
        fileFormat: 'PDF',
        mimeType: 'application/pdf',
        tags,
        fileId: finalFileId,
        driveUrl: finalDriveUrl,
        downloadUrl: finalDownloadUrl,
        ...(thumbnailUrl.trim() ? { thumbnailUrl: resolveDirectImageUrl(thumbnailUrl.trim()) } : {}),
        ...(finalStoragePath ? { storagePath: finalStoragePath } : {}),
        sizeBytes: finalSizeBytes,
        ...(finalSizeBytes > 0 ? { sizeKB: Math.max(1, Math.round(finalSizeBytes / 1024)) } : {}),
        uploadedBy: userProfile.uid,
        uploadedByName: userProfile.name || userProfile.email || 'Contributor',
        copyrightAccepted: true,
        status: targetStatus,
        isHidden: targetStatus === 'hidden',
        views: 0,
        downloadsCount: 0,
      };

      const newDocId = await saveDocumentMetadata(docPayload);

      setUploadProgress(100);
      setUploadedDoc({
        id: newDocId,
        title: cleanTitle,
        downloadUrl: finalDownloadUrl,
        status: targetStatus,
      });

      // Refresh local duplicate-check list
      const updated = await fetchDocuments(isAdmin ? undefined : { status: 'approved' });
      setExistingDocs(updated);
    } catch (err: any) {
      console.error('PDF upload failed:', err);
      setValidationError(err?.message || 'Upload failed. Please check your connection and try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleResetForm = () => {
    setTitle('');
    setDescriptionHtml('');
    setDescriptionJson(null);
    setPublisher('');
    setTagsInput('');
    setSelectedFile(null);
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setShowLocalPreview(false);
    setDriveUrlInput('');
    setPickerFile(null);
    setDocumentExcerpt('');
    setExcerptStatusNote(null);
    setExtractingExcerpt(false);
    setCopyrightAccepted(false);
    setAllowDuplicate(false);
    setDuplicateWarning(null);
    setValidationError(null);
    setUploadProgress(0);
    setUploadedDoc(null);
  };

  if (!userProfile || !isAdmin) {
    return (
      <div id="upload-view-gate" className="max-w-2xl mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-xl bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center">
          <ShieldCheck size={28} />
        </div>
        <h1 className="font-display font-bold text-2xl text-[#0F3D75]">
          {!userProfile
            ? 'Upakiaji wa Nyaraka ni kwa Admin Pekee'
            : 'Watumiaji Wengine ni Wasomaji na Wapakua Nyaraka Tu'}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {!userProfile
            ? 'Ni msimamizi (Admin) pekee anayeruhusiwa kupakia Notisi, Past Papers, na vitabu. Wanafunzi na watumiaji wengine wote wanaweza kusoma mtandaoni na kupakua nyaraka zote bure.'
            : `Akaunti yako (${userProfile.email}) ina ruhusa ya kusoma na kupakua nyaraka zote kwenye jukwaa. Upakiaji wa nyaraka mpya unaruhusiwa kwa Admin pekee.`}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('masomo')}
            className="px-5 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
          >
            Soma Notisi
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mitihani')}
            className="px-5 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold cursor-pointer"
          >
            Past Papers
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Fungua Maktaba
          </button>
          {!userProfile && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-login-modal'))}
              className="px-5 py-2.5 rounded-lg border border-[#0F3D75]/30 bg-[#EDF4FC] hover:bg-[#DCEAF9] text-[#0F3D75] text-xs font-semibold cursor-pointer"
            >
              Ingia (Admin)
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div id="upload-view" className="max-w-5xl mx-auto space-y-6 pb-12 font-sans">
      {/* Header */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#16803C] uppercase tracking-wider">
            Educational Resource Management
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75]">
            Upload Verified PDF Educational Material
          </h1>
          <p className="text-sm text-slate-600">
            Upload genuine study notes, NECTA past papers, regional mocks, marking schemes, textbooks, lesson plans, and college resources.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin', 'documents')}
            className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F3D75] shrink-0 cursor-pointer"
          >
            Manage All Resources in Admin
          </button>
        )}
      </section>

      {/* Success Banner */}
      {uploadedDoc ? (
        <section className="bg-white border-2 border-[#16803C]/30 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#ECFDF3] text-[#16803C] flex items-center justify-center shrink-0">
              <CheckCircle size={26} />
            </div>
            <div className="space-y-1">
              <h2 className="font-display font-bold text-xl text-slate-900">
                Resource Uploaded Successfully
              </h2>
              <p className="text-sm text-slate-600">
                <strong>{uploadedDoc.title}</strong> has been saved to the database with status{' '}
                <span className="font-semibold text-[#16803C]">
                  {uploadedDoc.status === 'approved'
                    ? 'Published (Live on Website)'
                    : uploadedDoc.status === 'hidden'
                    ? 'Nyaraka ya Mficho (Inaonekana Baada ya Ku-login)'
                    : 'Pending Admin Review'}
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('reader', uploadedDoc.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer"
            >
              <Eye size={14} />
              <span>Preview in Reader</span>
            </button>
            {uploadedDoc.downloadUrl && (
              <a
                href={uploadedDoc.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold"
              >
                <Download size={14} />
                <span>Download Uploaded PDF</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              <ExternalLink size={14} />
              <span>Open Resource Library</span>
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#0F3D75]/20 bg-[#EDF4FC] hover:bg-[#DCEAF9] text-[#0F3D75] text-xs font-semibold cursor-pointer"
            >
              <UploadCloud size={14} />
              <span>Upload Another Resource</span>
            </button>
          </div>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          {/* Validation & Duplicate Feedback */}
          {validationError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-800">
              <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p>{validationError}</p>
                {uploadMethod === 'pdf_storage' && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadMethod('drive_url');
                      setValidationError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-[#0F3D75] hover:bg-slate-50 cursor-pointer"
                  >
                    <Link2 size={13} />
                    <span>Tumia Google Drive / PDF Link Mbadala</span>
                  </button>
                )}
              </div>
              <button type="button" onClick={() => setValidationError(null)} className="text-red-500 hover:text-red-700 cursor-pointer">
                <X size={16} />
              </button>
            </div>
          )}

          {duplicateWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <p>{duplicateWarning}</p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowDuplicate}
                  onChange={(e) => setAllowDuplicate(e.target.checked)}
                  className="rounded border-amber-400 text-[#0F3D75]"
                />
                <span>I confirm this is a distinct edition/version — upload anyway</span>
              </label>
            </div>
          )}

          {/* Step 1: PDF File Upload Method */}
          <div className="space-y-4">
            <h2 className="font-display font-bold text-base text-[#0F3D75]">
              1. Select PDF Document Source
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setUploadMethod('pdf_storage')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  uploadMethod === 'pdf_storage'
                    ? 'border-[#0F3D75] bg-[#EDF4FC]/60 ring-1 ring-[#0F3D75]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-[#0F3D75] font-semibold text-sm">
                  <UploadCloud size={16} />
                  <span>Direct PDF Upload</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Upload a PDF directly to Firebase Storage (up to {Math.round(MAX_PDF_SIZE_BYTES / (1024 * 1024))} MB).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setUploadMethod('drive_url')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  uploadMethod === 'drive_url'
                    ? 'border-[#0F3D75] bg-[#EDF4FC]/60 ring-1 ring-[#0F3D75]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-[#0F3D75] font-semibold text-sm">
                  <Link2 size={16} />
                  <span>Google Drive / Blob PDF Link</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Attach a public Google Drive PDF link, Vercel Blob URL, or direct HTTPS PDF link.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setUploadMethod('google_picker')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  uploadMethod === 'google_picker'
                    ? 'border-[#0F3D75] bg-[#EDF4FC]/60 ring-1 ring-[#0F3D75]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-[#0F3D75] font-semibold text-sm">
                  <HardDrive size={16} />
                  <span>Google Drive Picker</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Pick a PDF file directly from your connected Google Drive account.
                </p>
              </button>
            </div>

            {uploadMethod === 'pdf_storage' && (
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center space-y-3">
                <input
                  id="pdf-file-input"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => handleFileSelection(e.target.files?.[0] || null)}
                  className="hidden"
                />
                {selectedFile ? (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200 text-left">
                      <FileText size={22} className="text-[#16803C] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{selectedFile.name}</p>
                        <p className="text-xs text-slate-500">
                          {formatFileSizeLabel(selectedFile.size)} · Validated PDF signature
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {localPreviewUrl && (
                        <button
                          type="button"
                          onClick={() => setShowLocalPreview((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F3D75] cursor-pointer"
                        >
                          <Eye size={14} />
                          <span>{showLocalPreview ? 'Hide PDF Preview' : 'Preview Selected PDF'}</span>
                        </button>
                      )}
                      <label
                        htmlFor="pdf-file-input"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Change File
                      </label>
                    </div>

                    {showLocalPreview && localPreviewUrl && (
                      <div className="mt-3 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 h-[420px]">
                        <iframe
                          src={localPreviewUrl}
                          title="Local PDF Preview"
                          className="w-full h-full border-0"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <label htmlFor="pdf-file-input" className="cursor-pointer block space-y-2">
                    <div className="w-12 h-12 mx-auto rounded-xl bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center">
                      <UploadCloud size={24} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      Click to choose a PDF file from your computer or phone
                    </p>
                    <p className="text-xs text-slate-500">
                      Strict validation: genuine .pdf files only · Maximum file size 25 MB
                    </p>
                  </label>
                )}
              </div>
            )}

            {uploadMethod === 'drive_url' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Google Drive, Vercel Blob, or Direct PDF URL *
                </label>
                <input
                  type="url"
                  value={driveUrlInput}
                  onChange={(e) => setDriveUrlInput(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view or https://...blob.vercel-storage.com/...pdf"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
                <p className="text-xs text-slate-500">
                  Supports public Vercel Blob URLs, institutional PDF URLs, and Google Drive links (&ldquo;Anyone with the link — Viewer&rdquo;).
                </p>
              </div>
            )}

            {uploadMethod === 'google_picker' && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-sm text-slate-700">
                  {pickerFile ? (
                    <span className="font-semibold text-[#16803C]">
                      Selected from Drive: {pickerFile.name}
                    </span>
                  ) : (
                    <span>Choose a PDF directly from your Google Drive account.</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleOpenGooglePicker}
                  className="px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  {pickerFile ? 'Change Drive File' : 'Open Google Drive Picker'}
                </button>
              </div>
            )}
          </div>

          {/* Step 2: Educational Resource Metadata */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h2 className="font-display font-bold text-base text-[#0F3D75]">
              2. Resource Details &amp; Academic Classification
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-slate-700">Resource Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Form Four Physics Complete Notes — Waves & Electromagnetism"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Education Level *</label>
                <select
                  value={categorySlug}
                  onChange={(e) => handleCategoryChange(e.target.value as EducationCategorySlug)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {EDUCATION_CATEGORIES.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.title} ({cat.swahiliTitle})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Class / Form / Program *</label>
                <select
                  value={classOrForm}
                  onChange={(e) => setClassOrForm(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {(CLASS_OPTIONS_BY_CATEGORY[categorySlug] || ['All Levels']).map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Subject *</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {COMMON_SUBJECTS.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                  <option value="__custom__">Other Subject (Type manually)...</option>
                </select>
              </div>

              {subject === '__custom__' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Custom Subject Name *</label>
                  <input
                    type="text"
                    required
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Enter subject or course name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Resource Category *</label>
                <select
                  value={resourceType}
                  onChange={(e) => handleResourceTypeChange(e.target.value as ResourceType)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {RESOURCE_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt === 'Study Notes' ? 'Notisi (Study Notes)' : rt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Examination Type</label>
                <select
                  value={examinationType}
                  onChange={(e) => setExaminationType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {EXAMINATION_TYPES.map((et) => (
                    <option key={et} value={et}>
                      {et}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Region</label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                >
                  {TANZANIA_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Academic Year *</label>
                <input
                  type="number"
                  min={1990}
                  max={2035}
                  required
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Publisher / School / Source</label>
                <input
                  type="text"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="e.g. NECTA, TIE, Morogoro Regional Academic Committee, Teacher Name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Search Tags (comma-separated)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g. CSEE, Mechanics, Marking Scheme, Competence-Based"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Cover / Thumbnail Image URL (Optional — Google Drive / Vercel Blob / Direct URL)
                </label>
                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view or https://...blob.vercel-storage.com/...jpg"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                />
                {thumbnailUrl.trim() && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                    <img
                      src={resolveDirectImageUrl(thumbnailUrl)}
                      alt="Cover preview"
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0.25';
                      }}
                    />
                    <span className="text-xs text-slate-500 leading-snug">
                      For Google Drive images, set sharing to <strong>Anyone with the link — Viewer</strong>. Public Vercel Blob image URLs work directly.
                    </span>
                  </div>
                )}
              </div>

              {isAdmin && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Publication Status</label>
                  <select
                    value={publishStatus}
                    onChange={(e) => setPublishStatus(e.target.value as 'approved' | 'hidden' | 'pending')}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D75]"
                  >
                    <option value="approved">Published (Immediately visible on website)</option>
                    <option value="hidden">Nyaraka ya Mficho (Inaonekana Baada ya Ku-login Tu)</option>
                    <option value="pending">Draft / Pending Review</option>
                  </select>
                </div>
              )}
            </div>

            {/* Verbatim Document Excerpt Preview */}
            {(extractingExcerpt || documentExcerpt || excerptStatusNote) && (
              <div className="rounded-xl border border-[#0F3D75]/20 bg-[#EDF4FC]/50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F3D75] flex items-center gap-1.5">
                    <FileText size={14} />
                    Maandishi Halisi Kutoka Kwenye Document (Auto-Extracted)
                  </span>
                  {extractingExcerpt && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D75]">
                      <Loader2 size={12} className="animate-spin" />
                      Inasoma PDF...
                    </span>
                  )}
                </div>
                {documentExcerpt ? (
                  <blockquote className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-white border border-slate-200 rounded-lg p-3 font-reading">
                    {documentExcerpt}
                  </blockquote>
                ) : null}
                {excerptStatusNote && (
                  <p className="text-[11px] text-slate-600">{excerptStatusNote}</p>
                )}
              </div>
            )}

            {/* Rich Text Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Resource Description &amp; Learning Instructions
              </label>
              <Suspense
                fallback={
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                    Loading rich text editor...
                  </div>
                }
              >
                <RichTextEditor
                  value={descriptionHtml}
                  onChange={({ html, json }) => {
                    setDescriptionHtml(html);
                    setDescriptionJson(json);
                  }}
                  placeholder="Describe the topics covered, exam instructions, syllabus alignment, or study tips..."
                  minHeight="160px"
                  compact
                />
              </Suspense>
            </div>
          </div>

          {/* Step 3: Confirmation & Submit */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] cursor-pointer">
              <input
                type="checkbox"
                checked={copyrightAccepted}
                onChange={(e) => setCopyrightAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#16803C]"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-slate-900 inline-flex items-center gap-1">
                  <ShieldCheck size={14} className="text-[#16803C]" /> Authenticity &amp; Copyright Confirmation:
                </strong>{' '}
                I confirm that this educational resource is genuine, accurate, and legally permitted for educational distribution on Lupanulla Elimu Hub.
              </span>
            </label>

            {uploading && (
              <div className="space-y-2 p-4 rounded-xl bg-[#EDF4FC] border border-[#0F3D75]/20">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0F3D75]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    Uploading PDF &amp; saving metadata...
                  </span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full bg-[#16803C] transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleResetForm}
                disabled={uploading}
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                Clear Form
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                <span>
                  {uploading
                    ? 'Uploading...'
                    : isAdmin && publishStatus === 'approved'
                    ? 'Upload & Publish PDF'
                    : isAdmin && publishStatus === 'hidden'
                    ? 'Upload Nyaraka ya Mficho'
                    : 'Submit Resource'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      <UploadGuideWidget />
    </div>
  );
}
