import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import {
  FileText,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  Globe,
  BookOpen,
  HelpCircle,
  GraduationCap,
  Users,
  Megaphone,
  Save,
  RotateCcw,
  AlertCircle,
  Sparkles,
  ExternalLink,
  X,
} from 'lucide-react';
import {
  Announcement,
  SiteContentEntry,
  SiteContentSectionType,
  UserProfile,
} from '../types';
import {
  fetchSiteContent,
  saveSiteContent,
  deleteSiteContent,
  fetchAnnouncements,
  saveAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from '../firebase';
import {
  RichTextEditorChangePayload,
  EditorSaveState,
} from './RichTextEditor';
import RichTextRenderer from './RichTextRenderer';
import { extractPlainText } from '../utils/richText';
import { resolveDirectImageUrl } from '../utils/linkAutoDetector';

import RichTextEditor from './LazyRichTextEditor';

interface AdminRichContentTabProps {
  userProfile: UserProfile;
  onLogAction?: (action: string, targetId: string, targetName: string, details?: string) => Promise<void>;
}

const SECTION_META: Record<
  SiteContentSectionType,
  { label: string; badge: string; icon: React.ReactNode; hint: string }
> = {
  article: {
    label: 'Education Articles & Blog',
    badge: 'Article',
    icon: <FileText size={15} />,
    hint: 'Displayed in Latest Education Updates and the News & Announcements Hub.',
  },
  page: {
    label: 'Pages & Page Descriptions',
    badge: 'Page',
    icon: <Globe size={15} />,
    hint: 'Customize About Us or Education Category intros using matching slugs (e.g. about-us-intro, category-secondary).',
  },
  faq: {
    label: 'FAQs & Information Sections',
    badge: 'FAQ',
    icon: <HelpCircle size={15} />,
    hint: 'Displayed in the Frequently Asked Questions accordion on About Us and News pages.',
  },
  course_guide: {
    label: 'Course & College Guides',
    badge: 'Course / College',
    icon: <GraduationCap size={15} />,
    hint: 'Displayed on the Colleges, Universities & Resources directories.',
  },
  teacher_resource: {
    label: 'Teacher Resources & Materials',
    badge: 'Teachers',
    icon: <Users size={15} />,
    hint: 'Displayed in Mwalimu Hub for teachers (lesson guides, schemes, teaching notes).',
  },
  announcement: {
    label: 'Announcements & Notices',
    badge: 'Announcement',
    icon: <Megaphone size={15} />,
    hint: 'Displayed on Matangazo / Education News & Announcements.',
  },
};

const SUGGESTED_PAGE_SLUGS = [
  { slug: 'about-us-intro', label: 'About Us — Mission & Overview' },
  { slug: 'category-nursery', label: 'Category: Nursery Education' },
  { slug: 'category-primary', label: 'Category: Primary Education' },
  { slug: 'category-secondary', label: 'Category: Secondary Education' },
  { slug: 'category-advanced', label: 'Category: Advanced Level' },
  { slug: 'category-colleges', label: 'Category: Colleges' },
  { slug: 'category-universities', label: 'Category: Universities' },
  { slug: 'category-technical', label: 'Category: Technical Education' },
  { slug: 'category-professional', label: 'Category: Professional Courses' },
];

const DRAFT_STORAGE_KEY = 'lupanulla_cms_unsaved_draft_v1';

const AdminRichContentTab: React.FC<AdminRichContentTabProps> = ({
  userProfile,
  onLogAction,
}) => {
  const [subMode, setSubMode] = useState<'cms' | 'matangazo'>('cms');

  // CMS state
  const [entries, setEntries] = useState<SiteContentEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterSection, setFilterSection] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // CMS Editor form state
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingEntry, setEditingEntry] = useState<SiteContentEntry | null>(null);
  const [title, setTitle] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [sectionType, setSectionType] = useState<SiteContentSectionType>('article');
  const [category, setCategory] = useState<string>('Education Updates');
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [contentHtml, setContentHtml] = useState<string>('');
  const [contentJson, setContentJson] = useState<Record<string, any> | null>(null);
  const [plainText, setPlainText] = useState<string>('');
  const [saveState, setSaveState] = useState<EditorSaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [restorableDraft, setRestorableDraft] = useState<any | null>(null);

  // Matangazo (Firestore announcements) state
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingAnn, setLoadingAnn] = useState<boolean>(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [isAnnFormOpen, setIsAnnFormOpen] = useState<boolean>(false);
  const [annTitle, setAnnTitle] = useState<string>('');
  const [annLink, setAnnLink] = useState<string>('');
  const [annImageUrl, setAnnImageUrl] = useState<string>('');
  const [annDescHtml, setAnnDescHtml] = useState<string>('');
  const [annDescJson, setAnnDescJson] = useState<Record<string, any> | null>(null);
  const [annDescPlain, setAnnDescPlain] = useState<string>('');
  const [annSaveState, setAnnSaveState] = useState<EditorSaveState>('idle');
  const [annSaveError, setAnnSaveError] = useState<string | null>(null);
  const [confirmDeleteAnnId, setConfirmDeleteAnnId] = useState<string | null>(null);

  const loadCmsEntries = async () => {
    setLoading(true);
    try {
      const data = await fetchSiteContent({ includeDrafts: true });
      setEntries(data);
    } finally {
      setLoading(false);
    }
  };

  const loadAnnouncements = async () => {
    setLoadingAnn(true);
    try {
      const data = await fetchAnnouncements();
      setAnnouncements(data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    } finally {
      setLoadingAnn(false);
    }
  };

  useEffect(() => {
    loadCmsEntries();
    loadAnnouncements();
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.title) setRestorableDraft(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => {
      if (filterSection !== 'all' && item.sectionType !== filterSection) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.slug.toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.plainText || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [entries, filterSection, filterStatus, searchQuery]);

  const openNewCmsForm = (presetSection: SiteContentSectionType = 'article') => {
    setEditingEntry(null);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setSectionType(presetSection);
    setCategory(SECTION_META[presetSection].badge);
    setStatus('published');
    setContentHtml('');
    setContentJson(null);
    setPlainText('');
    setSaveState('idle');
    setSaveError(null);
    setIsFormOpen(true);
  };

  const openEditCmsForm = (entry: SiteContentEntry) => {
    setEditingEntry(entry);
    setTitle(entry.title);
    setSlug(entry.slug);
    setSubtitle(entry.subtitle || '');
    setSectionType(entry.sectionType);
    setCategory(entry.category || '');
    setStatus(entry.status);
    setContentHtml(entry.contentHtml || entry.plainText || '');
    setContentJson(entry.contentJson || null);
    setPlainText(entry.plainText || extractPlainText(entry.contentHtml || ''));
    setSaveState('idle');
    setSaveError(null);
    setIsFormOpen(true);
  };

  const handleRestoreDraft = () => {
    if (!restorableDraft) return;
    setEditingEntry(null);
    setTitle(restorableDraft.title || '');
    setSlug(restorableDraft.slug || '');
    setSubtitle(restorableDraft.subtitle || '');
    setSectionType(restorableDraft.sectionType || 'article');
    setCategory(restorableDraft.category || '');
    setStatus(restorableDraft.status || 'draft');
    setContentHtml(restorableDraft.contentHtml || '');
    setContentJson(restorableDraft.contentJson || null);
    setPlainText(restorableDraft.plainText || '');
    setSaveState('idle');
    setSaveError(null);
    setIsFormOpen(true);
  };

  const handleCmsEditorChange = (payload: RichTextEditorChangePayload) => {
    setContentHtml(payload.html);
    setContentJson(payload.json);
    setPlainText(payload.plainText);
    if (saveState === 'saved' || saveState === 'error') {
      setSaveState('idle');
    }
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setSaveState('error');
      setSaveError('Please enter a title before saving.');
      return;
    }
    if (!plainText.trim() && !contentHtml.trim()) {
      setSaveState('error');
      setSaveError('Please add formatted content before saving.');
      return;
    }

    setSaveState('saving');
    setSaveError(null);

    const draftBackup = {
      title,
      slug,
      subtitle,
      sectionType,
      category,
      status,
      contentHtml,
      contentJson,
      plainText,
      savedAt: Date.now(),
    };

    try {
      const saved = await saveSiteContent({
        id: editingEntry?.id,
        createdAt: editingEntry?.createdAt,
        slug:
          slug.trim() ||
          title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
        sectionType,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        category: category.trim() || undefined,
        contentHtml,
        contentJson: contentJson || undefined,
        plainText: plainText.trim() || extractPlainText(contentHtml),
        status,
        updatedBy: userProfile.uid,
        updatedByName: userProfile.name || userProfile.email,
      });

      setEntries((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered];
      });
      setEditingEntry(saved);
      setSaveState('saved');
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        setRestorableDraft(null);
      } catch {
        // ignore
      }

      if (onLogAction) {
        await onLogAction(
          editingEntry ? 'update_rich_content' : 'create_rich_content',
          saved.id,
          saved.title,
          `Saved ${saved.sectionType} (${saved.status})`
        );
      }
    } catch (err: any) {
      setSaveState('error');
      setSaveError(
        err?.message || 'Could not sync to Firebase right now. Your draft was backed up locally.'
      );
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftBackup));
        setRestorableDraft(draftBackup);
      } catch {
        // ignore
      }
    }
  };

  const handleDeleteCms = async (entry: SiteContentEntry) => {
    try {
      await deleteSiteContent(entry.id);
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      setConfirmDeleteId(null);
      if (editingEntry?.id === entry.id) {
        setIsFormOpen(false);
        setEditingEntry(null);
      }
      if (onLogAction) {
        await onLogAction('delete_rich_content', entry.id, entry.title, `Deleted ${entry.sectionType}`);
      }
    } catch (err: any) {
      setSaveState('error');
      setSaveError(err?.message || 'Failed to delete content.');
    }
  };

  // Matangazo handlers
  const openNewAnnForm = () => {
    setEditingAnn(null);
    setAnnTitle('');
    setAnnLink('');
    setAnnImageUrl('');
    setAnnDescHtml('');
    setAnnDescJson(null);
    setAnnDescPlain('');
    setAnnSaveState('idle');
    setAnnSaveError(null);
    setIsAnnFormOpen(true);
  };

  const openEditAnnForm = (ann: Announcement) => {
    setEditingAnn(ann);
    setAnnTitle(ann.title);
    setAnnLink(ann.link || '');
    setAnnImageUrl(ann.imageUrl || '');
    setAnnDescHtml(ann.descHtml || ann.desc || '');
    setAnnDescJson(ann.descJson || null);
    setAnnDescPlain(ann.desc || extractPlainText(ann.descHtml || ''));
    setAnnSaveState('idle');
    setAnnSaveError(null);
    setIsAnnFormOpen(true);
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || (!annDescPlain.trim() && !annDescHtml.trim())) {
      setAnnSaveState('error');
      setAnnSaveError('Please provide both an announcement title and message.');
      return;
    }

    setAnnSaveState('saving');
    setAnnSaveError(null);
    try {
      const resolvedAnnImage = annImageUrl.trim() ? resolveDirectImageUrl(annImageUrl.trim()) : '';
      const payload = {
        title: annTitle.trim(),
        desc: (annDescPlain || extractPlainText(annDescHtml)).trim().slice(0, 1000),
        descHtml: annDescHtml,
        ...(annDescJson ? { descJson: annDescJson } : {}),
        ...(annLink.trim() ? { link: annLink.trim() } : {}),
        ...(resolvedAnnImage ? { imageUrl: resolvedAnnImage } : {}),
      };

      if (editingAnn) {
        await updateAnnouncement(editingAnn.id, payload);
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === editingAnn.id ? { ...a, ...payload } : a))
        );
        if (onLogAction) {
          await onLogAction('update_announcement', editingAnn.id, payload.title, 'Updated announcement with rich formatting');
        }
      } else {
        const newId = await saveAnnouncement(payload);
        setAnnouncements((prev) => [
          { id: newId, ...payload, createdAt: Date.now() },
          ...prev,
        ]);
        if (onLogAction) {
          await onLogAction('create_announcement', newId, payload.title, 'Published announcement with rich formatting');
        }
      }
      setAnnSaveState('saved');
      setIsAnnFormOpen(false);
    } catch (err: any) {
      setAnnSaveState('error');
      setAnnSaveError(err?.message || 'Failed to save announcement.');
    }
  };

  const handleDeleteAnn = async (ann: Announcement) => {
    try {
      await deleteAnnouncement(ann.id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== ann.id));
      setConfirmDeleteAnnId(null);
      if (onLogAction) {
        await onLogAction('delete_announcement', ann.id, ann.title, 'Deleted announcement');
      }
    } catch (err: any) {
      setAnnSaveState('error');
      setAnnSaveError(err?.message || 'Failed to delete announcement.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#0F3D75] text-xs font-bold border border-blue-200 mb-2">
              <Sparkles size={13} />
              Global Rich Text Publishing System
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              Rich Content, Articles, Pages &amp; FAQs
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Publish consistently formatted education articles, page descriptions, FAQs, course &amp; college guides,
              teacher materials, and announcements with live Desktop, Tablet, and Mobile previews.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setSubMode('cms')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  subMode === 'cms'
                    ? 'bg-[#0F3D75] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Articles, Pages &amp; FAQs ({entries.length})
              </button>
              <button
                type="button"
                onClick={() => setSubMode('matangazo')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  subMode === 'matangazo'
                    ? 'bg-[#16803C] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Matangazo Notices ({announcements.length})
              </button>
            </div>

            {subMode === 'cms' ? (
              <button
                type="button"
                onClick={() => openNewCmsForm('article')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16803C] hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
              >
                <Plus size={16} />
                New Rich Content
              </button>
            ) : (
              <button
                type="button"
                onClick={openNewAnnForm}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16803C] hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
              >
                <Plus size={16} />
                New Announcement
              </button>
            )}
          </div>
        </div>

        {/* Local Draft Recovery Banner */}
        {restorableDraft && !isFormOpen && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <RotateCcw size={15} className="text-amber-700" />
              <span>
                Unsaved draft recovered: <strong>{restorableDraft.title}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDraft}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold transition"
              >
                Restore Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
                  } catch {
                    // ignore
                  }
                  setRestorableDraft(null);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-800 font-semibold hover:bg-amber-100 transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================= CMS SUB-MODE ========================= */}
      {subMode === 'cms' && (
        <>
          {isFormOpen && (
            <form
              onSubmit={handleSaveCms}
              className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200">
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingEntry ? `Editing: ${editingEntry.title}` : 'Create New Formatted Content'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {SECTION_META[sectionType].hint}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition"
                  aria-label="Close editor"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={240}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Form Four NECTA Revision Guide 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] focus:ring-2 focus:ring-blue-100 outline-none text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Content Section *
                    </label>
                    <select
                      value={sectionType}
                      onChange={(e) => setSectionType(e.target.value as SiteContentSectionType)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-sm font-semibold text-slate-800"
                    >
                      {(Object.keys(SECTION_META) as SiteContentSectionType[]).map((key) => (
                        <option key={key} value={key}>
                          {SECTION_META[key].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-sm font-semibold text-slate-800"
                    >
                      <option value="published">Published (Live on Website)</option>
                      <option value="draft">Draft (Admin Only)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Slug / Placement Key
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="auto-generated-from-title"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-xs font-mono text-slate-800"
                    />
                    {sectionType === 'page' && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {SUGGESTED_PAGE_SLUGS.slice(0, 4).map((preset) => (
                          <button
                            key={preset.slug}
                            type="button"
                            onClick={() => {
                              setSlug(preset.slug);
                              if (!title) setTitle(preset.label);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-[#0F3D75] hover:bg-blue-100 font-semibold border border-blue-200"
                          >
                            {preset.slug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Category / Topic Tag
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="e.g. NECTA, Secondary, Scholarships"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-sm text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Short Subtitle / Summary
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Optional summary shown in article cards"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-sm text-slate-800"
                    />
                  </div>
                </div>

                {/* Global Tiptap Rich Text Editor with Split & Responsive Live Preview */}
                <Suspense
                  fallback={
                    <div className="p-8 text-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-500">
                      Loading rich text editor...
                    </div>
                  }
                >
                  <RichTextEditor
                    id="admin-cms-richtext-editor"
                    label="Formatted Content Body"
                    value={contentHtml}
                    initialJson={contentJson}
                    onChange={handleCmsEditorChange}
                    minHeight="300px"
                    defaultMode="edit"
                    showPreviewToggle
                    saveState={saveState}
                    saveErrorMessage={saveError}
                    placeholder="Write and format your education article, page section, FAQ answer, or guide here..."
                  />
                </Suspense>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="text-xs text-slate-500">
                    All formatted HTML is sanitized with DOMPurify before saving to Firestore.
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsFormOpen(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-bold transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saveState === 'saving'}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition"
                    >
                      <Save size={16} />
                      {saveState === 'saving'
                        ? 'Saving...'
                        : editingEntry
                        ? 'Update Content'
                        : 'Publish Content'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Filter & Search Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3 shadow-sm">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles, page descriptions, FAQs, course guides..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F3D75] outline-none text-sm"
              />
            </div>

            <select
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 outline-none"
            >
              <option value="all">All Sections ({entries.length})</option>
              {(Object.keys(SECTION_META) as SiteContentSectionType[]).map((key) => (
                <option key={key} value={key}>
                  {SECTION_META[key].label}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>

          {/* Content List */}
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 font-semibold">
              Loading formatted content library...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <BookOpen size={36} className="mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No rich content entries yet</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Create formatted education articles, About Us or Category page descriptions, FAQs,
                course guides, or teacher materials using the global rich text editor.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {(['article', 'page', 'faq', 'course_guide', 'teacher_resource'] as SiteContentSectionType[]).map(
                  (sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => openNewCmsForm(sec)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0F3D75] text-xs font-bold border border-blue-200 transition"
                    >
                      <Plus size={13} />
                      Add {SECTION_META[sec].badge}
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredEntries.map((entry) => {
                const meta = SECTION_META[entry.sectionType] || SECTION_META.article;
                return (
                  <div
                    key={entry.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-[#0F3D75] text-[11px] font-bold border border-blue-200">
                            {meta.icon}
                            {meta.badge}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              entry.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {entry.status === 'published' ? (
                              <CheckCircle2 size={12} />
                            ) : (
                              <Clock size={12} />
                            )}
                            {entry.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          /{entry.slug}
                        </span>
                      </div>

                      <h3 className="text-base font-black text-slate-900 leading-snug">
                        {entry.title}
                      </h3>

                      {entry.subtitle && (
                        <p className="text-xs text-slate-600 font-medium">{entry.subtitle}</p>
                      )}

                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                        <RichTextRenderer
                          html={entry.contentHtml}
                          json={entry.contentJson}
                          fallbackText={entry.plainText}
                          compact
                          clampLines={3}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400">
                        Updated {new Date(entry.updatedAt || entry.createdAt).toLocaleDateString()}
                        {entry.updatedByName ? ` · ${entry.updatedByName}` : ''}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditCmsForm(entry)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0F3D75] text-xs font-bold transition"
                        >
                          <Edit3 size={13} />
                          Edit
                        </button>

                        {confirmDeleteId === entry.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteCms(entry)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition"
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ========================= MATANGAZO SUB-MODE ========================= */}
      {subMode === 'matangazo' && (
        <div className="space-y-5">
          {isAnnFormOpen && (
            <form
              onSubmit={handleSaveAnn}
              className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 bg-emerald-50/70 border-b border-emerald-200">
                <h3 className="text-base font-black text-slate-900">
                  {editingAnn ? `Edit Announcement: ${editingAnn.title}` : 'Publish New Platform Announcement'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAnnFormOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-white/80"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Announcement Headline *
                    </label>
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g. Form Five Selection Results 2026 Released"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#16803C] outline-none text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Official Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={annLink}
                      onChange={(e) => setAnnLink(e.target.value)}
                      placeholder="https://selform.tamisemi.go.tz"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#16803C] outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Featured Image URL (Optional — Google Drive / Vercel Blob / Direct URL)
                  </label>
                  <input
                    type="url"
                    value={annImageUrl}
                    onChange={(e) => setAnnImageUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view au https://...blob.vercel-storage.com/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#16803C] outline-none text-sm"
                  />
                  {annImageUrl.trim() && (
                    <div className="mt-2 flex items-center gap-3 p-2 rounded-xl border border-slate-200 bg-slate-50">
                      <img
                        src={resolveDirectImageUrl(annImageUrl)}
                        alt="Preview"
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.opacity = '0.25';
                        }}
                      />
                      <span className="text-[11px] text-slate-500 leading-snug">
                        Hakikisha picha ya Google Drive imewekwa <strong>Anyone with the link</strong> au tumia link ya moja kwa moja (mf. Vercel Blob).
                      </span>
                    </div>
                  )}
                </div>

                <Suspense
                  fallback={
                    <div className="p-6 text-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
                      Loading rich text editor...
                    </div>
                  }
                >
                  <RichTextEditor
                    id="admin-announcement-richtext-editor"
                    label="Announcement Content"
                    value={annDescHtml}
                    initialJson={annDescJson}
                    onChange={(payload) => {
                      setAnnDescHtml(payload.html);
                      setAnnDescJson(payload.json);
                      setAnnDescPlain(payload.plainText);
                      if (annSaveState === 'saved' || annSaveState === 'error') {
                        setAnnSaveState('idle');
                      }
                    }}
                    minHeight="220px"
                    showPreviewToggle
                    saveState={annSaveState}
                    saveErrorMessage={annSaveError}
                    placeholder="Write announcement details with headings, bullet points, highlights, or tables..."
                  />
                </Suspense>

                {annSaveError && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                    <AlertCircle size={14} />
                    {annSaveError}
                  </div>
                )}

                <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAnnFormOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={annSaveState === 'saving'}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16803C] hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition"
                  >
                    <Save size={16} />
                    {annSaveState === 'saving'
                      ? 'Saving...'
                      : editingAnn
                      ? 'Update Announcement'
                      : 'Publish Announcement'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {loadingAnn ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Loading announcements...
            </div>
          ) : announcements.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Megaphone size={34} className="mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-700">No announcements published yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                        Tangazo
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ann.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h4 className="text-base font-black text-slate-900">{ann.title}</h4>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <RichTextRenderer
                        html={ann.descHtml}
                        json={ann.descJson}
                        fallbackText={ann.desc}
                        compact
                        clampLines={3}
                      />
                    </div>
                    {ann.link && (
                      <a
                        href={ann.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F3D75] hover:underline"
                      >
                        <ExternalLink size={12} />
                        Attached Link
                      </a>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEditAnnForm(ann)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0F3D75] text-xs font-bold transition"
                    >
                      <Edit3 size={13} />
                      Edit
                    </button>
                    {confirmDeleteAnnId === ann.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteAnn(ann)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAnnId(null)}
                          className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAnnId(ann.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminRichContentTab;
