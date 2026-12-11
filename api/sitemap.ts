import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { generateDynamicSitemapXml, SitemapFirebaseConfig } from '../src/utils/sitemapXml';

function loadFirebaseConfig(): SitemapFirebaseConfig {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '../firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      }
    } catch {
      // try next
    }
  }
  try {
    const req = createRequire(import.meta.url);
    return req('../firebase-applet-config.json');
  } catch {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID,
      firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || '(default)',
      apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY,
    };
  }
}

export default async function handler(req: any, res: any) {
  try {
    const rawHost =
      (req?.headers?.['x-forwarded-host'] as string) ||
      (req?.headers?.host as string) ||
      '';
    const host = rawHost.split(',')[0].trim().toLowerCase();
    const baseUrl =
      process.env.CANONICAL_SITE_URL ||
      (host.includes('lupanulla.co.tz') ? `https://${host}` : 'https://www.lupanulla.co.tz');

    const fbConfig = loadFirebaseConfig();
    const xml = await generateDynamicSitemapXml(baseUrl, fbConfig);

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    return res.status(200).send(xml);
  } catch (err) {
    console.error('Vercel dynamic sitemap error:', err);
    return res.status(500).send('Unable to generate sitemap.xml');
  }
}
