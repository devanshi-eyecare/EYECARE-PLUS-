const fs = require('fs');
const path = require('path');

function parseCSV(text) {
  const rows = [];
  let row = [];
  let val = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') {
        val += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        val += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(val);
        val = '';
      } else if (c === '\r' && next === '\n') {
        row.push(val);
        rows.push(row);
        row = [];
        val = '';
        i++;
      } else if (c === '\n' || c === '\r') {
        row.push(val);
        rows.push(row);
        row = [];
        val = '';
      } else {
        val += c;
      }
    }
  }
  if (val.length > 0 || row.length > 0) {
    row.push(val);
    rows.push(row);
  }
  return rows;
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/**
 * Strips Shopify CDN resolution limiters (?width=, &width=, _small, _medium, _large, _grande, _NxN, format=webp)
 * so every image URL resolves to its maximum native resolution (up to 4K).
 */
function toMaxResImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let clean = url.trim();
  if (!clean) return '';
  if (clean.startsWith('//')) clean = 'https:' + clean;
  try {
    const parsed = new URL(clean);
    parsed.searchParams.delete('width');
    parsed.searchParams.delete('w');
    parsed.searchParams.delete('height');
    parsed.searchParams.delete('h');
    parsed.searchParams.delete('format');
    parsed.pathname = parsed.pathname
      .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
      .replace(/_(small|medium|compact|large|grande|pico|thumb|thumbnail)(\.[a-z0-9]+)$/i, '$2');
    return parsed.toString();
  } catch (_) {
    clean = clean
      .replace(/([?&])(width|w|height|h)=[0-9]+/gi, '$1')
      .replace(/([?&])format=[a-z0-9]+/gi, '$1')
      .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
      .replace(/_(small|medium|compact|large|grande|pico|thumb|thumbnail)(\.[a-z0-9]+)$/i, '$2')
      .replace(/\?&+/g, '?')
      .replace(/&&+/g, '&')
      .replace(/[?&]+$/g, '');
    return clean;
  }
}

