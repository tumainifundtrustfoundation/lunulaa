import {
  CANONICAL_ORIGIN,
  PUBLIC_SITEMAP_VIEWS,
  SEO_ROUTES,
  getCanonicalUrl,
  getViewHref,
  resolveRouteFromLocation,
} from './seoRoutes';

export interface ServerSeoFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

interface CachedDocSeo {
  title: string;
  excerpt: string;
  subject?: string;
  educationLevel?: string;
  expiresAt: number;
}

const docSeoCache = new Map<string, CachedDocSeo | null>();
const DOC_CACHE_TTL_MS = 60_000;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseFirestoreField(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  return undefined;
}

async function fetchPublicDocumentSeo(
  docId: string,
  fbConfig: ServerSeoFirebaseConfig
): Promise<CachedDocSeo | null> {
  const now = Date.now();
  const cached = docSeoCache.get(docId);
  if (cached && cached.expiresAt > now) {
    return cached;
  }

  const projectId =
    fbConfig.projectId || process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  const databaseId = fbConfig.firestoreDatabaseId || process.env.FIREBASE_DATABASE_ID || '(default)';
  const apiKey = fbConfig.apiKey || process.env.FIREBASE_API_KEY || '';
  if (!projectId) return null;

  const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/documents/${encodeURIComponent(
    docId
  )}${apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  try {
    const resp = await fetch(endpoint, { signal: controller.signal });
    if (!resp.ok) {
      return null;
    }
    const payload = (await resp.json()) as { fields?: Record<string, any> };
    const fields = payload.fields || {};
    const status = parseFirestoreField(fields.status);
    const isHidden = Boolean(parseFirestoreField(fields.isHidden));
    if (status !== 'approved' || isHidden) {
      return null;
    }

    const title = String(parseFirestoreField(fields.title) || '').trim();
    if (!title) return null;

    const rawExcerpt = String(
      parseFirestoreField(fields.documentExcerpt) ||
        parseFirestoreField(fields.description) ||
        ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);

    const subject = parseFirestoreField(fields.subject);
    const educationLevel = parseFirestoreField(fields.educationLevel);

    const entry: CachedDocSeo = {
      title,
      excerpt: rawExcerpt,
      subject: typeof subject === 'string' ? subject : undefined,
      educationLevel: typeof educationLevel === 'string' ? educationLevel : undefined,
      expiresAt: now + DOC_CACHE_TTL_MS,
    };
    docSeoCache.set(docId, entry);
    return entry;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function replaceMetaOrLink(html: string, pattern: RegExp, replacement: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function buildSemanticRootFallback(params: {
  h1: string;
  intro: string;
  highlights?: string[];
  activeView: string;
}): string {
  const navLinks = PUBLIC_SITEMAP_VIEWS.filter((v) => v !== 'portal')
    .slice(0, 24)
    .map((view) => {
      const route = SEO_ROUTES[view];
      const href = getViewHref(view);
      const label = route ? route.h1 : view;
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`;
    })
    .join('\n          ');

  const highlightsHtml =
    params.highlights && params.highlights.length > 0
      ? `<ul>\n          ${params.highlights
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('\n          ')}\n        </ul>`
      : '';

  return `<div id="root">
      <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.6;">
        <header style="margin-bottom:24px;">
          <a href="/" style="font-weight:800;color:#0F3D75;text-decoration:none;font-size:18px;">Lupanulla Elimu Hub — Kitovu cha Elimu Tanzania</a>
        </header>
        <article>
          <h1 style="font-size:28px;font-weight:800;color:#0F3D75;margin:0 0 12px 0;">${escapeHtml(
            params.h1
          )}</h1>
          <p style="font-size:16px;color:#334155;margin:0 0 16px 0;">${escapeHtml(
            params.intro
          )}</p>
          ${highlightsHtml}
        </article>
        <nav aria-label="Kurasa kuu za Lupanulla Elimu Hub" style="margin-top:28px;padding-top:20px;border-top:1px solid #e2e8f0;">
          <h2 style="font-size:16px;font-weight:700;color:#0F3D75;margin:0 0 10px 0;">Kurasa Muhimu za Elimu</h2>
          <ul style="columns:2;gap:16px;padding-left:18px;margin:0;">
            <li><a href="/">Nyumbani (Portal)</a></li>
            ${navLinks}
          </ul>
        </nav>
      </main>
    </div>`;
}

function buildRouteJsonLd(params: {
  view: string;
  title: string;
  description: string;
  canonicalUrl: string;
  baseUrl: string;
  h1: string;
}): string {
  const cleanBase = params.baseUrl.replace(/\/+$/, '');
  const graph: Record<string, any>[] = [];

  const breadcrumbItems: Array<{ '@type': string; position: number; name: string; item: string }> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: `${cleanBase}/`,
    },
  ];

  if (params.view !== 'portal' && params.view !== 'not-found') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: params.h1,
      item: params.canonicalUrl,
    });
  }

  graph.push({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  });

  if (params.view === 'portal') {
    const categoryPaths = [
      { name: 'Nursery & Pre-Primary', path: '/category-nursery' },
      { name: 'Primary Education (Standard I–VII)', path: '/category-primary' },
      { name: 'Secondary Education (O-Level)', path: '/category-secondary' },
      { name: 'Advanced Level (A-Level Form V–VI)', path: '/category-advanced' },
      { name: 'Colleges & NACTVET', path: '/category-colleges' },
      { name: 'Universities & Higher Learning', path: '/category-universities' },
      { name: 'Technical & VETA Education', path: '/category-technical' },
      { name: 'Professional Courses', path: '/category-professional' },
    ];
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Tanzania Education Tracks on Lupanulla Elimu Hub',
      itemListElement: categoryPaths.map((cat, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: cat.name,
        url: `${cleanBase}${cat.path}`,
      })),
    });
  }

  if (params.view === 'portal' || params.view === 'mitihani' || params.view === 'results' || params.view === 'selections' || params.view === 'combinations') {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Where can students find NECTA past papers and TIE syllabus notes in Tanzania?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Lupanulla Elimu Hub provides free curriculum-aligned TIE study notes, NECTA past papers (PSLE, FTNA, CSEE, ACSEE), regional mock exams, and marking schemes across all subjects.',
          },
        },
        {
          '@type': 'Question',
          name: 'How do I check NECTA results and TAMISEMI Form One or Form Five selections?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Visit the Results and Selections pages on Lupanulla Elimu Hub for direct verified links to NECTA examination results, PO-RALG TAMISEMI Selform selections, TCU, NACTVET, and HESLB portals.',
          },
        },
        {
          '@type': 'Question',
          name: 'How can I calculate NECTA Division points and University GPA?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Use the built-in GPA & Division Calculator at /calculator on Lupanulla Elimu Hub to compute O-Level and A-Level NECTA Division points or University GPA accurately.',
          },
        },
      ],
    });
  }

  return JSON.stringify(graph).replace(/<\//g, '<\\/');
}

export async function injectSeoIntoHtml(
  rawHtml: string,
  requestUrl: string,
  fbConfig: ServerSeoFirebaseConfig,
  baseUrl = CANONICAL_ORIGIN
): Promise<{ html: string; statusCode: number }> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const parsedUrl = new URL(requestUrl || '/', cleanBase);
  const target = resolveRouteFromLocation(parsedUrl.pathname, parsedUrl.search, parsedUrl.hash);
  const routeMeta = SEO_ROUTES[target.view] || SEO_ROUTES.portal;

  let title = routeMeta.title;
  let description = routeMeta.description;
  let h1 = routeMeta.h1;
  let intro = routeMeta.intro;
  let highlights = routeMeta.highlights;
  let canonicalUrl = getCanonicalUrl(target.view, target.documentId || undefined, cleanBase);
  let noindex = Boolean(routeMeta.noindex);
  let statusCode = target.view === 'not-found' ? 404 : 200;

  if (target.view === 'reader' && target.documentId) {
    const docSeo = await fetchPublicDocumentSeo(target.documentId, fbConfig);
    if (docSeo) {
      title = `${docSeo.title} | Lupanulla Elimu Hub`;
      description =
        docSeo.excerpt ||
        `Soma na upakue ${docSeo.title} bure kwenye maktaba ya kidijitali ya Lupanulla Elimu Hub Tanzania.`;
      h1 = docSeo.title;
      intro = description;
      highlights = [docSeo.subject, docSeo.educationLevel].filter(Boolean) as string[];
      canonicalUrl = getCanonicalUrl('reader', target.documentId, cleanBase);
      noindex = false;
    } else {
      title = 'Soma Nyaraka (PDF Reader) | Lupanulla Elimu Hub';
      description =
        'Soma notisi, mitihani ya NECTA na vitabu vya mtaala wa Tanzania moja kwa moja mtandaoni.';
      h1 = 'Msomaji wa Nyaraka (Lupanulla Elimu Hub)';
      intro = description;
      canonicalUrl = getCanonicalUrl('reader', target.documentId, cleanBase);
    }
  }

  const absoluteOgImage = `${cleanBase}/logo.jpg`;

  let html = rawHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = replaceMetaOrLink(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(absoluteOgImage)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = replaceMetaOrLink(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(absoluteOgImage)}" />`
  );

  if (noindex) {
    html = replaceMetaOrLink(
      html,
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      '<meta name="robots" content="noindex, follow" />'
    );
  } else {
    html = replaceMetaOrLink(
      html,
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      '<meta name="robots" content="index, follow" />'
    );
  }

  if (!noindex) {
    const routeLd = buildRouteJsonLd({
      view: target.view,
      title,
      description,
      canonicalUrl,
      baseUrl: cleanBase,
      h1,
    });
    const ldScript = `<script type="application/ld+json" data-seo-ld="route">${routeLd}</script>`;
    html = html.replace('</head>', `    ${ldScript}\n  </head>`);
  }

  const semanticRoot = buildSemanticRootFallback({
    h1,
    intro,
    highlights,
    activeView: target.view,
  });

  if (/<div\s+id="root">\s*<\/div>/i.test(html)) {
    html = html.replace(/<div\s+id="root">\s*<\/div>/i, semanticRoot);
  }

  return { html, statusCode };
}
