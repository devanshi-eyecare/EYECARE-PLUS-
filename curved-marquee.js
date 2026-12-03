/**
 * ====================================================================
 * HIGH-END CONTINUOUS CURVED MARQUEE GALLERY — EXACT REFERENCE DESIGN
 * Pure White Canvas (#FFFFFF) • Zero Card Frames • Zero Box Shadows
 * Continuous Side-by-Side Ribbon Flow • Symmetrical Horizontal Arc
 * Wide Edges & Compressed Center (True 3D Lens Perspective Scaling)
 * Native Aspect Ratios • Zero Cropping • Fluid Inertia Interaction
 * ====================================================================
 */

(function () {
  'use strict';

  /**
   * 1. Curated Master Campaign Items
   * Raw assets preserving native aspect ratios without card frames or borders.
   */
  const masterItems = [
    {
      id: 'vogue-editorial',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/vogue_sunglasses_editorial.jpg',
      title: 'VOGUE EYEWEAR',
      subtitle: 'Hailey Bieber Atelier Edit',
      tag: 'FRAME 01 / EDITORIAL',
      price: '₹24,900',
      baseWidth: 300
    },
    {
      id: 'balmain-optics',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/calvin_klein_optics.jpg',
      title: 'BALMAIN PARIS',
      subtitle: 'Architectural Haute Couture Silhouette',
      tag: 'FRAME 02 / OPTICAL ATELIER',
      price: '₹58,500',
      baseWidth: 410
    },
    {
      id: 'typo-haute',
      type: 'text',
      tag: 'ARCHIVE 03 / EDITORIAL',
      headline: 'HAUTE ATELIER',
      subtitle: 'PRECISION OPTICS & COUTURE EDIT',
      title: 'HAUTE ATELIER ARCHIVE',
      price: 'STUDIO EDITION',
      baseWidth: 290
    },
    {
      id: 'idee-solar',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/idee_solar_eyewear.jpg',
      title: 'IDEE SUNGLASSES',
      subtitle: 'Amber Solar Shield Lenses',
      tag: 'FRAME 04 / SOLAR ATELIER',
      price: '₹18,200',
      baseWidth: 360
    },
    {
      id: 'women-runway',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/Home_Page_Main_Banner_-_2205_x_1762_px_women.jpg',
      title: 'WOMEN RUNWAY EDIT',
      subtitle: 'Haute Horlogerie & Runway Eyewear',
      tag: 'FRAME 05 / HIGH COUTURE',
      price: '₹42,500',
      baseWidth: 340
    },
    {
      id: 'banner-rayban',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/banner-sunglases-Rayban-mobile.jpg',
      title: 'RAY-BAN ICONS',
      subtitle: 'Polarized Aviator Classic',
      tag: 'FRAME 06 / HERITAGE',
      price: '₹19,500',
      baseWidth: 330
    },
    {
      id: 'typo-lightroom',
      type: 'text',
      tag: 'LIGHTROOM 03',
      headline: 'AVANT-GARDE',
      subtitle: 'CYLINDRICAL PERSPECTIVE PROJECTION',
      title: 'LIGHTROOM 03 AVANT-GARDE',
      price: 'PROJECTION EDIT',
      baseWidth: 290
    },
    {
      id: 'opium-sunglasses',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/images.jfif',
      title: 'OPIUM × AH ATELIER',
      subtitle: 'Sculptural Avant-Garde Sunglasses',
      tag: 'FRAME 08 / AVANT-GARDE',
      price: '₹21,900',
      baseWidth: 390
    },
    {
      id: 'pepe-jeans-frame',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/images.png',
      title: 'PEPE JEANS OPTICAL',
      subtitle: 'Bold Geometric Acetate Structure',
      tag: 'FRAME 09 / MODERN ATELIER',
      price: '₹16,400',
      baseWidth: 270
    },
    {
      id: 'diesel-monogram',
      type: 'image',
      src: 'scroll animation final/new grid2/new 3d grid/diesel_monogram.png',
      title: 'DIESEL MONOGRAM',
      subtitle: 'Industrial Avant-Garde Optical',
      tag: 'FRAME 10 / MONOGRAM',
      price: '₹31,000',
      baseWidth: 310
    }
  ];

  /**
   * 2. Continuous Curved Marquee Gallery Engine
   */
  class ContinuousCurvedMarqueeGallery {
    constructor(options = {}, customItems) {
      let targetContainer = null;
      let itemsList = masterItems;

      if (typeof options === 'string') {
        targetContainer = document.querySelector(options);
      } else if (options instanceof HTMLElement) {
        targetContainer = options;
      } else if (options && typeof options === 'object') {
        if (options.container) {
          targetContainer = typeof options.container === 'string'
            ? document.querySelector(options.container)
            : options.container;
        }
        if (options.items && Array.isArray(options.items)) {
          itemsList = options.items;
        }
      }

      if (customItems && Array.isArray(customItems)) {
        itemsList = customItems;
      }

      if (!targetContainer) {
        targetContainer = document.querySelector('#curved-marquee-section');
      }

      if (!targetContainer) {
        console.warn('ContinuousCurvedMarqueeGallery: Container not found');
        return;
      }

      if (targetContainer.__continuousCurvedGallery) {
        return targetContainer.__continuousCurvedGallery;
      }

      this.container = targetContainer;
      targetContainer.__continuousCurvedGallery = this;
      window.eyecareCurvedMarquee = this;
      this.rawItems = itemsList;

      // Track items with duplicate sets for infinite continuous rolling
      this.trackItems = [];
      this.totalTrackWidth = 0;

      // Scroll and momentum physics
      this.scrollPos = 0;
      this.velocity = 0;
      this.baseSpeed = 0.85; // Continuous smooth constant-velocity autoscroll (pixels per frame)
      this.isAutoSpinning = true;
      this.friction = 0.938;

      // Viewport Intersection & rAF management
      this.isIntersecting = false;
      this.rafId = null;
      this.viewW = window.innerWidth;
      this.isMobile = window.innerWidth < 768;

      // Pointer / Gesture Interaction
      this.isPointerDown = false;
      this.dragStartX = 0;
      this.lastPointerX = 0;
      this.dragDistance = 0;

      this.init();
    }

    init() {
      this.setupDOM();
      this.buildTrack();
      this.setupGestures();
      this.updateCachedDimensions();
      window.addEventListener('resize', () => this.updateCachedDimensions(), { passive: true });
      this.setupObserver();
    }

    setupObserver() {
      if ('IntersectionObserver' in window) {
        this.observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            const wasIntersecting = this.isIntersecting;
            this.isIntersecting = entry.isIntersecting;
            if (this.isIntersecting && !wasIntersecting) {
              this.startPhysicsLoop();
            } else if (!this.isIntersecting && this.rafId) {
              cancelAnimationFrame(this.rafId);
              this.rafId = null;
            }
          });
        }, {
          root: null,
          threshold: 0.05,
          rootMargin: '150px 0px 150px 0px'
        });
        this.observer.observe(this.container);
      } else {
        this.isIntersecting = true;
        this.startPhysicsLoop();
      }
    }

    updateCachedDimensions() {
      this.viewW = (this.viewport && this.viewport.clientWidth) ? this.viewport.clientWidth : window.innerWidth;
      this.isMobile = this.viewW < 768;
    }

    setupDOM() {
      this.container.classList.add('curved-marquee-section');

      this.container.innerHTML = `
        <!-- Top Left Monogram / Branding -->
        <div class="curved-editorial-corner curved-corner-tl">
          <div class="curved-editorial-logo">movo</div>
          <div class="curved-editorial-sub">EYE CARE EDITORIAL ARCHIVE</div>
        </div>

        <!-- Top Right Live Hover Inspector -->
        <div class="curved-hover-inspector" id="curvedHoverInspector">
          <div class="curved-inspector-title" id="inspectorTitle">VOGUE EYEWEAR</div>
          <div class="curved-inspector-sub" id="inspectorSub">Hailey Bieber Atelier Edit</div>
        </div>

        <!-- Bottom Left: Orbit Interaction Pill -->
        <div class="curved-editorial-corner curved-corner-bl">
          <button class="curved-orbit-btn" id="curvedOrbitBtn" title="Toggle Auto Rotation">
            <span class="curved-orbit-dot"></span>
            <span>Orbit</span>
          </button>
        </div>

        <!-- Bottom Right Projection Tag -->
        <div class="curved-editorial-corner curved-corner-br">
          <div class="curved-editorial-tag">Lightroom 03</div>
          <div class="curved-editorial-sub">CYLINDRICAL PERSPECTIVE</div>
        </div>

        <!-- Master 3D Viewport -->
        <div class="curved-marquee-viewport" id="curvedViewport">
          <div class="curved-cylinder-stage" id="curvedStage"></div>
        </div>

        <!-- Floating Center Drag & Slide Hint Pill -->
        <div class="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div class="curved-drag-hint-pill" id="curvedHintPill">
            <span class="curved-pulse-dot"></span>
            <span class="hidden sm:inline">DRAG, WHEEL OR SWIPE • TAP TO INSPECT</span>
            <span class="sm:hidden">SWIPE OR TAP TO INSPECT</span>
            <span class="curved-scrub-badge" id="curvedSpeedBadge">1.0X</span>
          </div>
        </div>
      `;

      this.viewport = this.container.querySelector('#curvedViewport');
      this.stage = this.container.querySelector('#curvedStage');
      this.orbitBtn = this.container.querySelector('#curvedOrbitBtn');
      this.speedBadge = this.container.querySelector('#curvedSpeedBadge');
      this.inspectorEl = this.container.querySelector('#curvedHoverInspector');
      this.inspectorTitle = this.container.querySelector('#inspectorTitle');
      this.inspectorSub = this.container.querySelector('#inspectorSub');
    }

    buildTrack() {
      this.stage.innerHTML = '';
      this.trackItems = [];

      // Duplicate sequence 3 times to ensure infinite smooth rolling on any screen width
      const repeatCount = 3;
      const isMobile = (this.viewport.clientWidth || window.innerWidth) < 768;
      const gap = isMobile ? 60 : 120; // Controlled, luxurious spacing so items never collide

      let currentX = 0;

      for (let r = 0; r < repeatCount; r++) {
        this.rawItems.forEach((item, index) => {
          const itemEl = document.createElement('div');
          itemEl.className = 'curved-cylinder-item';
          itemEl.dataset.index = index;

          if (item.type === 'text') {
            // Minimalist Typography Block: pure black typography directly on white canvas
            const typoBox = document.createElement('div');
            typoBox.className = 'curved-cylinder-typo';
            typoBox.innerHTML = `
              <div class="curved-typo-tag">${item.tag || 'EDITORIAL'}</div>
              <div class="curved-typo-headline">${item.headline || item.title}</div>
              <div class="curved-typo-sub">${item.subtitle || ''}</div>
            `;
            itemEl.appendChild(typoBox);
          } else if (item.type === 'video') {
            // Silent Autoplay Loop Video: raw media, zero card boxes
            const vid = document.createElement('video');
            vid.className = 'curved-cylinder-media';
            vid.src = item.src;
            vid.autoplay = true;
            vid.muted = true;
            vid.loop = true;
            vid.playsInline = true;
            vid.setAttribute('playsinline', '');
            vid.setAttribute('muted', '');
            itemEl.appendChild(vid);
          } else {
            // Raw Image: native aspect ratio, object-fit contain, zero card frames
            const img = document.createElement('img');
            img.className = 'curved-cylinder-media';
            img.src = item.src;
            img.alt = item.title || 'EYE CARE';
            img.loading = 'eager';
            itemEl.appendChild(img);
          }

          this.stage.appendChild(itemEl);

          const itemWidth = item.baseWidth || 360;

          this.trackItems.push({
            el: itemEl,
            item: item,
            index: index,
            baseX: currentX + itemWidth / 2,
            width: itemWidth
          });

          currentX += itemWidth + gap;

          // Interactive Hover Inspector
          itemEl.addEventListener('mouseenter', () => {
            if (this.inspectorEl) {
              this.inspectorTitle.textContent = item.title || item.headline || 'EYE CARE';
              this.inspectorSub.textContent = item.subtitle || item.tag || 'Atelier Edition';
              this.inspectorEl.classList.add('is-active');
            }
          });

          itemEl.addEventListener('mouseleave', () => {
            if (this.inspectorEl) {
              this.inspectorEl.classList.remove('is-active');
            }
          });

          // Click to inspect
          itemEl.addEventListener('click', () => {
            if (this.dragDistance < 8) {
              this.handleItemClick(item);
            }
          });
        });
      }

      this.totalTrackWidth = currentX;
    }

    /**
     * 3. Fluid Gesture & Momentum Interaction
     */
    setupGestures() {
      const el = this.viewport;

      const onStart = (clientX) => {
        this.isPointerDown = true;
        this.dragStartX = clientX;
        this.lastPointerX = clientX;
        this.dragDistance = 0;
        this.velocity = 0;
        this.viewport.classList.add('is-dragging');
      };

      const onMove = (clientX) => {
        if (!this.isPointerDown) return;
        const dx = clientX - this.lastPointerX;
        this.dragDistance += Math.abs(dx);
        this.lastPointerX = clientX;

        // Instant velocity response in direction of gesture
        this.scrollPos -= dx * 1.25;
        this.velocity = -dx * 0.85;
      };

      const onEnd = () => {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;
        this.viewport.classList.remove('is-dragging');
      };

      // Mouse drag
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        onStart(e.clientX);
      });

      window.addEventListener('mousemove', (e) => {
        onMove(e.clientX);
      });

      window.addEventListener('mouseup', () => {
        onEnd();
      });

      // Mobile Touch Swipe
      el.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          onStart(e.touches[0].clientX);
        }
      }, { passive: true });

      window.addEventListener('touchmove', (e) => {
        if (this.isPointerDown && e.touches.length === 1) {
          onMove(e.touches[0].clientX);
        }
      }, { passive: true });

      window.addEventListener('touchend', () => {
        onEnd();
      });

      // Mouse Wheel Scrolling
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        this.scrollPos += delta * 0.6;
        this.velocity += delta * 0.12;
      }, { passive: false });

      // Orbit Button Toggle
      if (this.orbitBtn) {
        this.orbitBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.isAutoSpinning = !this.isAutoSpinning;
          this.orbitBtn.classList.toggle('is-paused', !this.isAutoSpinning);
        });
      }
    }

    /**
     * 4. Symmetrical Cylindrical Lens Perspective & Arc Projection:
     * - Wide Edges & Compressed Center: Items at left/right boundaries render significantly wider & larger;
     *   as they glide toward the center apex, they smoothly scale down & compress.
     * - Symmetrical Curved Arc: Symmetrical elevation dip conforming across screen.
     * - Symmetrical Inward Tangent Rotation: rotY turns inward toward center from both sides.
     * - Native Aspect Ratios: Object-fit contain with zero clipping.
     */
    updateTransforms() {
      const viewW = this.viewW || (this.viewport && this.viewport.clientWidth) || window.innerWidth;
      const isMobile = this.isMobile !== undefined ? this.isMobile : viewW < 768;

      // Half-screen span for normalized perspective coordinates
      const halfW = viewW * 0.52;
      const totalW = this.totalTrackWidth;

      // Symmetrical arc elevation dip
      // Symmetrical upward arc curvature
      const arcSag = isMobile ? 16 : 26;

      // Concave perspective depth displacement
      const depthZ = isMobile ? 150 : 240;

      this.trackItems.forEach(({ el, baseX }) => {
        // Calculate relative position on screen centered at X = 0
        let x = (baseX - this.scrollPos) % totalW;
        if (x > totalW / 2) x -= totalW;
        if (x < -totalW / 2) x += totalW;

        // Normalized horizontal coordinate: u in [-1, +1] across screen
        const u = x / halfW;
        const absU = Math.min(1.4, Math.abs(u));

        // 1. Symmetrical Horizontal Curved Arc (Y coordinate)
        // Upward-sweeping symmetrical arc: items sweep gracefully upward toward outer corners
        const y = -arcSag * (1 - Math.cos(Math.min(1, absU) * (Math.PI / 2)));

        // 2. Wide Edges & Compressed Center (Perspective Sizing Gradient):
        // Strict sizing rule: items at far left and right edges render significantly wider and larger.
        // As they glide toward center apex (u = 0), they smoothly scale down and compress in width.
        const minScaleX = isMobile ? 0.78 : 0.76; // Narrower & compressed at center
        const maxScaleX = isMobile ? 1.16 : 1.28; // Significantly wider & larger at edges
        const minScaleY = isMobile ? 0.82 : 0.80;
        const maxScaleY = isMobile ? 1.08 : 1.14;

        const scaleWeight = Math.pow(Math.min(1.0, absU), 1.15);
        const scaleX = minScaleX + (maxScaleX - minScaleX) * scaleWeight;
        const scaleY = minScaleY + (maxScaleY - minScaleY) * scaleWeight;

        // 3. Concave Perspective Depth (Z coordinate)
        // Center is recessed deep into background (-depthZ), edges curve forward
        const z = -depthZ * (1 - Math.min(1, absU));

        // 4. Symmetrical Inward Cylindrical Tangent Rotation (rotY)
        // Left side tilts inward toward right, right side tilts inward toward left
        const rotY = -Math.max(-1, Math.min(1, u)) * (isMobile ? 15 : 22);

        // Symmetrical roll tilt conforming to arc curvature
        const rotZ = Math.max(-1, Math.min(1, u)) * (isMobile ? 3 : 5);

        // 5. Opacity & Smooth Off-Screen Culling
        // Fully opaque and vivid on screen; smoothly fades out beyond boundaries
        let opacity = 1.0;
        if (absU > 1.05) {
          opacity = Math.max(0, 1 - (absU - 1.05) / 0.3);
        }

        // Layering: edge/forward items layer cleanly
        const zIndex = Math.round(absU * 500 + 10);

        if (opacity <= 0.01) {
          if (el.style.visibility !== 'hidden') {
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
            el.style.pointerEvents = 'none';
          }
        } else {
          if (el.style.visibility !== 'visible') {
            el.style.visibility = 'visible';
            el.style.pointerEvents = 'auto';
          }
          el.style.opacity = opacity.toFixed(3);
          el.style.zIndex = zIndex;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) translate(-50%, -50%)`;
        }
      });
    }

    startPhysicsLoop() {
      if (this.rafId) return;

      const loop = () => {
        if (!this.isIntersecting) {
          this.rafId = null;
          return;
        }

        this.rafId = requestAnimationFrame(loop);

        // Physics integration
        if (!this.isPointerDown) {
          // Autoscroll continuous constant velocity
          if (this.isAutoSpinning) {
            this.scrollPos += this.baseSpeed;
          }

          // Inertia momentum deceleration
          this.scrollPos += this.velocity;
          this.velocity *= this.friction;

          if (Math.abs(this.velocity) < 0.04) {
            this.velocity = 0;
          }
        }

        // Update transforms
        this.updateTransforms();

        // Speed badge feedback
        if (this.speedBadge) {
          if (!this.isAutoSpinning && Math.abs(this.velocity) < 0.1) {
            this.speedBadge.textContent = 'PAUSED';
          } else {
            const relSpeed = Math.abs(this.baseSpeed + this.velocity) / this.baseSpeed;
            this.speedBadge.textContent = `${Math.min(9.9, relSpeed).toFixed(1)}X`;
          }
        }
      };

      this.rafId = requestAnimationFrame(loop);
    }

    handleItemClick(item) {
      const modal = document.getElementById('productModal');
      const titleEl = document.getElementById('modalProductTitle');
      const descEl = document.getElementById('modalProductDesc');
      const priceEl = document.getElementById('modalProductPrice');
      const imgEl = document.getElementById('modalProductImg');
      const badgeEl = document.getElementById('modalBrandBadge');

      if (modal) {
        if (titleEl) titleEl.textContent = item.title || item.headline || 'Luxury Eyewear';
        if (descEl) descEl.textContent = item.subtitle || 'Luxury Eyewear Atelier Edition';
        if (priceEl) priceEl.textContent = item.price || '₹24,900';
        if (imgEl) {
          if (item.src) {
            imgEl.src = item.src;
            imgEl.style.display = 'block';
          } else {
            imgEl.style.display = 'none';
          }
        }
        if (badgeEl) badgeEl.textContent = item.tag || 'EDITORIAL ARCHIVE';

        modal.classList.remove('opacity-0', 'pointer-events-none');
        modal.classList.add('opacity-100', 'pointer-events-auto');

        const modalContent = document.getElementById('modalContent');
        if (modalContent) {
          modalContent.classList.remove('scale-95');
          modalContent.classList.add('scale-100');
        }
      }
    }
  }

  // Export to window
  window.CurvedMarqueeGrid = ContinuousCurvedMarqueeGallery;
  window.ContinuousCurvedMarqueeGallery = ContinuousCurvedMarqueeGallery;
  window.MathematicalCylindricalGallery = ContinuousCurvedMarqueeGallery;
  window.gridItems = masterItems;

  // Auto-initialize when DOM is ready
  function initGallery() {
    const container = document.querySelector('#curved-marquee-section');
    if (container && !container.__continuousCurvedGallery && !window.eyecareCurvedMarquee) {
      container.__continuousCurvedGallery = new ContinuousCurvedMarqueeGallery(container, masterItems);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGallery);
  } else {
    initGallery();
  }

})();
