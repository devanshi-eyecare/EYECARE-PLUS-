(() => {
  const TOTAL_FRAMES = 141;
  const FRAME_DIR = 'frames/33/ezgif-7b48006e655ff4b9-png-split';
  const LERP_FACTOR = 0.12; // Fast, fluid, buttery-smooth frame scrubbing

  const canvas = document.getElementById('animation-canvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
  const scrollTrack = document.getElementById('scrollTrack');
  const starCursor = document.getElementById('starCursor');
  const revealLayer = document.getElementById('revealLayer');

  const images = new Array(TOTAL_FRAMES);
  const loadedFlags = new Array(TOTAL_FRAMES).fill(false);
  let loadedCount = 0;
  let lastDrawnIdx = -1;

  let currentFrame = 0;
  let targetFrame = 0;
  let scrollProgress = 0;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight * 0.45;
  let isMouseActive = false;

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      lastDrawnIdx = -1;
    }
  }

  function drawCover(img) {
    if (!canvas || !ctx || !img || !img.complete || img.naturalWidth === 0) return;
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  function render(fi) {
    if (!canvas || !ctx) return;
    fi = Math.max(0, Math.min(fi, TOTAL_FRAMES - 1));
    if (fi === lastDrawnIdx && loadedFlags[fi]) return;

    if (loadedFlags[fi] && images[fi]) {
      drawCover(images[fi]);
      lastDrawnIdx = fi;
      return;
    }

    // Fallback: draw nearest available loaded frame
    for (let off = 1; off < TOTAL_FRAMES; off++) {
      if (fi - off >= 0 && loadedFlags[fi - off] && images[fi - off]) {
        drawCover(images[fi - off]);
        break;
      }
      if (fi + off < TOTAL_FRAMES && loadedFlags[fi + off] && images[fi + off]) {
        drawCover(images[fi + off]);
        break;
      }
    }
  }

  function framePath(i) {
    return `${FRAME_DIR}/ezgif-frame-${String(i + 1).padStart(3, '0')}.png`;
  }

  function preloadFrame(index) {
    return new Promise(resolve => {
      if (loadedFlags[index]) {
        resolve(images[index]);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.src = framePath(index);
      img.onload = () => {
        images[index] = img;
        loadedFlags[index] = true;
        loadedCount++;
        resolve(img);
      };
      img.onerror = () => {
        loadedCount++;
        resolve(null);
      };
    });
  }

  async function loadAllFrames() {
    // 1. Immediately load frame 0 and render on canvas
    await preloadFrame(0);
    resizeCanvas();
    render(0);

    // 2. Load initial priority block (first 15 frames)
    const priority = [];
    for (let i = 1; i < Math.min(15, TOTAL_FRAMES); i++) {
      priority.push(preloadFrame(i));
    }
    await Promise.all(priority);

    // 3. Preload keyframes across track (every 3rd frame) so scrubbing is responsive immediately
    const keyframes = [];
    for (let i = 15; i < TOTAL_FRAMES; i += 3) {
      keyframes.push(preloadFrame(i));
    }
    await Promise.all(keyframes);

    // 4. Fill in remaining frames in background
    const BATCH_SIZE = 6;
    for (let i = 0; i < TOTAL_FRAMES; i += BATCH_SIZE) {
      const batch = [];
      for (let j = i; j < Math.min(i + BATCH_SIZE, TOTAL_FRAMES); j++) {
        if (!loadedFlags[j]) {
          batch.push(preloadFrame(j));
        }
      }
      if (batch.length > 0) {
        await Promise.all(batch);
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    }
  }

  /* Interactive Mouse & Touch Tracking Mask & Glowing Star Cursor */
  function updateCursorAndMask(x, y) {
    mouseX = x;
    mouseY = y;
    document.documentElement.style.setProperty('--mouse-x', `${x}px`);
    document.documentElement.style.setProperty('--mouse-y', `${y}px`);

    const offsetX = (x - window.innerWidth / 2) * 0.015;
    const offsetY = (y - window.innerHeight / 2) * 0.015;
    const revealPortraitImg = document.getElementById('revealPortraitImg');
    if (revealPortraitImg) {
      revealPortraitImg.style.transform = `scale(1.06) translate(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px)`;
    }

    if (starCursor) {
      starCursor.style.left = `${x}px`;
      starCursor.style.top = `${y}px`;
    }
  }

  function handlePointerMove(e) {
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

  window.addEventListener('mousemove', handlePointerMove, { passive: true });
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('touchstart', handlePointerMove, { passive: true });
  window.addEventListener('touchmove', handlePointerMove, { passive: true });

  /* Scroll State & Reveal Layer Toggle */
  function handleScroll() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const maxScroll = Math.max((scrollTrack ? scrollTrack.offsetHeight : window.innerHeight * 3) - window.innerHeight, 1);
    scrollProgress = Math.min(Math.max(scrollY / maxScroll, 0), 1);
    targetFrame = scrollProgress * (TOTAL_FRAMES - 1);

    const mainHeader = document.getElementById('mainHeader');
    const navLogoText = document.getElementById('navLogoText');
    const mainNav = document.getElementById('mainNav');
    const searchBtn = document.getElementById('searchBtn');
    const profileBtn = document.getElementById('profileBtn');
    const cartBtn = document.getElementById('cartBtn');

    if (scrollProgress >= 0.90) {
      if (mainHeader) {
        mainHeader.classList.remove('bg-transparent', 'text-white');
        mainHeader.classList.add('bg-white/95', 'backdrop-blur-md', 'border-b', 'border-slate-200', 'text-slate-950', 'shadow-sm');
      }
      if (navLogoText) {
        navLogoText.classList.remove('text-white');
        navLogoText.classList.add('text-slate-950');
      }
      if (mainNav) {
        mainNav.classList.remove('text-white');
        mainNav.classList.add('text-slate-950');
      }
      if (searchBtn) {
        searchBtn.classList.remove('text-white', 'bg-white/10', 'border-white/20');
        searchBtn.classList.add('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
      }
      if (profileBtn) {
        profileBtn.classList.remove('text-white', 'bg-white/10', 'border-white/20');
        profileBtn.classList.add('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
      }
      if (cartBtn) {
        cartBtn.classList.remove('text-white', 'bg-white/10', 'border-white/20');
        cartBtn.classList.add('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
      }
    } else {
      if (mainHeader) {
        mainHeader.classList.remove('bg-white/95', 'backdrop-blur-md', 'border-b', 'border-slate-200', 'text-slate-950', 'shadow-sm');
        mainHeader.classList.add('bg-transparent', 'text-white');
      }
      if (navLogoText) {
        navLogoText.classList.remove('text-slate-950');
        navLogoText.classList.add('text-white');
      }
      if (mainNav) {
        mainNav.classList.remove('text-slate-950');
        mainNav.classList.add('text-white');
      }
      if (searchBtn) {
        searchBtn.classList.remove('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
        searchBtn.classList.add('text-white', 'bg-white/10', 'border-white/20');
      }
      if (profileBtn) {
        profileBtn.classList.remove('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
        profileBtn.classList.add('text-white', 'bg-white/10', 'border-white/20');
      }
      if (cartBtn) {
        cartBtn.classList.remove('text-slate-950', 'bg-slate-100', 'border-slate-300', 'hover:bg-slate-950', 'hover:text-white');
        cartBtn.classList.add('text-white', 'bg-white/10', 'border-white/20');
      }
    }

    const viewportStage = document.getElementById('viewportStage');
    if (viewportStage) {
      if (scrollY >= maxScroll) {
        viewportStage.style.position = 'absolute';
        viewportStage.style.top = `${maxScroll}px`;
      } else {
        viewportStage.style.position = 'fixed';
        viewportStage.style.top = '0';
      }
    }

    if (scrollY <= 15) {
      document.body.classList.add('cursor-active');
      if (starCursor) starCursor.style.opacity = '1';
    } else {
      document.body.classList.remove('cursor-active');
      if (starCursor) starCursor.style.opacity = '0';
    }
  }

  window.addEventListener('scroll', handleScroll, { passive: true });

  function tick() {
    const diff = targetFrame - currentFrame;
    if (Math.abs(diff) > 0.002) {
      currentFrame += diff * LERP_FACTOR;
    } else {
      currentFrame = targetFrame;
    }

    render(Math.round(currentFrame));
    requestAnimationFrame(tick);
  }

  // 3D Card Interaction for 6-Picture Grid
  function init3DGridCards() {
    const cards = document.querySelectorAll('.grid-3d-card');
    cards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = -((y - centerY) / centerY) * 12;
        const rotateY = ((x - centerX) / centerX) * 12;
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      });
    });
  }

  // Interactive Header Buttons (Search, Profile, Shopping Bag Cart)
  function initHeaderButtons() {
    const searchBtn = document.getElementById('searchBtn');
    const profileBtn = document.getElementById('profileBtn');
    const cartBtn = document.getElementById('cartBtn');
    const cartCountBadge = document.getElementById('cartCountBadge');
    let count = 0;

    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        const query = prompt('Search EYECARE LUXURY Collection (e.g. Titanium, Sol, Eclipse):');
        if (query) {
          alert(`Searching for: "${query}" across EYECARE LUXURY archive...`);
        }
      });
    }

    if (profileBtn) {
      profileBtn.addEventListener('click', () => {
        alert('EYECARE LUXURY VIP Lounge\nWelcome back to your personalized optical profile.');
      });
    }

    if (cartBtn) {
      cartBtn.addEventListener('click', () => {
        count++;
        if (cartCountBadge) cartCountBadge.textContent = count;
        alert(`Shopping Bag Updated!\nItem added to your EYECARE LUXURY cart. Total items: ${count}`);
      });
    }
  }

  // 3D V-Shape Coverflow Swiper Carousel Initialization
  let coverflowSwiperInstance = null;
  function initSwiperVCoverflow() {
    if (typeof Swiper === 'undefined') return false;
    if (coverflowSwiperInstance) return true;

    function applyVShapeTransforms(s) {
      if (!s || !s.slides) return;
      const slides = s.slides;
      const isMobile = window.innerWidth <= 640;
      const baseStepY = isMobile ? 12 : 22;
      const baseOffset = isMobile ? 6 : 12;

      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const progress = slide.progress;
        if (progress === undefined) continue;

        const absProgress = Math.min(Math.abs(progress), 4);
        const translateY = (baseOffset - absProgress * baseStepY);
        const rotateY = Math.max(-32, Math.min(32, -progress * 14));
        const translateZ = -absProgress * (isMobile ? 45 : 70);
        const scale = Math.max(isMobile ? 0.80 : 0.75, 1.04 - absProgress * (isMobile ? 0.05 : 0.06));

        slide.style.transform = `translate3d(0px, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        slide.style.zIndex = Math.round(100 - absProgress * 10);
      }
    }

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

    function bindSlideInteractions() {
      const slides = document.querySelectorAll('.v-coverflow-swiper .swiper-slide');
      slides.forEach((slide) => {
        if (slide._bound3dEvents) return;
        slide._bound3dEvents = true;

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

        function setTargetFromPointer(clientX, clientY) {
          const rect = slide.getBoundingClientRect();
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
          targetRx = 0; targetRy = 0; targetRz = 0;
          targetTx = 0; targetTy = 0; targetTz = 0;
          startAnimLoop();
        }

        slide.addEventListener('mouseenter', () => { isHovered = true; });
        slide.addEventListener('mousemove', (e) => {
          isHovered = true;
          setTargetFromPointer(e.clientX, e.clientY);
        });
        slide.addEventListener('mouseleave', resetTargetPointer);

        slide.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches.length > 0) {
            isHovered = true;
            setTargetFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }
        }, { passive: true });

        slide.addEventListener('touchmove', (e) => {
          if (e.touches && e.touches.length > 0) {
            isHovered = true;
            setTargetFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }
        }, { passive: true });

        slide.addEventListener('touchend', resetTargetPointer);

        slide.addEventListener('click', () => {
          block.classList.toggle('is-flipped');
          startAnimLoop();
        });
      });
    }

    bindSlideInteractions();
    return true;
  }

  // Full-Screen Horizontal Showcase for Meta Smart Glasses
  let metaSwiperInstance = null;
  function initMetaHorizontalShowcase() {
    if (typeof Swiper === 'undefined') return false;

    const metaShowcaseSec = document.getElementById('meta-showcase');
    const metaBgText = document.getElementById('metaBgText');
    const metaCounter = document.getElementById('metaSlideCounter') || document.getElementById('metaCounter');
    if (!metaShowcaseSec) return false;
    if (metaSwiperInstance) return true;

    function updateMetaSlide(s) {
      if (!s || !s.slides || s.slides.length === 0) return;
      const activeSlide = s.slides[s.activeIndex];
      if (!activeSlide) return;

      const bg = activeSlide.getAttribute('data-bg') || '#0b0c10';
      const text = activeSlide.getAttribute('data-text') || 'META GLASSES';
      const indexStr = String(s.activeIndex + 1).padStart(2, '0');

      if (metaCounter) {
        metaCounter.textContent = `${indexStr} / 06`;
      }

      if (typeof gsap !== 'undefined') {
        gsap.to(metaShowcaseSec, {
          backgroundColor: bg,
          duration: 0.8,
          ease: 'power2.out'
        });
      } else {
        metaShowcaseSec.style.backgroundColor = bg;
      }

      if (metaBgText) {
        if (typeof gsap !== 'undefined') {
          gsap.to(metaBgText, {
            opacity: 0,
            scale: 0.85,
            duration: 0.25,
            ease: 'power2.in',
            onComplete: () => {
              metaBgText.textContent = text;
              gsap.to(metaBgText, {
                opacity: 1,
                scale: 1,
                duration: 0.5,
                ease: 'back.out(1.2)'
              });
            }
          });
        } else {
          metaBgText.textContent = text;
        }
      }

      s.slides.forEach((slide, idx) => {
        const vid = slide.querySelector('video');
        if (vid) {
          if (idx === s.activeIndex) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      });

      const activeMedia = activeSlide.querySelector('.meta-media-element');
      if (activeMedia && typeof gsap !== 'undefined') {
        gsap.fromTo(activeMedia,
          { scale: 0.92, opacity: 0.8 },
          { scale: 1, opacity: 1, duration: 0.65, ease: 'power3.out' }
        );
      }
    }

    metaSwiperInstance = new Swiper('.meta-horizontal-swiper', {
      direction: 'horizontal',
      speed: 750,
      grabCursor: true,
      touchRatio: 1.2,
      simulateTouch: true,
      passiveListeners: true,
      keyboard: {
        enabled: true,
        onlyInViewport: true,
      },
      mousewheel: {
        sensitivity: 0.8,
        forceToAxis: true,
        releaseOnEdges: true,
      },
      pagination: {
        el: '.meta-swiper-pagination',
        clickable: true,
      },
      navigation: {
        nextEl: '#metaNext',
        prevEl: '#metaPrev',
      },
      on: {
        init(s) {
          updateMetaSlide(s);
        },
        slideChange(s) {
          updateMetaSlide(s);
        }
      }
    });
    return true;
  }

  /* Scroll-Driven 3D Parallax Product Showcase for Oakley Vanguard */
  function initParallaxShowcase() {
    const sec = document.getElementById('showcase-3d');
    const textLayer = document.querySelector('.vanguard-title-text');
    const bgLayer = document.querySelector('.vanguard-bg-img');
    const productImg = document.querySelector('.vanguard-product-img');
    const productWrapper = document.querySelector('.vanguard-product-wrapper');

    if (!sec) return;

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);

      if (textLayer) gsap.set(textLayer, { x: '120vw', opacity: 1, scale: 1 });
      if (productImg) gsap.set(productImg, { rotateZ: -20, rotateY: 12, rotateX: 6, scale: 0.95, y: 0 });
      if (bgLayer) gsap.set(bgLayer, { y: '0%', scale: 1.08 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          start: 'top top',
          end: '+=250%',
          scrub: 0.6,
          pin: true,
          pinSpacing: true,
          invalidateOnRefresh: true
        }
      });

      if (textLayer) {
        tl.fromTo(
          textLayer,
          { x: '120vw', opacity: 1 },
          { x: '-120vw', opacity: 1, ease: 'none' },
          0
        );
      }

      if (bgLayer) {
        tl.fromTo(
          bgLayer,
          { y: '0%', scale: 1.08 },
          { y: '6%', scale: 1.0, ease: 'none' },
          0
        );
      }

      if (productImg) {
        tl.fromTo(
          productImg,
          { rotateZ: -20, rotateY: 12, rotateX: 6, scale: 0.95, y: 0 },
          { rotateZ: 10, rotateY: -14, rotateX: -6, scale: 1.15, y: -30, ease: 'power1.out' },
          0
        );
      }
    } else {
      const updateScrollFallback = () => {
        const rect = sec.getBoundingClientRect();
        const winH = window.innerHeight;
        if (rect.bottom < 0 || rect.top > winH) return;
        const progress = Math.max(0, Math.min(1, (winH - rect.top) / (winH + rect.height)));
        const translateX = 120 - progress * 240;
        const translateY = progress * 6;
        if (textLayer) textLayer.style.transform = `translateX(${translateX}vw)`;
        if (bgLayer) bgLayer.style.transform = `translateY(${translateY}%) scale(${1.08 - progress * 0.08})`;
        if (productImg) productImg.style.transform = `perspective(1200px) rotateZ(${-20 + progress * 30}deg) rotateY(${12 - progress * 26}deg) rotateX(${6 - progress * 12}deg) scale(${0.95 + progress * 0.2}) translateY(${-progress * 30}px)`;
      };
      window.addEventListener('scroll', updateScrollFallback, { passive: true });
      updateScrollFallback();
    }

    if (sec && productWrapper) {
      let mouseX = 0, mouseY = 0;
      let curTiltX = 0, curTiltY = 0;
      let isHovered = false;

      sec.addEventListener('mousemove', (e) => {
        const rect = sec.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        mouseX = x * 16;
        mouseY = -y * 16;
        isHovered = true;
      });

      sec.addEventListener('mouseleave', () => {
        isHovered = false;
        mouseX = 0;
        mouseY = 0;
      });

      function animateVanguardTilt() {
        if (isHovered || Math.abs(curTiltX) > 0.05 || Math.abs(curTiltY) > 0.05) {
          curTiltX += (mouseY - curTiltX) * 0.08;
          curTiltY += (mouseX - curTiltY) * 0.08;
          productWrapper.style.transform = `translateX(-50%) perspective(1200px) rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg)`;
        }
        requestAnimationFrame(animateVanguardTilt);
      }
      animateVanguardTilt();
    }
  }

  /* Scroll-Driven 3D Parallax Showcase for Ray-Ban Meta Skyler */
  function initSkylerParallax() {
    const sec = document.getElementById('showcase-skyler');
    const textLayer = document.querySelector('.skyler-title-text');
    const bgLayer = document.querySelector('.skyler-bg-img');
    const productImg = document.querySelector('.skyler-product-img');
    const productWrapper = document.querySelector('.skyler-product-wrapper');

    if (!sec) return;

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);

      if (textLayer) gsap.set(textLayer, { x: '120vw', opacity: 1, scale: 1 });
      if (productImg) gsap.set(productImg, { rotateZ: -22, rotateY: 16, rotateX: 10, scale: 0.95, y: 0 });
      if (bgLayer) gsap.set(bgLayer, { y: '0%', scale: 1.08 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          start: 'top top',
          end: '+=250%',
          scrub: 0.6,
          pin: true,
          pinSpacing: true,
          invalidateOnRefresh: true
        }
      });

      if (textLayer) {
        tl.fromTo(
          textLayer,
          { x: '120vw', opacity: 1 },
          { x: '-120vw', opacity: 1, ease: 'none' },
          0
        );
      }

      if (bgLayer) {
        tl.fromTo(
          bgLayer,
          { y: '0%', scale: 1.08 },
          { y: '6%', scale: 1.0, ease: 'none' },
          0
        );
      }

      if (productImg) {
        tl.fromTo(
          productImg,
          { rotateZ: -22, rotateY: 16, rotateX: 10, scale: 0.95, y: 0 },
          { rotateZ: 10, rotateY: -16, rotateX: -8, scale: 1.2, y: -35, ease: 'power1.out' },
          0
        );
      }
    } else {
      const updateScrollFallback = () => {
        const rect = sec.getBoundingClientRect();
        const winH = window.innerHeight;
        if (rect.bottom < 0 || rect.top > winH) return;
        const progress = Math.max(0, Math.min(1, (winH - rect.top) / (winH + rect.height)));
        const translateX = 120 - progress * 240;
        const translateY = progress * 6;
        if (textLayer) textLayer.style.transform = `translateX(${translateX}vw)`;
        if (bgLayer) bgLayer.style.transform = `translateY(${translateY}%) scale(${1.08 - progress * 0.08})`;
        if (productImg) productImg.style.transform = `perspective(1200px) rotateZ(${-22 + progress * 32}deg) rotateY(${16 - progress * 32}deg) rotateX(${10 - progress * 18}deg) scale(${0.95 + progress * 0.25}) translateY(${-progress * 35}px)`;
      };
      window.addEventListener('scroll', updateScrollFallback, { passive: true });
      updateScrollFallback();
    }

    if (sec && productWrapper) {
      let mouseX = 0, mouseY = 0;
      let curTiltX = 0, curTiltY = 0;
      let isHovered = false;

      sec.addEventListener('mousemove', (e) => {
        const rect = sec.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        mouseX = x * 18;
        mouseY = -y * 18;
        isHovered = true;
      });

      sec.addEventListener('mouseleave', () => {
        isHovered = false;
        mouseX = 0;
        mouseY = 0;
      });

      function animateMouseTilt() {
        if (isHovered || Math.abs(curTiltX) > 0.05 || Math.abs(curTiltY) > 0.05) {
          curTiltX += (mouseY - curTiltX) * 0.08;
          curTiltY += (mouseX - curTiltY) * 0.08;
          productWrapper.style.transform = `translate(-50%, -46%) perspective(1200px) rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg)`;
        }
        requestAnimationFrame(animateMouseTilt);
      }
      animateMouseTilt();
    }
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    render(Math.round(currentFrame));
  });

  // Initialization sequence
  function initAll() {
    updateCursorAndMask(window.innerWidth / 2, window.innerHeight * 0.45);
    document.body.classList.add('cursor-active');
    resizeCanvas();
    handleScroll();
    loadAllFrames();
    init3DGridCards();
    initHeaderButtons();
    initSwiperVCoverflow();
    initMetaHorizontalShowcase();
    initParallaxShowcase();
    initSkylerParallax();

    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.refresh();
    }
  }

  // Handle CDN scripts loading asynchronously
  let retries = 0;
  function checkLibrariesAndInit() {
    initAll();
    if ((typeof Swiper === 'undefined' || typeof gsap === 'undefined') && retries < 20) {
      retries++;
      setTimeout(checkLibrariesAndInit, 200);
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    checkLibrariesAndInit();
  } else {
    document.addEventListener('DOMContentLoaded', checkLibrariesAndInit);
  }

  window.addEventListener('load', () => {
    initAll();
  });

  requestAnimationFrame(tick);
})();
