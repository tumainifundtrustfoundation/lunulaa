import DOMPurify from 'dompurify';
import { findSupportedFont } from './fontLoader';

export const RICH_TEXT_FONT_SIZES = [
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '28px',
  '32px',
  '40px',
] as const;

export const RICH_TEXT_COLORS = [
  { label: 'Black', value: '#0F172A' },
  { label: 'Dark Blue', value: '#0F3D75' },
  { label: 'Green', value: '#16803C' },
  { label: 'Red', value: '#DC2626' },
  { label: 'Orange', value: '#EA580C' },
  { label: 'Grey', value: '#64748B' },
] as const;

export const RICH_TEXT_HIGHLIGHTS = [
  { label: 'Pale Yellow', value: '#FEF08A' },
  { label: 'Mint Green', value: '#BBF7D0' },
  { label: 'Sky Blue', value: '#BAE6FD' },
  { label: 'Warm Peach', value: '#FED7AA' },
  { label: 'Soft Rose', value: '#FECDD3' },
  { label: 'Lavender', value: '#E9D5FF' },
] as const;

export interface RichTextJSONNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextJSONNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface RichTextValue {
  html: string;
  json?: RichTextJSONNode;
  plainText: string;
}

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'sup',
  'sub',
  'span',
  'mark',
  'a',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'colgroup',
  'col',
  'code',
  'pre',
]);

const ALLOWED_ATTRS = new Set([
  'href',
  'target',
  'rel',
  'style',
  'colspan',
  'rowspan',
  'data-color',
  'title',
]);

const SAFE_COLOR_KEYWORDS = new Set([
  'black',
  'white',
  'red',
  'green',
  'blue',
  'orange',
  'gray',
  'grey',
  'navy',
  'teal',
  'purple',
  'yellow',
  'transparent',
  'inherit',
]);

/**
 * Escapes special HTML characters in untrusted plain text.
 */
export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates and sanitizes hyperlink URLs.
 * Blocks javascript:, vbscript:, data:, blob:, and obfuscated control characters.
 * Returns empty string if unsafe.
 */
export function sanitizeUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';

  // Remove invisible control characters & trim
  const cleaned = rawUrl.replace(/[\u0000-\u001F\u007F\s]+/g, ' ').trim();
  if (!cleaned) return '';

  // Normalize scheme check without spaces or control chars
  const compact = cleaned.replace(/\s+/g, '').toLowerCase();

  // Explicitly block dangerous schemes
  if (
    compact.startsWith('javascript:') ||
    compact.startsWith('vbscript:') ||
    compact.startsWith('data:') ||
    compact.startsWith('blob:') ||
    compact.startsWith('file:')
  ) {
    return '';
  }

  // Allow safe internal hash/path links (but reject protocol-relative //evil.com)
  if (cleaned.startsWith('#')) {
    return cleaned;
  }
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }

  // Allow mailto: and tel:
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(cleaned)) {
    return cleaned;
  }
  if (/^tel:[+\d\s().-]{5,25}$/i.test(cleaned)) {
    return cleaned;
  }

  // Validate http/https URLs strictly
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Allow bare domain convenience only if user typed e.g. "necta.go.tz" when calling normalizeUserLinkInput
    return '';
  }

  return '';
}

/**
 * Helper for link editor UI: auto-prepends https:// for bare domains before validating.
 */
export function normalizeUserLinkInput(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';

  const direct = sanitizeUrl(trimmed);
  if (direct) return direct;

  // Reject anything that explicitly has a colon/scheme that failed sanitizeUrl
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed.replace(/\s+/g, ''))) {
    return '';
  }

  // If it looks like a domain (e.g. www.necta.go.tz or necta.go.tz/results)
  if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(trimmed)) {
    return sanitizeUrl(`https://${trimmed}`);
  }

  return '';
}

/**
 * Validates a CSS color value (hex, rgb/rgba, or safe keyword).
 */
export function sanitizeCssColor(rawColor: string): string {
  const value = (rawColor || '').trim();
  if (!value) return '';
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)) {
    return value;
  }
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/i.test(value)) {
    return value;
  }
  if (SAFE_COLOR_KEYWORDS.has(value.toLowerCase())) {
    return value.toLowerCase();
  }
  return '';
}

/**
 * Validates a CSS font size value within safe bounds (10px to 72px).
 */
export function sanitizeFontSize(rawSize: string): string {
  const value = (rawSize || '').trim().toLowerCase();
  const pxMatch = value.match(/^(\d{1,2}(?:\.\d{1,2})?)px$/);
  if (pxMatch) {
    const num = parseFloat(pxMatch[1]);
    if (num >= 10 && num <= 72) {
      return `${Math.round(num)}px`;
    }
  }
  return '';
}

