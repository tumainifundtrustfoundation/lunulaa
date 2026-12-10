export interface RichFontOption {
  label: string;
  family: string;
  cssValue: string;
  googleQuery: string;
  category: 'sans-serif' | 'serif';
}

export const RICH_TEXT_FONTS: RichFontOption[] = [
  {
    label: 'Inter',
    family: 'Inter',
    cssValue: "'Inter', system-ui, -apple-system, sans-serif",
    googleQuery: 'Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'Poppins',
    family: 'Poppins',
    cssValue: "'Poppins', system-ui, -apple-system, sans-serif",
    googleQuery: 'Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'Manrope',
    family: 'Manrope',
    cssValue: "'Manrope', system-ui, -apple-system, sans-serif",
    googleQuery: 'Manrope:wght@400;500;600;700;800',
    category: 'sans-serif',
  },
  {
    label: 'Roboto',
    family: 'Roboto',
    cssValue: "'Roboto', system-ui, -apple-system, sans-serif",
    googleQuery: 'Roboto:ital,wght@0,400;0,500;0,700;1,400;1,700',
    category: 'sans-serif',
  },
  {
    label: 'Open Sans',
    family: 'Open Sans',
    cssValue: "'Open Sans', system-ui, -apple-system, sans-serif",
    googleQuery: 'Open+Sans:ital,wght@0,400;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'Montserrat',
    family: 'Montserrat',
    cssValue: "'Montserrat', system-ui, -apple-system, sans-serif",
    googleQuery: 'Montserrat:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'Lato',
    family: 'Lato',
    cssValue: "'Lato', system-ui, -apple-system, sans-serif",
    googleQuery: 'Lato:ital,wght@0,400;0,700;1,400;1,700',
    category: 'sans-serif',
  },
  {
    label: 'Nunito',
    family: 'Nunito',
    cssValue: "'Nunito', system-ui, -apple-system, sans-serif",
    googleQuery: 'Nunito:ital,wght@0,400;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'DM Sans',
    family: 'DM Sans',
    cssValue: "'DM Sans', system-ui, -apple-system, sans-serif",
    googleQuery: 'DM+Sans:ital,wght@0,400;0,500;0,700;1,400;1,700',
    category: 'sans-serif',
  },
  {
    label: 'Source Sans 3',
    family: 'Source Sans 3',
    cssValue: "'Source Sans 3', system-ui, -apple-system, sans-serif",
    googleQuery: 'Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400;1,600',
    category: 'sans-serif',
  },
  {
    label: 'Playfair Display',
    family: 'Playfair Display',
    cssValue: "'Playfair Display', Georgia, Cambria, serif",
    googleQuery: 'Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600',
    category: 'serif',
  },
  {
    label: 'Merriweather',
    family: 'Merriweather',
    cssValue: "'Merriweather', Georgia, Cambria, serif",
    googleQuery: 'Merriweather:ital,wght@0,400;0,700;1,400;1,700',
    category: 'serif',
  },
];

export const ALLOWED_FONT_FAMILIES = new Set<string>(
  RICH_TEXT_FONTS.map((f) => f.family.toLowerCase())
);

// Playfair Display is already preloaded in index.html
const loadedFonts = new Set<string>(['playfair display']);

/**
 * Resolves a font family input (raw name or CSS stack) to a supported RichFontOption.
 */
export function findSupportedFont(fontInput: string): RichFontOption | null {
  if (!fontInput) return null;
  const decoded = fontInput.replace(/&quot;|&#39;/g, '');
  const normalized = decoded
    .split(',')[0]
    .replace(/['"]/g, '')
    .trim()
    .toLowerCase();
  return RICH_TEXT_FONTS.find((f) => f.family.toLowerCase() === normalized) || null;
}

/**
 * Lazily injects a Google Fonts stylesheet only for the requested font family.
 * Safe no-op in non-browser environments or if the font was already loaded.
 */
export function loadGoogleFont(fontInput: string): boolean {
  const option = findSupportedFont(fontInput);
  if (!option) return false;

  const key = option.family.toLowerCase();
  if (loadedFonts.has(key)) return true;

  if (typeof document === 'undefined' || !document.head) {
    return false;
  }

  const linkId = `lupa-gfont-${key.replace(/\s+/g, '-')}`;
  if (document.getElementById(linkId)) {
    loadedFonts.add(key);
    return true;
  }

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${option.googleQuery}&display=swap`;
  document.head.appendChild(link);
  loadedFonts.add(key);
  return true;
}

/**
 * Detects which supported font families are referenced inside an HTML string
 * and returns their canonical family names.
 */
export function detectFontsInHtml(html: string): string[] {
  if (!html) return [];
  const found = new Set<string>();
  const regex = /font-family\s*:\s*([^;"']+?(?:,\s*[^;"']+?)*)(?:;|"|'|$)/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    const rawValue = match[1];
    // Handle quoted font names like font-family: "Playfair Display", serif
    const candidates = rawValue.split(',').map((part) => part.replace(/['"&quot;]/g, '').trim());
    for (const candidate of candidates) {
      const opt = findSupportedFont(candidate);
      if (opt) {
        found.add(opt.family);
      }
    }
  }

  // Also check explicit quoted patterns such as font-family: &quot;Open Sans&quot;
  for (const font of RICH_TEXT_FONTS) {
    if (html.toLowerCase().includes(font.family.toLowerCase())) {
      found.add(font.family);
    }
  }

  return Array.from(found);
}

/**
 * Loads only the Google Fonts actually used in a rendered rich text HTML snippet.
 */
export function loadFontsUsedInHtml(html: string): string[] {
  const fonts = detectFontsInHtml(html);
  fonts.forEach((font) => loadGoogleFont(font));
  return fonts;
}
