import fs from 'fs';
import path from 'path';
import assert from 'assert';

const rootDir = process.cwd();
const siteDir = path.join(rootDir, '_site');

function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkHtml(full));
    } else if (entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

console.log('=== Sprint 47 Verification Suite ===');

// 1. Verify all _site/**/*.html canonicals, og:url, twitter:url use https://www.lumilore.ca
const htmlFiles = walkHtml(siteDir).filter((f) => !f.endsWith('google98dbdcc435af4f77.html') && !f.endsWith(path.join('dashboard', 'index.html')));
assert(htmlFiles.length >= 15, `Expected >= 15 HTML routes in _site, found ${htmlFiles.length}`);

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const rel = path.relative(siteDir, file);
  assert(
    /<link rel="canonical" href="https:\/\/www\.lumilore\.ca\//.test(html),
    `Missing www canonical in ${rel}`
  );
  assert(
    !/<link rel="canonical" href="https:\/\/lumilore\.ca/.test(html),
    `Found non-www canonical in ${rel}`
  );
  assert(
    /<meta property="og:url" content="https:\/\/www\.lumilore\.ca\//.test(html),
    `Missing www og:url in ${rel}`
  );
  assert(
    /<meta name="twitter:url" content="https:\/\/www\.lumilore\.ca\//.test(html),
    `Missing www twitter:url in ${rel}`
  );
}
console.log(`PASS: All ${htmlFiles.length} compiled HTML routes use https://www.lumilore.ca canonical, og:url, and twitter:url.`);

// 2. Verify 0 leaked _site/public/*.html files
const publicSiteDir = path.join(siteDir, 'public');
if (fs.existsSync(publicSiteDir)) {
  const leakedHtml = fs.readdirSync(publicSiteDir).filter((f) => f.endsWith('.html'));
  assert.strictEqual(leakedHtml.length, 0, `Found leaked HTML in _site/public: ${leakedHtml.join(', ')}`);
}
console.log('PASS: Zero leaked HTML files in _site/public/.');

// 3. Verify /favicon.png at root of _site
assert(fs.existsSync(path.join(siteDir, 'favicon.png')), 'Missing _site/favicon.png');
assert(fs.existsSync(path.join(siteDir, 'favicon.svg')), 'Missing _site/favicon.svg');
console.log('PASS: _site/favicon.png and _site/favicon.svg present at root.');

// 4. Verify sitemap.xml and robots.txt
const sitemap = fs.readFileSync(path.join(siteDir, 'sitemap.xml'), 'utf8');
assert(sitemap.includes('https://www.lumilore.ca/'), 'sitemap.xml missing www URLs');
assert(!sitemap.includes('https://lumilore.ca/'), 'sitemap.xml still contains non-www URLs');
console.log('PASS: sitemap.xml 100% www-aligned.');

const robots = fs.readFileSync(path.join(siteDir, 'robots.txt'), 'utf8');
assert(robots.includes('Sitemap: https://www.lumilore.ca/sitemap.xml'), 'robots.txt missing www Sitemap');
for (const param of ['/*?service=', '/*?lens=', '/*?tier=', '/*?calc_revenue=']) {
  assert(robots.includes(`Disallow: ${param}`), `robots.txt missing Disallow: ${param}`);
}
console.log('PASS: robots.txt has www Sitemap and parameterized query crawl guards.');

// 5. Verify non-blocking Google Fonts in compiled index.html
const indexHtml = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
assert(indexHtml.includes('media="print" onload="this.media=\'all\'"'), 'index.html Google Fonts stylesheet is still render-blocking');
console.log('PASS: index.html loads Google Fonts asynchronously without render-blocking.');

// 6. Verify amplify.yml customHeaders
const amplifyYml = fs.readFileSync(path.join(rootDir, 'amplify.yml'), 'utf8');
assert(amplifyYml.includes('customHeaders:'), 'amplify.yml missing customHeaders');
assert(amplifyYml.includes('public, max-age=31536000, immutable'), 'amplify.yml missing immutable asset cache header');
assert(amplifyYml.includes('public, max-age=0, must-revalidate'), 'amplify.yml missing HTML must-revalidate header');
console.log('PASS: amplify.yml configures long-term immutable asset caching and instant HTML revalidation.');

// 7. Verify token-optimization.md rule
assert(fs.existsSync(path.join(rootDir, '.agent', 'rules', 'token-optimization.md')), 'Missing .agent/rules/token-optimization.md');
console.log('PASS: .agent/rules/token-optimization.md present.');

console.log('=== ALL SPRINT 47 CHECKS PASSED ===');
