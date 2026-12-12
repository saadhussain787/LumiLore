#!/usr/bin/env node
/**
 * SiteCrawler — Multi-Page Discovery & Content Extraction Engine
 *
 * Discovers every route from:
 *   1. Local `_site/sitemap.xml` (or `_site` HTML walk) for fast pre-deploy audits
 *   2. Live `<origin>/sitemap.xml` (with bounded same-origin BFS fallback)
 *
 * Extracts clean main-body copy, heading tree, CTAs, forms, and SEO metadata
 * for downstream multi-agent analysis.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../..');

export class SiteCrawler {
  /**
   * @param {Object} [options]
   */
  constructor(options = {}) {
    this.siteDir = options.siteDir || path.join(rootDir, '_site');
    this.maxPages = options.maxPages || 50;
    this.concurrency = options.concurrency || 4;
    this.timeoutMs = options.timeoutMs || 8000;
    this.userAgent = options.userAgent || 'Mozilla/5.0 (compatible; LumiLore-SiteCrawler/1.0; +https://www.lumilore.ca)';
  }

  /**
   * Parse <loc> URLs from a sitemap.xml string
   * @param {string} xml
   * @returns {string[]}
   */
  parseSitemapUrls(xml = '') {
    const locs = [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => m[1].trim());
    return [...new Set(locs)];
  }

  /**
   * Map a canonical URL route (e.g. https://www.lumilore.ca/products/geo-engine/)
   * to a compiled file inside `_site/`.
   * @param {string} routeUrl
   * @returns {string|null}
   */
  resolveLocalFile(routeUrl) {
    let pathname = routeUrl;
    try {
      if (/^https?:\/\//i.test(routeUrl)) {
        pathname = new URL(routeUrl).pathname;
      }
    } catch {
      return null;
    }

    const cleanPath = pathname.replace(/^\/+|\/+$/g, '');
    const candidates = cleanPath === ''
      ? [path.join(this.siteDir, 'index.html')]
      : [
          path.join(this.siteDir, cleanPath, 'index.html'),
          path.join(this.siteDir, `${cleanPath}.html`),
          path.join(this.siteDir, cleanPath)
        ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile() && candidate.endsWith('.html')) {
        return candidate;
      }
    }
    return null;
  }

  /**
   * Walk `_site/` for all compiled HTML files (fallback if sitemap.xml is absent)
   * @param {string} dir
   * @param {string[]} list
   * @returns {string[]}
   */
  walkLocalHtmlFiles(dir = this.siteDir, list = []) {
    if (!fs.existsSync(dir)) return list;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) {
        this.walkLocalHtmlFiles(full, list);
      } else if (entry.endsWith('.html') && !entry.startsWith('google')) {
        list.push(full);
      }
    }
    return list;
  }

  /**
   * Extract clean, structured content and DOM signals from an HTML page
   * @param {string} html
   * @param {string} pageUrl
   * @returns {Object}
   */
  extractPageContent(html = '', pageUrl = '') {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

    const metaDescMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
    const metaDescription = metaDescMatch ? metaDescMatch[1].trim() : '';

    const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
    const canonical = canonicalMatch ? canonicalMatch[1].trim() : '';

    const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);

    // Extract headings H1-H3
    const headings = [...html.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => ({
      level: m[1].toUpperCase(),
      text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    })).filter(h => h.text.length > 0);

    const h1s = headings.filter(h => h.level === 'H1').map(h => h.text);

    // Extract CTAs from main body (excluding global header/nav/footer chrome)
    const contentForCtas = html
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

    const ctas = [...contentForCtas.matchAll(/<(?:a|button)\b([^>]*)>([\s\S]*?)<\/(?:a|button)>/gi)]
      .map(m => {
        const attrs = m[1];
        const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
        const isCtaStyled = /btn|cta|button|bg-cyan|bg-amber|bg-slate-900|contact|tel:/i.test(attrs);
        return { text, href: hrefMatch ? hrefMatch[1] : null, isCtaStyled };
      })
      .filter(c => c.text.length > 1 && c.text.length < 80 && (c.isCtaStyled || /book|audit|call|get started|schedule|contact/i.test(c.text)))
      .slice(0, 15);

    // Extract internal links
    const internalLinks = [...html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)]
      .map(m => m[1].trim())
      .filter(href => href.startsWith('/') || (pageUrl && href.startsWith(pageUrl.split('/').slice(0, 3).join('/'))));

    // Forms & inputs
    const forms = [...html.matchAll(/<form[\s\S]*?<\/form>/gi)];
    let inputsCount = 0;
    forms.forEach(f => {
      inputsCount += (f[0].match(/<input|<textarea|<select/gi) || []).length;
    });

    // Images missing alt
    const imgs = [...html.matchAll(/<img\b([^>]*)>/gi)];
    const imagesMissingAlt = imgs.filter(m => !/\balt=["'][^"']+["']/i.test(m[1])).length;

    // Schema.org JSON-LD types
    const schemas = [];
    for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const parsed = JSON.parse(m[1]);
        if (parsed['@type']) schemas.push(parsed['@type']);
        if (Array.isArray(parsed['@graph'])) {
          parsed['@graph'].forEach(g => { if (g['@type']) schemas.push(g['@type']); });
        }
      } catch {
        // Ignore malformed JSON-LD
      }
    }

    // Strip boilerplate chrome for clean LLM body text
    const bodyMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    let bodyHtml = bodyMatch ? bodyMatch[1] : html;
    bodyHtml = bodyHtml
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

    const cleanText = bodyHtml
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim();

    const words = cleanText ? cleanText.split(/\s+/) : [];

    return {
      title,
      metaDescription,
      canonical,
      hasViewport,
      h1s,
      headings: headings.slice(0, 25),
      wordCount: words.length,
      cleanText: cleanText.slice(0, 6000),
      ctas,
      internalLinkCount: internalLinks.length,
      internalLinks: [...new Set(internalLinks)].slice(0, 40),
      formsCount: forms.length,
      inputsCount,
      imagesCount: imgs.length,
      imagesMissingAlt,
      schemas: [...new Set(schemas)]
    };
  }

  /**
   * Crawl local `_site/` build using `_site/sitemap.xml`
   * @returns {Promise<{ mode: string, baseUrl: string, pages: Array }>}
   */
  async crawlLocal() {
    const sitemapPath = path.join(this.siteDir, 'sitemap.xml');
    let targets = [];

    if (fs.existsSync(sitemapPath)) {
      const xml = fs.readFileSync(sitemapPath, 'utf8');
      const urls = this.parseSitemapUrls(xml);
      for (const url of urls.slice(0, this.maxPages)) {
        const filePath = this.resolveLocalFile(url);
        if (filePath) {
          targets.push({ url, route: new URL(url).pathname, filePath });
        }
      }
    }

    if (targets.length === 0) {
      const files = this.walkLocalHtmlFiles().slice(0, this.maxPages);
      targets = files.map(filePath => {
        const rel = '/' + path.relative(this.siteDir, filePath).replace(/\\/g, '/').replace(/index\.html$/, '');
        return { url: `https://www.lumilore.ca${rel}`, route: rel, filePath };
      });
    }

    const pages = targets.map(t => {
      const start = Date.now();
      const html = fs.readFileSync(t.filePath, 'utf8');
      const ttfbMs = Date.now() - start;
      return {
        url: t.url,
        route: t.route,
        filePath: t.filePath,
        status: 200,
        ttfbMs,
        source: 'LOCAL_BUILD',
        html,
        extracted: this.extractPageContent(html, t.url)
      };
    });

    return {
      mode: 'local',
      baseUrl: 'https://www.lumilore.ca',
      pages
    };
  }

  /**
   * Fetch a single URL safely with timeout
   * @param {string} url
   */
  async fetchPage(url) {
    const start = Date.now();
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': this.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(this.timeoutMs)
      });
      const ttfbMs = Date.now() - start;
      const html = await res.text();
      return { ok: res.ok, status: res.status, ttfbMs, html, finalUrl: res.url || url };
    } catch (err) {
      return { ok: false, status: 0, ttfbMs: Date.now() - start, html: '', error: err.message, finalUrl: url };
    }
  }

  /**
   * Crawl a live website via `/sitemap.xml` or bounded same-origin BFS
   * @param {string} targetUrl
   * @returns {Promise<{ mode: string, baseUrl: string, pages: Array }>}
   */
  async crawlLive(targetUrl) {
    const normalized = /^https?:\/\//i.test(targetUrl) ? targetUrl : `https://${targetUrl}`;
    const origin = new URL(normalized).origin;
    let urls = [];

    // 1. Try sitemap.xml first
    const sitemapRes = await this.fetchPage(`${origin}/sitemap.xml`);
    if (sitemapRes.ok && sitemapRes.html.includes('<loc>')) {
      urls = this.parseSitemapUrls(sitemapRes.html)
        .filter(u => {
          try { return new URL(u).origin === origin; } catch { return false; }
        })
        .slice(0, this.maxPages);
    }

    // 2. Fallback to bounded BFS if no sitemap URLs found
    if (urls.length === 0) {
      const visited = new Set();
      const queue = [normalized];
      const pages = [];

      while (queue.length > 0 && pages.length < this.maxPages) {
        const current = queue.shift();
        if (visited.has(current)) continue;
        visited.add(current);

        const res = await this.fetchPage(current);
        const extracted = res.html ? this.extractPageContent(res.html, current) : null;
        pages.push({
          url: current,
          route: new URL(current).pathname,
          status: res.status,
          ttfbMs: res.ttfbMs,
          source: 'LIVE_HTTP',
          error: res.error || null,
          html: res.html,
          extracted
        });

        if (extracted?.internalLinks) {
          for (const link of extracted.internalLinks) {
            try {
              const abs = new URL(link, origin).href.split('#')[0];
              if (abs.startsWith(origin) && !visited.has(abs) && !/\.(png|jpg|jpeg|webp|svg|pdf|xml|css|js)$/i.test(abs)) {
                queue.push(abs);
              }
            } catch {}
          }
        }
      }

      return { mode: 'live', baseUrl: origin, pages };
    }

    // 3. Concurrency-bounded fetch for sitemap URLs
    const pages = [];
    for (let i = 0; i < urls.length; i += this.concurrency) {
      const batch = urls.slice(i, i + this.concurrency);
      const batchResults = await Promise.all(
        batch.map(async u => {
          const res = await this.fetchPage(u);
          return {
            url: u,
            route: new URL(u).pathname,
            status: res.status,
            ttfbMs: res.ttfbMs,
            source: 'LIVE_HTTP',
            error: res.error || null,
            html: res.html,
            extracted: res.html ? this.extractPageContent(res.html, u) : null
          };
        })
      );
      pages.push(...batchResults);
    }

    return { mode: 'live', baseUrl: origin, pages };
  }

  /**
   * Unified crawl entry point
   * @param {Object} [options]
   */
  async crawl(options = {}) {
    const mode = options.mode || (options.targetUrl ? 'live' : 'local');
    if (mode === 'local') {
      return this.crawlLocal();
    }
    return this.crawlLive(options.targetUrl || 'https://www.lumilore.ca');
  }
}
