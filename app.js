(() => {
  function isMobileViewport() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'mobile' || params.get('mobile') === '1' || window.__FORCE_MOBILE_MODE__) {
      return true;
    }
    return window.innerWidth <= 768;
  }

  const scrollTrack = document.getElementById('scrollTrack');
  const starCursor = document.getElementById('starCursor');
  const revealLayer = document.getElementById('revealLayer');

  // Mobile Touch-To-Reveal DOM Elements (Kept 100% Intact)
  const mobileTouchReveal = document.getElementById('mobileTouchReveal');
  const touchRevealMask = document.getElementById('touchRevealMask');
  const touchRevealImg = document.getElementById('touchRevealImg');
  const touchRevealHalo = document.getElementById('touchRevealHalo');
  const touchRevealHint = document.getElementById('touchRevealHint');

  let scrollProgress = 0;
  let activeIsMobile = isMobileViewport();
  if (activeIsMobile) {
    document.documentElement.classList.add('mode-mobile');
  }

  // Mobile Touch Reveal State (Kept 100% Intact)
  let isTouchActive = false;
  let touchHasInteracted = false;
  let touchRadiusAnim = 0;
  let targetTouchRadius = 0;
  let touchCurrentX = window.innerWidth / 2;
  let touchCurrentY = window.innerHeight * 0.45;
  let touchTargetX = touchCurrentX;
  let touchTargetY = touchCurrentY;
  let touchRafId = null;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight * 0.45;
  let isMouseActive = false;

  // Desktop Mask Smooth Lerp State Variables (Kept 100% Intact)
  let desktopMaskTargetX = window.innerWidth / 2;
  let desktopMaskTargetY = window.innerHeight * 0.45;
  let desktopMaskCurrentX = window.innerWidth / 2;
  let desktopMaskCurrentY = window.innerHeight * 0.45;
  let desktopMaskTargetRadius = 145;
  let desktopMaskCurrentRadius = 0;
  let isDesktopPointerActive = false;

  // Central Animation and Scroll Lerp State (Hoisted to top of scope to prevent TDZ errors)
  var isTicking = false;
  var rawTargetScrollY = typeof window !== 'undefined' ? (window.scrollY || window.pageYOffset || 0) : 0;
  var currentLerpedScrollY = rawTargetScrollY;
  var isScrollDirty = true;
  var cachedHeroHeight = 0;
  var cachedMaxScroll = 1;
  var cachedSkylerTop = 0;
  var cachedSkylerBottom = 0;
  var currentNavTheme = ''; // 'meta', 'light', 'hero'

  function requestTick() {
    if (!isTicking) {
      isTicking = true;
      requestAnimationFrame(tick);
    }
  }


  // ========================================================
  // Canvas-Based Image Sequence Renderer (PC & Mobile Viewports)
  // ========================================================
  const canvas = document.getElementById('animation-canvas');
  let ctx = null;
  if (canvas) {
    try {
      ctx = canvas.getContext('2d', { alpha: false });
    } catch (e) {}
    if (!ctx) {
      ctx = canvas.getContext('2d');
    }
  }

  // PC: 159 frames (1280x720) in zip/mobile/pc_webp/ezgif-frame-001.webp ... ezgif-frame-159.webp
  const PC_CONFIG = {
    name: 'pc',
    totalFrames: 159,
    baseDir: 'zip/mobile/pc_webp',
    ext: '.webp',
    images: new Array(159),
    loaded: new Array(159).fill(false)
  };

  // Mobile: 160 full-sequence frames (720x1280) in zip/mobile_webp/ezgif-frame-001.webp ... ezgif-frame-160.webp
  const MOBILE_CONFIG = {
    name: 'mobile',
    totalFrames: 160,
    baseDir: 'zip/mobile_webp',
    ext: '.webp',
    images: new Array(160),
    loaded: new Array(160).fill(false)
  };

  function getActiveConfig() {
    return isMobileViewport() ? MOBILE_CONFIG : PC_CONFIG;
  }

  function getFramePath(config, index) {
    const frameNum = String(index + 1).padStart(3, '0');
    const ext = config.ext || '.webp';
    return `${config.baseDir}/ezgif-frame-${frameNum}${ext}`;
  }

  let currentDrawnFrame = -1;
  let currentDrawnConfigName = null;
  let lastRenderedImg = null;

  // High-performance canvas resizing and DPI scaling
  function resizeCanvas() {
    if (isMobileViewport()) return;
    if (!canvas || !ctx) return;
    const newIsMobile = isMobileViewport();
    if (newIsMobile !== activeIsMobile) {
      activeIsMobile = newIsMobile;
      document.documentElement.classList.toggle('mode-mobile', newIsMobile);
      currentDrawnFrame = -1;
      currentDrawnConfigName = null;
      lastRenderedImg = null;
      if (!newIsMobile) {
        preloadInitialFrames(getActiveConfig());
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = canvas.parentElement;
    const cw = (parent && parent.clientWidth) ? parent.clientWidth : window.innerWidth;
    const ch = (parent && parent.clientHeight) ? parent.clientHeight : window.innerHeight;
    const w = Math.round(cw * dpr);
    const h = Math.round(ch * dpr);

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      const config = getActiveConfig();
      const targetIdx = Math.min(Math.max(Math.round(scrollProgress * (config.totalFrames - 1)), 0), config.totalFrames - 1);
      renderFrame(targetIdx, true);
      if (typeof requestTick === 'function') requestTick();
    }
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('orientationchange', () => {
    setTimeout(resizeCanvas, 100);
  }, { passive: true });

  // Draw image with aspect ratio cover (crisp, hardware-accelerated centering)
  function drawCover(img) {
    if (!canvas || !ctx || !img || !img.complete || img.naturalWidth === 0) return;
    const cw = canvas.width;
    const ch = canvas.height;
    if (cw === 0 || ch === 0) {
      resizeCanvas();
      return;
    }

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(img, dx, dy, dw, dh);
    lastRenderedImg = img;
  }

  // Render a frame by index with nearest-neighbor fallback so canvas never stutters or flashes blank
  function renderFrame(fi, force = false) {
    if (!canvas || !ctx) return;
    const config = getActiveConfig();
    fi = Math.max(0, Math.min(fi, config.totalFrames - 1));

    // If requested frame is already rendered, nothing to do
    if (!force && fi === currentDrawnFrame && currentDrawnConfigName === config.name) {
      return;
    }

    // Exact requested frame is loaded and ready
    if (config.loaded[fi] && config.images[fi]) {
      drawCover(config.images[fi]);
      currentDrawnFrame = fi;
      currentDrawnConfigName = config.name;
      return;
    }

    // Exact frame still loading: search outward for closest already-loaded frame
    for (let off = 1; off < config.totalFrames; off++) {
      const prev = fi - off;
      if (prev >= 0 && config.loaded[prev] && config.images[prev]) {
        if (!force && prev === currentDrawnFrame && currentDrawnConfigName === config.name) return;
        drawCover(config.images[prev]);
        currentDrawnFrame = prev;
        currentDrawnConfigName = config.name;
        return;
      }
      const next = fi + off;
      if (next < config.totalFrames && config.loaded[next] && config.images[next]) {
        if (!force && next === currentDrawnFrame && currentDrawnConfigName === config.name) return;
        drawCover(config.images[next]);
        currentDrawnFrame = next;
        currentDrawnConfigName = config.name;
        return;
      }
    }

    // Fallback: draw last rendered image so canvas never flickers to black or empty
    if (lastRenderedImg) {
      drawCover(lastRenderedImg);
    }
  }

  // Preload single frame helper
  function preloadSingleFrame(config, index) {
    if (index < 0 || index >= config.totalFrames) return Promise.resolve(null);
    if (config.loaded[index] && config.images[index]) {
      return Promise.resolve(config.images[index]);
    }
    if (config.images[index]) {
      return new Promise(resolve => {
        const existing = config.images[index];
        if (existing.complete && existing.naturalWidth > 0) {
          config.loaded[index] = true;
          resolve(existing);
        } else {
          existing.addEventListener('load', () => resolve(existing), { once: true });
          existing.addEventListener('error', () => resolve(null), { once: true });
        }
      });
    }

    return new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      config.images[index] = img;
      img.onload = () => {
        config.loaded[index] = true;
        const activeCfg = getActiveConfig();
        if (activeCfg.name === config.name) {
          const target = Math.min(Math.max(Math.round(scrollProgress * (config.totalFrames - 1)), 0), config.totalFrames - 1);
          // If newly loaded frame is target frame or closer to target than current frame on screen, draw immediately
          if (target === index || currentDrawnFrame === -1) {
            renderFrame(target, true);
          } else if (Math.abs(index - target) < Math.abs(currentDrawnFrame - target)) {
            renderFrame(target, true);
          }
          if (typeof requestTick === 'function') requestTick();
        }
        resolve(img);
      };
      img.onerror = () => {
        resolve(null);
      };
      img.src = getFramePath(config, index);
    });
  }

  // Throttled surrounding preloading to prevent network thread starvation during fast scroll
  let preloadSurroundingTimer = null;
  function scheduleSurroundingPreload(targetIdx) {
    if (preloadSurroundingTimer) return;
    preloadSurroundingTimer = setTimeout(() => {
      preloadSurroundingTimer = null;
      preloadSurroundingFrames(targetIdx);
    }, 45);
  }

  // Preload frames surrounding the active scrub point for buttery-smooth responsiveness
  function preloadSurroundingFrames(targetIdx) {
    const config = getActiveConfig();
    const start = Math.max(0, targetIdx - 3);
    const end = Math.min(config.totalFrames - 1, targetIdx + 6);
    for (let i = start; i <= end; i++) {
      if (!config.images[i]) {
        preloadSingleFrame(config, i);
      }
    }
  }

  // Priority-based preloader:
  // 1. Immediate first frame (instant render)
  // 2. Initial scrub range (frames 1-15 for butter-smooth landing)
  // 3. CRITICAL LOGO REVEAL SEQUENCE: Preload the final 30 frames upfront so the 3D chrome "EYE CARE" logo is guaranteed ready in memory!
  // 4. Keyframe grid across middle sequence (every 4th frame)
  // 5. Progressive background loading with controlled concurrency
  // High-performance priority preloader (prevents network socket exhaustion & page lag):
  // 1. Immediate first frame (instant render with 0 delay)
  // 2. Immediate micro-buffer (frames 1-3 for instant initial touch/scroll)
  // 3. Controlled background streaming (max 2 parallel requests) via requestIdleCallback
  function preloadInitialFrames(config) {
    resizeCanvas();
    preloadSingleFrame(config, 0).then(img => {
      if (img && (currentDrawnFrame === -1 || currentDrawnConfigName !== config.name)) {
        drawCover(img);
        currentDrawnFrame = 0;
        currentDrawnConfigName = config.name;
      }
    });

    // Priority 1: Next 3 frames (1-3) for initial scroll buffer without saturating network
    for (let i = 1; i <= Math.min(3, config.totalFrames - 1); i++) {
      preloadSingleFrame(config, i);
    }

    // Priority 2: Controlled background streaming using strict concurrency limiter
    let nextIdx = 4;
    let activeJobs = 0;
    const maxConcurrency = 2; // Keep at 2 so browser network bandwidth stays free for fonts, CSS, and main thread

    function pumpQueue() {
      while (nextIdx < config.totalFrames && activeJobs < maxConcurrency) {
        const cur = nextIdx++;
        if (!config.images[cur]) {
          activeJobs++;
          preloadSingleFrame(config, cur).finally(() => {
            activeJobs--;
            pumpQueue();
          });
        }
      }
    }

    // Defer progressive streaming until the main thread is completely idle
    const startStreaming = () => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => pumpQueue(), { timeout: 3000 });
      } else {
        setTimeout(pumpQueue, 800);
      }
    };

    if (document.readyState === 'complete') {
      startStreaming();
    } else {
      window.addEventListener('load', startStreaming, { once: true });
    }
  }

  function initSequenceRenderer() {
    if (isMobileViewport() || !canvas) {
      // Scroll-driven scrubbing sequence disabled when hero canvas is absent or on mobile
      return;
    }
    resizeCanvas();
    const activeCfg = getActiveConfig();
    preloadInitialFrames(activeCfg);

    // Warm up only first frame of alternate viewport config for instant breakpoint switches
    const altCfg = activeCfg.name === 'pc' ? MOBILE_CONFIG : PC_CONFIG;
    preloadSingleFrame(altCfg, 0);
  }

  // Start sequence loading and canvas sizing immediately
  initSequenceRenderer();

  /* Interactive Mouse Tracking Mask & Glowing Star Cursor (Desktop Only) */
  function updateCursorAndMask(x, y) {
    if (window.innerWidth <= 768) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    // CRITICAL: Once user starts scrolling (scrollY > 15), reveal image should NEVER pop up!
    if (scrollY > 15) {
      document.body.classList.remove('cursor-active');
      isDesktopPointerActive = false;
      desktopMaskTargetRadius = 0;
      if (revealLayer) {
        revealLayer.style.opacity = '0';
        revealLayer.style.visibility = 'hidden';
        revealLayer.style.pointerEvents = 'none';
      }
      if (starCursor) {
        starCursor.style.opacity = '0';
        starCursor.style.visibility = 'hidden';
      }
      return;
    }

    desktopMaskTargetX = x;
    desktopMaskTargetY = y;
    desktopMaskTargetRadius = 145;
    isDesktopPointerActive = true;

    if (starCursor) {
      starCursor.style.opacity = '1';
      starCursor.style.visibility = 'visible';
    }
    if (revealLayer) {
      revealLayer.style.opacity = '1';
      revealLayer.style.visibility = 'visible';
    }
    document.body.classList.add('cursor-active');
    if (typeof requestTick === 'function') requestTick();
  }

  function handlePointerMove(e) {
    if (window.innerWidth <= 768) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    // CRITICAL: Strict scroll guard - once user scrolls past landing screen, cursor mask is disabled
    if (scrollY > 15) return;

    let cx, cy;
    if (e.touches && e.touches.length > 0) {
      cx = e.touches[0].clientX;
      cy = e.touches[0].clientY;
    } else if (e.clientX !== undefined && e.clientY !== undefined) {
      cx = e.clientX;
      cy = e.clientY;
    }
    if (cx === undefined || cy === undefined) return;
    isMouseActive = true;
    updateCursorAndMask(cx, cy);
  }

  /* Interactive Touch-To-Reveal Engine for Mobile & Touch Devices */
  function handleTouchRevealStart(clientX, clientY) {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    // Strictly only on the 1st landing view before scrolling
    if (scrollY > 15) return;

    isTouchActive = true;
    touchHasInteracted = true;
    if (touchRevealHint) {
      touchRevealHint.style.opacity = '0';
      touchRevealHint.style.transform = 'translate(-50%, 15px)';
    }

    touchTargetX = clientX;
    touchTargetY = clientY;
    touchCurrentX = clientX;
    touchCurrentY = clientY;
    targetTouchRadius = Math.min(145, Math.max(105, window.innerWidth * 0.34));

    if (touchRevealMask) {
      touchRevealMask.style.setProperty('--touch-reveal-opacity', '1');
    }
    if (touchRevealHalo) {
      touchRevealHalo.style.opacity = '0.9';
    }

    startTouchRevealLoop();
  }

  function handleTouchRevealMove(clientX, clientY) {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    if (scrollY > 15) {
      handleTouchRevealEnd();
      return;
    }
    touchTargetX = clientX;
    touchTargetY = clientY;
    if (!isTouchActive) {
      isTouchActive = true;
      targetTouchRadius = Math.min(145, Math.max(105, window.innerWidth * 0.34));
      startTouchRevealLoop();
    }
  }

  function handleTouchRevealEnd() {
    isTouchActive = false;
    targetTouchRadius = 0;
    if (touchRevealHalo) {
      touchRevealHalo.style.opacity = '0';
    }
  }

  function updateTouchRevealFrame() {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (!isMobile) {
      touchRafId = null;
      return;
    }

    // Fluid spring lerp towards finger touch target
    touchCurrentX += (touchTargetX - touchCurrentX) * 0.24;
    touchCurrentY += (touchTargetY - touchCurrentY) * 0.24;
    touchRadiusAnim += (targetTouchRadius - touchRadiusAnim) * 0.18;

    if (touchRevealMask) {
      touchRevealMask.style.setProperty('--touch-reveal-x', `${touchCurrentX.toFixed(1)}px`);
      touchRevealMask.style.setProperty('--touch-reveal-y', `${touchCurrentY.toFixed(1)}px`);
      touchRevealMask.style.setProperty('--touch-reveal-radius', `${touchRadiusAnim.toFixed(1)}px`);
      touchRevealMask.style.setProperty('--touch-reveal-opacity', touchRadiusAnim > 1 ? '1' : '0');
    }

    if (touchRevealHalo) {
      touchRevealHalo.style.transform = `translate(${touchCurrentX.toFixed(1)}px, ${touchCurrentY.toFixed(1)}px) scale(${touchRadiusAnim > 10 ? 1 : 0.6})`;
    }

    if (touchRevealImg && touchRadiusAnim > 1) {
      // Interactive subtle parallax tilt relative to center
      const relX = (touchCurrentX - window.innerWidth / 2) * 0.02;
      const relY = (touchCurrentY - window.innerHeight / 2) * 0.02;
      touchRevealImg.style.transform = `scale(1.06) translate(${relX.toFixed(2)}px, ${relY.toFixed(2)}px)`;
    }

    if (touchRadiusAnim > 0.5 || isTouchActive) {
      touchRafId = requestAnimationFrame(updateTouchRevealFrame);
    } else {
      if (touchRevealMask) {
        touchRevealMask.style.setProperty('--touch-reveal-opacity', '0');
      }
      touchRafId = null;
    }
  }

  function startTouchRevealLoop() {
    if (!touchRafId) {
      touchRafId = requestAnimationFrame(updateTouchRevealFrame);
    }
  }

  // Touch Event Listeners for Mobile devices
  window.addEventListener('touchstart', (e) => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile && e.touches && e.touches.length > 0) {
      handleTouchRevealStart(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile && e.touches && e.touches.length > 0) {
      handleTouchRevealMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  window.addEventListener('touchend', () => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile) {
      handleTouchRevealEnd();
    }
  }, { passive: true });

  window.addEventListener('touchcancel', () => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile) {
      handleTouchRevealEnd();
    }
  }, { passive: true });

  // Mouse / Pointer Event Listeners for Desktop testing in Mobile Mode
  window.addEventListener('mousedown', (e) => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile) {
      handleTouchRevealStart(e.clientX, e.clientY);
    }
  }, { passive: true });

  window.addEventListener('mousemove', (e) => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile && isTouchActive) {
      handleTouchRevealMove(e.clientX, e.clientY);
    }
  }, { passive: true });

  window.addEventListener('mouseup', () => {
    const isMobile = activeIsMobile || document.documentElement.classList.contains('mode-mobile');
    if (isMobile) {
      handleTouchRevealEnd();
    }
  }, { passive: true });

  // Desktop Pointer Listeners (single pointermove to prevent 2x duplicate handler execution)
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('orientationchange', () => {
    setTimeout(resizeCanvas, 150);
  }, { passive: true });

  // Organic Nature Frosted-Glass Slogan Cards Controller (SVG lines removed per user request)
  const organicNatureOverlay = document.getElementById('organicNatureOverlay');
  const natureCard1 = document.getElementById('natureCard1');
  const natureCard2 = document.getElementById('natureCard2');
  const natureCard3 = document.getElementById('natureCard3');

  function calcCardState(p, inStart, inEnd, outStart, outEnd) {
    if (p < inStart || p > outEnd) {
      return { opacity: 0, scale: 0.92, translateY: 16 };
    }
    if (p < inEnd) {
      const t = (p - inStart) / (inEnd - inStart);
      const ease = Math.sin(t * Math.PI / 2);
      return {
        opacity: ease,
        scale: 0.92 + 0.08 * ease,
        translateY: 16 * (1 - ease)
      };
    }
    if (p > outStart) {
      const t = (p - outStart) / (outEnd - outStart);
      const ease = Math.sin(t * Math.PI / 2);
      return {
        opacity: 1 - ease,
        scale: 1.0 - 0.06 * ease,
        translateY: -12 * ease
      };
    }
    return { opacity: 1, scale: 1.0, translateY: 0 };
  }

  function updateOrganicNature(animProgress) {
    if (!organicNatureOverlay) return;

    // Completely dissolve and disappear before the 'EYE CARE' logo emerges (faded out before 0.46)
    if (animProgress <= 0.003 || animProgress >= 0.48) {
      if (organicNatureOverlay.style.visibility !== 'hidden') {
        organicNatureOverlay.style.opacity = '0';
        organicNatureOverlay.style.visibility = 'hidden';
        organicNatureOverlay.style.pointerEvents = 'none';
      }
      return;
    }

    // Active during organic nature sequence
    organicNatureOverlay.style.visibility = 'visible';

    // Master container fluid entrance and clean exit dissolve before logo appears
    let masterFade = 1;
    if (animProgress < 0.06) {
      masterFade = (animProgress - 0.003) / 0.057;
    } else if (animProgress > 0.38) {
      // Smooth fade out from 0.38 to 0.46 so it cleanly vanishes before logo reveal
      masterFade = Math.max(0, 1 - (animProgress - 0.38) / 0.08);
    }
    organicNatureOverlay.style.opacity = Math.max(0, Math.min(masterFade, 1)).toFixed(3);

    // Minimal Glassmorphism Callouts: fade in and float smoothly matching reference layout
    // Card 1: Top-Left "Handcrafted Acetate" (in: 0.08-0.18, out: 0.36-0.44)
    if (natureCard1) {
      const s1 = calcCardState(animProgress, 0.08, 0.18, 0.36, 0.44);
      natureCard1.style.opacity = s1.opacity.toFixed(3);
      natureCard1.style.transform = `translateY(${s1.translateY.toFixed(1)}px) scale(${s1.scale.toFixed(3)})`;
    }

    // Card 2: Center-Lower "Premium Titanium" (in: 0.12-0.22, out: 0.38-0.45)
    if (natureCard2) {
      const s2 = calcCardState(animProgress, 0.12, 0.22, 0.38, 0.45);
      natureCard2.style.opacity = s2.opacity.toFixed(3);
      const isMob = isMobileViewport();
      const xTrans = isMob ? '-50%' : '0';
      natureCard2.style.transform = `translate(${xTrans}, ${s2.translateY.toFixed(1)}px) scale(${s2.scale.toFixed(3)})`;
    }

    // Card 3: Lower-Right "Precision Optics" (in: 0.16-0.26, out: 0.40-0.46)
    if (natureCard3) {
      const s3 = calcCardState(animProgress, 0.16, 0.26, 0.40, 0.46);
      natureCard3.style.opacity = s3.opacity.toFixed(3);
      natureCard3.style.transform = `translateY(${s3.translateY.toFixed(1)}px) scale(${s3.scale.toFixed(3)})`;
    }
  }

  // Scroll progress to canvas frame sequence mapping
  function syncCanvasFrame(progress) {
    const config = getActiveConfig();
    const targetFrame = Math.min(Math.max(Math.round(progress * (config.totalFrames - 1)), 0), config.totalFrames - 1);
    renderFrame(targetFrame);
    scheduleSurroundingPreload(targetFrame);
  }
  const syncVideoScrub = syncCanvasFrame; // backward-compatibility alias

  // Layout dimensions updater using centralized hoisted state
  function updateLayoutDimensions() {
    const isMobile = isMobileViewport();
    const heroEl = document.getElementById('hero');
    const isHeroHidden = !heroEl || heroEl.classList.contains('hidden') || (window.getComputedStyle && window.getComputedStyle(heroEl).display === 'none') || heroEl.offsetHeight === 0;

    if (isMobile || isHeroHidden) {
      cachedHeroHeight = 0;
      cachedMaxScroll = 1;
    } else {
      cachedHeroHeight = heroEl ? Math.max(heroEl.offsetHeight, window.innerHeight * 4.5) : window.innerHeight * 4.5;
      cachedMaxScroll = Math.max(cachedHeroHeight - window.innerHeight, 1);
    }

    const skylerSec = document.getElementById('showcase-skyler');
    if (skylerSec) {
      const rect = skylerSec.getBoundingClientRect();
      const currentScroll = window.scrollY || window.pageYOffset || 0;
      cachedSkylerTop = rect.top + currentScroll;
      cachedSkylerBottom = cachedSkylerTop + skylerSec.offsetHeight;
    }
    isScrollDirty = true;
    requestTick();
  }
  updateLayoutDimensions();
  window.addEventListener('resize', updateLayoutDimensions, { passive: true });
  window.addEventListener('orientationchange', () => {
    setTimeout(updateLayoutDimensions, 150);
  }, { passive: true });

  // Cached DOM elements for hot scroll updates (zero layout thrashing)
  let cachedViewportStage = null;
  let cachedHeroContentOverlay = null;
  let cachedMainHeader = null;
  let cachedNavLogoText = null;
  let cachedNavLogoImg = null;
  let cachedMainNav = null;
  let cachedSearchBtn = null;
  let cachedProfileBtn = null;
  let cachedCartBtn = null;
  let cachedMobileQrBtn = null;
  let cachedMobileMenuBtn = null;
  let cachedDomReady = false;

  function initCachedDOMElements() {
    if (cachedDomReady) return;
    cachedViewportStage = document.getElementById('viewportStage');
    cachedHeroContentOverlay = document.getElementById('heroContentOverlay');
    cachedMainHeader = document.getElementById('mainHeader');
    cachedNavLogoText = document.getElementById('navLogoText');
    cachedNavLogoImg = document.getElementById('navLogoImg');
    cachedMainNav = document.getElementById('mainNav');
    cachedSearchBtn = document.getElementById('searchBtn');
    cachedProfileBtn = document.getElementById('profileBtn');
    cachedCartBtn = document.getElementById('cartBtn');
    cachedMobileQrBtn = document.getElementById('mobileQrBtn');
    cachedMobileMenuBtn = document.getElementById('mobileMenuBtn');

    if (cachedMainHeader) {
      cachedMainHeader.style.opacity = '1';
      cachedMainHeader.style.visibility = 'visible';
      cachedMainHeader.style.pointerEvents = 'auto';
    }
    if (cachedNavLogoText) {
      cachedNavLogoText.style.display = 'inline-block';
      cachedNavLogoText.style.opacity = '1';
      cachedNavLogoText.style.visibility = 'visible';
      cachedNavLogoText.style.pointerEvents = 'auto';
    }
    if (cachedNavLogoImg) {
      cachedNavLogoImg.style.display = 'inline-block';
      cachedNavLogoImg.style.opacity = '1';
      cachedNavLogoImg.style.visibility = 'visible';
      cachedNavLogoImg.style.pointerEvents = 'auto';
    }
    cachedDomReady = true;
  }

  /* RequestAnimationFrame (RAF) Throttled Scroll Listener:
   * The raw scroll event listener ONLY updates the target scroll value variable.
   * Central requestAnimationFrame loop handles dampening (lerp), video sync, and visual updates.
   */
  function handleScroll() {
    rawTargetScrollY = window.scrollY || window.pageYOffset || 0;
    isScrollDirty = true;
    requestTick();
  }

  window.addEventListener('scroll', handleScroll, { passive: true });

  /* Central Stage & Navbar Visual Synchronizer (executed within central RAF tick) */
  function updateStageAndNavbar(scrollY, progress) {
    if (!cachedDomReady) initCachedDOMElements();
    const isMobile = isMobileViewport();

    // Smooth unpinning and transition directly into Section 2 (Grid Page)
    const heroEl = document.getElementById('hero');
    const isHeroHidden = !heroEl || heroEl.classList.contains('hidden') || (window.getComputedStyle && window.getComputedStyle(heroEl).display === 'none') || heroEl.offsetHeight === 0;

    const viewportStage = cachedViewportStage;
    if (viewportStage) {
      if (isMobile || isHeroHidden) {
        if (viewportStage.style.display !== 'none') {
          viewportStage.style.display = 'none';
          viewportStage.style.visibility = 'hidden';
          viewportStage.style.pointerEvents = 'none';
        }
      } else if (scrollY >= cachedHeroHeight) {
        // Scrolled completely past hero section into the grid showcase: hide stage to yield GPU
        if (viewportStage.style.visibility !== 'hidden') {
          viewportStage.style.visibility = 'hidden';
          viewportStage.style.pointerEvents = 'none';
        }
      } else if (scrollY >= cachedMaxScroll) {
        // Animation finished (EYE CARE revealed): pin stage to bottom of hero track so it scrolls up naturally with the grid page right behind it
        viewportStage.style.visibility = 'visible';
        viewportStage.style.opacity = '1';
        viewportStage.style.position = 'absolute';
        viewportStage.style.top = `${cachedMaxScroll}px`;
        viewportStage.style.pointerEvents = 'auto';
      } else {
        // Scrubbing through animation: fixed to top of viewport
        viewportStage.style.visibility = 'visible';
        viewportStage.style.opacity = '1';
        viewportStage.style.position = 'fixed';
        viewportStage.style.top = '0';
        viewportStage.style.pointerEvents = 'auto';
      }
    }

    const heroContentOverlay = cachedHeroContentOverlay;
    if (heroContentOverlay) {
      if (isMobile || isHeroHidden) {
        if (heroContentOverlay.style.display !== 'none') {
          heroContentOverlay.style.display = 'none';
          heroContentOverlay.style.visibility = 'hidden';
          heroContentOverlay.style.pointerEvents = 'none';
        }
      } else if (progress < 0.25) {
        const fade = Math.max(0, 1 - progress * 5.5);
        heroContentOverlay.style.opacity = fade.toFixed(3);
        heroContentOverlay.style.pointerEvents = fade < 0.08 ? 'none' : 'auto';
        heroContentOverlay.style.transform = `translateY(-${(progress * 70).toFixed(1)}px)`;
        if (heroContentOverlay.style.visibility !== 'visible') {
          heroContentOverlay.style.visibility = 'visible';
        }
      } else if (heroContentOverlay.style.visibility !== 'hidden') {
        heroContentOverlay.style.opacity = '0';
        heroContentOverlay.style.visibility = 'hidden';
        heroContentOverlay.style.pointerEvents = 'none';
      }
    }

    const mainHeader = cachedMainHeader;
    const navLogoText = cachedNavLogoText;
    const mainNav = cachedMainNav;
    const searchBtn = cachedSearchBtn;
    const profileBtn = cachedProfileBtn;
    const cartBtn = cachedCartBtn;
    const mobileQrBtn = cachedMobileQrBtn;
    const mobileMenuBtn = cachedMobileMenuBtn;

    // Zero-layout-thrashing theme detection using cached scroll coordinates
    const isInsideMeta = (cachedSkylerTop > 0) && (scrollY + window.innerHeight >= cachedSkylerTop + 100 && scrollY <= cachedSkylerBottom - 60);
    const targetNavTheme = isInsideMeta ? 'meta' : (isMobile || isHeroHidden || progress >= 0.90 ? 'light' : 'hero');

    if (targetNavTheme !== currentNavTheme) {
      currentNavTheme = targetNavTheme;
      if (targetNavTheme === 'meta') {
        // Dark Meta Showcase Section (Translucent Frosted Navbar)
        if (mainHeader) {
          mainHeader.className = 'fixed top-0 left-0 w-full z-50 transition-all duration-300 nav-translucent-header text-white mobile-header-dark shadow-md';
        }
        if (navLogoText) {
          navLogoText.classList.remove('text-slate-950');
          navLogoText.classList.add('text-white');
        }
        if (mainNav) {
          mainNav.classList.remove('text-slate-950');
          mainNav.classList.add('text-white');
        }
        if (searchBtn) searchBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-slate-950 transition-all shadow-md';
        if (profileBtn) profileBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-slate-950 transition-all shadow-md';
        if (cartBtn) cartBtn.className = 'relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-slate-950 transition-all shadow-md';
        if (mobileQrBtn) mobileQrBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-slate-950 transition-all shadow-md';
        if (mobileMenuBtn) mobileMenuBtn.className = 'lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-slate-950 transition-all shadow-md';
      } else if (targetNavTheme === 'light') {
        // White Background Sections: Grid Showcase, Crystal White Showroom, etc.
        if (mainHeader) {
          mainHeader.className = 'fixed top-0 left-0 w-full z-50 transition-all duration-300 bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-950 shadow-sm mobile-header-light';
        }
        if (navLogoText) {
          navLogoText.classList.remove('text-white');
          navLogoText.classList.add('text-slate-950');
        }
        if (mainNav) {
          mainNav.classList.remove('text-white');
          mainNav.classList.add('text-slate-950');
        }
        if (searchBtn) searchBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (profileBtn) profileBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (cartBtn) cartBtn.className = 'relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (mobileQrBtn) mobileQrBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (mobileMenuBtn) mobileMenuBtn.className = 'lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
      } else {
        // Desktop & Mobile Hero (bright white canvas base - crystal high-contrast navbar)
        if (mainHeader) {
          mainHeader.className = 'fixed top-0 left-0 w-full z-50 transition-all duration-300 bg-white/85 backdrop-blur-md border-b border-slate-200/60 text-slate-950 shadow-sm mobile-header-light';
        }
        if (navLogoText) {
          navLogoText.classList.remove('text-white');
          navLogoText.classList.add('text-slate-950');
        }
        if (mainNav) {
          mainNav.classList.remove('text-white');
          mainNav.classList.add('text-slate-950');
        }
        if (searchBtn) searchBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (profileBtn) profileBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (cartBtn) cartBtn.className = 'relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (mobileQrBtn) mobileQrBtn.className = 'w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
        if (mobileMenuBtn) mobileMenuBtn.className = 'lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 backdrop-blur-md border border-slate-300 flex items-center justify-center text-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-sm';
      }
    }

    if (!isMobile && scrollY <= 15) {
      if (isMouseActive) {
        document.body.classList.add('cursor-active');
        if (starCursor) {
          starCursor.style.opacity = '1';
          starCursor.style.visibility = 'visible';
        }
        if (revealLayer) {
          revealLayer.style.opacity = '1';
          revealLayer.style.visibility = 'visible';
        }
      }
    } else {
      document.body.classList.remove('cursor-active');
      if (starCursor) {
        starCursor.style.opacity = '0';
        starCursor.style.visibility = 'hidden';
      }
      if (revealLayer) {
        revealLayer.style.opacity = '0';
        revealLayer.style.visibility = 'hidden';
        revealLayer.style.pointerEvents = 'none';
      }
    }

    // Mobile Touch-To-Reveal Visibility:
    // Disabled on mobile per mobile-only layout update.
    if (mobileTouchReveal && mobileTouchReveal.style.display !== 'none') {
      mobileTouchReveal.style.display = 'none';
      mobileTouchReveal.style.visibility = 'hidden';
      mobileTouchReveal.style.pointerEvents = 'none';
    }
  }

  /* Central 60fps / 120fps Animation Loop with Direct Native Scroll Sync & GPU Yielding */
  function tick() {
    // 1. Direct Scroll Sync:
    // Sync current scroll position directly with raw native scroll.
    // Eliminates lag, rubber-banding, and unpinning jitter between Mac inertial scrolling and canvas rendering.
    currentLerpedScrollY = rawTargetScrollY;

    if (isScrollDirty) {
      const currentScrollProgress = Math.min(Math.max(currentLerpedScrollY / cachedMaxScroll, 0), 1);
      scrollProgress = currentScrollProgress;

      // Only execute canvas sequence sync and organic nature math on desktop when hero section is in view
      if (!isMobileViewport() && currentLerpedScrollY < cachedHeroHeight + 100) {
        syncCanvasFrame(currentScrollProgress);

        try {
          updateOrganicNature(currentScrollProgress);
        } catch (err) {}

        // Ensure active canvas frame is rendered if awaiting newly loaded assets
        const activeSeqCfg = getActiveConfig();
        const currentTargetFrame = Math.min(Math.max(Math.round(scrollProgress * (activeSeqCfg.totalFrames - 1)), 0), activeSeqCfg.totalFrames - 1);
        if (currentTargetFrame !== currentDrawnFrame || currentDrawnConfigName !== activeSeqCfg.name) {
          renderFrame(currentTargetFrame);
        }
      }

      updateStageAndNavbar(currentLerpedScrollY, currentScrollProgress);
      isScrollDirty = false;
    }

    // 3. Desktop Fluid Lerp Momentum for Mask Tracking (Scoped directly to revealLayer for zero full-page style invalidation)
    let isMaskActive = false;
    if (window.innerWidth > 768) {
      if (currentLerpedScrollY <= 15 && isDesktopPointerActive) {
        const lerpFactor = 0.22;
        desktopMaskCurrentX += (desktopMaskTargetX - desktopMaskCurrentX) * lerpFactor;
        desktopMaskCurrentY += (desktopMaskTargetY - desktopMaskCurrentY) * lerpFactor;
        desktopMaskCurrentRadius += (desktopMaskTargetRadius - desktopMaskCurrentRadius) * 0.18;

        const mx = `${desktopMaskCurrentX.toFixed(1)}px`;
        const my = `${desktopMaskCurrentY.toFixed(1)}px`;
        const mr = `${desktopMaskCurrentRadius.toFixed(1)}px`;

        if (revealLayer) {
          revealLayer.style.setProperty('--mouse-x', mx);
          revealLayer.style.setProperty('--mouse-y', my);
          revealLayer.style.setProperty('--mask-radius', mr);
        }

        if (starCursor) {
          starCursor.style.left = mx;
          starCursor.style.top = my;
        }

        if (Math.abs(desktopMaskTargetX - desktopMaskCurrentX) > 0.5 ||
            Math.abs(desktopMaskTargetY - desktopMaskCurrentY) > 0.5 ||
            Math.abs(desktopMaskTargetRadius - desktopMaskCurrentRadius) > 0.5) {
          isMaskActive = true;
        }
      } else if (desktopMaskCurrentRadius > 0.5) {
        desktopMaskCurrentRadius += (0 - desktopMaskCurrentRadius) * 0.25;
        const mr = `${desktopMaskCurrentRadius.toFixed(1)}px`;
        if (revealLayer) {
          revealLayer.style.setProperty('--mask-radius', mr);
        }
        isMaskActive = true;
      }
    }

    // Pause animation loop when completely idle to eliminate background CPU/GPU load
    const isScrollStillMoving = isScrollDirty;

    if (isScrollStillMoving || isMaskActive) {
      requestAnimationFrame(tick);
    } else {
      isTicking = false;
    }
  }

  window.addEventListener('mouseleave', () => {
    if (window.innerWidth > 768) {
      desktopMaskTargetRadius = 0;
    }
  });

  // (Duplicate 3D card interaction consolidated into init3DGridCards at bottom)

  // Clear any legacy pure white mode from localStorage and body
  try {
    localStorage.removeItem('eyecare_pure_white_mode');
    document.body.classList.remove('pure-white-active');
  } catch (err) {}

  // Handle click on Navigation Bar Brand Logo -> Smoothly scrolls to top of page and closes overlays
  window.handleNavbarTitleClick = function(e) {
    if (e && e.preventDefault) e.preventDefault();
    window.closeAllNavOverlays();
    document.body.classList.remove('pure-white-active');
    try {
      localStorage.removeItem('eyecare_pure_white_mode');
    } catch (err) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Full-Page Background Blur Control for Navigation Interactions
  window.setNavBlur = function(enable) {
    const backdrop = document.getElementById('navGlobalBackdrop');
    if (enable) {
      document.body.classList.add('nav-blur-active');
      if (backdrop) backdrop.classList.add('active');
    } else {
      document.body.classList.remove('nav-blur-active');
      if (backdrop) backdrop.classList.remove('active');
    }
  };

  // Close all open navigation overlays, menus, modals, and drawers
  window.closeAllNavOverlays = function() {
    window.setNavBlur(false);

    // Brands Dropdown
    const brandsMenu = document.getElementById('brandsDropdownMenu');
    if (brandsMenu) {
      brandsMenu.classList.remove('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
    }

    // Categories Dropdown
    const categoriesMenu = document.getElementById('categoriesDropdownMenu');
    if (categoriesMenu) {
      categoriesMenu.classList.remove('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
    }

    // AI Glasses Dropdown
    const aiGlassesMenu = document.getElementById('aiGlassesDropdownMenu');
    if (aiGlassesMenu) {
      aiGlassesMenu.classList.remove('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
    }

    // Search Modal
    const searchModal = document.getElementById('luxurySearchModal');
    if (searchModal) {
      searchModal.classList.add('opacity-0', 'pointer-events-none', '-translate-y-4');
      searchModal.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
    }

    // Profile Modal
    const profileModal = document.getElementById('luxuryProfileModal');
    if (profileModal) {
      profileModal.classList.add('translate-x-full');
    }

    // Cart Modal
    const cartModal = document.getElementById('luxuryCartModal');
    if (cartModal) {
      cartModal.classList.add('translate-x-full');
    }

    // Mobile QR Modal
    const qrModal = document.getElementById('mobileQrModal');
    if (qrModal) {
      qrModal.classList.add('opacity-0', 'pointer-events-none');
      qrModal.classList.remove('opacity-100', 'pointer-events-auto');
    }

    // Mobile Drawer
    const drawer = document.getElementById('mobileMenuDrawer');
    const panel = document.getElementById('mobileDrawerPanel');
    if (drawer && panel) {
      drawer.classList.add('pointer-events-none');
      drawer.classList.remove('opacity-100');
      drawer.classList.add('opacity-0');
      panel.classList.add('translate-x-full');
    }
    if (typeof window.resetMobileSections === 'function') {
      window.resetMobileSections();
    }
    document.body.style.overflow = '';
  };

  // Toggle Mobile Experience Live Preview QR Modal
  window.toggleMobileQrModal = function() {
    const modal = document.getElementById('mobileQrModal');
    const card = document.getElementById('mobileQrModalCard');
    if (!modal) return;
    const isOpen = modal.classList.contains('opacity-100');
    if (isOpen) {
      modal.classList.add('opacity-0', 'pointer-events-none');
      modal.classList.remove('opacity-100', 'pointer-events-auto');
      if (card) {
        card.classList.add('scale-95');
        card.classList.remove('scale-100');
      }
      document.body.style.overflow = '';
    } else {
      window.closeAllNavOverlays();
      modal.classList.remove('opacity-0', 'pointer-events-none');
      modal.classList.add('opacity-100', 'pointer-events-auto');
      if (card) {
        card.classList.remove('scale-95');
        card.classList.add('scale-100');
      }
      document.body.style.overflow = 'hidden';
    }
  };

  // Toggle BRANDS Dropdown with Instant Background Blur
  window.toggleBrandsDropdown = function(e) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const menu = document.getElementById('brandsDropdownMenu');
    if (!menu) return;
    const isCurrentlyOpen = menu.classList.contains('is-clicked-open');
    if (isCurrentlyOpen) {
      window.closeAllNavOverlays();
    } else {
      window.closeAllNavOverlays();
      menu.classList.add('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
      window.setNavBlur(true);
    }
  };

  // Toggle CATEGORIES Dropdown with Instant Background Blur
  window.toggleCategoriesDropdown = function(e) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const menu = document.getElementById('categoriesDropdownMenu');
    if (!menu) return;
    const isCurrentlyOpen = menu.classList.contains('is-clicked-open');
    if (isCurrentlyOpen) {
      window.closeAllNavOverlays();
    } else {
      window.closeAllNavOverlays();
      menu.classList.add('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
      window.setNavBlur(true);
    }
  };

  // Toggle AI GLASSES Dropdown with Instant Background Blur
  window.toggleAiGlassesDropdown = function(e) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const menu = document.getElementById('aiGlassesDropdownMenu');
    if (!menu) return;
    const isCurrentlyOpen = menu.classList.contains('is-clicked-open');
    if (isCurrentlyOpen) {
      window.closeAllNavOverlays();
    } else {
      window.closeAllNavOverlays();
      menu.classList.add('is-clicked-open', '!opacity-100', '!translate-y-0', '!pointer-events-auto');
      window.setNavBlur(true);
    }
  };

  // Interactive Header Buttons (BRANDS, CATEGORIES, Search, Profile, Shopping Bag Cart, Mobile Menu)
  function initHeaderButtons() {
    const searchBtn = document.getElementById('searchBtn');
    const profileBtn = document.getElementById('profileBtn');
    const cartBtn = document.getElementById('cartBtn');
    const brandsContainer = document.getElementById('brandsDropdownContainer');
    const brandsNavBtn = document.getElementById('brandsNavBtn');
    const categoriesContainer = document.getElementById('categoriesDropdownContainer');
    const categoriesNavBtn = document.getElementById('categoriesNavBtn');
    const aiGlassesContainer = document.getElementById('aiGlassesDropdownContainer');
    const aiGlassesNavBtn = document.getElementById('aiGlassesNavBtn');

    // BRANDS hover and click blur triggers
    if (brandsContainer) {
      brandsContainer.addEventListener('mouseenter', () => {
        window.setNavBlur(true);
      });
      brandsContainer.addEventListener('mouseleave', () => {
        const menu = document.getElementById('brandsDropdownMenu');
        if (!menu || !menu.classList.contains('is-clicked-open')) {
          window.setNavBlur(false);
        }
      });
    }

    if (brandsNavBtn) {
      brandsNavBtn.addEventListener('click', (e) => {
        window.toggleBrandsDropdown(e);
      });
    }

    // CATEGORIES hover and click blur triggers
    if (categoriesContainer) {
      categoriesContainer.addEventListener('mouseenter', () => {
        window.setNavBlur(true);
      });
      categoriesContainer.addEventListener('mouseleave', () => {
        const menu = document.getElementById('categoriesDropdownMenu');
        if (!menu || !menu.classList.contains('is-clicked-open')) {
          window.setNavBlur(false);
        }
      });
    }

    if (categoriesNavBtn) {
      categoriesNavBtn.addEventListener('click', (e) => {
        window.toggleCategoriesDropdown(e);
      });
    }

    // AI GLASSES hover and click blur triggers
    if (aiGlassesContainer) {
      aiGlassesContainer.addEventListener('mouseenter', () => {
        window.setNavBlur(true);
      });
      aiGlassesContainer.addEventListener('mouseleave', () => {
        const menu = document.getElementById('aiGlassesDropdownMenu');
        if (!menu || !menu.classList.contains('is-clicked-open')) {
          window.setNavBlur(false);
        }
      });
    }

    if (aiGlassesNavBtn) {
      aiGlassesNavBtn.addEventListener('click', (e) => {
        window.toggleAiGlassesDropdown(e);
      });
    }

    // Search button -> opens search bar with instant background blur
    if (searchBtn) {
      searchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modal = document.getElementById('luxurySearchModal');
        if (!modal) return;
        const isOpen = modal.classList.contains('opacity-100');
        if (isOpen) {
          window.closeAllNavOverlays();
        } else {
          window.closeAllNavOverlays();
          modal.classList.remove('opacity-0', 'pointer-events-none', '-translate-y-4');
          modal.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
          window.setNavBlur(true);
          const input = document.getElementById('globalSearchInput');
          if (input) setTimeout(() => input.focus(), 150);
        }
      });
    }

    // Profile button -> opens VIP concierge drawer with instant background blur
    if (profileBtn) {
      profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modal = document.getElementById('luxuryProfileModal');
        if (!modal) return;
        const isOpen = !modal.classList.contains('translate-x-full');
        if (isOpen) {
          window.closeAllNavOverlays();
        } else {
          window.closeAllNavOverlays();
          modal.classList.remove('translate-x-full');
          window.setNavBlur(true);
        }
      });
    }

    // Cart button -> opens shopping bag drawer with instant background blur
    if (cartBtn) {
      cartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modal = document.getElementById('luxuryCartModal');
        if (!modal) return;
        const isOpen = !modal.classList.contains('translate-x-full');
        if (isOpen) {
          window.closeAllNavOverlays();
        } else {
          window.closeAllNavOverlays();
          modal.classList.remove('translate-x-full');
          window.setNavBlur(true);
        }
      });
    }

    // Quick Live Search filter inside Search Modal
    const globalSearchInput = document.getElementById('globalSearchInput');
    if (globalSearchInput) {
      globalSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const val = globalSearchInput.value.toLowerCase().trim();
          if (val.includes('tom') || val.includes('ford')) {
            window.location.href = 'tomford.html';
          } else if (val.includes('ray') || val.includes('ban') || val.includes('aviator') || val.includes('wayfarer')) {
            window.location.href = 'rayban.html';
          } else if (val) {
            window.location.href = `tomford.html?search=${encodeURIComponent(val)}`;
          }
        }
      });
    }

    // Close overlays when clicking outside or pressing Escape
    document.addEventListener('click', (e) => {
      const isNavClick = e.target.closest('#mainHeader') || 
                         e.target.closest('#luxurySearchModal') || 
                         e.target.closest('#luxuryProfileModal') || 
                         e.target.closest('#luxuryCartModal') || 
                         e.target.closest('#mobileMenuDrawer');
      if (!isNavClick) {
        window.closeAllNavOverlays();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        window.closeAllNavOverlays();
      }
    });

    const restoreBodyScroll = () => {
      document.body.style.overflow = '';
    };
    window.addEventListener('pagehide', restoreBodyScroll);
    window.addEventListener('beforeunload', restoreBodyScroll);
  }

  window.resetMobileSections = function() {
    ['Brands', 'Categories'].forEach((sec) => {
      const content = document.getElementById('mobile' + sec + 'Content');
      const chev = document.getElementById('mobile' + sec + 'Chevron');
      const btn = document.getElementById('mobile' + sec + 'ToggleBtn');
      if (content) content.classList.add('hidden');
      if (chev) chev.classList.remove('rotate-180');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  };

  window.toggleMobileSection = function(sectionKey) {
    const key = sectionKey === 'categories' ? 'Categories' : 'Brands';
    const content = document.getElementById('mobile' + key + 'Content');
    const chev = document.getElementById('mobile' + key + 'Chevron');
    const btn = document.getElementById('mobile' + key + 'ToggleBtn');
    if (!content) return;
    const isCollapsed = content.classList.contains('hidden');
    content.classList.toggle('hidden', !isCollapsed);
    if (chev) chev.classList.toggle('rotate-180', isCollapsed);
    if (btn) btn.setAttribute('aria-expanded', isCollapsed ? 'true' : 'false');
  };

  // Slide-out Mobile Navigation Drawer Toggle with Instant Background Blur
  window.toggleMobileMenu = function() {
    const drawer = document.getElementById('mobileMenuDrawer');
    const panel = document.getElementById('mobileDrawerPanel');
    if (!drawer || !panel) return;
    const isClosed = panel.classList.contains('translate-x-full');
    if (isClosed) {
      window.closeAllNavOverlays();
      if (typeof window.resetMobileSections === 'function') {
        window.resetMobileSections();
      }
      drawer.classList.remove('pointer-events-none');
      drawer.classList.add('opacity-100');
      drawer.classList.remove('opacity-0');
      panel.classList.remove('translate-x-full');
      window.setNavBlur(true);
      document.body.style.overflow = 'hidden';
    } else {
      window.closeAllNavOverlays();
    }
  };

  // 3D V-Shape Coverflow Swiper Carousel Initialization
  let coverflowSwiperInstance = null;

  function applyVShapeTransforms(s) {
    if (!s || !s.slides) return;
    const slides = s.slides;
    const isMobile = window.innerWidth <= 768;
    const isSmallMobile = window.innerWidth <= 420;
    const baseStepY = isSmallMobile ? 8 : (isMobile ? 12 : 22);
    const baseOffset = isSmallMobile ? 4 : (isMobile ? 6 : 12);
    const translateZStep = isSmallMobile ? 35 : (isMobile ? 45 : 70);
    const minScale = isSmallMobile ? 0.82 : (isMobile ? 0.80 : 0.75);

    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const progress = slide.progress;
      if (progress === undefined) continue;

      const absProgress = Math.min(Math.abs(progress), 4);
      const translateY = (baseOffset - absProgress * baseStepY);
      const rotateY = Math.max(-32, Math.min(32, -progress * 14));
      const translateZ = -absProgress * translateZStep;
      const scale = Math.max(minScale, 1.04 - absProgress * (isMobile ? 0.05 : 0.06));

      slide.style.transform = `translate3d(0px, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      slide.style.zIndex = Math.round(100 - absProgress * 10);
    }
  }

  function initSwiperVCoverflow() {
    if (typeof Swiper === 'undefined') return false;
    if (coverflowSwiperInstance) return true;

    coverflowSwiperInstance = new Swiper('.v-coverflow-swiper', {
      effect: 'coverflow',
      grabCursor: true,
      centeredSlides: true,
      slidesPerView: 'auto',
      initialSlide: 4,
      loop: true,
      loopedSlides: 8,
      loopAdditionalSlides: 4,
      speed: 500,
      threshold: 6,
      touchRatio: 1.5,
      simulateTouch: true,
      passiveListeners: true,
      autoplay: {
        delay: 3500,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      },
      coverflowEffect: {
        rotate: 0,
        stretch: 0,
        depth: 100,
        modifier: 1,
        slideShadows: false,
      },
      mousewheel: {
        sensitivity: 0.8,
        releaseOnEdges: true,
        forceToAxis: true,
      },
      pagination: {
        el: '.swiper-pagination',
        clickable: true,
      },
      navigation: {
        nextEl: '.swiper-button-next',
        prevEl: '.swiper-button-prev',
      },
      on: {
        init(s) {
          applyVShapeTransforms(s);
          bindSlideInteractions();
          setTimeout(() => {
            if (s && !s.destroyed) {
              s.update();
              applyVShapeTransforms(s);
              bindSlideInteractions();
            }
          }, 60);
        },
        resize(s) {
          if (!s || s.destroyed) return;
          s.update();
          applyVShapeTransforms(s);
        },
        setTranslate(s) {
          applyVShapeTransforms(s);
        },
        setTransition(s, duration) {
          if (!s.slides) return;
          for (let i = 0; i < s.slides.length; i++) {
            s.slides[i].style.transitionDuration = `${duration}ms`;
          }
        },
        slideChange(s) {
          bindSlideInteractions();
        }
      }
    });

    const swiperContainer = document.querySelector('.v-coverflow-swiper');
    if (swiperContainer) {
      let s2DownX = 0;
      let s2DownY = 0;
      let s2PressedSlide = null;

      swiperContainer.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.swiper-button-prev, .swiper-button-next, .swiper-pagination')) {
          s2PressedSlide = null;
          return;
        }
        s2DownX = e.clientX;
        s2DownY = e.clientY;
        s2PressedSlide = e.target.closest('.swiper-slide');
      }, { passive: true });

      swiperContainer.addEventListener('pointerup', (e) => {
        const slide = s2PressedSlide;
        s2PressedSlide = null;
        if (!slide) return;
        if (e.target.closest('.swiper-button-prev, .swiper-button-next, .swiper-pagination')) return;
        if (Math.hypot(e.clientX - s2DownX, e.clientY - s2DownY) > 8) return;
        const idx = getSection2SlideIndex(slide, coverflowSwiperInstance);
        const brandList = (window.EYECARE_BRAND_POSTERS && window.EYECARE_BRAND_POSTERS.section2) || [];
        const entry = Number.isInteger(idx) ? brandList[idx] : null;
        if (entry && window.EYECARE_BRAND_ROUTING) {
          window.EYECARE_BRAND_ROUTING.handleBrandPosterClick(entry);
        }
      });
      let hoverTimer = null;
      let lastHoveredIndex = -1;

      swiperContainer.addEventListener('mousemove', (e) => {
        const slide = e.target.closest('.swiper-slide');
        if (!slide || !coverflowSwiperInstance || coverflowSwiperInstance.destroyed) return;

        let slideIndex = -1;
        if (slide.hasAttribute('data-swiper-slide-index')) {
          slideIndex = parseInt(slide.getAttribute('data-swiper-slide-index'), 10);
        } else {
          slideIndex = Array.from(coverflowSwiperInstance.slides).indexOf(slide);
        }

        if (slideIndex === -1 || slideIndex === coverflowSwiperInstance.realIndex) return;

        if (slideIndex !== lastHoveredIndex) {
          lastHoveredIndex = slideIndex;
          clearTimeout(hoverTimer);
          hoverTimer = setTimeout(() => {
            if (coverflowSwiperInstance && !coverflowSwiperInstance.destroyed) {
              if (typeof coverflowSwiperInstance.slideToLoop === 'function') {
                coverflowSwiperInstance.slideToLoop(slideIndex, 450);
              } else {
                coverflowSwiperInstance.slideTo(slideIndex, 450);
              }
            }
          }, 80);
        }
      });

      swiperContainer.addEventListener('mouseleave', () => {
        lastHoveredIndex = -1;
        clearTimeout(hoverTimer);
      });

      swiperContainer.addEventListener('touchstart', (e) => {
        const slide = e.target.closest('.swiper-slide');
        if (!slide || !coverflowSwiperInstance || coverflowSwiperInstance.destroyed) return;

        let slideIndex = -1;
        if (slide.hasAttribute('data-swiper-slide-index')) {
          slideIndex = parseInt(slide.getAttribute('data-swiper-slide-index'), 10);
        } else {
          slideIndex = Array.from(coverflowSwiperInstance.slides).indexOf(slide);
        }

        if (slideIndex !== -1 && slideIndex !== coverflowSwiperInstance.realIndex) {
          if (typeof coverflowSwiperInstance.slideToLoop === 'function') {
            coverflowSwiperInstance.slideToLoop(slideIndex, 400);
          } else {
            coverflowSwiperInstance.slideTo(slideIndex, 400);
          }
        }
      }, { passive: true });
    }

    function getSection2SlideIndex(slide, swiperInst) {
      if (!slide) return -1;
      if (slide.hasAttribute('data-swiper-slide-index')) {
        const idx = parseInt(slide.getAttribute('data-swiper-slide-index'), 10);
        if (!Number.isNaN(idx)) return idx;
      }
      if (swiperInst && swiperInst.slides) {
        return Array.from(swiperInst.slides).indexOf(slide) % 10;
      }
      return -1;
    }

    function bindSlideInteractions() {
      const slides = document.querySelectorAll('.v-coverflow-swiper .swiper-slide');
      const brandList = (window.EYECARE_BRAND_POSTERS && window.EYECARE_BRAND_POSTERS.section2) || [];

      slides.forEach((slide) => {
        const sIdx = getSection2SlideIndex(slide, coverflowSwiperInstance);
        const brandEntry = Number.isInteger(sIdx) ? brandList[sIdx] : null;
        if (brandEntry) {
          slide.dataset.brandId = brandEntry.id;
          slide.dataset.brandName = brandEntry.brand;
          slide.dataset.hasCatalogue = brandEntry.hasCatalogue ? 'true' : 'false';
          slide.setAttribute('role', 'button');
          slide.setAttribute('tabindex', '0');
          slide.setAttribute('aria-label', `${brandEntry.brand} — ${brandEntry.hasCatalogue ? 'View Catalogue' : 'Curating the Collection'}`);

          const frontFace = slide.querySelector('.block-face-front');
          if (frontFace && !frontFace.querySelector('.poster-hover-cue')) {
            const cue = document.createElement('span');
            cue.className = `poster-hover-cue ${brandEntry.hasCatalogue ? 'is-live' : 'is-upcoming'}`;
            cue.textContent = brandEntry.hasCatalogue ? 'VIEW COLLECTION' : 'CURATING';
            frontFace.appendChild(cue);
          }
        }

        if (slide._bound3dEvents) return;
        slide._bound3dEvents = true;

        if (brandEntry) {
          slide.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (window.EYECARE_BRAND_ROUTING) {
                window.EYECARE_BRAND_ROUTING.handleBrandPosterClick(brandEntry);
              }
            }
          });
        }

        const block = slide.querySelector('.slide-3d-block') || slide;
        const blockInner = slide.querySelector('.block-inner') || block;

        let isHovered = false;
        let animFrameId = null;

        let targetRx = 0, targetRy = 0, targetRz = 0;
        let targetTx = 0, targetTy = 0, targetTz = 0;
        let targetFlipY = 0;

        let currentRx = 0, currentRy = 0, currentRz = 0;
        let currentTx = 0, currentTy = 0, currentTz = 0;
        let currentFlipY = 0;

        function update3DMotion() {
          const lerpFactor = 0.10;

          const isFlipped = block.classList.contains('is-flipped');
          targetFlipY = isFlipped ? 180 : 0;

          currentRx += (targetRx - currentRx) * lerpFactor;
          currentRy += (targetRy - currentRy) * lerpFactor;
          currentRz += (targetRz - currentRz) * lerpFactor;
          currentTx += (targetTx - currentTx) * lerpFactor;
          currentTy += (targetTy - currentTy) * lerpFactor;
          currentTz += (targetTz - currentTz) * lerpFactor;
          currentFlipY += (targetFlipY - currentFlipY) * lerpFactor;

          const totalRy = currentFlipY + currentRy;

          blockInner.style.transform = `perspective(1200px) rotateX(${currentRx.toFixed(2)}deg) rotateY(${totalRy.toFixed(2)}deg) rotateZ(${currentRz.toFixed(2)}deg) translate3d(${currentTx.toFixed(2)}px, ${currentTy.toFixed(2)}px, ${currentTz.toFixed(2)}px) scale3d(1.04, 1.04, 1.04)`;
          blockInner.style.boxShadow = `${-currentTx.toFixed(1)}px ${-currentTy.toFixed(1)}px 45px rgba(0, 0, 0, 0.6)`;

          const isStillMoving = 
            Math.abs(targetRx - currentRx) > 0.01 ||
            Math.abs(targetRy - currentRy) > 0.01 ||
            Math.abs(targetTx - currentTx) > 0.01 ||
            Math.abs(targetTy - currentTy) > 0.01 ||
            Math.abs(targetFlipY - currentFlipY) > 0.1;

          if (isHovered || isStillMoving) {
            animFrameId = requestAnimationFrame(update3DMotion);
          } else {
            currentRx = 0; currentRy = 0; currentRz = 0;
            currentTx = 0; currentTy = 0; currentTz = 0;
            currentFlipY = targetFlipY;
            blockInner.style.transform = `perspective(1200px) rotateX(0deg) rotateY(${currentFlipY}deg) rotateZ(0deg) translate3d(0px, 0px, 0px) scale3d(1, 1, 1)`;
            blockInner.style.boxShadow = '0 45px 90px -15px rgba(0, 0, 0, 0.65)';
            animFrameId = null;
          }
        }

        function startAnimLoop() {
          if (!animFrameId) {
            animFrameId = requestAnimationFrame(update3DMotion);
          }
        }

        let slideRect = null;
        function updateSlideRect() {
          slideRect = slide.getBoundingClientRect();
        }

        function setTargetFromPointer(clientX, clientY) {
          if (!slideRect) updateSlideRect();
          const rect = slideRect;
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;

          const deltaX = Math.max(-1, Math.min(1, (x - centerX) / centerX));
          const deltaY = Math.max(-1, Math.min(1, (y - centerY) / centerY));

          targetRx = -deltaY * 15;
          targetRy = deltaX * 18;
          targetRz = deltaX * deltaY * -5;
          targetTx = deltaX * 12;
          targetTy = deltaY * 12;
          targetTz = 30;

          startAnimLoop();
        }

        function resetTargetPointer() {
          isHovered = false;
          slideRect = null;
          targetRx = 0; targetRy = 0; targetRz = 0;
          targetTx = 0; targetTy = 0; targetTz = 0;
          startAnimLoop();
        }

        slide.addEventListener('mouseenter', () => { isHovered = true; updateSlideRect(); }, { passive: true });
        slide.addEventListener('mousemove', (e) => {
          isHovered = true;
          setTargetFromPointer(e.clientX, e.clientY);
        }, { passive: true });
        slide.addEventListener('mouseleave', resetTargetPointer, { passive: true });

        let touchStartX = 0;
        let touchStartY = 0;
        let touchMoved = false;

        slide.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches.length > 0) {
            updateSlideRect();
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchMoved = false;
            isHovered = true;
            setTargetFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }
        }, { passive: true });

        slide.addEventListener('touchmove', (e) => {
          if (e.touches && e.touches.length > 0) {
            const dx = Math.abs(e.touches[0].clientX - touchStartX);
            const dy = Math.abs(e.touches[0].clientY - touchStartY);
            if (dx > 8 || dy > 8) {
              touchMoved = true;
            }
            isHovered = true;
            setTargetFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }
        }, { passive: true });

        slide.addEventListener('touchend', resetTargetPointer, { passive: true });

        slide.addEventListener('click', () => {
          if (touchMoved) {
            touchMoved = false;
            return;
          }
          block.classList.toggle('is-flipped');
          startAnimLoop();
        });
      });
    }

    bindSlideInteractions();
    return true;
  }

  /* Master GSAP 3D Scroll Sequence for Meta Showcase (5 Scenes: Aviator -> Wayfarer -> Skyler -> HSTN -> Vanguard) */
  function initMetaMasterSequence() {
    const sec = document.getElementById('showcase-skyler');
    if (!sec) return;

    const scene0 = document.getElementById('meta-scene-0');
    const scene1 = document.getElementById('meta-scene-1');
    const scene2 = document.getElementById('meta-scene-2');
    const scene3 = document.getElementById('meta-scene-3');
    const scene4 = document.getElementById('meta-scene-4');

    if (!scene0 || !scene1 || !scene2 || !scene3 || !scene4) return;

    const s0Bg = sec.querySelector('.scene0-bg');
    const s0Text = sec.querySelector('.scene0-text-img');
    const s0Glasses = sec.querySelector('.scene0-glasses-img');
    const s0Hint = sec.querySelector('.scene0-action-hint');

    const s1BgTop = sec.querySelector('.scene1-bg-top');
    const s1BgBottom = sec.querySelector('.scene1-bg-bottom');
    const s1Text = sec.querySelector('.scene1-text-img');
    const s1Glasses = sec.querySelector('.scene1-glasses-img');
    const s1Hint = sec.querySelector('.scene1-action-hint');

    const s2BgTop = sec.querySelector('.scene2-bg-top');
    const s2BgBottom = sec.querySelector('.scene2-bg-bottom');
    const s2Text = sec.querySelector('.scene2-text-img');
    const s2Glasses = sec.querySelector('.scene2-glasses-img');
    const s2Hint = sec.querySelector('.scene2-action-hint');

    const s3BgTop = sec.querySelector('.scene3-bg-top');
    const s3BgBottom = sec.querySelector('.scene3-bg-bottom');
    const s3Text = sec.querySelector('.scene3-text-img');
    const s3Glasses = sec.querySelector('.scene3-glasses-img');
    const s3Hint = sec.querySelector('.scene3-action-hint');

    const s4Bg = sec.querySelector('.scene4-bg');
    const s4Text = sec.querySelector('.scene4-text-img');
    const s4Glasses = sec.querySelector('.scene4-glasses-img');
    const s4Hint = sec.querySelector('.scene4-action-hint');

    const logoRayban = sec.querySelector('.meta-logo-rayban');
    const logoOakley = sec.querySelector('.meta-logo-oakley');

    const wrapper0 = sec.querySelector('.scene0-product-wrapper');
    const wrapper1 = sec.querySelector('.scene1-product-wrapper');
    const wrapper2 = sec.querySelector('.scene2-product-wrapper');
    const wrapper3 = sec.querySelector('.scene3-product-wrapper');
    const wrapper4 = sec.querySelector('.scene4-product-wrapper');

    if (typeof gsap !== 'undefined') {
      // Continuous weightless floating animation (y: -15, yoyo: true, repeat: -1, duration: 3)
      [wrapper0, wrapper1, wrapper2, wrapper3, wrapper4].forEach(wrapper => {
        if (wrapper) {
          gsap.to(wrapper, {
            y: -15,
            duration: 3,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
          });
        }
      });
    }

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);

      // Kill any previous ScrollTriggers on this trigger
      ScrollTrigger.getAll().forEach(st => {
        if (st.trigger === sec) st.kill();
      });

      // Anchor all scene containers; only Scene 0 (Aviator) is visible initially
      gsap.set(scene0, { autoAlpha: 1, visibility: 'visible', y: 0, x: 0, zIndex: 10 });
      gsap.set(scene1, { autoAlpha: 0, visibility: 'hidden', y: 0, x: 0, zIndex: 11 });
      gsap.set(scene2, { autoAlpha: 0, visibility: 'hidden', y: 0, x: 0, zIndex: 12 });
      gsap.set(scene3, { autoAlpha: 0, visibility: 'hidden', y: 0, x: 0, zIndex: 13 });
      gsap.set(scene4, { autoAlpha: 0, visibility: 'hidden', y: 0, x: 0, zIndex: 14 });

      // Header logo setup (Ray-Ban Meta visible initially, Oakley Meta hidden initially)
      if (logoRayban) gsap.set(logoRayban, { opacity: 1 });
      if (logoOakley) gsap.set(logoOakley, { opacity: 0 });

      // Device-aware initial scales for PC vs mobile
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const initialS0Scale = isMobile ? 1.02 : 1.45;
      const exitS0Scale = isMobile ? 0.88 : 0.92;
      const enterS1Scale = isMobile ? 1.20 : 1.48;
      const exitS1Scale = isMobile ? 0.88 : 0.92;

      // Initial Scene 0 Setup (Aviator centered in front, scale 1.45 on PC, 1.02 on Mobile)
      if (s0Glasses) gsap.set(s0Glasses, { scale: initialS0Scale, opacity: 1, x: isMobile ? 8 : 0, y: isMobile ? -6 : 0 });
      if (s0Text) gsap.set(s0Text, { x: '0vw', opacity: 1 });
      if (s0Bg) gsap.set(s0Bg, { scale: 1.0, opacity: 1 });
      if (s0Hint) gsap.set(s0Hint, { opacity: 1 });

      // Initial Scene 1 Setup (Wayfarer starts offscreen right at x: 60vw with opacity 0)
      if (s1Glasses) gsap.set(s1Glasses, { scale: isMobile ? 1.0 : 1.12, opacity: 0, x: 0, y: 0 });
      if (s1Text) gsap.set(s1Text, { x: '60vw', opacity: 0 });
      if (s1BgTop) gsap.set(s1BgTop, { y: '-100vh', opacity: 0 });
      if (s1BgBottom) gsap.set(s1BgBottom, { y: '100vh', opacity: 0 });
      if (s1Hint) gsap.set(s1Hint, { opacity: 0 });

      // Initial Scene 2 Setup (Skyler centered in front, starting offscreen right at x: 60vw with opacity 0)
      if (s2Glasses) gsap.set(s2Glasses, { scale: 1.0, opacity: 0, x: 0, y: 0 });
      if (s2Text) gsap.set(s2Text, { x: '60vw', opacity: 0 });
      if (s2BgTop) gsap.set(s2BgTop, { y: '-100vh', opacity: 0 });
      if (s2BgBottom) gsap.set(s2BgBottom, { y: '100vh', opacity: 0 });
      if (s2Hint) gsap.set(s2Hint, { opacity: 0 });

      // Initial Scene 3 Setup (HSTN centered in front, starting offscreen right at x: 60vw with opacity 0)
      if (s3Glasses) gsap.set(s3Glasses, { scale: 1.0, opacity: 0, x: 0, y: 0 });
      if (s3Text) gsap.set(s3Text, { x: '60vw', opacity: 0 });
      if (s3BgTop) gsap.set(s3BgTop, { y: '-100vh', opacity: 0 });
      if (s3BgBottom) gsap.set(s3BgBottom, { y: '100vh', opacity: 0 });
      if (s3Hint) gsap.set(s3Hint, { opacity: 0 });

      // Initial Scene 4 Setup (Vanguard centered in front, starting offscreen right at x: 60vw with opacity 0)
      if (s4Glasses) gsap.set(s4Glasses, { scale: 1.0, opacity: 0, x: 0, y: 0 });
      if (s4Text) gsap.set(s4Text, { x: '60vw', opacity: 0 });
      if (s4Bg) gsap.set(s4Bg, { opacity: 0 });
      if (s4Hint) gsap.set(s4Hint, { opacity: 0 });

      // Responsive dynamic scroll distance and luxury-grade scrub damping
      const scrollEndDistance = isMobile ? '+=420%' : '+=480%';
      const scrubDamping = isMobile ? 0.6 : 0.8;

      // Master ScrollTrigger Timeline for 5 Scenes (Aviator -> Wayfarer -> Skyler -> HSTN -> Vanguard)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          pin: true,
          pinSpacing: true,
          start: 'top top',
          end: scrollEndDistance,
          scrub: scrubDamping,
          anticipatePin: 0,
          fastScrollEnd: true,
          preventOverlaps: true,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            cachedSkylerTop = self.start;
            cachedSkylerBottom = self.end;
          }
        }
      });

      // Smooth landing navigation for anchor links targeting #showcase-skyler
      document.querySelectorAll('a[href="#showcase-skyler"]').forEach(anchor => {
        if (anchor.dataset.smoothLandingBound) return;
        anchor.dataset.smoothLandingBound = 'true';
        anchor.addEventListener('click', (e) => {
          e.preventDefault();
          const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
          const skylerTrig = triggers.find(t => t.trigger === sec);
          const targetY = skylerTrig ? skylerTrig.start : sec.offsetTop;
          window.scrollTo({
            top: targetY,
            behavior: 'smooth'
          });
          if (history.pushState) {
            history.pushState(null, null, '#showcase-skyler');
          }
        });
      });

      // =========================================================================
      // SCENE 0 (AVIATOR) INSTANT LANDING & FLUID IMMEDIATE PROGRESSION
      // Initial state is 100% visible, centered, and sharp with zero dead zone (0.1s settle)
      // =========================================================================

      // =========================================================================
      // TRANSITION 1: SCENE 0 (AVIATOR) -> SCENE 1 (WAYFARER) (Time: 0.1 -> 1.0)
      // =========================================================================
      if (s0Text) tl.to(s0Text, { x: '-50vw', opacity: 0, ease: 'power1.in', duration: 0.55 }, 0.1);
      if (s0Glasses) tl.to(s0Glasses, { scale: exitS0Scale, opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 0.18);
      if (s0Bg) tl.to(s0Bg, { scale: 1.06, opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 0.18);
      if (s0Hint) tl.to(s0Hint, { opacity: 0, ease: 'power1.in', duration: 0.25 }, 0.1);

      tl.set(scene1, { autoAlpha: 1, visibility: 'visible' }, 0.2);
      if (s1BgTop) tl.fromTo(s1BgTop, { y: '-100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 0.25);
      if (s1BgBottom) tl.fromTo(s1BgBottom, { y: '100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 0.25);
      if (s1Glasses) tl.fromTo(s1Glasses, { scale: isMobile ? 1.0 : 1.12, opacity: 0 }, { scale: enterS1Scale, opacity: 1, ease: 'power1.out', duration: 0.6 }, 0.35);
      if (s1Text) tl.fromTo(s1Text, { x: '50vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power1.out', duration: 0.55 }, 0.4);
      if (s1Hint) tl.fromTo(s1Hint, { opacity: 0 }, { opacity: 1, ease: 'power1.out', duration: 0.25 }, 0.7);

      // Cleanly hide scene0 so it leaves GPU compositor and cannot overlap subsequent scenes
      tl.set(scene0, { autoAlpha: 0, visibility: 'hidden' }, 0.95);

      // =========================================================================
      // DWELL HOLD: SCENE 1 (WAYFARER) RESTS FULLY ASSEMBLED (Time: 1.0 -> 1.2)
      // =========================================================================

      // =========================================================================
      // TRANSITION 2: SCENE 1 (WAYFARER) -> SCENE 2 (SKYLER) (Time: 1.2 -> 2.1)
      // =========================================================================
      if (s1Text) tl.to(s1Text, { x: '-50vw', opacity: 0, ease: 'power1.in', duration: 0.55 }, 1.2);
      if (s1Glasses) tl.to(s1Glasses, { scale: exitS1Scale, opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 1.25);
      if (s1BgTop) tl.to(s1BgTop, { y: '-100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 1.25);
      if (s1BgBottom) tl.to(s1BgBottom, { y: '100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 1.25);
      if (s1Hint) tl.to(s1Hint, { opacity: 0, ease: 'power1.in', duration: 0.25 }, 1.2);

      tl.set(scene2, { autoAlpha: 1, visibility: 'visible' }, 1.3);
      if (s2BgTop) tl.fromTo(s2BgTop, { y: '-100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 1.35);
      if (s2BgBottom) tl.fromTo(s2BgBottom, { y: '100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 1.35);
      if (s2Glasses) tl.fromTo(s2Glasses, { scale: 1.12, opacity: 0 }, { scale: 1.0, opacity: 1, ease: 'power1.out', duration: 0.6 }, 1.45);
      if (s2Text) tl.fromTo(s2Text, { x: '50vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power1.out', duration: 0.55 }, 1.5);
      if (s2Hint) tl.fromTo(s2Hint, { opacity: 0 }, { opacity: 1, ease: 'power1.out', duration: 0.25 }, 1.8);

      tl.set(scene1, { autoAlpha: 0, visibility: 'hidden' }, 2.05);

      // =========================================================================
      // DWELL HOLD: SCENE 2 (SKYLER) RESTS FULLY ASSEMBLED (Time: 2.1 -> 2.3)
      // =========================================================================

      // =========================================================================
      // TRANSITION 3: SCENE 2 (SKYLER) -> SCENE 3 (HSTN) (Time: 2.3 -> 3.2)
      // =========================================================================
      if (s2Text) tl.to(s2Text, { x: '-50vw', opacity: 0, ease: 'power1.in', duration: 0.55 }, 2.3);
      if (s2Glasses) tl.to(s2Glasses, { scale: 0.92, opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 2.35);
      if (s2BgTop) tl.to(s2BgTop, { y: '-100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 2.35);
      if (s2BgBottom) tl.to(s2BgBottom, { y: '100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 2.35);
      if (s2Hint) tl.to(s2Hint, { opacity: 0, ease: 'power1.in', duration: 0.25 }, 2.3);

      // Top Header Brand Logo: Smooth crossfade from Ray-Ban | Meta to Oakley | Meta
      if (logoRayban) tl.to(logoRayban, { opacity: 0, ease: 'power1.inOut', duration: 0.4 }, 2.45);
      if (logoOakley) tl.fromTo(logoOakley, { opacity: 0 }, { opacity: 1, ease: 'power1.inOut', duration: 0.4 }, 2.5);

      tl.set(scene3, { autoAlpha: 1, visibility: 'visible' }, 2.4);
      if (s3BgTop) tl.fromTo(s3BgTop, { y: '-100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 2.45);
      if (s3BgBottom) tl.fromTo(s3BgBottom, { y: '100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power1.out', duration: 0.65 }, 2.45);
      if (s3Glasses) tl.fromTo(s3Glasses, { scale: 1.12, opacity: 0 }, { scale: 1.0, opacity: 1, ease: 'power1.out', duration: 0.6 }, 2.55);
      if (s3Text) tl.fromTo(s3Text, { x: '50vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power1.out', duration: 0.55 }, 2.6);
      if (s3Hint) tl.fromTo(s3Hint, { opacity: 0 }, { opacity: 1, ease: 'power1.out', duration: 0.25 }, 2.9);

      tl.set(scene2, { autoAlpha: 0, visibility: 'hidden' }, 3.15);

      // =========================================================================
      // DWELL HOLD: SCENE 3 (HSTN) RESTS FULLY ASSEMBLED (Time: 3.2 -> 3.4)
      // =========================================================================

      // =========================================================================
      // TRANSITION 4: SCENE 3 (HSTN) -> SCENE 4 (VANGUARD) (Time: 3.4 -> 4.3)
      // =========================================================================
      if (s3Text) tl.to(s3Text, { x: '-50vw', opacity: 0, ease: 'power1.in', duration: 0.55 }, 3.4);
      if (s3Glasses) tl.to(s3Glasses, { scale: 0.88, opacity: 0, ease: 'power1.inOut', duration: 0.55 }, 3.45);
      if (s3BgTop) tl.to(s3BgTop, { y: '-100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 3.45);
      if (s3BgBottom) tl.to(s3BgBottom, { y: '100vh', opacity: 0, ease: 'power1.inOut', duration: 0.6 }, 3.45);
      if (s3Hint) tl.to(s3Hint, { opacity: 0, ease: 'power1.in', duration: 0.25 }, 3.4);

      tl.set(scene4, { autoAlpha: 1, visibility: 'visible' }, 3.5);
      if (s4Bg) tl.fromTo(s4Bg, { opacity: 0 }, { opacity: 1, ease: 'power1.out', duration: 0.65 }, 3.55);
      if (s4Glasses) tl.fromTo(s4Glasses, { scale: 1.15, opacity: 0, y: 15 }, { scale: 1.0, opacity: 1, y: 0, ease: 'power1.out', duration: 0.65 }, 3.65);
      if (s4Text) tl.fromTo(s4Text, { x: '50vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power1.out', duration: 0.55 }, 3.7);
      if (s4Hint) tl.fromTo(s4Hint, { opacity: 0, y: 15 }, { opacity: 1, y: 0, ease: 'power1.out', duration: 0.3 }, 4.0);

      tl.set(scene3, { autoAlpha: 0, visibility: 'hidden' }, 4.25);

      // =========================================================================
      // DWELL HOLD: SCENE 4 (VANGUARD) RESTS FULLY ASSEMBLED (Time: 4.3 -> 4.6)
      // =========================================================================

      // =========================================================================
      // SCENE 4 (VANGUARD) SHOWCASE HOLD & BUTTERY-SMOOTH EXIT TO NEXT SECTION
      // (Time: 4.6 -> 5.0)
      // =========================================================================
      if (s4Glasses) tl.to(s4Glasses, { y: -65, scale: 1.05, opacity: 0, ease: 'power1.in', duration: 0.4 }, 4.6);
      if (s4Text) tl.to(s4Text, { y: -80, opacity: 0, ease: 'power1.in', duration: 0.4 }, 4.6);
      if (s4Hint) tl.to(s4Hint, { opacity: 0, duration: 0.2 }, 4.6);
      if (s4Bg) tl.to(s4Bg, { opacity: 0.15, ease: 'power1.in', duration: 0.4 }, 4.6);
      if (logoOakley) tl.to(logoOakley, { opacity: 0, duration: 0.3 }, 4.65);
    }

    // Lock all 5 scene product wrappers completely flat with zero 3D rotation or tilt cut artifacts
    if (typeof gsap !== 'undefined') {
      [wrapper0, wrapper1, wrapper2, wrapper3, wrapper4].forEach(wrapper => {
        if (wrapper) {
          gsap.set(wrapper, { rotateX: 0, rotateY: 0, rotationX: 0, rotationY: 0, clearProps: 'rotateX,rotateY,rotationX,rotationY' });
        }
      });
    }
  }

  /* Interactive Product Detail Viewport Modals */
  const PRODUCTS_CATALOG = {
    aviator: {
      brand: 'RAY-BAN | META',
      title: 'RAY-BAN META AVIATOR',
      price: '$1,020.00',
      desc: 'The legendary pilot teardrop silhouette reimagined with Meta spatial intelligence. Hand-polished translucent brown crystal acetate frame with dual ultra-wide 12MP cameras, open-ear spatial audio speakers, and capacitive touch controls.',
      img: 'meta/new meta section/scene0_glasses.png',
      lens: 'HD Polarized Anti-Reflective Amber Solar Shield',
      frame: 'Translucent Amber Crystal Cellulose Acetate',
      smart: 'Meta AI Voice Command, 12MP Dual Cameras & Spatial Audio'
    },
    wayfarer: {
      brand: 'RAY-BAN | META',
      title: 'RAY-BAN META WAYFARER',
      price: '$990.00',
      desc: 'The timeless Wayfarer silhouette infused with Meta spatial AI tech. Transparent crystal acetate frame with dual 12MP ultra-wide cameras, open-ear spatial speakers, and capacitive touch controls.',
      img: 'meta/new meta section/329269-removebg-preview (1).png',
      lens: 'Polarized Anti-Reflective Dark Lenses',
      frame: 'Transparent Crystal Cellulose Acetate',
      smart: 'Capacitive Touch, 12MP Cameras & Spatial Audio'
    },
    skyler: {
      brand: 'RAY-BAN | META',
      title: 'RAY-BAN META SKYLER',
      price: '$980.00',
      desc: 'The iconic Ray-Ban Skyler silhouette reimagined with Meta next-gen smart technology. Hand-polished organic acetate frame in soft pink blossom, fitted with anti-reflective solar lenses, dual ultra-wide 12MP cameras, and immersive open-ear audio speakers.',
      img: 'meta/new meta section/329281-removebg-preview (1).png',
      lens: 'Gradient Anti-Reflective Solar Lenses',
      frame: 'Japanese Organic Cellulose Acetate',
      smart: 'Meta AI Voice Command, 12MP Cameras & Spatial Audio'
    },
    hstn: {
      brand: 'OAKLEY | META',
      title: 'OAKLEY META HSTN',
      price: '$1,050.00',
      desc: 'The iconic Oakley HSTN geometry combined with Meta spatial intelligence. Gold crystal transparent frame featuring dual 12MP cameras, polarized high-definition solar lenses, and immersive spatial audio.',
      img: 'meta/new meta section/scene3_glasses.png',
      lens: 'HD Polarized Bronze Solar Shield',
      frame: 'Gold Transparent BiO-Matter & Titanium',
      smart: '12MP Dual Cameras, Meta Spatial AI & Audio'
    },
    vanguard: {
      brand: 'OAKLEY | META',
      title: 'OAKLEY META VANGUARD',
      price: '$1,180.00',
      desc: 'The ultimate athletic smart shield engineered for extreme performance. Volcanic red PRIZM solar shield, dual ultra-HD 12MP spatial cameras, open-ear spatial audio, and high-velocity impact defense.',
      img: 'meta/new meta section/scene4_glasses.png',
      lens: 'PRIZM Red Mirror High-Velocity Shield',
      frame: 'Matte Charcoal BiO-Matter & Titanium',
      smart: '12MP Dual Cameras, Meta Spatial AI & Audio'
    }
  };

  function initProductDetailModals() {
    const modal = document.getElementById('productModal');
    const backdrop = document.getElementById('modalBackdrop');
    const closeBtn = document.getElementById('modalCloseBtn');
    const brandBadge = document.getElementById('modalBrandBadge');
    const title = document.getElementById('modalProductTitle');
    const price = document.getElementById('modalProductPrice');
    const desc = document.getElementById('modalProductDesc');
    const img = document.getElementById('modalProductImg');
    const specLens = document.getElementById('modalSpecLens');
    const specFrame = document.getElementById('modalSpecFrame');
    const specSmart = document.getElementById('modalSpecSmart');
    const modalActionsSlot = document.getElementById('modalActionsSlot');
    const cartBadge = document.getElementById('cartCountBadge');

    let cartCount = 0;
    let activeModalProduct = null;

    function syncModalAvailability(prod) {
      if (!window.ShopifyStorefront || !prod || !modalActionsSlot) return;
      const applyModalState = p => {
        const st = window.ShopifyStorefront.getAvailabilityState(p);
        if (st.canAddToCart) {
          modalActionsSlot.innerHTML = `
            <button id="modalAddToCartBtn" type="button"
              class="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm tracking-wider uppercase rounded-xl transition-all shadow-lg hover:shadow-amber-400/20 flex items-center justify-center gap-2 cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <span>ADD TO CART</span>
            </button>`;
          const dynAddBtn = document.getElementById('modalAddToCartBtn');
          if (dynAddBtn) {
            dynAddBtn.addEventListener('click', async () => {
              if (window.ShopifyStorefront && activeModalProduct) {
                const res = await window.ShopifyStorefront.addToCart(activeModalProduct);
                if (res && res.redirectedToWhatsApp) {
                  syncModalAvailability(activeModalProduct);
                  return;
                }
              }
              cartCount++;
              if (cartBadge) cartBadge.textContent = cartCount;
              dynAddBtn.textContent = 'ADDED TO CART!';
              dynAddBtn.classList.remove('bg-amber-400', 'text-slate-950');
              dynAddBtn.classList.add('bg-emerald-500', 'text-white');
              setTimeout(() => {
                dynAddBtn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg><span>ADD TO CART</span>`;
                dynAddBtn.classList.remove('bg-emerald-500', 'text-white');
                dynAddBtn.classList.add('bg-amber-400', 'text-slate-950');
              }, 1800);
            });
          }
        } else {
          modalActionsSlot.innerHTML = `
            <button type="button" id="modalInquireNowBtn"
              class="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm tracking-wider uppercase rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer">
              <span>INQUIRE NOW</span>
            </button>
            <div id="modalInquiryChannels" class="hidden grid grid-cols-2 gap-2">
              <a id="modalCallLink" href="tel:+918160978349"
                class="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs uppercase tracking-wider transition-colors">
                <span>Call Now</span>
              </a>
              <a id="modalWhatsappLink" href="${st.whatsappUrl}" target="_blank" rel="noopener noreferrer"
                class="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold text-xs uppercase tracking-wider transition-colors">
                <span>WhatsApp</span>
              </a>
            </div>`;
          const dynInqBtn = document.getElementById('modalInquireNowBtn');
          const dynChannels = document.getElementById('modalInquiryChannels');
          if (dynInqBtn && dynChannels) {
            dynInqBtn.addEventListener('click', (e) => {
              e.preventDefault();
              dynChannels.classList.toggle('hidden');
            });
          }
        }
      };
      applyModalState(prod);
      window.ShopifyStorefront.fetchLiveProductStatus(prod).then(live => {
        if (live && activeModalProduct === prod) {
          window.ShopifyStorefront.mergeLiveIntoProduct(prod, live);
          applyModalState(prod);
        }
      }).catch(() => {});
    }

    function openModal(data) {
      if (!modal || !data) return;
      if (brandBadge) brandBadge.textContent = data.brand || 'HAUTE OPTICS';
      if (title) title.textContent = data.title || 'LUXURY EYEWEAR';
      if (price) price.textContent = data.price || '$850.00';
      if (desc) desc.textContent = data.desc || 'Precision engineered haute optics with hand-polished cellulose acetate and AR lenses.';
      if (img) img.src = data.img || '';
      if (specLens) specLens.textContent = data.lens || 'Anti-Reflective Optical Glass';
      if (specFrame) specFrame.textContent = data.frame || 'Japanese Titanium & Acetate';
      if (specSmart) specSmart.textContent = data.smart || 'Meta AI Voice & Open-Ear Audio';

      activeModalProduct = {
        id: data.sku || data.title,
        sku: data.sku || data.title,
        title: data.title,
        brand: data.brand,
        price: parseFloat(String(data.price || '0').replace(/[^0-9.]/g, '')) || 0,
        formattedPrice: data.price,
        mainImage: data.img || ''
      };
      syncModalAvailability(activeModalProduct);

      modal.classList.add('modal-active');
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.remove('modal-active');
      document.body.style.overflow = '';
    }

    // Section 2 brand posters are routed dynamically via EYECARE_BRAND_ROUTING & EYECARE_BRAND_POSTERS.section2.
    // Section 4 Sunglasses are direct clickable product links leading to product.html.

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    const config = getActiveConfig();
    const targetIdx = Math.min(Math.max(Math.round(scrollProgress * (config.totalFrames - 1)), 0), config.totalFrames - 1);
    renderFrame(targetIdx, true);
    if (coverflowSwiperInstance && !coverflowSwiperInstance.destroyed) {
      coverflowSwiperInstance.update();
      applyVShapeTransforms(coverflowSwiperInstance);
    }
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.refresh();
    }
  });

  // Instant visual canvas startup - render frame 0 within first milliseconds
  function initVisualCanvasImmediate() {
    resizeCanvas();
    handleScroll();
    if (!activeIsMobile && (window.scrollY || window.pageYOffset || 0) <= 15) {
      updateCursorAndMask(window.innerWidth / 2, window.innerHeight * 0.45);
    }
    initSequenceRenderer();
    if (window.location.hash) {
      setTimeout(handleScroll, 60);
      setTimeout(handleScroll, 280);
    }
  }
  initVisualCanvasImmediate();

  // Interactive component initialization sequence (Run ONCE when libraries are ready)
  let isInitialized = false;
  let retries = 0;

  // Clean Product Grid Cards: standard & flat static cards without 3D hover rotation
  function init3DGridCards() {
    try {
      const cards = document.querySelectorAll('.grid-3d-card, .balmain-card, .ck-card');
      if (!cards || cards.length === 0) return;
      cards.forEach((card) => {
        // Enforce standard clean static presentation
        card.style.transform = 'none';
        card.style.perspective = 'none';
      });
    } catch (e) {
      console.warn('init3DGridCards notice:', e);
    }
  }

  function runInitialization() {
    if (isInitialized) return;
    isInitialized = true;

    try { resizeCanvas(); } catch (e) { console.warn(e); }
    try { handleScroll(); } catch (e) { console.warn(e); }
    // Redundant hero ScrollTrigger removed to guarantee single, isolated RAF scroll scrub loop
    try { init3DGridCards(); } catch (e) { console.warn(e); }
    try { initHeaderButtons(); } catch (e) { console.warn(e); }
    try { initSwiperVCoverflow(); } catch (e) { console.warn(e); }
    try { initMetaMasterSequence(); } catch (e) { console.warn(e); }
    try { initProductDetailModals(); } catch (e) { console.warn(e); }

    if (typeof ScrollTrigger !== 'undefined') {
      setTimeout(() => ScrollTrigger.refresh(), 300);
    }
  }

  function checkLibrariesAndInit() {
    if (isInitialized) return;
    if (typeof Swiper !== 'undefined' && typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      runInitialization();
    } else if (retries < 25) {
      retries++;
      setTimeout(checkLibrariesAndInit, 100);
    } else {
      runInitialization();
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    checkLibrariesAndInit();
  } else {
    document.addEventListener('DOMContentLoaded', checkLibrariesAndInit);
  }

  window.addEventListener('load', () => {
    runInitialization();
  });

  requestTick();
})();
