(function (root) {
  'use strict';

  const WISHLIST_KEY = 'ec_wishlist';
  const activeVariantByCardId = new Map();
  let variantLookupById = new Map();
  let pdpReachableIdSet = new Set();
  let siblingsByModelKey = new Map();

  function formatHighResUrl(url) {
    if (!url || typeof url !== 'string') return '';
    if (root.ShopifyStorefront && typeof root.ShopifyStorefront.formatHighResImageUrl === 'function') {
      return root.ShopifyStorefront.formatHighResImageUrl(url);
    }
    let u = url.trim();
    if (!u) return '';
    if (u.startsWith('//')) u = 'https:' + u;
    try {
      const parsed = new URL(u);
      ['width', 'w', 'height', 'h', 'crop', 'sz', 'size', 'format'].forEach(k => parsed.searchParams.delete(k));
      parsed.pathname = parsed.pathname.replace(
        /_(pico|icon|thumb|small|compact|medium|large|grande|master|original|\d*x\d*)(?:@\d+x)?(?=\.[a-z0-9]+$)/gi,
        ''
      );
      return parsed.toString();
    } catch (_) {
      return u;
    }
  }

  function getColorSwatchHex(colorName) {
    const c = String(colorName || '').toLowerCase();
    if (c.includes('tortoise') || c.includes('havana') || c.includes('honey') || c.includes('caramel')) return '#6f4222';
    if (c.includes('olive') || c.includes('forest') || c.includes('green') || c.includes('moss') || c.includes('jade') || c.includes('emerald')) return '#2d5a3b';
    if (c.includes('navy') || c.includes('blue') || c.includes('teal') || c.includes('indigo') || c.includes('sapphire') || c.includes('cosmic')) return '#1d4ed8';
    if (c.includes('rose gold') || c.includes('blush') || c.includes('pink') || c.includes('berry')) return '#e11d48';
    if (c.includes('gold') || c.includes('amber') || c.includes('yellow') || c.includes('mustard') || c.includes('gld')) return '#d97706';
    if (c.includes('burgundy') || c.includes('wine') || c.includes('red') || c.includes('persian')) return '#991b1b';
    if (c.includes('silver') || c.includes('pastel') || c.includes('gunmetal')) return '#cbd5e1';
    if (c.includes('crystal') || c.includes('ivory') || c.includes('white') || c.includes('clear') || c.includes('transparent')) return '#f1f5f9';
    if (c.includes('grey') || c.includes('gray') || c.includes('smoke') || c.includes('gry')) return '#64748b';
    if (c.includes('brown') || c.includes('matte brown') || c.includes('brn')) return '#78350f';
    if (c.includes('black') || c.includes('blk')) return '#111111';
    return '#475569';
  }

  function toTitleCaseClean(str) {
    return String(str || '').trim().split(/\s+/).filter(Boolean).map(w => {
      if (/^(?:0?[A-Z]{1,4}\d+[A-Z0-9]*|[A-Z]{2,4}\s?\d+|\d{3}[A-Z]?|GEN|UV\d+|II|III|col\.\d+[A-Z]?)$/i.test(w)) {
        return /^col\./i.test(w) ? 'col.' + w.slice(4).toUpperCase() : w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(' ');
  }

  function formatMinimalTitle(p) {
    if (!p) return 'Eyewear Frame';
    let raw = String(p.title || 'Eyewear Frame').replace(/https?:\/\/\S+/g, '').trim();
    const brand = String(p.brand || '').trim();
    const modelCode = String(p.modelCode || '').trim().toUpperCase();
    const sku = String(p.sku || '').trim();
    const colorCode = String(p.colorCode || '').trim();

    raw = raw
      .replace(/\bfor\s+(?:Men|Women|Kids|Unisex|Gentlemen|Ladies)\b/gi, '')
      .replace(/\b(?:Sunglasses|Eyeglasses|Optical Frames|Eye Frames|Prescription Glasses|Authentics|Everyday Cool|Uv Protected|Titnted|Tinted|Lens|Clip-?on|Men|Women|Kids|Unisex|Edition|Frame)\b/gi, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/\b\d{6,}\b|\b\d{3,}[a-z]\d+\b/gi, '')
      .replace(/\s*-+\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (/rosvin/i.test(brand)) {
      const cleanName = raw.replace(/^rosvin\s+bugs\s*/i, '').trim();
      const codeM = sku.match(/(\d{3}[A-Z]?|C\d+[A-Z]?)\s*$/i);
      const suf = codeM ? ` - ${codeM[1].toUpperCase()}` : '';
      return `${toTitleCaseClean(cleanName || modelCode)}${suf}`;
    }

    if (/^opium$/i.test(brand)) {
      let clean = String(p.title || 'Opium Sunglass')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/^opium\s+x\s+aalim\s+hakim\b/i, 'Aalim Hakim')
        .replace(/^opium\s+/i, '')
        .replace(/(?:^|\s)-\s*eoss\b/gi, '')
        .replace(/\b(?:men|women|unisex)'s\b/gi, '')
        .replace(/\b(?:limited[- ]?edition|polarized|uv\s*protection|uv400|sunglasses|sunglass|men|women|unisex|for\s+men|for\s+women|for\s+unisex|and)\b/gi, '')
        .replace(/\s*&\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const codePart = [modelCode, colorCode].filter(Boolean).join(' ');
      const nice = clean ? toTitleCaseClean(clean) : '';
      if (nice && codePart) return `${nice} - ${codePart}`;
      return codePart || nice || 'Opium Sunglass';
    }

    if (/meta/i.test(brand)) {
      const clean = raw
        .replace(/ray-?ban\s*\|\s*meta|ray-?ban\s+meta|rayban\s+meta/gi, '')
        .replace(modelCode ? new RegExp('\\b' + modelCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi') : /$^/, '')
        .replace(/\b\d{4}[A-Z0-9]{2,}\b|\b\d{2}\b$/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      return clean ? `${toTitleCaseClean(clean)}${modelCode ? ' - ' + modelCode : ''}` : (modelCode || toTitleCaseClean(raw));
    }

    // Remove brand prefix cleanly
    if (brand) {
      const bVariants = [brand, brand.replace(/\s+/g, ''), 'PHILIPP PLEIN', 'PHILIP PLEIN', 'TOM FORD', 'TOMFORD', 'BALMAIN PARIS', 'BALMAIN', 'RAY-BAN', 'RAYBAN'];
      for (const bv of bVariants) {
        const bEsc = bv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        raw = raw.replace(new RegExp('^' + bEsc + '\\s*', 'i'), '').trim();
      }
    }

    // Handle fused opaque numeric SKU strings (e.g. 0AN615274154 -> strip when modelCode is 0AN6152)
    if (modelCode && raw.toUpperCase().includes(modelCode.replace(/\s+/g, ''))) {
      const compactMc = modelCode.replace(/\s+/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      raw = raw.replace(new RegExp(compactMc + '[A-Z0-9]+', 'gi'), '').replace(/\s+/g, ' ').trim();
    } else if (modelCode && raw.toUpperCase().includes(modelCode)) {
      const escMc = modelCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      raw = raw.replace(new RegExp('\\b' + escMc + '\\b', 'gi'), '').replace(/\s+/g, ' ').trim();
    }

    // Strip trailing pure frame measurement like 54, 57, 60 (keep color code like 090, 0700, 838087, col.627 G)
    raw = raw.replace(/\s+\b(?:4[0-9]|5[0-9]|6[0-5])\b\s*$/g, '').trim();

    if (/philip|plein|armani|tom\s*ford|tomford|police/i.test(brand)) {
      const sub = (colorCode || raw || '').replace(/\s+/g, ' ').trim();
      if (modelCode && sub && !sub.toUpperCase().includes(modelCode)) {
        return `${modelCode} - ${toTitleCaseClean(sub)}`;
      }
      return modelCode || toTitleCaseClean(sub || raw);
    }

    raw = raw.replace(/\s*-+\s*$/g, '').trim();
    const niceName = raw ? toTitleCaseClean(raw) : '';
    if (modelCode && niceName && !niceName.toUpperCase().includes(modelCode)) {
      return `${niceName} - ${modelCode}`.replace(/\s*-\s*-\s*/g, ' - ');
    }
    return niceName || modelCode || toTitleCaseClean(brand) || 'Eyewear';
  }

  function getWishlistSet() {
    try {
      return new Set((JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]')).map(String));
    } catch (_) {
      return new Set();
    }
  }

  function toggleWishlistItem(ev, productId) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    const idStr = String(productId);
    const set = getWishlistSet();
    const saved = !set.has(idStr);
    if (saved) set.add(idStr);
    else set.delete(idStr);
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(Array.from(set))); } catch (_) {}
    const btn = (ev && ev.currentTarget) || document.querySelector(`.gm-bookmark-btn[data-wishlist-id="${idStr}"]`);
    if (btn) {
      btn.classList.toggle('is-saved', saved);
      const path = btn.querySelector('path');
      if (path) path.setAttribute('fill', saved ? 'currentColor' : 'none');
    }
  }

  function registerCatalog(products, extraVariants) {
    variantLookupById = new Map();
    pdpReachableIdSet = new Set();
    siblingsByModelKey = new Map();
    const list = Array.isArray(products) ? products : [];
    const extras = Array.isArray(extraVariants) ? extraVariants : [];

    list.forEach(p => {
      pdpReachableIdSet.add(String(p.id));
      variantLookupById.set(String(p.id), p);
      const mc = String(p.modelCode || '').trim().toUpperCase();
      if (mc) {
        const key = `${String(p.brand || '').toUpperCase()}::${mc}`;
        if (!siblingsByModelKey.has(key)) siblingsByModelKey.set(key, []);
        siblingsByModelKey.get(key).push(p);
      }
      if (Array.isArray(p.variants)) {
        p.variants.forEach(v => {
          if (v && v.id !== undefined && !variantLookupById.has(String(v.id))) {
            variantLookupById.set(String(v.id), { ...p, ...v });
          }
        });
      }
    });
    extras.forEach(v => {
      if (v && v.id !== undefined) {
        pdpReachableIdSet.add(String(v.id));
        variantLookupById.set(String(v.id), v);
      }
    });
  }

  function getActiveCardVariant(baseProd) {
    const chosenId = activeVariantByCardId.get(String(baseProd.id));
    if (chosenId !== undefined) {
      const hit = variantLookupById.get(String(chosenId));
      if (hit) return hit;
    }
    return baseProd;
  }

  function getSwatchesForProduct(baseProd) {
    if (Array.isArray(baseProd.variants) && baseProd.variants.length > 1) {
      return baseProd.variants.map(v => variantLookupById.get(String(v.id)) || { ...baseProd, ...v });
    }
    const mc = String(baseProd.modelCode || '').trim().toUpperCase();
    if (mc) {
      const sibs = siblingsByModelKey.get(`${String(baseProd.brand || '').toUpperCase()}::${mc}`) || [];
      if (sibs.length > 1) return sibs;
    }
    return [];
  }

  function getOpiumFrameNorm(p, imgUrl) {
    if (!p || !/^opium$/i.test(String(p.brand || '').trim())) {
      return { isOpium: false, fixed: false, scale: 1, tx: '0%', ty: '0%' };
    }
    const u = String(imgUrl || '');
    if (u.includes('assets/opium/')) {
      return { isOpium: true, fixed: true, scale: 1, tx: '0%', ty: '0%' };
    }
    const sku = String(p.sku || '').toUpperCase();
    const mc = String(p.modelCode || '').toUpperCase();
    if (sku.startsWith('OP-10401-C03')) return { isOpium: true, fixed: true, scale: 1.43, tx: '0%', ty: '0%' };
    if (sku.startsWith('OP-10401-C04')) return { isOpium: true, fixed: true, scale: 1.39, tx: '0%', ty: '0%' };
    if (sku.startsWith('OP-10502-C04')) return { isOpium: true, fixed: true, scale: 1.42, tx: '0.1%', ty: '0.3%' };
    if (sku.startsWith('OP-10502-C03')) {
      if (u.includes('OP-10502-C03-56-1')) return { isOpium: true, fixed: true, scale: 1.47, tx: '0.1%', ty: '0.3%' };
      return { isOpium: true, fixed: true, scale: 1.42, tx: '0.2%', ty: '0.1%' };
    }
    if (sku.startsWith('OP-10311-C03')) {
      if (u.includes('OP-10311-C03-49-2')) return { isOpium: true, fixed: true, scale: 1.62, tx: '0.3%', ty: '2.8%', clip: 'inset(0 22.3% 0 21.875%)' };
      return { isOpium: true, fixed: true, scale: 1.56, tx: '1.7%', ty: '-2.8%' };
    }
    if (sku.startsWith('OP-10248-C01')) return { isOpium: true, fixed: true, scale: 1.65, tx: '-0.7%', ty: '-1.1%' };
    if (sku.startsWith('OP-10185-C02')) {
      if (u.includes('OP-10185-C02-53-1')) return { isOpium: true, fixed: true, scale: 1.51, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.49, tx: '0%', ty: '0%' };
    }
    if (sku.startsWith('OP-10185-C03')) {
      if (u.includes('OP-10185-C03-53-1')) return { isOpium: true, fixed: true, scale: 1.53, tx: '0.2%', ty: '0.4%' };
      return { isOpium: true, fixed: true, scale: 1.49, tx: '0.2%', ty: '1.2%' };
    }
    if (sku.startsWith('OP-1874-C03')) {
      if (u.includes('OP-1874-C03-52-1')) return { isOpium: true, fixed: true, scale: 1.88, tx: '0.1%', ty: '-1.2%' };
      return { isOpium: true, fixed: true, scale: 1.73, tx: '0.1%', ty: '-0.1%' };
    }
    if (sku.startsWith('OP-10190-C04')) {
      if (u.includes('OP-10190-C04-57-1')) return { isOpium: true, fixed: true, scale: 1.51, tx: '0.3%', ty: '0.5%' };
      return { isOpium: true, fixed: true, scale: 1.48, tx: '-0.1%', ty: '0.2%' };
    }
    if (sku.startsWith('OP-10417-C01')) {
      if (u.includes('OP-10417-C01-53-1')) return { isOpium: true, fixed: true, scale: 1.54, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.49, tx: '0%', ty: '0%' };
    }
    if (sku.startsWith('OP-10417-C02')) {
      if (u.includes('OP-10417-C02-53-1')) return { isOpium: true, fixed: true, scale: 1.50, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.46, tx: '0%', ty: '0%' };
    }
    if (sku.startsWith('OP-10424-C02')) {
      if (u.includes('OP-10424-C02-54-1')) return { isOpium: true, fixed: true, scale: 1.40, tx: '0%', ty: '2.5%' };
      return { isOpium: true, fixed: true, scale: 1.45, tx: '-0.5%', ty: '0%' };
    }
    if (sku.startsWith('OP-10081-C04')) {
      if (u.includes('OP-10081-C04-1')) return { isOpium: true, fixed: true, scale: 1.64, tx: '0%', ty: '0.1%' };
      return { isOpium: true, fixed: true, scale: 1.68, tx: '0.1%', ty: '0%' };
    }
    if (sku.startsWith('OP-10139-C03')) {
      if (u.includes('OP-10139-C03-49-1')) return { isOpium: true, fixed: true, scale: 1.67, tx: '0.1%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.53, tx: '0.6%', ty: '1.0%' };
    }
    if (sku.startsWith('OP-10228-C02')) {
      if (u.includes('OP-10228-C02-55-1')) return { isOpium: true, fixed: true, scale: 1.60, tx: '0%', ty: '1.4%' };
      return { isOpium: true, fixed: true, scale: 1.56, tx: '0.7%', ty: '0.1%' };
    }
    if (sku.startsWith('OP-10170-C03')) {
      if (u.includes('OP-10170-C03-59-1')) return { isOpium: true, fixed: true, scale: 1.51, tx: '0.1%', ty: '0.4%' };
      return { isOpium: true, fixed: true, scale: 1.53, tx: '0%', ty: '0.4%' };
    }
    if (sku.startsWith('OP-10170-C01')) {
      if (u.includes('OP-10170-C01-59-1')) return { isOpium: true, fixed: true, scale: 1.47, tx: '0.2%', ty: '0.1%' };
      return { isOpium: true, fixed: true, scale: 1.43, tx: '0.7%', ty: '1.7%' };
    }
    if (sku.startsWith('OP-1950-C01')) {
      if (u.includes('OP-1950-C01-1')) return { isOpium: true, fixed: true, scale: 1.67, tx: '-0.1%', ty: '-0.1%' };
      return { isOpium: true, fixed: true, scale: 1.55, tx: '0.1%', ty: '0%' };
    }
    if (sku.startsWith('OP-10076-C01')) {
      if (u.includes('OP-10076-C01-1')) return { isOpium: true, fixed: true, scale: 1.78, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.74, tx: '0%', ty: '0%' };
    }
    if (sku.startsWith('OP-10076-C02')) {
      if (u.includes('OP-10076-C02-1')) return { isOpium: true, fixed: true, scale: 1.70, tx: '0.1%', ty: '0.1%' };
      return { isOpium: true, fixed: true, scale: 1.68, tx: '0.1%', ty: '0.1%' };
    }
    if (sku.startsWith('OP-10477-C02')) {
      if (u.includes('OP-10477-C02-56-1')) return { isOpium: true, fixed: true, scale: 1.43, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.50, tx: '-0.2%', ty: '0%' };
    }
    if (sku.startsWith('OP-10102-C04')) {
      if (u.includes('OP-10102-C04-1')) return { isOpium: true, fixed: true, scale: 1.67, tx: '0.1%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.72, tx: '0.1%', ty: '0.1%' };
    }
    if (sku.startsWith('OP-10273-C06')) {
      if (u.includes('OP-10273-C06-2')) return { isOpium: true, fixed: true, scale: 1.68, tx: '1.1%', ty: '-2.8%' };
      return { isOpium: true, fixed: true, scale: 1.64, tx: '1.4%', ty: '-0.8%' };
    }
    if (sku.startsWith('OP-10273-C07')) {
      if (u.includes('OP-10273-C07-2')) return { isOpium: true, fixed: true, scale: 1.76, tx: '0.4%', ty: '-1.2%' };
      return { isOpium: true, fixed: true, scale: 1.78, tx: '4.5%', ty: '1.4%' };
    }
    if (sku.startsWith('OP-10018-C03')) {
      if (u.includes('OP-10018-C03-1')) return { isOpium: true, fixed: true, scale: 1.67, tx: '0%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.66, tx: '0.4%', ty: '0%' };
    }
    if (sku.startsWith('OP-1953-C02')) {
      if (u.includes('OP-1953-C02-1')) return { isOpium: true, fixed: true, scale: 1.87, tx: '0%', ty: '-0.1%' };
      return { isOpium: true, fixed: true, scale: 1.83, tx: '0%', ty: '0%' };
    }
    if (sku.startsWith('OP-1971-C04')) {
      if (u.includes('OP-1971-C04-1')) return { isOpium: true, fixed: true, scale: 1.51, tx: '-0.1%', ty: '0%' };
      return { isOpium: true, fixed: true, scale: 1.47, tx: '0%', ty: '0%' };
    }
    if (mc === 'OP-10247') return { isOpium: true, fixed: true, scale: 1.66, tx: '-0.7%', ty: '-1.2%' };
    if (mc === 'OP-10313') return { isOpium: true, fixed: true, scale: 1.40, tx: '0%', ty: '0%' };
    return { isOpium: true, fixed: false, scale: 1, tx: '0%', ty: '0%' };
  }

  function normalizeLoadedImg(imgEl) {
    if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;
    if (imgEl.dataset && imgEl.dataset.normFixed === '1') return;
    const natAR = imgEl.naturalWidth / imgEl.naturalHeight;
    let scale = 1;
    if (natAR <= 0.78) scale = 1.44;
    else if (natAR <= 0.90) scale = 1.40;
    else if (natAR >= 1.45) scale = 0.85;
    imgEl.style.setProperty('--frame-scale', String(scale));
    imgEl.style.setProperty('--frame-tx', '0%');
    imgEl.style.setProperty('--frame-ty', '0%');
  }

  function applyOpiumNormAttrs(imgEl, p, imgUrl) {
    if (!imgEl) return;
    const norm = getOpiumFrameNorm(p, imgUrl);
    if (!norm.isOpium) return;
    imgEl.dataset.normFixed = norm.fixed ? '1' : '0';
    imgEl.style.setProperty('--frame-scale', String(norm.scale));
    imgEl.style.setProperty('--frame-tx', norm.tx);
    imgEl.style.setProperty('--frame-ty', norm.ty);
    imgEl.style.clipPath = norm.clip || '';
    if (!norm.fixed && imgEl.complete && imgEl.naturalWidth) {
      normalizeLoadedImg(imgEl);
    }
  }

  function renderGridCards(gridEl, productsList, opts) {
    if (!gridEl) return [];
    const list = Array.isArray(productsList) ? productsList : [];
    const eagerCount = (opts && typeof opts.eagerCount === 'number') ? opts.eagerCount : 8;
    const wishlist = getWishlistSet();
    const activeStates = [];

    gridEl.innerHTML = list.map((baseProd, idx) => {
      const p = getActiveCardVariant(baseProd);
      activeStates.push(p);

      const rawMain = p.mainImage || (p.images && p.images[0]) || '';
      const rawAlt = p.hoverImage || (p.images && p.images[1]) || '';
      const mainImg = formatHighResUrl(rawMain);
      const altImg = formatHighResUrl(rawAlt);
      const hasAlt = Boolean(altImg && altImg !== mainImg);
      const mainFb = (p.cachedMainImage && p.cachedMainImage !== mainImg) ? p.cachedMainImage : 'eyewear-product.jpg';
      const displayTitle = formatMinimalTitle(p);
      const priceLabel = p.formattedPrice || ('₹' + (p.price || 0).toLocaleString('en-IN'));
      const availHtml = root.ShopifyStorefront ? root.ShopifyStorefront.renderMinimalAvailabilityHtml(p) : '';
      const isSaved = wishlist.has(String(p.id));
      const swatches = getSwatchesForProduct(baseProd);
      const baseIdArg = JSON.stringify(baseProd.id);
      const activeIdArg = JSON.stringify(p.id);
      const loadMode = idx < eagerCount ? 'eager' : 'lazy';
      const decodeMode = idx < eagerCount ? 'sync' : 'async';
      const normMain = getOpiumFrameNorm(p, mainImg);
      const normAlt = getOpiumFrameNorm(p, hasAlt ? altImg : mainImg);
      const stageExtraCls = normMain.isOpium ? 'is-opium-stage' : '';
      const mainStyleAttr = normMain.isOpium ? `style="--frame-scale:${normMain.scale};--frame-tx:${normMain.tx};--frame-ty:${normMain.ty};${normMain.clip ? 'clip-path:' + normMain.clip + ';' : ''}"` : '';
      const altStyleAttr = normAlt.isOpium ? `--frame-scale:${normAlt.scale};--frame-tx:${normAlt.tx};--frame-ty:${normAlt.ty};${normAlt.clip ? 'clip-path:' + normAlt.clip + ';' : ''}` : '';
      const mainOnLoad = normMain.isOpium ? 'onload="EyecareGallery.normalizeLoadedImg(this)"' : '';
      const altOnLoad = normAlt.isOpium ? 'onload="EyecareGallery.normalizeLoadedImg(this)"' : '';

      return `
        <article class="gm-card product-card group" id="gm-card-${baseProd.id}" data-base-id="${baseProd.id}">
          <a href="product.html?id=${p.id}" id="gm-link-stage-${baseProd.id}" class="gm-photo-stage ${stageExtraCls} cursor-pointer block" title="${displayTitle}">
            <img
              src="${mainImg}"
              alt="${displayTitle}"
              class="img-main ${hasAlt ? 'has-alt' : 'no-alt'}"
              ${normMain.isOpium ? `data-norm-fixed="${normMain.fixed ? '1' : '0'}"` : ''}
              ${mainStyleAttr}
              ${mainOnLoad}
              loading="${loadMode}"
              decoding="${decodeMode}"
              onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${mainFb}';}else if(this.dataset.fb==='1'&&this.src!=='${mainFb}'.replace(/'/g,'')&&'${mainFb}'!=='eyewear-product.jpg'){this.dataset.fb='2';this.src='eyewear-product.jpg';}"
            />
            <img
              src="${hasAlt ? altImg : mainImg}"
              alt="${displayTitle} Alternate Perspective"
              class="img-alt"
              ${normAlt.isOpium ? `data-norm-fixed="${normAlt.fixed ? '1' : '0'}"` : ''}
              style="${altStyleAttr}${hasAlt ? '' : 'display:none;'}"
              ${altOnLoad}
              loading="lazy"
              decoding="async"
              onerror="this.style.display='none'; const pm = this.previousElementSibling; if(pm){ pm.classList.remove('has-alt'); pm.classList.add('no-alt'); }"
            />
          </a>

          <div class="pt-1 pb-2 flex flex-col">
            <div class="gm-rule"></div>

            <div class="flex items-start justify-between gap-2">
              <h3 class="gm-title truncate flex-1 min-w-0">
                <a href="product.html?id=${p.id}" id="gm-link-title-${baseProd.id}" title="${displayTitle}">${displayTitle}</a>
              </h3>
              <button
                type="button"
                data-wishlist-id="${p.id}"
                onclick="EyecareGallery.toggleWishlistItem(event, ${activeIdArg})"
                class="gm-bookmark-btn ${isSaved ? 'is-saved' : ''}"
                aria-label="Save frame"
                title="Save to Wishlist"
              >
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-4-7 4V5z" />
                </svg>
              </button>
            </div>

            <div class="mt-0.5 flex flex-col">
              <span id="gm-price-${baseProd.id}" class="gm-card-price gm-price">${priceLabel}</span>
              <div class="card-stock-badge" id="gm-status-${baseProd.id}" data-product-id="${p.id}" data-minimal-status="1">
                ${availHtml}
              </div>
            </div>

            ${swatches.length > 1 ? `
              <div class="mt-2.5 flex flex-wrap items-center gap-1.5" title="${swatches.length} colorways">
                ${swatches.slice(0, 10).map(v => {
                  const colorStr = v.primaryColor || v.color || v.colorCode || v.altColor || 'Classic';
                  const isActive = String(v.id) === String(p.id);
                  return `
                    <button
                      type="button"
                      class="gm-swatch ${isActive ? 'active' : ''}"
                      data-variant-id="${v.id}"
                      style="background-color: ${getColorSwatchHex(colorStr)};"
                      title="${colorStr}"
                      onclick="EyecareGallery.selectCardVariant(event, ${baseIdArg}, ${JSON.stringify(v.id)})"
                    ></button>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        </article>
      `;
    }).join('');

    if (root.ShopifyStorefront) {
      root.ShopifyStorefront.syncVisibleCards(activeStates);
    }
    return activeStates;
  }

  function selectCardVariant(ev, baseId, variantId) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    const nextVar = variantLookupById.get(String(variantId));
    if (!nextVar) return;

    activeVariantByCardId.set(String(baseId), nextVar.id);
    const card = document.getElementById(`gm-card-${baseId}`);
    if (!card) return;

    const mainImg = card.querySelector('.img-main');
    const altImg = card.querySelector('.img-alt');
    const primarySrc = formatHighResUrl(nextVar.mainImage || (nextVar.images && nextVar.images[0]) || '');
    const altSrc = formatHighResUrl(nextVar.hoverImage || (nextVar.images && nextVar.images[1]) || '');
    const hasAlt = Boolean(altSrc && altSrc !== primarySrc);

    if (mainImg) {
      mainImg.dataset.fb = '';
      applyOpiumNormAttrs(mainImg, nextVar, primarySrc);
      mainImg.src = primarySrc;
      mainImg.classList.toggle('has-alt', hasAlt);
      mainImg.classList.toggle('no-alt', !hasAlt);
    }
    if (altImg) {
      if (hasAlt) {
        applyOpiumNormAttrs(altImg, nextVar, altSrc);
        altImg.src = altSrc;
        altImg.style.display = '';
      } else {
        altImg.style.display = 'none';
      }
    }

    const stageLink = document.getElementById(`gm-link-stage-${baseId}`);
    const titleLink = document.getElementById(`gm-link-title-${baseId}`);
    const priceEl = document.getElementById(`gm-price-${baseId}`);
    const statusEl = document.getElementById(`gm-status-${baseId}`);
    const titleText = formatMinimalTitle(nextVar);

    const pdpId = pdpReachableIdSet.has(String(nextVar.id)) ? nextVar.id : baseId;
    if (stageLink) {
      stageLink.href = `product.html?id=${pdpId}`;
      stageLink.title = titleText;
    }
    if (titleLink) {
      titleLink.href = `product.html?id=${pdpId}`;
      titleLink.textContent = titleText;
      titleLink.title = titleText;
    }
    if (priceEl) {
      priceEl.textContent = nextVar.formattedPrice || ('₹' + (nextVar.price || 0).toLocaleString('en-IN'));
    }

    card.querySelectorAll('.gm-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.variantId === String(nextVar.id));
    });

    if (statusEl && root.ShopifyStorefront) {
      statusEl.setAttribute('data-product-id', String(nextVar.id));
      statusEl.innerHTML = root.ShopifyStorefront.renderMinimalAvailabilityHtml(nextVar);
      root.ShopifyStorefront.syncVisibleCards([nextVar]);
    }
  }

  function toggleFilterPanel(forceState) {
    const panel = document.getElementById('gmFilterPanel');
    const btn = document.getElementById('gmFilterToggleBtn');
    const chev = document.getElementById('productsChevronIcon');
    if (!panel) return;
    const shouldOpen = typeof forceState === 'boolean' ? forceState : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !shouldOpen);
    if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    if (chev) chev.classList.toggle('rotate-180', shouldOpen);
  }

  function setGridLayout(gridId, switcherId, mode) {
    localStorage.setItem('preferredGridCols', mode);
    const grid = document.getElementById(gridId);
    if (grid) {
      grid.classList.remove('grid-view-1', 'grid-view-2', 'grid-view-4', 'grid-view-6');
      grid.classList.add(`grid-view-${mode}`);
    }
    if (switcherId) {
      document.querySelectorAll(`#${switcherId} .grid-layout-btn`).forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(`gridBtn${mode}`);
      if (activeBtn) activeBtn.classList.add('active');
    }
  }

  function getCart() {
    try { return JSON.parse(localStorage.getItem('luxury_cart') || '[]'); } catch (_) { return []; }
  }

  function removeFromCart(productId) {
    const next = getCart().filter(i => String(i.id) !== String(productId));
    try { localStorage.setItem('luxury_cart', JSON.stringify(next)); } catch (_) {}
    updateCartUI();
  }

  function updateCartUI() {
    const bag = getCart();
    const totalQty = bag.reduce((s, item) => s + (item.qty || item.quantity || 1), 0);
    const totalAmount = bag.reduce((s, item) => s + ((item.price || 0) * (item.qty || item.quantity || 1)), 0);

    ['headerCartCount', 'cartCountBadge'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = totalQty;
    });
    const drawerCount = document.getElementById('drawerBagCount');
    if (drawerCount) drawerCount.textContent = `(${totalQty})`;
    ['drawerBagTotal', 'cartTotalPrice'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '₹' + totalAmount.toLocaleString('en-IN');
    });
    ['drawerBagList', 'cartItemsContainer'].forEach(id => {
      const listEl = document.getElementById(id);
      if (!listEl) return;
      if (!bag.length) {
        listEl.innerHTML = `<p class="text-xs text-slate-400 text-center py-16">Your shopping bag is currently empty.</p>`;
      } else {
        listEl.innerHTML = bag.map(item => `
          <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <img src="${item.image || item.mainImage || ''}" alt="" class="w-12 h-12 object-contain bg-white rounded-lg p-1 border border-slate-100" />
            <div class="flex-grow min-w-0">
              <h5 class="text-xs font-bold text-slate-900 truncate">${item.title}</h5>
              <span class="text-[10px] text-slate-500 font-mono">${item.formattedPrice} × ${item.qty || item.quantity || 1}</span>
            </div>
            <button onclick="EyecareGallery.removeFromCart(${JSON.stringify(item.id)})" class="text-slate-400 hover:text-red-500 p-1">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        `).join('');
      }
    });
  }

  function toggleCart(forceOpen) {
    const drawer = document.getElementById('cartDrawer');
    const backdrop = document.getElementById('cartBackdrop');
    if (!drawer || !backdrop) return;
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : drawer.classList.contains('translate-x-full');
    drawer.classList.toggle('translate-x-full', !shouldOpen);
    backdrop.classList.toggle('hidden', !shouldOpen);
  }

  root.EyecareGallery = {
    formatHighResUrl,
    getColorSwatchHex,
    formatMinimalTitle,
    getWishlistSet,
    toggleWishlistItem,
    registerCatalog,
    getActiveCardVariant,
    getSwatchesForProduct,
    renderGridCards,
    selectCardVariant,
    normalizeLoadedImg,
    getOpiumFrameNorm,
    toggleFilterPanel,
    setGridLayout,
    updateCartUI,
    removeFromCart,
    toggleCart
  };
  root.updateCartUI = updateCartUI;
  root.toggleCart = toggleCart;
  root.removeFromCart = removeFromCart;
  root.toggleGmFilterPanel = toggleFilterPanel;
})(typeof window !== 'undefined' ? window : globalThis);
