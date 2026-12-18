      (function initLumiBotTerminal() {
      const launcherBtn = document.getElementById('lumibot-launcher-btn');
      const tooltip = document.getElementById('lumibot-launcher-tooltip');
      const modal = document.getElementById('lumibot-terminal-modal');
      const closeBtn = document.getElementById('lumibot-close-btn');
      const resetBtn = document.getElementById('lumibot-reset-btn');
      const iconOpen = document.getElementById('lumibot-launcher-icon-open');
      const iconClose = document.getElementById('lumibot-launcher-icon-close');
      const chatForm = document.getElementById('lumibot-chat-form');
      const chatInput = document.getElementById('lumibot-chat-input');
      const sendBtn = document.getElementById('lumibot-send-btn');
      const transcript = document.getElementById('lumibot-chat-transcript');
      const typingIndicator = document.getElementById('lumibot-typing-indicator');
      const quickPills = document.querySelectorAll('.lumibot-quick-pill');

      const INITIAL_GREETING_HTML = `
        <div class="flex items-start gap-2.5">
          <div class="w-7 h-7 rounded-lg bg-[#F7E8C4] border border-[#EBD39A] flex items-center justify-center shrink-0 text-[#78520A] text-xs font-mono font-bold">
            LB
          </div>
          <div class="p-3.5 rounded-2xl rounded-tl-sm bg-[#FAF8F3] border border-[#EAE6DF] text-xs text-[#1F2937] leading-relaxed font-sans shadow-xs">
            <div class="text-[10px] font-mono font-semibold text-[#78520A] uppercase tracking-wider mb-1">
              LumiBot &bull; Principal AI Solutions Architect
            </div>
            <p>
              Greetings. I am LumiBot, Principal AI Solutions Architect at LumiLore. Whether you are exploring event-driven AWS serverless architecture or deploying 24/7 autonomous voice dispatch for trade operations, I can assist. What are we architecting today?
            </p>
          </div>
        </div>
      `;

      let isOpen = false;
      let isGenerating = false;
      const conversationHistory = [];

      function scrollToBottom() {
        if (transcript) {
          requestAnimationFrame(() => {
            transcript.scrollTop = transcript.scrollHeight;
          });
        }
      }

      function showTypingIndicator(show) {
        if (!typingIndicator) return;
        if (show) {
          typingIndicator.classList.remove('hidden');
          typingIndicator.classList.add('flex');
          scrollToBottom();
        } else {
          typingIndicator.classList.remove('flex');
          typingIndicator.classList.add('hidden');
        }
      }

      // Safe Markdown-style Link & Typography Parser (TASK-5.5.2)
      function formatLumiBotReply(text) {
        if (!text) return '';
        let safeText = text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

        // Convert bold: **text** -> <strong>
        safeText = safeText.replace(/\*\*(.*?)\*\*/g, '<strong class="text-[#0D1520] font-semibold">$1</strong>');

        // Convert inline code: `code` -> <code>
        safeText = safeText.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-[#F3EFE6] border border-[#EAE6DF] font-mono text-[10px] text-[#78520A]">$1</code>');

        // Convert markdown links: [Label](url) -> High-contrast action pill buttons
        safeText = safeText.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (match, label, url) {
          const isInternal = url.startsWith('/') || url.includes('lumilore.ca');
          const targetAttr = isInternal ? '' : 'target="_blank" rel="noopener noreferrer"';
          return `<a href="${url}" ${targetAttr} class="inline-flex items-center gap-1 px-2.5 py-1 my-1 rounded-lg bg-[#EEF3FE] hover:bg-[#2563EB] text-[#1E40AF] hover:text-white border border-[#BFD3FA] font-mono text-[11px] font-bold transition-all shadow-xs"><span>${label}</span><span class="text-[9px]">↗</span></a>`;
        });

        // Convert double & single line breaks
        safeText = safeText.replace(/\n\n/g, '<div class="h-2"></div>').replace(/\n/g, '<br/>');

        return safeText;
      }

      function appendUserMessage(text) {
        if (!transcript) return;
        const bubble = document.createElement('div');
        bubble.className = 'flex items-start justify-end gap-2.5';
        const safeText = text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');

        bubble.innerHTML = `
          <div class="p-3.5 rounded-2xl rounded-tr-sm bg-[#EEF3FE] border border-[#BFD3FA] text-xs text-[#0D1520] leading-relaxed font-sans shadow-xs max-w-[85%]">
            <div class="text-[9px] font-mono text-[#1E40AF] uppercase tracking-wider mb-1 text-right">
              YOU
            </div>
            <p>${safeText}</p>
          </div>
          <div class="w-7 h-7 rounded-lg bg-[#F3EFE6] border border-[#EAE6DF] flex items-center justify-center shrink-0 text-[#0D1520] text-xs font-mono font-bold">
            👤
          </div>
        `;
        transcript.appendChild(bubble);
        scrollToBottom();
      }

      function appendLumiBotMessage(rawText, mode = 'bedrock') {
        if (!transcript) return;
        const formatted = formatLumiBotReply(rawText);
        const bubble = document.createElement('div');
        bubble.className = 'flex items-start gap-2.5';
        const badgeText = mode === 'resilience' ? 'RESILIENCE' : 'BEDROCK';
        const badgeClass = mode === 'resilience' ? 'text-[#78520A] bg-[#FBF3DF] border-[#EBD39A]' : 'text-[#1E40AF] bg-[#EEF3FE] border-[#BFD3FA]';

        bubble.innerHTML = `
          <div class="w-7 h-7 rounded-lg bg-[#F7E8C4] border border-[#EBD39A] flex items-center justify-center shrink-0 text-[#78520A] text-xs font-mono font-bold">
            LB
          </div>
          <div class="p-3.5 rounded-2xl rounded-tl-sm bg-[#FAF8F3] border border-[#EAE6DF] text-xs text-[#1F2937] leading-relaxed font-sans shadow-xs max-w-[88%]">
            <div class="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-[#EAE6DF]">
              <span class="text-[10px] font-mono font-semibold text-[#78520A] uppercase tracking-wider">
                LumiBot AI
              </span>
              <span class="text-[8px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded border ${badgeClass}">
                ${badgeText}
              </span>
            </div>
            <div class="leading-relaxed space-y-2">
              ${formatted}
            </div>
          </div>
        `;
        transcript.appendChild(bubble);
        scrollToBottom();
      }

      async function handleChatSubmit(e) {
        if (e) e.preventDefault();
        const text = (chatInput?.value || '').trim();
        if (!text || isGenerating) return;

        isGenerating = true;
        if (chatInput) chatInput.value = '';
        if (sendBtn) sendBtn.disabled = true;
        if (chatInput) chatInput.disabled = true;

        appendUserMessage(text);
        showTypingIndicator(true);

        const currentLens = document.documentElement.getAttribute('data-lens') || 'corporate';

        try {
          const apiBase = window.LUMILORE_API_BASE || 'https://bhsahnzaqb.execute-api.ca-central-1.amazonaws.com';
          const response = await fetch(`${apiBase}/api/chat`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify({
              message: text,
              history: conversationHistory,
              lens: currentLens
            }),
            signal: AbortSignal.timeout(15000)
          });

          showTypingIndicator(false);

          if (response.ok) {
            const data = await response.json();
            const reply = data.reply || 'Architecture evaluation complete.';
            conversationHistory.push({ role: 'user', content: text });
            conversationHistory.push({ role: 'assistant', content: reply });
            appendLumiBotMessage(reply, data.mode || 'bedrock');
          } else {
            appendLumiBotMessage(
              "I encountered a temporary service limitation connecting to Amazon Bedrock. Our human principal architects are on standby: email info@lumilore.ca or [Schedule an Architecture Consultation](/contact/?source=lumibot_chat).",
              "resilience"
            );
          }
        } catch (err) {
          showTypingIndicator(false);
          console.warn('[LumiBot Live Chat Notice]', err);
          appendLumiBotMessage(
            "Connection to cloud runtime unavailable in current environment. You can reach our engineering leadership directly at info@lumilore.ca or [Reserve a Guaranteed Discovery Session](/contact/?source=lumibot_offline).",
            "resilience"
          );
        } finally {
          isGenerating = false;
          if (sendBtn) sendBtn.disabled = false;
          if (chatInput) {
            chatInput.disabled = false;
            chatInput.focus();
          }
        }
      }

      function openTerminal() {
        if (!modal) return;
        isOpen = true;
        modal.classList.remove('scale-95', 'opacity-0', 'pointer-events-none', 'translate-y-4');
        modal.classList.add('scale-100', 'opacity-100', 'pointer-events-auto', 'translate-y-0');
        modal.removeAttribute('inert');
        modal.inert = false;
        modal.setAttribute('aria-hidden', 'false');
        if (launcherBtn) launcherBtn.setAttribute('aria-expanded', 'true');
        if (iconOpen) iconOpen.classList.add('hidden');
        if (iconClose) iconClose.classList.remove('hidden');
        if (tooltip) tooltip.classList.add('hidden');
        setTimeout(() => {
          if (chatInput) chatInput.focus();
        }, 150);
      }

      function closeTerminal() {
        if (!modal) return;
        isOpen = false;
        modal.classList.remove('scale-100', 'opacity-100', 'pointer-events-auto', 'translate-y-0');
        modal.classList.add('scale-95', 'opacity-0', 'pointer-events-none', 'translate-y-4');
        modal.setAttribute('aria-hidden', 'true');
        modal.setAttribute('inert', '');
        modal.inert = true;
        if (launcherBtn) {
          launcherBtn.setAttribute('aria-expanded', 'false');
          launcherBtn.focus();
        }
        if (iconOpen) iconOpen.classList.remove('hidden');
        if (iconClose) iconClose.classList.add('hidden');
        if (tooltip) tooltip.classList.remove('hidden');
      }

      function toggleTerminal() {
        if (isOpen) {
          closeTerminal();
        } else {
          openTerminal();
        }
      }

      if (launcherBtn) {
        launcherBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleTerminal();
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeTerminal();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          conversationHistory.length = 0;
          if (transcript) {
            transcript.innerHTML = INITIAL_GREETING_HTML;
          }
          if (chatInput) {
            chatInput.value = '';
            chatInput.focus();
          }
        });
      }

      if (chatForm) {
        chatForm.addEventListener('submit', handleChatSubmit);
      }

      // Close on Escape key press
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen) {
          closeTerminal();
        }
      });

      // Close when clicking outside of modal & launcher
      document.addEventListener('click', (e) => {
        if (!isOpen) return;
        if (modal && !modal.contains(e.target) && launcherBtn && !launcherBtn.contains(e.target)) {
          closeTerminal();
        }
      });

      // Quick pills auto-populate and dispatch
      quickPills.forEach(pill => {
        pill.addEventListener('click', () => {
          const prompt = pill.getAttribute('data-prompt');
          if (prompt) {
            if (chatInput) chatInput.value = prompt;
            handleChatSubmit();
          }
        });
      });

      // Expose globally for cross-module integration
      window.openLumiBot = openTerminal;
      window.closeLumiBot = closeTerminal;
      window.toggleLumiBot = toggleTerminal;
      window.sendLumiBotMessage = function (msg) {
        if (!isOpen) openTerminal();
        if (chatInput) chatInput.value = msg;
        handleChatSubmit();
      };
    })();

  <!-- Swiper Guarded Initialization (Lazy-loaded only if .solutions-slider exists) -->
      (function initSwiperGuard() {
      const sliderEl = document.querySelector('.solutions-slider');
      if (sliderEl) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css';
        document.head.appendChild(link);

        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js';
        script.onload = function () {
          if (typeof Swiper !== 'undefined') {
            new Swiper('.solutions-slider', {
              effect: 'slide',
              grabCursor: true,
              centeredSlides: true,
              slidesPerView: 1,
              breakpoints: { 768: { slidesPerView: 2 }, 1024: { slidesPerView: 3 } },
              spaceBetween: 24,
              loop: true,
              speed: 1000,
              autoplay: { delay: 3500, disableOnInteraction: false, pauseOnMouseEnter: true },
              pagination: { el: '.swiper-pagination', clickable: true },
              navigation: { nextEl: '.swiper-button-next', prevEl: '.swiper-button-prev' }
            });
          }
        };
        document.body.appendChild(script);
      }
    })();

    // Initialize Card Flip Logic (Layer 4: WCAG 2.1 AA ARIA Compliance)
    document.querySelectorAll('.origin-card').forEach(card => {
      const btn = card.querySelector('.toggle-tech-btn');
      const execBtn = card.querySelector('.toggle-exec-btn');
      const execView = card.querySelector('.executive-view');
      const techView = card.querySelector('.engineer-view');

      if (btn && execView && techView) {
        btn.setAttribute('role', 'button');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Switch to technical engineering view');
        btn.addEventListener('click', () => {
          execView.style.opacity = '0';
          execView.style.pointerEvents = 'none';
          execView.style.transform = 'translateY(-10px)';
          execView.setAttribute('aria-hidden', 'true');

          techView.style.opacity = '1';
          techView.style.pointerEvents = 'auto';
          techView.style.transform = 'translateY(0)';
          techView.setAttribute('aria-hidden', 'false');
          btn.setAttribute('aria-expanded', 'true');
          if (execBtn) execBtn.setAttribute('aria-expanded', 'true');
        });
      }

      if (execBtn && execView && techView) {
        execBtn.setAttribute('role', 'button');
        execBtn.setAttribute('aria-expanded', 'true');
        execBtn.setAttribute('aria-label', 'Switch to executive ROI summary view');
        execBtn.addEventListener('click', () => {
          techView.style.opacity = '0';
          techView.style.pointerEvents = 'none';
          techView.style.transform = 'translateY(10px)';
          techView.setAttribute('aria-hidden', 'true');

          execView.style.opacity = '1';
          execView.style.pointerEvents = 'auto';
          execView.style.transform = 'translateY(0)';
          execView.setAttribute('aria-hidden', 'false');
          execBtn.setAttribute('aria-expanded', 'false');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
      }
    });

  <!-- Mobile Menu & Global DOM Listener Engine (Minified) -->
      document.addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('mobile-menu-btn'),m=document.getElementById('mobile-menu'),h=document.querySelector('header');if(b&&m&&h){m.setAttribute('aria-hidden','true');b.addEventListener('click',()=>{m.classList.toggle('hidden');const isH=m.classList.contains('hidden');b.setAttribute('aria-expanded',(!isH).toString());m.setAttribute('aria-hidden',isH.toString());if(isH){h.classList.add('rounded-full');h.classList.remove('rounded-3xl');}else{h.classList.remove('rounded-full');h.classList.add('rounded-3xl');if(typeof window.updateMasterSwitcherUI==='function')requestAnimationFrame(window.updateMasterSwitcherUI);}});m.querySelectorAll('a').forEach(a=>{a.addEventListener('click',()=>{m.classList.add('hidden');b.setAttribute('aria-expanded','false');m.setAttribute('aria-hidden','true');h.classList.add('rounded-full');h.classList.remove('rounded-3xl');});});[{b:document.getElementById('mobile-solutions-btn'),p:document.getElementById('mobile-solutions-panel'),c:document.getElementById('mobile-solutions-chevron')},{b:document.getElementById('mobile-cases-btn'),p:document.getElementById('mobile-cases-panel'),c:document.getElementById('mobile-cases-chevron')},{b:document.getElementById('mobile-insights-btn'),p:document.getElementById('mobile-insights-panel'),c:document.getElementById('mobile-insights-chevron')}].filter(x=>x.b&&x.p).forEach(({b:ab,p:ap,c:ac})=>{ab.addEventListener('click',e=>{e.stopPropagation();const o=ab.getAttribute('aria-expanded')==='true';ab.setAttribute('aria-expanded',(!o).toString());ap.classList.toggle('hidden');if(ac)ac.classList.toggle('rotate-180');});});}document.querySelectorAll('a[target="_blank"]').forEach(a=>{const r=a.getAttribute('rel')||'';if(!r.includes('noopener'))a.setAttribute('rel',(r+' noopener noreferrer').trim());});document.querySelectorAll('header a[href*="#"]').forEach(l=>{l.addEventListener('click',e=>{const hf=l.getAttribute('href');if(!hf||!hf.includes('#'))return;const t=document.getElementById(hf.substring(hf.indexOf('#')+1));if(t){e.preventDefault();history.pushState(null,'','#'+t.id);t.scrollIntoView({behavior:'smooth'});}});});});

  <!-- Hyper-Premium Magnetic Buttons Engine (Layer 2: Apple/Linear Physics Polish) -->
      (function initMagneticButtons() {
      // Execute only on desktop pointer devices without reduced motion preference
      if (!window.matchMedia('(pointer: fine)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const SELECTORS = '.glow-amber-cta, .circuit-border, #card-audio-btn, [data-magnetic]';

      function attachMagnetic(el) {
        if (!el || el.dataset.magneticAttached) return;
        el.dataset.magneticAttached = 'true';

        let bounds = null;
        let isHovered = false;
        let rafId = null;
        let targetX = 0;
        let targetY = 0;
        let currentX = 0;
        let currentY = 0;

        function updatePosition() {
          if (!isHovered) return;
          // Interpolate with fluid spring physics
          currentX += (targetX - currentX) * 0.22;
          currentY += (targetY - currentY) * 0.22;
          el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;

          // Subtle internal parallax for inner text / icons
          const inner = el.querySelector('span, svg');
          if (inner) {
            inner.style.transform = `translate3d(${(currentX * 0.2).toFixed(2)}px, ${(currentY * 0.2).toFixed(2)}px, 0)`;
          }

          if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
            rafId = requestAnimationFrame(updatePosition);
          } else {
            rafId = null;
          }
        }

        el.addEventListener('pointerenter', () => {
          bounds = el.getBoundingClientRect();
          isHovered = true;
          el.style.transition = 'box-shadow 0.3s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
        }, { passive: true });

        el.addEventListener('pointermove', (e) => {
          if (!isHovered) return;
          if (!bounds) bounds = el.getBoundingClientRect();
          const relX = e.clientX - bounds.left - bounds.width / 2;
          const relY = e.clientY - bounds.top - bounds.height / 2;
          // Pull strength factor: 0.28
          targetX = relX * 0.28;
          targetY = relY * 0.28;

          if (!rafId) {
            rafId = requestAnimationFrame(updatePosition);
          }
        }, { passive: true });

        el.addEventListener('pointerleave', () => {
          isHovered = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          targetX = 0;
          targetY = 0;
          currentX = 0;
          currentY = 0;

          // Smoothly spring back to origin
          el.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
          el.style.transform = 'translate3d(0, 0, 0)';

          const inner = el.querySelector('span, svg');
          if (inner) {
            inner.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
            inner.style.transform = 'translate3d(0, 0, 0)';
            setTimeout(() => {
              if (inner) inner.style.transition = '';
            }, 450);
          }

          setTimeout(() => {
            if (!isHovered && el) el.style.transition = '';
          }, 450);
        });
      }

      function init() {
        document.querySelectorAll(SELECTORS).forEach(attachMagnetic);
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
      } else {
        init();
      }

      // Re-scan if dynamic elements appear
      window.addEventListener('load', init);
    })();

  <!-- Instant Page Prefetch Engine (Task 1.3) -->
      (function () {
      // Respect user's data-saver preference
      if (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType))) {
        return;
      }

      const prefetchedUrls = new Set();
      const INTENT_THRESHOLD_MS = 50;
      let hoverTimer = null;

      function prefetch(url) {
        if (!url || prefetchedUrls.has(url)) return;
        prefetchedUrls.add(url);

        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = url;
        link.as = 'document';
        document.head.appendChild(link);
      }

      function isInternalLink(anchor) {
        if (!anchor || !anchor.href) return false;
        const href = anchor.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) {
          return false;
        }
        try {
          const url = new URL(anchor.href, window.location.origin);
          return url.origin === window.location.origin && url.pathname !== window.location.pathname;
        } catch {
          return false;
        }
      }

      function initPrefetcher() {
        // Listen on document for mouseover with 50ms intent threshold
        document.addEventListener('mouseover', (e) => {
          const anchor = e.target.closest('a');
          if (!anchor || !isInternalLink(anchor)) return;

          const targetUrl = anchor.href;
          if (prefetchedUrls.has(targetUrl)) return;

          hoverTimer = setTimeout(() => {
            prefetch(targetUrl);
          }, INTENT_THRESHOLD_MS);
        }, { passive: true });

        // Cancel if user swipes away before 50ms threshold
        document.addEventListener('mouseout', (e) => {
          const anchor = e.target.closest('a');
          if (anchor && hoverTimer) {
            clearTimeout(hoverTimer);
            hoverTimer = null;
          }
        }, { passive: true });

        // Touchstart prefetch for instant mobile responsiveness
        document.addEventListener('touchstart', (e) => {
          const anchor = e.target.closest('a');
          if (anchor && isInternalLink(anchor)) {
            prefetch(anchor.href);
          }
        }, { passive: true });
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPrefetcher);
      } else {
        initPrefetcher();
      }
    })();

  <!-- Central Master Audience Lens State Controller (Phase 2 Task 2.3) -->
      (function initMasterLensController() {
      var currentLens = document.documentElement.getAttribute('data-lens') || 'corporate';

      function updateSwitcherUI(lens) {
        // 1. Desktop Switcher elements (Batch geometric reads before DOM writes to prevent forced reflow)
        var corpBtn = document.getElementById('master-btn-corporate');
        var tradeBtn = document.getElementById('master-btn-trades');
        var indicator = document.getElementById('master-lens-indicator');

        if (corpBtn && tradeBtn && indicator) {
          var isCorp = lens === 'corporate';
          var targetBtn = isCorp ? corpBtn : tradeBtn;
          var targetLeft = targetBtn.offsetLeft + 'px';
          var targetWidth = targetBtn.offsetWidth + 'px';

          indicator.classList.remove('opacity-0');
          corpBtn.setAttribute('aria-pressed', isCorp ? 'true' : 'false');
          tradeBtn.setAttribute('aria-pressed', isCorp ? 'false' : 'true');

          if (isCorp) {
            corpBtn.classList.add('lens-btn-gold-active');
            corpBtn.classList.remove('lens-btn-gold-inactive');
            tradeBtn.classList.add('lens-btn-gold-inactive');
            tradeBtn.classList.remove('lens-btn-gold-active');
          } else {
            tradeBtn.classList.add('lens-btn-gold-active');
            tradeBtn.classList.remove('lens-btn-gold-inactive');
            corpBtn.classList.add('lens-btn-gold-inactive');
            corpBtn.classList.remove('lens-btn-gold-active');
          }
          indicator.style.left = targetLeft;
          indicator.style.width = targetWidth;
        }

        // 2. Mobile Switcher elements
        var mCorpBtn = document.getElementById('mobile-master-btn-corporate');
        var mTradeBtn = document.getElementById('mobile-master-btn-trades');
        var mIndicator = document.getElementById('mobile-master-lens-indicator');

        if (mCorpBtn && mTradeBtn && mIndicator) {
          var mIsCorp = lens === 'corporate';
          mCorpBtn.setAttribute('aria-pressed', mIsCorp ? 'true' : 'false');
          mTradeBtn.setAttribute('aria-pressed', mIsCorp ? 'false' : 'true');

          if (mIsCorp) {
            mCorpBtn.classList.add('lens-btn-gold-active');
            mCorpBtn.classList.remove('lens-btn-gold-inactive');
            mTradeBtn.classList.add('lens-btn-gold-inactive');
            mTradeBtn.classList.remove('lens-btn-gold-active');
            mIndicator.style.left = '4px';
            mIndicator.style.width = 'calc(50% - 4px)';
          } else {
            mTradeBtn.classList.add('lens-btn-gold-active');
            mTradeBtn.classList.remove('lens-btn-gold-inactive');
            mCorpBtn.classList.add('lens-btn-gold-inactive');
            mCorpBtn.classList.remove('lens-btn-gold-active');
            mIndicator.style.left = '50%';
            mIndicator.style.width = 'calc(50% - 4px)';
          }
        }
      }

      function setMasterLens(lensKey, updateUrl) {
        if (lensKey !== 'corporate' && lensKey !== 'trades') return;
        currentLens = lensKey;

        // Set attributes for pure CSS toggling
        document.documentElement.setAttribute('data-lens', lensKey);
        if (document.body) {
          document.body.setAttribute('data-lens', lensKey);
        }

        // Persist to storage
        try {
          localStorage.setItem('lumilore_master_lens', lensKey);
          localStorage.setItem('lumilore_industry_lens', lensKey);
        } catch (e) { }

        // Update URL query parameter cleanly without reload (Phase 6 Task 6.2)
        if (updateUrl && window.history && window.history.replaceState) {
          try {
            var url = new URL(window.location.href);
            url.searchParams.delete('audience');
            url.searchParams.set('lens', lensKey);
            window.history.replaceState({ lens: lensKey }, '', url.pathname + url.search + url.hash);
          } catch (e) { }
        }

        // Update UI on all navbar switchers
        updateSwitcherUI(lensKey);

        // Synchronize in-section toggle if present (Phase 6 / legacy interoperability)
        if (typeof window.setIndustryLens === 'function') {
          try { window.setIndustryLens(lensKey, false); } catch (e) { }
        }

        // Dismiss first-visit hint
        dismissTooltip();

        // Dispatch global custom event for any listeners (ROI Calculator, Audio Player, etc.)
        window.dispatchEvent(new CustomEvent('lenschange', { detail: { lens: lensKey } }));
        window.dispatchEvent(new CustomEvent('lumilore:lens-changed', { detail: lensKey }));
      }

      function dismissTooltip() {
        var tooltip = document.getElementById('lens-first-visit-tooltip');
        if (tooltip) {
          tooltip.classList.add('opacity-0', 'translate-y-1');
          tooltip.classList.remove('opacity-100', 'translate-y-0');
          setTimeout(function () {
            if (tooltip && tooltip.parentNode) tooltip.parentNode.removeChild(tooltip);
          }, 600);
        }
        try {
          localStorage.setItem('lumilore_lens_hint_seen', 'true');
        } catch (e) { }
      }

      function initFirstVisitTooltip() {
        try {
          var seen = localStorage.getItem('lumilore_lens_hint_seen');
          if (seen === 'true') {
            var el = document.getElementById('lens-first-visit-tooltip');
            if (el && el.parentNode) el.parentNode.removeChild(el);
            return;
          }
        } catch (e) { }

        var tooltip = document.getElementById('lens-first-visit-tooltip');
        if (!tooltip) return;

        setTimeout(function () {
          tooltip.classList.remove('opacity-0', 'translate-y-1');
          tooltip.classList.add('opacity-100', 'translate-y-0');
        }, 900);

        setTimeout(function () {
          dismissTooltip();
        }, 6000);
      }

      // Attach listeners to buttons
      function attachListeners() {
        initFirstVisitTooltip();
        var corpBtn = document.getElementById('master-btn-corporate');
        var tradeBtn = document.getElementById('master-btn-trades');
        var mCorpBtn = document.getElementById('mobile-master-btn-corporate');
        var mTradeBtn = document.getElementById('mobile-master-btn-trades');

        if (corpBtn) {
          corpBtn.addEventListener('click', function (e) {
            e.preventDefault();
            setMasterLens('corporate', true);
          });
        }
        if (tradeBtn) {
          tradeBtn.addEventListener('click', function (e) {
            e.preventDefault();
            setMasterLens('trades', true);
          });
        }
        if (mCorpBtn) {
          mCorpBtn.addEventListener('click', function (e) {
            e.preventDefault();
            setMasterLens('corporate', true);
          });
        }
        if (mTradeBtn) {
          mTradeBtn.addEventListener('click', function (e) {
            e.preventDefault();
            setMasterLens('trades', true);
          });
        }

        // Prime initial history state
        if (window.history && window.history.replaceState && !window.history.state) {
          try {
            window.history.replaceState({ lens: currentLens }, '', window.location.href);
          } catch (e) { }
        }

        // Handle browser Back/Forward navigation (PopState)
        window.addEventListener('popstate', function (e) {
          var targetLens = null;
          if (e.state && e.state.lens) {
            targetLens = e.state.lens;
          } else {
            try {
              var p = new URLSearchParams(window.location.search);
              var raw = p.get('lens') || p.get('audience');
              if (raw) {
                targetLens = (raw.toLowerCase() === 'trades' || raw.toLowerCase() === 'trade' || raw.toLowerCase() === 'field') ? 'trades' : 'corporate';
              } else {
                targetLens = localStorage.getItem('lumilore_master_lens') || 'corporate';
              }
            } catch (err) {
              targetLens = 'corporate';
            }
          }
          if (targetLens && targetLens !== currentLens) {
            // Wrap in requestAnimationFrame to decouple state sync from browser layout & scroll restoration
            requestAnimationFrame(function () {
              setMasterLens(targetLens, false);
            });
          }
        });

        // Re-align indicator on bfcache restoration (pageshow)
        window.addEventListener('pageshow', function (e) {
          if (e.persisted) {
            requestAnimationFrame(function () {
              updateSwitcherUI(currentLens);
            });
          }
        });

        // Recalculate indicator position on resize
        window.addEventListener('resize', function () {
          updateSwitcherUI(currentLens);
        }, { passive: true });

        // Initial UI alignment deferred post-LCP paint
        if ('requestIdleCallback' in window) {
          requestIdleCallback(function () {
            requestAnimationFrame(function () { updateSwitcherUI(currentLens); });
          }, { timeout: 500 });
        } else {
          setTimeout(function () {
            requestAnimationFrame(function () { updateSwitcherUI(currentLens); });
          }, 120);
        }
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachListeners);
      } else {
        attachListeners();
      }

      // Expose globally
      window.setMasterLens = setMasterLens;
      window.getMasterLens = function () { return currentLens; };
      window.updateMasterSwitcherUI = function () { updateSwitcherUI(currentLens); };

      // Dropdown Controllers (Solutions & Case Studies) (Sprint 15 IA Harmonization & WAI-ARIA Keyboard Engine)
      (function () {
        const dropdowns = [
          {
            btn: document.getElementById('solutions-menu-button') || document.getElementById('products-menu-button'),
            panel: document.getElementById('solutions-menu-panel') || document.getElementById('products-menu-panel')
          },
          {
            btn: document.getElementById('cases-menu-button') || document.getElementById('case-studies-menu-button'),
            panel: document.getElementById('cases-menu-panel') || document.getElementById('case-studies-menu-panel')
          },
          {
            btn: document.getElementById('insights-menu-button'),
            panel: document.getElementById('insights-menu-panel')
          }
        ].filter(item => item.btn && item.panel);

        function closeAll() {
          dropdowns.forEach(({ btn, panel }) => {
            panel.removeAttribute('data-open');
            btn.setAttribute('aria-expanded', 'false');
          });
        }

        dropdowns.forEach(({ btn, panel }) => {
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const isOpen = panel.getAttribute('data-open') === 'true';
            closeAll();
            if (!isOpen) {
              panel.setAttribute('data-open', 'true');
              btn.setAttribute('aria-expanded', 'true');
            }
          });

          // Button Keyboard Access: ArrowDown, Enter, Space
          btn.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              closeAll();
              panel.setAttribute('data-open', 'true');
              btn.setAttribute('aria-expanded', 'true');
              const firstItem = panel.querySelector('[role="menuitem"]');
              if (firstItem) firstItem.focus();
            }
          });

          // Panel Keyboard Cycling: ArrowDown, ArrowUp, Home, End, Escape
          panel.addEventListener('keydown', function (e) {
            const menuItems = Array.from(panel.querySelectorAll('[role="menuitem"]'));
            const currentIndex = menuItems.indexOf(document.activeElement);

            if (e.key === 'Escape') {
              e.preventDefault();
              closeAll();
              btn.focus();
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              const nextIndex = currentIndex < menuItems.length - 1 ? currentIndex + 1 : 0;
              if (menuItems[nextIndex]) menuItems[nextIndex].focus();
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              if (currentIndex <= 0) {
                closeAll();
                btn.focus();
              } else {
                menuItems[currentIndex - 1].focus();
              }
            } else if (e.key === 'Home') {
              e.preventDefault();
              if (menuItems[0]) menuItems[0].focus();
            } else if (e.key === 'End') {
              e.preventDefault();
              if (menuItems[menuItems.length - 1]) menuItems[menuItems.length - 1].focus();
            }
          });
        });

        document.addEventListener('click', function (e) {
          let clickedInside = false;
          dropdowns.forEach(({ btn, panel }) => {
            if (btn.contains(e.target) || panel.contains(e.target)) {
              clickedInside = true;
            }
          });
          if (!clickedInside) {
            closeAll();
          }
        });

        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            closeAll();
          }
        });
      })();
    })();

      (function initGlobalAuditModalTriggers() {
      function attachAuditTriggers() {
        const triggers = [
          document.getElementById('nav-audit-trigger-desktop'),
          document.getElementById('nav-audit-trigger-tablet'),
          document.getElementById('nav-audit-trigger-mobile'),
          document.getElementById('nav-audit-mega-trigger'),
          document.getElementById('mobile-solutions-audit-trigger')
        ].filter(Boolean);

        document.querySelectorAll('.nav-audit-trigger-btn').forEach(btn => {
          if (!triggers.includes(btn)) triggers.push(btn);
        });

        triggers.forEach(el => {
          if (el.dataset.auditTriggerAttached) return;
          el.dataset.auditTriggerAttached = 'true';
          el.addEventListener('click', function(e) {
            e.preventDefault();
            // Close mobile menu if currently open
            const mobileMenu = document.getElementById('mobile-menu');
            const mobileBtn = document.getElementById('mobile-menu-btn');
            const header = document.querySelector('header');
            if (mobileMenu && !mobileMenu.classList.contains('hidden')) {
              mobileMenu.classList.add('hidden');
              mobileMenu.setAttribute('aria-hidden', 'true');
              if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
              if (header) {
                header.classList.add('rounded-full');
                header.classList.remove('rounded-3xl');
              }
            }

            if (typeof window.openGeoAuditModal === 'function') {
              window.openGeoAuditModal();
            } else {
              const modal = document.getElementById('geo-audit-modal');
              if (modal) {
                modal.classList.remove('opacity-0', 'pointer-events-none');
                modal.classList.add('opacity-100');
                modal.setAttribute('aria-hidden', 'false');
                const card = document.getElementById('geo-modal-card');
                if (card) {
                  card.classList.remove('scale-95');
                  card.classList.add('scale-100');
                }
              }
            }
          });
        });
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachAuditTriggers);
      } else {
        attachAuditTriggers();
      }
    })();
