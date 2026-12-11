import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function loadFirebaseConfig() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '../firebase-applet-config.json'),
    '/var/task/firebase-applet-config.json',
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (parsed && parsed.projectId) {
          return parsed;
        }
      }
    } catch {
      // try next candidate
    }
  }

  return {
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'lupanulla-elimu-hub-2026',
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || '(default)',
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '',
  };
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(timestampOrStr, fallback) {
  if (typeof timestampOrStr === 'number' && Number.isFinite(timestampOrStr) && timestampOrStr > 0) {
    return new Date(timestampOrStr).toISOString().slice(0, 10);
  }
  if (typeof timestampOrStr === 'string' && timestampOrStr.trim()) {
    const asNum = Number(timestampOrStr);
    if (Number.isFinite(asNum) && asNum > 1000000000) {
      return new Date(asNum).toISOString().slice(0, 10);
    }
    const parsed = Date.parse(timestampOrStr);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
  }
  return fallback;
}

function toEpochMs(timestampOrStr) {
  if (typeof timestampOrStr === 'number' && Number.isFinite(timestampOrStr)) {
    return timestampOrStr;
  }
  if (typeof timestampOrStr === 'string' && timestampOrStr.trim()) {
    const asNum = Number(timestampOrStr);
    if (Number.isFinite(asNum) && asNum > 0) return asNum;
    const parsed = Date.parse(timestampOrStr);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function parseFirestoreField(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  return undefined;
}

async function queryFirestorePublicCollection(fbConfig, collectionId, filterField, filterValue, maxDocs = 2000) {
  const projectId = fbConfig.projectId || 'lupanulla-elimu-hub-2026';
  const databaseId = fbConfig.firestoreDatabaseId || '(default)';
  const apiKey = fbConfig.apiKey || '';

  const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery${
    apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''
  }`;

  const structuredQuery = {
    from: [{ collectionId }],
    limit: maxDocs,
  };
  if (filterField && filterValue !== undefined) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: filterField },
        op: 'EQUAL',
        value: { stringValue: filterValue },
      },
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      return [];
    }
    const rows = await resp.json();
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => r && r.document && r.document.name)
      .map((r) => {
        const parts = String(r.document.name).split('/');
        const id = parts[parts.length - 1];
        const rawFields = r.document.fields || {};
        const parsed = {};
        for (const k of Object.keys(rawFields)) {
          parsed[k] = parseFirestoreField(rawFields[k]);
        }
        return { id, fields: parsed };
      });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function getNewestDate(items, fallback) {
  let latest = '';
  for (const item of items) {
    const candidate = toIsoDate(item.fields.updatedAt || item.fields.createdAt || item.fields.timestamp, '');
    if (candidate && candidate > latest) {
      latest = candidate;
    }
  }
  return latest || fallback;
}

async function buildDynamicSitemapXml(baseUrl, fbConfig) {
  const today = new Date().toISOString().slice(0, 10);
  const cleanBase = baseUrl.replace(/\/+$/, '');

  const [docs, news, siteContent, videos, resources, announcements] = await Promise.all([
    queryFirestorePublicCollection(fbConfig, 'documents', 'status', 'approved', 2000),
    queryFirestorePublicCollection(fbConfig, 'website_news', 'status', 'approved', 500),
    queryFirestorePublicCollection(fbConfig, 'site_content', 'status', 'published', 500),
    queryFirestorePublicCollection(fbConfig, 'videos', undefined, undefined, 500),
    queryFirestorePublicCollection(fbConfig, 'educational_resources', undefined, undefined, 500),
    queryFirestorePublicCollection(fbConfig, 'matangazo', undefined, undefined, 200),
  ]);

  const latestDocDate = getNewestDate(docs, today);
  const latestNewsDate = getNewestDate([...news, ...announcements], today);
  const latestContentDate = getNewestDate(siteContent, today);
  const latestVideoDate = getNewestDate(videos, today);
  const latestResourceDate = getNewestDate(resources, latestDocDate);
  const latestOverallDate =
    [latestDocDate, latestNewsDate, latestContentDate, latestVideoDate, latestResourceDate].sort().pop() || today;

  const staticRoutes = [
    { loc: `${cleanBase}/`, lastmod: latestOverallDate, changefreq: 'daily', priority: '1.0' },
    { loc: `${cleanBase}/?view=mitihani`, lastmod: latestDocDate, changefreq: 'daily', priority: '0.95' },
    { loc: `${cleanBase}/?view=library`, lastmod: latestDocDate, changefreq: 'daily', priority: '0.95' },
    { loc: `${cleanBase}/?view=resources`, lastmod: latestResourceDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${cleanBase}/?view=scholarships`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanBase}/?view=masomo`, lastmod: latestContentDate, changefreq: 'weekly', priority: '0.85' },
    { loc: `${cleanBase}/?view=mwalimu-hub`, lastmod: latestContentDate, changefreq: 'weekly', priority: '0.85' },
    { loc: `${cleanBase}/?view=matangazo`, lastmod: latestNewsDate, changefreq: 'daily', priority: '0.85' },
    { loc: `${cleanBase}/?view=results`, lastmod: today, changefreq: 'weekly', priority: '0.85' },
    { loc: `${cleanBase}/?view=selections`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
    { loc: `${cleanBase}/?view=kamusi`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
    { loc: `${cleanBase}/?view=videos`, lastmod: latestVideoDate, changefreq: 'weekly', priority: '0.75' },
    { loc: `${cleanBase}/?view=combinations`, lastmod: today, changefreq: 'monthly', priority: '0.75' },
    { loc: `${cleanBase}/?view=mikoa`, lastmod: today, changefreq: 'monthly', priority: '0.75' },
    { loc: `${cleanBase}/?view=calculator`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${cleanBase}/?view=timetable`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${cleanBase}/?view=fisimaji`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${cleanBase}/?view=ajira`, lastmod: today, changefreq: 'weekly', priority: '0.75' },
    { loc: `${cleanBase}/?view=about`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
    { loc: `${cleanBase}/contact`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
    { loc: `${cleanBase}/privacy-policy`, lastmod: today, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/dmca`, lastmod: today, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/terms`, lastmod: today, changefreq: 'monthly', priority: '0.5' },
    { loc: `${cleanBase}/?view=category-nursery`, lastmod: latestDocDate, changefreq: 'weekly', priority: '0.8' },
    { loc: `${cleanBase}/?view=category-primary`, lastmod: latestDocDate, changefreq: 'daily', priority: '0.85' },
    { loc: `${cleanBase}/?view=category-secondary`, lastmod: latestDocDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${cleanBase}/?view=category-advanced`, lastmod: latestDocDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${cleanBase}/?view=category-colleges`, lastmod: latestDocDate, changefreq: 'weekly', priority: '0.8' },
    { loc: `${cleanBase}/?view=category-universities`, lastmod: latestDocDate, changefreq: 'weekly', priority: '0.8' },
    { loc: `${cleanBase}/?view=category-technical`, lastmod: latestDocDate, changefreq: 'weekly', priority: '0.75' },
    { loc: `${cleanBase}/?view=category-professional`, lastmod: latestDocDate, changefreq: 'weekly', priority: '0.75' },
  ];

  const docEntries = docs
    .filter((d) => !d.fields.isHidden)
    .sort(
      (a, b) =>
        toEpochMs(b.fields.updatedAt || b.fields.createdAt) -
        toEpochMs(a.fields.updatedAt || a.fields.createdAt)
    )
    .map((d) => ({
      loc: `${cleanBase}/?view=reader&id=${encodeURIComponent(d.id)}`,
      lastmod: toIsoDate(d.fields.updatedAt || d.fields.createdAt, today),
      changefreq: 'weekly',
      priority: '0.8',
    }));

  const seenLocs = new Set();
  const allEntries = [...staticRoutes, ...docEntries].filter((entry) => {
    if (seenLocs.has(entry.loc)) return false;
    seenLocs.add(entry.loc);
    return true;
  });

  const urlBlocks = allEntries
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlBlocks}\n</urlset>\n`;
}

export default async function handler(req, res) {
  const rawHost =
    (req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim().toLowerCase();
  const baseUrl =
    process.env.CANONICAL_SITE_URL ||
    (rawHost.includes('lupanulla.co.tz') ? `https://${rawHost}` : 'https://www.lupanulla.co.tz');

  try {
    const fbConfig = loadFirebaseConfig();
    const xml = await buildDynamicSitemapXml(baseUrl, fbConfig);

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.setHeader('CDN-Cache-Control', 'max-age=0, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control', 'max-age=0, must-revalidate');
    return res.status(200).send(xml);
  } catch {
    const today = new Date().toISOString().slice(0, 10);
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const fallbackXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${escapeXml(cleanBase + '/')}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    return res.status(200).send(fallbackXml);
  }
}
