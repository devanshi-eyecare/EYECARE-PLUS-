/**
 * 3D CIRCULAR ROTATING CARD GALLERY ENGINE
 * Designed for EYE CARE Atelier Luxury Experience
 * Crystal White (#FFFFFF) & Pure Black Bold Cursive "essentials"
 * 
 * Features:
 * - 3D depth-scaling perspective (right = significantly larger, left = tiny dot-like points)
 * - Click-and-hold drag (mouse) & touch-and-drag (mobile) with momentum & inertia
 * - Ambient auto-rotation with directional controls
 * - GSAP ScrollTrigger multi-section sequence with pinning on Section 3
 * - Interactive detail modal on card click
 */

(function () {
  'use strict';

  // 16 Curated Cards (Custom campaign images + reference video graphic badges)
  const ORBIT_ITEMS = [
    {
      id: 1,
      type: 'image',
      src: '3d circular grid/IMG_20261009_195241_161.jpg.jpeg',
      title: 'Atelier Campaign I',
      subtitle: 'Luxury Acetate Edition',
      tag: 'CAMPAIGN'
    },
    {
      id: 2,
      type: 'badge-red',
      text: 'ÖH',
      title: 'Avant-Garde Studio',
      subtitle: 'Sculptural Geometry',
      tag: 'DESIGN'
    },
    {
      id: 3,
      type: 'image',
      src: '3d circular grid/ray-ban-the-icons-2025-ad-campaign-the-impression-005-scaled.jpg.jpeg',
      title: 'Ray-Ban The Icons 2026',
      subtitle: 'Polarized Heritage Frame',
      tag: 'RAY-BAN'
    },
    {
      id: 4,
      type: 'image',
      src: '3d circular grid/brandposter_tommy_hilfiger_24_frames.jpg',
      title: 'Tommy Hilfiger 24 Frames',
      subtitle: 'Modern Runway Curation',
      tag: 'EXCLUSIVE'
    },
    {
      id: 5,
      type: 'image',
      src: '3d circular grid/Banner_WMGM.png',
      title: 'Optical Architecture',
      subtitle: 'Monochrome Structure',
      tag: 'STUDIO'
    },
    {
      id: 6,
      type: 'badge-blue',
      text: 'SSSIII',
      title: 'High-Density Optics',
      subtitle: 'Precision Glazing',
      tag: 'TECH'
    },
    {
      id: 7,
      type: 'image',
      src: '3d circular grid/IMG_67ca403a-edbc-44f3-9279-8f54acce6df1.jpg.jpeg',
      title: 'Silhouette Atelier',
      subtitle: 'Featherlight Titanium',
      tag: 'TITANIUM'
    },
    {
      id: 8,
      type: 'image',
      src: '3d circular grid/IMG_f169cfa9-ee62-4a95-9f9d-cb5fbee468a9.jpg.jpeg',
      title: 'Reflective Chroma',
      subtitle: 'UV400 Shield Lens',
      tag: 'LENS'
    },
    {
      id: 9,
      type: 'badge-neon',
      text: 'YEP.',
      title: 'Vibrant Series',
      subtitle: 'Bold Street Craft',
      tag: 'ATELIER'
    },
    {
      id: 10,
      type: 'image',
      src: '3d circular grid/Picsart_26-10-09_19-48-31-056.jpg.jpeg',
      title: 'Editorial Noir',
      subtitle: 'Hand-Finished Acetate',
      tag: 'LIMITED'
    },
    {
      id: 11,
      type: 'image',
      src: '3d circular grid/images (1).jpeg',
      title: 'Classic Aviator Profile',
      subtitle: 'Double Bridge Gold',
      tag: 'ICONIC'
    },
    {
      id: 12,
      type: 'badge-dark',
      text: 'a',
      title: 'Minimalist Signature',
      subtitle: 'Italian Bio-Nylon',
      tag: 'SIGNATURE'
    },
    {
      id: 13,
      type: 'image',
      src: '3d circular grid/IMG_fa6819e9-4741-43ea-8400-8583afa480ce.jpg.jpeg',
      title: 'Sculptural Shield',
      subtitle: 'Contemporary Wrap',
      tag: 'SHIELD'
    },
    {
      id: 14,
      type: 'image',
      src: '3d circular grid/Picsart_26-10-09_19-49-44-046.png',
      title: 'Prism Geometry',
      subtitle: 'Handcrafted Bevels',
      tag: 'HERITAGE'
    },
    {
      id: 15,
      type: 'image',
      src: '3d circular grid/images (2).jpeg',
      title: 'Matte Onyx Minimal',
      subtitle: 'Subtle Hinge Inlay',
      tag: 'ESSENTIAL'
    },
    {
      id: 16,
      type: 'image',
      src: '3d circular grid/IMG_8b8fcec3-9be2-4247-9f8a-62ee30da939c.jpg.jpeg',
      title: 'Crystal Clear Focus',
      subtitle: 'Anti-Glare Clarity',
      tag: 'PRECISION'
    }
  ];

  // State
  let currentAngle = 0;
  let targetAngle = 0;
  let velocity = 0;
  let isDragging = false;
  let autoSpin = true;
  let spinDirection = 1; // 1 = clockwise, -1 = counter-clockwise
  let bloomFactor = 1.0; // Controlled by ScrollTrigger entry (0.2 -> 1.0)
  
  // Interaction Tracking
  let startX = 0, startY = 0;
  let lastPointerAngle = 0;
  let lastMoveTime = 0;
  let totalDragDelta = 0;

  // DOM Elements
  const stage = document.getElementById('orbitStage');
  const wrapper = document.getElementById('orbitWrapper');
  const focusTag = document.getElementById('activeFocusTag');
  const autoSpinBtn = document.getElementById('toggleAutoSpinBtn');
  const reverseBtn = document.getElementById('reverseSpinBtn');

  // Modal Elements
  const modal = document.getElementById('previewModal');
  const modalImg = document.getElementById('modalImage');
  const modalTag = document.getElementById('modalTag');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalClose = document.getElementById('modalCloseBtn');

  const cardElements = [];

  // =========================================================================
  // INITIALIZE CARDS DOM
  // =========================================================================
  function initCards() {
    if (!stage) return;
    stage.innerHTML = '';
    cardElements.length = 0;

    ORBIT_ITEMS.forEach((item, index) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'orbit-item';
      itemEl.dataset.index = index;

      let cardInnerHtml = '';
      if (item.type === 'image') {
        cardInnerHtml = `
          <div class="orbit-card-inner">
            <span class="orbit-card-badge">${item.tag}</span>
            <img src="${encodeURI(item.src)}" alt="${item.title}" loading="lazy" />
            <div class="orbit-card-footer">
              <span class="orbit-card-title">${item.title}</span>
              <span class="text-[10px] font-mono opacity-80">→</span>
            </div>
          </div>
        `;
      } else if (item.type === 'badge-red') {
        cardInnerHtml = `
          <div class="orbit-card-inner badge-style-red">
            <span class="orbit-card-badge text-rose-900">${item.tag}</span>
            <div class="badge-hero-text">${item.text}</div>
            <div class="orbit-card-footer">
              <span class="orbit-card-title">${item.title}</span>
            </div>
          </div>
        `;
      } else if (item.type === 'badge-blue') {
        cardInnerHtml = `
          <div class="orbit-card-inner badge-style-blue">
            <span class="orbit-card-badge text-blue-900">${item.tag}</span>
            <div class="badge-hero-text">${item.text}</div>
            <div class="orbit-card-footer">
              <span class="orbit-card-title">${item.title}</span>
            </div>
          </div>
        `;
      } else if (item.type === 'badge-neon') {
        cardInnerHtml = `
          <div class="orbit-card-inner badge-style-neon">
            <span class="orbit-card-badge text-slate-900">${item.tag}</span>
            <div class="badge-hero-text font-black text-3xl tracking-tighter">${item.text}</div>
            <div class="orbit-card-footer !bg-transparent !text-slate-950 font-bold">
              <span class="orbit-card-title">${item.title}</span>
            </div>
          </div>
        `;
      } else if (item.type === 'badge-dark') {
        cardInnerHtml = `
          <div class="orbit-card-inner badge-style-dark">
            <span class="orbit-card-badge text-slate-950">${item.tag}</span>
            <div class="badge-hero-text text-white font-black">${item.text}</div>
            <div class="orbit-card-footer">
              <span class="orbit-card-title">${item.title}</span>
            </div>
          </div>
        `;
      }

      itemEl.innerHTML = cardInnerHtml;
      
      // Card click handling
      itemEl.addEventListener('click', (e) => {
        if (totalDragDelta > 8) return; // Prevent click on drag release
        openItemModal(item, index);
      });

      stage.appendChild(itemEl);
      cardElements.push(itemEl);
    });
  }

  // =========================================================================
  // ORBIT RADIUS & PROPORTIONS
  // =========================================================================
  function getOrbitRadii() {
    const w = window.innerWidth;
    const h = window.innerHeight;

    let rx, ry;
    if (w < 640) {
      rx = w * 0.40;
      ry = Math.min((h - 140) * 0.28, 200);
    } else if (w < 1024) {
      rx = Math.min(w * 0.38, 380);
      ry = Math.min((h - 150) * 0.30, 240);
    } else {
      // Desktop: Wide elegant oval matching reference video
      rx = Math.min(w * 0.36, 480);
      ry = Math.min((h - 160) * 0.32, 260);
    }

    return {
      rx: rx * bloomFactor,
      ry: ry * bloomFactor
    };
  }

  // =========================================================================
  // 3D DEPTH-SCALING MATHEMATICAL ORBIT ENGINE
  // =========================================================================
  function updateOrbit() {
    const total = ORBIT_ITEMS.length;
    const { rx, ry } = getOrbitRadii();
    const step = (2 * Math.PI) / total;

    let closestItemIndex = -1;
    let maxT = -1;

    for (let i = 0; i < total; i++) {
      const el = cardElements[i];
      if (!el) continue;

      // Angular position along orbit
      const phi = currentAngle + i * step;

      // Planar coordinates
      const x = rx * Math.cos(phi);
      const y = ry * Math.sin(phi);

      // Horizontal depth factor: t in [0, 1]
      // Rightmost side (cos(phi) = 1)  -> t = 1.0 (significantly larger)
      // Leftmost side  (cos(phi) = -1) -> t = 0.0 (very small, dot-like point)
      const t = (Math.cos(phi) + 1) / 2;

      // Check if this item is currently at the spotlight front (rightmost)
      if (t > maxT) {
        maxT = t;
        closestItemIndex = i;
      }

      // Non-linear 3D depth-scaling curve matching reference video
      // Power curve creates rapid tapering on left into miniature dot-like points
      const powerCurve = Math.pow(t, 1.5);
      
      const minScale = 0.06; // Dot-like point on leftmost side
      const maxScale = 1.35; // Significantly larger on rightmost side
      const scale = minScale + (maxScale - minScale) * powerCurve;

      // Opacity: Leftmost dot is subtle, rightmost card is 100% solid
      const opacity = Math.max(0.35, Math.min(1.0, 0.38 + 0.62 * powerCurve));

      // Z-index layering: items in foreground sit higher
      const zIndex = Math.round(powerCurve * 60) + 10;

      // Apply GPU-accelerated 3D Transform
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
      el.style.opacity = opacity;
      el.style.zIndex = zIndex;

      // Smoothly fade badge and footer text as card shrinks to miniature dot
      const innerInfo = el.querySelectorAll('.orbit-card-badge, .orbit-card-footer');
      const infoOpacity = Math.max(0, Math.min(1, (t - 0.28) / 0.32));
      innerInfo.forEach(infoEl => {
        infoEl.style.opacity = infoOpacity;
      });
    }

    // Update active spotlight label HUD
    if (closestItemIndex !== -1 && focusTag) {
      const activeItem = ORBIT_ITEMS[closestItemIndex];
      focusTag.textContent = `${activeItem.tag} • ${activeItem.title}`;
    }
  }

  // =========================================================================
  // ANIMATION LOOP (INERTIA, MOMENTUM & AUTO-SPIN)
  // =========================================================================
  function tick() {
    if (!isDragging) {
      // Apply momentum throw
      targetAngle += velocity;
      velocity *= 0.94; // Friction deceleration

      // Ambient subtle rotation if idle
      if (autoSpin && Math.abs(velocity) < 0.0004) {
        targetAngle += 0.0022 * spinDirection;
      }
    }

    // Smooth Lerp tracking
    currentAngle += (targetAngle - currentAngle) * 0.12;

    // Render 3D orbit transformation
    updateOrbit();

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // CLICK-AND-HOLD DRAG (MOUSE) & TOUCH-AND-DRAG (MOBILE)
  // =========================================================================
  function getPointerPos(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function getOrbitCenter() {
    if (!wrapper) return { cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
    const rect = wrapper.getBoundingClientRect();
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2
    };
  }

  function onPointerDown(e) {
    // Ignore clicks on buttons/links
    if (e.target.closest('button') || e.target.closest('.nav-cta-btn') || e.target.closest('.modal-card')) return;

    isDragging = true;
    totalDragDelta = 0;
    velocity = 0;
    
    if (wrapper) wrapper.classList.add('is-dragging');

    const pos = getPointerPos(e);
    startX = pos.x;
    startY = pos.y;
    
    const { cx, cy } = getOrbitCenter();
    lastPointerAngle = Math.atan2(pos.y - cy, pos.x - cx);
    lastMoveTime = performance.now();
  }

  function onPointerMove(e) {
    if (!isDragging) return;

    const pos = getPointerPos(e);
    const { cx, cy } = getOrbitCenter();
    const newPointerAngle = Math.atan2(pos.y - cy, pos.x - cx);

    let deltaAngle = newPointerAngle - lastPointerAngle;

    // Normalize wrap-around (-PI to PI)
    if (deltaAngle > Math.PI) deltaAngle -= 2 * Math.PI;
    if (deltaAngle < -Math.PI) deltaAngle += 2 * Math.PI;

    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTime);

    // Compute velocity for momentum release
    velocity = deltaAngle * (16 / dt);
    // Limit max velocity
    velocity = Math.max(-0.14, Math.min(0.14, velocity));

    targetAngle += deltaAngle;
    totalDragDelta += Math.hypot(pos.x - startX, pos.y - startY);

    lastPointerAngle = newPointerAngle;
    lastMoveTime = now;
  }

  function onPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    if (wrapper) wrapper.classList.remove('is-dragging');
  }

  // Attach Gesture Listeners to Orbit Wrapper
  if (wrapper) {
    wrapper.addEventListener('mousedown', onPointerDown, { passive: false });
    window.addEventListener('mousemove', onPointerMove, { passive: false });
    window.addEventListener('mouseup', onPointerUp, { passive: true });

    wrapper.addEventListener('touchstart', onPointerDown, { passive: false });
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp, { passive: true });
    window.addEventListener('touchcancel', onPointerUp, { passive: true });
  }

  // =========================================================================
  // HUD CONTROLS
  // =========================================================================
  if (autoSpinBtn) {
    autoSpinBtn.addEventListener('click', () => {
      autoSpin = !autoSpin;
      autoSpinBtn.textContent = autoSpin ? 'Auto-Spin: ON' : 'Auto-Spin: OFF';
      autoSpinBtn.classList.toggle('!bg-slate-950', autoSpin);
      autoSpinBtn.classList.toggle('!text-white', autoSpin);
    });
  }

  if (reverseBtn) {
    reverseBtn.addEventListener('click', () => {
      spinDirection *= -1;
      velocity = spinDirection * 0.05;
      reverseBtn.textContent = spinDirection === 1 ? 'Direction: ↻' : 'Direction: ↺';
    });
  }

  // =========================================================================
  // PREVIEW MODAL
  // =========================================================================
  function openItemModal(item, index) {
    if (!modal) return;
    
    // Smoothly rotate the clicked card toward the front spotlight
    const step = (2 * Math.PI) / ORBIT_ITEMS.length;
    // Spotlight is at angle = 0 (rightmost)
    const targetOffset = -index * step;
    targetAngle = targetOffset;
    velocity = 0;

    if (modalImg) {
      if (item.type === 'image') {
        modalImg.src = item.src;
        modalImg.alt = item.title;
        modalImg.style.display = 'block';
      } else {
        modalImg.style.display = 'none';
      }
    }
    if (modalTag) modalTag.textContent = `${item.tag} • ATELIER ESSENTIALS`;
    if (modalTitle) modalTitle.textContent = item.title;
    if (modalDesc) modalDesc.textContent = `${item.subtitle}. Engineered in certified Italian bio-acetate with diamond-reflective anti-glare lenses. Part of the exclusive 2026 EYE CARE Atelier selection.`;

    modal.classList.add('is-open');
  }

  function closeModal() {
    if (modal) modal.classList.remove('is-open');
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // =========================================================================
  // GSAP SCROLLTRIGGER MULTI-SECTION TRIGGER SEQUENCE
  // =========================================================================
  function initScrollTriggerSequence() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
      console.warn('GSAP or ScrollTrigger not loaded; using direct interactive mode.');
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    // Section 1: Hero Editorial Reveals
    gsap.from('.hero-headline', {
      opacity: 0,
      y: 40,
      duration: 1.2,
      ease: 'power3.out'
    });

    gsap.from('.hero-subhead, .hero-actions', {
      opacity: 0,
      y: 30,
      duration: 1,
      delay: 0.25,
      ease: 'power3.out'
    });

    gsap.from('.hero-card', {
      opacity: 0,
      y: 50,
      duration: 1.1,
      stagger: 0.15,
      delay: 0.4,
      ease: 'power3.out'
    });

    // Section 2: Craftsmanship Cards Scroll Trigger
    gsap.from('.craft-card', {
      scrollTrigger: {
        trigger: '.craft-section',
        start: 'top 75%'
      },
      opacity: 0,
      y: 60,
      duration: 1,
      stagger: 0.2,
      ease: 'power3.out'
    });

    // Section 3: THE 3D ORBIT SCROLL-LOCK PINNING SEQUENCE
    // Locks into the 3rd section and scrubs orbit rotation as user scrolls!
    const orbitTl = gsap.timeline({
      scrollTrigger: {
        trigger: '#orbitSection',
        start: 'top top',
        end: '+=200%',
        pin: true,
        scrub: 1.2,
        anticipatePin: 1,
        onUpdate: (self) => {
          // Scroll scrub adds rotation to the circular orbit!
          const scrollVel = self.getVelocity();
          if (Math.abs(scrollVel) > 10) {
            targetAngle += (scrollVel * 0.00007);
          }
        }
      }
    });

    // Bloom cards out on scroll entry
    orbitTl.fromTo(
      { factor: 0.25 },
      {
        factor: 1.0,
        ease: 'power2.out',
        onUpdate: function () {
          bloomFactor = this.targets()[0].factor;
        }
      },
      0
    );

    // Animate central "essentials" cursive text
    orbitTl.from('.central-script-word', {
      scale: 0.8,
      opacity: 0,
      duration: 0.4,
      ease: 'back.out(1.7)'
    }, 0);

    // Navbar active link spy
    ScrollTrigger.create({
      trigger: '#heroSection',
      start: 'top center',
      end: 'bottom center',
      onEnter: () => setActiveNav('navHero'),
      onEnterBack: () => setActiveNav('navHero')
    });

    ScrollTrigger.create({
      trigger: '#craftSection',
      start: 'top center',
      end: 'bottom center',
      onEnter: () => setActiveNav('navCraft'),
      onEnterBack: () => setActiveNav('navCraft')
    });

    ScrollTrigger.create({
      trigger: '#orbitSection',
      start: 'top center',
      end: 'bottom center',
      onEnter: () => setActiveNav('navOrbit'),
      onEnterBack: () => setActiveNav('navOrbit')
    });
  }

  function setActiveNav(id) {
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  // =========================================================================
  // BOOTSTRAP ON LOAD
  // =========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('preview') === 'orbit') {
      const hero = document.getElementById('heroSection');
      const craft = document.getElementById('craftSection');
      const catalog = document.getElementById('catalogSection');
      if (hero) hero.style.display = 'none';
      if (craft) craft.style.display = 'none';
      if (catalog) catalog.style.display = 'none';
      bloomFactor = 1.0;
    } else if (urlParams.get('preview') === 'craft') {
      const hero = document.getElementById('heroSection');
      const orbit = document.getElementById('orbitSection');
      const catalog = document.getElementById('catalogSection');
      if (hero) hero.style.display = 'none';
      if (orbit) orbit.style.display = 'none';
      if (catalog) catalog.style.display = 'none';
    } else if (urlParams.get('preview') === 'catalog') {
      const hero = document.getElementById('heroSection');
      const craft = document.getElementById('craftSection');
      const orbit = document.getElementById('orbitSection');
      if (hero) hero.style.display = 'none';
      if (craft) craft.style.display = 'none';
      if (orbit) orbit.style.display = 'none';
    }

    if (urlParams.get('angle')) {
      targetAngle = parseFloat(urlParams.get('angle'));
      currentAngle = targetAngle;
    }

    initCards();
    initScrollTriggerSequence();
    requestAnimationFrame(tick);

    if (urlParams.get('section') === 'orbit' || window.location.hash === '#orbitSection') {
      const el = document.getElementById('orbitSection');
      if (el) {
        el.scrollIntoView({ behavior: 'auto' });
        window.scrollTo(0, el.offsetTop);
        if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
      }
    }
  });

  window.addEventListener('resize', () => {
    updateOrbit();
  });

})();
