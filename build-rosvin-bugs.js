/**
 * Rosvin Bugs Catalog & Shopify CSV Builder
 * Parses both Rosvin Bugs CSVs, enriches variants & specs from rosvinbugs CDN dataset,
 * applies bracketed in-stock variant CTA rules, updates store-data.js / store-products.json,
 * and exports rosvin-bugs-shopify-import.csv (+ updates shopify-products-import.csv).
 */
const fs = require('fs');
const path = require('path');

const CSV1_PATH = 'C:/Users/Admin/Downloads/rosvinbugssunglasses2.csv';
const CSV2_PATH = 'C:/Users/Admin/Downloads/rosvinbuygs sunglasses.csv';
const TMP_DB_PATH = path.join(__dirname, 'tmp-rosvin-products.json');

const SHOPIFY_HEADERS = [
  'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags', 'Published',
  'Option1 Name', 'Option1 Value', 'Variant SKU', 'Variant Grams', 'Variant Inventory Tracker',
  'Variant Inventory Qty', 'Variant Inventory Policy', 'Variant Fulfillment Service',
  'Variant Price', 'Variant Compare At Price', 'Variant Requires Shipping', 'Variant Taxable',
  'Image Src', 'Image Position', 'Status'
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        // ignore CR
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function csvEscape(val) {
  const s = String(val == null ? '' : val);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function toMaxResUrl(url) {
  if (!url) return '';
  let u = String(url).trim();
  if (!/^https?:\/\//i.test(u)) return u;
  try {
    const parsed = new URL(u);
    // Strip Shopify CDN size limiters like width, height, crop
    ['width', 'height', 'crop', 'w', 'h', 'sz', 'size', 'format'].forEach(k => parsed.searchParams.delete(k));
    parsed.pathname = parsed.pathname.replace(/_(pico|icon|thumb|small|compact|medium|large|grande|master|original|\d*x\d*)(?:@\d+x)?(?=\.(jpe?g|png|webp|gif)$)/gi, '');
    return parsed.toString();
  } catch (_) {
    return u.replace(/([?&])(width|height|crop|w|h)=[^&]*/gi, '').replace(/[?&]$/, '');
  }
}

function extractHandle(url) {
  const m = String(url || '').match(/\/products\/([^?#]+)/i);
  return m ? m[1].toLowerCase() : '';
}

function norm(s) {
  return String(s || '')
    .toUpperCase()
    .replace(/GRADIANT/g, 'GRADIENT')
    .replace(/BROOWN/g, 'BROWN')
    .replace(/SILVE\b/g, 'SILVER')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

function parsePrice(str) {
  const num = parseFloat(String(str || '0').replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? Math.round(num) : 6890;
}

function formatInr(n) {
  return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
}

function stripHtmlText(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBodyMeta(bodyHtml) {
  const text = String(bodyHtml || '')
    .replace(/<\/p>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00A0/g, ' ');

  const getField = (pattern) => {
    const m = text.match(pattern);
    return m ? m[1].replace(/\s+/g, ' ').trim() : '';
  };

  const material = getField(/Frame\s*Material\s*:\s*([^\n]+)/i) || 'Bio-Acetate & Refined Alloy';
  const gender = getField(/Gender\s*:\s*([^\n]+)/i) || 'UNISEX';
  const shape = getField(/Shape\s*:\s*([^\n]+)/i) || 'Designer Eyewear';
  const measurement = getField(/Frame\s*Measurement\s*:\s*([^\n]+)/i);
  const lensMaterial = getField(/Lens\s*Material\s*:\s*([^\n]+)/i) || '100% UV400 Protected Lens';

  let lensWidth = '';
  let bridge = '';
  let templeLength = '';
  const mParts = measurement.match(/(\d{2})\s*[-/]\s*(\d{2})\s*[-/]\s*(\d{3})/);
  if (mParts) {
    lensWidth = `${mParts[1]} mm`;
    bridge = `${mParts[2]} mm`;
    templeLength = `${mParts[3]} mm`;
  }

  return {
    material: titleCaseSmart(material),
    gender: titleCaseSmart(gender),
    shape: titleCaseSmart(shape),
    measurement: measurement ? measurement.replace(/\s+/g, '') : '',
    lensWidth,
    bridge,
    templeLength,
    lensMaterial: titleCaseSmart(lensMaterial)
  };
}

function titleCaseSmart(str) {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .map(w => {
      if (/^(UV400|CR-39|UV)$/i.test(w)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

function resolveInStockVariantIndices(rowTitle, stockStr, variants) {
  if (!/in\s+stock/i.test(stockStr)) return new Set();
  const m = String(stockStr).match(/\(([^)]+)\)/);
  if (!m) return new Set();
  const tokens = m[1].split(',').map(t => t.trim()).filter(Boolean);
  const inStockIndices = new Set();
  const ntTitle = norm(rowTitle);

  tokens.forEach(tok => {
    const nt = norm(tok);
    const codeMatch = nt.match(/(\d{3}(?:\s*A)?)\s*$/);
    const code = codeMatch ? codeMatch[1].replace(/\s+/g, '') : '';
    const colorPart = nt.replace(/(\d{3}(?:\s*A)?)\s*$/, '').trim();
    const isModelOnly = !colorPart || colorPart === ntTitle;

    let matchedIdxs = [];
    if (!isModelOnly) {
      variants.forEach((v, idx) => {
        if (norm(v.color) === colorPart) matchedIdxs.push(idx);
      });
    }
    if (!matchedIdxs.length && code) {
      variants.forEach((v, idx) => {
        if (norm(v.sku).replace(/\s+/g, '').endsWith(code)) matchedIdxs.push(idx);
      });
    }
    if (!matchedIdxs.length && !isModelOnly) {
      variants.forEach((v, idx) => {
        if (norm(v.color).includes(colorPart) || colorPart.includes(norm(v.color))) {
          matchedIdxs.push(idx);
        }
      });
    }
    matchedIdxs.forEach(idx => inStockIndices.add(idx));
  });

  return inStockIndices;
}

function build() {
  const dbPathToUse = fs.existsSync(TMP_DB_PATH) ? TMP_DB_PATH : null;
  if (!dbPathToUse) {
    throw new Error('Missing tmp-rosvin-products.json cache');
  }
  const dbList = JSON.parse(fs.readFileSync(TMP_DB_PATH, 'utf8'));
  const dbByHandle = new Map(dbList.map(p => [String(p.handle || '').toLowerCase(), p]));

  const rows1 = parseCsv(fs.readFileSync(CSV1_PATH, 'utf8')).slice(1);
  const rows2 = parseCsv(fs.readFileSync(CSV2_PATH, 'utf8')).slice(1);

  const uniqueRows = new Map();
  rows1.forEach(r => {
    const handle = extractHandle(r[1]);
    if (!handle || uniqueRows.has(handle)) return;
    uniqueRows.set(handle, {
      handle,
      title: (r[11] || '').trim(),
      price: parsePrice(r[0]),
      productUrl: (r[1] || '').trim(),
      img1: toMaxResUrl(r[2]),
      img2: toMaxResUrl(r[3]),
      csvVariants: [r[5], r[6], r[7], r[8], r[9], r[10], r[12]].map(x => (x || '').trim()).filter(Boolean),
      stockStr: (r[13] || '').trim()
    });
  });

  rows2.forEach(r => {
    const handle = extractHandle(r[1]);
    if (!handle || uniqueRows.has(handle)) return;
    uniqueRows.set(handle, {
      handle,
      title: (r[10] || '').trim(),
      price: parsePrice(r[0]),
      productUrl: (r[1] || '').trim(),
      img1: toMaxResUrl(r[2]),
      img2: toMaxResUrl(r[3]),
      csvVariants: [r[5], r[6], r[7], r[8], r[9], r[11], r[12], r[13], r[14]].map(x => (x || '').trim()).filter(Boolean),
      stockStr: (r[15] || '').trim()
    });
  });

  const rawModels = Array.from(uniqueRows.values());

  // Build initial model records, then sort Available (at least one in-stock variant) first
  const tempModels = rawModels.map(row => {
    const dbProd = dbByHandle.get(row.handle);
    if (!dbProd) throw new Error(`Product handle not found in DB: ${row.handle}`);

    const meta = parseBodyMeta(dbProd.body_html);
    const dbProductImages = (dbProd.images || []).map(img => toMaxResUrl(img.src)).filter(Boolean);

    // Map each DB variant cleanly
    const rawVariants = (dbProd.variants && dbProd.variants.length ? dbProd.variants : [{
      id: 1,
      title: row.csvVariants[0] || 'Classic',
      option1: meta.lensWidth ? meta.lensWidth.replace(/\D+/g, '') : '',
      option2: row.csvVariants[0] || 'Classic',
      sku: row.title + '-001',
      price: String(row.price),
      featured_image: row.img1 ? { src: row.img1 } : null
    }]).map((v, vIdx) => {
      const colorName = String(v.option2 || (v.title && v.title.includes('/') ? v.title.split('/').slice(1).join('/') : v.option1) || row.csvVariants[vIdx] || 'Classic').trim();
      const sizeVal = String(v.option1 || '').trim();
      const featSrc = v.featured_image && v.featured_image.src ? toMaxResUrl(v.featured_image.src) : '';
      const primaryImg = featSrc || row.img1 || dbProductImages[0] || '';

      // Strictly gather ONLY same-variant images matching this exact colorway/code (never cross-color photos)
      const gallery = [];
      if (primaryImg) gallery.push(primaryImg);
      const skuNumMatch = String(v.sku || '').match(/(\d{3}[A-Z]?|C\d+[A-Z]?)\s*$/i);
      const skuNum = skuNumMatch ? skuNumMatch[1].toUpperCase() : '';
      const colorJoined = String(colorName || '').toUpperCase().replace(/[^A-Z0-9]+/g, '');
      if (skuNum) {
        dbProductImages.forEach(imgUrl => {
          const fname = decodeURIComponent((imgUrl.split('/').pop() || '').split('?')[0]).toUpperCase();
          if (/^RB\d+/i.test(fname)) return;
          const slugMatch = fname.match(/(?:^|_)(?:\d{3}[A-Z]?|C\d+[A-Z]?)[-_]+([A-Z][A-Z_-]+?)(?:_[0-9a-f]{8}-|\.(?:jpe?g|png|webp|gif)$)/i);
          const slugClean = slugMatch ? slugMatch[1].replace(/custom|copy/gi, '').replace(/[^A-Z0-9]/gi, '').toUpperCase() : '';
          if (slugClean && colorJoined && slugClean !== colorJoined) return;
          if ((fname.startsWith(skuNum) || (slugClean && slugClean === colorJoined)) && !gallery.includes(imgUrl)) {
            gallery.push(imgUrl);
          }
        });
      }

      const vPrice = parsePrice(v.price) || row.price;
      return {
        color: colorName,
        size: sizeVal || (meta.lensWidth ? meta.lensWidth.replace(/\D+/g, '') : ''),
        sku: String(v.sku || `${row.title}-${String(vIdx + 1).padStart(3, '0')}`).replace(/\s+/g, ' ').trim(),
        price: vPrice,
        formattedPrice: formatInr(vPrice),
        mainImage: gallery[0] || primaryImg || row.img1 || '',
        hoverImage: gallery[1] || gallery[0] || primaryImg || row.img1 || '',
        images: gallery.length ? gallery : [primaryImg || row.img1].filter(Boolean)
      };
    });

    const inStockSet = resolveInStockVariantIndices(row.title, row.stockStr, rawVariants);
    const hasAnyInStock = inStockSet.size > 0;
    const defaultIdx = hasAnyInStock ? Math.min(...Array.from(inStockSet)) : 0;

    return {
      row,
      dbProd,
      meta,
      rawVariants,
      inStockSet,
      hasAnyInStock,
      defaultIdx
    };
  });

  // Sort Available First so in-stock Rosvin Bugs frames appear at the top of the catalog
  tempModels.sort((a, b) => (b.hasAnyInStock ? 1 : 0) - (a.hasAnyInStock ? 1 : 0));

  const mainProducts = [];
  const allVariantProducts = [];
  let nextMainId = 10001;
  let nextSubId = 11001;

  tempModels.forEach(entry => {
    const { row, meta, rawVariants, inStockSet, hasAnyInStock, defaultIdx } = entry;
    const mainId = nextMainId++;
    const shopifyHandle = `rosvin-bugs-${row.handle}`;
    const displayTitle = `Rosvin Bugs ${titleCaseSmart(row.title)}`;
    const cleanModelCode = row.title.toUpperCase();
    const isOptical = /OPTICAL/i.test(row.title) && !/SUN/i.test(row.title);
    const category = isOptical ? 'Optical Frames' : 'Sunglasses';

    const buildDesc = (colorLabel) => {
      const sizeStr = meta.measurement ? ` (${meta.measurement})` : '';
      return `The ${displayTitle} showcases sculptural contemporary aesthetics in a ${titleCaseSmart(colorLabel)} finish${sizeStr}. Crafted in ${meta.material} featuring ${meta.shape} architecture and ${meta.lensMaterial}. Curated under EYE CARE Essentials with official 100% authenticity guarantee.`;
    };

    const specs = {
      modelCode: cleanModelCode,
      material: meta.material,
      lensTech: meta.lensMaterial,
      sizing: meta.measurement || '52-18-145',
      lensWidth: meta.lensWidth || 'Standard',
      bridge: meta.bridge || 'Standard',
      templeLength: meta.templeLength || '145 mm',
      weight: '28 grams',
      shape: meta.shape,
      gender: meta.gender,
      origin: 'EYE CARE Essentials Atelier'
    };

    // Assign stable IDs: default variant shares mainId so catalog card -> product.html?id=mainId resolves cleanly
    const assignedIds = rawVariants.map((_, idx) => (idx === defaultIdx ? mainId : nextSubId++));

    const variantList = rawVariants.map((rv, idx) => {
      const vInStock = inStockSet.has(idx);
      const vid = assignedIds[idx];
      return {
        id: vid,
        color: rv.color,
        primaryColor: rv.color,
        sku: rv.sku,
        modelCode: cleanModelCode,
        size: rv.size ? `${rv.size}mm` : 'Standard',
        price: rv.price,
        formattedPrice: rv.formattedPrice,
        mainImage: rv.mainImage,
        hoverImage: rv.hoverImage,
        images: rv.images,
        inStock: vInStock,
        isInquire: !vInStock,
        stock: vInStock ? 'in stock' : 'inquire now',
        stockStatus: vInStock ? 'In Stock' : 'Inquire Now',
        availableForSale: vInStock,
        quantityAvailable: vInStock ? 10 : 0,
        shopifyHandle,
        tags: hasAnyInStock
          ? ['Rosvin Bugs', 'Essentials', category, meta.shape]
          : ['Rosvin Bugs', 'Essentials', category, meta.shape, 'inquire-now'],
        description: buildDesc(rv.color)
      };
    });

    const def = variantList[defaultIdx];
    const makeProductObject = (vObj) => ({
      id: vObj.id,
      parentModelId: mainId,
      title: displayTitle,
      modelCode: cleanModelCode,
      brand: 'Rosvin Bugs',
      brandSlug: 'rosvin-bugs',
      collectionName: 'EYE CARE Essentials • Rosvin Bugs',
      sectionCategory: 'Essentials',
      category,
      productType: category,
      gender: meta.gender,
      shape: meta.shape,
      price: vObj.price,
      mrp: vObj.price,
      formattedPrice: vObj.formattedPrice,
      formattedMrp: vObj.formattedPrice,
      color: vObj.color,
      primaryColor: vObj.color,
      size: vObj.size,
      sku: vObj.sku,
      shopifyHandle,
      tags: vObj.tags,
      mainImage: vObj.mainImage,
      hoverImage: vObj.hoverImage,
      images: vObj.images,
      allImages: vObj.images,
      inStock: vObj.inStock,
      isInquire: vObj.isInquire,
      stock: vObj.stock,
      stockStatus: vObj.stockStatus,
      availableForSale: vObj.availableForSale,
      quantityAvailable: vObj.quantityAvailable,
      variantCount: variantList.length,
      inStockVariantCount: inStockSet.size,
      description: vObj.description,
      specs,
      details: {
        modelCode: cleanModelCode,
        colorCode: vObj.color,
        size: vObj.size,
        frameMaterial: meta.material,
        lensTechnology: meta.lensMaterial,
        shape: meta.shape,
        warranty: 'EYE CARE Authenticity & Quality Guarantee'
      },
      variants: variantList
    });

    mainProducts.push(makeProductObject(def));
    variantList.forEach(vObj => {
      allVariantProducts.push(makeProductObject(vObj));
    });
  });

  // Write rosvin-bugs-data.js
  const dataJsContent = `(function(root) {\n  var products = ${JSON.stringify(mainProducts, null, 2)};\n  var allVariants = ${JSON.stringify(allVariantProducts, null, 2)};\n\n  root.ROSVIN_BUGS_PRODUCTS = products;\n  root.ROSVIN_BUGS_VARIANTS = allVariants;\n})(typeof window !== 'undefined' ? window : globalThis);\n`;
  fs.writeFileSync(path.join(__dirname, 'rosvin-bugs-data.js'), dataJsContent, 'utf8');
  fs.writeFileSync(path.join(__dirname, 'rosvin-bugs-products.json'), JSON.stringify(mainProducts, null, 2), 'utf8');

  // Update store-products.json and store-data.js safely (replace any prior Rosvin Bugs entries)
  const storeJsonPath = path.join(__dirname, 'store-products.json');
  const existingStore = JSON.parse(fs.readFileSync(storeJsonPath, 'utf8'));
  const filteredStore = existingStore.filter(p => !(Number(p.id) >= 10000 && Number(p.id) < 20000) && !/rosvin/i.test(String(p.brand || '')));
  const updatedStore = filteredStore.concat(mainProducts);
  fs.writeFileSync(storeJsonPath, JSON.stringify(updatedStore, null, 2), 'utf8');

  const storeJsContent = `(function(root) {\n  var allProducts = ${JSON.stringify(updatedStore, null, 2)};\n\n  if (typeof module !== 'undefined' && module.exports) {\n    module.exports = allProducts;\n  }\n  root.ALL_PRODUCTS = allProducts;\n  root.STORE_PRODUCTS = allProducts;\n})(typeof window !== 'undefined' ? window : globalThis);\n`;
  fs.writeFileSync(path.join(__dirname, 'store-data.js'), storeJsContent, 'utf8');

  // Build Shopify Import CSV rows for Rosvin Bugs (multi-variant, max-res HTTPS URLs)
  const rosvinCsvRows = [SHOPIFY_HEADERS.map(csvEscape).join(',')];
  const rosvinDataRowsOnly = [];

  mainProducts.forEach(prod => {
    // Collect unique high-res gallery URLs for product
    const imgSet = [];
    prod.variants.forEach(v => {
      if (v.mainImage && !imgSet.includes(v.mainImage)) imgSet.push(v.mainImage);
      (v.images || []).forEach(u => { if (u && !imgSet.includes(u)) imgSet.push(u); });
    });

    const bodyHtml = `<p>${prod.description}</p><p><strong>Frame Material:</strong> ${prod.specs.material} | <strong>Shape:</strong> ${prod.specs.shape} | <strong>Measurements:</strong> ${prod.specs.sizing} | <strong>Lens:</strong> ${prod.specs.lensTech}.</p>`;
    const tagsStr = prod.tags.join(', ');

    prod.variants.forEach((v, idx) => {
      const isFirst = idx === 0;
      const imgUrl = isFirst ? (imgSet[0] || v.mainImage || '') : (imgSet[idx] || v.mainImage || '');
      const imgPos = imgUrl ? String(idx + 1) : '';
      const row = [
        prod.shopifyHandle,
        isFirst ? prod.title : '',
        isFirst ? bodyHtml : '',
        isFirst ? 'Rosvin Bugs' : '',
        isFirst ? 'Apparel & Accessories > Jewelry & Accessories > Eyewear > Sunglasses' : '',
        isFirst ? prod.category : '',
        isFirst ? tagsStr : '',
        isFirst ? 'TRUE' : '',
        'Color',
        v.color,
        v.sku,
        '150',
        'shopify',
        String(v.quantityAvailable),
        'deny',
        'manual',
        (Number(v.price) || 0).toFixed(2),
        '',
        'TRUE',
        'TRUE',
        imgUrl,
        imgPos,
        isFirst ? 'active' : ''
      ];
      const line = row.map(csvEscape).join(',');
      rosvinCsvRows.push(line);
      rosvinDataRowsOnly.push(line);
    });
  });

  fs.writeFileSync(path.join(__dirname, 'rosvin-bugs-shopify-import.csv'), rosvinCsvRows.join('\n') + '\n', 'utf8');

  // Update combined shopify-products-import.csv without duplicating previous Rosvin Bugs rows
  const mainCsvPath = path.join(__dirname, 'shopify-products-import.csv');
  const existingCsvLines = fs.readFileSync(mainCsvPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const keptLines = [existingCsvLines[0]];
  let skippingRosvin = false;
  for (let i = 1; i < existingCsvLines.length; i++) {
    const line = existingCsvLines[i];
    if (line.startsWith('rosvin-bugs-')) {
      skippingRosvin = true;
      continue;
    }
    if (skippingRosvin) {
      // Handle continuation rows start with `,` (empty Handle)
      if (line.startsWith(',')) continue;
      skippingRosvin = false;
    }
    keptLines.push(line);
  }
  const finalCsvLines = keptLines.concat(rosvinDataRowsOnly);
  fs.writeFileSync(mainCsvPath, finalCsvLines.join('\n') + '\n', 'utf8');

  const totalModels = mainProducts.length;
  const modelsWithStock = mainProducts.filter(p => p.inStockVariantCount > 0).length;
  const inStockVariants = allVariantProducts.filter(v => v.inStock).length;
  const inquireVariants = allVariantProducts.filter(v => !v.inStock).length;

  console.log(`Built Rosvin Bugs catalog cleanly:`);
  console.log(`  Unique Models: ${totalModels} (${modelsWithStock} with in-stock variants first, ${totalModels - modelsWithStock} Inquire-only)`);
  console.log(`  Total Variants: ${allVariantProducts.length} (${inStockVariants} In Stock / Add to Cart, ${inquireVariants} Inquire Now)`);
  console.log(`  Updated store-products.json (${updatedStore.length} total items), store-data.js`);
  console.log(`  Wrote rosvin-bugs-shopify-import.csv (${rosvinCsvRows.length - 1} variant rows) and updated shopify-products-import.csv (${finalCsvLines.length - 1} rows)`);
}

build();
