import fs from 'node:fs';
import path from 'node:path';
import { SEO_ROUTES, CANONICAL_ORIGIN } from '../src/utils/seoRoutes';
import { injectSeoIntoHtml } from '../src/utils/serverSeoHtml';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const INDEX_PATH = path.join(DIST_DIR, 'index.html');

// Skip private/hidden/dynamic routes so only public static landing routes are prerendered.
const SKIP_VIEWS = new Set(['reader', 'not-found', 'fisimaji']);

async function main() {
  if (!fs.existsSync(INDEX_PATH)) {
    throw new Error(`Missing build output: ${INDEX_PATH}`);
  }

  const baseHtml = fs.readFileSync(INDEX_PATH, 'utf-8');
  const fbConfig = { projectId: '', apiKey: '' };

  let count = 0;

  for (const [view, meta] of Object.entries(SEO_ROUTES)) {
    if (SKIP_VIEWS.has(view) || meta.noindex) continue;
    const routePath = meta.path || '/';
    if (!routePath.startsWith('/')) continue;

    const { html } = await injectSeoIntoHtml(baseHtml, routePath, fbConfig, CANONICAL_ORIGIN);

    if (routePath === '/') {
      fs.writeFileSync(INDEX_PATH, html, 'utf-8');
      count += 1;
      continue;
    }

    const cleanSubPath = routePath.replace(/^\/+|\/+$/g, '');
    if (!cleanSubPath || cleanSubPath.includes('..')) continue;

    const outDir = path.join(DIST_DIR, cleanSubPath);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf-8');
    count += 1;
  }

  console.log(`Prerendered SEO HTML for ${count} routes into dist/`);
}

main().catch((err) => {
  console.error('SEO prerender failed:', err);
  process.exit(1);
});
