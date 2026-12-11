import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface PdfExcerptResult {
  excerpt: string;
  pageCount: number;
  hasSelectableText: boolean;
  error?: string;
}

function normalizeVerbatimSpacing(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function trimAtWordBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const sliced = text.slice(0, maxChars);
  const lastSpace = Math.max(sliced.lastIndexOf(' '), sliced.lastIndexOf('\n'));
  if (lastSpace > Math.floor(maxChars * 0.6)) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced.trim();
}

/**
 * Extracts exact verbatim text from the first pages of a PDF without modifying or inventing words.
 */
export async function extractPdfVerbatimExcerptFromBytes(
  bytes: Uint8Array,
  maxChars = 480
): Promise<PdfExcerptResult> {
  let loadingTask: any = null;
  let pdfDoc: any = null;
  try {
    loadingTask = pdfjsLib.getDocument({
      data: bytes,
      verbosity: 0,
    });
    pdfDoc = await loadingTask.promise;
    const pageCount = Number(pdfDoc?.numPages || 0);
    const pagesToRead = Math.min(pageCount, 3);
    const pageTexts: string[] = [];
    let collectedLength = 0;

    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const item of content.items as any[]) {
        if (!item || typeof item.str !== 'string') continue;
        const piece = item.str;
        const currentY = Array.isArray(item.transform) ? Number(item.transform[5]) : null;

        if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 4) {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
          }
          currentLine = piece;
        } else {
          if (currentLine && piece && !currentLine.endsWith(' ') && !piece.startsWith(' ')) {
            currentLine += ' ';
          }
          currentLine += piece;
        }

        if (item.hasEOL) {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
          }
          currentLine = '';
          lastY = null;
        } else if (currentY !== null) {
          lastY = currentY;
        }
      }

      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }

      const pageText = normalizeVerbatimSpacing(lines.join('\n'));
      if (pageText) {
        pageTexts.push(pageText);
        collectedLength += pageText.length;
      }
      if (collectedLength >= maxChars + 80) {
        break;
      }
    }

    const combined = normalizeVerbatimSpacing(pageTexts.join('\n'));
    const excerpt = trimAtWordBoundary(combined, maxChars);

    return {
      excerpt,
      pageCount,
      hasSelectableText: excerpt.length > 0,
    };
  } catch (err: any) {
    console.warn('extractPdfVerbatimExcerptFromBytes failed:', err?.message || err);
    return {
      excerpt: '',
      pageCount: 0,
      hasSelectableText: false,
      error: err?.message || 'Imeshindikana kusoma maandishi ya PDF.',
    };
  } finally {
    try {
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        await pdfDoc.destroy();
      } else if (loadingTask && typeof loadingTask.destroy === 'function') {
        await loadingTask.destroy();
      }
    } catch {
      // ignore cleanup errors
    }
  }
}

export async function extractPdfVerbatimExcerptFromFile(
  file: File,
  maxChars = 480
): Promise<PdfExcerptResult> {
  const buffer = await file.arrayBuffer();
  return extractPdfVerbatimExcerptFromBytes(new Uint8Array(buffer), maxChars);
}

export async function fetchRemotePdfExcerpt(
  url: string,
  maxChars = 480
): Promise<PdfExcerptResult> {
  const trimmed = (url || '').trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return { excerpt: '', pageCount: 0, hasSelectableText: false };
  }

  try {
    const response = await fetch('/api/pdf/extract-excerpt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: trimmed, maxChars }),
    });
    if (!response.ok) {
      return { excerpt: '', pageCount: 0, hasSelectableText: false };
    }
    const data = await response.json();
    return {
      excerpt: typeof data?.excerpt === 'string' ? data.excerpt : '',
      pageCount: Number(data?.pageCount || 0),
      hasSelectableText: Boolean(data?.hasSelectableText),
      error: typeof data?.error === 'string' ? data.error : undefined,
    };
  } catch (err: any) {
    return {
      excerpt: '',
      pageCount: 0,
      hasSelectableText: false,
      error: err?.message || 'Network error while reading PDF.',
    };
  }
}
