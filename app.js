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

    // Hide fixed mainHeader completely when approaching or inside Skyler section
    let isFullBleedActive = false;
    if (skylerSec) {
      const rect = skylerSec.getBoundingClientRect();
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

  /* Master GSAP 3D Scroll Sequence for Meta Showcase (3 Scenes: Wayfarer -> Skyler -> HSTN) */
  function initMetaMasterSequence() {
    const sec = document.getElementById('showcase-skyler');
    if (!sec) return;

    const scene1 = document.getElementById('meta-scene-1');
    const scene2 = document.getElementById('meta-scene-2');
    const scene3 = document.getElementById('meta-scene-3');
    const scene4 = document.getElementById('meta-scene-4');

    if (!scene1 || !scene2 || !scene3 || !scene4) return;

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

    const wrapper1 = sec.querySelector('.scene1-product-wrapper');
    const wrapper2 = sec.querySelector('.scene2-product-wrapper');
    const wrapper3 = sec.querySelector('.scene3-product-wrapper');
    const wrapper4 = sec.querySelector('.scene4-product-wrapper');

    if (typeof gsap !== 'undefined') {
      // Continuous weightless floating animation (y: -15, yoyo: true, repeat: -1, duration: 3)
      [wrapper1, wrapper2, wrapper3, wrapper4].forEach(wrapper => {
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

      // All four scene containers stay anchored and centered
      gsap.set(scene1, { opacity: 1, visibility: 'visible', y: 0, x: 0 });
      gsap.set(scene2, { opacity: 1, visibility: 'visible', y: 0, x: 0 });
      gsap.set(scene3, { opacity: 1, visibility: 'visible', y: 0, x: 0 });
      gsap.set(scene4, { opacity: 1, visibility: 'visible', y: 0, x: 0 });

      // Header logo setup (Ray-Ban Meta visible initially, Oakley Meta hidden initially)
      if (logoRayban) gsap.set(logoRayban, { opacity: 1 });
      if (logoOakley) gsap.set(logoOakley, { opacity: 0 });

      // Initial Scene 1 Setup (Wayfarer centered in front, scale 1.48)
      if (s1Glasses) gsap.set(s1Glasses, { scale: 1.48, opacity: 1, x: 0, y: 0 });
      if (s1Text) gsap.set(s1Text, { x: '0vw', opacity: 1 });
      if (s1BgTop) gsap.set(s1BgTop, { y: '0vh', opacity: 1 });
      if (s1BgBottom) gsap.set(s1BgBottom, { y: '0vh', opacity: 1 });
      if (s1Hint) gsap.set(s1Hint, { opacity: 1 });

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

      // Master ScrollTrigger Timeline for 4 Scenes (end: '+=550%', scrub: 1)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          pin: true,
          pinSpacing: true,
          start: 'top top',
          end: '+=550%',
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });

      // =========================================================================
      // TRANSITION 1: SCENE 1 (WAYFARER) -> SCENE 2 (SKYLER) (Time: 0 -> 1.0)
      // =========================================================================
      // Staggered Typography: Scene 1 text fades out to left before Scene 2 text enters from right
      if (s1Text) tl.to(s1Text, { x: '-60vw', opacity: 0, ease: 'power2.in', duration: 0.45 }, 0);
      if (s2Text) tl.fromTo(s2Text, { x: '60vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power2.out', duration: 0.45 }, 0.45);

      if (s1BgTop) tl.to(s1BgTop, { y: '-100vh', opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 0.25);
      if (s1BgBottom) tl.to(s1BgBottom, { y: '100vh', opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 0.25);
      if (s2BgTop) tl.fromTo(s2BgTop, { y: '-100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power3.inOut', duration: 0.5 }, 0.25);
      if (s2BgBottom) tl.fromTo(s2BgBottom, { y: '100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power3.inOut', duration: 0.5 }, 0.25);

      if (s1Glasses) tl.to(s1Glasses, { opacity: 0, ease: 'power2.inOut', duration: 0.5 }, 0.25);
      if (s2Glasses) tl.to(s2Glasses, { opacity: 1, ease: 'power2.inOut', duration: 0.5 }, 0.25);

      if (s1Hint) tl.to(s1Hint, { opacity: 0, ease: 'power2.inOut', duration: 0.3 }, 0.1);
      if (s2Hint) tl.to(s2Hint, { opacity: 1, ease: 'power2.inOut', duration: 0.3 }, 0.6);

      // =========================================================================
      // TRANSITION 2: SCENE 2 (SKYLER) -> SCENE 3 (HSTN) (Time: 1.2 -> 2.2)
      // =========================================================================
      // Staggered Typography: Scene 2 text fades out to left before Scene 3 text enters from right
      if (s2Text) tl.to(s2Text, { x: '-60vw', opacity: 0, ease: 'power2.in', duration: 0.45 }, 1.2);
      if (s3Text) tl.fromTo(s3Text, { x: '60vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power2.out', duration: 0.45 }, 1.65);

      // Top Header Brand Logo: Crossfade Ray-Ban | Meta logo out to reveal Oakley | Meta logo in Scene 3
      if (logoRayban) tl.to(logoRayban, { opacity: 0, ease: 'power2.inOut', duration: 0.5 }, 1.45);
      if (logoOakley) tl.to(logoOakley, { opacity: 1, ease: 'power2.inOut', duration: 0.5 }, 1.45);

      // Background: Crossfade Scene 2 background out to reveal Scene 3 background
      if (s2BgTop) tl.to(s2BgTop, { y: '-100vh', opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 1.45);
      if (s2BgBottom) tl.to(s2BgBottom, { y: '100vh', opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 1.45);
      if (s3BgTop) tl.fromTo(s3BgTop, { y: '-100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power3.inOut', duration: 0.5 }, 1.45);
      if (s3BgBottom) tl.fromTo(s3BgBottom, { y: '100vh', opacity: 0 }, { y: '0vh', opacity: 1, ease: 'power3.inOut', duration: 0.5 }, 1.45);

      // Subject: Keep glasses anchored in center. Fade out Scene 2 glasses & fade in Scene 3 glasses
      if (s2Glasses) tl.to(s2Glasses, { opacity: 0, ease: 'power2.inOut', duration: 0.5 }, 1.45);
      if (s3Glasses) tl.to(s3Glasses, { opacity: 1, ease: 'power2.inOut', duration: 0.5 }, 1.45);

      // Action Hints transition
      if (s2Hint) tl.to(s2Hint, { opacity: 0, ease: 'power2.inOut', duration: 0.3 }, 1.3);
      if (s3Hint) tl.to(s3Hint, { opacity: 1, ease: 'power2.inOut', duration: 0.3 }, 1.8);

      // =========================================================================
      // TRANSITION 3: SCENE 3 (HSTN) -> SCENE 4 (VANGUARD) (Time: 2.4 -> 3.4)
      // =========================================================================
      // Staggered Typography: Scene 3 text fades out to left before Scene 4 text enters from right
      if (s3Text) tl.to(s3Text, { x: '-60vw', opacity: 0, ease: 'power2.in', duration: 0.45 }, 2.4);
      if (s4Text) tl.fromTo(s4Text, { x: '60vw', opacity: 0 }, { x: '0vw', opacity: 1, ease: 'power2.out', duration: 0.45 }, 2.85);

      // Background: Crossfade Scene 3 background out to reveal Scene 4 stadium background
      if (s3BgTop) tl.to(s3BgTop, { opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 2.65);
      if (s3BgBottom) tl.to(s3BgBottom, { opacity: 0, ease: 'power3.inOut', duration: 0.5 }, 2.65);
      if (s4Bg) tl.fromTo(s4Bg, { opacity: 0 }, { opacity: 1, ease: 'power3.inOut', duration: 0.5 }, 2.65);

      // Subject: Keep glasses anchored in center. Fade out Scene 3 glasses & fade in Scene 4 glasses
      if (s3Glasses) tl.to(s3Glasses, { opacity: 0, ease: 'power2.inOut', duration: 0.5 }, 2.65);
      if (s4Glasses) tl.to(s4Glasses, { opacity: 1, ease: 'power2.inOut', duration: 0.5 }, 2.65);

      // Action Hints transition
      if (s3Hint) tl.to(s3Hint, { opacity: 0, ease: 'power2.inOut', duration: 0.3 }, 2.5);
      if (s4Hint) tl.to(s4Hint, { opacity: 1, ease: 'power2.inOut', duration: 0.3 }, 3.0);
    }

    // 3D Mouse Movement Tilt Effect for active sunglasses across all 4 scenes
    [
      { secEl: scene1, wrapEl: wrapper1 },
      { secEl: scene2, wrapEl: wrapper2 },
      { secEl: scene3, wrapEl: wrapper3 },
      { secEl: scene4, wrapEl: wrapper4 }
    ].forEach(({ secEl, wrapEl }) => {
      if (!secEl || !wrapEl) return;
      secEl.addEventListener('mousemove', (e) => {
        const rect = secEl.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        if (typeof gsap !== 'undefined') {
          gsap.to(wrapEl, {
            rotateX: -y * 14,
            rotateY: x * 14,
            duration: 0.4,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        }
      });

      secEl.addEventListener('mouseleave', () => {
        if (typeof gsap !== 'undefined') {
          gsap.to(wrapEl, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.8,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        }
      });
    });
  }

  /* Interactive Product Detail Viewport Modals */
  const PRODUCTS_CATALOG = {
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

    // Attach click triggers to Scene 1 (Wayfarer), Scene 2 (Skyler), Scene 3 (HSTN) & Scene 4 (Vanguard)
    const scene1 = document.getElementById('meta-scene-1');
    if (scene1) {
      scene1.addEventListener('click', () => {
        openModal(PRODUCTS_CATALOG.wayfarer);
      });
    }

    const scene2 = document.getElementById('meta-scene-2');
    if (scene2) {
      scene2.addEventListener('click', () => {
        openModal(PRODUCTS_CATALOG.skyler);
      });
    }

    const scene3 = document.getElementById('meta-scene-3');
    if (scene3) {
      scene3.addEventListener('click', () => {
        openModal(PRODUCTS_CATALOG.hstn);
      });
    }

    const scene4 = document.getElementById('meta-scene-4');
    if (scene4) {
      scene4.addEventListener('click', () => {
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

  // Initialization sequence (Run ONCE when libraries are ready)
  let isInitialized = false;
  let retries = 0;

  function runInitialization() {
    if (isInitialized) return;
    isInitialized = true;

    updateCursorAndMask(window.innerWidth / 2, window.innerHeight * 0.45);
    document.body.classList.add('cursor-active');
    resizeCanvas();
    handleScroll();
    loadAllFrames();
    init3DGridCards();
    initHeaderButtons();
    initSwiperVCoverflow();
    initMetaMasterSequence();
    initProductDetailModals();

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
      setTimeout(checkLibrariesAndInit, 150);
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

  requestAnimationFrame(tick);
})();
