import fs from 'fs';
import path from 'path';

console.log('--- RUNNING SPRINT 3 MICRO-STEP 4.1 COMPREHENSIVE LINK AUDIT ---');

const siteDir = path.resolve('_site');
if (!fs.existsSync(siteDir)) {
  console.error('[FAIL] _site directory does not exist! Run npm run build first.');
  process.exit(1);
}

// 1. Discover all HTML files in _site
function getAllHtmlFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      getAllHtmlFiles(filePath, fileList);
    } else if (file.endsWith('.html')) {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const htmlFiles = getAllHtmlFiles(siteDir);
console.log(`Found ${htmlFiles.length} compiled HTML files in _site/`);

let totalLinksChecked = 0;
let brokenLinks = 0;
let internalLinksCount = 0;
let externalLinksCount = 0;

const validServices = new Set([
  'autonomous-booking',
  'voice-dispatch',
  'geo-engine',
  'web-modernization',
  'content-engine',
  'custom-enterprise',
  // Sprint 13 Enterprise Catalog offerings
  'lead-radar',
  'ai-security',
  'ai-brain',
  'omnichannel-helpdesk',
  'video-reels',
  'ai-finops',
  // Supported legacy campaign aliases
  'roadmap',
  'cloud_audit',
  'field_audit',
  'poc_sprint',
  'audit'
]);

const hrefRegex = /href=["']([^"']+)["']/g;

for (const htmlFile of htmlFiles) {
  const relPath = path.relative(siteDir, htmlFile).replace(/\\/g, '/');
  let content = fs.readFileSync(htmlFile, 'utf8');

  // Strip <script>...</script> and <style>...</style> blocks to avoid checking JS template literals
  content = content.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  content = content.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');

  let match;
  while ((match = hrefRegex.exec(content)) !== null) {
    const rawHref = match[1].trim();
    totalLinksChecked++;

    // Ignore javascript:, mailto:, tel:, data:, or pure hash anchors on the same page
    if (
      rawHref.startsWith('javascript:') ||
      rawHref.startsWith('mailto:') ||
      rawHref.startsWith('tel:') ||
      rawHref.startsWith('data:') ||
      rawHref.startsWith('#') ||
      rawHref === ''
    ) {
      continue;
    }

    // External links
    if (rawHref.startsWith('http://') || rawHref.startsWith('https://')) {
      externalLinksCount++;
      // If external link points to lumilore.ca domain, check if internal route matches
      if (rawHref.startsWith('https://lumilore.ca') || rawHref.startsWith('https://www.lumilore.ca')) {
        const urlObj = new URL(rawHref);
        const internalPath = urlObj.pathname;
        checkInternalTarget(internalPath, rawHref, relPath);
      }
      continue;
    }

    // Internal links
    internalLinksCount++;
    const [pathPart, queryOrHash] = rawHref.split(/[?#]/);
    checkInternalTarget(pathPart, rawHref, relPath);

    // If link points to /contact/?service=..., validate service parameter
    if (pathPart.includes('/contact') && rawHref.includes('service=')) {
      const urlParams = new URLSearchParams(rawHref.split('?')[1]?.split('#')[0] || '');
      const svc = urlParams.get('service');
      if (svc && !validServices.has(svc)) {
        console.warn(`[WARN] In ${relPath}: /contact link has unknown service slug "${svc}": ${rawHref}`);
      }
    }
  }
}

function checkInternalTarget(targetPath, fullHref, sourceFile) {
  let normalized = targetPath;
  if (!normalized.startsWith('/')) {
    // Relative link
    const sourceDir = path.dirname(sourceFile);
    normalized = path.join('/', sourceDir, normalized).replace(/\\/g, '/');
  }

  // Handle root /
  let targetFile;
  if (normalized === '/' || normalized === '') {
    targetFile = path.join(siteDir, 'index.html');
  } else if (normalized.endsWith('/')) {
    targetFile = path.join(siteDir, normalized, 'index.html');
  } else if (path.extname(normalized) !== '') {
    targetFile = path.join(siteDir, normalized);
  } else {
    // Could be without trailing slash, e.g. /contact -> check _site/contact/index.html or _site/contact.html
    const asDir = path.join(siteDir, normalized, 'index.html');
    const asFile = path.join(siteDir, `${normalized}.html`);
    targetFile = fs.existsSync(asDir) ? asDir : asFile;
  }

  if (!fs.existsSync(targetFile)) {
    console.error(`[FAIL] Broken internal link in ${sourceFile}: "${fullHref}" -> resolved to non-existent: ${targetFile}`);
    brokenLinks++;
  }
}

// 2. Validate Sitemap.xml routes
const sitemapPath = path.join(siteDir, 'sitemap.xml');
let sitemapValid = false;
if (fs.existsSync(sitemapPath)) {
  const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');
  const locRegex = /<loc>(https:\/\/(?:www\.)?lumilore\.ca)([^<]*)<\/loc>/g;
  let locMatch;
  let sitemapRoutes = 0;
  let sitemapBroken = 0;
  while ((locMatch = locRegex.exec(sitemapContent)) !== null) {
    sitemapRoutes++;
    const sitemapPathname = locMatch[2] || '/';
    const targetFile = sitemapPathname === '/'
      ? path.join(siteDir, 'index.html')
      : path.join(siteDir, sitemapPathname, 'index.html');
    if (!fs.existsSync(targetFile)) {
      console.error(`[FAIL] Sitemap references non-existent page: ${sitemapPathname} -> ${targetFile}`);
      sitemapBroken++;
    }
  }
  if (sitemapBroken === 0 && sitemapRoutes > 0) {
    console.log(`[PASS] sitemap.xml verified: all ${sitemapRoutes} URLs resolve to physical compiled pages.`);
    sitemapValid = true;
  } else {
    console.error(`[FAIL] sitemap.xml has ${sitemapBroken} broken routes.`);
  }
} else {
  console.error('[FAIL] sitemap.xml is missing in _site!');
}

console.log('\n--- LINK AUDIT SUMMARY ---');
console.log(`Total HTML pages inspected: ${htmlFiles.length}`);
console.log(`Total links analyzed: ${totalLinksChecked}`);
console.log(`Internal links: ${internalLinksCount}`);
console.log(`External links: ${externalLinksCount}`);
console.log(`Broken internal links: ${brokenLinks}`);

if (brokenLinks === 0 && sitemapValid) {
  console.log('[SUCCESS] All internal links and sitemap entries 100% resolve cleanly.');
} else {
  console.error('[FAILED] Link audit detected errors.');
  process.exit(1);
}
