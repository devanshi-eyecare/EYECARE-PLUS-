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
  let lastRenderedImg = null;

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
    lastRenderedImg = img;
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
    let drawn = false;
    for (let off = 1; off < TOTAL_FRAMES; off++) {
      if (fi - off >= 0 && loadedFlags[fi - off] && images[fi - off]) {
        drawCover(images[fi - off]);
        lastDrawnIdx = fi - off;
        drawn = true;
        break;
      }
      if (fi + off < TOTAL_FRAMES && loadedFlags[fi + off] && images[fi + off]) {
        drawCover(images[fi + off]);
        lastDrawnIdx = fi + off;
        drawn = true;
        break;
      }
    }

    // Ultimate fallback: if no nearby frame loaded, keep drawing lastRenderedImg so canvas NEVER turns black!
    if (!drawn && lastRenderedImg) {
      drawCover(lastRenderedImg);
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
    const firstImg = await preloadFrame(0);
    resizeCanvas();
    if (firstImg) {
      drawCover(firstImg);
      lastDrawnIdx = 0;
    }

    // 2. Preload keyframes across track (every 2nd frame)
    const keyframes = [];
    for (let i = 1; i < TOTAL_FRAMES; i += 2) {
      keyframes.push(preloadFrame(i));
    }
    await Promise.all(keyframes);

    // 3. Preload all remaining intermediate frames in background
    const batch = [];
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!loadedFlags[i]) {
        batch.push(preloadFrame(i));
      }
    }
    await Promise.all(batch);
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
    const skylerSec = document.getElementById('showcase-skyler');
    const vanguardSec = document.getElementById('showcase-vanguard');

    // Completely hide "EYECARE LUXURY" text when scrolling down past top
    if (navLogoText) {
      if (scrollY > 40) {
        navLogoText.style.display = 'none';
        navLogoText.style.opacity = '0';
        navLogoText.style.visibility = 'hidden';
        navLogoText.style.pointerEvents = 'none';
      } else {
        navLogoText.style.display = 'inline-block';
        navLogoText.style.opacity = '1';
        navLogoText.style.visibility = 'visible';
        navLogoText.style.pointerEvents = 'auto';
        navLogoText.classList.remove('text-slate-950');
        navLogoText.classList.add('text-white');
      }
    }

    // Hide fixed mainHeader completely when approaching or inside Skyler or Vanguard section
    let isFullBleedActive = false;
    if (skylerSec) {
      const rect = skylerSec.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.85 && rect.bottom >= 0) isFullBleedActive = true;
    }
    if (vanguardSec) {
      const rect = vanguardSec.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.85 && rect.bottom >= 0) isFullBleedActive = true;
    }

    if (mainHeader) {
      if (isFullBleedActive) {
        mainHeader.style.opacity = '0';
        mainHeader.style.pointerEvents = 'none';
        mainHeader.style.transition = 'opacity 0.3s ease';
      } else {
        mainHeader.style.opacity = '1';
        mainHeader.style.pointerEvents = 'auto';
        mainHeader.style.transition = 'opacity 0.3s ease';
      }
    }

    if (scrollProgress >= 0.90) {
      if (mainHeader) {
        mainHeader.classList.remove('bg-transparent', 'text-white');
        mainHeader.classList.add('bg-white/95', 'backdrop-blur-md', 'border-b', 'border-slate-200', 'text-slate-950', 'shadow-sm');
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
      viewportStage.style.position = 'fixed';
      viewportStage.style.top = '0';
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

  /* Continuous Infinite Levitation Showcase for Ray-Ban Meta Skyler */
  function initSkylerParallax() {
    const sec = document.getElementById('showcase-skyler');
    const textLayer = document.querySelector('.skyler-title-text');
    const bgLayer = document.querySelector('.skyler-bg-img');
    const productImg = document.querySelector('.skyler-product-img');
    const productWrapper = document.querySelector('.skyler-product-wrapper');

    if (!sec) return;

    // Kill any ScrollTriggers on Skyler so section scrolls naturally without pin/scrub
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.getAll().forEach(st => {
        if (st.trigger === sec) st.kill();
      });
    }

    // Reset inline transforms so pure CSS @keyframes handle levitation floating
    if (textLayer) textLayer.style.transform = '';
    if (bgLayer) bgLayer.style.transform = '';
    if (productImg) productImg.style.transform = '';

    // Gentle mouse tilt interaction on productWrapper
    if (sec && productWrapper) {
      sec.addEventListener('mousemove', (e) => {
        const rect = sec.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        if (typeof gsap !== 'undefined') {
          gsap.to(productWrapper, {
            rotateX: -y * 10,
            rotateY: x * 10,
            duration: 0.4,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        }
      });

      sec.addEventListener('mouseleave', () => {
        if (typeof gsap !== 'undefined') {
          gsap.to(productWrapper, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.6,
            ease: 'power2.out'
          });
        }
      });
    }
  }

  /* Scroll-Driven 3D Parallax Showcase for Oakley Meta Vanguard */
  function initVanguardParallax() {
    const sec = document.getElementById('showcase-vanguard');
    const textLayer = sec ? sec.querySelector('.vanguard-title-text') : null;
    const bgLayer = sec ? sec.querySelector('.vanguard-bg-img') : null;
    const productImg = sec ? sec.querySelector('.vanguard-product-img') : null;
    const productWrapper = sec ? sec.querySelector('.vanguard-product-wrapper') : null;

    if (!sec) return;

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);

      ScrollTrigger.getAll().forEach(st => {
        if (st.trigger === sec) st.kill();
      });

      gsap.set(sec, { opacity: 1, visibility: 'visible' });
      if (textLayer) gsap.set(textLayer, { x: '110vw', opacity: 1 });
      if (productImg) gsap.set(productImg, { rotateZ: -20, rotateY: 20, rotateX: 10, scale: 1.25, y: 0 });
      if (bgLayer) gsap.set(bgLayer, { y: '0%', scale: 1.08 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          start: 'top top',
          end: '+=220%',
          scrub: 0.5,
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: () => {
            if (textLayer) gsap.set(textLayer, { opacity: 1 });
          }
        }
      });

      // 1. "VANGUARD" text slides from right to left
      if (textLayer) {
        tl.fromTo(
          textLayer,
          { x: '110vw', opacity: 1 },
          { x: '-110vw', opacity: 1, ease: 'none' },
          0
        );
      }

      // 2. Stadium background subtle parallax shift
      if (bgLayer) {
        tl.fromTo(
          bgLayer,
          { y: '0%', scale: 1.08 },
          { y: '5%', scale: 1.0, ease: 'none' },
          0
        );
      }

      // 3. 3D rotation & scale of Oakley Meta Vanguard red glasses
      if (productImg) {
        tl.fromTo(
          productImg,
          { rotateZ: -20, rotateY: 20, rotateX: 10, scale: 1.25, y: 0 },
          { rotateZ: 14, rotateY: -18, rotateX: -8, scale: 1.55, y: -40, ease: 'power1.out' },
          0
        );
      }
    } else {
      const updateScrollFallback = () => {
        const rect = sec.getBoundingClientRect();
        const winH = window.innerHeight;
        if (rect.bottom < 0 || rect.top > winH) return;
        const progress = Math.max(0, Math.min(1, (winH - rect.top) / (winH + rect.height)));
        const translateX = 110 - progress * 220;
        const translateY = progress * 5;
        if (textLayer) textLayer.style.transform = `translateX(${translateX}vw)`;
        if (bgLayer) bgLayer.style.transform = `translateY(${translateY}%) scale(${1.08 - progress * 0.08})`;
        if (productImg) productImg.style.transform = `perspective(1200px) rotateZ(${-20 + progress * 34}deg) rotateY(${20 - progress * 38}deg) rotateX(${10 - progress * 18}deg) scale(${1.25 + progress * 0.30}) translateY(${-progress * 40}px)`;
      };
      window.addEventListener('scroll', updateScrollFallback, { passive: true });
      updateScrollFallback();
    }

    // Fluid mouse hover tilt on productWrapper using GSAP
    if (sec && productWrapper) {
      sec.addEventListener('mousemove', (e) => {
        const rect = sec.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        if (typeof gsap !== 'undefined') {
          gsap.to(productWrapper, {
            rotateX: -y * 12,
            rotateY: x * 12,
            duration: 0.4,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        }
      });

      sec.addEventListener('mouseleave', () => {
        if (typeof gsap !== 'undefined') {
          gsap.to(productWrapper, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.6,
            ease: 'power2.out'
          });
        }
      });
    }
  }

  /* Interactive Product Detail Viewport Modals */
  const PRODUCTS_CATALOG = {
    skyler: {
      brand: 'RAY-BAN | META',
      title: 'RAY-BAN META SKYLER',
      price: '$980.00',
      desc: 'The iconic Ray-Ban Skyler silhouette reimagined with Meta next-gen smart technology. Hand-polished organic acetate frame in soft pink blossom, fitted with anti-reflective solar lenses, dual ultra-wide 12MP cameras, and immersive open-ear audio speakers.',
      img: 'photos/skyler/skyler-glasses-clean.png',
      lens: 'Gradient Anti-Reflective Solar Lenses',
      frame: 'Japanese Organic Cellulose Acetate',
      smart: 'Meta AI Voice Command, 12MP Cameras & Spatial Audio'
    },
    vanguard: {
      brand: 'OAKLEY | META',
      title: 'OAKLEY META VANGUARD',
      price: '$1,250.00',
      desc: 'High-performance athletic shield optics engineered for peak speed and precision. Features a red-tinted panoramic visor lens, titanium-reinforced sports browline, high-velocity impact protection, and real-time biometric display sync.',
      img: 'photos/vanguard/oakley-glasses-trimmed.png',
      lens: 'Prizm™ High-Velocity Impact Visor',
      frame: 'O Matter™ & Beta-Titanium Shield',
      smart: 'Biometric Telemetry Sync & Hands-Free Recording'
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
    const addToCartBtn = document.getElementById('modalAddToCartBtn');
    const cartBadge = document.getElementById('cartCountBadge');

    let cartCount = 0;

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

      modal.classList.add('modal-active');
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.remove('modal-active');
      document.body.style.overflow = '';
    }

    // Attach click triggers to Skyler & Vanguard sections
    const skylerSec = document.getElementById('showcase-skyler');
    if (skylerSec) {
      skylerSec.addEventListener('click', () => {
        openModal(PRODUCTS_CATALOG.skyler);
      });
    }

    const vanguardSec = document.getElementById('showcase-vanguard');
    if (vanguardSec) {
      vanguardSec.addEventListener('click', () => {
        openModal(PRODUCTS_CATALOG.vanguard);
      });
    }

    // Attach click triggers to all 3D V-Shape Coverflow cards
    const swiperSlides = document.querySelectorAll('#grid-showcase .swiper-slide');
    swiperSlides.forEach(slide => {
      slide.addEventListener('click', () => {
        const slideTitle = slide.getAttribute('data-title') || 'HAUTE OPTICS MODEL';
        const slidePrice = slide.getAttribute('data-price') || '$850.00';
        const slideDesc = slide.getAttribute('data-desc') || 'Masterpiece edition crafted with ultra-light Beta-Titanium and solar shielding.';
        const slideImg = slide.querySelector('img') ? slide.querySelector('img').src : '';

        openModal({
          brand: 'EYECARE LUXURY COUTURE',
          title: slideTitle,
          price: slidePrice,
          desc: slideDesc,
          img: slideImg,
          lens: 'HD Anti-Reflective Sapphire Solar Glass',
          frame: 'Beta-Titanium & Hand-Polished Acetate',
          smart: 'Standard Ergonomic Luxury Optics'
        });
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    if (addToCartBtn) {
      addToCartBtn.addEventListener('click', () => {
        cartCount++;
        if (cartBadge) cartBadge.textContent = cartCount;
        addToCartBtn.textContent = 'ADDED TO CART!';
        addToCartBtn.classList.remove('bg-amber-400', 'text-slate-950');
        addToCartBtn.classList.add('bg-emerald-500', 'text-white');
        setTimeout(() => {
          addToCartBtn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg><span>ADD TO CART</span>`;
          addToCartBtn.classList.remove('bg-emerald-500', 'text-white');
          addToCartBtn.classList.add('bg-amber-400', 'text-slate-950');
        }, 1800);
      });
    }
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    render(Math.round(currentFrame));
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.refresh();
    }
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
    initSkylerParallax();
    initVanguardParallax();
    initProductDetailModals();

    if (typeof ScrollTrigger !== 'undefined') {
      setTimeout(() => ScrollTrigger.refresh(), 300);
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
