import { Video } from '../types';
import { extractYouTubeId } from './linkAutoDetector';

export const MAX_VIDEO_SIZE_BYTES = 150 * 1024 * 1024; // 150 MB

const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v', 'ogg'] as const;
type AllowedVideoExt = (typeof ALLOWED_VIDEO_EXTENSIONS)[number];

export interface VideoValidationResult {
  valid: boolean;
  error?: string;
}

export function validateVideoFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): VideoValidationResult {
  if (!file || !file.name) {
    return { valid: false, error: 'Hakuna faili la video lililochaguliwa.' };
  }

  const ext = file.name.trim().split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_VIDEO_EXTENSIONS.includes(ext as AllowedVideoExt)) {
    return {
      valid: false,
      error: 'Aina ya video hairuhusiwi. Tumia MP4, WebM, MOV, M4V au OGG.',
    };
  }

  const mime = (file.type || '').toLowerCase();
  if (mime && !mime.startsWith('video/')) {
    return {
      valid: false,
      error: 'Faili lililochaguliwa si video halali.',
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'Faili la video halina ukubwa wowote (0 bytes).',
    };
  }

  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Video ni kubwa mno (ukomo ni 150 MB). Punguza ukubwa au weka kiungo cha YouTube / Google Drive.',
    };
  }

  return { valid: true };
}

export function sanitizeVideoFilename(filename: string): string {
  const parts = filename.trim().split('.');
  const rawExt = (parts.length > 1 ? parts.pop() : 'mp4')?.toLowerCase() || 'mp4';
  const ext: AllowedVideoExt = ALLOWED_VIDEO_EXTENSIONS.includes(rawExt as AllowedVideoExt)
    ? (rawExt as AllowedVideoExt)
    : 'mp4';

  const base = parts
    .join('.')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);

  return `${base || 'classroom-video'}.${ext}`;
}

export function buildVideoStoragePath(filename: string, timestamp = Date.now()): string {
  const safeName = sanitizeVideoFilename(filename);
  return `videos/${timestamp}_${safeName}`;
}

export function formatVideoSizeLabel(sizeBytes?: number): string {
  if (!sizeBytes || sizeBytes <= 0) return '';
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
}

export function formatVideoDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '15:00';
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function extractVimeoId(url: string): string | null {
  if (!url) return null;
  const match = url.trim().match(/vimeo\.com\/(?:video\/)?(\d{5,15})/i);
  return match ? match[1] : null;
}

export function extractGoogleDriveVideoId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.includes('drive.google.com')) return null;
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export interface ParsedVideoLink {
  valid: boolean;
  kind?: 'youtube' | 'drive' | 'vimeo' | 'direct';
  youtubeId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
}

export function parseExternalVideoLink(rawUrl: string): ParsedVideoLink {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Tafadhali weka kiungo cha video.' };
  }

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      valid: true,
      kind: 'youtube',
      youtubeId: ytId,
      thumbnailUrl: `https://img.youtube.com/vi/${ytId}/mqdefault.jpg`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Kiungo si sahihi. Tumia kiungo halali cha YouTube, Google Drive, Vimeo au MP4 (https://...).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Kiungo lazima kianze na https:// au http://.' };
  }

  const driveId = extractGoogleDriveVideoId(trimmed);
  if (driveId) {
    return {
      valid: true,
      kind: 'drive',
      videoUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      thumbnailUrl: `https://drive.google.com/thumbnail?id=${driveId}&sz=w800`,
    };
  }

  const vimeoId = extractVimeoId(trimmed);
  if (vimeoId) {
    return {
      valid: true,
      kind: 'vimeo',
      videoUrl: `https://player.vimeo.com/video/${vimeoId}`,
    };
  }

  return {
    valid: true,
    kind: 'direct',
    videoUrl: trimmed,
  };
}

export interface ResolvedPlayback {
  kind: 'youtube' | 'iframe' | 'native' | 'none';
  src: string | null;
}

export function resolveVideoPlayback(video: Partial<Video>): ResolvedPlayback {
  if (video.youtubeId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${video.youtubeId}?autoplay=1`,
    };
  }

  const url = (video.videoUrl || video.embedUrl || '').trim();
  if (!url) {
    return { kind: 'none', src: null };
  }

  const ytFromUrl = extractYouTubeId(url);
  if (ytFromUrl) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${ytFromUrl}?autoplay=1`,
    };
  }

  const driveId = extractGoogleDriveVideoId(url);
  if (driveId) {
    return {
      kind: 'iframe',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
    };
  }

  const vimeoId = extractVimeoId(url);
  if (vimeoId || url.includes('player.vimeo.com/video/')) {
    return {
      kind: 'iframe',
      src: vimeoId ? `https://player.vimeo.com/video/${vimeoId}` : url,
    };
  }

  return {
    kind: 'native',
    src: url,
  };
}

export function readLocalVideoDuration(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const videoEl = document.createElement('video');
    videoEl.preload = 'metadata';

    const finish = (result: string | null) => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), 5000);

    videoEl.onloadedmetadata = () => {
      clearTimeout(timer);
      const dur = videoEl.duration;
      finish(Number.isFinite(dur) && dur > 0 ? formatVideoDuration(dur) : null);
    };

    videoEl.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };

    videoEl.src = objectUrl;
  });
}
