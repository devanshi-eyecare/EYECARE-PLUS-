/**
 * EYE CARE — Continuous Interactive Gaze Engine (Cross-Device: Desktop & Mobile)
 * 
 * Features:
 * 1. Aspect-Ratio Locked Rendering:
 *    - Strict 504:850 proportion containment preventing ANY vertical or horizontal stretching.
 * 2. Non-Blocking Smooth Scrolling:
 *    - Passive touch tracking allowing natural, frictionless page scrolling on all devices.
 * 3. Cross-Device Interactivity:
 *    - Desktop: Smooth mouse hover & movement directs gaze across screen.
 *    - Mobile: Fluid touch gestures direct gaze without blocking scroll.
 * 4. 64 High-Definition Frames in an 8x8 Atlas (4,032 x 6,800 px) calibrated to 3D rotation.
 * 5. Gentle spring return to Center Idle (looking straight at user) when pointer leaves or touch is released.
 */

(function () {
  'use strict';

  function initContinuousGazeEngine() {
    const section = document.getElementById('mobile-hero-interactive');
    if (!section) return;

    // Mobile only check (defer until resized to mobile if currently on desktop)
    if (window.innerWidth >= 769) {
      const onResizeToMobile = () => {
        if (window.innerWidth < 769) {
          window.removeEventListener('resize', onResizeToMobile);
          initContinuousGazeEngine();
        }
      };
      window.addEventListener('resize', onResizeToMobile);
      return;
    }

    const stage = section.querySelector('.mobile-gaze-stage-container');
    const canvas = document.getElementById('mobileGazeCanvas');
    const poster = document.getElementById('mobileGazePoster');
    const touchSurface = document.getElementById('mobileGazeTouchSurface') || stage;

    if (!canvas || !stage) return;

    // 64-Frame High-Definition Atlas (8 columns x 8 rows)
    const ATLAS_COLS = 8;
    const ATLAS_ROWS = 8;
    const TOTAL_FRAMES = 64;
    const FRAME_WIDTH = 504;
    const FRAME_HEIGHT = 850;
    const FRAME_RATIO = FRAME_WIDTH / FRAME_HEIGHT; // ~0.592941
    const IDLE_FRAME_INDEX = 0; // Frame 0: Character looking straight forward at user

    // State Variables
    let targetGazeX = 0;
    let targetGazeY = 0;
    let currentGazeX = 0;
    let currentGazeY = 0;
    let targetIntensity = 0;
    let currentIntensity = 0;

    let isInteracting = false;
    let isLoaded = false;
    let isVisible = true;
    let lastRenderedFrame = -1;
    let rafId = null;

    // High-Performance Canvas Context
    let ctx = null;
    try {
      ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    } catch (e) {
      ctx = canvas.getContext('2d');
    }

    // Load High-Definition Sprite Sheet
    const spriteSheet = new Image();

    function onSheetLoaded() {
      if (isLoaded) return;
      isLoaded = true;
      resizeCanvas();
      drawFrame(IDLE_FRAME_INDEX);

      // Smoothly hide placeholder poster once sprite sheet is loaded into GPU memory
      if (poster) {
        poster.style.opacity = '0';
        setTimeout(() => { poster.style.display = 'none'; }, 350);
      }

      startRenderLoop();
    }

    spriteSheet.onload = onSheetLoaded;
    spriteSheet.onerror = () => {
      if (spriteSheet.src.indexOf('.webp') !== -1) {
        spriteSheet.src = 'assets/mobile-hero/hero-spritesheet.jpg?v=v3_atlas64';
      }
    };
    spriteSheet.src = 'assets/mobile-hero/hero-spritesheet.webp?v=v3_atlas64';

    if (spriteSheet.complete && spriteSheet.naturalWidth > 0) {
      onSheetLoaded();
    }

    // Responsive Canvas Resizing for 1:1 Physical Display Pixels
    function resizeCanvas() {
      if (!canvas || !stage) return;
      const rect = stage.getBoundingClientRect();
      const width = rect.width > 0 ? rect.width : (stage.offsetWidth || 380);
      const height = rect.height > 0 ? rect.height : (stage.offsetHeight || Math.round(width / FRAME_RATIO));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
      }

      drawCurrentPose();
    }

    // Render a single frame from the 8x8 atlas with strict aspect-ratio containment
    function drawFrame(frameIdx) {
      if (!ctx || !isLoaded) return;
      const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frameIdx)));
      lastRenderedFrame = clamped;

      const col = clamped % ATLAS_COLS;
      const row = Math.floor(clamped / ATLAS_COLS);
      const sx = col * FRAME_WIDTH;
      const sy = row * FRAME_HEIGHT;

      const cw = canvas.width;
      const ch = canvas.height;
      if (cw <= 0 || ch <= 0) return;

      // Strict Aspect-Ratio Containment Math:
      // Prevents ANY stretching or distortion regardless of container dimensions
      const canvasRatio = cw / ch;
      let dw = cw;
      let dh = ch;
      let dx = 0;
      let dy = 0;

      if (canvasRatio > FRAME_RATIO + 0.002) {
        // Canvas is wider than natural 504:850 frame -> fit to height, center horizontally
        dh = ch;
        dw = Math.round(ch * FRAME_RATIO);
        dx = Math.round((cw - dw) / 2);
      } else if (canvasRatio < FRAME_RATIO - 0.002) {
        // Canvas is taller than natural 504:850 frame -> fit to width, center vertically
        dw = cw;
        dh = Math.round(cw / FRAME_RATIO);
        dy = Math.round((ch - dh) / 2);
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);

      ctx.drawImage(
        spriteSheet,
        sx, sy, FRAME_WIDTH, FRAME_HEIGHT,
        dx, dy, dw, dh
      );
    }

    /**
     * Compute the exact frame index (0..63) for 2D gaze coordinates
     * @param {number} gx - Normalized X [-1..+1], positive is Right, negative is Left
     * @param {number} gy - Normalized Y [-1..+1], negative is Up, positive is Down
     * @param {number} intensity - Distance from head [0..1]
     */
    function computeFrameIndex(gx, gy, intensity) {
      if (intensity < 0.10) {
        return IDLE_FRAME_INDEX; // Center Idle: looking straight at user
      }

      // Convert (gx, gy) to counter-clockwise angle in degrees [0, 360)
      const rad = Math.atan2(-gy, gx);
      let deg = rad * (180 / Math.PI);
      if (deg < 0) {
        deg += 360;
      }

      // 16-point High-Precision Circular Gaze Anchor Table
      const anchors = [
        { deg: 0, frame: 7 },       // Right (0°)
        { deg: 25, frame: 10 },     // Right tilting up (25°)
        { deg: 45, frame: 13 },     // Up-Right (45°)
        { deg: 65, frame: 15 },     // Up-Right steep (65°)
        { deg: 90, frame: 18 },     // Peak Up (90°)
        { deg: 115, frame: 22 },    // Up-Left steep (115°)
        { deg: 135, frame: 26 },    // Up-Left (135°)
        { deg: 160, frame: 31 },    // Left tilting up (160°)
        { deg: 180, frame: 37 },    // Peak Left (180°)
        { deg: 200, frame: 41 },    // Left tilting down (200°)
        { deg: 225, frame: 45 },    // Down-Left (225°)
        { deg: 245, frame: 48 },    // Down-Left steep (245°)
        { deg: 270, frame: 51 },    // Peak Down (270°)
        { deg: 295, frame: 54 },    // Down-Right steep (295°)
        { deg: 315, frame: 57 },    // Down-Right (315°) -> Direct gaze on "CARE"
        { deg: 340, frame: 59 },    // Right tilting down (340°)
        { deg: 360, frame: 60 }     // Right (360° - seamless loop)
      ];

      let frame = 7;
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
      const idx = computeFrameIndex(currentGazeX, currentGazeY, currentIntensity);
      drawFrame(idx);
    }

    // Unified Coordinate Tracker (Desktop Cursor Hover & Mobile Touch)
    function updateGazeTarget(clientX, clientY, isTouchDevice = false) {
      const rect = stage.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;

      // Character's head anchor in composition (center horizontally, upper-third vertically)
      const headX = rect.left + rect.width * 0.50;
      const headY = rect.top + rect.height * 0.32;

      const dx = clientX - headX;
      const dy = clientY - headY; // dy < 0 is UP, dy > 0 is DOWN

      // Adaptive reach radius
      let reachX, reachY;
      if (isTouchDevice) {
        reachX = rect.width * 0.52;
        reachY = rect.height * 0.45;
      } else {
        reachX = Math.max(rect.width * 0.75, Math.min(window.innerWidth * 0.40, 560));
        reachY = Math.max(rect.height * 0.65, Math.min(window.innerHeight * 0.40, 440));
      }

      targetGazeX = Math.max(-1, Math.min(1, dx / reachX));
      targetGazeY = Math.max(-1, Math.min(1, dy / reachY));

      const dist = Math.hypot(dx, dy);
      const maxDist = Math.max(reachX, reachY);
      targetIntensity = Math.min(1, Math.max(0, dist / maxDist));

      isInteracting = true;
    }

    // Eased return to Center Idle pose
    function releaseGazeTarget() {
      isInteracting = false;
      targetGazeX = 0;
      targetGazeY = 0;
      targetIntensity = 0;
    }

    // ========================================================
    // EVENT LISTENERS: MOBILE TOUCH & DRAG (NON-BLOCKING)
    // Passive listeners ensure ZERO interference with page scrolling!
    // ========================================================
    touchSurface.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0]) {
        updateGazeTarget(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    }, { passive: true });

    touchSurface.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        updateGazeTarget(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    }, { passive: true });

    touchSurface.addEventListener('touchend', releaseGazeTarget, { passive: true });
    touchSurface.addEventListener('touchcancel', releaseGazeTarget, { passive: true });

    // ========================================================
    // EVENT LISTENERS: DESKTOP MOUSE HOVER & MOVEMENT
    // ========================================================
    section.addEventListener('mousemove', (e) => {
      updateGazeTarget(e.clientX, e.clientY, false);
    }, { passive: true });

    section.addEventListener('mouseleave', () => {
      releaseGazeTarget();
    }, { passive: true });

    // Window-level cursor tracking while hovering near or on the hero section
    window.addEventListener('mousemove', (e) => {
      if (!isVisible) return;
      const secRect = section.getBoundingClientRect();
      if (!secRect) return;

      // Track cursor while within the hero section's vertical band
      if (e.clientY >= secRect.top - 20 && e.clientY <= secRect.bottom + 20) {
        updateGazeTarget(e.clientX, e.clientY, false);
      } else if (isInteracting) {
        // Cursor moved into another section: gently return gaze to center
        releaseGazeTarget();
      }
    }, { passive: true });

    window.addEventListener('blur', releaseGazeTarget, { passive: true });

    // Pointer events fallback for pen/stylus
    touchSurface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      updateGazeTarget(e.clientX, e.clientY, true);
    }, { passive: true });

    touchSurface.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        updateGazeTarget(e.clientX, e.clientY, false);
      }
    }, { passive: true });

    // ========================================================
    // 60/120fps REQUESTANIMATIONFRAME PHYSICS & RENDER LOOP
    // ========================================================
    function startRenderLoop() {
      if (rafId) cancelAnimationFrame(rafId);

      function tick() {
        if (isVisible) {
          const deltaX = targetGazeX - currentGazeX;
          const deltaY = targetGazeY - currentGazeY;
          const deltaInt = targetIntensity - currentIntensity;

          // Eased spring interpolation:
          // 0.22 when actively tracking (snappy, responsive, zero perceptible lag)
          // 0.08 when returning to center (luxurious organic glide)
          const speed = isInteracting ? 0.22 : 0.08;
          currentGazeX += deltaX * speed;
          currentGazeY += deltaY * speed;
          currentIntensity += deltaInt * speed;

          const frameIdx = computeFrameIndex(currentGazeX, currentGazeY, currentIntensity);

          if (frameIdx !== lastRenderedFrame) {
            drawFrame(frameIdx);
          }
        }

        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
    }

    // Responsive Resize & Orientation Listeners
    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150), { passive: true });

    // IntersectionObserver to pause RAF loop when scrolled off-screen
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
        });
      }, { threshold: 0.05 });
      observer.observe(section);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContinuousGazeEngine);
  } else {
    initContinuousGazeEngine();
  }
})();
