/**
 * EYE CARE — PC Interactive 3D Character Hero Engine (Desktop Viewports: >= 769px)
 *
 * Resting State:
 * - Displays the sharp static image (assets/pc-hero/pc-hero-static-idle.jpg) at all times
 *   when idle (initial load, when mouse stops moving, or when cursor leaves the hero).
 * - Keeps the video canvas hidden underneath (opacity: 0) at rest so the resting view
 *   never shows softer video glasses.
 *
 * Active Hover State:
 * - When the mouse hovers and moves across the hero, smoothly cross-fades (0.15s ease)
 *   to the 1920x1080 video canvas so the character tracks the cursor 360°, and smoothly
 *   cross-fades back to the static image when the mouse stops moving or leaves.
 */

(function () {
  'use strict';

  function initPCHeroEngine() {
    const section = document.getElementById('pc-hero-interactive');
    if (!section) return;

    // Desktop only check (defer until resized to desktop if currently on mobile)
    if (window.innerWidth < 769) {
      const onResizeToDesktop = () => {
        if (window.innerWidth >= 769) {
          window.removeEventListener('resize', onResizeToDesktop);
          initPCHeroEngine();
        }
      };
      window.addEventListener('resize', onResizeToDesktop, { passive: true });
      return;
    }

    const stage = section.querySelector('.pc-hero-stage-container');
    const canvas = document.getElementById('pcHeroCanvas');
    const poster = document.getElementById('pcHeroPoster');

    if (!canvas || !stage) return;

    // 16x 2x2 Atlases at pure native 1920x1080 per frame (64 frames total from hero-pc-recreated.mp4)
    const ATLAS_COUNT = 16;
    const ATLAS_COLS = 2;
    const FRAMES_PER_ATLAS = 4;
    const TOTAL_FRAMES = 64;
    const FRAME_WIDTH = 1920;
    const FRAME_HEIGHT = 1080;
    const FRAME_RATIO = FRAME_WIDTH / FRAME_HEIGHT; // Exact 16:9
    const IDLE_FRAME_INDEX = 0;
    const IDLE_RETURN_DELAY_MS = 1200; // Cross-fade back to sharp static image when mouse stops

    // Gaze State Variables
    let targetGazeX = 0;
    let targetGazeY = 0;
    let currentGazeX = 0;
    let currentGazeY = 0;
    let targetIntensity = 0;
    let currentIntensity = 0;

    // RAF-throttled pointer state
    let pendingPointerX = 0;
    let pendingPointerY = 0;
    let hasPendingPointer = false;
    let lastMouseMoveAt = 0;
    let cachedStageRect = null;
    let cachedSecRect = null;
    let rectDirty = true;

    let isInteracting = false;
    let isCanvasActive = false;
    let isAtRest = true;
    let isLoaded = false;
    let isVisible = true;
    let lastRenderedFrame = -1;
    let rafId = null;
    let lastTickTime = 0;
    let resetAfterFadeTimer = null;

    // High-Performance 2D Canvas Context
    let ctx = null;
    try {
      ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    } catch (e) {
      ctx = canvas.getContext('2d');
    }

    const atlasImages = new Array(ATLAS_COUNT);
    const atlasBitmaps = new Array(ATLAS_COUNT).fill(null);
    const atlasReady = new Array(ATLAS_COUNT).fill(false);

    function setCanvasActive(active) {
      if (isCanvasActive === active) return;
      isCanvasActive = active;
      canvas.classList.toggle('is-active', active);
      canvas.style.opacity = active ? '1' : '0';
    }

    function finishAssetSetup() {
      if (isLoaded) return;
      isLoaded = true;
      resizeCanvas();
      // Keep canvas hidden at rest (opacity: 0) so sharp static image remains default resting view
      setCanvasActive(false);
      startRenderLoop();
    }

    function maybeActivateWhenAllReady() {
      if (isLoaded) return;
      if (atlasReady.every(Boolean)) {
        finishAssetSetup();
      }
    }

    // Load & off-thread pre-decode all 16 native 1080p atlases silently in background
    for (let q = 0; q < ATLAS_COUNT; q++) {
      const img = new Image();
      img.decoding = 'async';

      const markDecoded = () => {
        if (typeof createImageBitmap === 'function') {
          createImageBitmap(img)
            .then((bmp) => {
              atlasBitmaps[q] = bmp;
              atlasReady[q] = true;
              maybeActivateWhenAllReady();
            })
            .catch(() => {
              atlasReady[q] = true;
              maybeActivateWhenAllReady();
            });
        } else {
          atlasReady[q] = true;
          maybeActivateWhenAllReady();
        }
      };

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(markDecoded).catch(markDecoded);
        } else {
          markDecoded();
        }
      };

      img.onerror = () => {
        atlasReady[q] = true;
        maybeActivateWhenAllReady();
      };

      img.src = `assets/pc-hero/hero-pc-v2-atlas-${q}.webp?v=v16_recreated_1080p`;
      atlasImages[q] = img;

      if (img.complete && img.naturalWidth > 0) {
        markDecoded();
      }
    }

    // Ensure static image stays visible at rest even before atlases finish
    if (poster) {
      poster.style.display = 'block';
      poster.style.opacity = '1';
    }
    canvas.style.opacity = '0';

    // Cache bounding rects cleanly (invalidated on resize / scroll)
    function updateRects() {
      if (stage) cachedStageRect = stage.getBoundingClientRect();
      if (section) cachedSecRect = section.getBoundingClientRect();
      rectDirty = false;
    }

    function ensureRects() {
      if (rectDirty || !cachedStageRect || !cachedSecRect || cachedStageRect.width <= 0) {
        updateRects();
      }
    }

    // Scale canvas internal dimensions by DPR for crisp 1:1 physical pixels
    function resizeCanvas() {
      if (!canvas || !stage) return;
      updateRects();
      const rect = cachedStageRect;
      const width = rect && rect.width > 0 ? rect.width : (stage.offsetWidth || window.innerWidth);
      const height = rect && rect.height > 0 ? rect.height : Math.round(width / FRAME_RATIO);
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      const targetW = Math.max(1, Math.round(width * dpr));
      const targetH = Math.max(1, Math.round(height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
      }

      lastRenderedFrame = -1;
      if (isLoaded && isCanvasActive) {
        drawCurrentPose();
      }
    }

    // Render a single native 1920x1080 frame with cover scaling
    function drawFrame(frameIdx) {
      if (!ctx || !isLoaded) return;
      const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frameIdx)));
      lastRenderedFrame = clamped;

      const cw = canvas.width;
      const ch = canvas.height;
      if (cw <= 0 || ch <= 0) return;

      const q = Math.floor(clamped / FRAMES_PER_ATLAS);
      const localIdx = clamped % FRAMES_PER_ATLAS;
      const sourceImg = atlasBitmaps[q] || atlasImages[q];
      if (!sourceImg) return;

      const sx = (localIdx % ATLAS_COLS) * FRAME_WIDTH;
      const sy = Math.floor(localIdx / ATLAS_COLS) * FRAME_HEIGHT;

      const scale = Math.max(cw / FRAME_WIDTH, ch / FRAME_HEIGHT);
      const dw = Math.ceil(FRAME_WIDTH * scale);
      const dh = Math.ceil(FRAME_HEIGHT * scale);
      const dx = Math.round((cw - dw) * 0.5);
      const dy = Math.round((ch - dh) * 0.5);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(sourceImg, sx, sy, FRAME_WIDTH, FRAME_HEIGHT, dx, dy, dw, dh);
    }

    /**
     * Map 2D gaze coordinates to the recreated video's exact frame indices (0..63).
     */
    function computeFrameIndex(gx, gy, intensity) {
      if (isAtRest) {
        if (intensity < 0.085) return IDLE_FRAME_INDEX;
        isAtRest = false;
      } else if (intensity < 0.05) {
        isAtRest = true;
        return IDLE_FRAME_INDEX;
      }

      const rad = Math.atan2(-gy, gx);
      let deg = rad * (180 / Math.PI);
      if (deg < 0) deg += 360;

      if (intensity < 0.55) {
        const t = Math.max(0, Math.min(1, (intensity - 0.05) / (0.55 - 0.05)));
        if (deg >= 155 && deg <= 205) {
          return Math.round(t * 9);
        }
        if (deg >= 335 || deg <= 25) {
          return Math.round(61 - t * 6);
        }
      }

      if (deg > 180 && deg < 230) {
        return deg < 205 ? 9 : 45;
      }

      const anchors = [
        { deg: 0, frame: 27 },
        { deg: 22, frame: 24 },
        { deg: 45, frame: 22 },
        { deg: 70, frame: 19 },
        { deg: 90, frame: 17 },
        { deg: 112, frame: 15 },
        { deg: 135, frame: 13 },
        { deg: 157, frame: 11 },
        { deg: 180, frame: 9 },
        { deg: 230, frame: 45 },
        { deg: 250, frame: 42 },
        { deg: 270, frame: 39 },
        { deg: 292, frame: 36 },
        { deg: 315, frame: 33 },
        { deg: 338, frame: 30 },
        { deg: 360, frame: 27 }
      ];

      let frame = 27;
      for (let i = 0; i < anchors.length - 1; i++) {
        const a1 = anchors[i];
        const a2 = anchors[i + 1];
        if (deg >= a1.deg && deg <= a2.deg) {
          const t = (deg - a1.deg) / (a2.deg - a1.deg);
          frame = a1.frame + t * (a2.frame - a1.frame);
          break;
        }
      }

      return Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frame)));
    }

    function drawCurrentPose() {
      if (!isLoaded) return;
      const idx = computeFrameIndex(currentGazeX, currentGazeY, currentIntensity);

      // If pointer is resting at front or returning to rest, keep sharp static image on top
      if (!isInteracting || idx === IDLE_FRAME_INDEX) {
        setCanvasActive(false);
        return;
      }

      if (idx !== lastRenderedFrame) {
        drawFrame(idx);
      }
      setCanvasActive(true);
    }

    // Compute normalized gaze targets across the full hero + navbar band
    function applyPointerTarget(clientX, clientY) {
      ensureRects();
      const secRect = cachedSecRect;
      const rect = cachedStageRect;
      if (!secRect || !rect || rect.width <= 0) return;

      if (clientY < secRect.top - 20 || clientY > secRect.bottom + 20) {
        if (isInteracting) releaseGazeTarget();
        return;
      }

      if (resetAfterFadeTimer) {
        clearTimeout(resetAfterFadeTimer);
        resetAfterFadeTimer = null;
      }

      const headX = rect.left + rect.width * 0.495;
      const headY = rect.top + rect.height * 0.215;

      const dx = clientX - headX;
      const dy = clientY - headY;

      const reachX = Math.max(rect.width * 0.36, Math.min(window.innerWidth * 0.40, 560));
      const reachY = Math.max(rect.height * 0.25, Math.min(window.innerHeight * 0.34, 290));

      targetGazeX = Math.max(-1, Math.min(1, dx / reachX));
      targetGazeY = Math.max(-1, Math.min(1, dy / reachY));
      targetIntensity = Math.min(1, Math.hypot(dx / reachX, dy / reachY));
      isInteracting = true;
    }

    // Smooth 0.15s ease cross-fade back to sharp static resting image
    function releaseGazeTarget() {
      isInteracting = false;
      hasPendingPointer = false;
      targetGazeX = 0;
      targetGazeY = 0;
      targetIntensity = 0;
      setCanvasActive(false);

      if (resetAfterFadeTimer) clearTimeout(resetAfterFadeTimer);
      resetAfterFadeTimer = setTimeout(() => {
        if (!isInteracting) {
          currentGazeX = 0;
          currentGazeY = 0;
          currentIntensity = 0;
          isAtRest = true;
        }
      }, 170);
    }

    // Single lightweight mousemove listener — processed in RAF
    window.addEventListener('mousemove', (e) => {
      if (!isVisible || window.innerWidth < 769) return;
      pendingPointerX = e.clientX;
      pendingPointerY = e.clientY;
      hasPendingPointer = true;
      lastMouseMoveAt = performance.now();
    }, { passive: true });

    document.addEventListener('mouseleave', releaseGazeTarget, { passive: true });
    window.addEventListener('blur', releaseGazeTarget, { passive: true });

    // 60/120fps requestAnimationFrame loop
    function startRenderLoop() {
      if (rafId) cancelAnimationFrame(rafId);
      lastTickTime = performance.now();

      function tick(now) {
        const dt = Math.min(Math.max((now - lastTickTime) / 1000, 0.001), 0.05);
        lastTickTime = now;

        if (isVisible && window.innerWidth >= 769) {
          if (hasPendingPointer) {
            hasPendingPointer = false;
            applyPointerTarget(pendingPointerX, pendingPointerY);
          } else if (isInteracting && lastMouseMoveAt > 0 && (now - lastMouseMoveAt) >= IDLE_RETURN_DELAY_MS) {
            // Mouse stopped moving: cross-fade back to sharp static image
            releaseGazeTarget();
          }

          if (isInteracting) {
            const speed = 1 - Math.pow(1 - 0.22, dt * 60);
            currentGazeX += (targetGazeX - currentGazeX) * speed;
            currentGazeY += (targetGazeY - currentGazeY) * speed;
            currentIntensity += (targetIntensity - currentIntensity) * speed;
            drawCurrentPose();
          }
        }

        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('resize', () => {
      rectDirty = true;
      if (window.innerWidth >= 769) {
        resizeCanvas();
      }
    }, { passive: true });

    window.addEventListener('scroll', () => {
      rectDirty = true;
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (!isVisible) {
            releaseGazeTarget();
          }
        });
      }, { threshold: 0.05 });
      observer.observe(section);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPCHeroEngine);
  } else {
    initPCHeroEngine();
  }
})();
