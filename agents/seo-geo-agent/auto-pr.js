/**
 * Autonomous SEO & GEO Auto-PR Engine (Phase 3)
 * Detects ranking drops, schema/entity gaps, and missing GTA/GEO keyword articles,
 * applies safe scoped improvements to frontend/, validates with Eleventy build + link/canonical checks,
 * and opens a GitHub Pull Request for 1-click founder approval (never pushing unreviewed code to main).
 */

import fs from 'fs';
import path from 'path';
import { execFileSync, execSync } from 'child_process';
import { CONFIG } from './config.js';
import { GeoAnalyzer } from './geo-analyzer.js';
import { KEYWORD_PIPELINE, saveArticle } from './content-engine.js';

export class AutoPrEngine {
  constructor(config = CONFIG) {
    this.config = config;
    this.rootDir = config.paths.rootDir;
    this.frontendDir = config.paths.frontendDir;
    this.articlesDir = config.paths.articlesDir;
    this.analyzer = new GeoAnalyzer(config);
  }

  /**
   * Extract JSON-LD blocks from an HTML file
   * @param {string} html
   * @returns {object[]}
   */
  extractJsonLdBlocks(html) {
    const blocks = [];
    const regex = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      try {
        blocks.push(JSON.parse(match[1].trim()));
      } catch {
        // Ignore unparseable template-interpolated JSON-LD
      }
    }
    return blocks;
  }

  /**
   * Detect ranking drops compared to previous recorded run
   * @param {object} radarReport
   * @returns {object|null}
   */
  detectRankingDrop(radarReport) {
    const history = radarReport?.history || [];
    if (history.length < 2) return null;

    const current = history[0];
    const previous = history[1];
    const rankDelta = (current.compositeRankingScore || 0) - (previous.compositeRankingScore || 0);
    const citationDelta = (current.overallCitationScore || 0) - (previous.overallCitationScore || 0);
    const perfDelta = (current.performanceScore || 0) - (previous.performanceScore || 0);

    if (rankDelta < 0 || citationDelta < 0 || perfDelta < -3) {
      return {
        detected: true,
        rankDelta,
        citationDelta,
        perfDelta,
        summary: `Telemetry delta detected (Composite: ${rankDelta >= 0 ? '+' : ''}${rankDelta}, Citation: ${citationDelta >= 0 ? '+' : ''}${citationDelta}, Perf: ${perfDelta >= 0 ? '+' : ''}${perfDelta})`
      };
    }
    return null;
  }

  /**
   * Scan frontend/gta/*.html and frontend/insights/*.html for SEO/GEO/Schema gaps
   * @param {object} [radarReport]
   * @returns {object[]}
   */
  detectOpportunities(radarReport = null) {
    const opportunities = [];
    const rankingDrop = this.detectRankingDrop(radarReport);

    // 1. Check for LinkedIn Company Page sameAs gap in insights JSON-LD
    const linkedinCompanyUrl = (this.config.autoPr?.linkedinCompanyUrl || '').trim();
    if (linkedinCompanyUrl && fs.existsSync(this.articlesDir)) {
      const insightFiles = fs.readdirSync(this.articlesDir).filter(f => f.endsWith('.html') && f !== 'index.html');
      for (const file of insightFiles) {
        const fullPath = path.join(this.articlesDir, file);
        const content = fs.readFileSync(fullPath, 'utf8');
        if (content.includes('application/ld+json') && !content.includes(linkedinCompanyUrl) && content.includes('"sameAs"')) {
          opportunities.push({
            type: 'schema_sameas_enrichment',
            priority: 1,
            filePath: fullPath,
            relPath: path.relative(this.rootDir, fullPath).replace(/\\/g, '/'),
            linkedinCompanyUrl,
            reason: rankingDrop
              ? `${rankingDrop.summary} — enrich Organization/Person sameAs entity graph with official LinkedIn Company Page`
              : `Add official LumiLore LinkedIn Company Page to Schema.org sameAs entity graph in ${file}`,
            title: `chore(seo): add LumiLore LinkedIn Company Page to schema sameAs (${file})`
          });
          break; // 1 clean improvement per run
        }
      }
    }

    // 2. Check for GTA pages missing JSON-LD Schema.org metadata
    const gtaDir = path.join(this.frontendDir, 'gta');
    if (opportunities.length === 0 && fs.existsSync(gtaDir)) {
      const gtaFiles = fs.readdirSync(gtaDir).filter(f => f.endsWith('.html'));
      for (const file of gtaFiles) {
        const fullPath = path.join(gtaDir, file);
        const content = fs.readFileSync(fullPath, 'utf8');
        if (!content.includes('application/ld+json')) {
          const plainText = content.replace(/<[^>]+>/g, ' ');
          const geoEval = this.analyzer.evaluateGeoReadiness({
            content: plainText,
            schema: {},
            hasFaq: false
          });
          opportunities.push({
            type: 'gta_schema_boost',
            priority: 2,
            filePath: fullPath,
            relPath: path.relative(this.rootDir, fullPath).replace(/\\/g, '/'),
            geoScore: geoEval.totalScore,
            reason: `GTA local page ${file} is missing Schema.org JSON-LD metadata`,
            title: `chore(seo): add Schema.org Service JSON-LD metadata on ${file}`
          });
          break;
        }
      }
    }

    // 3. Check for uncreated high-intent keyword articles from KEYWORD_PIPELINE
    if (opportunities.length === 0) {
      for (const kw of KEYWORD_PIPELINE) {
        const targetPath = path.join(this.articlesDir, `${kw.slug}.html`);
        if (!fs.existsSync(targetPath)) {
          opportunities.push({
            type: 'new_keyword_article',
            priority: 3,
            keywordEntry: kw,
            filePath: targetPath,
            relPath: path.relative(this.rootDir, targetPath).replace(/\\/g, '/'),
            reason: rankingDrop
              ? `${rankingDrop.summary} — publish missing high-intent GEO guide for "${kw.keyword}"`
              : `Close keyword gap by publishing GEO-engineered guide for "${kw.keyword}"`,
            title: `feat(seo): add GEO insight guide for "${kw.keyword}"`
          });
          break;
        }
      }
    }

    return opportunities;
  }

  /**
   * Build structured article payload for a KEYWORD_PIPELINE entry
   * @param {object} kw
   * @returns {object}
   */
  buildKeywordArticlePayload(kw) {
    const today = new Date().toISOString().split('T')[0];
    const cityLabel = kw.lens === 'trades' ? 'Greater Toronto Area & Ontario' : 'Toronto, Markham & Ontario';
    return {
      slug: kw.slug,
      title: `${kw.focusTopic} (${kw.category})`,
      description: `${kw.focusTopic}. Production architecture benchmarks, implementation guide, and ROI analysis for ${cityLabel} teams by LumiLore Technologies.`,
      category: kw.category,
      lens: kw.lens,
      datePublished: today,
      dateModified: today,
      ctaService: kw.ctaService,
      ctaTier: kw.ctaTier,
      tags: [kw.keyword, kw.category, 'LumiLore Technologies', 'Markham', 'Toronto', 'Ontario'],
      metrics: [
        { label: 'Target Latency', value: '< 150ms', note: 'Edge / serverless response budget' },
        { label: 'Availability SLA', value: '99.95%', note: 'Multi-AZ AWS ca-central-1' },
        { label: 'Cost Efficiency', value: 'Up to 68%', note: 'Serverless event-driven savings' }
      ],
      summaryHtml: `<p>For organizations searching for <strong>${kw.keyword}</strong>, traditional monolithic setups create slow response times, missed leads, and unpredictable overhead. LumiLore Technologies builds deterministic, event-driven systems in AWS <code>ca-central-1</code> (Montreal/Toronto edge) designed for ${cityLabel} operations.</p>`,
      solutionHtml: `<p>Our reference blueprint combines Schema.org entity graphs, sub-150ms Jamstack edge delivery, and automated AWS EventBridge workflows so every high-intent customer inquiry or AI search citation resolves cleanly without manual intervention.</p>`,
      faqs: [
        {
          question: `How does LumiLore implement ${kw.focusTopic}?`,
          answer: `We deploy serverless AWS Lambda, DynamoDB, and edge-cached Jamstack templates tailored for ${cityLabel} businesses, delivering sub-150ms response times and verifiable ROI.`
        },
        {
          question: `What is the typical timeline and investment for ${kw.category}?`,
          answer: `Typical engagements range around ${kw.commercialValue}, with production rollouts completed in 1 to 3 weeks.`
        }
      ]
    };
  }

  /**
   * Apply a single safe scoped improvement to frontend/
   * @param {object} opportunity
   * @returns {{ applied: boolean, createdFile: boolean, backupContent: string|null, filesChanged: string[] }}
   */
  applySafeImprovement(opportunity) {
    if (!opportunity) {
      return { applied: false, createdFile: false, backupContent: null, filesChanged: [] };
    }

    if (opportunity.type === 'schema_sameas_enrichment') {
      const original = fs.readFileSync(opportunity.filePath, 'utf8');
      const updated = original.replace(
        /("sameAs"\s*:\s*\[)([\s\S]*?)(\])/,
        (full, open, inner, close) => {
          if (inner.includes(opportunity.linkedinCompanyUrl)) return full;
          const trimmed = inner.trimEnd();
          const needsComma = trimmed.length > 0 && !trimmed.endsWith(',');
          return `${open}${trimmed}${needsComma ? ',' : ''}\n      "${opportunity.linkedinCompanyUrl}"\n    ${close}`;
        }
      );
      if (updated === original) {
        return { applied: false, createdFile: false, backupContent: null, filesChanged: [] };
      }
      fs.writeFileSync(opportunity.filePath, updated, 'utf8');
      return {
        applied: true,
        createdFile: false,
        backupContent: original,
        filesChanged: [opportunity.relPath]
      };
    }

    if (opportunity.type === 'new_keyword_article') {
      const payload = this.buildKeywordArticlePayload(opportunity.keywordEntry);
      const saved = saveArticle(payload);
      return {
        applied: true,
        createdFile: true,
        backupContent: null,
        filesChanged: [path.relative(this.rootDir, saved.filePath).replace(/\\/g, '/')]
      };
    }

    if (opportunity.type === 'gta_schema_boost') {
      const original = fs.readFileSync(opportunity.filePath, 'utf8');
      if (original.includes('application/ld+json')) {
        return { applied: false, createdFile: false, backupContent: null, filesChanged: [] };
      }
      const schemaSnippet = `\n<script type="application/ld+json">\n${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'LumiLore Autonomous AI & GEO Systems',
        provider: {
          '@type': 'Organization',
          name: this.config.persona.company,
          url: this.config.persona.canonicalDomain,
          telephone: '+1-437-848-7066',
          areaServed: 'Greater Toronto Area, Ontario'
        }
      }, null, 2)}\n</script>\n`;
      fs.writeFileSync(opportunity.filePath, original + schemaSnippet, 'utf8');
      return {
        applied: true,
        createdFile: false,
        backupContent: original,
        filesChanged: [opportunity.relPath]
      };
    }

    return { applied: false, createdFile: false, backupContent: null, filesChanged: [] };
  }

  /**
   * Revert an applied improvement cleanly
   */
  revertImprovement(opportunity, applyResult) {
    if (!opportunity || !applyResult?.applied) return;
    if (applyResult.createdFile) {
      if (fs.existsSync(opportunity.filePath)) {
        fs.unlinkSync(opportunity.filePath);
      }
    } else if (applyResult.backupContent !== null) {
      fs.writeFileSync(opportunity.filePath, applyResult.backupContent, 'utf8');
    }
  }

  /**
   * Run Eleventy build and Sprint 47 + link audit checks
   * @returns {{ passed: boolean, steps: object[] }}
   */
  runVerificationSuite() {
    const verifyScript = fs.existsSync(path.join(this.rootDir, 'scratch', 'verify_sprint47.mjs'))
      ? 'scratch/verify_sprint47.mjs'
      : 'agents/seo-geo-agent/verify_sprint47.mjs';
    const auditScript = fs.existsSync(path.join(this.rootDir, 'scratch', 'audit_links.js'))
      ? 'scratch/audit_links.js'
      : 'agents/seo-geo-agent/audit_links.js';

    const commands = [
      { name: 'npm run build', cmd: 'npm run build' },
      { name: 'verify_sprint47', cmd: `node ${verifyScript}` },
      { name: 'audit_links', cmd: `node ${auditScript}` }
    ];

    const steps = [];
    for (const item of commands) {
      try {
        execSync(item.cmd, { cwd: this.rootDir, stdio: 'pipe', encoding: 'utf8' });
        steps.push({ name: item.name, passed: true });
      } catch (err) {
        const stderr = (err.stderr || err.stdout || err.message || '').toString().slice(0, 600);
        steps.push({ name: item.name, passed: false, error: stderr });
        return { passed: false, steps, failedStep: item.name, error: stderr };
      }
    }
    return { passed: true, steps };
  }

  /**
   * Create a GitHub Pull Request using GitHub REST API (preferred in Actions) or gh CLI
   */
  async openGitHubPr({ branch, title, body }) {
    const repo = this.config.autoPr?.githubRepo || process.env.GITHUB_REPOSITORY || 'saadhussain787/LumiLore';
    const base = this.config.autoPr?.baseBranch || 'main';
    const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

    if (token) {
      const res = await fetch(`https://api.github.com/repos/${repo}/pulls`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'LumiLore-AutoPR-Agent'
        },
        body: JSON.stringify({ title, head: branch, base, body })
      });

      const data = await res.json();
      if (res.ok && data.html_url) {
        return { prUrl: data.html_url, prNumber: data.number };
      }
      throw new Error(`GitHub PR API (${res.status}): ${data.message || JSON.stringify(data)}`);
    }

    // Fallback to gh CLI if installed and authenticated locally
    const out = execFileSync(
      'gh',
      ['pr', 'create', '--base', base, '--head', branch, '--title', title, '--body', body],
      { cwd: this.rootDir, encoding: 'utf8' }
    ).trim();
    return { prUrl: out, prNumber: null };
  }

  /**
   * Execute full Phase 3 Auto-PR pipeline
   * @param {object} options
   * @param {object} [options.radarReport]
   * @param {boolean} [options.dryRun=false]
   * @returns {Promise<object>}
   */
  async runAutoPr(options = {}) {
    const dryRun = Boolean(options.dryRun);
    if (this.config.autoPr?.enabled === false) {
      return { status: 'DISABLED', dryRun, prUrl: null };
    }

    const opportunities = this.detectOpportunities(options.radarReport);
    if (opportunities.length === 0) {
      return {
        status: 'NO_GAPS_FOUND',
        dryRun,
        prUrl: null,
        summary: 'All checked GTA pages, schemas, and keyword guides are already up to date.'
      };
    }

    const opportunity = opportunities[0];
    const applyResult = this.applySafeImprovement(opportunity);
    if (!applyResult.applied) {
      return {
        status: 'NO_CHANGES_APPLIED',
        dryRun,
        prUrl: null,
        reason: opportunity.reason
      };
    }

    // Gate: must pass full build + canonical + link verification
    const verification = this.runVerificationSuite();
    if (!verification.passed) {
      this.revertImprovement(opportunity, applyResult);
      return {
        status: 'VERIFICATION_FAILED',
        dryRun,
        prUrl: null,
        failedStep: verification.failedStep,
        error: verification.error,
        reason: opportunity.reason
      };
    }

    // In dry-run mode, revert temporary edits cleanly after validating build & checks
    if (dryRun) {
      this.revertImprovement(opportunity, applyResult);
      return {
        status: 'DRY_RUN_VALIDATED',
        dryRun: true,
        prUrl: null,
        plannedTitle: opportunity.title,
        reason: opportunity.reason,
        filesChanged: applyResult.filesChanged,
        verificationPassed: true,
        steps: verification.steps
      };
    }

    // Live mode: commit to dedicated branch, push, and open PR (never push to main)
    const dateStamp = new Date().toISOString().split('T')[0];
    const uniqueSuffix = Date.now().toString().slice(-4);
    const branch = `${this.config.autoPr?.branchPrefix || 'auto-seo/'}${dateStamp}-${uniqueSuffix}`;
    const baseBranch = this.config.autoPr?.baseBranch || 'main';

    try {
      execSync(`git checkout -b "${branch}"`, { cwd: this.rootDir, stdio: 'pipe' });
      for (const relFile of applyResult.filesChanged) {
        execFileSync('git', ['add', relFile], { cwd: this.rootDir, stdio: 'pipe' });
      }
      execFileSync('git', ['commit', '-m', opportunity.title], { cwd: this.rootDir, stdio: 'pipe' });
      execFileSync('git', ['push', '-u', 'origin', branch], { cwd: this.rootDir, stdio: 'pipe' });

      const prBody = [
        '## Autonomous SEO & GEO Improvement',
        '',
        `- **Why:** ${opportunity.reason}`,
        `- **Files Changed:** ${applyResult.filesChanged.map(f => `\`${f}\``).join(', ')}`,
        '- **Verification Passed:**',
        '  - `npm run build`',
        '  - `node scratch/verify_sprint47.mjs`',
        '  - `node scratch/audit_links.js`',
        '',
        '_Opened automatically by LumiLore Phase 3 SEO/GEO Agent. Review and click **Merge pull request** when ready._'
      ].join('\n');

      const prResult = await this.openGitHubPr({
        branch,
        title: opportunity.title,
        body: prBody
      });

      // Return to base branch so telemetry commits in workflow stay on main
      execSync(`git checkout "${baseBranch}"`, { cwd: this.rootDir, stdio: 'pipe' });

      return {
        status: 'PR_OPENED',
        dryRun: false,
        prUrl: prResult.prUrl,
        prNumber: prResult.prNumber,
        branch,
        title: opportunity.title,
        reason: opportunity.reason,
        filesChanged: applyResult.filesChanged,
        verificationPassed: true
      };
    } catch (err) {
      // Ensure we always restore baseBranch cleanly on error
      try {
        execSync(`git checkout "${baseBranch}"`, { cwd: this.rootDir, stdio: 'pipe' });
      } catch {
        // Ignore checkout recovery error
      }
      this.revertImprovement(opportunity, applyResult);
      return {
        status: 'PR_CREATION_FAILED',
        dryRun: false,
        prUrl: null,
        branch,
        reason: opportunity.reason,
        error: err.message
      };
    }
  }
}

export default AutoPrEngine;
