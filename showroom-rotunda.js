/**
 * ============================================================================
 * SHOWROOM ROTUNDA — 3D CYLINDRICAL ARCHITECTURAL SHOWROOM COMPONENT
 * ============================================================================
 * Modular Three.js 360-degree cylindrical rotunda with:
 * - Circular matrix of rectangular display panels facing the central viewpoint
 * - Smooth damping (lerp) momentum physics
 * - Seamless mouse wheel & click-and-drag rotation (with velocity momentum)
 * - Full mobile touch support (touch drag, inertia throw, pinch-to-zoom)
 * - High-DPI procedural geometric luxury placeholder textures
 * - Instant live image upload tester for any panel
 * - Interactive raycasting, hover highlights, and active panel tracking
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['three'], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('three'));
  } else {
    root.ShowroomRotunda = factory(root.THREE);
  }
}(typeof self !== 'undefined' ? self : this, function (THREE) {

  // Shared global image cache for instant panel rendering and reuse
  const ROTUNDA_IMAGE_CACHE = new Map();

  // Official High-Definition EYE CARE Brand Logo Image
  const EYECARE_LOGO_IMG = new Image();
  EYECARE_LOGO_IMG.crossOrigin = 'anonymous';
  EYECARE_LOGO_IMG.src = 'eyecare-words-white-hd.png';

  // Default curated panel definitions with authentic showroom photography
  const DEFAULT_PANEL_CONFIGS = [
    {
      id: 1,
      tag: '01 / SALON',
      title: 'FLAGSHIP ATELIER SALON',
      category: 'FLAGSHIP GALLERY',
      imageUrl: 'showroom-images/showroom-1.jpg',
      accentColor: '#E5C07B',
      secondaryColor: '#1A1813',
      description: 'Luminous grand entrance featuring custom ambient perimeter lighting, architectural brushed brass columns, and bespoke private consultation islands.',
      specs: 'Ahmedabad Atelier • C.G. Road • Natural Daylight Calibrated'
    },
    {
      id: 2,
      tag: '02 / ARCHIVE',
      title: 'BALMAIN COUTURE SUITE',
      category: 'PARISIAN EYEWEAR',
      imageUrl: 'showroom-images/showroom-2.jpg',
      accentColor: '#D4AF37',
      secondaryColor: '#16140E',
      description: 'Dedicated couture showcase presenting handcrafted Akoni Group titanium monoliths, 18K gold electroplated temples, and limited-edition runway pieces.',
      specs: 'Akoni Atelier Japan & Swiss • 31 Certified Pieces'
    },
    {
      id: 3,
      tag: '03 / SMART TECH',
      title: 'RAY-BAN META AI ROTUNDA',
      category: 'SMART WEARABLE',
      imageUrl: 'showroom-images/showroom-3.jpg',
      accentColor: '#61AFEF',
      secondaryColor: '#0E1726',
      description: 'Interactive touch-and-listen smart lounge showcasing Ray-Ban Meta AI smart glasses with open-ear directional audio and hands-free voice assistance.',
      specs: 'Meta AI Gen-2 • 12MP Ultra-Wide • Spatial Soundstage'
    },
    {
      id: 4,
      tag: '04 / VAULT',
      title: 'TOM FORD PRIVATE ARCHIVE',
      category: 'ITALIAN LUXURY',
      imageUrl: 'showroom-images/showroom-4.jpg',
      accentColor: '#E5C07B',
      secondaryColor: '#1C1914',
      description: 'Curated gallery of Marcolin Italian craft, housing the signature metallic T-hinge eyewear and rare Private Collection water buffalo horn frames.',
      specs: 'Italian Handcraft • Genuine Buffalo Horn • 156 Pieces'
    },
    {
      id: 5,
      tag: '05 / VITRINE',
      title: 'EYE CARE LUXURY VITRINES',
      category: 'ARCHITECTURAL ILLUMINATION',
      imageUrl: 'showroom-images/showroom-5.jpg',
      accentColor: '#98C379',
      secondaryColor: '#0F2116',
      description: 'Floating glass displays equipped with zero-glare micro-spotlights, highlighting the natural striations of Japanese zyl acetate and horn.',
      specs: 'Low-Iron Anti-Reflective Crystal • Calibrated 5000K CRI 98'
    },
    {
      id: 6,
      tag: '06 / CLINIC',
      title: 'ZEISS WAVEFRONT CLINIC',
      category: 'PRECISION REFRACTION',
      imageUrl: 'showroom-images/showroom-6.jpg',
      accentColor: '#56B6C2',
      secondaryColor: '#0F2024',
      description: 'Computerized wavefront corneal aberrometer diagnostic lab providing sub-micron optical analysis and wavefront guided digital lens charting.',
      specs: '1,500 Point Corneal Wavefront • Sub-Micron Accuracy'
    },
    {
      id: 7,
      tag: '07 / CRAFT',
      title: 'ATELIER GLAZING LAB',
      category: 'MASTER DISPENSARY',
      imageUrl: 'showroom-images/showroom-7.jpg',
      accentColor: '#C678DD',
      secondaryColor: '#1F1128',
      description: 'In-house optical finishing atelier where certified master opticians cut, bevel, and inspect Zeiss, Essilor, and high-index blue-filtering lenses.',
      specs: 'Same-Day Digital Edging • Hydrophobic Multi-Coating'
    },
    {
      id: 8,
      tag: '08 / ICONIC',
      title: 'RAY-BAN HERITAGE VAULT',
      category: 'GENUINE SINCE 1937',
      imageUrl: 'showroom-images/showroom-8.jpg',
      accentColor: '#E06C75',
      secondaryColor: '#2B1316',
      description: 'Comprehensive display of 810+ authenticated Ray-Ban frames, featuring the iconic Aviator teardrop, Wayfarer angles, and Ferrari racetrack editions.',
      specs: 'Authorized Luxottica Stockist • RB Laser Monograms'
    },
    {
      id: 9,
      tag: '09 / LOUNGE',
      title: 'VIP CLIENT CONCIERGE',
      category: 'BESPOKE SERVICE',
      imageUrl: 'showroom-images/showroom-9.jpg',
      accentColor: '#D19A66',
      secondaryColor: '#26180E',
      description: 'Private consultation lounge providing white-glove eyewear curation, custom facial topography measurement, and espresso service.',
      specs: 'By Private Appointment • Tailored Biometric Fitting'
    },
    {
      id: 10,
      tag: '10 / SANCTUARY',
      title: 'BESPOKE EYE CARE LOUNGE',
      category: 'OPTICAL EXCELLENCE',
      imageUrl: 'showroom-images/showroom-10.jpg',
      accentColor: '#E5C07B',
      secondaryColor: '#1C1914',
      description: 'Ergonomic styling stations calibrated with warm multi-angle lighting for personal color matching, bridge alignment, and temple contouring.',
      specs: 'Micro-Adjustable Pantoscopic Tilt & Vertex Distance'
    },
    {
      id: 11,
      tag: '11 / ROTUNDA',
      title: 'GRAND ARCHITECTURAL ROTUNDA',
      category: 'CENTRAL SHOWROOM',
      imageUrl: 'showroom-images/showroom-11.jpg',
      accentColor: '#ABB2BF',
      secondaryColor: '#171A21',
      description: 'Panoramic 360-degree cylindrical gallery uniting over 990 pieces of the world’s most prestigious eyewear collections under one roof.',
      specs: '990+ Curated Pieces • International Manufacturer Warranties'
    }
  ];

  /**
   * Main Modular ShowroomRotunda Class
   */
  class ShowroomRotunda {
    constructor(options = {}) {
      this.options = Object.assign({
        container: null,
        panels: null,
        panelCount: 11,
        radius: 8.5,
        panelWidth: 3.2,
        panelHeight: 4.8,
        curvedPanels: true,
        fov: 65,
        damping: 0.055,          // Lerp damping factor
        friction: 0.952,         // Drag inertia momentum deceleration
        wheelSensitivity: 0.0014,// Mouse scroll wheel sensitivity
        dragSensitivity: 0.0032, // Touch / pointer drag sensitivity
        autoRotate: true,        // Subtle idle rotation
        autoRotateSpeed: 0.0009, // Idle rotation step
        idleResumeDelay: 3000,   // Delay in ms to resume auto-rotate after interaction
        cameraTiltLimit: 0.20,   // Pitch tilt range in radians
        showPedestal: true,      // 3D floor circular pedestal with markings
        showHaloRing: true,      // 3D ceiling glowing ring
        showDustParticles: false, // Floating 3D starlight particles disabled for clean view
        showDreamSky: false,     // Crystal white gallery background (celestial sky disabled)
        onActiveChange: null,    // Callback when active panel changes
        onPanelClick: null       // Callback when panel is clicked
      }, options);

      // Verify or find target container
      if (typeof this.options.container === 'string') {
        this.container = document.querySelector(this.options.container);
      } else {
        this.container = this.options.container;
      }

      if (!this.container) {
        console.error('[ShowroomRotunda] Valid container element or selector is required.');
        return;
      }

      // Initialize state variables
      this.panelData = this.options.panels || DEFAULT_PANEL_CONFIGS.slice(0, this.options.panelCount);
      this.actualPanelCount = this.panelData.length;

      this.currentRotationY = 0;
      this.targetRotationY = 0;
      this.rotationVelocity = 0;

      this.currentCameraPitch = 0;
      this.targetCameraPitch = 0;

      this.isDragging = false;
      this.pointerStartX = 0;
      this.pointerStartY = 0;
      this.lastPointerX = 0;
      this.lastPointerTime = 0;
      this.dragDistance = 0;

      this.isPinching = false;
      this.initialPinchDistance = 0;
      this.initialFov = this.options.fov;

      this.lastInteractionTime = Date.now();
      this.autoRotateActive = this.options.autoRotate;

      this.hoveredPanel = null;
      this.activeIndex = 0;
      this.panelMeshes = [];
      this.panelTextureCanvases = [];

      // Clean geometry, material, and texture caching
      this.targetFov = this.options.fov;
      this.textureCache = new Map();
      this.frameMaterialCache = new Map();
      this.sharedPanelGeometry = null;
      this.sharedFrameGeometry = null;

      // High-performance event decoupling & layout thrashing guards
      this.isPointerOver = false;
      this.cachedRect = null;
      this.needsHoverCheck = false;
      this.isTouchVerticalScroll = false;
      this.dreamClouds = [];
      this.skyGroup = null;

      this.boundOnPointerEnter = this.onPointerEnter.bind(this);
      this.boundOnPointerLeave = this.onPointerLeave.bind(this);
      this.boundOnPointerDown = this.onPointerDown.bind(this);
      this.boundOnPointerMove = this.onPointerMove.bind(this);
      this.boundOnPointerUp = this.onPointerUp.bind(this);
      this.boundOnWheel = this.onWheel.bind(this);
      this.boundOnResize = this.onResize.bind(this);
      this.boundOnTouchStart = this.onTouchStart.bind(this);
      this.boundOnTouchMove = this.onTouchMove.bind(this);
      this.boundOnTouchEnd = this.onTouchEnd.bind(this);

      this.init();
    }

    /**
     * Check Three.js availability and initialize components
     */
    init() {
      if (typeof THREE === 'undefined') {
        this.loadThreeDependency(() => this.setupScene());
      } else {
        this.setupScene();
      }
    }

    /**
     * Dynamic Three.js loader fallback
     */
    loadThreeDependency(callback) {
      if (window._threeLoadingPromise) {
        window._threeLoadingPromise.then(callback);
        return;
      }
      window._threeLoadingPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
        script.async = true;
        script.onload = () => {
          THREE = window.THREE;
          resolve();
        };
        script.onerror = reject;
        document.head.appendChild(script);
      });
      window._threeLoadingPromise.then(callback);
    }

    /**
     * Scene, Camera, Renderer and Lighting Setup
     */
    setupScene() {
      const computedStyle = window.getComputedStyle(this.container);
      if (computedStyle.position === 'static') {
        this.container.style.position = 'relative';
      }
      this.container.style.overflow = 'hidden';

      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;

      // 1. Scene with Pure Crystal White Background
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xffffff);

      // 2. Camera: Placed at the central origin looking outwards towards panels
      const aspect = width / height;
      this.camera = new THREE.PerspectiveCamera(this.options.fov, aspect, 0.1, 100);
      this.camera.position.set(0, 0, 0);

      // Adjust FOV for mobile portrait screens
      this.adjustFovForScreen();

      // 3. WebGL Renderer
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setClearColor(0xffffff, 1);
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.touchAction = 'pan-y';
      this.renderer.domElement.classList.add('rotunda-canvas');

      this.container.appendChild(this.renderer.domElement);

      // 4. Raycaster & Pointer
      this.raycaster = new THREE.Raycaster();
      this.mouse = new THREE.Vector2(-999, -999);

      // 5. Lighting
      this.setupLights();

      // Dream Sky, Crescent Moon, and Drifting Atmospheric Clouds Background
      if (this.options.showDreamSky) {
        this.buildDreamSkyBackground();
      }

      // 6. Rotunda Cylinder Group
      this.rotundaGroup = new THREE.Group();
      this.scene.add(this.rotundaGroup);

      // 7. Build Panels
      this.buildPanels();

      // 8. Build Architectural Floor Pedestal and Ceiling Halo
      if (this.options.showPedestal) this.buildFloorPedestal();
      if (this.options.showHaloRing) this.buildCeilingHalo();

      // 9. Ambient Dust / Starlight Particles
      if (this.options.showDustParticles) this.buildDustParticles();

      // 10. Attach Interactive Event Listeners
      this.attachEvents();

      // 11. Build Elegant UI Overlay if container doesn't have one
      this.buildUIOverlay();

      // 12. Start Animation Loop with Viewport Visibility Observer
      this.isDestroyed = false;
      this.clock = new THREE.Clock();
      this.isIntersecting = false;
      this.rafId = null;

      if ('IntersectionObserver' in window && this.container) {
        this.observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            const wasIntersecting = this.isIntersecting;
            this.isIntersecting = entry.isIntersecting;
            if (this.isIntersecting) {
              if (!this.rafId && !this.isDestroyed) {
                if (this.clock) this.clock.getDelta();
                this.animate();
              }
            } else {
              if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
              }
            }
          });
        }, { threshold: 0.01, rootMargin: '150px 0px 150px 0px' });
        this.observer.observe(this.container);
      } else {
        this.isIntersecting = true;
        this.animate();
      }

      // Dispatch initial active panel event
      this.updateActivePanel();
    }

    /**
     * Responsive FOV calculation for mobile / desktop
     */
    adjustFovForScreen() {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      const aspect = width / height;

      if (aspect < 0.8) {
        // Mobile portrait: wider FOV to comfortably see panel height
        this.camera.fov = Math.min(88, this.options.fov + 18);
      } else if (aspect < 1.2) {
        // Tablet / Square screens
        this.camera.fov = this.options.fov + 6;
      } else {
        // Desktop widescreen
        this.camera.fov = this.options.fov;
      }
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }

    /**
     * Atmospheric Luxury Gallery Lighting (Crystal White Radiance)
     */
    setupLights() {
      const ambientLight = new THREE.AmbientLight(0xffffff, 1.25);
      this.scene.add(ambientLight);

      const topLight = new THREE.DirectionalLight(0xffffff, 0.85);
      topLight.position.set(0, 15, 0);
      this.scene.add(topLight);

      const bottomLight = new THREE.DirectionalLight(0xfaf6ea, 0.45);
      bottomLight.position.set(0, -15, 0);
      this.scene.add(bottomLight);
    }

    /**
     * High-DPI Panel Texture Generator (Renders Authentic Showroom Photos with Cover Scaling & Luxury Typography)
     */
    generateGeometricTexture(data, index, count) {
      const cacheKey = (data && data.id) ? `panel_${data.id}` : `panel_idx_${index}`;
      if (this.textureCache && this.textureCache.has(cacheKey)) {
        return this.textureCache.get(cacheKey);
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1536; // 2:3 luxury portrait panel aspect ratio
      const ctx = canvas.getContext('2d');

      const W = canvas.width;
      const H = canvas.height;
      const accent = data.accentColor || '#D4AF37';
      const secondary = data.secondaryColor || '#14141E';
      const pad = 36;

      const texture = new THREE.CanvasTexture(canvas);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.encoding = THREE.sRGBEncoding;

      const renderPanel = (img = null) => {
        ctx.clearRect(0, 0, W, H);

        if (img) {
          // 1. Draw Real Showroom Photograph with Aspect-Ratio Preserving Cover Fit (100% Crisp & Clear)
          const imgRatio = img.width / img.height;
          const targetRatio = W / H;
          let drawW, drawH, drawX, drawY;

          if (imgRatio > targetRatio) {
            drawH = H;
            drawW = H * imgRatio;
            drawX = (W - drawW) / 2;
            drawY = 0;
          } else {
            drawW = W;
            drawH = W / imgRatio;
            drawX = 0;
            drawY = (H - drawH) / 2;
          }

          ctx.drawImage(img, drawX, drawY, drawW, drawH);

          // Subtle, ultra-thin top vignette strictly behind logo for legibility
          const topGrad = ctx.createLinearGradient(0, 0, 0, 140);
          topGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
          topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = topGrad;
          ctx.fillRect(0, 0, W, 140);

          // Subtle, ultra-thin bottom vignette strictly behind title for legibility
          const botGrad = ctx.createLinearGradient(0, H - 150, 0, H);
          botGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
          botGrad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
          ctx.fillStyle = botGrad;
          ctx.fillRect(0, H - 150, W, 150);

          // 2. Luxury Outer Frame & Corner Gold Brackets
          ctx.save();
          ctx.strokeStyle = hexToRgba(accent, 0.55);
          ctx.lineWidth = 2.5;
          ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

          // Inner Thin Hairline
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.lineWidth = 1;
          ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

          // Corner Gold Brackets
          const bracketLen = 40;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 4;
          // Top Left
          ctx.beginPath(); ctx.moveTo(pad, pad + bracketLen); ctx.lineTo(pad, pad); ctx.lineTo(pad + bracketLen, pad); ctx.stroke();
          // Top Right
          ctx.beginPath(); ctx.moveTo(W - pad - bracketLen, pad); ctx.lineTo(W - pad, pad); ctx.lineTo(W - pad, pad + bracketLen); ctx.stroke();
          // Bottom Left
          ctx.beginPath(); ctx.moveTo(pad, H - pad - bracketLen); ctx.lineTo(pad, H - pad); ctx.lineTo(pad + bracketLen, H - pad); ctx.stroke();
          // Bottom Right
          ctx.beginPath(); ctx.moveTo(W - pad - bracketLen, H - pad); ctx.lineTo(W - pad, H - pad); ctx.lineTo(W - pad, H - pad - bracketLen); ctx.stroke();
          ctx.restore();

          const cx = W / 2;

          // 3. Official EYE CARE Logo at the Top (Replaces HAUTE OPTICS)
          if (EYECARE_LOGO_IMG.complete && EYECARE_LOGO_IMG.naturalWidth > 0) {
            const logoW = 280;
            const logoH = Math.round(logoW * (EYECARE_LOGO_IMG.naturalHeight / EYECARE_LOGO_IMG.naturalWidth));
            ctx.drawImage(EYECARE_LOGO_IMG, cx - logoW / 2, pad + 18, logoW, logoH);
          } else {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = '900 28px "Gucci Sans", "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
            ctx.shadowBlur = 10;
            ctx.fillText('EYE CARE', cx, pad + 45);
            ctx.restore();
          }

          // 4. Clean Minimal Footer Title & Exhibit Index (At Very Bottom, Zero Obscuration of Photo)
          ctx.save();
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = 12;

          // Title
          ctx.font = '800 28px "Gucci Sans", "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(data.title || `EXHIBIT ${index + 1}`, cx, H - pad - 36);

          // Exhibit Index
          ctx.font = '700 13px monospace';
          ctx.fillStyle = accent;
          ctx.fillText(`${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`, cx, H - pad - 14);
          ctx.restore();

        } else {
          // Fallback: Rich Procedural Geometric Luxury Background
          const bgGrad = ctx.createLinearGradient(0, 0, W, H);
          bgGrad.addColorStop(0, '#0a0d14');
          bgGrad.addColorStop(0.5, secondary);
          bgGrad.addColorStop(1, '#05070a');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, W, H);

          // High-precision subtle grid lines
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.lineWidth = 1;
          const gridSize = 48;
          for (let x = 0; x <= W; x += gridSize) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
          }
          for (let y = 0; y <= H; y += gridSize) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
          }

          // Luxury Border & Corner Accents
          ctx.save();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.lineWidth = 1;
          ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

          const bracketLen = 40;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(pad, pad + bracketLen); ctx.lineTo(pad, pad); ctx.lineTo(pad + bracketLen, pad); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W - pad - bracketLen, pad); ctx.lineTo(W - pad, pad); ctx.lineTo(W - pad, pad + bracketLen); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pad, H - pad - bracketLen); ctx.lineTo(pad, H - pad); ctx.lineTo(pad + bracketLen, H - pad); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W - pad - bracketLen, H - pad); ctx.lineTo(W - pad, H - pad); ctx.lineTo(W - pad, H - pad - bracketLen); ctx.stroke();
          ctx.restore();

          // Center Art Motif
          ctx.save();
          const cx = W / 2;
          const cy = H * 0.42;
          const radialGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 320);
          radialGlow.addColorStop(0, hexToRgba(accent, 0.22));
          radialGlow.addColorStop(0.6, hexToRgba(accent, 0.05));
          radialGlow.addColorStop(1, 'transparent');
          ctx.fillStyle = radialGlow;
          ctx.beginPath(); ctx.arc(cx, cy, 320, 0, Math.PI * 2); ctx.fill();

          this.drawArtPattern(ctx, cx, cy, data.pattern || 'fresnel-circles', accent);
          ctx.restore();

          // Typography
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = hexToRgba(accent, 0.85);
          ctx.fillText('EYE CARE ARCHIVE', cx, pad + 52);

          const bannerY = H * 0.69;
          ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(data.title || `EXHIBIT ${index + 1}`, cx, bannerY + 68);

          ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          wrapText(ctx, data.description || 'Architectural luxury display component with momentum damping.', cx, bannerY + 112, W - 140, 28);

          ctx.font = '600 15px "Plus Jakarta Sans", monospace';
          ctx.fillStyle = hexToRgba(accent, 0.9);
          ctx.fillText(data.specs || 'Ratio 2:3 • 1024×1536 Hi-Res Texture', cx, H - pad - 60);

          ctx.font = '800 24px "Plus Jakarta Sans", monospace';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(`${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`, cx, H - pad - 24);
          ctx.restore();
        }

        texture.needsUpdate = true;
      };

      // 1. Check if showroom image was already cached
      let cachedImg = null;
      if (data.imageUrl && ROTUNDA_IMAGE_CACHE.has(data.imageUrl)) {
        cachedImg = ROTUNDA_IMAGE_CACHE.get(data.imageUrl);
      }

      // Initial draw (synchronous with cached photograph if available, or placeholder)
      renderPanel(cachedImg);

      // 2. Asynchronous image loading for authentic showroom photo (cached once globally)
      if (data.imageUrl && !cachedImg) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ROTUNDA_IMAGE_CACHE.set(data.imageUrl, img);
          renderPanel(img);
        };
        img.onerror = () => {
          console.warn(`[ShowroomRotunda] Could not load image at: ${data.imageUrl}`);
        };
        img.src = data.imageUrl;
      }

      const result = { texture, canvas };
      if (this.textureCache) {
        this.textureCache.set(cacheKey, result);
      }
      return result;
    }

    /**
     * Draw specialized luxury geometry patterns
     */
    drawArtPattern(ctx, cx, cy, pattern, accent) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;

      switch (pattern) {
        case 'fresnel-circles': {
          for (let r = 30; r <= 200; r += 28) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(cx - 220, cy); ctx.lineTo(cx + 220, cy);
          ctx.moveTo(cx, cy - 220); ctx.lineTo(cx, cy + 220);
          ctx.stroke();

          ctx.fillStyle = hexToRgba(accent, 0.35);
          ctx.beginPath();
          ctx.moveTo(cx, cy - 35);
          ctx.lineTo(cx + 35, cy);
          ctx.lineTo(cx, cy + 35);
          ctx.lineTo(cx - 35, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        }

        case 'diamond-lattice': {
          const size = 180;
          ctx.beginPath();
          ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-size / 2, -size / 2, size, size);
          ctx.rotate(Math.PI / 8);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.strokeRect(-size / 2.3, -size / 2.3, size / 1.15, size / 1.15);
          ctx.restore();

          ctx.beginPath();
          ctx.arc(cx, cy, 130, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }

        case 'cybernetic-iris': {
          ctx.beginPath();
          ctx.arc(cx, cy, 170, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, 100, 0, Math.PI * 2);
          ctx.stroke();

          const blades = 8;
          for (let i = 0; i < blades; i++) {
            const angle = (i * Math.PI * 2) / blades;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * 70, cy + Math.sin(angle) * 70);
            ctx.lineTo(cx + Math.cos(angle + 0.6) * 170, cy + Math.sin(angle + 0.6) * 170);
            ctx.stroke();
          }
          break;
        }

        case 'prism-refraction': {
          const triH = 160;
          ctx.beginPath();
          ctx.moveTo(cx, cy - triH * 0.6);
          ctx.lineTo(cx + triH * 0.7, cy + triH * 0.4);
          ctx.lineTo(cx - triH * 0.7, cy + triH * 0.4);
          ctx.closePath();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(cx, cy - triH * 0.3);
          ctx.lineTo(cx + triH * 0.35, cy + triH * 0.2);
          ctx.lineTo(cx - triH * 0.35, cy + triH * 0.2);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(accent, 0.25);
          ctx.fill();
          ctx.stroke();

          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.arc(cx, cy, 190, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          break;
        }

        default: {
          for (let r = 50; r <= 180; r += 40) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(cx - 190, cy); ctx.lineTo(cx + 190, cy);
          ctx.moveTo(cx, cy - 190); ctx.lineTo(cx, cy + 190);
          ctx.stroke();
          break;
        }
      }
    }

    /**
     * Build 360-degree Cylindrical Circular Matrix of Panels (Clean Geometry & Texture Caching)
     */
    buildPanels() {
      const R = this.options.radius;
      const count = this.actualPanelCount;
      const panelW = this.options.panelWidth;
      const panelH = this.options.panelHeight;

      const anglePerPanel = (Math.PI * 2) / count;
      const panelArc = (panelW / R);

      this.panelMeshes = [];
      this.panelTextureCanvases = [];
      this.textureCache = this.textureCache || new Map();
      this.frameMaterialCache = this.frameMaterialCache || new Map();

      // Clean single shared geometry instantiated once for all panels
      if (!this.sharedPanelGeometry) {
        if (this.options.curvedPanels) {
          this.sharedPanelGeometry = new THREE.CylinderGeometry(
            R,
            R,
            panelH,
            32,
            1,
            true,
            -panelArc / 2,
            panelArc
          );
          // Invert UV u-coordinates so that from inside the rotunda looking out,
          // textures and brand signage read in their authentic, non-mirrored orientation
          const uvs = this.sharedPanelGeometry.attributes.uv;
          for (let j = 0; j < uvs.count; j++) {
            uvs.setX(j, 1 - uvs.getX(j));
          }
          uvs.needsUpdate = true;
        } else {
          this.sharedPanelGeometry = new THREE.PlaneGeometry(panelW, panelH, 16, 16);
        }
      }

      for (let i = 0; i < count; i++) {
        const data = this.panelData[i];
        const theta = i * anglePerPanel;

        const { texture, canvas } = this.generateGeometricTexture(data, i, count);
        this.panelTextureCanvases.push(canvas);

        const material = new THREE.MeshBasicMaterial({
          map: texture,
          side: THREE.DoubleSide
        });

        const panelMesh = new THREE.Mesh(this.sharedPanelGeometry, material);

        if (this.options.curvedPanels) {
          panelMesh.rotation.y = theta;
          panelMesh.position.set(0, 0, 0);
        } else {
          const px = Math.sin(theta) * R;
          const pz = Math.cos(theta) * R;
          panelMesh.position.set(px, 0, pz);
          panelMesh.lookAt(0, 0, 0);
          panelMesh.rotateY(Math.PI);
        }

        this.addPanelFrame(panelMesh, panelW, panelH, R, data.accentColor, this.options.curvedPanels, panelArc);

        panelMesh.userData = {
          index: i,
          data: data,
          theta: theta,
          originalScale: 1.0,
          currentScale: 1.0,
          targetScale: 1.0,
          accentColor: data.accentColor || '#D4AF37'
        };

        this.rotundaGroup.add(panelMesh);
        this.panelMeshes.push(panelMesh);
      }
    }

    /**
     * Add sleek illuminated border frame around panel (cached geometry & materials)
     */
    addPanelFrame(parentMesh, width, height, radius, accentColor, isCurved, arc) {
      if (!this.sharedFrameGeometry) {
        if (isCurved) {
          const framePoints = [];
          const segs = 20;
          const halfH = height / 2;
          const start = -arc / 2;
          // Float 0.035 units closer to interior camera to eliminate any z-fighting against cylinder mesh
          const rInner = radius * 0.996;

          for (let s = 0; s <= segs; s++) {
            const a = start + (s / segs) * arc;
            framePoints.push(new THREE.Vector3(rInner * Math.sin(a), halfH, rInner * Math.cos(a)));
          }
          framePoints.push(new THREE.Vector3(rInner * Math.sin(start + arc), -halfH, rInner * Math.cos(start + arc)));
          for (let s = segs; s >= 0; s--) {
            const a = start + (s / segs) * arc;
            framePoints.push(new THREE.Vector3(rInner * Math.sin(a), -halfH, rInner * Math.cos(a)));
          }
          framePoints.push(new THREE.Vector3(rInner * Math.sin(start), halfH, rInner * Math.cos(start)));

          this.sharedFrameGeometry = new THREE.BufferGeometry().setFromPoints(framePoints);
        } else {
          const hw = width / 2;
          const hh = height / 2;
          const pts = [
            new THREE.Vector3(-hw, hh, 0.01),
            new THREE.Vector3(hw, hh, 0.01),
            new THREE.Vector3(hw, -hh, 0.01),
            new THREE.Vector3(-hw, -hh, 0.01),
            new THREE.Vector3(-hw, hh, 0.01)
          ];
          this.sharedFrameGeometry = new THREE.BufferGeometry().setFromPoints(pts);
        }
      }

      const colorKey = accentColor || '#d4af37';
      let frameMat = this.frameMaterialCache ? this.frameMaterialCache.get(colorKey) : null;
      if (!frameMat) {
        frameMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(colorKey),
          transparent: true,
          opacity: 0.5,
          linewidth: 2,
          depthWrite: false
        });
        if (this.frameMaterialCache) {
          this.frameMaterialCache.set(colorKey, frameMat);
        }
      } else {
        frameMat = frameMat.clone();
      }

      const frameLine = new THREE.Line(this.sharedFrameGeometry, frameMat);
      frameLine.name = 'panelBorderFrame';
      parentMesh.add(frameLine);
    }

    /**
     * Circular Architectural Floor Pedestal with Degree Markings
     */
    buildFloorPedestal() {
      const R = this.options.radius;
      const floorGroup = new THREE.Group();
      floorGroup.position.y = -this.options.panelHeight / 2 - 0.35;

      const ringRadii = [R * 0.4, R * 0.75, R * 0.98, R * 1.05];
      ringRadii.forEach((r, idx) => {
        const ringGeom = new THREE.RingGeometry(r - 0.02, r + 0.02, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: idx === 2 ? 0xd4af37 : 0xe2e8f0,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: idx === 2 ? 0.65 : 0.45
        });
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        floorGroup.add(ringMesh);
      });

      const tickCount = 48;
      const tickPoints = [];
      for (let t = 0; t < tickCount; t++) {
        const angle = (t / tickCount) * Math.PI * 2;
        const isMajor = t % 4 === 0;
        const r1 = R * 0.92;
        const r2 = isMajor ? R * 1.04 : R * 0.98;
        tickPoints.push(
          new THREE.Vector3(r1 * Math.sin(angle), 0, r1 * Math.cos(angle)),
          new THREE.Vector3(r2 * Math.sin(angle), 0, r2 * Math.cos(angle))
        );
      }

      const tickGeom = new THREE.BufferGeometry().setFromPoints(tickPoints);
      const tickMat = new THREE.LineBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.6
      });
      const tickLines = new THREE.LineSegments(tickGeom, tickMat);
      floorGroup.add(tickLines);

      this.rotundaGroup.add(floorGroup);
    }

    /**
     * Overhead Glowing Halo Ring
     */
    buildCeilingHalo() {
      const R = this.options.radius;
      const haloY = this.options.panelHeight / 2 + 0.35;

      const ringGeom = new THREE.TorusGeometry(R * 0.99, 0.035, 16, 100);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        emissive: 0xd4af37,
        emissiveIntensity: 0.6,
        roughness: 0.1,
        metalness: 0.9
      });
      const haloMesh = new THREE.Mesh(ringGeom, ringMat);
      haloMesh.rotation.x = Math.PI / 2;
      haloMesh.position.y = haloY;

      this.rotundaGroup.add(haloMesh);
    }

    /**
     * Ambient Floating Luxury Dust motes
     */
    buildDustParticles() {
      // Disabled as requested: no floating particle dots in 3D cylinder
    }

    /**
     * Dream Sky, Glowing Crescent Moon, and Drifting Clouds Background
     * High performance, locked 60 FPS celestial atmosphere
     */
    buildDreamSkyBackground() {
      this.skyGroup = new THREE.Group();
      this.skyGroup.name = 'dreamSkyGroup';
      this.scene.add(this.skyGroup);

      // 1. Deep Midnight Celestial Sky Hemisphere
      const skyRadius = 45;
      const skyGeo = new THREE.SphereGeometry(skyRadius, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.75);

      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 1024;
      skyCanvas.height = 512;
      const sCtx = skyCanvas.getContext('2d');

      // Luxury nocturnal gradient from deep cosmic midnight to obsidian
      const grad = sCtx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#030611');
      grad.addColorStop(0.35, '#060a1d');
      grad.addColorStop(0.70, '#070c24');
      grad.addColorStop(1, '#020409');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 1024, 512);

      // Subtle cosmic nebula mist glow
      const nebGrad = sCtx.createRadialGradient(512, 180, 20, 512, 180, 360);
      nebGrad.addColorStop(0, 'rgba(38, 55, 110, 0.35)');
      nebGrad.addColorStop(0.45, 'rgba(24, 32, 70, 0.18)');
      nebGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = nebGrad;
      sCtx.fillRect(0, 0, 1024, 512);

      // Twinkling starlight specks
      sCtx.fillStyle = '#ffffff';
      for (let i = 0; i < 280; i++) {
        const sx = Math.random() * 1024;
        const sy = Math.random() * 380;
        const sr = Math.random() * 1.3 + 0.3;
        const sa = Math.random() * 0.7 + 0.3;
        sCtx.globalAlpha = sa;
        sCtx.beginPath();
        sCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        sCtx.fill();
      }
      sCtx.globalAlpha = 1.0;

      const skyTex = new THREE.CanvasTexture(skyCanvas);
      skyTex.encoding = THREE.sRGBEncoding;
      const skyMat = new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false
      });
      const skyDome = new THREE.Mesh(skyGeo, skyMat);
      skyDome.position.y = -8;
      this.skyGroup.add(skyDome);

      // 2. Luminous Celestial Crescent Moon
      const moonShape = new THREE.Shape();
      const outerR = 3.2;
      const innerR = 2.9;
      moonShape.absarc(0, 0, outerR, 0.45 * Math.PI, 1.55 * Math.PI, false);
      moonShape.absarc(1.05, 0, innerR, 1.55 * Math.PI, 0.45 * Math.PI, true);

      const moonGeo = new THREE.ShapeGeometry(moonShape, 48);
      const moonMat = new THREE.MeshBasicMaterial({
        color: 0xfff3d6,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });
      const crescentMoon = new THREE.Mesh(moonGeo, moonMat);
      crescentMoon.position.set(12, 18, -32);
      crescentMoon.rotation.z = -0.32;
      crescentMoon.rotation.y = -0.25;
      this.skyGroup.add(crescentMoon);

      // Atmospheric Crescent Moon Radial Aura Glow
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 256;
      glowCanvas.height = 256;
      const gCtx = glowCanvas.getContext('2d');
      const gGrad = gCtx.createRadialGradient(128, 128, 10, 128, 128, 120);
      gGrad.addColorStop(0, 'rgba(255, 238, 195, 0.65)');
      gGrad.addColorStop(0.25, 'rgba(212, 175, 55, 0.28)');
      gGrad.addColorStop(0.65, 'rgba(97, 175, 239, 0.10)');
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      gCtx.fillStyle = gGrad;
      gCtx.fillRect(0, 0, 256, 256);

      const glowTex = new THREE.CanvasTexture(glowCanvas);
      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const moonGlow = new THREE.Sprite(glowMat);
      moonGlow.position.set(12, 18, -31.8);
      moonGlow.scale.set(16, 16, 1);
      this.skyGroup.add(moonGlow);

      // 3. Drifting Celestial Dream Cloud Layers
      const cloudCanvas = document.createElement('canvas');
      cloudCanvas.width = 512;
      cloudCanvas.height = 256;
      const cCtx = cloudCanvas.getContext('2d');
      const puffs = [
        { x: 160, y: 140, r: 90, a: 0.35 },
        { x: 256, y: 120, r: 110, a: 0.45 },
        { x: 350, y: 145, r: 85, a: 0.38 },
        { x: 210, y: 155, r: 75, a: 0.30 },
        { x: 300, y: 160, r: 80, a: 0.32 }
      ];
      puffs.forEach(p => {
        const radGrad = cCtx.createRadialGradient(p.x, p.y, p.r * 0.15, p.x, p.y, p.r);
        radGrad.addColorStop(0, `rgba(180, 205, 240, ${p.a})`);
        radGrad.addColorStop(0.5, `rgba(110, 140, 190, ${p.a * 0.5})`);
        radGrad.addColorStop(1, 'rgba(5, 10, 25, 0)');
        cCtx.fillStyle = radGrad;
        cCtx.beginPath();
        cCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        cCtx.fill();
      });

      const cloudTex = new THREE.CanvasTexture(cloudCanvas);
      cloudTex.encoding = THREE.sRGBEncoding;

      this.dreamClouds = [];
      const cloudConfigs = [
        { x: -18, y: 12, z: -28, scaleX: 26, scaleY: 10, speed: 0.28, opacity: 0.45 },
        { x: 10, y: 15, z: -30, scaleX: 30, scaleY: 12, speed: 0.22, opacity: 0.38 },
        { x: 28, y: 9, z: -26, scaleX: 24, scaleY: 9, speed: 0.32, opacity: 0.40 },
        { x: -35, y: 14, z: -29, scaleX: 32, scaleY: 11, speed: 0.20, opacity: 0.35 }
      ];

      cloudConfigs.forEach((cfg) => {
        const cloudMat = new THREE.MeshBasicMaterial({
          map: cloudTex,
          transparent: true,
          opacity: cfg.opacity,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const cloudGeo = new THREE.PlaneGeometry(cfg.scaleX, cfg.scaleY);
        const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
        cloudMesh.position.set(cfg.x, cfg.y, cfg.z);
        cloudMesh.userData = { speed: cfg.speed, minX: -55, maxX: 55 };
        this.skyGroup.add(cloudMesh);
        this.dreamClouds.push(cloudMesh);
      });
    }

    /**
     * Smooth perpetual cloud drift without GC overhead
     */
    updateDreamSky(delta) {
      if (!this.dreamClouds || this.dreamClouds.length === 0) return;
      const d = Math.min(delta || 0.016, 0.1);
      for (let i = 0; i < this.dreamClouds.length; i++) {
        const cloud = this.dreamClouds[i];
        cloud.position.x += cloud.userData.speed * d * 3.5;
        if (cloud.position.x > cloud.userData.maxX) {
          cloud.position.x = cloud.userData.minX;
        }
      }
    }

    /**
     * Cache bounding rect to prevent layout thrashing on mouse/touch moves
     */
    updateCachedRect() {
      if (this.renderer && this.renderer.domElement) {
        this.cachedRect = this.renderer.domElement.getBoundingClientRect();
      }
    }

    onPointerEnter() {
      this.isPointerOver = true;
      this.updateCachedRect();
    }

    onPointerLeave() {
      this.isPointerOver = false;
      this.needsHoverCheck = false;
      if (!this.isDragging) {
        this.setHoveredPanel(null);
      }
    }

    /**
     * Attach Pointer, Wheel, and Touch Event Listeners (Passive for Native Compositor Performance)
     */
    attachEvents() {
      const el = this.renderer.domElement;

      // Track pointer over container to avoid global mousemove layout calls
      this.container.addEventListener('pointerenter', this.boundOnPointerEnter, { passive: true });
      this.container.addEventListener('pointerleave', this.boundOnPointerLeave, { passive: true });

      el.addEventListener('pointerdown', this.boundOnPointerDown, { passive: true });
      window.addEventListener('pointermove', this.boundOnPointerMove, { passive: true });
      window.addEventListener('pointerup', this.boundOnPointerUp, { passive: true });
      window.addEventListener('pointercancel', this.boundOnPointerUp, { passive: true });

      this.container.addEventListener('wheel', this.boundOnWheel, { passive: true });

      el.addEventListener('touchstart', this.boundOnTouchStart, { passive: true });
      window.addEventListener('touchmove', this.boundOnTouchMove, { passive: true });
      window.addEventListener('touchend', this.boundOnTouchEnd, { passive: true });
      window.addEventListener('touchcancel', this.boundOnTouchEnd, { passive: true });

      window.addEventListener('resize', this.boundOnResize, { passive: true });
    }

    /**
     * Mouse Wheel Handler — Rotates Rotunda Seamlessly (RAF Throttled Target Assignment)
     * Decoupled from WebGL redraw and object matrices
     */
    onWheel(e) {
      const delta = e.deltaY || e.deltaX;
      // Controlled, non-glitchy step: ONLY updates target rotation variable
      const step = Math.sign(delta) * Math.min(Math.abs(delta) * this.options.wheelSensitivity, 0.04);
      this.targetRotationY -= step;
      this.lastInteractionTime = Date.now();
      this.autoRotateActive = false;
    }

    /**
     * Pointer Down — Start Click & Drag
     */
    onPointerDown(e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      this.updateCachedRect();
      this.isDragging = true;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerTime = performance.now();
      this.dragDistance = 0;
      this.rotationVelocity = 0;
      this.lastInteractionTime = Date.now();
      this.autoRotateActive = false;

      this.renderer.domElement.style.cursor = 'grabbing';
    }

    /**
     * Pointer Move — Drag Rotunda & Update Raycaster Hover
     * Zero layout thrashing: uses cached bounding rect
     */
    onPointerMove(e) {
      if (!this.isDragging && !this.isPointerOver) return;

      if (!this.cachedRect) this.updateCachedRect();
      const rect = this.cachedRect;
      if (!rect || rect.width <= 0) return;

      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      this.mouse.x = (mouseX / rect.width) * 2 - 1;
      this.mouse.y = -(mouseY / rect.height) * 2 + 1;

      const normY = (mouseY / rect.height) - 0.5;
      this.targetCameraPitch = -normY * this.options.cameraTiltLimit;

      if (this.isDragging) {
        const deltaX = e.clientX - this.lastPointerX;
        const now = performance.now();

        // Decoupled: only updates targetRotationY and velocity
        this.targetRotationY -= deltaX * this.options.dragSensitivity;
        const v = -deltaX * this.options.dragSensitivity * 0.4;
        this.rotationVelocity = Math.max(-0.035, Math.min(0.035, v));

        this.dragDistance += Math.hypot(e.clientX - this.lastPointerX, e.clientY - this.pointerStartY);
        this.lastPointerX = e.clientX;
        this.lastPointerTime = now;
        this.lastInteractionTime = Date.now();
      } else {
        this.needsHoverCheck = true;
      }
    }

    /**
     * Pointer Up — End Drag & Check Click Event
     */
    onPointerUp(e) {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.renderer.domElement.style.cursor = 'grab';

      if (this.dragDistance < 6) {
        this.handlePanelClick();
      }
    }

    /**
     * Mobile Touch Start
     */
    onTouchStart(e) {
      this.updateCachedRect();
      this.lastInteractionTime = Date.now();
      this.autoRotateActive = false;
      this.isTouchVerticalScroll = false;

      if (e.touches.length === 1) {
        this.isPinching = false;
        this.isDragging = true;
        this.pointerStartX = e.touches[0].clientX;
        this.pointerStartY = e.touches[0].clientY;
        this.lastPointerX = e.touches[0].clientX;
        this.lastPointerTime = performance.now();
        this.dragDistance = 0;
        this.rotationVelocity = 0;
      } else if (e.touches.length === 2) {
        this.isPinching = true;
        this.isDragging = false;
        this.initialPinchDistance = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        this.initialFov = this.camera.fov;
      }
    }

    /**
     * Mobile Touch Move (Non-blocking passive event listener)
     * Decoupled from WebGL redraws; never blocks browser thread
     */
    onTouchMove(e) {
      if (this.isPinching && e.touches.length === 2) {
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = this.initialPinchDistance / Math.max(currentDist, 1);
        this.targetFov = Math.min(Math.max(this.initialFov * ratio, 45), 90);
        return;
      }

      if (this.isDragging && e.touches.length === 1) {
        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;

        // If user is performing vertical page scroll, release dragging so page scrolls smoothly
        if (!this.isTouchVerticalScroll && this.dragDistance < 15) {
          const dy = Math.abs(touchY - this.pointerStartY);
          const dx = Math.abs(touchX - this.pointerStartX);
          if (dy > 12 && dy > dx * 1.4) {
            this.isTouchVerticalScroll = true;
            this.isDragging = false;
            return;
          }
        }

        if (this.isTouchVerticalScroll) return;

        const deltaX = touchX - this.lastPointerX;
        const now = performance.now();

        // Only update target variables
        this.targetRotationY -= deltaX * this.options.dragSensitivity * 1.1;
        const v = -deltaX * this.options.dragSensitivity * 0.4;
        this.rotationVelocity = Math.max(-0.035, Math.min(0.035, v));

        this.dragDistance += Math.abs(deltaX);
        this.lastPointerX = touchX;
        this.lastPointerTime = now;
        this.lastInteractionTime = Date.now();
      }
    }

    /**
     * Mobile Touch End
     */
    onTouchEnd(e) {
      if (e.touches.length === 0) {
        if (this.isDragging && this.dragDistance < 8) {
          this.handlePanelClick();
        }
        this.isDragging = false;
        this.isPinching = false;
      }
    }

    /**
     * Raycasting Hover Detection
     */
    checkRaycastHover() {
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.panelMeshes, false);

      if (intersects.length > 0) {
        const hitPanel = intersects[0].object;
        if (this.hoveredPanel !== hitPanel) {
          this.setHoveredPanel(hitPanel);
        }
      } else {
        if (this.hoveredPanel) {
          this.setHoveredPanel(null);
        }
      }
    }

    /**
     * Update Panel Hover Visuals
     */
    setHoveredPanel(panel) {
      if (this.hoveredPanel && this.hoveredPanel !== panel) {
        const frame = this.hoveredPanel.getObjectByName('panelBorderFrame');
        if (frame) {
          frame.material.opacity = 0.5;
          frame.material.color.set(this.hoveredPanel.userData.accentColor || 0xd4af37);
        }
      }

      this.hoveredPanel = panel;

      if (this.hoveredPanel) {
        this.renderer.domElement.style.cursor = 'pointer';
        const frame = this.hoveredPanel.getObjectByName('panelBorderFrame');
        if (frame) {
          frame.material.opacity = 1.0;
          frame.material.color.set(0xffffff);
        }
      } else {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }

    /**
     * Handle Click on a Panel
     */
    handlePanelClick() {
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.panelMeshes, false);

      if (intersects.length > 0) {
        const clickedMesh = intersects[0].object;
        const index = clickedMesh.userData.index;
        this.rotateToIndex(index);

        if (typeof this.options.onPanelClick === 'function') {
          this.options.onPanelClick(clickedMesh.userData.data, index, clickedMesh);
        }

        this.showPanelInspectionModal(clickedMesh.userData.data, index);
      }
    }

    /**
     * Smoothly Rotate Rotunda to Center Any Panel by Index
     */
    rotateToIndex(index) {
      const count = this.actualPanelCount;
      const anglePerPanel = (Math.PI * 2) / count;
      const twoPi = Math.PI * 2;

      const targetAngle = -index * anglePerPanel;
      let diff = (targetAngle - (this.targetRotationY % twoPi)) % twoPi;
      if (diff < -Math.PI) diff += twoPi;
      if (diff > Math.PI) diff -= twoPi;

      this.targetRotationY += diff;
      this.rotationVelocity = 0;
      this.lastInteractionTime = Date.now();
      this.autoRotateActive = false;
      this.activeIndex = index;
      this.updateActivePanel();
    }

    /**
     * Step Next / Previous Panel
     */
    next() {
      const nextIdx = (this.activeIndex + 1) % this.actualPanelCount;
      this.rotateToIndex(nextIdx);
    }

    prev() {
      const prevIdx = (this.activeIndex - 1 + this.actualPanelCount) % this.actualPanelCount;
      this.rotateToIndex(prevIdx);
    }

    /**
     * Calculate which panel is currently facing directly in front of the camera
     */
    updateActivePanel() {
      const count = this.actualPanelCount;
      const anglePerPanel = (Math.PI * 2) / count;
      const twoPi = Math.PI * 2;

      let angle = (-this.currentRotationY % twoPi);
      if (angle < 0) angle += twoPi;

      const activeIdx = Math.round(angle / anglePerPanel) % count;

      if (activeIdx !== this.activeIndex) {
        this.activeIndex = activeIdx;
        const activeData = this.panelData[this.activeIndex];

        this.updateUIActiveDisplay(this.activeIndex, activeData);

        if (typeof this.options.onActiveChange === 'function') {
          this.options.onActiveChange(this.activeIndex, activeData);
        }
      }
    }

    /**
     * Update UI Overlay Text and Navigation Elements
     */
    updateUIActiveDisplay(index, data) {
      if (!this.uiElements) return;

      const numStr = String(index + 1).padStart(2, '0');
      const totalStr = String(this.actualPanelCount).padStart(2, '0');

      if (this.uiElements.counter) {
        this.uiElements.counter.textContent = `${numStr} / ${totalStr}`;
      }
      if (this.uiElements.title) {
        this.uiElements.title.textContent = data.title || `EXHIBIT ${index + 1}`;
      }
      if (this.uiElements.category) {
        this.uiElements.category.textContent = data.category || 'ARCHIVE EXHIBIT';
      }

      if (this.uiElements.dotsContainer) {
        const dots = this.uiElements.dotsContainer.children;
        for (let i = 0; i < dots.length; i++) {
          if (i === index) {
            dots[i].classList.add('bg-amber-400', 'scale-125');
            dots[i].classList.remove('bg-white/30');
          } else {
            dots[i].classList.remove('bg-amber-400', 'scale-125');
            dots[i].classList.add('bg-white/30');
          }
        }
      }
    }

    /**
     * Build Sleek Luxury UI Controls Overlay
     */
    buildUIOverlay() {
      let overlay = this.container.querySelector('.rotunda-ui-overlay');
      if (overlay) return;

      overlay = document.createElement('div');
      overlay.className = 'rotunda-ui-overlay absolute inset-0 pointer-events-none flex flex-col justify-between p-4 sm:p-8 select-none z-10';

      const topBar = document.createElement('div');
      topBar.className = 'flex items-center justify-end w-full select-none';
      topBar.innerHTML = `
        <div class="pointer-events-auto flex items-center gap-2 bg-white/90 backdrop-blur-md border border-slate-200/90 px-4 py-2 rounded-full text-xs text-slate-800 shadow-sm">
          <svg class="w-4 h-4 text-amber-500 animate-spin" style="animation-duration: 6s;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          <span class="hidden sm:inline font-mono text-[11px] font-bold tracking-wider text-slate-700">DRAG OR SCROLL WHEEL TO ROTATE</span>
          <span class="sm:hidden font-mono text-[11px] font-bold tracking-wider text-slate-700">SWIPE TO ROTATE</span>
        </div>
      `;

      overlay.appendChild(topBar);
      this.container.appendChild(overlay);

      this.uiElements = {
        counter: null,
        title: null,
        category: null,
        dotsContainer: null,
        prevBtn: null,
        nextBtn: null,
        uploadBtn: null,
        fileInput: null
      };
    }

    /**
     * Real-time Custom Image Loader for Testing Layout Geometry
     */
    loadCustomImageToActivePanel(file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const activeMesh = this.panelMeshes[this.activeIndex];
          if (!activeMesh) return;

          const texture = new THREE.Texture(img);
          texture.needsUpdate = true;
          texture.encoding = THREE.sRGBEncoding;

          activeMesh.material.map = texture;
          activeMesh.material.needsUpdate = true;

          if (this.uiElements.category) {
            this.uiElements.category.textContent = 'CUSTOM IMAGE LOADED';
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    /**
     * Show Interactive Panel Inspection Modal
     */
    showPanelInspectionModal(data, index) {
      let modal = document.getElementById('rotundaInspectModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'rotundaInspectModal';
        modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-2xl opacity-0 pointer-events-none transition-opacity duration-300';
        modal.innerHTML = `
          <div class="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl text-white transform scale-95 transition-transform duration-300 overflow-hidden" id="rotundaModalContent">
            <button id="closeRotundaModal" class="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-slate-950/70 hover:bg-white hover:text-slate-950 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-md border border-white/10">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>

            <!-- Showroom Photo Hero View -->
            <div class="relative w-full h-60 sm:h-72 rounded-2xl overflow-hidden mb-5 bg-slate-950 border border-white/10 shadow-lg">
              <img id="rotundaModalImg" src="" alt="Showroom Exhibit" class="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-105" />
              <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80 pointer-events-none"></div>
              <div class="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono font-bold text-amber-400">
                <span id="rotundaModalTag">ARCHIVE 01</span>
                <span class="text-white/80">360° CYLINDER VIEW</span>
              </div>
            </div>

            <div class="flex items-center gap-2 mb-2">
              <span class="px-3 py-1 bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase tracking-widest rounded-full" id="rotundaModalCategory">FLAGSHIP GALLERY</span>
              <span class="text-[11px] font-mono text-slate-400">AHMEDABAD ATELIER</span>
            </div>
            <h3 class="text-xl sm:text-2xl font-black text-white tracking-tight uppercase mb-2" id="rotundaModalTitle">EYE CARE ATELIER</h3>
            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4" id="rotundaModalDesc"></p>
            <div class="border-t border-b border-slate-800 py-3 mb-5 text-xs text-slate-400 space-y-1.5">
              <div class="flex justify-between"><span class="font-semibold text-slate-400">Architecture:</span><span class="text-white font-mono">360° Cylindrical Rotunda</span></div>
              <div class="flex justify-between"><span class="font-semibold text-slate-400">Atelier Specs:</span><span class="text-amber-400 font-semibold" id="rotundaModalSpecs"></span></div>
            </div>
            <div class="flex items-center gap-3">
              <button id="rotundaModalCloseAction" class="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-lg">
                CONTINUE EXPLORING 360° ROTUNDA →
              </button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);

        const closeBtn = modal.querySelector('#closeRotundaModal');
        const closeBtn2 = modal.querySelector('#rotundaModalCloseAction');

        const closeModal = () => {
          modal.classList.add('opacity-0', 'pointer-events-none');
          const content = modal.querySelector('#rotundaModalContent');
          if (content) content.classList.add('scale-95');
        };

        closeBtn.addEventListener('click', closeModal);
        closeBtn2.addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
          if (e.target === modal) closeModal();
        });
      }

      const modalImg = modal.querySelector('#rotundaModalImg');
      if (modalImg) {
        modalImg.src = data.imageUrl || 'hero-reveal.jpg';
        modalImg.alt = data.title || 'Showroom Exhibit';
      }

      modal.querySelector('#rotundaModalTag').textContent = data.tag || `ARCHIVE ${index + 1}`;
      modal.querySelector('#rotundaModalCategory').textContent = data.category || 'SHOWROOM EXHIBIT';
      modal.querySelector('#rotundaModalTitle').textContent = data.title || `EXHIBIT ${index + 1}`;
      modal.querySelector('#rotundaModalDesc').textContent = data.description || '';
      modal.querySelector('#rotundaModalSpecs').textContent = data.specs || '1024×1536 Hi-Res Texture';

      modal.classList.remove('opacity-0', 'pointer-events-none');
      const content = modal.querySelector('#rotundaModalContent');
      if (content) content.classList.remove('scale-95');
    }

    /**
     * Window Resize Handler
     */
    /**
     * Window Resize Handler (RAF guarded & aspect preserved)
     */
    onResize() {
      if (!this.container || !this.renderer || !this.camera) return;

      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.cachedRect = null;

      this.adjustFovForScreen();
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();

      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }

    /**
     * Animation Loop with Lerp Damping Physics & Momentum
     * Viewport-aware requestAnimationFrame loop (pauses when off-screen)
     */
    animate() {
      if (this.isDestroyed) return;
      if (!this.isIntersecting) {
        this.rafId = null;
        return;
      }

      this.rafId = requestAnimationFrame(() => this.animate());

      const delta = this.clock.getDelta();

      // 1. Momentum deceleration (decaying throw velocity)
      if (!this.isDragging) {
        if (Math.abs(this.rotationVelocity) > 0.00005) {
          this.targetRotationY += this.rotationVelocity;
          this.rotationVelocity *= this.options.friction;
        } else {
          this.rotationVelocity = 0;
        }

        // Auto-rotate if idle and enabled
        if (this.options.autoRotate) {
          const timeSinceInteraction = Date.now() - this.lastInteractionTime;
          if (timeSinceInteraction > this.options.idleResumeDelay) {
            this.autoRotateActive = true;
          }
          if (this.autoRotateActive) {
            this.targetRotationY += this.options.autoRotateSpeed;
          }
        }
      }

      // 2. Smooth Lerp Damping for Cylindrical Rotation
      this.currentRotationY += (this.targetRotationY - this.currentRotationY) * this.options.damping;
      this.rotundaGroup.rotation.y = this.currentRotationY;

      // 3. Smooth Camera Pitch Tilt & Pinch FOV Zoom
      this.currentCameraPitch += (this.targetCameraPitch - this.currentCameraPitch) * 0.08;
      this.camera.rotation.x = this.currentCameraPitch;

      if (this.targetFov && Math.abs(this.camera.fov - this.targetFov) > 0.05) {
        this.camera.fov += (this.targetFov - this.camera.fov) * 0.15;
        this.camera.updateProjectionMatrix();
      }

      // 4. Update Dream Sky & Drifting Cloud Layers
      if (this.skyGroup && typeof this.updateDreamSky === 'function') {
        this.updateDreamSky(delta);
      }

      // 5. Slowly orbit ambient starlight particles if enabled
      if (this.dustParticles) {
        this.dustParticles.rotation.y += 0.0008;
      }

      // 6. Raycast Hover Check (isolated inside RAF, only when pointer active over container)
      if (this.needsHoverCheck && this.isPointerOver && !this.isDragging) {
        this.needsHoverCheck = false;
        this.checkRaycastHover();
      }

      // 7. Update Active Panel Indicator (throttled to index change)
      this.updateActivePanel();

      // 8. Render
      this.renderer.render(this.scene, this.camera);
    }

    /**
     * Cleanup and Destroy Instance (Clean Memory & GPU Deallocation)
     */
    destroy() {
      this.isDestroyed = true;

      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      const el = this.renderer.domElement;
      this.container.removeEventListener('pointerenter', this.boundOnPointerEnter);
      this.container.removeEventListener('pointerleave', this.boundOnPointerLeave);
      el.removeEventListener('pointerdown', this.boundOnPointerDown);
      window.removeEventListener('pointermove', this.boundOnPointerMove);
      window.removeEventListener('pointerup', this.boundOnPointerUp);
      window.removeEventListener('pointercancel', this.boundOnPointerUp);
      this.container.removeEventListener('wheel', this.boundOnWheel);

      el.removeEventListener('touchstart', this.boundOnTouchStart);
      window.removeEventListener('touchmove', this.boundOnTouchMove);
      window.removeEventListener('touchend', this.boundOnTouchEnd);
      window.removeEventListener('touchcancel', this.boundOnTouchEnd);
      window.removeEventListener('resize', this.boundOnResize);

      if (this.renderer && this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }

      if (this.sharedPanelGeometry) {
        this.sharedPanelGeometry.dispose();
        this.sharedPanelGeometry = null;
      }
      if (this.sharedFrameGeometry) {
        this.sharedFrameGeometry.dispose();
        this.sharedFrameGeometry = null;
      }

      if (this.textureCache) {
        this.textureCache.forEach(item => {
          if (item && item.texture) item.texture.dispose();
        });
        this.textureCache.clear();
      }

      if (this.frameMaterialCache) {
        this.frameMaterialCache.forEach(mat => {
          if (mat) mat.dispose();
        });
        this.frameMaterialCache.clear();
      }

      for (const mesh of this.panelMeshes) {
        if (mesh.material) {
          if (mesh.material.map) mesh.material.map.dispose();
          mesh.material.dispose();
        }
      }

      if (this.renderer) {
        this.renderer.dispose();
      }
    }
  }

  function hexToRgba(hex, alpha) {
    if (!hex) return `rgba(212, 175, 55, ${alpha})`;
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const num = parseInt(hex, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, y);
        line = words[n] + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, y);
  }

  return ShowroomRotunda;
}));