/**
 * Strictly sanitizes an inline CSS style string to allow ONLY safe typography
 * properties required by the rich text editor.
 */
export function sanitizeInlineStyle(styleStr: string): string {
  if (!styleStr || typeof styleStr !== 'string') return '';

  const decoded = styleStr.replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const safeDeclarations: string[] = [];
  const declarations = decoded.split(';');

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;

    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const rawVal = decl.slice(colonIdx + 1).trim();
    if (!rawVal) continue;

    const lowerVal = rawVal.toLowerCase();
    if (
      lowerVal.includes('url(') ||
      lowerVal.includes('expression(') ||
      lowerVal.includes('javascript:') ||
      lowerVal.includes('@import') ||
      lowerVal.includes('behavior')
    ) {
      continue;
    }

    if (prop === 'font-family') {
      const supported = findSupportedFont(rawVal);
      if (supported) {
        safeDeclarations.push(`font-family: ${supported.cssValue}`);
      }
    } else if (prop === 'font-size') {
      const safeSize = sanitizeFontSize(rawVal);
      if (safeSize) {
        safeDeclarations.push(`font-size: ${safeSize}`);
      }
    } else if (prop === 'color') {
      const safeColor = sanitizeCssColor(rawVal);
      if (safeColor) {
        safeDeclarations.push(`color: ${safeColor}`);
      }
    } else if (prop === 'background-color') {
      const safeBg = sanitizeCssColor(rawVal);
      if (safeBg) {
        safeDeclarations.push(`background-color: ${safeBg}`);
      }
    } else if (prop === 'text-align') {
      const align = rawVal.toLowerCase();
      if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
        safeDeclarations.push(`text-align: ${align}`);
      }
    }
  }

  return safeDeclarations.join('; ');
}

let hooksRegistered = false;

function ensureDOMPurifyHooks() {
  if (hooksRegistered || typeof window === 'undefined' || !DOMPurify?.addHook) {
    return;
  }
  hooksRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node: Element) => {
    // Sanitize inline styles strictly
    if (node.hasAttribute('style')) {
      const cleanStyle = sanitizeInlineStyle(node.getAttribute('style') || '');
      if (cleanStyle) {
        node.setAttribute('style', cleanStyle);
      } else {
        node.removeAttribute('style');
      }
    }

    // Validate hyperlinks strictly
    if (node.tagName === 'A') {
      const rawHref = node.getAttribute('href') || '';
      const safeHref = sanitizeUrl(rawHref);
      if (!safeHref) {
        node.removeAttribute('href');
        node.removeAttribute('target');
        node.removeAttribute('rel');
      } else {
        node.setAttribute('href', safeHref);
        if (safeHref.startsWith('http://') || safeHref.startsWith('https://')) {
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener noreferrer');
        } else {
          node.removeAttribute('target');
          node.removeAttribute('rel');
        }
      }
    }

    // Validate highlight data-color
    if (node.hasAttribute('data-color')) {
      const safeDataColor = sanitizeCssColor(node.getAttribute('data-color') || '');
      if (safeDataColor) {
        node.setAttribute('data-color', safeDataColor);
      } else {
        node.removeAttribute('data-color');
      }
    }
  });
}

/**
 * Deterministic fallback sanitizer used in non-DOM environments (Node tests / SSR)
 * that enforces the exact same tag, attribute, URL, and CSS allowlists.
 */
function sanitizeHtmlWithoutDom(rawHtml: string): string {
  if (!rawHtml) return '';

  // Remove dangerous block tags along with their inner content
  let cleaned = rawHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|noscript|template|form)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|link|meta|base|input|button|textarea|select)[^>]*\/?>/gi, '');

  // Filter every remaining HTML tag against ALLOWED_TAGS and ALLOWED_ATTRS
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (fullMatch, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }

    const isClosing = fullMatch.startsWith('</');
    if (isClosing) {
      return `</${tag}>`;
    }

    const isSelfClosing = tag === 'br' || tag === 'hr' || tag === 'col';
    const safeAttrParts: string[] = [];
    const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let attrMatch: RegExpExecArray | null;
    let hasExternalHref = false;

    while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';

      if (attrName.startsWith('on') || !ALLOWED_ATTRS.has(attrName)) {
        continue;
      }

      if (attrName === 'href') {
        if (tag !== 'a') continue;
        const safeHref = sanitizeUrl(attrValue);
        if (safeHref) {
          safeAttrParts.push(`href="${escapeHtml(safeHref)}"`);
          if (safeHref.startsWith('http://') || safeHref.startsWith('https://')) {
            hasExternalHref = true;
          }
        }
      } else if (attrName === 'style') {
        const safeStyle = sanitizeInlineStyle(attrValue);
        if (safeStyle) {
          safeAttrParts.push(`style="${escapeHtml(safeStyle)}"`);
        }
      } else if (attrName === 'colspan' || attrName === 'rowspan') {
        if ((tag === 'td' || tag === 'th') && /^\d{1,2}$/.test(attrValue)) {
          safeAttrParts.push(`${attrName}="${attrValue}"`);
        }
      } else if (attrName === 'data-color') {
        const safeColor = sanitizeCssColor(attrValue);
        if (safeColor) {
          safeAttrParts.push(`data-color="${safeColor}"`);
        }
      } else if (attrName === 'title') {
        safeAttrParts.push(`title="${escapeHtml(attrValue.slice(0, 200))}"`);
      }
    }

    if (tag === 'a' && hasExternalHref) {
      safeAttrParts.push('target="_blank"', 'rel="noopener noreferrer"');
    }

    const attrString = safeAttrParts.length > 0 ? ` ${safeAttrParts.join(' ')}` : '';
    return isSelfClosing ? `<${tag}${attrString} />` : `<${tag}${attrString}>`;
  });

  return cleaned.trim();
}

