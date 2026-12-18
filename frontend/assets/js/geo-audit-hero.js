(function() {
  const form = document.getElementById('geo-audit-form');
  const input = document.getElementById('geo-audit-input');
  const submitBtn = document.getElementById('geo-audit-submit-btn');
  const btnText = document.getElementById('geo-audit-btn-text');
  const skeleton = document.getElementById('geo-audit-skeleton');
  const stepStatus = document.getElementById('geo-audit-step-status');
  const timerLabel = document.getElementById('geo-audit-elapsed-timer');
  const errorBox = document.getElementById('geo-audit-error-box');
  const errorText = document.getElementById('geo-audit-error-text');
  const errorClose = document.getElementById('geo-audit-error-close');

  if (!form || !input || !submitBtn) return;

  let timerInterval = null;
  let stepInterval = null;
  let startTime = 0;

  const inspectionSteps = [
    'Probing robots.txt for GPTBot, ClaudeBot & PerplexityBot...',
    'Inspecting HTML DOM for Schema.org JSON-LD entity triples...',
    'Analyzing brand authority triangulation & sameAs external anchors...',
    'Computing composite GEO Visibility Index (0–100)...'
  ];

  function cleanDomainInput(raw) {
    if (!raw) return '';
    let val = raw.trim().toLowerCase();
    // Remove protocol and trailing slashes/paths
    val = val.replace(/^https?:\/\//i, '');
    val = val.replace(/\/.*$/, '');
    return val;
  }

  function isValidDomain(domain) {
    // Basic domain validation regex
    return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/i.test(domain);
  }

  function showError(msg) {
    if (errorText) errorText.textContent = msg;
    if (errorBox) errorBox.classList.remove('hidden');
  }

  function hideError() {
    if (errorBox) errorBox.classList.add('hidden');
  }

  if (errorClose) {
    errorClose.addEventListener('click', hideError);
  }

  function startScanningUI() {
    hideError();
    if (input) input.disabled = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      if (btnText) btnText.textContent = 'Inspecting...';
    }
    if (skeleton) skeleton.classList.remove('hidden');

    startTime = Date.now();
    if (timerLabel) timerLabel.textContent = '0.0s';
    
    timerInterval = setInterval(() => {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      if (timerLabel) timerLabel.textContent = `${elapsed}s`;
    }, 100);

    let stepIdx = 0;
    if (stepStatus) stepStatus.textContent = inspectionSteps[0];
    stepInterval = setInterval(() => {
      stepIdx = (stepIdx + 1) % inspectionSteps.length;
      if (stepStatus) stepStatus.textContent = inspectionSteps[stepIdx];
    }, 900);
  }

  function stopScanningUI() {
    if (timerInterval) clearInterval(timerInterval);
    if (stepInterval) clearInterval(stepInterval);
    if (input) input.disabled = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      if (btnText) btnText.textContent = 'Audit AI Score';
    }
    if (skeleton) skeleton.classList.add('hidden');
  }

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    const rawVal = input.value;
    const domain = cleanDomainInput(rawVal);

    if (!domain || !isValidDomain(domain)) {
      showError('Please enter a valid domain name (e.g. acme.com or yourbrand.ca).');
      input.focus();
      return;
    }

    startScanningUI();

    try {
      const apiBase = window.LUMILORE_API_BASE || 'https://bhsahnzaqb.execute-api.ca-central-1.amazonaws.com';
      const response = await fetch(`${apiBase}/api/audit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ domain }),
        signal: AbortSignal.timeout(10000)
      });

      const data = await response.json();
      const report = data.report || data;

      if (!response.ok || !report.domain) {
        throw new Error(data.message || data.error || 'Server inspection encountered a network error.');
      }

      // When running on localhost, the remote AWS Lambda cannot reach localhost:8080,
      // so if auditing the local site (lumilore.ca), parse the live local build HTML & robots.txt
      // using the exact same dynamic engine rules as backend/src/services/geoAudit.js
      if ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
          (domain === 'lumilore.ca' || domain === 'www.lumilore.ca')) {
        try {
          const t0 = performance.now();
          const localRes = await fetch('/', { cache: 'no-store' });
          const localLatencyMs = Math.max(1, Math.round(performance.now() - t0));
          if (localRes.ok) {
            const localHtml = await localRes.text();
            const tMatch = localHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            const rawTitle = tMatch ? tMatch[1].trim().replace(/\s+/g, ' ') : '';
            const titleLength = rawTitle.length;
            const isTitleOptimal = titleLength >= 30 && titleLength <= 60;

            const dMatch = localHtml.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
                           localHtml.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i);
            const rawMetaDesc = dMatch ? dMatch[1].trim() : '';
            const descriptionLength = rawMetaDesc.length;
            const isDescriptionOptimal = descriptionLength >= 70 && descriptionLength <= 160;

            const cMatch = localHtml.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i) ||
                           localHtml.match(/<link[^>]*href=["']([^"']*)["'][^>]*rel=["']canonical["']/i);
            const canonicalUrl = cMatch ? cMatch[1].trim() : '';

            const iconMatch = localHtml.match(/<link[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']*)["']/i) ||
                              localHtml.match(/<link[^>]*href=["']([^"']*)["'][^>]*rel=["'](?:shortcut )?icon["']/i);
            const faviconUrl = iconMatch ? iconMatch[1].trim() : '';

            const hMatches = [...localHtml.matchAll(/<(h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi)];
            const headingsTree = [];
            let h1Count = 0;
            let lastLevel = 0;
            let hasSkippedLevels = false;
            const headingErrors = [];

            hMatches.forEach(m => {
              const tag = m[1].toLowerCase();
              const level = parseInt(tag[1], 10);
              const text = m[2].replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' ');
              if (text) {
                headingsTree.push({ tag, level, text });
                if (level === 1) h1Count++;
                if (lastLevel > 0 && level > lastLevel + 1) {
                  hasSkippedLevels = true;
                  headingErrors.push(`Skipped level: H${lastLevel} to H${level}`);
                }
                lastLevel = level;
              }
            });
            if (h1Count === 0) headingErrors.unshift('Missing H1: No <h1> tag found on page.');
            else if (h1Count > 1) headingErrors.push(`Multiple H1s: Found ${h1Count} <h1> tags (dilutes primary keyword).`);

            let schemaEntities = [];
            let hasEntityTriangulation = false;
            let hasAggregateRating = false;
            let hasFAQPage = false;
            let hasBreadcrumbList = false;
            let hasLocalBusiness = false;
            let ratingDetails = null;
            let faqCount = 0;

            const schemaMatches = [...localHtml.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
            for (const match of schemaMatches) {
              try {
                const parsed = JSON.parse(match[1]);
                const examineEntity = (ent) => {
                  if (!ent || typeof ent !== 'object') return;
                  const rawType = ent['@type'];
                  const types = Array.isArray(rawType) ? rawType : (rawType ? [rawType] : []);
                  types.forEach(type => {
                    schemaEntities.push(type);
                    if (['AggregateRating', 'Rating'].includes(type) || ent.aggregateRating) {
                      hasAggregateRating = true;
                      const r = ent.aggregateRating || ent;
                      ratingDetails = {
                        ratingValue: r.ratingValue,
                        reviewCount: r.reviewCount || r.ratingCount
                      };
                    }
                    if (type === 'FAQPage' || (ent.mainEntity && Array.isArray(ent.mainEntity) && ent.mainEntity.some(q => q['@type'] === 'Question'))) {
                      hasFAQPage = true;
                      if (Array.isArray(ent.mainEntity)) faqCount += ent.mainEntity.length;
                    }
                    if (type === 'BreadcrumbList' || ent.itemListElement) {
                      hasBreadcrumbList = true;
                    }
                    if (/(Business|Service|Repair|Store|Shop|Clinic|Organization)$/i.test(type)) {
                      hasLocalBusiness = true;
                    }
                  });
                  if (ent.aggregateRating) {
                    hasAggregateRating = true;
                    ratingDetails = {
                      ratingValue: ent.aggregateRating.ratingValue,
                      reviewCount: ent.aggregateRating.reviewCount || ent.aggregateRating.ratingCount
                    };
                  }
                  if (ent.sameAs && (Array.isArray(ent.sameAs) ? ent.sameAs.length > 0 : Boolean(ent.sameAs))) {
                    hasEntityTriangulation = true;
                  }
                };
                examineEntity(parsed);
                if (parsed['@graph'] && Array.isArray(parsed['@graph'])) {
                  parsed['@graph'].forEach(examineEntity);
                }
              } catch (e) {}
            }

            const metaScore = (isTitleOptimal ? 15 : (titleLength > 0 && titleLength <= 70 ? 8 : 0)) +
                              (isDescriptionOptimal ? 10 : (descriptionLength > 0 && descriptionLength <= 200 ? 5 : 0)) +
                              (canonicalUrl ? 5 : 0) +
                              (faviconUrl ? 5 : 0);
            const headingScore = (h1Count === 1 ? 15 : (h1Count > 1 ? 5 : 0)) +
                                 (!hasSkippedLevels && headingsTree.length > 0 ? 10 : (headingsTree.length > 0 ? 3 : 0));
            const richScore = (hasAggregateRating ? 5 : 0) + (hasFAQPage ? 5 : 0) + (hasBreadcrumbList ? 5 : 0) + (hasLocalBusiness ? 5 : 0);
            const techScore = (report.seoBreakdown && report.seoBreakdown.technicalFoundations) ? report.seoBreakdown.technicalFoundations.score : 0;

            report.signals = report.signals || {};
            report.signals.entitiesFound = schemaEntities;
            report.signals.hasEntityTriangulation = hasEntityTriangulation;
            report.signals.meta = Object.assign({}, report.signals.meta, {
              title: rawTitle,
              titleLength,
              isTitleOptimal,
              metaDescription: rawMetaDesc,
              descriptionLength,
              isDescriptionOptimal,
              canonicalUrl
            });
            report.signals.headings = {
              tree: headingsTree,
              h1Count,
              hasSkippedLevels,
              totalHeadings: headingsTree.length,
              errors: headingErrors
            };
            report.signals.richSnippets = {
              hasAggregateRating,
              hasFAQPage,
              hasBreadcrumbList,
              hasLocalBusiness,
              ratingDetails,
              faqCount
            };
            report.seoBreakdown = {
              metaCompliance: { score: metaScore, max: 35, status: metaScore >= 25 ? 'pass' : 'fail' },
              headingHierarchy: { score: headingScore, max: 25, status: headingScore >= 18 ? 'pass' : 'fail' },
              richSnippets: { score: richScore, max: 20, status: richScore >= 10 ? 'pass' : 'fail' },
              technicalFoundations: { score: techScore, max: 20, status: techScore >= 15 ? 'pass' : 'fail' }
            };
            report.seoScore = Math.min(100, metaScore + headingScore + richScore + techScore);
          }
        } catch (localErr) {
          console.warn('[LumiLore] Local DOM inspection fallback skipped:', localErr);
        }
      }

      // Ensure shared canonical 5-layer authority scoring equality across all viewports
      if (typeof window.calculateCanonicalAuditScore === 'function') {
        const canonical = window.calculateCanonicalAuditScore(report.signals || {}, report);
        report.canonicalScore = canonical;
        if (!Number.isFinite(report.geoScore) || report.geoScore === 0) report.geoScore = canonical.geoScore;
        if (!Number.isFinite(report.seoScore) || report.seoScore === 0) report.seoScore = canonical.seoScore;
      }

      // Store result globally for consumption by Modal & Calendar components
      window.__LUMILORE_LAST_GEO_AUDIT = report;

      // Dispatch event for Scorecard Modal (Micro 4.2 & Micro 9.2)
      window.dispatchEvent(new CustomEvent('geo-audit-complete', {
        detail: report
      }));
      window.dispatchEvent(new CustomEvent('lumilore:geo-audit-completed', {
        detail: report
      }));

      stopScanningUI();

    } catch (err) {
      stopScanningUI();
      const msg = err.name === 'TimeoutError'
        ? 'Inspection probe timed out. The remote domain took longer than 10 seconds to respond.'
        : (err.message || 'Unable to complete AI audit. Please check domain name and try again.');
      showError(msg);
    }
  });

  // Live Self-Audit Trigger: submits the form through the real dynamic audit pipeline (zero hardcoded data)
  const dogfoodTrigger = document.getElementById('hero-geo-dogfood-trigger');
  if (dogfoodTrigger) {
    dogfoodTrigger.addEventListener('click', function() {
      if (input) input.value = 'lumilore.ca';
      if (typeof form.requestSubmit === 'function') {
        form.requestSubmit();
      } else {
        form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    });
  }

  window.__LUMILORE_RUN_AUDIT = function(domain) {
    if (input) input.value = domain;
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };
})();
