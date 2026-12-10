import React, { useEffect, useMemo } from 'react';
import { normalizeToSafeHtml, RichTextJSONNode } from '../utils/richText';
import { loadFontsUsedInHtml } from '../utils/fontLoader';

export interface RichTextRendererProps {
  html?: string | null;
  json?: RichTextJSONNode | Record<string, any> | null;
  fallbackText?: string | null;
  className?: string;
  compact?: boolean;
  clampLines?: 2 | 3 | 4;
  emptyPlaceholder?: string;
}

/**
 * Global sanitized Rich Text renderer used across all public website pages,
 * cards, modals, and live admin previews.
 *
 * - Sanitizes all HTML via DOMPurify with strict tag, URL, and CSS allowlists.
 * - Supports Tiptap JSON, sanitized HTML, and legacy plain text seamlessly.
 * - Lazily loads only the Google Fonts referenced in the rendered content.
 */
export default function RichTextRenderer({
  html,
  json,
  fallbackText,
  className = '',
  compact = false,
  clampLines,
  emptyPlaceholder,
}: RichTextRendererProps) {
  const safeHtml = useMemo(() => {
    return normalizeToSafeHtml({
      html: html || undefined,
      json: json || undefined,
      text: fallbackText || undefined,
    });
  }, [html, json, fallbackText]);

  useEffect(() => {
    if (safeHtml) {
      loadFontsUsedInHtml(safeHtml);
    }
  }, [safeHtml]);

  if (!safeHtml) {
    if (!emptyPlaceholder) return null;
    return <p className={`text-slate-400 italic text-xs ${className}`}>{emptyPlaceholder}</p>;
  }

  const clampClass =
    clampLines === 2
      ? 'line-clamp-2'
      : clampLines === 3
      ? 'line-clamp-3'
      : clampLines === 4
      ? 'line-clamp-4'
      : '';

  return (
    <div
      className={`lupanulla-richtext ${compact ? 'lupanulla-richtext-compact' : ''} ${clampClass} ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