/**
 * Sanitizes untrusted rich text HTML with DOMPurify (browser) or strict allowlist parser (Node).
 */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    ensureDOMPurifyHooks();
    const sanitized = DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: Array.from(ALLOWED_TAGS),
      ALLOWED_ATTR: Array.from(ALLOWED_ATTRS),
      ALLOW_DATA_ATTR: false,
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'svg', 'math'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'srcdoc'],
    });
    return String(sanitized).trim();
  }

  return sanitizeHtmlWithoutDom(rawHtml);
}

/**
 * Detects whether a string appears to contain structured HTML markup.
 */
export function looksLikeHtml(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  return /<(p|div|h[1-6]|ul|ol|li|strong|em|b|i|u|s|blockquote|table|tr|td|th|br|hr|span|mark|a|sup|sub|pre|code)(\s|>|\/)/i.test(
    value
  );
}

/**
 * Safely converts legacy plain-text content to paragraph HTML with escaped entities.
 */
export function plainTextToHtml(plainText: string): string {
  if (!plainText || typeof plainText !== 'string') return '';
  const trimmed = plainText.trim();
  if (!trimmed) return '';

  const paragraphs = trimmed
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return paragraphs
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

/**
 * Pure deterministic converter from Tiptap JSON to sanitized HTML.
 */
export function tiptapJsonToHtml(node?: RichTextJSONNode | null): string {
  if (!node || typeof node !== 'object') return '';

  const renderNode = (n: RichTextJSONNode): string => {
    if (!n || typeof n !== 'object') return '';

    if (n.type === 'text') {
      let out = escapeHtml(n.text || '');
      const marks = Array.isArray(n.marks) ? n.marks : [];
      for (const mark of marks) {
        if (!mark || !mark.type) continue;
        switch (mark.type) {
          case 'bold':
            out = `<strong>${out}</strong>`;
            break;
          case 'italic':
            out = `<em>${out}</em>`;
            break;
          case 'underline':
            out = `<u>${out}</u>`;
            break;
          case 'strike':
            out = `<s>${out}</s>`;
            break;
          case 'superscript':
            out = `<sup>${out}</sup>`;
            break;
          case 'subscript':
            out = `<sub>${out}</sub>`;
            break;
          case 'code':
            out = `<code>${out}</code>`;
            break;
          case 'highlight': {
            const color = sanitizeCssColor(String(mark.attrs?.color || ''));
            out = color
              ? `<mark data-color="${color}" style="background-color: ${color}">${out}</mark>`
              : `<mark>${out}</mark>`;
            break;
          }
          case 'textStyle': {
            const styleParts: string[] = [];
            if (mark.attrs?.fontFamily) {
              const font = findSupportedFont(String(mark.attrs.fontFamily));
              if (font) styleParts.push(`font-family: ${font.cssValue}`);
            }
            if (mark.attrs?.fontSize) {
              const size = sanitizeFontSize(String(mark.attrs.fontSize));
              if (size) styleParts.push(`font-size: ${size}`);
            }
            if (mark.attrs?.color) {
              const color = sanitizeCssColor(String(mark.attrs.color));
              if (color) styleParts.push(`color: ${color}`);
            }
            if (mark.attrs?.backgroundColor) {
              const bg = sanitizeCssColor(String(mark.attrs.backgroundColor));
              if (bg) styleParts.push(`background-color: ${bg}`);
            }
            if (styleParts.length > 0) {
              out = `<span style="${escapeHtml(styleParts.join('; '))}">${out}</span>`;
            }
            break;
          }
          case 'link': {
            const href = sanitizeUrl(String(mark.attrs?.href || ''));
            if (href) {
              const external = href.startsWith('http://') || href.startsWith('https://');
              out = external
                ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${out}</a>`
                : `<a href="${escapeHtml(href)}">${out}</a>`;
            }
            break;
          }
          default:
            break;
        }
      }
      return out;
    }

    const children = Array.isArray(n.content) ? n.content.map(renderNode).join('') : '';
    const alignAttr = (() => {
      const align = String(n.attrs?.textAlign || '').toLowerCase();
      if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
        return ` style="text-align: ${align}"`;
      }
      return '';
    })();

    switch (n.type) {
      case 'doc':
        return children;
      case 'paragraph':
        return `<p${alignAttr}>${children || '<br />'}</p>`;
      case 'heading': {
        const rawLevel = Number(n.attrs?.level || 2);
        const level = Math.min(4, Math.max(1, Number.isFinite(rawLevel) ? Math.round(rawLevel) : 2));
        return `<h${level}${alignAttr}>${children}</h${level}>`;
      }
      case 'bulletList':
        return `<ul>${children}</ul>`;
      case 'orderedList':
        return `<ol>${children}</ol>`;
      case 'listItem':
        return `<li>${children}</li>`;
      case 'blockquote':
        return `<blockquote>${children}</blockquote>`;
      case 'horizontalRule':
        return '<hr />';
      case 'hardBreak':
        return '<br />';
      case 'codeBlock':
        return `<pre><code>${children}</code></pre>`;
      case 'table':
        return `<table><tbody>${children}</tbody></table>`;
      case 'tableRow':
        return `<tr>${children}</tr>`;
      case 'tableHeader': {
        const span = buildCellSpanAttrs(n.attrs);
        return `<th${span}${alignAttr}>${children}</th>`;
      }
      case 'tableCell': {
        const span = buildCellSpanAttrs(n.attrs);
        return `<td${span}${alignAttr}>${children}</td>`;
      }
      default:
        return children;
    }
  };

  return sanitizeRichHtml(renderNode(node));
}

function buildCellSpanAttrs(attrs?: Record<string, unknown>): string {
  if (!attrs) return '';
  let str = '';
  const colspan = Number(attrs.colspan);
  const rowspan = Number(attrs.rowspan);
  if (Number.isInteger(colspan) && colspan > 1 && colspan <= 20) {
    str += ` colspan="${colspan}"`;
  }
  if (Number.isInteger(rowspan) && rowspan > 1 && rowspan <= 20) {
    str += ` rowspan="${rowspan}"`;
  }
  return str;
}

/**
 * Normalizes any content input (sanitized HTML, Tiptap JSON, or legacy plain text)
 * into clean, safe HTML ready for rendering or editor initialization.
 */
export function normalizeToSafeHtml(
  input?: string | { html?: string; json?: RichTextJSONNode | Record<string, any> | null; text?: string } | null
): string {
  if (!input) return '';

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return '';
    if (looksLikeHtml(trimmed)) {
      return sanitizeRichHtml(trimmed);
    }
    return plainTextToHtml(trimmed);
  }

  if (input.html && input.html.trim()) {
    return looksLikeHtml(input.html)
      ? sanitizeRichHtml(input.html)
      : plainTextToHtml(input.html);
  }

  if (input.json && typeof input.json.type === 'string') {
    return tiptapJsonToHtml(input.json as RichTextJSONNode);
  }

  if (input.text && input.text.trim()) {
    return looksLikeHtml(input.text)
      ? sanitizeRichHtml(input.text)
      : plainTextToHtml(input.text);
  }

  return '';
}

/**
 * Extracts clean plain text from HTML or raw text for SEO, search indexing,
 * card excerpts, and backward-compatible plain text database fields.
 */
export function extractPlainText(input?: string | null): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Counts words and characters from either HTML or plain text.
 */
export function countWordsAndChars(input?: string | null): { words: number; chars: number } {
  const plain = extractPlainText(input);
  if (!plain) return { words: 0, chars: 0 };
  const words = plain.split(/\s+/).filter(Boolean).length;
  return { words, chars: plain.length };
}

/**
 * Prepares a safe, backward-compatible payload for saving to Firestore.
 */
export function buildRichTextSavePayload(
  rawHtml: string,
  json?: RichTextJSONNode,
  maxPlainLength?: number
): {
  html: string;
  json?: RichTextJSONNode;
  plainText: string;
  wordCount: number;
  charCount: number;
} {
  const html = normalizeToSafeHtml(rawHtml);
  let plainText = extractPlainText(html);
  const { words: wordCount, chars: charCount } = countWordsAndChars(plainText);

  if (maxPlainLength && plainText.length > maxPlainLength) {
    plainText = `${plainText.slice(0, Math.max(0, maxPlainLength - 3)).trimEnd()}...`;
  }

  return {
    html,
    ...(json ? { json } : {}),
    plainText,
    wordCount,
    charCount,
  };
}
