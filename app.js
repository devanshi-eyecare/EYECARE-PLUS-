(() => {
  const TOTAL_FRAMES = 300;
  const canvas = document.getElementById('animation-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const loader = document.getElementById('loader');
  const loaderText = document.getElementById('loader-text');

  const images = new Array(TOTAL_FRAMES);
  const loadedFlags = new Array(TOTAL_FRAMES).fill(false);
  let loadedCount = 0;
  let lastDrawnFrameIndex = -1;

  let currentFrame = 0;
  let targetFrame = 0;
  const LERP_FACTOR = 0.09; // Fluid damping for ultra-smooth transition

  // Helper to format frame path: frames/ezgif-frame-001.jpg
  function getFramePath(index) {
    const frameNum = String(index + 1).padStart(3, '0');
    return `frames/ezgif-frame-${frameNum}.jpg`;
  }

  // Adjust canvas size for sharp rendering on all displays (Retina/4K)
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      lastDrawnFrameIndex = -1; // Force redraw on resize
    }
  }

  // Draw image with 'cover' aspect ratio calculation
  function drawImageCover(img) {
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const hRatio = cw / iw;
    const vRatio = ch / ih;
    const ratio = Math.max(hRatio, vRatio);

    const drawW = iw * ratio;
    const drawH = ih * ratio;
    const drawX = (cw - drawW) / 2;
    const drawY = (ch - drawH) / 2;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  // Draw current frame or closest fallback
  function render(frameIndex) {
    if (frameIndex === lastDrawnFrameIndex) return;

    // Find nearest loaded frame if current isn't ready
    let frameToDraw = null;
    if (loadedFlags[frameIndex]) {
      frameToDraw = images[frameIndex];
    } else {
      for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
        if (frameIndex - offset >= 0 && loadedFlags[frameIndex - offset]) {
          frameToDraw = images[frameIndex - offset];
          break;
        }
        if (frameIndex + offset < TOTAL_FRAMES && loadedFlags[frameIndex + offset]) {
          frameToDraw = images[frameIndex + offset];
          break;
        }
      }
    }

    if (frameToDraw) {
      drawImageCover(frameToDraw);
      lastDrawnFrameIndex = frameIndex;
    }
  }

  // Preload single image
  function preloadImage(index) {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = getFramePath(index);
      img.onload = () => {
        images[index] = img;
        loadedFlags[index] = true;
        loadedCount++;
        updateProgress();
        resolve(img);
      };
      img.onerror = () => {
        // Resolve anyway to prevent hanging
        loadedCount++;
        updateProgress();
        resolve(null);
      };
    });
  }

  // Update loading progress UI
  let initialRenderDone = false;
  function updateProgress() {
    const percent = Math.round((loadedCount / TOTAL_FRAMES) * 100);
    if (loaderText) {
      loaderText.textContent = `${percent}%`;
    }

    // Render immediately once first frame is ready
    if (!initialRenderDone && loadedFlags[0]) {
      initialRenderDone = true;
      resizeCanvas();
      render(0);
    }

    // Hide loader when majority is ready or complete
    if (loadedCount >= TOTAL_FRAMES || (loadedCount >= 40 && !loader.classList.contains('fade-out'))) {
      if (loadedCount >= TOTAL_FRAMES) {
        setTimeout(() => {
          loader.classList.add('fade-out');
        }, 150);
      }
    }
  }

  // Batch preloading to load efficiently without overloading network queue
  async function loadAllFrames() {
    // 1. High priority: Load first frame immediately
    await preloadImage(0);
    render(0);

    // 2. Medium priority: Load first 30 frames in small batch
    const initialBatch = [];
    for (let i = 1; i < Math.min(30, TOTAL_FRAMES); i++) {
      initialBatch.push(preloadImage(i));
    }
    await Promise.all(initialBatch);

    // Fade loader out once initial batch is ready for quick interactivity
    setTimeout(() => {
      loader.classList.add('fade-out');
    }, 200);

    // 3. Background batch load remaining frames in chunks
    const CHUNK_SIZE = 25;
    for (let i = 30; i < TOTAL_FRAMES; i += CHUNK_SIZE) {
      const chunk = [];
      for (let j = i; j < Math.min(i + CHUNK_SIZE, TOTAL_FRAMES); j++) {
        chunk.push(preloadImage(j));
      }
      await Promise.all(chunk);
    }
  }

  // Calculate target frame from scroll progress
  function calculateTargetFrame() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return 0;
    const progress = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
    return progress * (TOTAL_FRAMES - 1);
  }

  // Initialize Lenis smooth scroll if available
  let lenis = null;
  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });
  }

  // Animation Loop with Continuous Lerp for Buttery Smoothness
  function tick(time) {
    if (lenis) {
      lenis.raf(time);
    }

    targetFrame = calculateTargetFrame();

    // Smooth linear interpolation (lerp)
    const diff = targetFrame - currentFrame;
    if (Math.abs(diff) > 0.0005) {
      currentFrame += diff * LERP_FACTOR;
    } else {
      currentFrame = targetFrame;
    }

    const frameToRender = Math.min(Math.max(Math.round(currentFrame), 0), TOTAL_FRAMES - 1);
    render(frameToRender);

    requestAnimationFrame(tick);
  }

  // Event Listeners
  window.addEventListener('resize', () => {
    resizeCanvas();
    const frameToRender = Math.min(Math.max(Math.round(currentFrame), 0), TOTAL_FRAMES - 1);
    lastDrawnFrameIndex = -1;
    render(frameToRender);
  });

  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      resizeCanvas();
      lastDrawnFrameIndex = -1;
      render(Math.round(currentFrame));
    }, 100);
  });

  // Start initialization
  resizeCanvas();
  loadAllFrames();
  requestAnimationFrame(tick);
})();