function parsePrice(rawPrice) {
  const withoutCommas = String(rawPrice || '').replace(/,/g, '');
  const match = withoutCommas.match(/(\d+(?:\.\d+)?)/);
  const num = Math.round(match ? parseFloat(match[1]) : 0);
  return {
    price: num,
    formattedPrice: '₹' + num.toLocaleString('en-IN'),
    csvPrice: num.toFixed(2)
  };
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractModelInfo(title, handleUrl) {
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  const modelMatch = cleanTitle.match(/\b(0?RW\d{4}V?)\b/i);
  const modelCode = modelMatch ? modelMatch[1].toUpperCase().replace(/^0RW/, 'RW') : 'RW-META';

  const sizeMatch = cleanTitle.match(/\b(48|49|50|51|52|53|54|55)\b/);
  const lensWidth = sizeMatch ? sizeMatch[1] : '50';

  const colorMatch = cleanTitle.match(/\b([0-9A-Z]{4,6}(?:\/[0-9A-Z]{1,3})?)\s+(?:48|49|50|51|52|53|54|55)\s+(?:SUNGLASSES|FRAME)\b/i);
  const colorCode = colorMatch ? colorMatch[1].replace(/\//g, '').toUpperCase() : '';

  const isOptical = /\bFRAME\b|\bOPTICS\b|\bBLAYZER\b|\bSCRIBER\b/i.test(cleanTitle);
  const genMatch = cleanTitle.match(/\bGEN\s*(2|3)\b/i);
  const generation = genMatch ? `Gen ${genMatch[1]}` : 'Gen 2';

  let silhouette = 'Wayfarer';
  if (/AVIATOR/i.test(cleanTitle)) silhouette = 'Aviator';
  else if (/ZENA/i.test(cleanTitle)) silhouette = 'Zena';
  else if (/SKYLER/i.test(cleanTitle)) silhouette = 'Skyler';
  else if (/BLAYZER/i.test(cleanTitle)) silhouette = 'Blayzer Optics';
  else if (/SCRIBER/i.test(cleanTitle)) silhouette = 'Scriber Optics';

  const handleSlug = String(handleUrl || '').split('/products/')[1]?.split('?')[0] || slugify(cleanTitle);
  const skuParts = [modelCode, colorCode, lensWidth].filter(Boolean);
  const sku = skuParts.join('-');

  const groupKey = `${modelCode}-${silhouette.replace(/\s+/g, '').toUpperCase()}-${lensWidth}`;

  return {
    cleanTitle,
    modelCode,
    colorCode,
    lensWidth,
    isOptical,
    generation,
    silhouette,
    handleSlug,
    sku,
    groupKey
  };
}

function buildBadges(b1Raw, b2Raw) {
  const list = [];
  const seen = new Set();
  [b1Raw, b2Raw].forEach(raw => {
    String(raw || '')
      .split('|')
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(token => {
        const key = token.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(token);
        }
      });
  });
  return list;
}

function buildEyeCareDescription(info, rowObj, badges, rkCacheEntry) {
  const pc = String(rowObj.primary_color || '').trim();
  const isTransition = badges.some(b => /photochromatic|transition/i.test(b)) || /transition/i.test(pc);
  const isPolarized = badges.some(b => /polarized/i.test(b));
  const isBlueLight = badges.some(b => /blue light/i.test(b)) || info.isOptical;

  let rawSnippet = String(rowObj.Description || '').trim();
  if (rkCacheEntry && rkCacheEntry.body_html) {
    const plain = String(rkCacheEntry.body_html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain.length > 40) rawSnippet = plain;
  }
  rawSnippet = rawSnippet
    .replace(/r\.?\s*kumar(\s*opticians)?/gi, 'EYE CARE')
    .replace(/eyecareluxury(\.com)?/gi, 'EYE CARE')
    .trim();

  const colorText = pc ? `Finished in ${pc}, this` : 'This';
  const genText = `Ray-Ban | Meta ${info.generation} (${info.modelCode})`;

  let lensSentence = '';
  if (isTransition) {
    lensSentence = 'Equipped with adaptive Photochromic Transitions lenses that stay crystal clear indoors and seamlessly darken outdoors under sunlight.';
  } else if (isPolarized) {
    lensSentence = 'Fitted with high-clarity polarized sun lenses engineered to cut harsh reflective glare while preserving true optical contrast.';
  } else if (isBlueLight || info.isOptical) {
    lensSentence = 'Supplied with factory Blue Light Filter demo optics ready for precision prescription lens customization at the EYE CARE optical lab.';
  } else {
    lensSentence = 'Crafted with high-definition Ray-Ban optical lenses providing full UV400 protection and sharp visual fidelity.';
  }

  let baseDesc = '';
  if (rawSnippet && !rawSnippet.endsWith('...') && rawSnippet.length >= 90) {
    baseDesc = rawSnippet;
  } else {
    baseDesc = `The ${genText} ${info.silhouette} smart ${info.isOptical ? 'optical frame' : 'sunglasses'} fuses iconic Ray-Ban design with hands-free Meta AI intelligence, a 12MP ultra-wide camera, and discreet open-ear spatial audio. ${colorText} edition offers a ${info.lensWidth}mm lens fit engineered for all-day wearable balance. ${lensSentence}`;
  }

  if (!/eye\s*care/i.test(baseDesc)) {
    baseDesc += ' Authenticated, inspected, and curated exclusively by EYE CARE.';
  }
  return baseDesc;
}

function getStockFlags(stockRaw) {
  const norm = String(stockRaw || '').trim().toLowerCase();
  const inStock = norm === 'in stock' || norm === 'instock';
  return {
    inStock,
    isInquire: !inStock,
    stockStatus: inStock ? 'In stock' : 'Inquire Now',
    availableForSale: inStock,
    quantityAvailable: inStock ? 10 : 0
  };
}

function inferMaterial(silhouette, isOptical) {
  if (/aviator/i.test(silhouette)) return 'Titanium & Bio-Injected Nylon';
  return isOptical ? 'Injected Nylon & Optical Acetate' : 'Injected Nylon & Precision Metal Hinges';
}

function main() {
  const csvPath = path.join(process.cwd(), 'meta ai.csv');
  if (!fs.existsSync(csvPath)) {
    throw new Error('meta ai.csv not found in project root');
  }
  const rows = parseCSV(fs.readFileSync(csvPath, 'utf8'));
  const hdr = rows[0].map(h => h.trim());
  const dataRows = rows.slice(1).filter(r => r.some(cell => String(cell || '').trim() !== ''));

  let rkCache = {};
  const rkCachePath = path.join(process.cwd(), 'meta-ai-rk-cache.json');
  if (fs.existsSync(rkCachePath)) {
    try {
      rkCache = JSON.parse(fs.readFileSync(rkCachePath, 'utf8'));
    } catch (_) {}
  }

  const aiProducts = dataRows.map((r, idx) => {
    const obj = {};
    hdr.forEach((h, j) => {
      obj[h] = (r[j] || '').trim();
    });

    const info = extractModelInfo(obj.Title, obj['image 1']);
    const rkEntry = rkCache[info.handleSlug] || null;
    const priceInfo = parsePrice(obj.Price);
    const stockInfo = getStockFlags(obj.Stock);
    const badges = buildBadges(obj['badge-1'], obj['badge-2']);
    const description = buildEyeCareDescription(info, obj, badges, rkEntry);

    const imgCandidates = [];
    const seenImg = new Set();
    const pushImg = (raw) => {
      const full = toMaxResImageUrl(raw);
      if (!full) return;
      if (/\/products\//i.test(full) && !/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(full)) return;
      if (!seenImg.has(full)) {
        seenImg.add(full);
        imgCandidates.push(full);
      }
    };

    pushImg(obj['image 2']);
    pushImg(obj['image 3']);
    if (rkEntry && Array.isArray(rkEntry.images)) {
      rkEntry.images.forEach(im => pushImg(im && im.src));
    }

    const swatches = [1, 2, 3, 4, 5]
      .map(n => obj[`swatch color option ${n}`])
      .filter(Boolean);
    const uniqueSwatches = [...new Set([obj.primary_color, ...swatches].filter(Boolean))];
    const primaryColor = obj.primary_color || uniqueSwatches[0] || `${info.colorCode || 'Classic'} Edition`;

    const isPhotochromatic = badges.some(b => /photochromatic/i.test(b));
    const isPolarized = badges.some(b => /polarized/i.test(b));
    const isBlueLight = badges.some(b => /blue light/i.test(b));
    const lensTech = isPhotochromatic
      ? 'Transitions Photochromic Lenses'
      : isPolarized
        ? 'Polarized Sun Optics'
        : isBlueLight
          ? 'Blue Light Filter Prescription-Ready Optics'
          : 'Ray-Ban Optical UV400 Shield';

    const bridgeWidth = info.silhouette === 'Aviator' ? '14' : info.silhouette === 'Zena' ? '21' : '22';
    const templeLength = '150';

    const baseTags = ['AI Glasses', 'Ray-Ban Meta', info.generation, info.silhouette, ...badges];
    if (stockInfo.isInquire) baseTags.push('inquire-now');
    const uniqueTags = [...new Set(baseTags.filter(Boolean))];

    return {
      id: 9001 + idx,
      shopifyHandle: info.handleSlug,
      sku: info.sku,
      title: info.cleanTitle,
      brand: 'Ray-Ban | Meta',
      brandSlug: 'ai-glasses',
      category: 'AI Glasses',
      subCategory: 'Ray-Ban Meta',
      subCategorySlug: 'ray-ban-meta',
      productType: info.isOptical ? 'Optical Frames' : 'Sunglasses',
      price: priceInfo.price,
      formattedPrice: priceInfo.formattedPrice,
      csvPrice: priceInfo.csvPrice,
      inStock: stockInfo.inStock,
      isInquire: stockInfo.isInquire,
      stockStatus: stockInfo.stockStatus,
      availableForSale: stockInfo.availableForSale,
      quantityAvailable: stockInfo.quantityAvailable,
      hasInquireTag: stockInfo.isInquire,
      tags: uniqueTags,
      modelCode: info.modelCode,
      colorCode: info.colorCode,
      groupKey: info.groupKey,
      optionType: obj.option_type || 'Color',
      color: primaryColor,
      primaryColor,
      colorVariant: primaryColor,
      swatchOptions: uniqueSwatches,
      badge1: badges[0] || '',
      badge2: badges[1] || '',
      badges,
      isNew: false,
      isPhotochromatic,
      isPolarized,
      isBlueLight,
      mainImage: imgCandidates[0] || '',
      hoverImage: imgCandidates[1] || imgCandidates[0] || '',
      cachedMainImage: imgCandidates[0] || '',
      cachedHoverImage: imgCandidates[1] || imgCandidates[0] || '',
      images: imgCandidates,
      allImages: imgCandidates,
      handle: obj['image 1'],
      description,
      gender: 'Unisex',
      specs: {
        material: inferMaterial(info.silhouette, info.isOptical),
        lensTech,
        shape: `${info.silhouette} (${info.generation})`,
        sizing: `${info.lensWidth}-${bridgeWidth}-${templeLength} mm`,
        weight: '48g (Ultra-Light Smart Chassis)',
        origin: 'Ray-Ban × Meta Atelier'
      }
    };
  });

  // Group siblings for interactive Color Variant switching on product.html
  const groupMap = new Map();
  aiProducts.forEach(p => {
    if (!groupMap.has(p.groupKey)) groupMap.set(p.groupKey, []);
    groupMap.get(p.groupKey).push(p);
  });

  aiProducts.forEach(p => {
    const siblings = groupMap.get(p.groupKey) || [p];
    p.variants = siblings.map(s => ({
      id: s.id,
      sku: s.sku,
      color: s.primaryColor,
      price: s.price,
      formattedPrice: s.formattedPrice,
      inStock: s.inStock,
      isInquire: s.isInquire
    }));
  });

  // Order available (In stock) items before Inquire Now items
  const orderedAiProducts = [
    ...aiProducts.filter(p => p.inStock),
    ...aiProducts.filter(p => !p.inStock)
  ];

  // 1. Write ai-glasses-products.json
  fs.writeFileSync('ai-glasses-products.json', JSON.stringify(orderedAiProducts, null, 2), 'utf8');

  // 2. Write ai-glasses-data.js
  const aiJsContent = `(function(root) {\n  var products = ${JSON.stringify(orderedAiProducts, null, 2)};\n  if (typeof window !== 'undefined') {\n    window.AI_GLASSES_PRODUCTS = products;\n  }\n  if (typeof module !== 'undefined' && module.exports) {\n    module.exports = products;\n  }\n})(typeof window !== 'undefined' ? window : global);\n`;
  fs.writeFileSync('ai-glasses-data.js', aiJsContent, 'utf8');

  // 3. Merge cleanly into store-products.json & store-data.js (keeping all non-Meta brands intact)
  const storeJsonPath = path.join(process.cwd(), 'store-products.json');
  const existingStore = JSON.parse(fs.readFileSync(storeJsonPath, 'utf8'));
  const nonMetaStore = existingStore.filter(p => {
    if (!p) return false;
    if (p.brandSlug === 'ai-glasses') return false;
    if (p.brand === 'Ray-Ban | Meta' || p.category === 'AI Glasses') return false;
    if (/^0?RW\d/i.test(p.modelCode || '') || /\bmeta\b/i.test(p.title || '')) return false;
    return true;
  });

  const mergedStore = [...nonMetaStore, ...orderedAiProducts];
  fs.writeFileSync(storeJsonPath, JSON.stringify(mergedStore, null, 2), 'utf8');

  const storeDataJs = `(function(root) {\n  var allProducts = ${JSON.stringify(mergedStore, null, 2)};\n` +
`  root.STORE_PRODUCTS = allProducts;\n` +
`  root.AI_GLASSES_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Ray-Ban | Meta' || p.brandSlug === 'ai-glasses'; });\n` +
`  root.ARNETTE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Arnette'; });\n` +
`  root.ARMANI_EXCHANGE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Armani Exchange'; });\n` +
`  root.AX_PRODUCTS = root.ARMANI_EXCHANGE_PRODUCTS;\n` +
`  root.RAYBAN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Ray-Ban' && p.brandSlug !== 'ai-glasses'; });\n` +
`  root.TOMFORD_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Tom Ford'; });\n` +
`  root.BALMAIN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Balmain'; });\n` +
`  root.POLICE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'POLICE' || (p.brand && p.brand.toUpperCase() === 'POLICE'); });\n` +
`  root.PHILIPP_PLEIN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'PHILIP PLEIN' || p.brand === 'Philipp Plein' || (p.brand && p.brand.toUpperCase().includes('PLEIN')); });\n` +
`  root.PHILIP_PLEIN_PRODUCTS = root.PHILIPP_PLEIN_PRODUCTS;\n` +
`  root.PLEIN_PRODUCTS = root.PHILIPP_PLEIN_PRODUCTS;\n` +
`  if (typeof module !== 'undefined' && module.exports) {\n    module.exports = allProducts;\n  }\n})(typeof window !== 'undefined' ? window : global);\n`;
  fs.writeFileSync('store-data.js', storeDataJs, 'utf8');

  // 4. Generate Shopify CSV rows for the 44 Ray-Ban Meta items
  const shopifyHeaders = [
    'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags',
    'Published', 'Option1 Name', 'Option1 Value', 'Variant SKU', 'Variant Grams',
    'Variant Inventory Tracker', 'Variant Inventory Qty', 'Variant Inventory Policy',
    'Variant Fulfillment Service', 'Variant Price', 'Variant Compare At Price',
    'Variant Requires Shipping', 'Variant Taxable', 'Image Src', 'Image Position', 'Status'
  ];

  const metaCsvRows = [shopifyHeaders];
  const metaHandles = new Set();

  orderedAiProducts.forEach(p => {
    metaHandles.add(p.shopifyHandle);
    const prodCat = p.productType === 'Optical Frames'
      ? 'Apparel & Accessories > Clothing Accessories > Eyewear > Eyeglasses'
      : 'Apparel & Accessories > Clothing Accessories > Sunglasses';
    const bodyHtml = `<p>${p.description}</p><p>Category: AI Glasses | Sub-Category: Ray-Ban Meta | Model: ${p.modelCode} | Fit: ${p.specs.sizing} | Curated by EYE CARE</p>`;
    const tagsStr = p.tags.join(', ');
    const imgs = p.images.length ? p.images : [''];

    imgs.forEach((imgUrl, imgIdx) => {
      if (imgIdx === 0) {
        metaCsvRows.push([
          p.shopifyHandle,
          p.title,
          bodyHtml,
          'Ray-Ban | Meta',
          prodCat,
          'Smart Glasses',
          tagsStr,
          'TRUE',
          p.optionType || 'Color',
          p.primaryColor || 'Default Title',
          p.sku,
          '48',
          'shopify',
          p.inStock ? '10' : '0',
          'deny',
          'manual',
          p.csvPrice,
          '',
          'TRUE',
          'TRUE',
          imgUrl,
          '1',
          'active'
        ]);
      } else {
        metaCsvRows.push([
          p.shopifyHandle,
          '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
          imgUrl,
          String(imgIdx + 1),
          ''
        ]);
      }
    });
  });

  const metaCsvString = metaCsvRows.map(r => r.map(csvEscape).join(',')).join('\n') + '\n';
  fs.writeFileSync('meta-ai-shopify-import.csv', metaCsvString, 'utf8');

  // 5. Update shopify-products-import.csv (preserve non-Meta rows, replace/append fresh Meta rows)
  const mainCsvPath = path.join(process.cwd(), 'shopify-products-import.csv');
  const existingCsvRows = parseCSV(fs.readFileSync(mainCsvPath, 'utf8'));
  const existingHdr = existingCsvRows[0];
  let currentHandle = '';
  const keptRows = [existingHdr];
  for (let i = 1; i < existingCsvRows.length; i++) {
    const r = existingCsvRows[i];
    if (!r || !r.some(x => String(x || '').trim() !== '')) continue;
    const h = (r[0] || '').trim();
    if (h) currentHandle = h;
    const vendor = (r[3] || '').toLowerCase();
    const type = (r[5] || '').toLowerCase();
    const tags = (r[6] || '').toLowerCase();
    const isLegacyMeta = metaHandles.has(currentHandle) ||
      currentHandle.includes('rayban-meta') ||
      currentHandle.includes('ray-ban-meta') ||
      (vendor.includes('meta') && !vendor.includes('oakley')) ||
      type === 'smart glasses' ||
      tags.includes('ai glasses');
    if (isLegacyMeta) continue;
    keptRows.push(r);
  }
  const combinedCsvRows = [...keptRows, ...metaCsvRows.slice(1)];
  fs.writeFileSync(mainCsvPath, combinedCsvRows.map(r => r.map(csvEscape).join(',')).join('\n') + '\n', 'utf8');

  const inStockList = orderedAiProducts.filter(p => p.inStock);
  const inquireList = orderedAiProducts.filter(p => !p.inStock);
  console.log('Processed Ray-Ban Meta AI Glasses:', orderedAiProducts.length);
  console.log('In stock (Add to Cart):', inStockList.length);
  console.log('Inquire Now:', inquireList.length);
  console.log('Merged STORE_PRODUCTS total:', mergedStore.length);
  console.log('Updated meta-ai-shopify-import.csv rows (incl header):', metaCsvRows.length);
  console.log('Updated shopify-products-import.csv rows (incl header):', combinedCsvRows.length);
}

main();
