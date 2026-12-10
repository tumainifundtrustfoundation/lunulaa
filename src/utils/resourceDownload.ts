import { PortalResource } from '../data/educationPortalData';

export interface ResourceDownloadResult {
  ok: boolean;
  error?: string;
}

/**
 * Converts Google Drive view/preview links into direct download URLs,
 * and returns Firebase Storage / direct PDF URLs cleanly.
 */
export function resolveDirectDownloadUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed === '#' || trimmed.includes('orimi.com/pdf-test.pdf')) {
    return null;
  }

  // Firebase Storage or direct HTTPS PDF links
  if (trimmed.includes('firebasestorage.googleapis.com')) {
    return trimmed;
  }

  // Google Drive file link -> direct export download
  const driveMatch =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function isGoogleDriveUrl(url?: string): boolean {
  if (!url) return false;
  return /\/file\/d\/([a-zA-Z0-9_-]+)/.test(url) || (url.includes('drive.google.com') && /[?&]id=([a-zA-Z0-9_-]+)/.test(url));
}

/**
 * Wraps any direct PDF / Firebase Storage URL with Google Docs Viewer for universal inline embedding.
 */
export function resolveGoogleDocsViewerUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed === '#' || trimmed.includes('orimi.com/pdf-test.pdf')) {
    return null;
  }

  const driveMatch =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }

  if (trimmed.includes('docs.google.com/gview') || trimmed.includes('docs.google.com/viewer')) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(trimmed)}`;
  }

  return null;
}

/**
 * Resolves an embeddable preview URL for either Firebase Storage PDFs or Google Drive PDFs.
 */
export function resolvePdfPreviewUrl(url?: string, useGoogleViewer = false): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed === '#' || trimmed.includes('orimi.com/pdf-test.pdf')) {
    return null;
  }

  const driveMatch =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }

  if (useGoogleViewer && /^https?:\/\//i.test(trimmed) && !trimmed.includes('docs.google.com/')) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(trimmed)}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Downloads a genuinely uploaded PDF educational resource.
 * Never fabricates synthetic placeholder PDFs when no real file is attached.
 */
export async function downloadPortalResourcePdf(
  resource: PortalResource,
  onTrackDownload?: (resourceId: string) => Promise<void> | void
): Promise<ResourceDownloadResult> {
  const downloadUrl = resolveDirectDownloadUrl(resource.externalUrl);
  if (!downloadUrl) {
    return {
      ok: false,
      error: 'No downloadable PDF file is attached to this resource yet.',
    };
  }

  try {
    if (onTrackDownload) {
      await Promise.resolve(onTrackDownload(resource.id));
    }
  } catch (err) {
    console.warn('Could not update download counter:', err);
  }

  const safeName = resource.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 70);

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.download = `${safeName || 'lupanulla-resource'}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { ok: true };
}
