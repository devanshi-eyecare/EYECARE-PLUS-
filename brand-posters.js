/**
 * Central Brand Poster Registry & Conditional Routing Controller
 * Sections 2 (3D Coverflow) & 3 (3D Circular Orbit Grid)
 *
 * Flip `hasCatalogue: false` -> `true` (and verify `url`) whenever a brand's
 * dedicated product catalogue goes live.
 */
(function (root) {
  'use strict';

  const EYECARE_BRAND_POSTERS = {
    section2: [
      { id: 'dolce-gabbana', brand: 'DOLCE & GABBANA', hasCatalogue: false, url: 'dolce-gabbana.html' },
      { id: 'jimmy-choo', brand: 'JIMMY CHOO', hasCatalogue: false, url: 'jimmy-choo.html' },
      { id: 'swarovski', brand: 'SWAROVSKI', hasCatalogue: false, url: 'swarovski.html' },
      { id: 'maybach', brand: 'MAYBACH', hasCatalogue: false, url: 'maybach.html' },
      { id: 'prada', brand: 'PRADA', hasCatalogue: false, url: 'prada.html' },
      { id: 'off-white', brand: 'OFF-WHITE', hasCatalogue: false, url: 'off-white.html' },
      { id: 'gucci', brand: 'GUCCI', hasCatalogue: false, url: 'gucci.html' },
      { id: 'ysl', brand: 'YVES SAINT LAURENT', hasCatalogue: false, url: 'saint-laurent.html' },
      { id: 'balmain', brand: 'BALMAIN PARIS', hasCatalogue: true, url: 'balmain.html' },
      { id: 'tom-ford', brand: 'TOM FORD', hasCatalogue: true, url: 'tomford.html' }
    ],
    section3: [
      { id: 'opium-aalim', brand: 'OPIUM', hasCatalogue: true, url: 'opium.html?q=Aalim%20Hakim', src: 'assets/circular-grid/opt_IMG_20261009_195241_161.jpg.webp', w: 280, h: 198, alt: 'Opium x Aalim Hakim' },
      { id: 'ray-ban', brand: 'RAY-BAN', hasCatalogue: true, url: 'rayban.html', src: 'assets/circular-grid/opt_ray-ban-the-icons-2025-ad-campaign-the-impression-005-scaled.jpg.webp', w: 195, h: 260, alt: 'Ray-Ban The Icons' },
      { id: 'tommy-hilfiger', brand: 'TOMMY HILFIGER', hasCatalogue: false, url: 'tommy-hilfiger.html', src: 'assets/circular-grid/opt_brandposter_tommy_hilfiger_24_frames.webp', w: 280, h: 140, alt: 'Tommy Hilfiger 24 Frames' },
      { id: 'david-jones', brand: 'DAVID JONES', hasCatalogue: false, url: 'david-jones.html', src: 'assets/circular-grid/opt_Banner_WMGM.webp', w: 208, h: 260, alt: 'David Jones Eyewear' },
      { id: 'vogue', brand: 'VOGUE EYEWEAR', hasCatalogue: false, url: 'vogue.html', src: 'assets/circular-grid/opt_IMG_67ca403a-edbc-44f3-9279-8f54acce6df1.jpg.webp', w: 280, h: 198, alt: 'Vogue Eyewear' },
      { id: 'pepe-jeans', brand: 'PEPE JEANS', hasCatalogue: false, url: 'pepe-jeans.html', src: 'assets/circular-grid/opt_IMG_f169cfa9-ee62-4a95-9f9d-cb5fbee468a9.jpg.webp', w: 195, h: 260, alt: 'Pepe Jeans London Eyewear' },
      { id: 'rosvin-bugs', brand: 'ROSVIN BUGS', hasCatalogue: true, url: 'rosvin-bugs.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-48-31-056.jpg.webp', w: 250, h: 250, alt: 'Rosvin Bugs' },
      { id: 'opium', brand: 'OPIUM', hasCatalogue: true, url: 'opium.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-42-19-318.webp', w: 280, h: 224, alt: 'Opium Eyewear' },
      { id: 'scott', brand: 'SCOTT EYEWEAR', hasCatalogue: false, url: 'scott.html', src: 'assets/circular-grid/opt_images (1).webp', w: 208, h: 260, alt: 'Scott Eyewear' },
      { id: 'if-eyewear', brand: 'iF EYEWEAR', hasCatalogue: false, url: 'if-eyewear.html', src: 'assets/circular-grid/opt_IMG_fa6819e9-4741-43ea-8400-8583afa480ce.jpg.webp', w: 250, h: 250, alt: 'iF Essential Series' },
      { id: 'idee', brand: 'IDEE', hasCatalogue: false, url: 'idee.html', src: 'assets/circular-grid/opt_IMG_8b8fcec3-9be2-4247-9f8a-62ee30da939c.jpg.webp', w: 250, h: 250, alt: 'Idee Famewear' },
      { id: 'police', brand: 'POLICE', hasCatalogue: true, url: 'police.html', src: 'assets/circular-grid/opt_images (2).webp', w: 174, h: 260, alt: 'Police Eyewear' },
      { id: 'calvin-klein', brand: 'CALVIN KLEIN', hasCatalogue: false, url: 'calvin-klein.html', src: 'assets/circular-grid/opt_Picsart_26-10-09_19-49-44-046.webp', w: 280, h: 233, alt: 'Calvin Klein Eyewear' },
      { id: 'irus', brand: 'IRUS EYEWEAR', hasCatalogue: false, url: 'irus.html', src: 'assets/circular-grid/opt_images.webp', w: 250, h: 250, alt: 'Irus Eyewear' }
    ],
    aiGlasses: [
      { id: 'meta-aviator', brand: 'RAY-BAN | META — AVIATOR', hasCatalogue: true, url: 'product.html?id=9001&handle=rayban-meta-rw4016-gen-3-aviator-6905m4-54-sunglasses' },
      { id: 'meta-wayfarer', brand: 'RAY-BAN | META — WAYFARER', hasCatalogue: true, url: 'product.html?id=9012&handle=rayban-meta-rw4011-gen-3-wayfarer-690571-53-sunglasses' },
      { id: 'meta-skyler', brand: 'RAY-BAN | META — SKYLER', hasCatalogue: true, url: 'product.html?id=9020&handle=rayban-meta-0rw4014-gen-2-6701ch-52-sunglasses' },
      { id: 'meta-hstn', brand: 'OAKLEY | META — HSTN', hasCatalogue: false, url: 'product.html?id=meta-hstn' },
      { id: 'meta-vanguard', brand: 'OAKLEY | META — VANGUARD', hasCatalogue: false, url: 'product.html?id=meta-vanguard' }
    ]
  };

  let curatingModalBound = false;

  function ensureCuratingModalBindings() {
    if (curatingModalBound) return;
    const modal = document.getElementById('curatingCollectionModal');
    if (!modal) return;
    curatingModalBound = true;

    const backdrop = document.getElementById('curatingBackdrop');
    const closeBtn = document.getElementById('curatingCloseBtn');
    const returnBtn = document.getElementById('curatingReturnBtn');

    if (backdrop) backdrop.addEventListener('click', closeCuratingModal);
    if (closeBtn) closeBtn.addEventListener('click', closeCuratingModal);
    if (returnBtn) returnBtn.addEventListener('click', closeCuratingModal);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) {
        closeCuratingModal();
      }
    });
  }

  function openCuratingModal(entry) {
    ensureCuratingModalBindings();
    const modal = document.getElementById('curatingCollectionModal');
    if (!modal) return;

    const brandEl = document.getElementById('curatingBrandName');
    if (brandEl) {
      brandEl.textContent = (entry && entry.brand) ? String(entry.brand).toUpperCase() : 'MAISON ATELIER';
    }

    modal.setAttribute('aria-hidden', 'false');
    modal.style.pointerEvents = 'auto';
    modal.classList.add('is-open');
    requestAnimationFrame(() => {
      modal.style.opacity = '1';
    });
    document.body.style.overflow = 'hidden';
  }

  function closeCuratingModal() {
    const modal = document.getElementById('curatingCollectionModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.style.opacity = '';
    modal.style.pointerEvents = '';
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function handleBrandPosterClick(entry) {
    if (!entry) return;
    if (entry.hasCatalogue === true && entry.url) {
      window.location.href = entry.url;
      return;
    }
    openCuratingModal(entry);
  }

  function buildHoverCueHtml(entry) {
    const isLive = Boolean(entry && entry.hasCatalogue);
    const label = isLive ? 'VIEW COLLECTION' : 'CURATING';
    return `<span class="poster-hover-cue ${isLive ? 'is-live' : 'is-upcoming'}">${label}</span>`;
  }

  function bindAiGlassesShowcase() {
    const sec = document.getElementById('showcase-skyler');
    if (!sec) return;

    const list = EYECARE_BRAND_POSTERS.aiGlasses || [];
    const byId = new Map(list.map(item => [item.id, item]));

    sec.querySelectorAll('a[href*="id=meta-"]').forEach(link => {
      if (link.dataset.aiRoutingBound) return;
      link.dataset.aiRoutingBound = 'true';

      const href = link.getAttribute('href') || '';
      const match = href.match(/id=(meta-[a-z0-9-]+)/i);
      const modelId = match ? match[1] : '';
      const entry = byId.get(modelId);
      if (!entry) return;

      link.dataset.brandId = entry.id;
      link.dataset.brandName = entry.brand;
      link.dataset.hasCatalogue = entry.hasCatalogue ? 'true' : 'false';

      link.addEventListener('click', (e) => {
        if (entry.hasCatalogue === true && entry.url) {
          return; // Navigate normally to live product page
        }
        e.preventDefault();
        e.stopPropagation();
        openCuratingModal(entry);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAiGlassesShowcase);
  } else {
    bindAiGlassesShowcase();
  }

  root.EYECARE_BRAND_POSTERS = EYECARE_BRAND_POSTERS;
  root.EYECARE_BRAND_ROUTING = {
    handleBrandPosterClick,
    openCuratingModal,
    closeCuratingModal,
    buildHoverCueHtml,
    bindAiGlassesShowcase
  };
})(typeof window !== 'undefined' ? window : globalThis);
