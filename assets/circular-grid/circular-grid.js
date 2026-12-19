/**
 * CIRCULAR 3D ROTATING GRID ENGINE
 * High-performance lightweight WebP assets (96.7% size reduction).
 * Strictly renders like reference Image 2: Right-to-Left 3D depth scaling.
 * Large hero cards stacked on right, miniature receding points on left.
 * Permanent "essentials" chrome centerpiece.
 * Zero-flashing GPU compositor layer optimization (no z-index churn, static border-radius).
 * Card-specific vertical push drag gesture with inertia momentum.
 * Outside touches scroll freely to next section.
 */

(function () {
  'use strict';

  // 14 Brand Poster Cards read from central maintainable config (`hasCatalogue: true / false`)
  const FALLBACK_GRID_ITEMS = [
    { id: 'opium-aalim', brand: 'OPIUM', hasCatalogue: true, url: 'opium.html?q=Aalim%20Hakim', src: 'assets/circular-grid/opt_IMG_20261009_195241_161.jpg.webp', w: 280, h: 198, alt: 'Opium x Aalim Hakim' },
    { id: 'ray-ban', brand: 'RAY-BAN', hasCatalogue: true, url: 'rayban.html', src: 'assets/circular-grid/opt_ray-ban-the-icons-2025-ad-campaign-the-impression-005-scaled.jpg.webp', w: 195, h: 260, alt: 'Ray-Ban The Icons' },
    { id: 'tommy-hilfiger', brand: 'TOMMY HILFIGER', hasCatalogue: false, url: 'tommy-hilfiger.html', src: 'assets/circular-grid/opt_brandposter_tommy_hilfiger_24_frames.webp', w: 280, h: 140, alt: 'Tommy Hilfiger 24 Frames' },
    { id: 'david-jones', brand: 'DAVID JONES', hasCatalogue: false, url: 'david-jones.html', src: 'assets/circular-grid/opt_Banner_WMGM.webp', w: 208, h: 260, alt: 'David Jones Optical Architecture' },
    { id: 'vogue', brand: 'VOGUE EYEWEAR', hasCatalogue: false, url: 'vogue.html', src: 'assets/circular-grid/opt_IMG_67ca403a-edbc-44f3-9279-8f54acce6df1.jpg.webp', w: 280, h: 198, alt: 'Vogue Eyewear' },
    { id: 'pepe-jeans', brand: 'PEPE JEANS', hasCatalogue: false, url: 'pepe-jeans.html', src: 'assets/circular-grid/opt_IMG_f169cfa9-ee62-4a95-9f9d-cb5fbee468a9.jpg.webp', w: 195, h: 260, alt: 'Pepe Jeans London Eyewear' },
    { id: 'rosvin-bugs', brand: 'ROSVIN BUGS', hasCatalogue: true, url: 'rosvin-bugs.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-48-31-056.jpg.webp', w: 250, h: 250, alt: 'Rosvin Bugs' },
    { id: 'opium', brand: 'OPIUM', hasCatalogue: true, url: 'opium.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-42-19-318.webp', w: 280, h: 224, alt: 'Opium Eyewear' },
    { id: 'scott', brand: 'SCOTT EYEWEAR', hasCatalogue: false, url: 'scott.html', src: 'assets/circular-grid/opt_images (1).webp', w: 208, h: 260, alt: 'Scott Eyewear' },
    { id: 'if-eyewear', brand: 'iF EYEWEAR', hasCatalogue: false, url: 'if-eyewear.html', src: 'assets/circular-grid/opt_IMG_fa6819e9-4741-43ea-8400-8583afa480ce.jpg.webp', w: 250, h: 250, alt: 'iF Essential Series' },
    { id: 'idee', brand: 'IDEE', hasCatalogue: false, url: 'idee.html', src: 'assets/circular-grid/opt_IMG_8b8fcec3-9be2-4247-9f8a-62ee30da939c.jpg.webp', w: 250, h: 250, alt: 'Idee Famewear' },
    { id: 'police', brand: 'POLICE', hasCatalogue: true, url: 'police.html', src: 'assets/circular-grid/opt_images (2).webp', w: 174, h: 260, alt: 'Police Eyewear' },
    { id: 'calvin-klein', brand: 'CALVIN KLEIN', hasCatalogue: false, url: 'calvin-klein.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-49-44-046.webp', w: 280, h: 233, alt: 'Calvin Klein Eyewear' },
    { id: 'irus', brand: 'IRUS EYEWEAR', hasCatalogue: false, url: 'irus.html', src: 'assets/circular-grid/opt_images.webp', w: 250, h: 250, alt: 'Irus Eyewear' }
  ];

  const GRID_ITEMS = (window.EYECARE_BRAND_POSTERS && Array.isArray(window.EYECARE_BRAND_POSTERS.section3))
    ? window.EYECARE_BRAND_POSTERS.section3
    : FALLBACK_GRID_ITEMS;

  let currentAngle = 0;
  let targetAngle = 0;
  let velocity = 0;
  let isDragging = false;
  let isTouchDrag = false;
  let lastPointerAngle = 0;
  let lastPosX = 0;
  let lastPosY = 0;
  let downPosX = 0;
  let downPosY = 0;
  let didDrag = false;
  let pressedCardEl = null;
  let lastMoveTime = 0;

  let sectionEl = null;
  let stageEl = null;
  const cardElements = [];

  function initCircularGrid() {
    sectionEl = document.getElementById('circularGridSection');
    stageEl = document.getElementById('circularGridStage');
    if (!sectionEl || !stageEl) return;

    stageEl.innerHTML = '';
    cardElements.length = 0;

    GRID_ITEMS.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = item.isLogo ? 'circular-card-item is-logo-card' : 'circular-card-item';
      card.dataset.index = index;
      card.dataset.brandId = item.id || '';
      card.dataset.brandName = item.brand || '';
      card.dataset.hasCatalogue = item.hasCatalogue ? 'true' : 'false';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `${item.brand || item.alt} — ${item.hasCatalogue ? 'Explore Collection' : 'Curating the Collection'}`);
      card.style.width = item.w + 'px';
      card.style.height = item.h + 'px';

      const img = document.createElement('img');
      img.src = item.src;
      img.alt = item.alt || item.brand || 'Grid Item';
      img.loading = 'eager';
      img.decoding = 'async';
      card.appendChild(img);

      const cue = document.createElement('span');
      cue.className = `poster-hover-cue ${item.hasCatalogue ? 'is-live' : 'is-upcoming'}`;
      cue.textContent = item.hasCatalogue ? 'VIEW COLLECTION' : 'CURATING';
      card.appendChild(cue);

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (window.EYECARE_BRAND_ROUTING) {
            window.EYECARE_BRAND_ROUTING.handleBrandPosterClick(item);
          }
        }
      });

      stageEl.appendChild(card);
      cardElements.push(card);
    });

    if (window.innerWidth < 768) {
      currentAngle = 0;
      targetAngle = 0;
    }

    setupDragEvents();
    requestAnimationFrame(renderLoop);
  }

  function isMobileView() {
    return window.innerWidth < 768 || document.documentElement.classList.contains('mode-mobile') || document.body.classList.contains('mode-mobile');
  }

  function getOrbitRadii() {
    const w = window.innerWidth;
    const isMobile = isMobileView();
    const sectionH = (sectionEl && sectionEl.clientHeight > 0) ? sectionEl.clientHeight : (isMobile ? 550 : 560);

    if (isMobile) {
      // Wide spread-out orbit giving ample breathing room
      const rx = Math.min(w * 0.31, 122);
      const ry = Math.min(sectionH * 0.30, 165);
      return { rx, ry };
    }

    // PC / Desktop
    let rx, ry;
    if (w < 1024) {
      rx = Math.min(w * 0.38, 380);
      ry = Math.min(sectionH * 0.34, 200);
    } else {
      rx = Math.min(w * 0.37, 430);
      ry = Math.min(sectionH * 0.36, 220);
    }

    return { rx, ry };
  }

  function updateCards() {
    const total = GRID_ITEMS.length;
    const { rx, ry } = getOrbitRadii();
    const step = (2 * Math.PI) / total;
    const isMobile = isMobileView();
    const w = window.innerWidth;

    for (let i = 0; i < total; i++) {
      const el = cardElements[i];
      if (!el) continue;

      const phi = currentAngle + i * step;

      // 2-tier alternating radial stagger gives each card its own visual lane
      // Staggering outer (1.06) and inner (0.94) eliminates card bunching & keeps center open
      const stagger = isMobile ? (i % 2 === 0 ? 1.06 : 0.94) : 1.0;
      const x = rx * Math.cos(phi) * stagger;
      const y = ry * Math.sin(phi) * stagger;

      // Horizontal depth factor (RIGHT-TO-LEFT scaling strictly matching reference Image 2):
      // Far right (cos(phi) = 1)  -> t = 1.0 (large foreground cards)
      // Far left  (cos(phi) = -1) -> t = 0.0 (miniature receding dots)
      const t = (Math.cos(phi) + 1) / 2;
      const powerCurve = Math.pow(t, 1.35);

      let minScale, maxScale;
      if (isMobile) {
        minScale = 0.22; // Refined miniature cards in background
        maxScale = Math.min(0.44, (w * 0.32) / 280); // Spread-out foreground cards with breathing room
      } else {
        minScale = 0.07;
        maxScale = 1.05;
      }

      const scale = minScale + (maxScale - minScale) * powerCurve;
      const opacity = Math.max(0.35, Math.min(1.0, 0.38 + 0.62 * powerCurve));

      // Z-Index: Foreground cards sit in front (max 55, while Essentials is 120)
      const zIndex = Math.round(powerCurve * 45) + 10;

      // Anti-flashing optimization: Only update zIndex when integer value changes
      // This prevents the mobile GPU compositor from destroying and recreating surfaces at 60fps
      if (el._cachedZ !== zIndex) {
        el.style.zIndex = zIndex;
        el._cachedZ = zIndex;
      }

      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
      el.style.opacity = opacity;
    }
  }

  function renderLoop() {
    if (!isDragging) {
      // Inertia throw deceleration
      targetAngle += velocity;
      velocity *= 0.94;

      // Ambient smooth drift when idle ("on and on it is moving in rotational motion")
      if (Math.abs(velocity) < 0.0003) {
        targetAngle += 0.0016;
      }
    }

    // Smooth Lerp tracking
    currentAngle += (targetAngle - currentAngle) * 0.12;

    updateCards();
    requestAnimationFrame(renderLoop);
  }

  function getPointerPos(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function getStageCenter() {
    if (!sectionEl) return { cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
    const rect = sectionEl.getBoundingClientRect();
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2
    };
  }

  function onPointerDown(e, fromTouch = false) {
    isDragging = true;
    isTouchDrag = fromTouch;
    velocity = 0;
    if (sectionEl) sectionEl.classList.add('is-dragging');

    const pos = getPointerPos(e);
    downPosX = pos.x;
    downPosY = pos.y;
    didDrag = false;
    pressedCardEl = e.target && e.target.closest ? e.target.closest('.circular-card-item') : null;
    lastPosX = pos.x;
    lastPosY = pos.y;
    const { cx, cy } = getStageCenter();
    lastPointerAngle = Math.atan2(pos.y - cy, pos.x - cx);
    lastMoveTime = performance.now();
  }

  function onPointerMove(e) {
    if (!isDragging) return;

    const pos = getPointerPos(e);
    if (!didDrag && Math.hypot(pos.x - downPosX, pos.y - downPosY) > 6) {
      didDrag = true;
    }
    const { cx, cy } = getStageCenter();
    const newPointerAngle = Math.atan2(pos.y - cy, pos.x - cx);

    let deltaAngle = newPointerAngle - lastPointerAngle;

    // Wrap-around normalization (-PI to PI)
    if (deltaAngle > Math.PI) deltaAngle -= 2 * Math.PI;
    if (deltaAngle < -Math.PI) deltaAngle += 2 * Math.PI;

    // Vertical push enhancement for vertical swipes on cards
    const dy = pos.y - lastPosY;
    const dx = pos.x - lastPosX;
    const relX = pos.x - cx;

    if (Math.abs(dy) > Math.abs(dx) * 1.3 && Math.abs(deltaAngle) < 0.03) {
      const sign = relX >= 0 ? 1 : -1;
      const verticalAngularDelta = (dy / 220) * sign;
      if (Math.abs(verticalAngularDelta) > Math.abs(deltaAngle)) {
        deltaAngle = verticalAngularDelta;
      }
    }

    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTime);

    // Dynamic responsiveness: fling speed scales with desired push speed
    velocity = deltaAngle * (16 / dt);
    velocity = Math.max(-0.25, Math.min(0.25, velocity));

    targetAngle += deltaAngle;
    lastPointerAngle = newPointerAngle;
    lastPosX = pos.x;
    lastPosY = pos.y;
    lastMoveTime = now;
  }

  let lastTouchActivation = 0;
  function onPointerUp(e) {
    if (!isDragging) return;
    const wasTouch = isTouchDrag;
    const clickedCard = !didDrag ? pressedCardEl : null;
    isDragging = false;
    isTouchDrag = false;
    pressedCardEl = null;
    if (sectionEl) sectionEl.classList.remove('is-dragging');

    if (clickedCard) {
      if (wasTouch) {
        lastTouchActivation = Date.now();
      } else if (Date.now() - lastTouchActivation < 500) {
        return; // Prevent synthetic mouseup following touch tap
      }
      const idx = parseInt(clickedCard.dataset.index, 10);
      const item = Number.isInteger(idx) ? GRID_ITEMS[idx] : null;
      if (item && window.EYECARE_BRAND_ROUTING) {
        window.EYECARE_BRAND_ROUTING.handleBrandPosterClick(item);
      }
    }
  }

  function setupDragEvents() {
    if (!sectionEl) return;

    // Desktop Mouse Drag
    sectionEl.addEventListener('mousedown', (e) => {
      onPointerDown(e, false);
    }, { passive: false });
    window.addEventListener('mousemove', (e) => {
      if (isDragging && !isTouchDrag) onPointerMove(e);
    }, { passive: false });
    window.addEventListener('mouseup', onPointerUp, { passive: true });

    // Touch Push Gestures:
    // ONLY trigger when touching/sliding a card!
    // Touches outside cards scroll normally to allow moving down to next section.
    sectionEl.addEventListener('touchstart', (e) => {
      const card = e.target.closest('.circular-card-item');
      if (!card) {
        // Outside circular cards: allow standard vertical webpage scroll!
        return;
      }
      onPointerDown(e, true);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!isDragging || !isTouchDrag) return;
      if (e.cancelable) e.preventDefault();
      onPointerMove(e);
    }, { passive: false });

    window.addEventListener('touchend', onPointerUp, { passive: true });
    window.addEventListener('touchcancel', onPointerUp, { passive: true });
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initCircularGrid);
  } else {
    initCircularGrid();
  }

  window.addEventListener('resize', () => {
    updateCards();
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(updateCards, 150);
  });

  // Support direct inspection parameter
  const params = new URLSearchParams(window.location.search);
  if (params.get('angle')) {
    targetAngle = parseFloat(params.get('angle'));
    currentAngle = targetAngle;
  }

  if (params.get('preview') === 'circular') {
    const sec = document.getElementById('circularGridSection');
    if (sec) {
      document.body.prepend(sec);
      document.querySelectorAll('body > *:not(#circularGridSection):not(script):not(style):not(link)').forEach(node => {
        node.style.display = 'none';
      });
      sec.style.display = 'flex';
      updateCards();
    }
  } else if (params.get('focus') === 'circular' || window.location.hash === '#circularGridSection') {
    const el = document.getElementById('circularGridSection');
    if (el) {
      window.scrollTo(0, el.offsetTop);
    }
  }

})();
