import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Search,
  X,
  Eye,
  Plus,
  Loader,
  Tv,
  Wand2,
  Upload,
  Link2,
  Film,
  CheckCircle,
  AlertCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  fetchVideos,
  saveVideo,
  updateVideo,
  deleteVideo,
  uploadVideoToStorage,
  deleteFileFromStorage,
} from '../firebase';
import { Video } from '../types';
import { autoDetectLinkMetadata, extractYouTubeId } from '../utils/linkAutoDetector';
import {
  MAX_VIDEO_SIZE_BYTES,
  validateVideoFileMeta,
  buildVideoStoragePath,
  formatVideoSizeLabel,
  parseExternalVideoLink,
  resolveVideoPlayback,
  readLocalVideoDuration,
} from '../utils/videoUpload';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';

const VIDEO_SUBJECT_OPTIONS = [
  'Physics',
  'Chemistry',
  'Biology',
  'Mathematics',
  'Advanced Mathematics',
  'Geography',
  'History',
  'English',
  'Kiswahili',
  'Civics',
  'Commerce',
  'Book-keeping',
  'General Studies',
  'Computer Studies',
];

interface VideosViewProps {
  onNavigate: (view: string, id?: string) => void;
  userProfile: any;
}

export default function VideosView({ onNavigate, userProfile }: VideosViewProps) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);

  // Admin modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');
  const [newLevel, setNewLevel] = useState('O-Level');
  const [newTeacher, setNewTeacher] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newDuration, setNewDuration] = useState('15:00');
  const [saving, setSaving] = useState(false);
  const [autoDetecting, setAutoDetecting] = useState(false);
  const [autoDetectNote, setAutoDetectNote] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const detectSeqRef = useRef(0);
  const lastAutoDetectedIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        try {
          URL.revokeObjectURL(localPreviewUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [localPreviewUrl]);

  const clearSelectedFile = () => {
    if (localPreviewUrl) {
      try {
        URL.revokeObjectURL(localPreviewUrl);
      } catch {
        // ignore
      }
    }
    setSelectedFile(null);
    setLocalPreviewUrl(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleVideoFileSelection = async (file: File | null) => {
    setAddError(null);
    if (!file) {
      clearSelectedFile();
      return;
    }

    const validation = validateVideoFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.valid) {
      setAddError(validation.error || 'Faili la video halikubaliki.');
      return;
    }

    clearSelectedFile();
    setSelectedFile(file);
    try {
      setLocalPreviewUrl(URL.createObjectURL(file));
    } catch {
      setLocalPreviewUrl(null);
    }

    if (!newTitle.trim()) {
      const cleanName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      if (cleanName) setNewTitle(cleanName);
    }

    const detectedDuration = await readLocalVideoDuration(file);
    if (detectedDuration) {
      setNewDuration(detectedDuration);
    }
  };

  const handleAutoDetectYouTube = async (urlStr?: string, force = false) => {
    const targetUrl = (urlStr ?? newUrl).trim();
    if (!targetUrl) return;

    const ytId = extractYouTubeId(targetUrl);
    if (!ytId) return;
    if (!force && lastAutoDetectedIdRef.current === ytId) return;

    lastAutoDetectedIdRef.current = ytId;
    const reqId = ++detectSeqRef.current;

    setAutoDetecting(true);
    setAutoDetectNote(null);
    setAddError(null);
    try {
      const meta = await autoDetectLinkMetadata(targetUrl);
      if (reqId !== detectSeqRef.current) return;

      if (meta.title && meta.title !== 'Nyenzo ya Masomo') {
        setNewTitle(meta.title);
      }
      if (meta.category && VIDEO_SUBJECT_OPTIONS.includes(meta.category)) {
        setNewSubject(meta.category);
      }
      if (meta.type) {
        if (meta.type.includes('Form 5') || meta.type.includes('Form 6') || meta.type.includes('A-Level')) {
          setNewLevel('A-Level');
        } else if (meta.type.includes('Primary') || meta.type.includes('Std')) {
          setNewLevel('Primary');
        } else if (meta.type.includes('University')) {
          setNewLevel('University');
        } else {
          setNewLevel('O-Level');
        }
      }
      if (meta.authorName) {
        setNewTeacher(meta.authorName);
      }
      if (meta.duration) {
        setNewDuration(meta.duration);
      }

      if (meta.metadataFetched) {
        setAutoDetectNote('Taarifa za YouTube zimesomwa kiotomatiki.');
      } else {
        setAutoDetectNote(`Kiungo kimetambuliwa (YouTube ID: ${ytId}).`);
      }
    } catch (err) {
      if (reqId !== detectSeqRef.current) return;
      console.warn('YouTube auto detect error:', err);
      setAutoDetectNote('Kiungo kimetambuliwa. Tafadhali hakiki kichwa cha video.');
    } finally {
      if (reqId === detectSeqRef.current) {
        setAutoDetecting(false);
      }
    }
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const loadVideos = async () => {
    try {
      setLoading(true);
      const fetched = await fetchVideos();
      const mockIds = ['8_z6gD5pUoo', 'b_X6fO3_Ooo', 'c_D2f_S_Poo', 'd_Z2o_P_Qoo', 'dQw4w9WgXcQ'];
      const cleaned = (fetched || [])
        .filter((v) => {
          const hasYouTube =
            Boolean(v.youtubeId) &&
            !mockIds.includes(v.youtubeId || '') &&
            !(v.youtubeId || '').endsWith('_Ooo') &&
            !(v.youtubeId || '').endsWith('_Poo') &&
            !(v.youtubeId || '').endsWith('_Qoo');
          const hasVideoUrl = Boolean(v.videoUrl || v.embedUrl);
          return hasYouTube || hasVideoUrl;
        })
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setVideos(cleaned);
    } catch (e) {
      console.error(e);
      setVideos([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredVideos = videos.filter((v) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.title.toLowerCase().includes(q) ||
      (v.subject || '').toLowerCase().includes(q) ||
      (v.teacher || '').toLowerCase().includes(q);
    const matchesSubj = !selectedSubject || v.subject === selectedSubject;
    return matchesSearch && matchesSubj;
  });

  const subjects = Array.from(new Set(videos.map((v) => v.subject).filter(Boolean)));

  const resetModalForm = () => {
    clearSelectedFile();
    setEditingVideo(null);
    setNewTitle('');
    setNewDescription('');
    setNewSubject('Physics');
    setNewLevel('O-Level');
    setNewTeacher(userProfile?.name || '');
    setNewUrl('');
    setNewDuration('15:00');
    setAutoDetectNote(null);
    setAddError(null);
    setAddSuccess(false);
    lastAutoDetectedIdRef.current = null;
  };

  const handleOpenAddVideo = () => {
    if (!isAdmin) return;
    resetModalForm();
    setUploadMode('file');
    setShowAddModal(true);
  };

  const handleOpenEditVideo = (vid: Video, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) return;
    resetModalForm();
    setEditingVideo(vid);
    setNewTitle(vid.title || '');
    setNewDescription(vid.description || '');
    setNewSubject(vid.subject || 'Physics');
    setNewLevel(vid.level || 'O-Level');
    setNewTeacher(vid.teacher || '');
    setNewDuration(vid.duration || '15:00');
    if (vid.sourceType === 'upload' && !vid.youtubeId) {
      setUploadMode('file');
      setNewUrl(vid.videoUrl || '');
    } else {
      setUploadMode('link');
      setNewUrl(
        vid.youtubeId
          ? `https://www.youtube.com/watch?v=${vid.youtubeId}`
          : vid.videoUrl || vid.embedUrl || ''
      );
      lastAutoDetectedIdRef.current = vid.youtubeId || null;
    }
    setShowAddModal(true);
  };

  const handleDeleteVideo = async (vid: Video, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) return;
    if (!window.confirm(`Je, una uhakika unataka kufuta video "${vid.title}"?`)) {
      return;
    }
    try {
      setDeletingId(vid.id);
      await deleteVideo(vid.id);
      if (vid.storagePath) {
        await deleteFileFromStorage(vid.storagePath);
      }
      setVideos((prev) => prev.filter((item) => item.id !== vid.id));
    } catch (err: any) {
      console.error('Error deleting video:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setAddSuccess(false);

    if (!isAdmin) {
      setAddError('Ni Admin pekee anayeruhusiwa kupakia video.');
      return;
    }

    const cleanTitle = newTitle.trim().slice(0, 200);
    if (!cleanTitle) {
      setAddError('Tafadhali weka kichwa au mada ya video hii.');
      return;
    }

    try {
      setSaving(true);

      let sourceType: 'youtube' | 'upload' | 'external' = editingVideo?.sourceType || 'youtube';
      let finalYoutubeId: string | undefined = undefined;
      let finalVideoUrl: string | undefined = undefined;
      let finalStoragePath: string | undefined = editingVideo?.storagePath;
      let finalSizeBytes: number | undefined = editingVideo?.sizeBytes;
      let finalThumbnailUrl: string | undefined = editingVideo?.thumbnailUrl;

      if (uploadMode === 'file') {
        if (selectedFile) {
          const validation = validateVideoFileMeta({
            name: selectedFile.name,
            type: selectedFile.type,
            size: selectedFile.size,
          });
          if (!validation.valid) {
            setAddError(validation.error || 'Faili la video halikubaliki.');
            setSaving(false);
            return;
          }

          setUploadProgress(0);
          const destPath = buildVideoStoragePath(selectedFile.name);
          const uploaded = await uploadVideoToStorage(selectedFile, destPath, (pct) => {
            setUploadProgress(pct);
          });
          sourceType = 'upload';
          finalVideoUrl = uploaded.downloadUrl;
          finalStoragePath = uploaded.storagePath;
          finalSizeBytes = uploaded.sizeBytes;
          finalThumbnailUrl = undefined;
        } else if (editingVideo?.videoUrl) {
          sourceType = editingVideo.sourceType || 'upload';
          finalVideoUrl = editingVideo.videoUrl;
        } else {
          setAddError('Tafadhali chagua faili la video (MP4, WebM, MOV) au badili kwenda "Weka Kiungo".');
          setSaving(false);
          return;
        }
      } else {
        const parsed = parseExternalVideoLink(newUrl);
        if (!parsed.valid) {
          setAddError(parsed.error || 'Kiungo cha video si sahihi.');
          setSaving(false);
          return;
        }

        if (parsed.kind === 'youtube' && parsed.youtubeId) {
          sourceType = 'youtube';
          finalYoutubeId = parsed.youtubeId;
          finalThumbnailUrl = parsed.thumbnailUrl;
          finalStoragePath = undefined;
          finalSizeBytes = undefined;
        } else {
          sourceType = 'external';
          finalVideoUrl = parsed.videoUrl;
          finalThumbnailUrl = parsed.thumbnailUrl;
          finalStoragePath = undefined;
          finalSizeBytes = undefined;
        }
      }

      const payload: Omit<Video, 'id'> = {
        title: cleanTitle,
        ...(newDescription.trim() ? { description: newDescription.trim().slice(0, 1000) } : {}),
        subject: newSubject,
        level: newLevel,
        teacher: newTeacher.trim() || userProfile?.name || 'Mwl. Lupanulla',
        duration: newDuration.trim() || '15:00',
        sourceType,
        ...(finalYoutubeId ? { youtubeId: finalYoutubeId } : {}),
        ...(finalVideoUrl ? { videoUrl: finalVideoUrl } : {}),
        ...(finalStoragePath ? { storagePath: finalStoragePath } : {}),
        ...(finalSizeBytes ? { sizeBytes: finalSizeBytes } : {}),
        ...(finalThumbnailUrl ? { thumbnailUrl: finalThumbnailUrl } : {}),
        views: editingVideo ? editingVideo.views || 0 : 0,
      };

      if (editingVideo) {
        await updateVideo(editingVideo.id, {
          ...payload,
          youtubeId: finalYoutubeId ?? null,
          videoUrl: finalVideoUrl ?? null,
          storagePath: finalStoragePath ?? null,
          sizeBytes: finalSizeBytes ?? null,
          thumbnailUrl: finalThumbnailUrl ?? '',
        } as any);
      } else {
        await saveVideo(payload);
      }

      setAddSuccess(true);
      await loadVideos();

      setTimeout(() => {
        setShowAddModal(false);
        resetModalForm();
      }, 1100);
    } catch (err: any) {
      console.error(err);
      setAddError(err?.message || 'Kuna hitilafu iliyotokea wakati wa kuhifadhi video.');
    } finally {
      setSaving(false);
    }
  };

  const activePlayback = activeVideo ? resolveVideoPlayback(activeVideo) : null;
  const linkPreview = uploadMode === 'link' && newUrl.trim() ? parseExternalVideoLink(newUrl) : null;

  return (
    <div id="videos-view" className="space-y-8 animate-fade-in text-slate-800 bg-slate-50">
      {/* Header section */}
      <section className="bg-gradient-to-r from-red-600 via-red-800 to-indigo-950 p-6 sm:p-10 rounded-3xl text-white shadow-lg relative overflow-hidden border border-red-500/10">
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-red-200 text-xs font-semibold tracking-wide">
              <Play size={13} className="fill-current" />
              Lupa+ Video Classrooms
            </span>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold leading-tight [text-wrap:balance]">
              Darasani (Video Tutorials)
            </h1>
            <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
              Tazama walimu wakieleza mada ngumu, wakisuluhisha maswali ya mitihani ya NECTA kwa urahisi, na kufanya majaribio ya maabara kwa njia ya video.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAddVideo}
              className="px-5 py-3 bg-white text-red-700 hover:bg-red-50 font-bold text-xs rounded-xl transition-colors inline-flex items-center justify-center gap-2 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={16} />
              <span>Pakia Video Mpya (Admin)</span>
            </button>
          )}
        </div>
      </section>

      {/* Search & Subject Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search size={18} />
            </div>
            <input
              type="text"
              placeholder="Tafuta video za Physics, Chemistry, Biology, Practical..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800 placeholder-slate-400"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAddVideo}
              className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload size={15} />
              <span>Pakia Video (Admin)</span>
            </button>
          )}
        </div>

        {subjects.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setSelectedSubject('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !selectedSubject ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Vyote
            </button>
            {subjects.map((sub) => (
              <button
                type="button"
                key={sub}
                onClick={() => setSelectedSubject(sub || '')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSubject === sub ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Videos List Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-red-600">
          <div className="w-8 h-8 border-4 border-current border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-600">Inapakia Orodha ya Video...</p>
        </div>
      ) : filteredVideos.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filteredVideos.map((vid, idx) => {
            const playback = resolveVideoPlayback(vid);
            return (
              <div
                key={vid.id}
                onClick={() => setActiveVideo(vid)}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all group cursor-pointer flex flex-col justify-between"
              >
                <div className="relative h-44 bg-slate-900 flex items-center justify-center overflow-hidden">
                  {vid.thumbnailUrl ? (
                    <img
                      src={vid.thumbnailUrl}
                      alt={vid.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-85"
                      referrerPolicy="no-referrer"
                    />
                  ) : playback.kind === 'native' && playback.src ? (
                    <video
                      src={playback.src}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-cover opacity-85"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center px-4 text-center">
                      <Film size={28} className="text-slate-500 mb-1" />
                      <span className="text-[11px] font-medium text-slate-400 line-clamp-1">
                        {vid.subject || 'Video Classroom'}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  {isRecentlyPosted((vid as any).createdAt, idx) && (
                    <div className="absolute top-2.5 right-2.5 z-10">
                      <NewPostBadge
                        onClick={() => setActiveVideo(vid)}
                        title={`Video mpya: ${vid.title}`}
                      />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 bg-red-600 text-white rounded-full flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                      <Play size={20} className="fill-current ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] px-2 py-0.5 rounded font-mono tabular-nums font-semibold">
                    {vid.duration || '15:00'}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <span className="text-red-700 font-semibold">{vid.subject || 'Masomo'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{vid.level || 'O-Level'}</span>
                    </div>
                    <h3 className="font-bold text-slate-950 text-sm line-clamp-2 leading-snug group-hover:text-red-700 transition-colors">
                      {vid.title}
                    </h3>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="truncate">{vid.teacher || 'Mwalimu'}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Eye size={13} /> {vid.views || 0}
                      </span>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center justify-end gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditVideo(vid, e)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={12} />
                          <span>Hariri</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === vid.id}
                          onClick={(e) => handleDeleteVideo(vid, e)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={12} />
                          <span>Futa</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center py-16 space-y-2">
          <Play size={36} className="mx-auto text-slate-300" />
          <h3 className="font-bold text-slate-900 text-sm">Hakuna Video Iliyopatikana</h3>
          <p className="text-slate-500 text-xs max-w-xs mx-auto">
            Jaribu kufuta vichujio vyako au utafute neno jingine.
          </p>
        </div>
      )}

      {/* VIDEO PLAYER MODAL OVERLAY */}
      {activeVideo && activePlayback && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-2.5 sm:p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setActiveVideo(null)} />

          <div className="relative bg-slate-900 border border-slate-800 w-full max-w-3xl max-h-[92dvh] rounded-2xl overflow-y-auto shadow-2xl flex flex-col z-[210] text-white">
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Funga video"
              className="absolute top-3 right-3 p-2 text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 rounded-xl transition-colors z-20 cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="relative pb-[56.25%] h-0 bg-black shrink-0">
              {activePlayback.kind === 'native' && activePlayback.src ? (
                <video
                  src={activePlayback.src}
                  controls
                  autoPlay
                  playsInline
                  className="absolute top-0 left-0 w-full h-full bg-black object-contain"
                />
              ) : (activePlayback.kind === 'youtube' || activePlayback.kind === 'iframe') && activePlayback.src ? (
                <iframe
                  className="absolute top-0 left-0 w-full h-full"
                  src={activePlayback.src}
                  title={activeVideo.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs font-semibold">
                  Kiungo cha video hakipatikani kwa sasa.
                </div>
              )}
            </div>

            <div className="p-6 space-y-2">
              <div className="flex items-center gap-2 text-xs text-red-400 font-semibold">
                <span>{activeVideo.subject || 'Masomo'}</span>
                <span aria-hidden="true">·</span>
                <span>{activeVideo.level || 'O-Level'}</span>
              </div>
              <h2 className="font-display font-extrabold text-lg sm:text-xl leading-snug">{activeVideo.title}</h2>
              {activeVideo.description && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">{activeVideo.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-2">
                <span>Mwalimu / Chanzo: {activeVideo.teacher || 'Chanzo cha YouTube'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Muda: {activeVideo.duration || '15:00'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Walioona: {activeVideo.views || 0}</span>
              </div>

              {/* Copyright & Creator Attribution Notice */}
              <div className="mt-4 pt-4 border-t border-slate-800 space-y-2.5 text-xs text-slate-300">
                <p className="leading-relaxed">
                  {activePlayback.kind === 'youtube' || activeVideo.youtubeId ? (
                    <>
                      <strong className="text-amber-300">Haki Miliki:</strong> Video hii inachezwa moja kwa moja kutoka <strong>YouTube</strong> kupitia Player rasmi (embedded). Lupanulla Elimu Hub haihifadhi nakala ya video hii; haki zote za miliki, maoni, na mapato ya kutazamwa hubaki kwa mmiliki/chaneli husika ya YouTube.
                    </>
                  ) : (
                    <>
                      <strong className="text-amber-300">Haki Miliki:</strong> Video hii inatumika kwa madhumuni ya kielimu pekee. Kama wewe ni mmiliki wa haki miliki na ungependa itajwe chanzo au iondolewe, tafadhali wasiliana nasi.
                    </>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {activeVideo.youtubeId && (
                    <a
                      href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.youtubeId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold transition-colors"
                    >
                      <span>Tazama kwenye YouTube</span>
                    </a>
                  )}
                  <a
                    href="/dmca"
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      setActiveVideo(null);
                      onNavigate?.('dmca');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 font-semibold transition-colors"
                  >
                    <span>Ripoti / Dai Hati Miliki (DMCA)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN UPLOAD / EDIT VIDEO MODAL */}
      {showAddModal && isAdmin && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => {
              if (!saving) setShowAddModal(false);
            }}
          />

          <div className="relative bg-white border border-slate-200 w-full max-w-2xl max-h-[92dvh] rounded-2xl overflow-hidden shadow-2xl flex flex-col z-[210] text-slate-800">
            {/* Sticky Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-100 text-red-600 rounded-xl flex items-center justify-center shrink-0">
                  <Tv size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-slate-950">
                    {editingVideo ? 'Hariri Video ya Somo' : 'Pakia Video Mpya ya Darasa'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pakia faili la video moja kwa moja (MP4, WebM, MOV) au weka kiungo cha YouTube / Google Drive.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowAddModal(false)}
                aria-label="Funga dirisha"
                className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleAddVideoSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
              {addError && (
                <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-start gap-2.5 font-medium">
                  <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
                  <span>{addError}</span>
                </div>
              )}

              {addSuccess && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2.5 font-semibold">
                  <CheckCircle size={16} className="shrink-0 text-emerald-600" />
                  <span>Video imehifadhiwa kikamilifu na imeonekana darasani!</span>
                </div>
              )}

              {/* Source Mode Segmented Switcher */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 block">
                  Njia ya Kupakia Video
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setUploadMode('file');
                      setAddError(null);
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      uploadMode === 'file'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Upload size={14} />
                    <span>Pakia Faili la Video</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setUploadMode('link');
                      setAddError(null);
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      uploadMode === 'link'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Link2 size={14} />
                    <span>Kiungo (YouTube / Drive / URL)</span>
                  </button>
                </div>
              </div>

              {uploadMode === 'file' ? (
                <div className="space-y-3">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const file = e.dataTransfer.files?.[0] || null;
                      if (file) handleVideoFileSelection(file);
                    }}
                    onClick={() => {
                      if (!saving) fileInputRef.current?.click();
                    }}
                    className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
                      isDraggingFile
                        ? 'border-red-500 bg-red-50/60'
                        : selectedFile
                        ? 'border-emerald-500 bg-emerald-50/40'
                        : 'border-slate-300 hover:border-red-400 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v,.ogg"
                      onChange={(e) => handleVideoFileSelection(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    {selectedFile ? (
                      <div className="space-y-3 text-left" onClick={(e) => e.stopPropagation()}>
                        {localPreviewUrl && (
                          <video
                            src={localPreviewUrl}
                            controls
                            playsInline
                            className="w-full h-44 rounded-xl bg-black object-contain"
                          />
                        )}
                        <div className="flex items-center justify-between gap-3 bg-white border border-emerald-200 rounded-xl p-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Film size={18} className="text-emerald-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">{selectedFile.name}</p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {formatVideoSizeLabel(selectedFile.size)} · Muda: {newDuration}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={clearSelectedFile}
                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            Ondoa
                          </button>
                        </div>
                      </div>
                    ) : editingVideo?.videoUrl ? (
                      <div className="space-y-2">
                        <Film size={24} className="mx-auto text-emerald-600" />
                        <p className="text-xs font-semibold text-slate-800">
                          Video ya sasa tayari ipo. Bofya au buruta faili jipya kubadilisha (hiari).
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                          <Upload size={20} />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">
                          Bofya kuchagua video au buruta na kuweka hapa
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          MP4, WebM, MOV au OGG · Hadi {Math.round(MAX_VIDEO_SIZE_BYTES / (1024 * 1024))} MB
                        </p>
                      </div>
                    )}
                  </div>

                  {saving && uploadMode === 'file' && selectedFile && (
                    <div className="bg-slate-900 rounded-xl p-3.5 text-white space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Inapakia video kwenye hifadhi...</span>
                        <span className="tabular-nums font-mono">{uploadProgress}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${uploadProgress}%` }}
                          className="h-full bg-emerald-400 rounded-full transition-all duration-150"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Kiungo cha Video (YouTube, Google Drive, Vimeo au MP4) *
                    </label>
                    {extractYouTubeId(newUrl) && (
                      <button
                        type="button"
                        onClick={() => handleAutoDetectYouTube(newUrl, true)}
                        disabled={!newUrl || autoDetecting}
                        className="text-xs text-red-700 hover:text-red-800 font-semibold inline-flex items-center gap-1 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 cursor-pointer disabled:opacity-50"
                      >
                        {autoDetecting ? <Loader size={12} className="animate-spin" /> : <Wand2 size={12} />}
                        <span>Soma Taarifa</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    required={uploadMode === 'link'}
                    value={newUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewUrl(val);
                      if (extractYouTubeId(val)) {
                        handleAutoDetectYouTube(val);
                      } else {
                        lastAutoDetectedIdRef.current = null;
                        setAutoDetectNote(null);
                      }
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData?.getData('text');
                      if (pasted && extractYouTubeId(pasted)) {
                        setTimeout(() => handleAutoDetectYouTube(pasted, true), 0);
                      }
                    }}
                    placeholder="https://www.youtube.com/watch?v=... au link ya Google Drive / MP4"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800"
                  />
                  {linkPreview && linkPreview.valid && (
                    <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                      {linkPreview.thumbnailUrl ? (
                        <img
                          src={linkPreview.thumbnailUrl}
                          alt="Hakiki video"
                          referrerPolicy="no-referrer"
                          className="w-16 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-10 rounded-lg bg-slate-200 flex items-center justify-center shrink-0 text-slate-600">
                          <Film size={18} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-700 truncate">
                          {autoDetecting
                            ? 'Inasoma taarifa za video...'
                            : autoDetectNote ||
                              (linkPreview.kind === 'drive'
                                ? 'Video ya Google Drive imetambuliwa.'
                                : linkPreview.kind === 'vimeo'
                                ? 'Video ya Vimeo imetambuliwa.'
                                : 'Kiungo cha video ya moja kwa moja kimetambuliwa.')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Kichwa cha Video / Mada *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Mfano: Newton's Laws of Motion - Form 3 Solved Problems"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Maelezo Mafupi ya Somo (Hiari)
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Eleza kwa ufupi mwanafunzi atajifunza nini kwenye video hii..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Somo</label>
                  <select
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800 cursor-pointer"
                  >
                    {VIDEO_SUBJECT_OPTIONS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Ngazi ya Elimu</label>
                  <select
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800 cursor-pointer"
                  >
                    <option value="Primary">Primary</option>
                    <option value="O-Level">O-Level (Form 1-4)</option>
                    <option value="A-Level">A-Level (Form 5-6)</option>
                    <option value="University">Chuo Kikuu</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Jina la Mwalimu</label>
                  <input
                    type="text"
                    value={newTeacher}
                    onChange={(e) => setNewTeacher(e.target.value)}
                    placeholder="Mwl. Joshua"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Muda wa Video</label>
                  <input
                    type="text"
                    required
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    placeholder="15:00"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  disabled={saving || addSuccess}
                  className="px-5 py-2.5 text-xs font-bold bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-500 text-white rounded-xl transition-colors inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader size={14} className="animate-spin" />
                      <span>{uploadMode === 'file' && selectedFile ? `Inapakia (${uploadProgress}%)...` : 'Inahifadhi...'}</span>
                    </>
                  ) : (
                    <span>{editingVideo ? 'Hifadhi Mabadiliko' : 'Pakia na Hifadhi Video'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
