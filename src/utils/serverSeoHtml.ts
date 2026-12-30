import {
  CANONICAL_ORIGIN,
  PUBLIC_SITEMAP_VIEWS,
  SEO_ROUTES,
  getCanonicalUrl,
  getViewHref,
  resolveRouteFromLocation,
} from './seoRoutes';
import {
  NECTA_2026_GUIDES,
  NECTA_2026_GUIDE_LIST,
  NECTA_RESULTS_HUB_FAQS,
  type Necta2026Guide,
} from '../data/necta2026Guides';
import { FTNA_2026_TOP_50, FTNA_2026_ANALYSIS_META } from '../data/ftna2026Top50';

const GUIDE_BY_VIEW: Record<string, Necta2026Guide> = {
  'matokeo-kidato-cha-pili-2026': NECTA_2026_GUIDES.ftna,
  'matokeo-darasa-la-nne-2026': NECTA_2026_GUIDES.sfna,
  'matokeo-kidato-cha-nne-2026': NECTA_2026_GUIDES.csee,
};

export interface ServerSeoFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

interface CachedDocSeo {
  title: string;
  seoTitle?: string;
  excerpt: string;
  subject?: string;
  educationLevel?: string;
  classLevel?: string;
  examinationType?: string;
  resourceType?: string;
  year?: number;
  tags?: string[];
  learningInstructions?: string;
  sourceName?: string;
  sourceUrl?: string;
  copyrightAttribution?: string;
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
  if ('arrayValue' in val && Array.isArray(val.arrayValue?.values)) {
    return val.arrayValue.values
      .map((item: any) => parseFirestoreField(item))
      .filter((v: any) => v !== undefined);
  }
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
      parseFirestoreField(fields.metaDescription) ||
        parseFirestoreField(fields.documentExcerpt) ||
        parseFirestoreField(fields.description) ||
        ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);

    const seoTitle = parseFirestoreField(fields.seoTitle);
    const subject = parseFirestoreField(fields.subject);
    const educationLevel = parseFirestoreField(fields.educationLevel);
    const classLevel = parseFirestoreField(fields.classLevel) || parseFirestoreField(fields.classOrForm);
    const examinationType = parseFirestoreField(fields.examinationType);
    const resourceType = parseFirestoreField(fields.resourceType);
    const year = parseFirestoreField(fields.year);
    const tags = parseFirestoreField(fields.tags);
    const learningInstructions = parseFirestoreField(fields.learningInstructions);
    const sourceName = parseFirestoreField(fields.sourceName);
    const sourceUrl = parseFirestoreField(fields.sourceUrl);
    const copyrightAttribution = parseFirestoreField(fields.copyrightAttribution);

    const entry: CachedDocSeo = {
      title,
      seoTitle: typeof seoTitle === 'string' && seoTitle.trim() ? seoTitle.trim() : undefined,
      excerpt: rawExcerpt,
      subject: typeof subject === 'string' ? subject : undefined,
      educationLevel: typeof educationLevel === 'string' ? educationLevel : undefined,
      classLevel: typeof classLevel === 'string' ? classLevel : undefined,
      examinationType: typeof examinationType === 'string' ? examinationType : undefined,
      resourceType: typeof resourceType === 'string' ? resourceType : undefined,
      year: typeof year === 'number' && Number.isFinite(year) ? year : undefined,
      tags: Array.isArray(tags) ? tags.map((t) => String(t)).filter(Boolean).slice(0, 30) : undefined,
      learningInstructions: typeof learningInstructions === 'string' ? learningInstructions : undefined,
      sourceName: typeof sourceName === 'string' ? sourceName : undefined,
      sourceUrl: typeof sourceUrl === 'string' ? sourceUrl : undefined,
      copyrightAttribution: typeof copyrightAttribution === 'string' ? copyrightAttribution : undefined,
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
  docExtraHtml?: string;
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

  const guide = GUIDE_BY_VIEW[params.activeView];
  let extraSectionsHtml = '';

  if (guide) {
    const stepsHtml = guide.steps
      .map((step) => `<li>${escapeHtml(step)}</li>`)
      .join('\n          ');
    const faqsHtml = guide.faqs
      .map(
        (faq) =>
          `<div style="margin-bottom:12px;"><h3 style="font-size:15px;font-weight:700;margin:0 0 4px 0;">${escapeHtml(
            faq.question
          )}</h3><p style="margin:0;color:#334155;">${escapeHtml(faq.answer)}</p></div>`
      )
      .join('\n          ');
    extraSectionsHtml = `
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;font-weight:700;color:#0F3D75;margin:0 0 8px 0;">${escapeHtml(guide.stepsTitle)}</h2>
          <ol style="padding-left:20px;margin:0 0 12px 0;">
            ${stepsHtml}
          </ol>
          <p><a href="${escapeHtml(guide.officialUrl)}" rel="noopener noreferrer">${escapeHtml(guide.officialPortalLabel)}</a> · <a href="${escapeHtml(guide.officialHomeUrl)}" rel="noopener noreferrer">www.necta.go.tz</a></p>
        </section>
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;font-weight:700;color:#0F3D75;margin:0 0 8px 0;">Maswali Yanayoulizwa Mara kwa Mara (FAQ)</h2>
          ${faqsHtml}
        </section>`;
  } else if (params.activeView === 'results') {
    const guideLinksHtml = NECTA_2026_GUIDE_LIST.map(
      (g) => `<li><a href="${escapeHtml(g.path)}">${escapeHtml(g.h1)}</a></li>`
    ).join('\n          ');
    const faqsHtml = NECTA_RESULTS_HUB_FAQS.map(
      (faq) =>
        `<div style="margin-bottom:12px;"><h3 style="font-size:15px;font-weight:700;margin:0 0 4px 0;">${escapeHtml(
          faq.question
        )}</h3><p style="margin:0;color:#334155;">${escapeHtml(faq.answer)}</p></div>`
    ).join('\n          ');
    extraSectionsHtml = `
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;font-weight:700;color:#0F3D75;margin:0 0 8px 0;">Mwongozo wa Matokeo ya NECTA 2026</h2>
          <ul>
            ${guideLinksHtml}
          </ul>
          <p>Tovuti rasmi za NECTA: <a href="https://matokeo.necta.go.tz/" rel="noopener noreferrer">matokeo.necta.go.tz</a> na <a href="https://www.necta.go.tz/" rel="noopener noreferrer">www.necta.go.tz</a></p>
        </section>
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;font-weight:700;color:#0F3D75;margin:0 0 8px 0;">Maswali Yanayoulizwa Mara kwa Mara (FAQ)</h2>
          ${faqsHtml}
        </section>`;
  } else if (params.activeView === 'matangazo') {
    const top10Rows = FTNA_2026_TOP_50.slice(0, 10)
      .map(
        (s) =>
          `<tr><td style="padding:6px 8px;border:1px solid #cbd5e1;">${s.pos}</td><td style="padding:6px 8px;border:1px solid #cbd5e1;"><a href="${escapeHtml(
            s.url
          )}" rel="noopener noreferrer">${escapeHtml(s.name)}</a></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(
            s.code
          )}</td><td style="padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(
            s.region
          )}</td><td style="padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(s.gpa)}</td></tr>`
      )
      .join('\n            ');
    extraSectionsHtml = `
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;font-weight:700;color:#0F3D75;margin:0 0 8px 0;">${escapeHtml(
            FTNA_2026_ANALYSIS_META.title
          )}</h2>
          <p>Top 10 Bora Kitaifa (NECTA FTNA 2026) — Jumla ya watahiniwa Top 50: ${FTNA_2026_ANALYSIS_META.totalCandidates}, Division I: ${FTNA_2026_ANALYSIS_META.totalDiv1} (${FTNA_2026_ANALYSIS_META.div1Percent}).</p>
          <table style="border-collapse:collapse;width:100%;font-size:14px;">
            <thead><tr><th style="padding:6px 8px;border:1px solid #cbd5e1;text-align:left;">#</th><th style="padding:6px 8px;border:1px solid #cbd5e1;text-align:left;">Shule</th><th style="padding:6px 8px;border:1px solid #cbd5e1;text-align:left;">Namba</th><th style="padding:6px 8px;border:1px solid #cbd5e1;text-align:left;">Mkoa</th><th style="padding:6px 8px;border:1px solid #cbd5e1;text-align:left;">GPA</th></tr></thead>
            <tbody>
            ${top10Rows}
            </tbody>
          </table>
        </section>`;
  }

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
          ${params.docExtraHtml || ''}
          ${extraSectionsHtml}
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
  docSeo?: CachedDocSeo | null;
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

  const nectaGuide = GUIDE_BY_VIEW[params.view];
  if (nectaGuide) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: nectaGuide.stepsTitle,
      description: params.description,
      step: nectaGuide.steps.map((text, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        text,
      })),
    });
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: nectaGuide.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  } else if (params.view === 'results') {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Matokeo ya NECTA 2026 Tanzania',
      itemListElement: NECTA_2026_GUIDE_LIST.map((g, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: g.h1,
        url: `${cleanBase}${g.path}`,
      })),
    });
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: NECTA_RESULTS_HUB_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  } else if (params.view === 'portal' || params.view === 'mitihani' || params.view === 'selections' || params.view === 'combinations') {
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
            text: 'Visit the Results and Selections pages on Lupanulla Elimu Hub for direct verified links to matokeo.necta.go.tz, www.necta.go.tz, PO-RALG TAMISEMI Selform selections, TCU, NACTVET, and HESLB portals.',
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

  if (params.view === 'reader' && params.docSeo) {
    const d = params.docSeo;
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: d.title,
      description: params.description,
      url: params.canonicalUrl,
      inLanguage: ['sw', 'en'],
      learningResourceType: d.resourceType || 'Past Examination Paper',
      educationalLevel: d.educationLevel || d.classLevel || undefined,
      teaches: d.subject || undefined,
      keywords: d.tags && d.tags.length > 0 ? d.tags.join(', ') : undefined,
      isBasedOn: d.sourceUrl || undefined,
      creditText: d.sourceName || d.copyrightAttribution || 'Lupanulla Elimu Hub',
      copyrightNotice: d.copyrightAttribution || undefined,
      provider: {
        '@type': 'EducationalOrganization',
        name: 'Lupanulla Elimu Hub',
        url: `${cleanBase}/`,
      },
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

  let loadedDocSeo: CachedDocSeo | null = null;
  let keywordsMeta: string | null = null;
  let docExtraHtml = '';

  if (target.view === 'reader' && target.documentId) {
    const docSeo = await fetchPublicDocumentSeo(target.documentId, fbConfig);
    loadedDocSeo = docSeo;
    if (docSeo) {
      title = docSeo.seoTitle
        ? (docSeo.seoTitle.includes('Lupanulla') ? docSeo.seoTitle : `${docSeo.seoTitle} | Lupanulla Elimu Hub`)
        : `${docSeo.title} | Lupanulla Elimu Hub`;
      description =
        docSeo.excerpt ||
        `Soma na upakue ${docSeo.title} bure kwenye maktaba ya kidijitali ya Lupanulla Elimu Hub Tanzania.`;
      h1 = docSeo.title;
      intro = description;
      highlights = [
        docSeo.educationLevel,
        docSeo.classLevel,
        docSeo.subject,
        docSeo.examinationType,
        docSeo.year ? String(docSeo.year) : undefined,
      ].filter(Boolean) as string[];
      if (docSeo.tags && docSeo.tags.length > 0) {
        keywordsMeta = docSeo.tags.join(', ');
      }
      const extraParts: string[] = [];
      if (docSeo.learningInstructions) {
        extraParts.push(
          `<section style="margin-top:16px;"><h2 style="font-size:17px;font-weight:700;color:#0F3D75;margin:0 0 6px 0;">Maelekezo ya Kujifunzia</h2><p style="margin:0;color:#334155;">${escapeHtml(docSeo.learningInstructions)}</p></section>`
        );
      }
      if (docSeo.copyrightAttribution || docSeo.sourceName) {
        const creditText = docSeo.copyrightAttribution || `Chanzo Halisi: ${docSeo.sourceName}`;
        const sourceLink = docSeo.sourceUrl
          ? ` <a href="${escapeHtml(docSeo.sourceUrl)}" rel="noopener noreferrer nofollow">${escapeHtml(docSeo.sourceName || docSeo.sourceUrl)}</a>`
          : '';
        extraParts.push(
          `<section style="margin-top:16px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;"><h2 style="font-size:14px;font-weight:700;color:#0F3D75;margin:0 0 4px 0;">Hakimiliki na Chanzo</h2><p style="margin:0;font-size:13px;color:#475569;">${escapeHtml(creditText)}${sourceLink}</p></section>`
        );
      }
      docExtraHtml = extraParts.join('\n          ');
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

  if (keywordsMeta) {
    html = replaceMetaOrLink(
      html,
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="keywords" content="${escapeHtml(keywordsMeta)}" />`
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
      docSeo: loadedDocSeo,
    });
    const ldScript = `<script type="application/ld+json" data-seo-ld="route">${routeLd}</script>`;
    html = html.replace('</head>', `    ${ldScript}\n  </head>`);
  }

  const semanticRoot = buildSemanticRootFallback({
    h1,
    intro,
    highlights,
    activeView: target.view,
    docExtraHtml,
  });

  if (/<div\s+id="root">\s*<\/div>/i.test(html)) {
    html = html.replace(/<div\s+id="root">\s*<\/div>/i, semanticRoot);
  }

  return { html, statusCode };
}
