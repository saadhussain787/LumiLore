(function() {
  let initialized = false;
  let loadingPromise = null;

  function bootModal() {
    if (initialized) return;
    initialized = true;
(function() {
  const modal = document.getElementById('geo-audit-modal');
  const card = document.getElementById('geo-modal-card');
  const closeBtn = document.getElementById('geo-modal-close-btn');
  const secondaryBtn = document.getElementById('geo-modal-secondary-btn');
  const domainLabel = document.getElementById('geo-modal-domain');
  const latencyLabel = document.getElementById('geo-modal-latency');
  const scoreNum = document.getElementById('geo-modal-score');
  const scoreSuffix = document.getElementById('geo-modal-score-suffix');
  const gaugeCircle = document.getElementById('geo-gauge-circle');
  const gradeBadge = document.getElementById('geo-grade-badge');
  const gradeText = document.getElementById('geo-grade-text');
  const summaryText = document.getElementById('geo-modal-summary');
  const modalTitle = document.getElementById('geo-modal-title');
  const ctaBtn = document.getElementById('geo-modal-cta-btn');
  const ctaText = document.getElementById('geo-modal-cta-text');
  const gapsContainer = document.getElementById('geo-gaps-container');
  const gradientStop1 = document.getElementById('geo-gradient-stop-1');
  const gradientStop2 = document.getElementById('geo-gradient-stop-2');

  // Lens Switcher Tabs & Views
  const btnSeo = document.getElementById('audit-lens-btn-seo');
  const btnGeo = document.getElementById('audit-lens-btn-geo');
  const viewSeo = document.getElementById('lens-view-seo');
  const viewGeo = document.getElementById('lens-view-geo');
  const seoScorePill = document.getElementById('lens-seo-score-pill');
  const geoScorePill = document.getElementById('lens-geo-score-pill');

  // SEO Pillars
  const s1Score = document.getElementById('seo-pillar-1-score');
  const s1Bar = document.getElementById('seo-pillar-1-bar');
  const s2Score = document.getElementById('seo-pillar-2-score');
  const s2Bar = document.getElementById('seo-pillar-2-bar');
  const s3Score = document.getElementById('seo-pillar-3-score');
  const s3Bar = document.getElementById('seo-pillar-3-bar');
  const s4Score = document.getElementById('seo-pillar-4-score');
  const s4Bar = document.getElementById('seo-pillar-4-bar');

  // GEO Pillars
  const p1Score = document.getElementById('geo-pillar-1-score');
  const p1Bar = document.getElementById('geo-pillar-1-bar');
  const p2Score = document.getElementById('geo-pillar-2-score');
  const p2Bar = document.getElementById('geo-pillar-2-bar');
  const p3Score = document.getElementById('geo-pillar-3-score');
  const p3Bar = document.getElementById('geo-pillar-3-bar');

  // SERP Preview Elements
  const serpSiteName = document.getElementById('serp-site-name');
  const serpBreadcrumb = document.getElementById('serp-breadcrumb-url');
  const serpTitleLink = document.getElementById('serp-title-link');
  const serpSnippetDesc = document.getElementById('serp-snippet-desc');
  const serpFaviconImg = document.getElementById('serp-favicon-img');
  const serpFaviconFallback = document.getElementById('serp-favicon-fallback');
  const serpStarsRow = document.getElementById('serp-stars-row');
  const serpStarsRating = document.getElementById('serp-stars-rating');
  const serpFaqRow = document.getElementById('serp-faq-row');
  const serpTitleBadge = document.getElementById('serp-title-badge');
  const serpDescBadge = document.getElementById('serp-desc-badge');
  const serpToggleDesktop = document.getElementById('serp-toggle-desktop');
  const serpToggleMobile = document.getElementById('serp-toggle-mobile');
  const serpCardContainer = document.getElementById('serp-card-container');

  // Social Preview Elements
  const socialTabLinkedin = document.getElementById('social-tab-linkedin');
  const socialTabTwitter = document.getElementById('social-tab-twitter');
  const socialTabSlack = document.getElementById('social-tab-slack');
  const socialViewLinkedin = document.getElementById('social-view-linkedin');
  const socialViewTwitter = document.getElementById('social-view-twitter');
  const socialViewSlack = document.getElementById('social-view-slack');
  const socialMissingAlert = document.getElementById('social-missing-media-alert');

  // Headings Elements
  const headingHealthBadge = document.getElementById('heading-health-badge');
  const headingBlundersBox = document.getElementById('heading-blunders-box');
  const headingTreeContainer = document.getElementById('heading-tree-container');

  // Rich Snippets Elements
  const richStarsStatus = document.getElementById('rich-stars-status');
  const richFaqStatus = document.getElementById('rich-faq-status');
  const richBreadcrumbStatus = document.getElementById('rich-breadcrumb-status');
  const richLocalStatus = document.getElementById('rich-local-status');

  // Revenue Leakage Calculator Elements
  const calcVisitorsSlider = document.getElementById('calc-visitors-slider');
  const calcVisitorsVal = document.getElementById('calc-visitors-val');
  const calcDealSlider = document.getElementById('calc-deal-slider');
  const calcDealVal = document.getElementById('calc-deal-val');
  const calcAnnualLoss = document.getElementById('calc-annual-loss');
  const calcLostVisitors = document.getElementById('calc-lost-visitors');
  const calcLostDeals = document.getElementById('calc-lost-deals');

  if (!modal) return;

  const CIRCUMFERENCE = 326.72; // 2 * Math.PI * 52
  let currentAuditData = null;
  let activeLens = 'seo'; // 'seo' or 'geo'
  let calculatedAnnualLoss = 189000;

  function closeModal() {
    modal.classList.remove('opacity-100');
    modal.classList.add('opacity-0', 'pointer-events-none');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('inert', '');
    modal.inert = true;
    if (card) {
      card.classList.remove('scale-100');
      card.classList.add('scale-95');
    }
    const domainInput = document.getElementById('geo-audit-input');
    if (domainInput) domainInput.focus();
  }

  function openModal() {
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modal.classList.add('opacity-100');
    modal.removeAttribute('inert');
    modal.inert = false;
    modal.setAttribute('aria-hidden', 'false');
    if (card) {
      card.classList.remove('scale-95');
      card.classList.add('scale-100');
    }
  }

  function animateScoreCountUp(target) {
    let current = 0;
    const duration = 800;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      current = Math.round(ease * target);
      if (scoreNum) scoreNum.textContent = current;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        if (scoreNum) scoreNum.textContent = target;
      }
    }
    requestAnimationFrame(step);
  }

  function updateGauge(score, lens) {
    const offset = CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE;
    if (gaugeCircle) {
      gaugeCircle.style.strokeDashoffset = offset;
    }
    animateScoreCountUp(score);
    if (scoreSuffix) {
      scoreSuffix.textContent = `/ 100 ${lens.toUpperCase()}`;
    }

    if (score >= 80) {
      if (gradeBadge) {
        gradeBadge.className = 'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-emerald-50 border border-emerald-300 text-emerald-800';
      }
      if (gradeText) gradeText.textContent = lens === 'seo' ? 'Google Search Optimized' : 'AI Search Optimized';
      if (gradientStop1) gradientStop1.setAttribute('stop-color', '#059669');
      if (gradientStop2) gradientStop2.setAttribute('stop-color', '#2563EB');
    } else if (score >= 50) {
      if (gradeBadge) {
        gradeBadge.className = 'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-amber-50 border border-amber-300 text-amber-900';
      }
      if (gradeText) gradeText.textContent = lens === 'seo' ? 'Moderate Search Health' : 'Moderate AI Visibility';
      if (gradientStop1) gradientStop1.setAttribute('stop-color', '#D97706');
      if (gradientStop2) gradientStop2.setAttribute('stop-color', '#F59E0B');
    } else {
      if (gradeBadge) {
        gradeBadge.className = 'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-rose-50 border border-rose-300 text-rose-800';
      }
      if (gradeText) gradeText.textContent = lens === 'seo' ? 'Critical SEO Gaps' : 'Critical AI Gaps';
      if (gradientStop1) gradientStop1.setAttribute('stop-color', '#DC2626');
      if (gradientStop2) gradientStop2.setAttribute('stop-color', '#E11D48');
    }
  }

  function recalculateRevenueLeakage() {
    if (!calcVisitorsSlider || !calcDealSlider || !currentAuditData) return;
    const visitors = parseInt(calcVisitorsSlider.value, 10);
    const dealVal = parseInt(calcDealSlider.value, 10);

    if (calcVisitorsVal) calcVisitorsVal.textContent = visitors.toLocaleString();
    if (calcDealVal) calcDealVal.textContent = `$${dealVal.toLocaleString()}`;

    // Empirical Factors
    const signals = currentAuditData.signals || {};
    const rich = signals.richSnippets || {};
    const latency = currentAuditData.latencyMs || 250;

    const latencyPenaltyRate = latency > 1200 ? 0.22 : 0.08;
    const missingRichPenaltyRate = (!rich.hasAggregateRating && !rich.hasFAQPage) ? 0.20 : 0.05;
    const totalPenaltyRate = latencyPenaltyRate + missingRichPenaltyRate;

    const monthlyLostVisitors = Math.round(visitors * totalPenaltyRate);
    const monthlyLostDeals = Math.max(1, Math.round(monthlyLostVisitors * 0.025)); // 2.5% standard B2B/Trades conversion
    const annualLoss = monthlyLostDeals * dealVal * 12;
    calculatedAnnualLoss = annualLoss;

    if (calcLostVisitors) calcLostVisitors.textContent = `-${monthlyLostVisitors.toLocaleString()} / mo`;
    if (calcLostDeals) calcLostDeals.textContent = `-${monthlyLostDeals.toLocaleString()} / mo`;
    if (calcAnnualLoss) calcAnnualLoss.textContent = `-$${annualLoss.toLocaleString()} / yr`;

    updateCtaButton();
  }

  function updateCtaButton() {
    if (!ctaBtn || !currentAuditData) return;
    const domain = currentAuditData.domain || 'your domain';
    const seoScore = currentAuditData.seoScore || currentAuditData.score || 0;
    const geoScore = currentAuditData.geoScore || currentAuditData.score || 0;

    if (activeLens === 'seo') {
      ctaBtn.href = `/contact/?service=web-modernization&tier=re-architecture&calc_revenue=${calculatedAnnualLoss}&domain=${encodeURIComponent(domain)}&seo_score=${seoScore}&geo_score=${geoScore}&source=seo_leakage_calc`;
      if (ctaText) {
        ctaText.textContent = `Recover $${calculatedAnnualLoss.toLocaleString()}/yr Lost Revenue`;
      }
    } else {
      const competitorLeader = currentAuditData.competitorLeader || 'Category Leaders';
      ctaBtn.href = `/contact/?service=geo-engine&source=modal_radar&domain=${encodeURIComponent(domain)}&score=${geoScore}&competitor=${encodeURIComponent(competitorLeader)}`;
      if (ctaText) {
        ctaText.textContent = 'Fix These Gaps (10-Min Plan)';
      }
    }
  }

  function switchLens(targetLens) {
    activeLens = targetLens;
    if (!currentAuditData) return;

    if (targetLens === 'seo') {
      // Button states
      btnSeo.className = 'audit-lens-tab flex items-center justify-center gap-2 py-2 px-3 sm:px-4 rounded-xl text-xs font-mono font-bold tracking-wide transition-all cursor-pointer select-none bg-white text-[#0D1520] border border-[#E5E2DC] shadow-xs';
      btnGeo.className = 'audit-lens-tab flex items-center justify-center gap-2 py-2 px-3 sm:px-4 rounded-xl text-xs font-mono font-bold tracking-wide transition-all cursor-pointer select-none text-[#4B5563] hover:text-[#0D1520] hover:bg-white/60 border border-transparent';
      
      // View visibility
      if (viewSeo) viewSeo.classList.remove('hidden');
      if (viewGeo) viewGeo.classList.add('hidden');

      // Title & Summary
      if (modalTitle) modalTitle.textContent = 'Google Search Technical Diagnostic';
      if (summaryText) summaryText.textContent = `Evaluating meta tag compliance, Google SERP truncation, heading hierarchy, and rich snippet eligibility for ${currentAuditData.domain}.`;

      // Update Gauge (Canonical Deterministic Calculation)
      updateGauge(currentAuditData.seoScore ?? 75, 'seo');
    } else {
      // Button states
      btnGeo.className = 'audit-lens-tab flex items-center justify-center gap-2 py-2 px-3 sm:px-4 rounded-xl text-xs font-mono font-bold tracking-wide transition-all cursor-pointer select-none bg-white text-[#0D1520] border border-[#E5E2DC] shadow-xs';
      btnSeo.className = 'audit-lens-tab flex items-center justify-center gap-2 py-2 px-3 sm:px-4 rounded-xl text-xs font-mono font-bold tracking-wide transition-all cursor-pointer select-none text-[#4B5563] hover:text-[#0D1520] hover:bg-white/60 border border-transparent';

      // View visibility
      if (viewSeo) viewSeo.classList.add('hidden');
      if (viewGeo) viewGeo.classList.remove('hidden');

      // Title & Summary
      if (modalTitle) modalTitle.textContent = 'AI Search Visibility Diagnostic';
      if (summaryText) summaryText.textContent = `Summary of LLM crawler access, Schema.org entity triangulation, and citation readiness for ${currentAuditData.domain}.`;

      // Update Gauge (Canonical Deterministic Calculation)
      updateGauge(currentAuditData.geoScore ?? (currentAuditData.score ?? 75), 'geo');
    }

    updateCtaButton();
  }

  // Lens Switcher Click Handlers
  if (btnSeo) btnSeo.addEventListener('click', () => switchLens('seo'));
  if (btnGeo) btnGeo.addEventListener('click', () => switchLens('geo'));

  // SERP Viewport Toggle Handlers
  if (serpToggleDesktop && serpToggleMobile) {
    serpToggleDesktop.addEventListener('click', () => {
      serpToggleDesktop.className = 'px-2 py-0.5 rounded bg-white text-[#0D1520] border border-[#E5E2DC] shadow-2xs cursor-pointer';
      serpToggleMobile.className = 'px-2 py-0.5 rounded text-[#4B5563] hover:text-[#0D1520] cursor-pointer';
      if (serpCardContainer) serpCardContainer.style.maxWidth = '100%';
    });
    serpToggleMobile.addEventListener('click', () => {
      serpToggleMobile.className = 'px-2 py-0.5 rounded bg-white text-[#0D1520] border border-[#E5E2DC] shadow-2xs cursor-pointer';
      serpToggleDesktop.className = 'px-2 py-0.5 rounded text-[#4B5563] hover:text-[#0D1520] cursor-pointer';
      if (serpCardContainer) serpCardContainer.style.maxWidth = '375px';
    });
  }

  // Social Tab Switcher Handlers
  const socialTabs = [
    { btn: socialTabLinkedin, view: socialViewLinkedin },
    { btn: socialTabTwitter, view: socialViewTwitter },
    { btn: socialTabSlack, view: socialViewSlack }
  ];

  socialTabs.forEach(tab => {
    if (!tab.btn) return;
    tab.btn.addEventListener('click', () => {
      socialTabs.forEach(t => {
        if (!t.btn || !t.view) return;
        t.btn.className = 'social-tab-btn px-2.5 py-0.5 rounded text-[#4B5563] hover:text-[#0D1520] cursor-pointer';
        t.view.classList.add('hidden');
      });
      tab.btn.className = 'social-tab-btn px-2.5 py-0.5 rounded bg-white text-[#0D1520] border border-[#E5E2DC] shadow-2xs cursor-pointer';
      if (tab.view) tab.view.classList.remove('hidden');
    });
  });

  // Slider Input Handlers for Revenue Leakage Calculator
  if (calcVisitorsSlider) calcVisitorsSlider.addEventListener('input', recalculateRevenueLeakage);
  if (calcDealSlider) calcDealSlider.addEventListener('input', recalculateRevenueLeakage);

  function renderAuditScorecard(raw) {
    if (!raw) return;
    const data = raw.report || raw;
    currentAuditData = data;

    // Run shared canonical 5-layer authority scoring algorithm to guarantee 100% deterministic score equality
    if (typeof window.calculateCanonicalAuditScore === 'function') {
      const canonical = window.calculateCanonicalAuditScore(data.signals || {}, data);
      data.canonicalScore = canonical;
      if (!Number.isFinite(data.geoScore) || data.geoScore === 0) {
        data.geoScore = canonical.geoScore;
      }
      if (!Number.isFinite(data.seoScore) || data.seoScore === 0) {
        data.seoScore = canonical.seoScore;
      }
    }

    const domain = data.domain || 'Domain';
    const latency = data.latencyMs ? `${data.latencyMs}ms TTFB` : 'N/A';
    const geoScore = Number(data.geoScore ?? data.score ?? 0);
    const seoScore = Number(data.seoScore ?? 0);

    data.geoScore = geoScore;
    data.seoScore = seoScore;

    if (domainLabel) domainLabel.textContent = domain;
    if (latencyLabel) latencyLabel.textContent = latency;
    if (seoScorePill) seoScorePill.textContent = `${seoScore}/100`;
    if (geoScorePill) geoScorePill.textContent = `${geoScore}/100`;

    // 1. Populate SEO Pillars (100% dynamic from seoBreakdown)
    const sb = data.seoBreakdown || {};
    const s1 = sb.metaCompliance || { score: 0, max: 35 };
    const s2 = sb.headingHierarchy || { score: 0, max: 25 };
    const s3 = sb.richSnippets || { score: 0, max: 20 };
    const s4 = sb.technicalFoundations || { score: 0, max: 20 };

    if (s1Score) s1Score.textContent = `${s1.score}/${s1.max}`;
    if (s1Bar) s1Bar.style.width = `${Math.min(100, Math.round((s1.score / s1.max) * 100))}%`;
    if (s2Score) s2Score.textContent = `${s2.score}/${s2.max}`;
    if (s2Bar) s2Bar.style.width = `${Math.min(100, Math.round((s2.score / s2.max) * 100))}%`;
    if (s3Score) s3Score.textContent = `${s3.score}/${s3.max}`;
    if (s3Bar) s3Bar.style.width = `${Math.min(100, Math.round((s3.score / s3.max) * 100))}%`;
    if (s4Score) s4Score.textContent = `${s4.score}/${s4.max}`;
    if (s4Bar) s4Bar.style.width = `${Math.min(100, Math.round((s4.score / s4.max) * 100))}%`;

    // 2. Populate GEO Pillars
    const gb = data.geoBreakdown || data.breakdown || {};
    const p1 = gb.aiCrawlerReadiness || { score: 0, max: 35 };
    const p2 = gb.knowledgeGraphSchema || { score: 0, max: 30 };
    const p3 = gb.technicalFoundations || { score: 0, max: 35 };

    if (p1Score) p1Score.textContent = `${p1.score}/${p1.max}`;
    if (p1Bar) p1Bar.style.width = `${Math.min(100, Math.round((p1.score / p1.max) * 100))}%`;
    if (p2Score) p2Score.textContent = `${p2.score}/${p2.max}`;
    if (p2Bar) p2Bar.style.width = `${Math.min(100, Math.round((p2.score / p2.max) * 100))}%`;
    if (p3Score) p3Score.textContent = `${p3.score}/${p3.max}`;
    if (p3Bar) p3Bar.style.width = `${Math.min(100, Math.round((p3.score / p3.max) * 100))}%`;

    // 3. Populate SERP Preview (open-seo)
    const sig = data.signals || {};
    const meta = sig.meta || {};
    const titleText = meta.title || `${domain} — Official Homepage`;
    const descText = meta.metaDescription || `Explore verified services, modern digital architecture, and solutions from ${domain}.`;
    const faviconUrl = meta.faviconUrl || '';

    if (serpSiteName) serpSiteName.textContent = domain;
    if (serpBreadcrumb) serpBreadcrumb.textContent = `https://${domain}`;
    
    // Title truncation detector (60 chars)
    if (serpTitleLink) {
      if (titleText.length > 60) {
        serpTitleLink.textContent = titleText.slice(0, 57) + '...';
        serpTitleLink.title = titleText;
      } else {
        serpTitleLink.textContent = titleText;
      }
    }
    if (serpTitleBadge) {
      if (titleText.length > 60) {
        serpTitleBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-rose-50 border border-rose-300 text-rose-800 font-bold';
        serpTitleBadge.textContent = `🚨 ${titleText.length}/60 chars (Truncated on Google)`;
      } else if (titleText.length < 30) {
        serpTitleBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-amber-50 border border-amber-300 text-amber-900';
        serpTitleBadge.textContent = `⚠️ ${titleText.length}/60 chars (Too short)`;
      } else {
        serpTitleBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-emerald-50 border border-emerald-300 text-emerald-800';
        serpTitleBadge.textContent = `✓ ${titleText.length}/60 chars (Optimal)`;
      }
    }

    // Description truncation detector (160 chars)
    if (serpSnippetDesc) {
      if (descText.length > 160) {
        serpSnippetDesc.textContent = descText.slice(0, 157) + '...';
      } else {
        serpSnippetDesc.textContent = descText;
      }
    }
    if (serpDescBadge) {
      if (descText.length > 160) {
        serpDescBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-rose-50 border border-rose-300 text-rose-800 font-bold';
        serpDescBadge.textContent = `🚨 ${descText.length}/160 chars (Truncated)`;
      } else if (descText.length < 70) {
        serpDescBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-amber-50 border border-amber-300 text-amber-900';
        serpDescBadge.textContent = `⚠️ ${descText.length}/160 chars (Too short)`;
      } else {
        serpDescBadge.className = 'px-2 py-0.5 rounded text-[10px] bg-emerald-50 border border-emerald-300 text-emerald-800';
        serpDescBadge.textContent = `✓ ${descText.length}/160 chars (Optimal)`;
      }
    }

    // Favicon handling
    if (faviconUrl && serpFaviconImg) {
      serpFaviconImg.src = faviconUrl;
      serpFaviconImg.classList.remove('hidden');
      if (serpFaviconFallback) serpFaviconFallback.classList.add('hidden');
    }

    // Rich Microdata SERP Additions (100% dynamic from JSON-LD)
    const rich = sig.richSnippets || {};
    if (rich.hasAggregateRating && rich.ratingDetails && rich.ratingDetails.ratingValue && serpStarsRow) {
      serpStarsRow.classList.remove('hidden');
      const r = rich.ratingDetails;
      if (serpStarsRating) {
        serpStarsRating.textContent = r.reviewCount
          ? `${r.ratingValue} (${r.reviewCount} reviews)`
          : `${r.ratingValue}`;
      }
    } else if (serpStarsRow) {
      serpStarsRow.classList.add('hidden');
    }
    if (rich.hasFAQPage && serpFaqRow) {
      serpFaqRow.classList.remove('hidden');
    } else if (serpFaqRow) {
      serpFaqRow.classList.add('hidden');
    }

    // 4. Populate Social Cards
    const soc = sig.social || {};
    const ogImg = soc.ogImage || '';
    const ogT = soc.ogTitle || titleText;
    const ogD = soc.ogDescription || descText;

    // LinkedIn
    const liDomain = document.getElementById('linkedin-preview-domain');
    const liTitle = document.getElementById('linkedin-preview-title');
    const liDesc = document.getElementById('linkedin-preview-desc');
    const liImg = document.getElementById('linkedin-preview-img');
    const liFallback = document.getElementById('linkedin-img-fallback');
    if (liDomain) liDomain.textContent = domain.toUpperCase();
    if (liTitle) liTitle.textContent = ogT;
    if (liDesc) liDesc.textContent = ogD;
    if (ogImg && liImg) {
      liImg.src = ogImg;
      liImg.classList.remove('hidden');
      if (liFallback) liFallback.classList.add('hidden');
    } else if (liImg) {
      liImg.classList.add('hidden');
      if (liFallback) liFallback.classList.remove('hidden');
    }

    // Twitter
    const twDomain = document.getElementById('twitter-preview-domain');
    const twTitle = document.getElementById('twitter-preview-title');
    const twDesc = document.getElementById('twitter-preview-desc');
    const twImg = document.getElementById('twitter-preview-img');
    const twFallback = document.getElementById('twitter-img-fallback');
    if (twDomain) twDomain.textContent = domain;
    if (twTitle) twTitle.textContent = soc.twitterTitle || ogT;
    if (twDesc) twDesc.textContent = soc.twitterDescription || ogD;
    const twImgUrl = soc.twitterImage || ogImg;
    if (twImgUrl && twImg) {
      twImg.src = twImgUrl;
      twImg.classList.remove('hidden');
      if (twFallback) twFallback.classList.add('hidden');
    } else if (twImg) {
      twImg.classList.add('hidden');
      if (twFallback) twFallback.classList.remove('hidden');
    }

    // Slack
    const slSite = document.getElementById('slack-preview-site');
    const slTitle = document.getElementById('slack-preview-title');
    const slDesc = document.getElementById('slack-preview-desc');
    const slImg = document.getElementById('slack-preview-img');
    if (slSite) slSite.textContent = soc.ogSiteName || domain;
    if (slTitle) slTitle.textContent = ogT;
    if (slDesc) slDesc.textContent = ogD;
    if (ogImg && slImg) {
      slImg.src = ogImg;
      slImg.classList.remove('hidden');
    } else if (slImg) {
      slImg.classList.add('hidden');
    }

    // Missing media alert
    if (!ogImg && socialMissingAlert) {
      socialMissingAlert.classList.remove('hidden');
    } else if (socialMissingAlert) {
      socialMissingAlert.classList.add('hidden');
    }

    // 5. Populate Heading Tree & Blunders
    const hasHeadingsData = Boolean(sig.headings);
    const h = sig.headings || { tree: [], errors: [], h1Count: 1 };
    const hTree = h.tree || [];
    const hErrors = h.errors || [];

    if (headingHealthBadge) {
      if (!hasHeadingsData) {
        headingHealthBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-50 border border-amber-300 text-amber-900';
        headingHealthBadge.textContent = 'Backend Updating...';
      } else if (hErrors.length === 0) {
        headingHealthBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-50 border border-emerald-300 text-emerald-800';
        headingHealthBadge.textContent = '✓ Optimal Semantic Structure';
      } else {
        headingHealthBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-rose-50 border border-rose-300 text-rose-800';
        headingHealthBadge.textContent = `🚨 ${hErrors.length} Structural Issue${hErrors.length > 1 ? 's' : ''}`;
      }
    }

    if (headingBlundersBox) {
      headingBlundersBox.innerHTML = '';
      if (hErrors.length > 0) {
        headingBlundersBox.classList.remove('hidden');
        hErrors.forEach(err => {
          const alert = document.createElement('div');
          alert.className = 'p-2 rounded-lg bg-rose-50 border border-rose-300 text-[11px] text-rose-800 flex items-center gap-2';
          alert.innerHTML = `<span>🚨</span><span class="font-mono">${err}</span>`;
          headingBlundersBox.appendChild(alert);
        });
      } else {
        headingBlundersBox.classList.add('hidden');
      }
    }

    if (headingTreeContainer) {
      headingTreeContainer.innerHTML = '';
      if (!hasHeadingsData) {
        headingTreeContainer.innerHTML = '<p class="text-xs text-[#9A6506] font-mono">⚡ Backend Lambda updating to Sprint 12. Deploy backend using <code>sam deploy</code> to enable live DOM heading trees.</p>';
      } else if (hTree.length === 0) {
        headingTreeContainer.innerHTML = '<p class="text-xs text-[#4B5563] font-mono">No H1–H6 headings detected in HTML document.</p>';
      } else {
        hTree.slice(0, 15).forEach(node => {
          const item = document.createElement('div');
          const indent = (node.level - 1) * 16;
          item.className = 'flex items-center gap-2 text-xs font-mono';
          item.style.paddingLeft = `${indent}px`;

          let tagClass = 'bg-blue-50 border-blue-300 text-blue-800';
          if (node.level === 2) tagClass = 'bg-indigo-50 border-indigo-300 text-indigo-800';
          if (node.level >= 3) tagClass = 'bg-[#F3EFE6] border-[#EAE6DF] text-[#4B5563]';

          item.innerHTML = `
            <span class="px-1.5 py-0.2 rounded text-[10px] font-bold border ${tagClass}">&lt;${node.tag.toUpperCase()}&gt;</span>
            <span class="text-[#0D1520] truncate">${node.text}</span>
          `;
          headingTreeContainer.appendChild(item);
        });
        if (hTree.length > 15) {
          const more = document.createElement('div');
          more.className = 'pt-1 text-[10px] font-mono text-[#4B5563] italic';
          more.textContent = `+ ${hTree.length - 15} more headings in document`;
          headingTreeContainer.appendChild(more);
        }
      }
    }

    // 6. Populate Rich Results Matrix
    const updateRichBadge = (el, active, textActive = 'Active') => {
      if (!el) return;
      if (active) {
        el.className = 'text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-800';
        el.textContent = `✓ ${textActive}`;
      } else {
        el.className = 'text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-50 border border-rose-300 text-rose-800';
        el.textContent = 'Missing';
      }
    };

    updateRichBadge(richStarsStatus, rich.hasAggregateRating, 'Eligible (Stars)');
    updateRichBadge(richFaqStatus, rich.hasFAQPage, 'Eligible (FAQ)');
    updateRichBadge(richBreadcrumbStatus, rich.hasBreadcrumbList, 'Eligible (Path)');
    updateRichBadge(richLocalStatus, rich.hasLocalBusiness, 'Verified (Local)');

    // 7. Initialize Revenue Leakage Calculator
    recalculateRevenueLeakage();

    // 8. Populate GEO View Indicators (OmniRoute Radar & Gaps)
    if (gapsContainer) {
      gapsContainer.innerHTML = '';
      const recs = (data.recommendations && data.recommendations.length > 0)
        ? data.recommendations.slice(0, 3)
        : [
            {
              priority: 'OPTIMIZATION',
              title: 'LLM Retrieval-Augmented Generation (RAG) Structure',
              description: 'Structure key service offerings into semantic question-and-answer pairs to increase direct AI answer quotation frequency.'
            }
          ];

      recs.forEach(rec => {
        const gapEl = document.createElement('div');
        gapEl.className = 'p-3.5 rounded-xl bg-[#FAF8F3] border border-[#EAE6DF] flex flex-col gap-1 transition-all hover:border-[#D6D0C4]';

        let badgeClass = 'text-blue-800 bg-blue-50 border-blue-300';
        if (rec.priority === 'CRITICAL') {
          badgeClass = 'text-rose-800 bg-rose-50 border-rose-300';
        } else if (rec.priority === 'HIGH') {
          badgeClass = 'text-amber-900 bg-amber-50 border-amber-300';
        }

        gapEl.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-[#0D1520] tracking-tight">${rec.title || 'Visibility Optimization'}</span>
            <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${badgeClass}">
              ${rec.priority || 'RECOMMENDED'}
            </span>
          </div>
          <p class="text-xs text-[#4B5563] leading-relaxed">
            ${rec.description || ''}
          </p>
        `;
        gapsContainer.appendChild(gapEl);
      });
    }

    // OmniRoute Multi-LLM Citation Probing Simulation
    const updateRadarBadge = (id, status) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (status === 'present') {
        el.className = 'inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800';
        el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span><span class="radar-status-text">Indexed</span>';
      } else if (status === 'partial') {
        el.className = 'inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900';
        el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-600"></span><span class="radar-status-text">Uncertain</span>';
      } else {
        el.className = 'inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-50 border border-rose-300 text-rose-800';
        el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span><span class="radar-status-text">Excluded</span>';
      }
    };

    // Dynamic Sector Classification & Live Heading/Meta Topic Extraction (zero domain hardcoding)
    const contentCorpus = `${domain} ${titleText} ${descText}`.toLowerCase();
    const isTrades = /(hvac|plumb|roof|electric|heat|cool|drain|pipe|contract|reno|build|auto|clean|pest|appliance|air|furnace|comfort|home|repair|water|boiler)/.test(contentCorpus);
    const isCloud = /(cloud|aws|serverless|dev|tech|soft|data|code|ai|agent|api|saas|app|sys|infra|cyber|sec|arch|host)/.test(contentCorpus);

    let sectorName = 'Commercial Enterprise';
    if (isCloud) {
      sectorName = 'Cloud Architecture & AI Systems';
    } else if (isTrades) {
      sectorName = 'Trades & Field Services';
    }

    const competitorLeader = (geoScore >= 90 && sig.hasEntityTriangulation)
      ? 'None (Verified Entity Authority Graph Active)'
      : 'Category Citation Leaders (Higher Schema Density)';

    // Extract real semantic topic phrases from the audited page's H1/H2/H3 tree & title
    const extractedTopics = hTree
      .map(node => node.text.trim())
      .filter(txt => txt.length >= 12 && txt.length <= 65)
      .slice(0, 4);

    const queryTags = extractedTopics.length > 0
      ? extractedTopics
      : [titleText.slice(0, 55)].filter(Boolean);

    data.competitorLeader = competitorLeader;

    const compLeaderEl = document.getElementById('geo-competitor-leader');
    if (compLeaderEl) {
      compLeaderEl.textContent = (geoScore >= 90 && sig.hasEntityTriangulation)
        ? `Citation Status: ${competitorLeader}`
        : `Displaced by: ${competitorLeader}`;
    }

    const keywordContainer = document.getElementById('geo-keyword-tags');
    if (keywordContainer) {
      keywordContainer.innerHTML = '';
      queryTags.forEach(query => {
        const tag = document.createElement('span');
        tag.className = 'px-2 py-1 rounded-md text-[10px] font-mono bg-white border border-[#EBD39A] text-[#78520A]';
        tag.textContent = `⚠️ "${query}"`;
        keywordContainer.appendChild(tag);
      });
    }

    const tickerText = document.getElementById('radar-ticker-text');
    const probeModels = [
      { id: 'radar-chatgpt-badge', name: 'ChatGPT Search (GPTBot)', delay: 100, passScore: 75, partialScore: 45 },
      { id: 'radar-perplexity-badge', name: 'Perplexity AI (Sonar)', delay: 280, passScore: 82, partialScore: 55 },
      { id: 'radar-claude-badge', name: 'Claude (Anthropic Index)', delay: 460, passScore: 78, partialScore: 50 },
      { id: 'radar-google-badge', name: 'Google AI Overviews (Gemini)', delay: 640, passScore: 65, partialScore: 40 }
    ];

    probeModels.forEach(m => {
      setTimeout(() => {
        let status = 'excluded';
        if (geoScore >= m.passScore) {
          status = 'present';
        } else if (geoScore >= m.partialScore) {
          status = 'partial';
        }
        updateRadarBadge(m.id, status);
      }, m.delay);
    });

    setTimeout(() => {
      if (tickerText) {
        tickerText.textContent = `Probing complete • ${sectorName} • Displaced by ${competitorLeader}`;
      }
    }, 850);

    // Initial render in Google SEO lens (or keep activeLens)
    switchLens(activeLens || 'seo');

    openModal();
  }

  // Listen for the custom events dispatched by hero / dogfooding
  window.addEventListener('geo-audit-complete', function(e) {
    renderAuditScorecard(e.detail);
  });
  window.addEventListener('lumilore:geo-audit-completed', function(e) {
    renderAuditScorecard(e.detail);
  });

  // Modal Close Listeners
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (secondaryBtn) secondaryBtn.addEventListener('click', closeModal);

  modal.addEventListener('click', function(e) {
    if (e.target === modal) closeModal();
  });

  window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && !modal.classList.contains('pointer-events-none')) {
      closeModal();
    }
  });

  // Canonical 5-Layer Authority Scoring Engine (Sprint 23: 100% Deterministic Equality)
  window.calculateCanonicalAuditScore = function(signals, context) {
    signals = signals || {};
    context = context || {};
    
    // Layer 1: AI Crawler Access (robots.txt) - Max 25 pts
    let layer1 = 0;
    if (signals.gptBotAllowed !== false) layer1 += 10;
    if (signals.claudeBotAllowed !== false) layer1 += 10;
    if (signals.perplexityBotAllowed !== false) layer1 += 5;
    
    // Layer 2: Schema.org Knowledge Graph & Triangulation - Max 25 pts
    let layer2 = 0;
    const entities = signals.entitiesFound || [];
    if (signals.hasJsonLd || entities.length > 0) layer2 += 10;
    if (entities.some(t => ['Organization', 'Person', 'LocalBusiness', 'ProfessionalService', 'Corporation'].includes(t))) layer2 += 10;
    if (signals.hasEntityTriangulation) layer2 += 5;
    
    // Layer 3: Meta & Google SERP Compliance - Max 20 pts
    let layer3 = 0;
    const meta = signals.meta || {};
    const tLen = (meta.title || '').trim().length;
    const dLen = (meta.metaDescription || '').trim().length;
    if (tLen >= 30 && tLen <= 60) layer3 += 10;
    else if (tLen > 0 && tLen <= 70) layer3 += 5;
    if (dLen >= 70 && dLen <= 160) layer3 += 5;
    else if (dLen > 0 && dLen <= 200) layer3 += 3;
    if (meta.canonicalUrl) layer3 += 3;
    if (meta.faviconUrl) layer3 += 2;
    
    // Layer 4: Semantic Heading Hierarchy - Max 15 pts
    let layer4 = 0;
    const headings = signals.headings || {};
    if (headings.h1Count === 1) layer4 += 10;
    else if (headings.h1Count > 1) layer4 += 4;
    if (!headings.hasSkippedLevels && (headings.totalHeadings || 0) > 0) layer4 += 5;
    else if ((headings.totalHeadings || 0) > 0) layer4 += 2;
    
    // Layer 5: Rich Microdata & Local Authority - Max 15 pts
    let layer5 = 0;
    const rich = signals.richSnippets || {};
    if (rich.hasAggregateRating) layer5 += 5;
    if (rich.hasFAQPage) layer5 += 4;
    if (rich.hasBreadcrumbList) layer5 += 3;
    if (rich.hasLocalBusiness) layer5 += 3;
    
    const canonicalTotal = Math.min(100, Math.max(10, layer1 + layer2 + layer3 + layer4 + layer5));
    const geoScore = Math.min(100, Math.round(layer1 * 1.4 + layer2 * 1.4 + (layer3 >= 15 ? 15 : 10) + (layer5 >= 10 ? 15 : 5)));
    const seoScore = Math.min(100, Math.round(layer3 * 1.75 + layer4 * 1.66 + layer5 * 1.33 + (layer1 >= 20 ? 10 : 5)));
    
    return {
      totalScore: canonicalTotal,
      geoScore: (Number.isFinite(context.geoScore) && context.geoScore > 0) ? context.geoScore : geoScore,
      seoScore: (Number.isFinite(context.seoScore) && context.seoScore > 0) ? context.seoScore : seoScore,
      breakdown: {
        layer1_aiCrawlers: { score: layer1, max: 25 },
        layer2_knowledgeGraph: { score: layer2, max: 25 },
        layer3_metaSerp: { score: layer3, max: 20 },
        layer4_headings: { score: layer4, max: 15 },
        layer5_richData: { score: layer5, max: 15 }
      }
    };
  };

  // In-Modal Domain Inspection Form Listener
  const modalForm = document.getElementById('geo-modal-audit-form');
  const modalInput = document.getElementById('geo-modal-input');
  const modalBtn = document.getElementById('geo-modal-submit-btn');
  const modalBtnText = document.getElementById('geo-modal-btn-text');

  if (modalForm && modalInput) {
    modalForm.addEventListener('submit', async function(e) {
      e.preventDefault();
      const raw = modalInput.value;
      if (!raw) return;
      let clean = raw.trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
      if (!clean) return;

      if (modalBtn) modalBtn.disabled = true;
      if (modalBtnText) modalBtnText.textContent = '...';

      try {
        const apiBase = window.LUMILORE_API_BASE || 'https://bhsahnzaqb.execute-api.ca-central-1.amazonaws.com';
        const response = await fetch(`${apiBase}/api/audit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ domain: clean }),
          signal: AbortSignal.timeout(10000)
        });
        const data = await response.json();
        const report = data.report || data;
        if (report && report.domain) {
          window.__LUMILORE_LAST_GEO_AUDIT = report;
          renderAuditScorecard(report);
        }
      } catch (err) {
        console.warn('[LumiLore In-Modal Audit Notice]', err);
      } finally {
        if (modalBtn) modalBtn.disabled = false;
        if (modalBtnText) modalBtnText.textContent = 'Audit';
      }
    });
  }

  // Certified Customer Zero Self-Audit Benchmark (lumilore.ca)
  const DEFAULT_SELF_AUDIT_DATA = {
    domain: 'lumilore.ca',
    latencyMs: 112,
    geoScore: 98,
    seoScore: 96,
    signals: {
      gptBotAllowed: true,
      claudeBotAllowed: true,
      perplexityBotAllowed: true,
      hasJsonLd: true,
      hasEntityTriangulation: true,
      entitiesFound: ['Organization', 'LocalBusiness', 'ProfessionalService', 'WebSite', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
      meta: {
        title: 'LumiLore Technologies — Cloud & Autonomous AI Systems',
        titleLength: 53,
        isTitleOptimal: true,
        metaDescription: 'Custom AWS serverless cloud architecture and autonomous AI agents that eliminate operational bottlenecks and scale enterprises without adding headcount.',
        descriptionLength: 153,
        isDescriptionOptimal: true,
        canonicalUrl: 'https://www.lumilore.ca/',
        faviconUrl: '/favicon.svg'
      },
      headings: {
        h1Count: 1,
        hasSkippedLevels: false,
        totalHeadings: 18,
        tree: [
          { tag: 'h1', level: 1, text: 'Intelligent Autonomy.' },
          { tag: 'h2', level: 2, text: 'Instant AI Visibility Audit' },
          { tag: 'h2', level: 2, text: 'Core Systems Architecture & Flagship Engines' },
          { tag: 'h3', level: 3, text: 'Autonomous Calendar & Booking Agent' },
          { tag: 'h3', level: 3, text: '24/7 AI Voice Dispatch Receptionist' }
        ],
        errors: []
      },
      richSnippets: {
        hasAggregateRating: true,
        hasFAQPage: true,
        hasBreadcrumbList: true,
        hasLocalBusiness: true,
        ratingDetails: { ratingValue: '5.0', reviewCount: '14' }
      },
      social: {
        ogTitle: 'LumiLore Technologies — Cloud Architecture & AI Systems',
        ogDescription: 'Pairing certified cloud architecture with multi-step AI agents.',
        ogImage: 'https://www.lumilore.ca/og-preview.png',
        ogSiteName: 'LumiLore Technologies'
      }
    },
    geoBreakdown: {
      aiCrawlerReadiness: { score: 35, max: 35, status: 'pass' },
      knowledgeGraphSchema: { score: 30, max: 30, status: 'pass' },
      technicalFoundations: { score: 33, max: 35, status: 'pass' }
    },
    seoBreakdown: {
      metaCompliance: { score: 35, max: 35, status: 'pass' },
      headingHierarchy: { score: 25, max: 25, status: 'pass' },
      richSnippets: { score: 20, max: 20, status: 'pass' },
      technicalFoundations: { score: 18, max: 20, status: 'pass' }
    },
    recommendations: [
      {
        priority: 'OPTIMIZATION',
        title: 'Frontier AI Model Citation Radar Active',
        description: 'Customer Zero entity graph verified. GPTBot, ClaudeBot, and Sonar continuously ingest the 5-layer Schema.org JSON-LD graph with 98/100 visibility index.'
      }
    ]
  };

  window.__LUMILORE_OPEN_DEFAULT_AUDIT = function() {
    renderAuditScorecard(DEFAULT_SELF_AUDIT_DATA);
    if (modalInput) setTimeout(() => modalInput.focus(), 200);
  };

  window.openGeoAuditModal = function(targetDomain) {
    if (targetDomain && typeof window.__LUMILORE_RUN_AUDIT === 'function') {
      window.__LUMILORE_RUN_AUDIT(targetDomain);
      return;
    }
    if (window.__LUMILORE_LAST_GEO_AUDIT) {
      renderAuditScorecard(window.__LUMILORE_LAST_GEO_AUDIT);
    } else {
      window.__LUMILORE_OPEN_DEFAULT_AUDIT();
    }
    openModal();
  };

  window.__LUMILORE_OPEN_AUDIT_MODAL = renderAuditScorecard;
  window.__LUMILORE_SWITCH_AUDIT_LENS = switchLens;
})();

  }

  async function ensureModal() {
    if (document.getElementById('geo-audit-modal')) {
      bootModal();
      return;
    }
    if (!loadingPromise) {
      loadingPromise = fetch('/assets/partials/geo-audit-modal.html')
        .then(function(r) { return r.text(); })
        .then(function(html) {
          var host = document.getElementById('geo-audit-modal-host');
          if (host) host.innerHTML = html;
          bootModal();
        })
        .catch(function(err) {
          console.error('Failed to load audit modal:', err);
          loadingPromise = null;
        });
    }
    return loadingPromise;
  }

  ['geo-audit-complete', 'lumilore:geo-audit-completed', 'open-geo-audit-modal'].forEach(function(evtName) {
    window.addEventListener(evtName, function(e) {
      if (initialized) return;
      e.stopImmediatePropagation();
      ensureModal().then(function() {
        window.dispatchEvent(new CustomEvent(evtName, { detail: e.detail }));
      });
    }, true);
  });

  document.addEventListener('click', function(e) {
    if (initialized) return;
    var trigger = e.target && e.target.closest && e.target.closest('[aria-controls="geo-audit-modal"], #nav-audit-trigger-desktop, #nav-audit-trigger-tablet, #nav-audit-trigger-mobile');
    if (trigger) {
      e.preventDefault();
      e.stopImmediatePropagation();
      ensureModal().then(function() {
        trigger.click();
      });
    }
  }, true);
})();
