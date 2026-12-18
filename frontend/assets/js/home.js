(function initNativeScrollReveals() {
  function revealAll() {
    document.querySelectorAll('.manifesto-word').forEach(function(w) { w.style.opacity = '1'; w.style.transition = 'opacity 0.4s ease'; });
    document.querySelectorAll('.portfolio-card').forEach(function(c) { c.style.opacity = '1'; c.style.transform = 'none'; });
  }
  if (!('IntersectionObserver' in window)) { revealAll(); return; }
  var manifesto = document.getElementById('manifesto-section');
  if (manifesto) {
    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          manifesto.querySelectorAll('.manifesto-word').forEach(function(w, idx) {
            setTimeout(function() { w.style.opacity = '1'; w.style.transition = 'opacity 0.35s ease'; }, idx * 28);
          });
          io.disconnect();
        }
      });
    }, { threshold: 0.15 });
    io.observe(manifesto);
  }
})();


  (function initCardSpotlightSystem() {
    function setupSpotlights() {
      // Check for fine pointer (mouse/trackpad); bypass on purely touch-screen devices for maximum battery and 60fps
      if (!window.matchMedia('(pointer: fine)').matches) return;

      const spotlightTargets = document.querySelectorAll(
        '.orbit-card, .portfolio-card, .roi-controls-card'
      );

      spotlightTargets.forEach((card) => {
        if (card.dataset.spotlightBound === 'true') return;
        card.dataset.spotlightBound = 'true';

        let rafId = null;
        let pendingX = 0;
        let pendingY = 0;

        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          pendingX = e.clientX - rect.left;
          pendingY = e.clientY - rect.top;

          if (!rafId) {
            rafId = requestAnimationFrame(() => {
              card.style.setProperty('--mouse-x', `${pendingX.toFixed(1)}px`);
              card.style.setProperty('--mouse-y', `${pendingY.toFixed(1)}px`);
              rafId = null;
            });
          }
        }, { passive: true });

        card.addEventListener('pointerleave', () => {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          card.style.setProperty('--mouse-x', '50%');
          card.style.setProperty('--mouse-y', '50%');
        });
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupSpotlights);
    } else {
      setupSpotlights();
    }

    // Expose for dynamic re-binding during view transitions
    window.rebindCardSpotlights = setupSpotlights;
  })();

